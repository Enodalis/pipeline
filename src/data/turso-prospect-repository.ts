// Couche données : dépôts de prospects et de réglages sur Turso (libSQL), la base de production.
// Seul fichier qui connaît le client libSQL. Mêmes migrations et mêmes colonnes que SQLite (schema.ts).
import { createClient, type Client, type InStatement } from "@libsql/client";
import { completerFiche, type ProspectRecord, type ProspectRepository } from "./prospect-repository";
import type { ReglagesEnregistres, ReglagesRepository } from "./reglages-repository";
import { CHAMPS, COLONNES, MIGRATIONS, type Ligne, versFiche, versParametres } from "./schema";

/** L'adresse de la base (libsql://… pour Turso, file:… pour un fichier local) et son jeton d'accès. */
export type TursoConfig = { url: string; authToken?: string };

export type TursoBase = { prospects: ProspectRepository; reglages: ReglagesRepository; fermer(): void };

/** La commande qui applique le schéma : citée dans l'erreur d'une base en retard. */
const COMMANDE_MIGRATION = "pnpm --silent db:migrer";

const ECRIRE_REGLAGES =
  "INSERT INTO reglages (id, valeur) VALUES (1, :valeur) ON CONFLICT (id) DO UPDATE SET valeur = excluded.valeur";

/**
 * La version du schéma est gardée dans une table d'une ligne, pas dans PRAGMA user_version : la table marche
 * à l'identique sur Turso et sur un fichier libSQL local.
 */
const TABLE_VERSION = `CREATE TABLE IF NOT EXISTS schema_version (
  id      INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL
)`;

async function lireVersion(client: Pick<Client, "execute">): Promise<number> {
  const table = await client.execute(
    "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_version'",
  );
  if (table.rows.length === 0) return 0;
  const { rows } = await client.execute("SELECT version FROM schema_version WHERE id = 1");
  return rows.length === 0 ? 0 : Number(rows[0].version);
}

/**
 * Applique les migrations manquantes, chacune dans sa transaction avec la nouvelle version.
 * Rend la version avant et après. Une base à jour n'est pas modifiée.
 */
export async function migrerTurso(config: TursoConfig): Promise<{ versionAvant: number; versionApres: number }> {
  const client = createClient(config);
  try {
    const versionAvant = await lireVersion(client);
    await client.execute(TABLE_VERSION);
    for (let cible = versionAvant + 1; cible <= MIGRATIONS.length; cible++) {
      const transaction = await client.transaction("write");
      try {
        await transaction.executeMultiple(MIGRATIONS[cible - 1]);
        await transaction.execute({
          sql: "INSERT INTO schema_version (id, version) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET version = excluded.version",
          args: [cible],
        });
        await transaction.commit();
      } finally {
        transaction.close();
      }
    }
    return { versionAvant, versionApres: Math.max(versionAvant, MIGRATIONS.length) };
  } finally {
    client.close();
  }
}

/** Refuse de servir une base dont le schéma n'est pas à la version attendue par le code. */
async function verifierSchema(client: Pick<Client, "execute">) {
  const version = await lireVersion(client);
  if (version !== MIGRATIONS.length) {
    throw new Error(
      `Schéma de la base Turso en version ${version}, le code attend la version ${MIGRATIONS.length} : ` +
        `lancer « ${COMMANDE_MIGRATION} » pour l'appliquer.`,
    );
  }
}

function depotProspects(client: Client, pret: () => Promise<void>): ProspectRepository {
  const colonnes = CHAMPS.map((champ) => COLONNES[champ]);
  const inserer = `INSERT INTO prospects (${colonnes.join(", ")}) VALUES (${colonnes.map((c) => `:${c}`).join(", ")}) RETURNING *`;

  /** La première ligne rendue par la requête, en fiche ; null s'il n'y en a pas. */
  async function premiere(requete: InStatement): Promise<ProspectRecord | null> {
    await pret();
    const { rows } = await client.execute(requete);
    return rows.length === 0 ? null : versFiche(rows[0] as unknown as Ligne);
  }

  function parId(id: number) {
    return premiere({ sql: "SELECT * FROM prospects WHERE id = ?", args: [id] });
  }

  /** Modifie les champs donnés d'une fiche ; null si l'identifiant est inconnu. */
  function modifier(id: number, champs: Partial<Omit<ProspectRecord, "id">>) {
    const parametres = versParametres(champs);
    const affectations = Object.keys(parametres).map((colonne) => `${colonne} = :${colonne}`);
    if (affectations.length === 0) return parId(id);
    return premiere({
      sql: `UPDATE prospects SET ${affectations.join(", ")} WHERE id = :id RETURNING *`,
      args: { ...parametres, id },
    });
  }

  return {
    async ajouter(prospect) {
      const fiche = await premiere({ sql: inserer, args: versParametres(completerFiche(0, prospect)) });
      return fiche as ProspectRecord;
    },
    trouverParSiren(siren) {
      return premiere({ sql: "SELECT * FROM prospects WHERE siren = ?", args: [siren] });
    },
    trouverParId: parId,
    changerEtape(id, etape, dateDemarrage) {
      return modifier(id, { etape, dateDemarrage });
    },
    enregistrerVerification(id, verification) {
      return modifier(id, verification);
    },
    mettreAJour: modifier,
    async supprimer(id) {
      await pret();
      const resultat = await client.execute({ sql: "DELETE FROM prospects WHERE id = ?", args: [id] });
      return resultat.rowsAffected > 0;
    },
    async lister() {
      await pret();
      const { rows } = await client.execute("SELECT * FROM prospects ORDER BY id DESC");
      return rows.map((ligne) => versFiche(ligne as unknown as Ligne));
    },
  };
}

