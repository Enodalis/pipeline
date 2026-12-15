// Règles métier pures de la saisie d'un prospect : ni React, ni Next, ni base.

/** Étapes du pipeline, dans l'ordre d'avancement. Le lot 1 n'utilise que « À contacter ». */
export const ETAPES = {
  a_contacter: "À contacter",
  contacte: "Contacté",
  demo_reservee: "Démo réservée",
  demo_faite: "Démo faite",
  proposition_envoyee: "Proposition envoyée",
  gagne: "Gagné",
  perdu: "Perdu",
} as const;

export type EtapeCode = keyof typeof ETAPES;

export const PROVENANCE_SAISIE_MANUELLE = "Saisie manuelle";

export type SaisieAjout = { nom?: string | null; siren?: string | null };
export type ErreursAjout = { general?: string; siren?: string };
export type ResultatValidation =
  | { ok: true; valeurs: { nom: string | null; siren: string | null } }
  | { ok: false; erreurs: ErreursAjout };

/** Retire tous les espaces, y compris insécables : « 123 456 789 » devient « 123456789 ». */
export function normaliserSiren(saisie: string): string {
  return saisie.replace(/[\s  ]/g, "");
}

// Lot 2 : ordre d'affichage, compteurs, changement d'étape.

export const ORDRE_AFFICHAGE = [
  "gagne",
  "proposition_envoyee",
  "demo_faite",
  "demo_reservee",
  "contacte",
  "a_contacter",
  "en_sommeil",
  "perdu",
] as const;

export type GroupeAffichage = (typeof ORDRE_AFFICHAGE)[number];
export type Compteur = { groupe: GroupeAffichage; libelle: string; nombre: number };
type ProspectTriable = { id: number; etape: string; enSommeil: boolean };

export type SaisieChangementEtape = { etape: string; dateDemarrage?: string | null };
export type ErreursChangementEtape = { etape?: string; dateDemarrage?: string };
export type ResultatValidationEtape =
  | { ok: true; valeurs: { etape: EtapeCode; dateDemarrage: string | null } }
  | { ok: false; erreurs: ErreursChangementEtape };

export const LIBELLES_GROUPES: Record<GroupeAffichage, string> = { ...ETAPES, en_sommeil: "En sommeil" };

/** Le groupe d'affichage d'un prospect : son étape, sauf s'il est en sommeil. */
export function groupeAffichage(prospect: ProspectTriable): GroupeAffichage {
  return prospect.enSommeil ? "en_sommeil" : (prospect.etape as EtapeCode);
}

/** De Gagné à À contacter, puis en sommeil, puis perdus ; la fiche la plus récente en tête dans un groupe. */
export function trierPourAffichage<T extends ProspectTriable>(prospects: T[]): T[] {
  const rang = (p: T) => ORDRE_AFFICHAGE.indexOf(groupeAffichage(p));
  return [...prospects].sort((a, b) => rang(a) - rang(b) || b.id - a.id);
}

/** Les 8 compteurs, dans l'ordre de la liste. Un prospect en sommeil ne compte plus dans son étape. */
export function compterParEtape(prospects: ProspectTriable[]): Compteur[] {
  return ORDRE_AFFICHAGE.map((groupe) => ({
    groupe,
    libelle: LIBELLES_GROUPES[groupe],
    nombre: prospects.filter((p) => groupeAffichage(p) === groupe).length,
  }));
}

function estEtape(code: string): code is EtapeCode {
  return Object.hasOwn(ETAPES, code);
}

/** Vrai pour une date AAAA-MM-JJ qui existe au calendrier. */
function estDateValide(date: string): boolean {
  const morceaux = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!morceaux) return false;
  const [annee, mois, jour] = morceaux.slice(1).map(Number);
  const reelle = new Date(Date.UTC(annee, mois - 1, jour));
  return reelle.getUTCFullYear() === annee && reelle.getUTCMonth() === mois - 1 && reelle.getUTCDate() === jour;
}

/**
 * Toute étape peut suivre toute autre (on peut sauter une étape). « Gagné » exige sa date de démarrage ;
 * hors de « Gagné », la date est effacée.
 */
export function validerChangementEtape(saisie: SaisieChangementEtape): ResultatValidationEtape {
  if (!estEtape(saisie.etape)) {
    return { ok: false, erreurs: { etape: "Choisis une étape." } };
  }
  if (saisie.etape !== "gagne") {
    return { ok: true, valeurs: { etape: saisie.etape, dateDemarrage: null } };
  }
  const date = saisie.dateDemarrage?.trim() ?? "";
  if (!estDateValide(date)) {
    return { ok: false, erreurs: { dateDemarrage: "Indique la date de démarrage." } };
  }
  return { ok: true, valeurs: { etape: "gagne", dateDemarrage: date } };
}

/** Une saisie manuelle est valable avec un nom, un SIREN de 9 chiffres, ou les deux. */
export function validerAjout(saisie: SaisieAjout): ResultatValidation {
  const nom = saisie.nom?.trim() || null;
  const siren = saisie.siren ? normaliserSiren(saisie.siren) || null : null;

  if (nom === null && siren === null) {
    return { ok: false, erreurs: { general: "Indique un nom ou un SIREN." } };
  }
  if (siren !== null && !/^\d{9}$/.test(siren)) {
    return { ok: false, erreurs: { siren: "Le SIREN compte 9 chiffres." } };
  }
  return { ok: true, valeurs: { nom, siren } };
}
