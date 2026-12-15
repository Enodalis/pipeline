// Règles de relance, pures : ni horloge, ni base, ni React (lot 5).

export type ReglagesRelance = {
  /** Après une proposition envoyée : jours depuis l'envoi, pour chaque relance. */
  delaisProposition: number[];
  /** Aux autres étapes : jours entre deux relances. */
  delaiHebdo: number;
  /** Relances sans réponse avant la mise en sommeil. */
  maxRelances: number;
  /** Mois avant le rappel d'un prospect en sommeil. */
  rappelSommeilMois: number;
};

export const REGLAGES_PAR_DEFAUT: ReglagesRelance = {
  delaisProposition: [3, 7, 14, 21],
  delaiHebdo: 7,
  maxRelances: 4,
  rappelSommeilMois: 3,
};

export type EtatRelance = {
  etape: string;
  dateEtape: string | null;
  relancesFaites: number;
  derniereRelance: string | null;
  oppose: boolean;
  aCompleter: boolean;
  enSommeil: boolean;
};

/** Ajoute des jours à une date AAAA-MM-JJ, au calendrier (sans fuseau horaire). */
export function ajouterJours(date: string, jours: number): string {
  const [annee, mois, jour] = date.split("-").map(Number);
  return new Date(Date.UTC(annee, mois - 1, jour + jours)).toISOString().slice(0, 10);
}

/** Pas de relance pour un opposé, une fiche à compléter, un gagné (devenu client) ou un perdu. */
function sansRelance(prospect: EtatRelance): boolean {
  return prospect.oppose || prospect.aCompleter || prospect.etape === "gagne" || prospect.etape === "perdu";
}

/**
 * La date de la prochaine relance, ou null s'il n'y en a pas.
 * - Après une proposition envoyée : un calendrier fixe compté depuis l'envoi (J+3, J+7, J+14, J+21 par défaut) ;
 *   au-delà, une relance par semaine depuis la dernière.
 * - Aux autres étapes : une relance par semaine, depuis la dernière relance ou l'entrée dans l'étape.
 */
export function prochaineRelance(prospect: EtatRelance, reglages: ReglagesRelance): string | null {
  if (sansRelance(prospect) || prospect.dateEtape === null) return null;
  const { relancesFaites, dateEtape, derniereRelance } = prospect;
  if (prospect.etape === "proposition_envoyee" && relancesFaites < reglages.delaisProposition.length) {
    return ajouterJours(dateEtape, reglages.delaisProposition[relancesFaites]);
  }
  return ajouterJours(derniereRelance ?? dateEtape, reglages.delaiHebdo);
}

/** L'étiquette « À relancer » : la date prévue est atteinte (dates AAAA-MM-JJ, comparables comme du texte). */
export function estARelancer(prospect: EtatRelance, aujourdhui: string, reglages: ReglagesRelance): boolean {
  const prevue = prochaineRelance(prospect, reglages);
  return prevue !== null && prevue <= aujourdhui;
}

/** Les prospects à relancer d'abord, chaque groupe gardant son ordre. */
export function trierRelancesDabord<T extends { aRelancer: boolean }>(prospects: T[]): T[] {
  return [...prospects.filter((p) => p.aRelancer), ...prospects.filter((p) => !p.aRelancer)];
}
