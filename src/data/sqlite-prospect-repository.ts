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

type Ligne = {
  id: number;
  nom: string | null;
  siren: string | null;
  etape: string;
  a_completer: number;
  provenance: string;
  dirigeant: string | null;
  telephone: string | null;
  email: string | null;
  site: string | null;
  ville: string | null;
  taille: string | null;
  ca: number | null;
  raison: string | null;
  segment: string | null;
  date_demarrage: string | null;
  en_sommeil: number;
};

function versFiche(ligne: Ligne): ProspectRecord {
  return {
    id: ligne.id,
    nom: ligne.nom,
    siren: ligne.siren,
    etape: ligne.etape,
    aCompleter: ligne.a_completer === 1,
    provenance: ligne.provenance,
    dirigeant: ligne.dirigeant,
    telephone: ligne.telephone,
    email: ligne.email,
    site: ligne.site,
    ville: ligne.ville,
    taille: ligne.taille,
    ca: ligne.ca,
    raison: ligne.raison,
    segment: ligne.segment,
    dateDemarrage: ligne.date_demarrage,
    enSommeil: ligne.en_sommeil === 1,
  };
}

export function createSqliteProspectRepository(chemin: string): SqliteProspectRepository {
  mkdirSync(dirname(chemin), { recursive: true });
  const db = new DatabaseSync(chemin);
  migrer(db);

  const inserer = db.prepare(
    `INSERT INTO prospects (nom, siren, etape, a_completer, provenance, dirigeant, telephone, email, site,
                            ville, taille, ca, raison, segment, date_demarrage, en_sommeil)
     VALUES (:nom, :siren, :etape, :aCompleter, :provenance, :dirigeant, :telephone, :email, :site,
             :ville, :taille, :ca, :raison, :segment, :dateDemarrage, :enSommeil)
     RETURNING *`,
  );
  const parSiren = db.prepare("SELECT * FROM prospects WHERE siren = ?");
  const parId = db.prepare("SELECT * FROM prospects WHERE id = ?");
  const majEtape = db.prepare(
    "UPDATE prospects SET etape = :etape, date_demarrage = :dateDemarrage WHERE id = :id RETURNING *",
  );
  const toutes = db.prepare("SELECT * FROM prospects ORDER BY id DESC");

  return {
    async ajouter(prospect: NouveauProspect) {
      const { id: _id, ...fiche } = completerFiche(0, prospect);
      void _id;
      const ligne = inserer.get({
        ...fiche,
        aCompleter: fiche.aCompleter ? 1 : 0,
        enSommeil: fiche.enSommeil ? 1 : 0,
      }) as Ligne;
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
      const ligne = majEtape.get({ id, etape, dateDemarrage }) as Ligne | undefined;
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
