import { describe, expect, test } from "vitest";
import { createInMemoryProspectRepository } from "@/data/prospect-repository";
import { createProspectService } from "@/services/prospect-service";

// Lot 5 : la relance, du point de vue du service. La date du jour est pilotée par le test.

function service(depart: string) {
  const horloge = { jour: depart };
  const repo = createInMemoryProspectRepository();
  const prospects = createProspectService(repo, { aujourdhui: () => horloge.jour });
  return { repo, prospects, horloge };
}

const trouve = { nom: "Courtage Exemple", siren: "123456789", provenance: "Annuaire fictif" };

async function prospectAgent(prospects: ReturnType<typeof service>["prospects"]) {
  const resultat = await prospects.ajouterDepuisAgent(trouve);
  if (resultat.statut !== "cree") throw new Error("ajout attendu");
  return resultat.prospect;
}

describe("couche service : relances (lot 5)", () => {
  test("un prospect ajouté porte sa date d'entrée dans l'étape et sa prochaine relance", async () => {
    const { prospects } = service("2027-01-01");
    const prospect = await prospectAgent(prospects);
    expect(prospect).toMatchObject({ dateEtape: "2027-01-01", prochaineRelance: "2027-01-08", aRelancer: false });
  });

  test("à la date prévue, « À relancer » apparaît sans action ; le tableau le dit", async () => {
    const { prospects, horloge } = service("2027-01-01");
    const prospect = await prospectAgent(prospects);
    horloge.jour = "2027-01-08";
    const { prospects: liste } = await prospects.tableau();
    expect(liste.find((p) => p.id === prospect.id)).toMatchObject({ aRelancer: true });
  });

  test("« Relancé » retire l'étiquette et calcule la prochaine date", async () => {
    const { prospects, horloge } = service("2027-01-01");
    const prospect = await prospectAgent(prospects);
    horloge.jour = "2027-01-08";
    expect(await prospects.relance(prospect.id)).toEqual({
      statut: "relance",
      prospect: expect.objectContaining({
        relancesFaites: 1,
        derniereRelance: "2027-01-08",
        prochaineRelance: "2027-01-15",
        aRelancer: false,
      }),
    });
  });

  test("après une proposition envoyée le 1er, les relances tombent les 4, 8, 15 et 22", async () => {
    const { prospects, horloge } = service("2026-12-20");
    const prospect = await prospectAgent(prospects);
    horloge.jour = "2027-01-01";
    await prospects.changerEtape(prospect.id, { etape: "proposition_envoyee" });

    const prevues: (string | null)[] = [];
    for (let i = 0; i < 4; i++) {
      const p = (await prospects.lister()).find((x) => x.id === prospect.id)!;
      prevues.push(p.prochaineRelance);
      horloge.jour = p.prochaineRelance!;
      await prospects.relance(prospect.id);
    }
    expect(prevues).toEqual(["2027-01-04", "2027-01-08", "2027-01-15", "2027-01-22"]);
  });

  test("l'agent lit la liste des prospects à relancer et enregistre une relance comme le bouton", async () => {
    const { prospects, horloge } = service("2027-01-01");
    const prospect = await prospectAgent(prospects);
    await prospects.ajouter({ nom: "Pas encore à relancer" });
    horloge.jour = "2027-01-08";

    expect((await prospects.listerARelancer()).map((p) => p.id)).toEqual([prospect.id]);
    await prospects.relance(prospect.id);
    expect(await prospects.listerARelancer()).toEqual([]);
  });

  test("un opposé ou une fiche à compléter ne reçoit jamais l'étiquette et ne peut pas être relancé", async () => {
    const { prospects, horloge } = service("2027-01-01");
    const oppose = await prospects.ajouterDepuisAgent({ ...trouve, oppose: true });
    const aCompleter = await prospects.ajouter({ nom: "À compléter" });
    horloge.jour = "2030-01-01";

    expect(await prospects.listerARelancer()).toEqual([]);
    for (const r of [oppose, aCompleter]) {
      const id = "prospect" in r ? r.prospect.id : -1;
      expect(await prospects.relance(id)).toMatchObject({ statut: "impossible" });
    }
  });

  test("relancer un prospect inconnu le signale introuvable", async () => {
    const { prospects } = service("2027-01-01");
    expect(await prospects.relance(424242)).toEqual({ statut: "introuvable" });
  });
});
