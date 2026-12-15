// Couche service : ajout et lecture des prospects. Le dépôt est injecté ; seul son type est importé.
import type { SourceEntreprises } from "@/data/entreprise-source";
import type { NouveauProspect, ProspectRecord, ProspectRepository } from "@/data/prospect-repository";
import type { ReglagesRepository } from "@/data/reglages-repository";
import {
  REGLAGES_PAR_DEFAUT,
  estARelancer,
  estEnSommeil,
  prochaineRelance,
  validerReglages,
  type ErreursReglages,
  type ReglagesRelance,
} from "./relances";
import {
  PROVENANCE_SAISIE_MANUELLE,
  REDUCTION_OPPOSE,
  compterParEtape,
  estEtape,
  estIdentifiant,
  trierPourAffichage,
  validerAjout,
  validerChangementEtape,
  validerSaisieAgent,
  type Compteur,
  type ErreursAgent,
  type SaisieAgent,
  type EtapeCode,
  type ErreursAjout,
  type ErreursChangementEtape,
  type SaisieAjout,
  type SaisieChangementEtape,
} from "./prospect-rules";

export type Prospect = Omit<ProspectRecord, "etape"> & {
  etape: EtapeCode;
  /** Date de la prochaine relance, calculée ; null si aucune relance n'est prévue (lot 5). */
  prochaineRelance: string | null;
  /** Vrai dès que la date de relance est atteinte : l'étiquette « À relancer ». */
  aRelancer: boolean;
  /** Le nombre de relances sans réponse avant la mise en sommeil (réglage). */
  relancesMax: number;
};

export type ResultatRelance =
  | { statut: "relance"; prospect: Prospect }
  | { statut: "impossible"; raison: string }
  | { statut: "introuvable" };

export type ResultatAjout =
  | { statut: "cree"; prospect: Prospect }
  | { statut: "invalide"; erreurs: ErreursAjout }
  | { statut: "doublon"; existant: Prospect }
  | { statut: "oppose"; existant: Prospect };

export type { ErreursAgent, SaisieAgent } from "./prospect-rules";

export type ResultatAgent =
  | { statut: "cree"; prospect: Prospect }
  | { statut: "doublon"; existant: Prospect }
  | { statut: "oppose"; prospect: Prospect }
  | { statut: "invalide"; erreurs: ErreursAgent };

export type ResultatCompletion =
  | { statut: "complete"; prospect: Prospect }
  | { statut: "fusionne"; prospect: Prospect; supprime: number }
  | { statut: "oppose"; prospect: Prospect }
  | { statut: "invalide"; erreurs: ErreursAgent }
  | { statut: "impossible"; raison: string }
  | { statut: "introuvable" };

export type ResultatChangementEtape =
  | { statut: "change"; prospect: Prospect }
  | { statut: "invalide"; erreurs: ErreursChangementEtape }
  | { statut: "introuvable" };

export type Tableau = { compteurs: Compteur[]; prospects: Prospect[] };

export type ResultatVerification =
  | { statut: "verifie"; prospect: Prospect }
  | { statut: "inconnu"; prospect: Prospect }
  | { statut: "indisponible"; prospect: Prospect }
  | { statut: "sans-siren" }
  | { statut: "introuvable" };

/** Ce dont le service dépend, injecté par container.ts : la source publique et la date du jour. */
export type DependancesService = {
  source?: SourceEntreprises;
  /** La date du jour, AAAA-MM-JJ. Le service ne lit jamais l'horloge lui-même. */
  aujourdhui?: () => string;
  /** Les réglages des relances enregistrés (lot 6) ; sans eux, les réglages par défaut. */
  reglages?: ReglagesRepository;
};

export type ResultatReglages =
  | { statut: "enregistre"; reglages: ReglagesRelance }
  | { statut: "invalide"; erreurs: ErreursReglages };

