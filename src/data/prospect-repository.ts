// Couche données : contrat du dépôt de prospects, et sa version en mémoire pour les tests.
// La vraie base est dans sqlite-prospect-repository.ts ; les services ne connaissent que l'interface.

export type ProspectRecord = {
  id: number;
  nom: string | null;
  siren: string | null;
  etape: string;
  aCompleter: boolean;
  provenance: string;
};

export type NouveauProspect = Omit<ProspectRecord, "id">;

export interface ProspectRepository {
  /** Enregistre une fiche. Rejette si le SIREN est déjà enregistré (filet de sécurité). */
  ajouter(prospect: NouveauProspect): Promise<ProspectRecord>;
  trouverParSiren(siren: string): Promise<ProspectRecord | null>;
  /** Toutes les fiches, la plus récente en tête. */
  lister(): Promise<ProspectRecord[]>;
}

export function createInMemoryProspectRepository(): ProspectRepository {
  const fiches: ProspectRecord[] = [];
  let prochainId = 1;

  return {
    async ajouter(prospect) {
      if (prospect.siren !== null && fiches.some((f) => f.siren === prospect.siren)) {
        throw new Error(`SIREN déjà enregistré : ${prospect.siren}`);
      }
      const fiche = { id: prochainId++, ...prospect };
      fiches.push(fiche);
      return { ...fiche };
    },
    async trouverParSiren(siren) {
      const fiche = fiches.find((f) => f.siren === siren);
      return fiche ? { ...fiche } : null;
    },
    async lister() {
      return fiches.map((f) => ({ ...f })).reverse();
    },
  };
}
