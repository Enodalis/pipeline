import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { copierSqliteVersTurso } from "@/data/copie-sqlite-turso";
import { createSqliteBase } from "@/data/sqlite-prospect-repository";
import { createTursoBase, migrerTurso } from "@/data/turso-prospect-repository";
import { supprimerDossier } from "../fixtures/dossier-temporaire";

// La copie de la base SQLite du PC vers Turso, sur deux fichiers locaux : aucun appel réseau. Données inventées.

const dossiers: string[] = [];
const aFermer: { fermer(): void }[] = [];

function dossierTemporaire() {
  const dossier = mkdtempSync(join(tmpdir(), "pipeline-copie-"));
  dossiers.push(dossier);
  return dossier;
}

afterEach(async () => {
  for (const base of aFermer.splice(0)) base.fermer();
  for (const dossier of dossiers.splice(0)) await supprimerDossier(dossier);
});

const reglages = { delaisProposition: [2, 5, 10], delaiHebdo: 10, maxRelances: 3, rappelSommeilMois: 6 };

describe("couche données : copie de SQLite vers Turso", () => {
  test("copie toutes les fiches et les réglages de la base SQLite, qui reste intacte", async () => {
    const dossier = dossierTemporaire();
    const chemin = join(dossier, "pipeline.db");
    const source = createSqliteBase(chemin);
    let fiches;
    try {
      const premiere = await source.prospects.ajouter({
        nom: "Courtage Exemple",
        siren: "123456789",
        etape: "contacte",
        aCompleter: false,
        provenance: "Annuaire fictif",
        dateEtape: "2026-12-01",
      });
      await source.prospects.mettreAJour(premiere.id, { relancesFaites: 1, derniereRelance: "2026-12-08" });
      await source.prospects.ajouter({
        nom: "Assurances Fictives",
        siren: null,
        etape: "a_contacter",
        aCompleter: true,
        provenance: "Saisie manuelle",
      });
      await source.reglages.enregistrer(reglages);
      fiches = await source.prospects.lister();
    } finally {
      source.fermer();
    }

    const url = pathToFileURL(join(dossier, "turso.db")).href;
    await migrerTurso({ url });
    expect(await copierSqliteVersTurso(chemin, { url })).toEqual({ prospects: 2, reglages: true });

    const cible = createTursoBase({ url });
    aFermer.push(cible);
    expect(await cible.prospects.lister()).toEqual(fiches);
    expect(await cible.reglages.lire()).toEqual(reglages);

    const relue = createSqliteBase(chemin);
    aFermer.push(relue);
    expect(await relue.prospects.lister()).toEqual(fiches);
  });

  test("refuse un fichier SQLite absent, sans le créer", async () => {
    const dossier = dossierTemporaire();
    const chemin = join(dossier, "absente.db");
    const url = pathToFileURL(join(dossier, "turso.db")).href;
    await migrerTurso({ url });
    await expect(copierSqliteVersTurso(chemin, { url })).rejects.toThrow(/absente\.db/);
    expect(existsSync(chemin)).toBe(false);
  });
});
