import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import {
  createInMemoryProspectRepository,
  type NouveauProspect,
  type ProspectRepository,
} from "@/data/prospect-repository";
import {
  createDefaultProspectRepository,
  createSqliteProspectRepository,
} from "@/data/sqlite-prospect-repository";
import { createTursoBase } from "@/data/turso-prospect-repository";
import { sansVerrouSurErreur, supprimerDossier } from "../fixtures/dossier-temporaire";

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

/** Un dépôt libSQL (le client de Turso) sur un fichier temporaire, migré à l'ouverture : aucun appel réseau. */
function libsqlTemporaire() {
  const url = pathToFileURL(join(dossierTemporaire(), "pipeline.db")).href;
  const base = createTursoBase({ url }, { migrer: true });
  aFermer.push(base);
  return sansVerrouSurErreur(base.prospects);
}

afterEach(async () => {
  for (const repo of aFermer.splice(0)) repo.fermer();
  for (const dossier of dossiers.splice(0)) await supprimerDossier(dossier);
  delete process.env.PIPELINE_DB_PATH;
});

const implementations: [string, () => ProspectRepository][] = [
  ["en mémoire", () => createInMemoryProspectRepository()],
  ["SQLite", () => sqliteTemporaire()],
  ["libSQL (Turso)", () => libsqlTemporaire()],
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

  // Lot 2 : fiche complète, mise en sommeil, changement d'étape.

  test("une fiche neuve a ses champs de fiche vides, pas de date de démarrage, et n'est pas en sommeil", async () => {
    const fiche = await creer().ajouter(courtage);
    expect(fiche).toMatchObject({ ...champsVides, dateDemarrage: null, enSommeil: false });
  });

  test("enregistre et relit les champs de fiche et la mise en sommeil fournis", async () => {
    const repo = creer();
    const fiche = await repo.ajouter({ ...courtage, ...ficheRemplie, enSommeil: true });
    expect(fiche).toMatchObject({ ...ficheRemplie, enSommeil: true });
    expect(await repo.lister()).toEqual([fiche]);
  });

  test("trouverParId rend la fiche, ou null", async () => {
    const repo = creer();
    const fiche = await repo.ajouter(courtage);
    expect(await repo.trouverParId(fiche.id)).toEqual(fiche);
    expect(await repo.trouverParId(fiche.id + 999)).toBeNull();
  });

  test("changerEtape met à jour l'étape et la date de démarrage, et rend la fiche", async () => {
    const repo = creer();
    const fiche = await repo.ajouter({ ...courtage, etape: "proposition_envoyee" });
    const gagnee = await repo.changerEtape(fiche.id, "gagne", "2027-01-05");
    expect(gagnee).toEqual({ ...fiche, etape: "gagne", dateDemarrage: "2027-01-05" });
    expect(await repo.trouverParId(fiche.id)).toEqual(gagnee);
  });

  test("changerEtape sur un identifiant inconnu rend null", async () => {
    expect(await creer().changerEtape(424242, "contacte", null)).toBeNull();
  });

  // Lot 3 : vérification par la source publique.

  test("une fiche neuve n'est pas encore vérifiée", async () => {
    expect(await creer().ajouter(courtage)).toMatchObject({ etatEntreprise: null, caAnnee: null, verifieLe: null });
  });

  test("enregistrerVerification stocke l'état, le CA, son année et la date de vérification", async () => {
    const repo = creer();
    const fiche = await repo.ajouter(parSiren);
    const verifiee = await repo.enregistrerVerification(fiche.id, {
      etatEntreprise: "active",
      ca: 1240000,
      caAnnee: 2025,
      verifieLe: "2026-12-15",
    });
    expect(verifiee).toEqual({ ...fiche, etatEntreprise: "active", ca: 1240000, caAnnee: 2025, verifieLe: "2026-12-15" });
    expect(await repo.trouverParId(fiche.id)).toEqual(verifiee);
  });

  test("enregistrerVerification sur un identifiant inconnu rend null", async () => {
    expect(
      await creer().enregistrerVerification(424242, {
        etatEntreprise: "fermee",
        ca: null,
        caAnnee: null,
        verifieLe: "2026-12-15",
      }),
    ).toBeNull();
  });

  // Lot 4 : mises à jour par l'agent, opposés, fusion.

  test("une fiche neuve n'est pas opposée, sauf si on le précise", async () => {
    const repo = creer();
    expect(await repo.ajouter(courtage)).toMatchObject({ oppose: false });
    expect(await repo.ajouter({ ...parSiren, oppose: true })).toMatchObject({ oppose: true });
  });

  test("mettreAJour modifie les champs donnés et laisse les autres", async () => {
    const repo = creer();
    const fiche = await repo.ajouter({ ...courtage, ...ficheRemplie });
    const modifiee = await repo.mettreAJour(fiche.id, { siren: "123456789", aCompleter: false, dirigeant: null });
    expect(modifiee).toEqual({ ...fiche, siren: "123456789", aCompleter: false, dirigeant: null });
    expect(await repo.trouverParId(fiche.id)).toEqual(modifiee);
    expect(await repo.mettreAJour(424242, { nom: "Personne" })).toBeNull();
  });

  test("mettreAJour refuse de donner à une fiche le SIREN d'une autre (filet de sécurité)", async () => {
    const repo = creer();
    await repo.ajouter(parSiren);
    const autre = await repo.ajouter(courtage);
    await expect(repo.mettreAJour(autre.id, { siren: "123456789" })).rejects.toThrow();
  });

  // Lot 5 : relances.

  test("une fiche neuve n'a ni date d'entrée dans l'étape fournie, ni relance faite", async () => {
    expect(await creer().ajouter(courtage)).toMatchObject({ dateEtape: null, relancesFaites: 0, derniereRelance: null });
  });

  test("la date d'entrée dans l'étape, le nombre de relances et la dernière relance sont enregistrés", async () => {
    const repo = creer();
    const fiche = await repo.ajouter({ ...courtage, dateEtape: "2027-01-01" });
    expect(fiche).toMatchObject({ dateEtape: "2027-01-01" });
    const relancee = await repo.mettreAJour(fiche.id, { relancesFaites: 2, derniereRelance: "2027-01-15" });
    expect(await repo.trouverParId(fiche.id)).toEqual(relancee);
    expect(relancee).toMatchObject({ relancesFaites: 2, derniereRelance: "2027-01-15" });
  });

  test("supprimer retire la fiche ; supprimer un identifiant inconnu rend faux", async () => {
    const repo = creer();
    const fiche = await repo.ajouter(courtage);
    expect(await repo.supprimer(fiche.id)).toBe(true);
    expect(await repo.lister()).toEqual([]);
    expect(await repo.supprimer(fiche.id)).toBe(false);
  });
});

