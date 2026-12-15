import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createInMemoryProspectRepository,
  type NouveauProspect,
  type ProspectRepository,
} from "@/data/prospect-repository";
import {
  createDefaultProspectRepository,
  createSqliteProspectRepository,
} from "@/data/sqlite-prospect-repository";

// Données inventées : le dépôt est public, aucune donnée réelle de prospect.
const courtage: NouveauProspect = {
  nom: "Courtage Exemple",
  siren: null,
  etape: "a_contacter",
  aCompleter: true,
  provenance: "Saisie manuelle",
};
const parSiren: NouveauProspect = { ...courtage, nom: null, siren: "123456789" };

const dossiers: string[] = [];
const aFermer: { fermer(): void }[] = [];

function dossierTemporaire() {
  const dossier = mkdtempSync(join(tmpdir(), "pipeline-test-"));
  dossiers.push(dossier);
  return dossier;
}

function sqliteTemporaire(chemin = join(dossierTemporaire(), "pipeline.db")) {
  const repo = createSqliteProspectRepository(chemin);
  aFermer.push(repo);
  return repo;
}

afterEach(() => {
  for (const repo of aFermer.splice(0)) repo.fermer();
  for (const dossier of dossiers.splice(0)) rmSync(dossier, { recursive: true, force: true });
  delete process.env.PIPELINE_DB_PATH;
});

const implementations: [string, () => ProspectRepository][] = [
  ["en mémoire", () => createInMemoryProspectRepository()],
  ["SQLite", () => sqliteTemporaire()],
];

describe.each(implementations)("couche données : ProspectRepository %s", (_nom, creer) => {
  test("un dépôt neuf est vide", async () => {
    expect(await creer().lister()).toEqual([]);
  });

  test("ajouter rend la fiche avec un identifiant et la liste la contient", async () => {
    const repo = creer();
    const fiche = await repo.ajouter(courtage);
    expect(fiche).toMatchObject(courtage);
    expect(typeof fiche.id).toBe("number");
    expect(await repo.lister()).toEqual([fiche]);
  });

  test("lister rend la fiche la plus récente en tête", async () => {
    const repo = creer();
    const premiere = await repo.ajouter(courtage);
    const seconde = await repo.ajouter(parSiren);
    expect(await repo.lister()).toEqual([seconde, premiere]);
  });

  test("trouverParSiren rend la fiche au SIREN donné, ou null", async () => {
    const repo = creer();
    const fiche = await repo.ajouter(parSiren);
    expect(await repo.trouverParSiren("123456789")).toEqual(fiche);
    expect(await repo.trouverParSiren("987654321")).toBeNull();
  });

  test("refuse une seconde fiche au même SIREN (filet de sécurité)", async () => {
    const repo = creer();
    await repo.ajouter(parSiren);
    await expect(repo.ajouter(parSiren)).rejects.toThrow();
    expect(await repo.lister()).toHaveLength(1);
  });

  test("accepte plusieurs fiches sans SIREN", async () => {
    const repo = creer();
    await repo.ajouter(courtage);
    await repo.ajouter({ ...courtage, nom: "Assurances Fictives" });
    expect(await repo.lister()).toHaveLength(2);
  });
});

describe("couche données : persistance SQLite", () => {
  test("les fiches sont toujours là après fermeture et réouverture de la base", async () => {
    const chemin = join(dossierTemporaire(), "pipeline.db");
    const avant = createSqliteProspectRepository(chemin);
    const fiche = await avant.ajouter(courtage);
    avant.fermer();

    const apres = sqliteTemporaire(chemin);
    expect(await apres.lister()).toEqual([fiche]);
  });

  test("crée le dossier de la base s'il n'existe pas", () => {
    const chemin = join(dossierTemporaire(), "sous-dossier", "pipeline.db");
    sqliteTemporaire(chemin);
    expect(existsSync(chemin)).toBe(true);
  });

  test("le dépôt par défaut utilise PIPELINE_DB_PATH quand elle est définie", () => {
    const chemin = join(dossierTemporaire(), "choisi.db");
    process.env.PIPELINE_DB_PATH = chemin;
    const repo = createDefaultProspectRepository();
    aFermer.push(repo);
    expect(existsSync(chemin)).toBe(true);
  });
});
