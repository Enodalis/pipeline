// Couche données : contrat du dépôt de prospects, et sa version en mémoire pour les tests.
// La vraie base est dans sqlite-prospect-repository.ts ; les services ne connaissent que l'interface.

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
} & ChampsFiche;

/** Une nouvelle fiche : les champs de fiche, la date et la mise en sommeil sont facultatifs. */
export type NouveauProspect = Pick<ProspectRecord, "nom" | "siren" | "etape" | "aCompleter" | "provenance"> &
  Partial<ChampsFiche & Pick<ProspectRecord, "dateDemarrage" | "enSommeil">>;

export interface ProspectRepository {
  /** Enregistre une fiche. Rejette si le SIREN est déjà enregistré (filet de sécurité). */
  ajouter(prospect: NouveauProspect): Promise<ProspectRecord>;
  trouverParSiren(siren: string): Promise<ProspectRecord | null>;
  trouverParId(id: number): Promise<ProspectRecord | null>;
  /** Change l'étape et la date de démarrage. Rend la fiche à jour, ou null si l'identifiant est inconnu. */
  changerEtape(id: number, etape: string, dateDemarrage: string | null): Promise<ProspectRecord | null>;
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
  };
}

export function createInMemoryProspectRepository(): ProspectRepository {
  const fiches: ProspectRecord[] = [];
  let prochainId = 1;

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
      const fiche = fiches.find((f) => f.id === id);
      if (!fiche) return null;
      fiche.etape = etape;
      fiche.dateDemarrage = dateDemarrage;
      return { ...fiche };
    },
    async lister() {
      return fiches.map((f) => ({ ...f })).reverse();
    },
  };
}
