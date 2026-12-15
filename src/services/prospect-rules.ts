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
export type ErreursAjout = { general?: string; nom?: string; siren?: string };
export type ResultatValidation =
  | { ok: true; valeurs: { nom: string | null; siren: string | null } }
  | { ok: false; erreurs: ErreursAjout };

/** Retire tous les espaces, y compris insécables : « 123 456 789 » devient « 123456789 ». */
export function normaliserSiren(saisie: string): string {
  return saisie.replace(/[\s\u00a0\u202f]/g, "");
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
  "oppose",
] as const;

/** Les compteurs : tous les groupes sauf les opposés, qui ne sont pas des prospects à travailler (lot 4). */
export const ORDRE_COMPTEURS = ORDRE_AFFICHAGE.filter((groupe) => groupe !== "oppose");

export type GroupeAffichage = (typeof ORDRE_AFFICHAGE)[number];
export type Compteur = { groupe: GroupeAffichage; libelle: string; nombre: number };
type ProspectTriable = { id: number; etape: string; enSommeil: boolean; oppose: boolean };

export type SaisieChangementEtape = { etape: string; dateDemarrage?: string | null };
export type ErreursChangementEtape = { etape?: string; dateDemarrage?: string };
export type ResultatValidationEtape =
  | { ok: true; valeurs: { etape: EtapeCode; dateDemarrage: string | null } }
  | { ok: false; erreurs: ErreursChangementEtape };

export const LIBELLES_GROUPES: Record<GroupeAffichage, string> = {
  ...ETAPES,
  en_sommeil: "En sommeil",
  oppose: "Opposé",
};

/** Le groupe d'affichage d'un prospect : « opposé » d'abord, puis « en sommeil », sinon son étape. */
export function groupeAffichage(prospect: ProspectTriable): GroupeAffichage {
  if (prospect.oppose) return "oppose";
  return prospect.enSommeil ? "en_sommeil" : (prospect.etape as EtapeCode);
}

/**
 * De Gagné à À contacter, puis en sommeil, puis perdus, puis opposés ; la fiche la plus récente en tête dans
 * un groupe.
 */
export function trierPourAffichage<T extends ProspectTriable>(prospects: T[]): T[] {
  const rang = (p: T) => ORDRE_AFFICHAGE.indexOf(groupeAffichage(p));
  return [...prospects].sort((a, b) => rang(a) - rang(b) || b.id - a.id);
}

/**
 * Les 8 compteurs, dans l'ordre de la liste. Un prospect en sommeil ne compte plus dans son étape ; un opposé ne
 * compte nulle part.
 */
export function compterParEtape(prospects: ProspectTriable[]): Compteur[] {
  return ORDRE_COMPTEURS.map((groupe) => ({
    groupe,
    libelle: LIBELLES_GROUPES[groupe],
    nombre: prospects.filter((p) => groupeAffichage(p) === groupe).length,
  }));
}

