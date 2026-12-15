import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createDefaultBase } from "@/data/base";
import { supprimerDossier } from "../fixtures/dossier-temporaire";

// Le choix de la base : Turso si TURSO_DATABASE_URL est définie, sinon SQLite sur le PC.

const dossiers: string[] = [];
const aFermer: { fermer(): void }[] = [];

function dossierTemporaire() {
  const dossier = mkdtempSync(join(tmpdir(), "pipeline-base-"));
  dossiers.push(dossier);
  return dossier;
}

afterEach(async () => {
  for (const base of aFermer.splice(0)) base.fermer();
  for (const dossier of dossiers.splice(0)) await supprimerDossier(dossier);
});

describe("couche données : base par défaut", () => {
  test("sans TURSO_DATABASE_URL, c'est SQLite au chemin PIPELINE_DB_PATH, créée et migrée", async () => {
    const chemin = join(dossierTemporaire(), "pipeline.db");
    const base = createDefaultBase({ PIPELINE_DB_PATH: chemin });
    aFermer.push(base);
    expect(existsSync(chemin)).toBe(true);
    expect(await base.prospects.lister()).toEqual([]);
  });

  test("une TURSO_DATABASE_URL vide compte comme absente", () => {
    const chemin = join(dossierTemporaire(), "pipeline.db");
    const base = createDefaultBase({ PIPELINE_DB_PATH: chemin, TURSO_DATABASE_URL: "" });
    aFermer.push(base);
    expect(existsSync(chemin)).toBe(true);
  });

  test("avec TURSO_DATABASE_URL, c'est Turso, qui ne migre pas seul : une base vide refuse de servir", async () => {
    const url = pathToFileURL(join(dossierTemporaire(), "turso.db")).href;
    const base = createDefaultBase({ TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: "jeton-fictif" });
    aFermer.push(base);
    await expect(base.prospects.lister()).rejects.toThrow(/db:migrer/);
  });
});
