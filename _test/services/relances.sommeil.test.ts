import { describe, expect, test } from "vitest";
import {
  REGLAGES_PAR_DEFAUT,
  ajouterMois,
  estARelancer,
  estEnSommeil,
  prochaineRelance,
  validerReglages,
} from "@/services/relances";
import { unProspect } from "../fixtures/prospect";

// Lot 6 : la mise en sommeil, son rappel, et des réglages modifiables.

describe("règle : ajouterMois", () => {
  test("ajoute des mois au calendrier, en restant dans le dernier jour du mois quand il le faut", () => {
    expect(ajouterMois("2027-01-22", 3)).toBe("2027-04-22");
    expect(ajouterMois("2026-11-30", 3)).toBe("2027-02-28");
    expect(ajouterMois("2027-10-15", 3)).toBe("2028-01-15");
  });
});

describe("règle : un prospect en sommeil (lot 6)", () => {
  const endormi = unProspect({
    etape: "proposition_envoyee",
    dateEtape: "2027-01-01",
    relancesFaites: 4,
    derniereRelance: "2027-01-22",
    enSommeil: true,
    aCompleter: false,
  });

  test("son rappel est prévu 3 mois après sa dernière relance", () => {
    expect(prochaineRelance(endormi, REGLAGES_PAR_DEFAUT)).toBe("2027-04-22");
  });

  test("l'étiquette « À relancer » réapparaît quand la date du rappel arrive", () => {
    expect(estARelancer(endormi, "2027-04-21", REGLAGES_PAR_DEFAUT)).toBe(false);
    expect(estARelancer(endormi, "2027-04-22", REGLAGES_PAR_DEFAUT)).toBe(true);
  });
});

describe("règle : le nombre de relances baisse sous celles déjà faites (#18)", () => {
  const reglages = { ...REGLAGES_PAR_DEFAUT, maxRelances: 2 };
  const troisRelances = unProspect({
    etape: "contacte",
    dateEtape: "2027-01-01",
    relancesFaites: 3,
    derniereRelance: "2027-01-22",
    enSommeil: false,
    aCompleter: false,
  });

  test("un prospect qui a déjà fait autant de relances que le réglage est en sommeil", () => {
    expect(estEnSommeil(troisRelances, reglages)).toBe(true);
    expect(estEnSommeil(troisRelances, REGLAGES_PAR_DEFAUT)).toBe(false);
  });

  test("son rappel tombe quelques mois après sa dernière relance, plus de relance hebdomadaire", () => {
    expect(prochaineRelance(troisRelances, reglages)).toBe("2027-04-22");
  });

  test("un gagné, un perdu ou un opposé n'est jamais mis en sommeil par le réglage", () => {
    expect(estEnSommeil({ ...troisRelances, etape: "gagne" }, reglages)).toBe(false);
    expect(estEnSommeil({ ...troisRelances, oppose: true }, reglages)).toBe(false);
  });
});

describe("règle : les réglages changent les dates (lot 6)", () => {
  const contacte = unProspect({ etape: "contacte", dateEtape: "2027-01-01", aCompleter: false });

  test("un autre délai entre deux relances donne une autre date", () => {
    expect(prochaineRelance(contacte, { ...REGLAGES_PAR_DEFAUT, delaiHebdo: 10 })).toBe("2027-01-11");
  });

  test("d'autres délais après une proposition donnent d'autres dates", () => {
    const proposition = { ...contacte, etape: "proposition_envoyee" as const };
    expect(prochaineRelance(proposition, { ...REGLAGES_PAR_DEFAUT, delaisProposition: [2, 5] })).toBe("2027-01-03");
  });

  test("un autre délai de rappel change la date de rappel d'un prospect en sommeil", () => {
    const endormi = { ...contacte, enSommeil: true, relancesFaites: 4, derniereRelance: "2027-01-22" };
    expect(prochaineRelance(endormi, { ...REGLAGES_PAR_DEFAUT, rappelSommeilMois: 6 })).toBe("2027-07-22");
  });
});

describe("règle : validerReglages (lot 6)", () => {
  test("accepte des réglages raisonnables", () => {
    expect(validerReglages({ delaisProposition: [2, 5, 10], delaiHebdo: 10, maxRelances: 3, rappelSommeilMois: 6 })).toEqual({
      ok: true,
      reglages: { delaisProposition: [2, 5, 10], delaiHebdo: 10, maxRelances: 3, rappelSommeilMois: 6 },
    });
  });

  test("refuse des délais qui ne croissent pas, vides, nuls ou hors bornes", () => {
    const resultat = validerReglages({ delaisProposition: [7, 3], delaiHebdo: 0, maxRelances: 0, rappelSommeilMois: 40 });
    expect(resultat).toEqual({
      ok: false,
      erreurs: {
        delaisProposition: "Des jours croissants, entre 1 et 365, séparés par des virgules.",
        delaiHebdo: "Un nombre de jours entre 1 et 90.",
        maxRelances: "Un nombre entre 1 et 20.",
        rappelSommeilMois: "Un nombre de mois entre 1 et 24.",
      },
    });
    expect(validerReglages({ ...REGLAGES_PAR_DEFAUT, delaisProposition: [] })).toMatchObject({ ok: false });
  });
});
