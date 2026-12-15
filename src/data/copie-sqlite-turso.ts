// Couche données : copie la base SQLite du PC vers la base Turso, une fois, au passage en production.
import { existsSync } from "node:fs";
import { createSqliteBase } from "./sqlite-prospect-repository";
import { importerDansTurso, type TursoConfig } from "./turso-prospect-repository";

/**
 * Lit toutes les fiches et les réglages de la base SQLite au chemin donné et les écrit dans la base Turso, qui
 * doit être migrée et vide (voir importerDansTurso). La base SQLite n'est pas modifiée, sauf pour mettre son
 * schéma à jour comme à chaque ouverture ; un fichier absent est refusé plutôt que créé vide.
 */
export async function copierSqliteVersTurso(
  chemin: string,
  config: TursoConfig,
): Promise<{ prospects: number; reglages: boolean }> {
  if (!existsSync(chemin)) throw new Error(`Base SQLite introuvable : ${chemin}`);
  const source = createSqliteBase(chemin);
  let contenu;
  try {
    contenu = { prospects: await source.prospects.lister(), reglages: await source.reglages.lire() };
  } finally {
    source.fermer();
  }
  return importerDansTurso(config, contenu);
}