export type ProspectService = {
  /** Saisie manuelle : la fiche part à « À contacter », marquée « à compléter » pour l'agent. */
  ajouter(saisie: SaisieAjout): Promise<ResultatAjout>;
  lister(): Promise<Prospect[]>;
  /** L'écran : les compteurs par étape et la liste triée de Gagné à À contacter. */
  tableau(): Promise<Tableau>;
  changerEtape(id: number, saisie: SaisieChangementEtape): Promise<ResultatChangementEtape>;
  /** Interroge la source publique par le SIREN et enregistre l'état et le CA. */
  verifierEntreprise(id: number): Promise<ResultatVerification>;
  /** L'agent enregistre une entreprise trouvée, ou une entreprise opposée. */
  ajouterDepuisAgent(saisie: SaisieAgent): Promise<ResultatAgent>;
  /** Les fiches saisies à la main que l'agent doit compléter. */
  listerACompleter(): Promise<Prospect[]>;
  /** L'agent complète une fiche « à compléter » ; si son SIREN est déjà enregistré, il ne reste qu'une fiche. */
  completer(id: number, saisie: SaisieAgent): Promise<ResultatCompletion>;
  /** « Relancé » : compte la relance et calcule la prochaine date (lot 5). */
  relance(id: number): Promise<ResultatRelance>;
  /** Les prospects dont la date de relance est atteinte. */
  listerARelancer(): Promise<Prospect[]>;
  /** Les réglages des relances en vigueur (lot 6). */
  reglages(): Promise<ReglagesRelance>;
  /** Modifie les réglages ; les prochaines dates sont recalculées d'elles-mêmes. */
  modifierReglages(saisie: ReglagesRelance): Promise<ResultatReglages>;
};


