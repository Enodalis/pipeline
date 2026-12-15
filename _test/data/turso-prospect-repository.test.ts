import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { completerFiche, type NouveauProspect, type ProspectRecord } from "@/data/prospect-repository";
import { MIGRATIONS } from "@/data/schema";
import { createTursoBase, importerDansTurso, migrerTurso } from "@/data/turso-prospect-repository";
import { sansVerrouSurErreur, supprimerDossier } from "../fixtures/dossier-temporaire";

// Le dépôt Turso, testé sur un fichier libSQL local : aucun appel réseau. Données inventées.

const courtage: NouveauProspect = {
  nom: "Courtage Exemple",
  siren: "123456789",
  etape: "a_contacter",
  aCompleter: true,
  provenance: "Saisie manuelle",
};

const dossiers: string[] = [];
const aFermer: { fermer(): void }[] = [];

function urlTemporaire() {
  const dossier = mkdtempSync(join(tmpdir(), "pipeline-turso-"));
  dossiers.push(dossier);
  return pathToFileURL(join(dossier, "pipeline.db")).href;
}

function ouvrir(url: string, options?: { migrer?: boolean }) {
  const base = createTursoBase({ url }, options);
  aFermer.push(base);
  return base;
}

afterEach(async () => {
  for (const base of aFermer.splice(0)) base.fermer();
  for (const dossier of dossiers.splice(0)) await supprimerDossier(dossier);
});

describe("couche données : migration du schéma Turso", () => {
  test("migrerTurso amène une base vide à la dernière version, et une seconde fois ne change rien", async () => {
    const url = urlTemporaire();
    expect(await migrerTurso({ url })).toEqual({ versionAvant: 0, versionApres: MIGRATIONS.length });
    expect(await migrerTurso({ url })).toEqual({
      versionAvant: MIGRATIONS.length,
      versionApres: MIGRATIONS.length,
    });
  });

  test("sans migration à l'ouverture, une base migrée par migrerTurso sert les fiches", async () => {
    const url = urlTemporaire();
    await migrerTurso({ url });
    const base = ouvrir(url);
    const fiche = await base.prospects.ajouter(courtage);
    expect(await base.prospects.lister()).toEqual([fiche]);
  });

  test("une base jamais migrée refuse de servir et indique la commande à lancer", async () => {
    const base = ouvrir(urlTemporaire());
    await expect(base.prospects.lister()).rejects.toThrow(/db:migrer/);
    await expect(base.reglages.lire()).rejects.toThrow(/db:migrer/);
  });

  test("une base en retard refuse de servir, puis sert dès que le schéma est appliqué, sans la rouvrir", async () => {
    const url = urlTemporaire();
    const base = ouvrir(url);
    await expect(base.prospects.lister()).rejects.toThrow(/version 0.*version \d+/);
    await migrerTurso({ url });
    expect(await base.prospects.lister()).toEqual([]);
  });

  test("les fiches sont toujours là après fermeture et réouverture de la base", async () => {
    const url = urlTemporaire();
    const avant = createTursoBase({ url }, { migrer: true });
    let fiche;
    try {
      fiche = await avant.prospects.ajouter(courtage);
    } finally {
      avant.fermer();
    }
    expect(await ouvrir(url).prospects.lister()).toEqual([fiche]);
  });

  test("une base au schéma version 1 est migrée sans perte, et le filet de sécurité sur le SIREN survit", async () => {
    const url = urlTemporaire();
    const client = createClient({ url });
    try {
      await client.executeMultiple(`
        ${MIGRATIONS[0]}
        CREATE TABLE schema_version (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);
        INSERT INTO schema_version (id, version) VALUES (1, 1);
        INSERT INTO prospects (nom, siren, etape, a_completer, provenance)
          VALUES ('Courtage Exemple', '123456789', 'a_contacter', 1, 'Saisie manuelle');
      `);
    } finally {
      client.close();
    }

    expect(await migrerTurso({ url })).toEqual({ versionAvant: 1, versionApres: MIGRATIONS.length });
    const prospects = sansVerrouSurErreur(ouvrir(url).prospects);
    expect(await prospects.lister()).toEqual([
      expect.objectContaining({ id: 1, ...courtage, enSommeil: false, oppose: false, relancesFaites: 0 }),
    ]);
    await expect(prospects.ajouter(courtage)).rejects.toThrow();
  });
});

describe("couche données : import de fiches dans Turso (copie depuis SQLite)", () => {
  /** Une fiche copiée telle quelle, avec des champs que l'ajout ordinaire ne remplit pas (vérification, relances). */
  const suivie: ProspectRecord = {
    ...completerFiche(7, { ...courtage, etape: "proposition_envoyee", aCompleter: false, dateEtape: "2026-12-01" }),
    etatEntreprise: "active",
    ca: 1240000,
    caAnnee: 2025,
    verifieLe: "2026-12-02",
    relancesFaites: 2,
    derniereRelance: "2026-12-08",
  };
  const opposee: ProspectRecord = completerFiche(3, {
    nom: "Assurances Fictives",
    siren: "987654321",
    etape: "a_contacter",
    aCompleter: false,
    provenance: "Annuaire fictif",
    oppose: true,
  });
  const reglages = { delaisProposition: [2, 5, 10], delaiHebdo: 10, maxRelances: 3, rappelSommeilMois: 6 };

  async function baseMigree() {
    const url = urlTemporaire();
    await migrerTurso({ url });
    return url;
  }

  test("copie les fiches avec leurs identifiants et tous leurs champs, et les réglages", async () => {
    const url = await baseMigree();
    expect(await importerDansTurso({ url }, { prospects: [suivie, opposee], reglages })).toEqual({
      prospects: 2,
      reglages: true,
    });
    const base = ouvrir(url);
    expect(await base.prospects.lister()).toEqual([suivie, opposee]);
    expect(await base.reglages.lire()).toEqual(reglages);
  });

  test("sans réglages enregistrés, la base Turso n'en reçoit pas", async () => {
    const url = await baseMigree();
    expect(await importerDansTurso({ url }, { prospects: [opposee], reglages: null })).toEqual({
      prospects: 1,
      reglages: false,
    });
    expect(await ouvrir(url).reglages.lire()).toBeNull();
  });

  test("après la copie, une nouvelle fiche prend un identifiant après le plus grand copié", async () => {
    const url = await baseMigree();
    await importerDansTurso({ url }, { prospects: [suivie, opposee], reglages: null });
    const nouvelle = await ouvrir(url).prospects.ajouter({ ...courtage, siren: null });
    expect(nouvelle.id).toBeGreaterThan(suivie.id);
  });

  test("refuse une base Turso qui a déjà des fiches, sans rien y écrire", async () => {
    const url = await baseMigree();
    const base = ouvrir(url);
    const existante = await base.prospects.ajouter({ ...courtage, siren: null });
    await expect(importerDansTurso({ url }, { prospects: [opposee], reglages })).rejects.toThrow(/déjà/);
    expect(await base.prospects.lister()).toEqual([existante]);
    expect(await base.reglages.lire()).toBeNull();
  });

  test("refuse une base Turso qui a déjà des réglages", async () => {
    const url = await baseMigree();
    await ouvrir(url).reglages.enregistrer(reglages);
    await expect(importerDansTurso({ url }, { prospects: [opposee], reglages: null })).rejects.toThrow(/déjà/);
  });

  test("refuse une base Turso dont le schéma n'est pas appliqué, en citant db:migrer", async () => {
    await expect(
      importerDansTurso({ url: urlTemporaire() }, { prospects: [opposee], reglages: null }),
    ).rejects.toThrow(/db:migrer/);
  });
});
