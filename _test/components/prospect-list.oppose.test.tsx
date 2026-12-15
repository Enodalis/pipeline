// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ActionEtape } from "@/components/prospect-card";
import { ProspectList } from "@/components/prospect-list";
import { unProspect } from "../fixtures/prospect";

// Lot 4 : un prospect opposé à la prospection commerciale, à l'écran.

afterEach(cleanup);

const changerEtape = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));
const oppose = unProspect({ nom: "Courtage Opposé", siren: "123456789", oppose: true, aCompleter: false });

describe("couche présentation : un prospect opposé (lot 4)", () => {
  test("sa ligne porte la marque « Opposé »", () => {
    render(<ProspectList prospects={[oppose]} changerEtape={changerEtape} />);
    expect(within(screen.getByRole("listitem")).getByText("Opposé")).toBeDefined();
  });

  test("sa fiche dit de ne jamais le contacter, sans changement d'étape possible", () => {
    render(<ProspectList prospects={[oppose]} changerEtape={changerEtape} />);
    fireEvent.click(screen.getByRole("button", { name: /Courtage Opposé/ }));
    expect(
      screen.getByText("Opposé à la prospection commerciale : ne jamais le contacter ni le relancer."),
    ).toBeDefined();
    expect(screen.getByText("SIREN").nextElementSibling?.textContent).toBe("123 456 789");
    expect(screen.queryByRole("button", { name: "Changer d'étape" })).toBeNull();
    expect(screen.queryByText("Dirigeant")).toBeNull();
  });
});
