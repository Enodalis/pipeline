import { describe, expect, test } from "vitest";
import { createInMemoryProspectRepository } from "@/data/prospect-repository";
import { createInMemoryReglagesRepository } from "@/data/reglages-repository";
import { createProspectService } from "@/services/prospect-service";

// Lot 6 : mise en sommeil, rappel, remise à zéro au changement d'étape, réglages. Date pilotée par le test.

function service(depart: string) {
  const horloge = { jour: depart };
  const prospects = createProspectService(createInMemoryProspectRepository(), {
    aujourdhui: () => horloge.jour,
    reglages: createInMemoryReglagesRepository(),
  });
  return { prospects, horloge };
}

async function unProspectAgent(prospects: ReturnType<typeof service>["prospects"], nom = "Courtage Exemple") {
  const r = await prospects.ajouterDepuisAgent({ nom, siren: nom === "Courtage Exemple" ? "123456789" : "987654321", provenance: "Annuaire fictif" });
  if (r.statut !== "cree") throw new Error("ajout attendu");
  return r.prospect;
}

/** Relance n fois, chaque fois à la date prévue. */
async function relancerNFois(contexte: ReturnType<typeof service>, id: number, n: number) {
  for (let i = 0; i < n; i++) {
    const p = (await contexte.prospects.lister()).find((x) => x.id === id)!;
    contexte.horloge.jour = p.prochaineRelance!;
    await contexte.prospects.relance(id);
  }
}

describe("couche service : mise en sommeil (lot 6)", () => {
  test("après 4 relances sans réponse, le prospect passe en sommeil, en bas de la liste, rappel 3 mois plus tard", async () => {
    const contexte = service("2027-01-01");
    const prospect = await unProspectAgent(contexte.prospects);
    await unProspectAgent(contexte.prospects, "Autre Courtage");
    await relancerNFois(contexte, prospect.id, 3);
    expect((await contexte.prospects.lister()).find((p) => p.id === prospect.id)).toMatchObject({ enSommeil: false });

    await relancerNFois(contexte, prospect.id, 1);
    const { prospects: liste, compteurs } = await contexte.prospects.tableau();
    const endormi = liste.find((p) => p.id === prospect.id)!;
    expect(endormi).toMatchObject({ enSommeil: true, relancesFaites: 4, derniereRelance: "2027-01-29" });
    expect(endormi.prochaineRelance).toBe("2027-04-29");
    expect(liste.at(-1)!.id).toBe(prospect.id);
    expect(compteurs.find((c) => c.groupe === "en_sommeil")!.nombre).toBe(1);
  });

  test("à la date du rappel, l'étiquette réapparaît ; « Relancé » le réveille avec un nouveau départ", async () => {
    const contexte = service("2027-01-01");
    const prospect = await unProspectAgent(contexte.prospects);
    await relancerNFois(contexte, prospect.id, 4);

    contexte.horloge.jour = "2027-04-29";
    expect((await contexte.prospects.listerARelancer()).map((p) => p.id)).toEqual([prospect.id]);

    expect(await contexte.prospects.relance(prospect.id)).toEqual({
      statut: "relance",
      prospect: expect.objectContaining({
        enSommeil: false,
        relancesFaites: 0,
        dateEtape: "2027-04-29",
        derniereRelance: "2027-04-29",
        prochaineRelance: "2027-05-06",
      }),
    });
  });

  test("quand un prospect change d'étape, son compteur de relances repart de zéro", async () => {
    const contexte = service("2027-01-01");
    const prospect = await unProspectAgent(contexte.prospects);
    await relancerNFois(contexte, prospect.id, 2);

    const resultat = await contexte.prospects.changerEtape(prospect.id, { etape: "demo_reservee" });
    expect(resultat).toMatchObject({
      statut: "change",
      prospect: { relancesFaites: 0, derniereRelance: null, dateEtape: contexte.horloge.jour, enSommeil: false },
    });
  });

  test("valider l'étape déjà en cours ne remet ni le compteur ni le calendrier à zéro (#17)", async () => {
    const contexte = service("2027-01-01");
    const prospect = await unProspectAgent(contexte.prospects);
    await contexte.prospects.changerEtape(prospect.id, { etape: "proposition_envoyee" });
    await relancerNFois(contexte, prospect.id, 2);
    const avant = (await contexte.prospects.lister())[0];

    contexte.horloge.jour = "2027-01-10";
    const resultat = await contexte.prospects.changerEtape(prospect.id, { etape: "proposition_envoyee" });

    expect(resultat).toMatchObject({
      statut: "change",
      prospect: {
        relancesFaites: 2,
        dateEtape: "2027-01-01",
        derniereRelance: avant.derniereRelance,
        prochaineRelance: "2027-01-15",
      },
    });
  });

  test("valider l'étape déjà en cours ne réveille pas un prospect en sommeil (#17)", async () => {
    const contexte = service("2027-01-01");
    const prospect = await unProspectAgent(contexte.prospects);
    await relancerNFois(contexte, prospect.id, 4);

    const resultat = await contexte.prospects.changerEtape(prospect.id, { etape: "a_contacter" });

    expect(resultat).toMatchObject({ statut: "change", prospect: { enSommeil: true, relancesFaites: 4 } });
  });

  test("valider « Gagné » à nouveau corrige seulement la date de démarrage (#17)", async () => {
    const contexte = service("2027-01-01");
    const prospect = await unProspectAgent(contexte.prospects);
    await contexte.prospects.changerEtape(prospect.id, { etape: "gagne", dateDemarrage: "2027-02-01" });

    contexte.horloge.jour = "2027-01-20";
    const resultat = await contexte.prospects.changerEtape(prospect.id, { etape: "gagne", dateDemarrage: "2027-03-01" });

    expect(resultat).toMatchObject({
      statut: "change",
      prospect: { etape: "gagne", dateDemarrage: "2027-03-01", dateEtape: "2027-01-01" },
    });
  });
});

