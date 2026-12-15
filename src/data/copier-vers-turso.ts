// Couche données : copie la base SQLite du PC (PIPELINE_DB_PATH, sinon data/pipeline.db) vers la base Turso.
// Lancé à la main par `pnpm --silent db:copier`, après `db:migrer`, avec les variables de .env.turso (ignoré par
// git). Répond en JSON ; code de sortie 1 si une variable manque ou si la copie est refusée.
import { copierSqliteVersTurso } from "./copie-sqlite-turso";
import { cheminParDefaut } from "./sqlite-prospect-repository";

async function principal() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    throw new Error("TURSO_DATABASE_URL absente : la renseigner, avec TURSO_AUTH_TOKEN, dans .env.turso.");
  }
  const source = cheminParDefaut();
  const copie = await copierSqliteVersTurso(source, { url, authToken: process.env.TURSO_AUTH_TOKEN });
  console.log(JSON.stringify({ source, ...copie }));
}

principal().catch((erreur: unknown) => {
  console.log(JSON.stringify({ erreur: erreur instanceof Error ? erreur.message : String(erreur) }));
  process.exitCode = 1;
});