export function estEtape(code: string): code is EtapeCode {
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

/** Longueur maximale d'un nom d'entreprise, espaces autour retirés : borne ce qu'une saisie peut écrire (#24). */
export const NOM_MAX = 200;

const NOM_TROP_LONG = `Le nom compte au plus ${NOM_MAX} caractères.`;

/** Un identifiant de fiche est un entier strictement positif ; toute autre valeur ne désigne aucune fiche (#26). */
export function estIdentifiant(valeur: unknown): valeur is number {
  return Number.isInteger(valeur) && (valeur as number) > 0;
}

/** Une saisie manuelle est valable avec un nom, un SIREN de 9 chiffres, ou les deux. */
export function validerAjout(saisie: SaisieAjout): ResultatValidation {
  const nom = saisie.nom?.trim() || null;
  const siren = saisie.siren ? normaliserSiren(saisie.siren) || null : null;

  if (nom === null && siren === null) {
    return { ok: false, erreurs: { general: "Indique un nom ou un SIREN." } };
  }
  if (nom !== null && nom.length > NOM_MAX) {
    return { ok: false, erreurs: { nom: NOM_TROP_LONG } };
  }
  if (siren !== null && !/^\d{9}$/.test(siren)) {
    return { ok: false, erreurs: { siren: "Le SIREN compte 9 chiffres." } };
  }
  return { ok: true, valeurs: { nom, siren } };
}

// Lot 4 : ce que l'agent transmet, et la réduction d'un prospect opposé.

/** Les champs de contact d'une fiche, que l'agent remplit et qu'un opposé perd. */
export const CHAMPS_CONTACT = [
  "dirigeant",
  "telephone",
  "email",
  "site",
  "ville",
  "taille",
  "raison",
  "segment",
] as const;

export type ChampContact = (typeof CHAMPS_CONTACT)[number];

/** Ce que l'agent transmet d'une entreprise trouvée. */
export type SaisieAgent = {
  nom?: string | null;
  siren?: string | null;
  /** L'endroit où l'agent l'a trouvée. Obligatoire pour un ajout, facultatif pour compléter une fiche. */
  provenance?: string | null;
  /** Vrai si l'entreprise s'est opposée à la prospection commerciale (mention publique du registre). */
  oppose?: boolean | null;
} & Partial<Record<ChampContact, string | null>>;

export type ErreursAgent = Partial<Record<"nom" | "siren" | "provenance", string>>;

export type ResultatValidationAgent =
  | {
      ok: true;
      valeurs: {
        nom: string;
        siren: string;
        provenance: string | null;
        oppose: boolean;
        /** Seulement les champs de contact fournis (non vides). */
        contact: Partial<Record<ChampContact, string>>;
      };
    }
  | { ok: false; erreurs: ErreursAgent };

function texte(valeur: unknown): string | null {
  return typeof valeur === "string" && valeur.trim() !== "" ? valeur.trim() : null;
}

/** L'agent donne toujours un nom et un SIREN de 9 chiffres ; la provenance, pour un ajout. */
export function validerSaisieAgent(
  saisie: SaisieAgent,
  { provenanceRequise }: { provenanceRequise: boolean },
): ResultatValidationAgent {
  const nom = texte(saisie.nom);
  const siren = texte(saisie.siren) && normaliserSiren(texte(saisie.siren)!);
  const provenance = texte(saisie.provenance);

  const erreurs: ErreursAgent = {};
  if (!nom) erreurs.nom = "Le nom est obligatoire.";
  else if (nom.length > NOM_MAX) erreurs.nom = NOM_TROP_LONG;
  if (!siren || !/^\d{9}$/.test(siren)) erreurs.siren = "Le SIREN compte 9 chiffres.";
  if (provenanceRequise && !provenance) erreurs.provenance = "Indique où le prospect a été trouvé.";
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs };

  const contact: Partial<Record<ChampContact, string>> = {};
  for (const champ of CHAMPS_CONTACT) {
    const valeur = texte(saisie[champ]);
    if (valeur) contact[champ] = valeur;
  }
  return { ok: true, valeurs: { nom: nom!, siren: siren!, provenance, oppose: saisie.oppose === true, contact } };
}

/** Ce qu'un prospect opposé perd : tout sauf son nom et son SIREN. Il n'est plus à compléter ni en sommeil. */
export const REDUCTION_OPPOSE = {
  oppose: true,
  aCompleter: false,
  enSommeil: false,
  dateDemarrage: null,
  ca: null,
  caAnnee: null,
  etatEntreprise: null,
  verifieLe: null,
  ...(Object.fromEntries(CHAMPS_CONTACT.map((champ) => [champ, null])) as Record<ChampContact, null>),
} as const;

// Évolution du lot 2 : le total et le filtre par étape.

/** Le total des prospects suivis : la somme des compteurs, donc sans les opposés. */
export function totalProspects(compteurs: Compteur[]): number {
  return compteurs.reduce((total, compteur) => total + compteur.nombre, 0);
}

/** Les prospects d'un groupe d'affichage (une étape, « en sommeil »…) ; sans groupe, tous. */
export function filtrerParGroupe<T extends ProspectTriable>(prospects: T[], groupe: GroupeAffichage | null): T[] {
  return groupe === null ? prospects : prospects.filter((p) => groupeAffichage(p) === groupe);
}
