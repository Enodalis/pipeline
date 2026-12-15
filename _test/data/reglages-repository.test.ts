import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createInMemoryReglagesRepository, type ReglagesRepository } from "@/data/reglages-repository";
import { createSqliteBase } from "@/data/sqlite-prospect-repository";
import { createTursoBase } from "@/data/turso-prospect-repository";
import { supprimerDossier } from "../fixtures/dossier-temporaire";

// Lot 6 : les réglages des relances, enregistrés dans la même base que les prospects.

const dossiers: string[] = [];
const aFermer: { fermer(): void }[] = [];

function cheminTemporaire() {
  const dossier = mkdtempSync(join(tmpdir(), "pipeline-reglages-"));
  dossiers.push(dossier);
  return join(dossier, "pipeline.db");
}

afterEach(async () => {
  for (const base of aFermer.splice(0)) base.fermer();
  for (const dossier of dossiers.splice(0)) await supprimerDossier(dossier);
});

const reglages = { delaisProposition: [2, 5, 10], delaiHebdo: 10, maxRelances: 3, rappelSommeilMois: 6 };

const implementations: [string, () => ReglagesRepository][] = [
  ["en mémoire", () => createInMemoryReglagesRepository()],
  [
    "SQLite",
    () => {
      const base = createSqliteBase(cheminTemporaire());
      aFermer.push(base);
      return base.reglages;
    },
  ],
  [
    "libSQL (Turso)",
    () => {
      const base = createTursoBase({ url: pathToFileURL(cheminTemporaire()).href }, { migrer: true });
      aFermer.push(base);
      return base.reglages;
    },
  ],
];

describe.each(implementations)("couche données : ReglagesRepository %s (lot 6)", (_nom, creer) => {
  test("rien n'est enregistré au départ", async () => {
    expect(await creer().lire()).toBeNull();
  });

  test("enregistrer puis lire rend les mêmes réglages ; un second enregistrement remplace le premier", async () => {
    const repo = creer();
    await repo.enregistrer(reglages);
    expect(await repo.lire()).toEqual(reglages);
    await repo.enregistrer({ ...reglages, delaiHebdo: 14 });
    expect(await repo.lire()).toEqual({ ...reglages, delaiHebdo: 14 });
  });
});

describe("couche données : réglages SQLite persistants (lot 6)", () => {
  test("les réglages sont toujours là après fermeture et réouverture de la base", async () => {
    const chemin = cheminTemporaire();
    const avant = createSqliteBase(chemin);
    try {
      await avant.reglages.enregistrer(reglages);
    } finally {
      avant.fermer();
    }
    const apres = createSqliteBase(chemin);
    aFermer.push(apres);
    expect(await apres.reglages.lire()).toEqual(reglages);
  });
});
