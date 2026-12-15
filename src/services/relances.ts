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
 * En sommeil : mis en sommeil au clic « Relancé », ou parce qu'il a déjà fait autant de relances que le réglage
 * en prévoit (le réglage a baissé depuis). Calculé à la lecture : modifier le réglage s'applique tout de suite.
 */
export function estEnSommeil(prospect: EtatRelance, reglages: ReglagesRelance): boolean {
  if (sansRelance(prospect)) return false;
  return prospect.enSommeil || prospect.relancesFaites >= reglages.maxRelances;
}

/**
 * La date de la prochaine relance, ou null s'il n'y en a pas.
 * - Après une proposition envoyée : un calendrier fixe compté depuis l'envoi (J+3, J+7, J+14, J+21 par défaut) ;
 *   au-delà, une relance par semaine depuis la dernière.
 * - Aux autres étapes : une relance par semaine, depuis la dernière relance ou l'entrée dans l'étape.
 * - En sommeil : le rappel, quelques mois après la dernière relance.
 */
export function prochaineRelance(prospect: EtatRelance, reglages: ReglagesRelance): string | null {
  if (sansRelance(prospect) || prospect.dateEtape === null) return null;
  const { relancesFaites, dateEtape, derniereRelance } = prospect;
  // En sommeil : un rappel, quelques mois après la dernière relance, pour revenir avec un nouvel angle (lot 6).
  if (estEnSommeil(prospect, reglages)) return ajouterMois(derniereRelance ?? dateEtape, reglages.rappelSommeilMois);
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

// Lot 6 : mise en sommeil et réglages.

/** Ajoute des mois à une date AAAA-MM-JJ ; le 31 janvier plus un mois donne le dernier jour de février. */
export function ajouterMois(date: string, mois: number): string {
  const [annee, moisDepart, jour] = date.split("-").map(Number);
  const cible = new Date(Date.UTC(annee, moisDepart - 1 + mois, 1));
  const dernierJour = new Date(Date.UTC(cible.getUTCFullYear(), cible.getUTCMonth() + 1, 0)).getUTCDate();
  cible.setUTCDate(Math.min(jour, dernierJour));
  return cible.toISOString().slice(0, 10);
}

export type ErreursReglages = Partial<Record<keyof ReglagesRelance, string>>;

const entier = (valeur: unknown, min: number, max: number): valeur is number =>
  Number.isInteger(valeur) && (valeur as number) >= min && (valeur as number) <= max;

/** Des réglages raisonnables : délais de proposition croissants, bornes pour éviter les fautes de frappe. */
export function validerReglages(
  saisie: ReglagesRelance,
): { ok: true; reglages: ReglagesRelance } | { ok: false; erreurs: ErreursReglages } {
  const erreurs: ErreursReglages = {};
  const delais = saisie.delaisProposition;
  const croissants =
    Array.isArray(delais) &&
    delais.length > 0 &&
    delais.every((jours, i) => entier(jours, 1, 365) && (i === 0 || jours > delais[i - 1]));
  if (!croissants) erreurs.delaisProposition = "Des jours croissants, entre 1 et 365, séparés par des virgules.";
  if (!entier(saisie.delaiHebdo, 1, 90)) erreurs.delaiHebdo = "Un nombre de jours entre 1 et 90.";
  if (!entier(saisie.maxRelances, 1, 20)) erreurs.maxRelances = "Un nombre entre 1 et 20.";
  if (!entier(saisie.rappelSommeilMois, 1, 24)) erreurs.rappelSommeilMois = "Un nombre de mois entre 1 et 24.";
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs };
  const { delaiHebdo, maxRelances, rappelSommeilMois } = saisie;
  return { ok: true, reglages: { delaisProposition: [...delais], delaiHebdo, maxRelances, rappelSommeilMois } };
}
