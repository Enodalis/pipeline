// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ProspectCard, type ActionEtape, type ActionRelance } from "@/components/prospect-card";
import { unProspect } from "../fixtures/prospect";

// Lot 6 : la fiche d'un prospect en sommeil parle de son rappel, pas d'une relance « 5 sur 4 ».

afterEach(cleanup);

const actionEtape = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));

describe("couche présentation : la fiche d'un prospect en sommeil (lot 6)", () => {
  test("annonce la mise en sommeil et la date du rappel, et garde le bouton « Relancé »", () => {
    const endormi = unProspect({
      etape: "contacte",
      aCompleter: false,
      enSommeil: true,
      relancesFaites: 4,
      derniereRelance: "2026-12-15",
      prochaineRelance: "2027-03-15",
    });
    render(<ProspectCard prospect={endormi} action={actionEtape} relancer={vi.fn<ActionRelance>()} />);

    expect(screen.getByText("En sommeil après 4 relances sans réponse : rappel prévu le 15 mars 2027")).toBeDefined();
    expect(screen.queryByText(/Relance 5 sur 4/)).toBeNull();
    expect(screen.getByRole("button", { name: "Relancé" })).toBeDefined();
  });
});
