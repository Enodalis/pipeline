// Couche données : dépôt de prospects sur SQLite, avec le driver intégré à Node (node:sqlite).
// Seul fichier qui connaît le driver et l'emplacement de la base.
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  completerFiche,
  type NouveauProspect,
  type ProspectRecord,
  type ProspectRepository,
} from "./prospect-repository";
import type { ReglagesEnregistres, ReglagesRepository } from "./reglages-repository";

export type SqliteProspectRepository = ProspectRepository & { fermer(): void };

/** Emplacement par défaut, remplaçable par la variable PIPELINE_DB_PATH. Le dossier data/ est ignoré par git. */
const CHEMIN_PAR_DEFAUT = "data/pipeline.db";

/**
 * Migrations du schéma, dans l'ordre. La migration N amène la base à la version N (PRAGMA user_version).
 * On n'en modifie jamais une déjà livrée : on en ajoute une nouvelle.
 */
const MIGRATIONS = [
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

function migrer(db: DatabaseSync) {
  const { user_version: version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let cible = version + 1; cible <= MIGRATIONS.length; cible++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[cible - 1]);
      db.exec(`PRAGMA user_version = ${cible}`);
      db.exec("COMMIT");
    } catch (erreur) {
      db.exec("ROLLBACK");
      throw erreur;
    }
  }
}

type Champ = keyof Omit<ProspectRecord, "id">;

/** Chaque champ d'une fiche et sa colonne. Une migration qui ajoute une colonne l'ajoute aussi ici. */
const COLONNES = {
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
const BOOLEENS = new Set<Champ>(["aCompleter", "enSommeil", "oppose"]);

const CHAMPS = Object.keys(COLONNES) as Champ[];

type Valeur = string | number | null;
type Ligne = Record<string, Valeur>;

function versFiche(ligne: Ligne): ProspectRecord {
  const fiche: Record<string, unknown> = { id: ligne.id };
  for (const champ of CHAMPS) {
    const valeur = ligne[COLONNES[champ]];
    fiche[champ] = BOOLEENS.has(champ) ? valeur === 1 : valeur;
  }
  return fiche as ProspectRecord;
}

/** Les paramètres nommés d'une requête : une entrée par colonne, les booléens en 0 ou 1. */
function versParametres(champs: Partial<Omit<ProspectRecord, "id">>): Record<string, Valeur> {
  const parametres: Record<string, Valeur> = {};
  for (const [champ, valeur] of Object.entries(champs) as [Champ, unknown][]) {
    if (!(champ in COLONNES) || valeur === undefined) continue;
    parametres[COLONNES[champ]] = BOOLEENS.has(champ) ? (valeur ? 1 : 0) : (valeur as Valeur);
  }
  return parametres;
}

/** Le dépôt de prospects sur une connexion déjà ouverte et migrée. */
function depotProspects(db: DatabaseSync): ProspectRepository {
  const colonnes = CHAMPS.map((champ) => COLONNES[champ]);
  const inserer = db.prepare(
    `INSERT INTO prospects (${colonnes.join(", ")}) VALUES (${colonnes.map((c) => `:${c}`).join(", ")}) RETURNING *`,
  );
  const parSiren = db.prepare("SELECT * FROM prospects WHERE siren = ?");
  const parId = db.prepare("SELECT * FROM prospects WHERE id = ?");
  const toutes = db.prepare("SELECT * FROM prospects ORDER BY id DESC");
  const supprimerParId = db.prepare("DELETE FROM prospects WHERE id = ?");

  /** Modifie les champs donnés d'une fiche ; null si l'identifiant est inconnu. */
  function modifier(id: number, champs: Partial<Omit<ProspectRecord, "id">>): ProspectRecord | null {
    const parametres = versParametres(champs);
    const affectations = Object.keys(parametres).map((colonne) => `${colonne} = :${colonne}`);
    if (affectations.length === 0) {
      const ligne = parId.get(id) as Ligne | undefined;
      return ligne ? versFiche(ligne) : null;
    }
    const ligne = db
      .prepare(`UPDATE prospects SET ${affectations.join(", ")} WHERE id = :id RETURNING *`)
      .get({ ...parametres, id }) as Ligne | undefined;
    return ligne ? versFiche(ligne) : null;
  }

  return {
    async ajouter(prospect: NouveauProspect) {
      const ligne = inserer.get(versParametres(completerFiche(0, prospect))) as Ligne;
      return versFiche(ligne);
    },
    async trouverParSiren(siren) {
      const ligne = parSiren.get(siren) as Ligne | undefined;
      return ligne ? versFiche(ligne) : null;
    },
    async trouverParId(id) {
      const ligne = parId.get(id) as Ligne | undefined;
      return ligne ? versFiche(ligne) : null;
    },
    async changerEtape(id, etape, dateDemarrage) {
      return modifier(id, { etape, dateDemarrage });
    },
    async enregistrerVerification(id, verification) {
      return modifier(id, verification);
    },
    async mettreAJour(id, champs) {
      return modifier(id, champs);
    },
    async supprimer(id) {
      return Number(supprimerParId.run(id).changes) > 0;
    },
    async lister() {
      return (toutes.all() as Ligne[]).map(versFiche);
    },
  };
}

/** Le dépôt des réglages (lot 6) : une seule ligne, la valeur en JSON. */
function depotReglages(db: DatabaseSync): ReglagesRepository {
  const lire = db.prepare("SELECT valeur FROM reglages WHERE id = 1");
  const ecrire = db.prepare(
    "INSERT INTO reglages (id, valeur) VALUES (1, :valeur) ON CONFLICT (id) DO UPDATE SET valeur = excluded.valeur",
  );
  return {
    async lire() {
      const ligne = lire.get() as { valeur: string } | undefined;
      return ligne ? (JSON.parse(ligne.valeur) as ReglagesEnregistres) : null;
    },
    async enregistrer(reglages) {
      ecrire.run({ valeur: JSON.stringify(reglages) });
    },
  };
}

export type SqliteBase = { prospects: ProspectRepository; reglages: ReglagesRepository; fermer(): void };

/** Ouvre la base (la crée et la migre si besoin) et rend ses dépôts, sur une seule connexion. */
export function createSqliteBase(chemin: string): SqliteBase {
  mkdirSync(dirname(chemin), { recursive: true });
  const db = new DatabaseSync(chemin);
  migrer(db);
  return { prospects: depotProspects(db), reglages: depotReglages(db), fermer: () => db.close() };
}

export function createSqliteProspectRepository(chemin: string): SqliteProspectRepository {
  const base = createSqliteBase(chemin);
  return { ...base.prospects, fermer: base.fermer };
}

/** L'emplacement de la base : PIPELINE_DB_PATH, sinon data/pipeline.db sous le dossier courant. */
function cheminParDefaut(): string {
  // Chemin résolu à l'exécution : on dit à Turbopack de ne pas tracer le projet entier pour ce fichier.
  return resolve(/*turbopackIgnore: true*/ process.env.PIPELINE_DB_PATH ?? CHEMIN_PAR_DEFAUT);
}

export function createDefaultBase(): SqliteBase {
  return createSqliteBase(cheminParDefaut());
}

export function createDefaultProspectRepository(): SqliteProspectRepository {
  return createSqliteProspectRepository(cheminParDefaut());
}
