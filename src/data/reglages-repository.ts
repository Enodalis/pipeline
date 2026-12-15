// Couche données : les réglages des relances (lot 6). Une seule ligne de réglages pour tout le CRM.

export type ReglagesEnregistres = {
  delaisProposition: number[];
  delaiHebdo: number;
  maxRelances: number;
  rappelSommeilMois: number;
};

export interface ReglagesRepository {
  /** Les réglages enregistrés, ou null s'ils n'ont jamais été modifiés. */
  lire(): Promise<ReglagesEnregistres | null>;
  enregistrer(reglages: ReglagesEnregistres): Promise<void>;
}

export function createInMemoryReglagesRepository(): ReglagesRepository {
  let enregistres: ReglagesEnregistres | null = null;
  return {
    async lire() {
      return enregistres && { ...enregistres, delaisProposition: [...enregistres.delaisProposition] };
    },
    async enregistrer(reglages) {
      enregistres = { ...reglages, delaisProposition: [...reglages.delaisProposition] };
    },
  };
}
