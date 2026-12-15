// Couche données : le schéma de la base, commun à SQLite (sur le PC) et à Turso (en production).
// Les migrations et la correspondance champ ↔ colonne vivent ici seulement.
import type { ProspectRecord } from "./prospect-repository";

/**
 * Migrations du schéma, dans l'ordre. La migration N amène la base à la version N (PRAGMA user_version sur
 * SQLite, table schema_version sur Turso). On n'en modifie jamais une déjà livrée : on en ajoute une nouvelle.
 */
export const MIGRATIONS = [
  // 1 · lot 1 : la fiche minimale et le filet de sécurité sur le SIREN.
  `CREATE TABLE IF NOT EXISTS prospects (
     id          INTEGER PRIMARY KEY AUTOINCREMENT,
     nom         TEXT,
     siren       TEXT,
     etape       TEXT    NOT NULL,
     a_completer INTEGER NOT NULL DEFAULT 0,
     provenance  TEXT    NOT NULL
   );
   CREATE UNIQUE INDEX IF NOT EXISTS prospects_siren_unique ON prospects (siren) WHERE siren IS NOT NULL;`,
  // 2 · lot 2 : la fiche complète, la date de démarrage d'un gagné, la mise en sommeil.
  `ALTER TABLE prospects ADD COLUMN dirigeant TEXT;
   ALTER TABLE prospects ADD COLUMN telephone TEXT;
   ALTER TABLE prospects ADD COLUMN email TEXT;
   ALTER TABLE prospects ADD COLUMN site TEXT;
   ALTER TABLE prospects ADD COLUMN ville TEXT;
   ALTER TABLE prospects ADD COLUMN taille TEXT;
   ALTER TABLE prospects ADD COLUMN ca INTEGER;
   ALTER TABLE prospects ADD COLUMN raison TEXT;
   ALTER TABLE prospects ADD COLUMN segment TEXT;
   ALTER TABLE prospects ADD COLUMN date_demarrage TEXT;
   ALTER TABLE prospects ADD COLUMN en_sommeil INTEGER NOT NULL DEFAULT 0;`,
  // 3 · lot 3 : la vérification auprès de la source publique (état, année du CA, date de vérification).
  `ALTER TABLE prospects ADD COLUMN etat_entreprise TEXT;
   ALTER TABLE prospects ADD COLUMN ca_annee INTEGER;
   ALTER TABLE prospects ADD COLUMN verifie_le TEXT;`,
  // 4 · lot 4 : la marque « opposé » à la prospection commerciale.
  `ALTER TABLE prospects ADD COLUMN oppose INTEGER NOT NULL DEFAULT 0;`,
  // 5 · lot 5 : les relances (entrée dans l'étape, relances faites, dernière relance).
  `ALTER TABLE prospects ADD COLUMN date_etape TEXT;
   ALTER TABLE prospects ADD COLUMN relances_faites INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE prospects ADD COLUMN derniere_relance TEXT;`,
  // 6 · lot 6 : les réglages des relances, une seule ligne.
  `CREATE TABLE IF NOT EXISTS reglages (
     id     INTEGER PRIMARY KEY CHECK (id = 1),
     valeur TEXT    NOT NULL
   );`,
];

export type Champ = keyof Omit<ProspectRecord, "id">;

/** Chaque champ d'une fiche et sa colonne. Une migration qui ajoute une colonne l'ajoute aussi ici. */
export const COLONNES = {
  nom: "nom",
  siren: "siren",
  etape: "etape",
  aCompleter: "a_completer",
  provenance: "provenance",
  dirigeant: "dirigeant",
  telephone: "telephone",
  email: "email",
  site: "site",
  ville: "ville",
  taille: "taille",
  ca: "ca",
  raison: "raison",
  segment: "segment",
  dateDemarrage: "date_demarrage",
  enSommeil: "en_sommeil",
  etatEntreprise: "etat_entreprise",
  caAnnee: "ca_annee",
  verifieLe: "verifie_le",
  oppose: "oppose",
  dateEtape: "date_etape",
  relancesFaites: "relances_faites",
  derniereRelance: "derniere_relance",
} as const satisfies Record<Champ, string>;

/** Les champs booléens, stockés 0 ou 1. */
export const BOOLEENS = new Set<Champ>(["aCompleter", "enSommeil", "oppose"]);

export const CHAMPS = Object.keys(COLONNES) as Champ[];

export type Valeur = string | number | null;
export type Ligne = Record<string, Valeur>;

export function versFiche(ligne: Ligne): ProspectRecord {
  const fiche: Record<string, unknown> = { id: ligne.id };
  for (const champ of CHAMPS) {
    const valeur = ligne[COLONNES[champ]];
    fiche[champ] = BOOLEENS.has(champ) ? valeur === 1 : valeur;
  }
  return fiche as ProspectRecord;
}

/** Les paramètres nommés d'une requête : une entrée par colonne, les booléens en 0 ou 1. */
export function versParametres(champs: Partial<Omit<ProspectRecord, "id">>): Record<string, Valeur> {
  const parametres: Record<string, Valeur> = {};
  for (const [champ, valeur] of Object.entries(champs) as [Champ, unknown][]) {
    // Object.hasOwn et non `in` : une clé héritée du prototype (toString…) n'est pas une colonne.
    if (!Object.hasOwn(COLONNES, champ) || valeur === undefined) continue;
    parametres[COLONNES[champ]] = BOOLEENS.has(champ) ? (valeur ? 1 : 0) : (valeur as Valeur);
  }
  return parametres;
}
