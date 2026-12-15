// Couche service : ajout et lecture des prospects. Le dépôt est injecté ; seul son type est importé.
import type { SourceEntreprises } from "@/data/entreprise-source";
import type { ProspectRecord, ProspectRepository } from "@/data/prospect-repository";
import {
  PROVENANCE_SAISIE_MANUELLE,
  compterParEtape,
  trierPourAffichage,
  validerAjout,
  validerChangementEtape,
  type Compteur,
  type EtapeCode,
  type ErreursAjout,
  type ErreursChangementEtape,
  type SaisieAjout,
  type SaisieChangementEtape,
} from "./prospect-rules";

export type Prospect = Omit<ProspectRecord, "etape"> & { etape: EtapeCode };

export type ResultatAjout =
  | { statut: "cree"; prospect: Prospect }
  | { statut: "invalide"; erreurs: ErreursAjout }
  | { statut: "doublon"; existant: Prospect };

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
};

export type ProspectService = {
  /** Saisie manuelle : la fiche part à « À contacter », marquée « à compléter » pour l'agent. */
  ajouter(saisie: SaisieAjout): Promise<ResultatAjout>;
  lister(): Promise<Prospect[]>;
  /** L'écran : les compteurs par étape et la liste triée de Gagné à À contacter. */
  tableau(): Promise<Tableau>;
  changerEtape(id: number, saisie: SaisieChangementEtape): Promise<ResultatChangementEtape>;
  /** Interroge la source publique par le SIREN et enregistre l'état et le CA. */
  verifierEntreprise(id: number): Promise<ResultatVerification>;
};

function versProspect(fiche: ProspectRecord): Prospect {
  return { ...fiche, etape: fiche.etape as EtapeCode };
}

export function createProspectService(repo: ProspectRepository, dependances: DependancesService = {}): ProspectService {
  const { source } = dependances;
  const aujourdhui =
    dependances.aujourdhui ??
    (() => {
      throw new Error("La date du jour n'est pas fournie au service (voir container.ts).");
    });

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

  return {
    async verifierEntreprise(id) {
      const fiche = await repo.trouverParId(id);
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
        if (existant) return { statut: "doublon", existant: versProspect(existant) };
      }

      const fiche = await repo.ajouter({
        nom,
        siren,
        etape: "a_contacter",
        aCompleter: true,
        provenance: PROVENANCE_SAISIE_MANUELLE,
      });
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
      const fiche = await repo.changerEtape(id, etape, dateDemarrage);
      return fiche ? { statut: "change", prospect: versProspect(fiche) } : { statut: "introuvable" };
    },
  };
}
