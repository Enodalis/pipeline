// Couche données : dépôt de prospects sur SQLite, avec le driver intégré à Node (node:sqlite).
// Seul fichier qui connaît le driver et l'emplacement de la base.
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { NouveauProspect, ProspectRecord, ProspectRepository } from "./prospect-repository";

export type SqliteProspectRepository = ProspectRepository & { fermer(): void };

/** Emplacement par défaut, remplaçable par la variable PIPELINE_DB_PATH. Le dossier data/ est ignoré par git. */
const CHEMIN_PAR_DEFAUT = "data/pipeline.db";

const VERSION_SCHEMA = 1;

type Ligne = {
  id: number;
  nom: string | null;
  siren: string | null;
  etape: string;
  a_completer: number;
  provenance: string;
};

function migrer(db: DatabaseSync) {
  const { user_version: version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  if (version >= VERSION_SCHEMA) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS prospects (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      nom         TEXT,
      siren       TEXT,
      etape       TEXT    NOT NULL,
      a_completer INTEGER NOT NULL DEFAULT 0,
      provenance  TEXT    NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS prospects_siren_unique ON prospects (siren) WHERE siren IS NOT NULL;
    PRAGMA user_version = ${VERSION_SCHEMA};
  `);
}

function versFiche(ligne: Ligne): ProspectRecord {
  return {
    id: ligne.id,
    nom: ligne.nom,
    siren: ligne.siren,
    etape: ligne.etape,
    aCompleter: ligne.a_completer === 1,
    provenance: ligne.provenance,
  };
}

export function createSqliteProspectRepository(chemin: string): SqliteProspectRepository {
  mkdirSync(dirname(chemin), { recursive: true });
  const db = new DatabaseSync(chemin);
  migrer(db);

  const inserer = db.prepare(
    `INSERT INTO prospects (nom, siren, etape, a_completer, provenance)
     VALUES (:nom, :siren, :etape, :aCompleter, :provenance)
     RETURNING *`,
  );
  const parSiren = db.prepare("SELECT * FROM prospects WHERE siren = ?");
  const toutes = db.prepare("SELECT * FROM prospects ORDER BY id DESC");

  return {
    async ajouter(prospect: NouveauProspect) {
      const ligne = inserer.get({
        nom: prospect.nom,
        siren: prospect.siren,
        etape: prospect.etape,
        aCompleter: prospect.aCompleter ? 1 : 0,
        provenance: prospect.provenance,
      }) as Ligne;
      return versFiche(ligne);
    },
    async trouverParSiren(siren) {
      const ligne = parSiren.get(siren) as Ligne | undefined;
      return ligne ? versFiche(ligne) : null;
    },
    async lister() {
      return (toutes.all() as Ligne[]).map(versFiche);
    },
    fermer() {
      db.close();
    },
  };
}

export function createDefaultProspectRepository(): SqliteProspectRepository {
  // Chemin résolu à l'exécution : on dit à Turbopack de ne pas tracer le projet entier pour ce fichier.
  return createSqliteProspectRepository(
    resolve(/*turbopackIgnore: true*/ process.env.PIPELINE_DB_PATH ?? CHEMIN_PAR_DEFAUT),
  );
}