/** Le dépôt des réglages : une seule ligne, la valeur en JSON (comme sur SQLite). */
function depotReglages(client: Client, pret: () => Promise<void>): ReglagesRepository {
  return {
    async lire() {
      await pret();
      const { rows } = await client.execute("SELECT valeur FROM reglages WHERE id = 1");
      return rows.length === 0 ? null : (JSON.parse(String(rows[0].valeur)) as ReglagesEnregistres);
    },
    async enregistrer(reglages) {
      await pret();
      await client.execute({ sql: ECRIRE_REGLAGES, args: { valeur: JSON.stringify(reglages) } });
    },
  };
}

/**
 * Ouvre la base Turso et rend ses dépôts, sur un seul client. Par défaut, le schéma n'est pas appliqué ici
 * (c'est le rôle de migrerTurso, lancé à la main) : la première opération vérifie sa version et échoue avec la
 * commande à lancer s'il est en retard. Un échec n'est pas retenu : la base sert dès que le schéma est appliqué.
 * L'option migrer applique le schéma à la première opération (tests, fichier local).
 */
export function createTursoBase(config: TursoConfig, options: { migrer?: boolean } = {}): TursoBase {
  const client = createClient(config);
  let preparation: Promise<void> | undefined;
  const pret = () =>
    (preparation ??= (options.migrer ? migrerTurso(config).then(() => undefined) : verifierSchema(client)).catch(
      (erreur: unknown) => {
        preparation = undefined;
        throw erreur;
      },
    ));
  return {
    prospects: depotProspects(client, pret),
    reglages: depotReglages(client, pret),
    fermer: () => client.close(),
  };
}

/**
 * Écrit dans une base Turso vide des fiches et des réglages lus ailleurs (la base SQLite du PC), tels quels :
 * mêmes identifiants, tous les champs. Une seule transaction : tout est copié, ou rien. Refuse une base dont le
 * schéma n'est pas à jour, ou qui a déjà des fiches ou des réglages.
 */
export async function importerDansTurso(
  config: TursoConfig,
  contenu: { prospects: ProspectRecord[]; reglages: ReglagesEnregistres | null },
): Promise<{ prospects: number; reglages: boolean }> {
  const client = createClient(config);
  try {
    const transaction = await client.transaction("write");
    try {
      await verifierSchema(transaction);
      const { rows } = await transaction.execute(
        "SELECT (SELECT count(*) FROM prospects) AS prospects, (SELECT count(*) FROM reglages) AS reglages",
      );
      const [fiches, reglages] = [Number(rows[0].prospects), Number(rows[0].reglages)];
      if (fiches > 0 || reglages > 0) {
        throw new Error(
          `La base Turso a déjà ${fiches} fiche(s) et ${reglages} ligne(s) de réglages : ` +
            "la copie n'écrit que dans une base vide.",
        );
      }
      const colonnes = ["id", ...CHAMPS.map((champ) => COLONNES[champ])];
      const inserer = `INSERT INTO prospects (${colonnes.join(", ")}) VALUES (${colonnes.map((c) => `:${c}`).join(", ")})`;
      const ecritures: InStatement[] = contenu.prospects.map((fiche) => ({
        sql: inserer,
        args: { ...versParametres(fiche), id: fiche.id },
      }));
      if (contenu.reglages) {
        ecritures.push({ sql: ECRIRE_REGLAGES, args: { valeur: JSON.stringify(contenu.reglages) } });
      }
      if (ecritures.length > 0) await transaction.batch(ecritures);
      await transaction.commit();
    } finally {
      transaction.close();
    }
    return { prospects: contenu.prospects.length, reglages: contenu.reglages !== null };
  } finally {
    client.close();
  }
}
