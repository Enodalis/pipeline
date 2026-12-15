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