/** Les champs d'une fiche tels qu'une base migrée depuis le lot 1 doit les rendre (hors champs du lot 1). */
const champsAjoutesParMigration = {
  dirigeant: null,
  telephone: null,
  email: null,
  site: null,
  ville: null,
  taille: null,
  ca: null,
  raison: null,
  segment: null,
  dateDemarrage: null,
  enSommeil: false,
  etatEntreprise: null,
  caAnnee: null,
  verifieLe: null,
  oppose: false,
  dateEtape: null,
  relancesFaites: 0,
  derniereRelance: null,
};

const champsVides = {
  dirigeant: null,
  telephone: null,
  email: null,
  site: null,
  ville: null,
  taille: null,
  ca: null,
  raison: null,
  segment: null,
};

const ficheRemplie = {
  dirigeant: "Camille Exemple",
  telephone: "01 00 00 00 00",
  email: "contact@exemple.fr",
  site: "exemple.fr",
  ville: "Rennes",
  taille: "6 à 9 salariés",
  ca: 1240000,
  raison: "Gère des flottes auto d'artisans.",
  segment: "Courtiers en assurance auto",
};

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

  test("un changement d'étape est toujours là après fermeture et réouverture de la base", async () => {
    const chemin = join(dossierTemporaire(), "pipeline.db");
    const avant = createSqliteProspectRepository(chemin);
    let fiche;
    try {
      fiche = await avant.ajouter({ ...courtage, etape: "contacte" });
      await avant.changerEtape(fiche.id, "demo_faite", null);
    } finally {
      avant.fermer();
    }

    const apres = sqliteTemporaire(chemin);
    expect(await apres.trouverParId(fiche.id)).toMatchObject({ etape: "demo_faite" });
  });

  test("une base du lot 1 (schéma version 1) est migrée sans perte, avec les nouveaux champs vides", async () => {
    const chemin = join(dossierTemporaire(), "pipeline.db");
    const v1 = new DatabaseSync(chemin);
    v1.exec(`
      CREATE TABLE prospects (
        id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT, siren TEXT, etape TEXT NOT NULL,
        a_completer INTEGER NOT NULL DEFAULT 0, provenance TEXT NOT NULL
      );
      CREATE UNIQUE INDEX prospects_siren_unique ON prospects (siren) WHERE siren IS NOT NULL;
      INSERT INTO prospects (nom, siren, etape, a_completer, provenance)
        VALUES ('Courtage Exemple', '123456789', 'a_contacter', 1, 'Saisie manuelle');
      PRAGMA user_version = 1;
    `);
    v1.close();

    const repo = sqliteTemporaire(chemin);
    expect(await repo.lister()).toEqual([
      {
        id: 1,
        nom: "Courtage Exemple",
        siren: "123456789",
        etape: "a_contacter",
        aCompleter: true,
        provenance: "Saisie manuelle",
        ...champsAjoutesParMigration,
      },
    ]);
    // Le filet de sécurité sur le SIREN survit à la migration.
    await expect(repo.ajouter(parSiren)).rejects.toThrow();
  });
});