describe("couche service : réglages des relances (lot 6)", () => {
  test("les réglages par défaut sont ceux d'INTENT.md", async () => {
    const { prospects } = service("2027-01-01");
    expect(await prospects.reglages()).toEqual({
      delaisProposition: [3, 7, 14, 21],
      delaiHebdo: 7,
      maxRelances: 4,
      rappelSommeilMois: 3,
    });
  });

  test("modifier le délai recalcule les prochaines dates des prospects déjà enregistrés", async () => {
    const { prospects } = service("2027-01-01");
    const prospect = await unProspectAgent(prospects);
    expect(prospect.prochaineRelance).toBe("2027-01-08");

    expect(await prospects.modifierReglages({ delaisProposition: [3, 7, 14, 21], delaiHebdo: 10, maxRelances: 4, rappelSommeilMois: 3 })).toMatchObject({
      statut: "enregistre",
    });
    expect((await prospects.lister())[0].prochaineRelance).toBe("2027-01-11");
  });

  test("modifier le nombre de relances change le moment de la mise en sommeil", async () => {
    const contexte = service("2027-01-01");
    await contexte.prospects.modifierReglages({ delaisProposition: [3, 7, 14, 21], delaiHebdo: 7, maxRelances: 2, rappelSommeilMois: 3 });
    const prospect = await unProspectAgent(contexte.prospects);
    await relancerNFois(contexte, prospect.id, 2);
    expect((await contexte.prospects.lister())[0]).toMatchObject({ enSommeil: true, relancesMax: 2 });
  });

  test("baisser le nombre de relances sous celles déjà faites met le prospect en sommeil (#18)", async () => {
    const contexte = service("2027-01-01");
    const prospect = await unProspectAgent(contexte.prospects);
    await relancerNFois(contexte, prospect.id, 3);

    await contexte.prospects.modifierReglages({ delaisProposition: [3, 7, 14, 21], delaiHebdo: 7, maxRelances: 2, rappelSommeilMois: 3 });

    const { prospects: liste, compteurs } = await contexte.prospects.tableau();
    expect(liste[0]).toMatchObject({ enSommeil: true, relancesFaites: 3, prochaineRelance: "2027-04-22" });
    expect(compteurs.find((c) => c.groupe === "en_sommeil")!.nombre).toBe(1);
  });

  test("« Relancé » sur un prospect endormi par le réglage le réveille avec un nouveau départ (#18)", async () => {
    const contexte = service("2027-01-01");
    const prospect = await unProspectAgent(contexte.prospects);
    await relancerNFois(contexte, prospect.id, 3);
    await contexte.prospects.modifierReglages({ delaisProposition: [3, 7, 14, 21], delaiHebdo: 7, maxRelances: 2, rappelSommeilMois: 3 });

    contexte.horloge.jour = "2027-04-22";
    expect(await contexte.prospects.relance(prospect.id)).toMatchObject({
      statut: "relance",
      prospect: { enSommeil: false, relancesFaites: 0, dateEtape: "2027-04-22" },
    });
  });

  test("des réglages invalides sont refusés et rien ne change", async () => {
    const { prospects } = service("2027-01-01");
    expect(await prospects.modifierReglages({ delaisProposition: [7, 3], delaiHebdo: 7, maxRelances: 4, rappelSommeilMois: 3 })).toMatchObject({
      statut: "invalide",
      erreurs: { delaisProposition: expect.any(String) },
    });
    expect((await prospects.reglages()).delaisProposition).toEqual([3, 7, 14, 21]);
  });
});
