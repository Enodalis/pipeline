// Couche données : contrat du dépôt de prospects, et sa version en mémoire pour les tests.
// Les vraies bases sont dans sqlite-prospect-repository.ts (PC) et turso-prospect-repository.ts (production),
// choisies par base.ts ; les services ne connaissent que l'interface.

/** Champs de la fiche complète, vides tant que l'agent ne les a pas remplis. */
export type ChampsFiche = {
  dirigeant: string | null;
  telephone: string | null;
  email: string | null;
  site: string | null;
  ville: string | null;
  taille: string | null;
  /** Chiffre d'affaires en euros, s'il est publié. */
  ca: number | null;
  raison: string | null;
  segment: string | null;
};

export type ProspectRecord = {
  id: number;
  nom: string | null;
  siren: string | null;
  etape: string;
  aCompleter: boolean;
  /** L'endroit où le prospect a été trouvé (« Saisie manuelle » pour une saisie à l'écran). */
  provenance: string;
  /** Date de démarrage d'un prospect gagné, au format AAAA-MM-JJ. */
  dateDemarrage: string | null;
  enSommeil: boolean;
  /** Opposé à la prospection commerciale : réduit à son nom et son SIREN, jamais contacté (lot 4). */
  oppose: boolean;
  /** Date d'entrée dans l'étape actuelle, AAAA-MM-JJ : point de départ des relances (lot 5). */
  dateEtape: string | null;
  /** Relances faites depuis l'entrée dans l'étape. */
  relancesFaites: number;
  derniereRelance: string | null;
} & ChampsFiche &
  Verification;

/** Le résultat de la dernière vérification auprès de la source publique (lot 3). */
export type Verification = {
  etatEntreprise: "active" | "fermee" | null;
  /** Année du CA publié (le CA lui-même est dans ChampsFiche.ca). */
  caAnnee: number | null;
  /** Date de la dernière vérification, AAAA-MM-JJ ; null si jamais vérifiée. */
  verifieLe: string | null;
};

/** Une nouvelle fiche : les champs de fiche, la date et la mise en sommeil sont facultatifs. */
export type NouveauProspect = Pick<ProspectRecord, "nom" | "siren" | "etape" | "aCompleter" | "provenance"> &
  Partial<ChampsFiche & Pick<ProspectRecord, "dateDemarrage" | "enSommeil" | "oppose" | "dateEtape">>;

/** Les champs modifiables d'une fiche. */
export type ModificationProspect = Partial<Omit<ProspectRecord, "id">>;

export interface ProspectRepository {
  /** Enregistre une fiche. Rejette si le SIREN est déjà enregistré (filet de sécurité). */
  ajouter(prospect: NouveauProspect): Promise<ProspectRecord>;
  trouverParSiren(siren: string): Promise<ProspectRecord | null>;
  trouverParId(id: number): Promise<ProspectRecord | null>;
  /** Change l'étape et la date de démarrage. Rend la fiche à jour, ou null si l'identifiant est inconnu. */
  changerEtape(id: number, etape: string, dateDemarrage: string | null): Promise<ProspectRecord | null>;
  /** Enregistre l'état, le CA et la date de vérification. Rend la fiche à jour, ou null si l'identifiant est inconnu. */
  enregistrerVerification(
    id: number,
    verification: Pick<ProspectRecord, "ca"> & Verification,
  ): Promise<ProspectRecord | null>;
  /** Modifie les champs donnés. Rend la fiche à jour, ou null si l'identifiant est inconnu. Rejette un SIREN déjà pris. */
  mettreAJour(id: number, champs: ModificationProspect): Promise<ProspectRecord | null>;
  /** Supprime une fiche. Rend faux si l'identifiant est inconnu. */
  supprimer(id: number): Promise<boolean>;
  /** Toutes les fiches, la plus récente en tête. */
  lister(): Promise<ProspectRecord[]>;
}

/** Une fiche enregistrée : les champs non fournis sont vides, la fiche n'est pas en sommeil. */
export function completerFiche(id: number, prospect: NouveauProspect): ProspectRecord {
  return {
    id,
    nom: prospect.nom,
    siren: prospect.siren,
    etape: prospect.etape,
    aCompleter: prospect.aCompleter,
    provenance: prospect.provenance,
    dirigeant: prospect.dirigeant ?? null,
    telephone: prospect.telephone ?? null,
    email: prospect.email ?? null,
    site: prospect.site ?? null,
    ville: prospect.ville ?? null,
    taille: prospect.taille ?? null,
    ca: prospect.ca ?? null,
    raison: prospect.raison ?? null,
    segment: prospect.segment ?? null,
    dateDemarrage: prospect.dateDemarrage ?? null,
    enSommeil: prospect.enSommeil ?? false,
    etatEntreprise: null,
    caAnnee: null,
    verifieLe: null,
    oppose: prospect.oppose ?? false,
    dateEtape: prospect.dateEtape ?? null,
    relancesFaites: 0,
    derniereRelance: null,
  };
}

export function createInMemoryProspectRepository(): ProspectRepository {
  const fiches: ProspectRecord[] = [];
  let prochainId = 1;

  function modifier(id: number, champs: Partial<Omit<ProspectRecord, "id">>): ProspectRecord | null {
    const fiche = fiches.find((f) => f.id === id);
    if (!fiche) return null;
    Object.assign(fiche, champs);
    return { ...fiche };
  }

  return {
    async ajouter(prospect) {
      if (prospect.siren !== null && fiches.some((f) => f.siren === prospect.siren)) {
        throw new Error(`SIREN déjà enregistré : ${prospect.siren}`);
      }
      const fiche = completerFiche(prochainId++, prospect);
      fiches.push(fiche);
      return { ...fiche };
    },
    async trouverParSiren(siren) {
      const fiche = fiches.find((f) => f.siren === siren);
      return fiche ? { ...fiche } : null;
    },
    async trouverParId(id) {
      const fiche = fiches.find((f) => f.id === id);
      return fiche ? { ...fiche } : null;
    },
    async changerEtape(id, etape, dateDemarrage) {
      return modifier(id, { etape, dateDemarrage });
    },
    async enregistrerVerification(id, verification) {
      return modifier(id, verification);
    },
    async mettreAJour(id, champs) {
      const siren = champs.siren;
      if (siren && fiches.some((f) => f.siren === siren && f.id !== id)) {
        throw new Error(`SIREN déjà enregistré : ${siren}`);
      }
      return modifier(id, champs);
    },
    async supprimer(id) {
      const index = fiches.findIndex((f) => f.id === id);
      if (index === -1) return false;
      fiches.splice(index, 1);
      return true;
    },
    async lister() {
      return fiches.map((f) => ({ ...f })).reverse();
    },
  };
}
