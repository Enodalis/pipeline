// Couche données : le choix de la base. Turso (production) si TURSO_DATABASE_URL est définie, sinon SQLite sur
// le PC (PIPELINE_DB_PATH, ou data/pipeline.db). Seul point d'entrée de container.ts dans la couche données.
import type { ProspectRepository } from "./prospect-repository";
import type { ReglagesRepository } from "./reglages-repository";
import { createDefaultSqliteBase } from "./sqlite-prospect-repository";
import { createTursoBase } from "./turso-prospect-repository";

export type Base = { prospects: ProspectRepository; reglages: ReglagesRepository; fermer(): void };

/**
 * La base de l'environnement donné. Sur Turso, le schéma n'est pas appliqué à l'ouverture (pnpm db:migrer) ;
 * sur SQLite, il l'est, comme avant.
 */
export function createDefaultBase(env: Record<string, string | undefined> = process.env): Base {
  const url = env.TURSO_DATABASE_URL;
  if (url) return createTursoBase({ url, authToken: env.TURSO_AUTH_TOKEN });
  return createDefaultSqliteBase(env);
}
