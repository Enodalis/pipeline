// @vitest-environment jsdom
import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { StageCounters } from "@/components/stage-counters";
import { compterParEtape } from "@/services/prospect-rules";
import { unProspect } from "../fixtures/prospect";

afterEach(cleanup);

describe("couche présentation : StageCounters (lot 2)", () => {
  test("affiche le nombre de prospects à chaque étape, dans l'ordre de la liste", () => {
    const compteurs = compterParEtape([
      unProspect({ etape: "contacte" }),
      unProspect({ etape: "contacte" }),
      unProspect({ etape: "gagne" }),
    ]);
    render(<StageCounters compteurs={compteurs} />);

    const cases = screen.getAllByRole("listitem");
    expect(cases.map((c) => c.textContent)).toEqual([
      "1Gagné",
      "0Proposition envoyée",
      "0Démo faite",
      "0Démo réservée",
      "2Contacté",
      "0À contacter",
      "0En sommeil",
      "0Perdu",
    ]);
    expect(within(cases[4]).getByText("2")).toBeDefined();
  });

  test("porte un nom accessible qui annonce les compteurs", () => {
    render(<StageCounters compteurs={compterParEtape([])} />);
    expect(screen.getByRole("list", { name: "Prospects par étape" })).toBeDefined();
  });
});
