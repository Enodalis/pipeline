import { describe, expect, test } from "vitest";
import {
  REGLAGES_PAR_DEFAUT,
  ajouterJours,
  estARelancer,
  prochaineRelance,
  trierRelancesDabord,
} from "@/services/relances";
import { unProspect } from "../fixtures/prospect";

// Lot 5 : les règles de relance, pures et sans horloge.

const reglages = REGLAGES_PAR_DEFAUT;

describe("règle : ajouterJours", () => {
  test("ajoute des jours au calendrier, en passant les mois et les années", () => {
    expect(ajouterJours("2027-01-01", 3)).toBe("2027-01-04");
    expect(ajouterJours("2027-01-28", 7)).toBe("2027-02-04");
    expect(ajouterJours("2026-12-29", 7)).toBe("2027-01-05");
  });
});

describe("règle : prochaineRelance (lot 5)", () => {
  test("après une proposition envoyée le 1er du mois, les relances tombent les 4, 8, 15 et 22", () => {
    const dates = [0, 1, 2, 3].map((relancesFaites) =>
      prochaineRelance(
        unProspect({ etape: "proposition_envoyee", dateEtape: "2027-01-01", relancesFaites, aCompleter: false }),
        reglages,
      ),
    );
    expect(dates).toEqual(["2027-01-04", "2027-01-08", "2027-01-15", "2027-01-22"]);
  });

  test("le calendrier d'une proposition ne glisse pas quand on relance en retard", () => {
    const p = unProspect({
      etape: "proposition_envoyee",
      dateEtape: "2027-01-01",
      relancesFaites: 1,
      derniereRelance: "2027-01-06",
      aCompleter: false,
    });
    expect(prochaineRelance(p, reglages)).toBe("2027-01-08");
  });

  test("aux autres étapes, une relance par semaine : depuis l'entrée dans l'étape, puis depuis la dernière relance", () => {
    for (const etape of ["a_contacter", "contacte", "demo_reservee", "demo_faite"] as const) {
      expect(prochaineRelance(unProspect({ etape, dateEtape: "2027-01-01", aCompleter: false }), reglages)).toBe(
        "2027-01-08",
      );
      expect(
        prochaineRelance(
          unProspect({ etape, dateEtape: "2027-01-01", relancesFaites: 1, derniereRelance: "2027-01-10", aCompleter: false }),
          reglages,
        ),
      ).toBe("2027-01-17");
    }
  });

  test("un gagné, un perdu, un opposé ou une fiche à compléter n'ont pas de relance", () => {
    const base = { dateEtape: "2027-01-01", aCompleter: false };
    expect(prochaineRelance(unProspect({ ...base, etape: "gagne" }), reglages)).toBeNull();
    expect(prochaineRelance(unProspect({ ...base, etape: "perdu" }), reglages)).toBeNull();
    expect(prochaineRelance(unProspect({ ...base, oppose: true }), reglages)).toBeNull();
    expect(prochaineRelance(unProspect({ ...base, aCompleter: true }), reglages)).toBeNull();
  });

  test("sans date d'entrée dans l'étape, pas de relance", () => {
    expect(prochaineRelance(unProspect({ dateEtape: null, aCompleter: false }), reglages)).toBeNull();
  });
});

describe("règle : estARelancer (lot 5)", () => {
  const contacte = unProspect({ etape: "contacte", dateEtape: "2027-01-01", aCompleter: false });

  test("l'étiquette apparaît d'elle-même le jour prévu, et reste après", () => {
    expect(estARelancer(contacte, "2027-01-07", reglages)).toBe(false);
    expect(estARelancer(contacte, "2027-01-08", reglages)).toBe(true);
    expect(estARelancer(contacte, "2027-02-01", reglages)).toBe(true);
  });

  test("un opposé ou une fiche à compléter ne reçoit jamais l'étiquette, même très en retard", () => {
    expect(estARelancer({ ...contacte, oppose: true }, "2030-01-01", reglages)).toBe(false);
    expect(estARelancer({ ...contacte, aCompleter: true }, "2030-01-01", reglages)).toBe(false);
  });
});

describe("règle : trierRelancesDabord (lot 5)", () => {
  test("fait remonter en tête les prospects à relancer, sans changer l'ordre des autres", () => {
    const a = unProspect({ nom: "A" });
    const b = unProspect({ nom: "B", aRelancer: true });
    const c = unProspect({ nom: "C" });
    const d = unProspect({ nom: "D", aRelancer: true });
    expect(trierRelancesDabord([a, b, c, d]).map((p) => p.nom)).toEqual(["B", "D", "A", "C"]);
  });
});