export function createProspectService(repo: ProspectRepository, dependances: DependancesService = {}): ProspectService {
  const { source } = dependances;
  /** Les réglages en vigueur, relus avant chaque opération : une modification s'applique tout de suite. */
  let reglages: ReglagesRelance = REGLAGES_PAR_DEFAUT;
  async function chargerReglages() {
    reglages = (await dependances.reglages?.lire()) ?? REGLAGES_PAR_DEFAUT;
  }
  /** La fiche à cet identifiant ; un identifiant invalide (NaN, chaîne, décimal…) n'atteint pas le dépôt (#26). */
  async function ficheParId(id: number) {
    return estIdentifiant(id) ? repo.trouverParId(id) : null;
  }
  /** La date du jour si elle est fournie ; sans elle, pas de calcul de relance. */
  const jour = (): string | null => dependances.aujourdhui?.() ?? null;
  const aujourdhui =
    dependances.aujourdhui ??
    (() => {
      throw new Error("La date du jour n'est pas fournie au service (voir container.ts).");
    });

  /** Une fiche vue par l'écran et l'agent : avec sa prochaine relance et l'étiquette « À relancer ». */
  function versProspect(fiche: ProspectRecord): Prospect {
    const today = jour();
    // Une étape inconnue (base modifiée à la main, ancien code) est signalée plutôt qu'affichée vide.
    if (!estEtape(fiche.etape)) throw new Error(`étape inconnue « ${fiche.etape} » (fiche ${fiche.id})`);
    return {
      ...fiche,
      etape: fiche.etape,
      enSommeil: estEnSommeil(fiche, reglages),
      prochaineRelance: prochaineRelance(fiche, reglages),
      aRelancer: today !== null && estARelancer(fiche, today, reglages),
      relancesMax: reglages.maxRelances,
    };
  }

  /**
   * Enregistre une nouvelle fiche. Si son SIREN a été pris ailleurs entre la vérification et l'écriture
   * (un autre onglet, l'agent), le dépôt la refuse : on rend alors la fiche déjà enregistrée.
   */
  async function enregistrer(
    nouvelle: NouveauProspect,
  ): Promise<{ cree: ProspectRecord; existant?: never } | { existant: ProspectRecord; cree?: never }> {
    try {
      return { cree: await repo.ajouter(nouvelle) };
    } catch (erreur) {
      const existant = nouvelle.siren ? await repo.trouverParSiren(nouvelle.siren) : null;
      if (existant) return { existant };
      throw erreur;
    }
  }

  /** Interroge la source par le SIREN de la fiche. Une source qui ne répond pas ne casse rien. */
  async function verifier(fiche: ProspectRecord, sourceActive: SourceEntreprises): Promise<ResultatVerification> {
    if (!fiche.siren) return { statut: "sans-siren" };
    let info;
    try {
      info = await sourceActive.chercher(fiche.siren);
    } catch {
      return { statut: "indisponible", prospect: versProspect(fiche) };
    }
    if (!info) return { statut: "inconnu", prospect: versProspect(fiche) };
    const verifiee = await repo.enregistrerVerification(fiche.id, {
      etatEntreprise: info.etat,
      ca: info.ca,
      caAnnee: info.caAnnee,
      verifieLe: aujourdhui(),
    });
    return verifiee ? { statut: "verifie", prospect: versProspect(verifiee) } : { statut: "introuvable" };
  }

  /** Vérifie la fiche auprès de la source si elle est branchée ; rend la fiche à jour, ou telle quelle. */
  async function verifierSiPossible(fiche: ProspectRecord): Promise<ProspectRecord> {
    if (!fiche.siren || !source) return fiche;
    const verification = await verifier(fiche, source);
    return verification.statut === "verifie" ? { ...fiche, ...verification.prospect } : fiche;
  }

  const service: ProspectService = {
    async reglages() {
      return { ...reglages, delaisProposition: [...reglages.delaisProposition] };
    },

    async modifierReglages(saisie) {
      const validation = validerReglages(saisie);
      if (!validation.ok) return { statut: "invalide", erreurs: validation.erreurs };
      if (!dependances.reglages) throw new Error("Les réglages ne sont pas branchés (voir container.ts).");
      await dependances.reglages.enregistrer(validation.reglages);
      reglages = validation.reglages;
      return { statut: "enregistre", reglages: validation.reglages };
    },

    async relance(id) {
      const fiche = await ficheParId(id);
      if (!fiche) return { statut: "introuvable" };
      if (prochaineRelance(fiche, reglages) === null) {
        return { statut: "impossible", raison: "Ce prospect n'a pas de relance prévue." };
      }
      const today = aujourdhui();
      // Un prospect en sommeil relancé se réveille : nouveau départ, avec un nouvel angle (lot 6).
      // Sinon, la relance compte ; au bout du nombre réglé sans réponse, il passe en sommeil.
      const endormi = estEnSommeil(fiche, reglages);
      const relancesFaites = endormi ? 0 : fiche.relancesFaites + 1;
      const relancee = await repo.mettreAJour(id, {
        relancesFaites,
        derniereRelance: today,
        enSommeil: !endormi && relancesFaites >= reglages.maxRelances,
        ...(endormi ? { dateEtape: today } : {}),
      });
      return { statut: "relance", prospect: versProspect(relancee!) };
    },

    async listerARelancer() {
      return (await repo.lister()).map(versProspect).filter((p) => p.aRelancer);
    },

    async ajouterDepuisAgent(saisie) {
      const validation = validerSaisieAgent(saisie, { provenanceRequise: true });
      if (!validation.ok) return { statut: "invalide", erreurs: validation.erreurs };
      const { nom, siren, provenance, oppose, contact } = validation.valeurs;
      const existant = await repo.trouverParSiren(siren);

      if (oppose) {
        // Un opposé déjà enregistré est réduit ; sinon on garde seulement son nom et son SIREN.
        const fiche = existant
          ? await repo.mettreAJour(existant.id, REDUCTION_OPPOSE)
          : await repo.ajouter({
              nom,
              siren,
              etape: "a_contacter",
              aCompleter: false,
              provenance: provenance!,
              oppose: true,
            });
        return { statut: "oppose", prospect: versProspect(fiche!) };
      }
      if (existant) return { statut: "doublon", existant: versProspect(existant) };

      const enregistre = await enregistrer({
        nom,
        siren,
        etape: "a_contacter",
        dateEtape: jour(),
        aCompleter: false,
        provenance: provenance!,
        ...contact,
      });
      if (enregistre.existant) return { statut: "doublon", existant: versProspect(enregistre.existant) };
      return { statut: "cree", prospect: versProspect(await verifierSiPossible(enregistre.cree)) };
    },

    async listerACompleter() {
      return (await repo.lister()).filter((f) => f.aCompleter && !f.oppose).map(versProspect);
    },

    async completer(id, saisie) {
      const fiche = await ficheParId(id);
      if (!fiche) return { statut: "introuvable" };
      // Seule une fiche saisie à la main, pas encore complétée, se complète : ni un prospect suivi, ni un opposé.
      if (fiche.oppose) return { statut: "impossible", raison: "Ce prospect est opposé : il ne se complète pas." };
      if (!fiche.aCompleter) return { statut: "impossible", raison: "Cette fiche n'est pas à compléter." };
      const validation = validerSaisieAgent(saisie, { provenanceRequise: false });
      if (!validation.ok) return { statut: "invalide", erreurs: validation.erreurs };
      const { nom, siren, oppose, contact } = validation.valeurs;

      // Le SIREN trouvé appartient déjà à une autre fiche : on garde celle-là, qui porte l'avancement.
      const autre = await repo.trouverParSiren(siren);
      if (autre && autre.id !== id) {
        let gardee: ProspectRecord | null;
        if (autre.oppose) {
          // Un opposé reste réduit à son nom et son SIREN : on ne lui recopie rien.
          await repo.supprimer(id);
          return { statut: "oppose", prospect: versProspect(autre) };
        }
        if (oppose) {
          gardee = await repo.mettreAJour(autre.id, REDUCTION_OPPOSE);
        } else {
          const champsVides = Object.fromEntries(
            Object.entries(contact).filter(([champ]) => autre[champ as keyof typeof contact] === null),
          );
          gardee = await repo.mettreAJour(autre.id, { ...champsVides, aCompleter: false });
        }
        await repo.supprimer(id);
        return oppose
          ? { statut: "oppose", prospect: versProspect(gardee!) }
          : { statut: "fusionne", prospect: versProspect(gardee!), supprime: id };
      }

      if (oppose) {
        const reduite = await repo.mettreAJour(id, { ...REDUCTION_OPPOSE, nom, siren });
        return { statut: "oppose", prospect: versProspect(reduite!) };
      }
      const completee = await repo.mettreAJour(id, { nom, siren, ...contact, aCompleter: false });
      return { statut: "complete", prospect: versProspect(await verifierSiPossible(completee!)) };
    },

    async verifierEntreprise(id) {
      const fiche = await ficheParId(id);
      if (!fiche) return { statut: "introuvable" };
      if (!fiche.siren) return { statut: "sans-siren" };
      if (!source) return { statut: "indisponible", prospect: versProspect(fiche) };
      return verifier(fiche, source);
    },

    async ajouter(saisie) {
      const validation = validerAjout(saisie);
      if (!validation.ok) {
        return { statut: "invalide", erreurs: validation.erreurs };
      }
      const { nom, siren } = validation.valeurs;

      if (siren !== null) {
        const existant = await repo.trouverParSiren(siren);
        if (existant?.oppose) return { statut: "oppose", existant: versProspect(existant) };
        if (existant) return { statut: "doublon", existant: versProspect(existant) };
      }

      const enregistre = await enregistrer({
        nom,
        siren,
        etape: "a_contacter",
        dateEtape: jour(),
        aCompleter: true,
        provenance: PROVENANCE_SAISIE_MANUELLE,
      });
      if (enregistre.existant) {
        const existant = versProspect(enregistre.existant);
        return existant.oppose ? { statut: "oppose", existant } : { statut: "doublon", existant };
      }
      const fiche = enregistre.cree;
      // Avec un SIREN, l'état et le CA sont connus tout de suite, sans attendre l'agent.
      if (siren !== null && source) {
        const verification = await verifier(fiche, source);
        if (verification.statut === "verifie") return { statut: "cree", prospect: verification.prospect };
      }
      return { statut: "cree", prospect: versProspect(fiche) };
    },

    async lister() {
      return (await repo.lister()).map(versProspect);
    },

    async tableau() {
      const prospects = (await repo.lister()).map(versProspect);
      return { compteurs: compterParEtape(prospects), prospects: trierPourAffichage(prospects) };
    },

    async changerEtape(id, saisie) {
      const validation = validerChangementEtape(saisie);
      if (!validation.ok) {
        return { statut: "invalide", erreurs: validation.erreurs };
      }
      const { etape, dateDemarrage } = validation.valeurs;
      const actuelle = await ficheParId(id);
      if (!actuelle) return { statut: "introuvable" };
      // Rester dans la même étape n'est pas un changement : seule la date de démarrage d'un gagné se corrige.
      if (etape === actuelle.etape) {
        const corrigee = await repo.mettreAJour(id, { dateDemarrage });
        return corrigee ? { statut: "change", prospect: versProspect(corrigee) } : { statut: "introuvable" };
      }
      // Entrer dans une étape remet le point de départ des relances à aujourd'hui.
      // Le compteur de relances repart de zéro et le prospect sort du sommeil (lot 6).
      const fiche = await repo.mettreAJour(id, {
        etape,
        dateDemarrage,
        dateEtape: jour(),
        relancesFaites: 0,
        derniereRelance: null,
        enSommeil: false,
      });
      return fiche ? { statut: "change", prospect: versProspect(fiche) } : { statut: "introuvable" };
    },
  };

  // Chaque opération relit d'abord les réglages enregistrés.
  return Object.fromEntries(
    Object.entries(service).map(([nom, operation]) => [
      nom,
      async (...args: unknown[]) => {
        await chargerReglages();
        return (operation as (...a: unknown[]) => unknown)(...args);
      },
    ]),
  ) as ProspectService;
}
