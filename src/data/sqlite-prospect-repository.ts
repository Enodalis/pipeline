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
import { CHAMPS, COLONNES, MIGRATIONS, type Ligne, versFiche, versParametres } from "./schema";

export type SqliteProspectRepository = ProspectRepository & { fermer(): void };

/** Emplacement par défaut, remplaçable par la variable PIPELINE_DB_PATH. Le dossier data/ est ignoré par git. */
const CHEMIN_PAR_DEFAUT = "data/pipeline.db";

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
export function cheminParDefaut(env: Record<string, string | undefined> = process.env): string {
  // Chemin résolu à l'exécution : on dit à Turbopack de ne pas tracer le projet entier pour ce fichier.
  return resolve(/*turbopackIgnore: true*/ env.PIPELINE_DB_PATH ?? CHEMIN_PAR_DEFAUT);
}

/** La base SQLite du PC, à l'emplacement donné par l'environnement. */
export function createDefaultSqliteBase(env: Record<string, string | undefined> = process.env): SqliteBase {
  return createSqliteBase(cheminParDefaut(env));
}

export function createDefaultProspectRepository(): SqliteProspectRepository {
  return createSqliteProspectRepository(cheminParDefaut());
}
