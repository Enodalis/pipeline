// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ActionEtape, ActionRelance } from "@/components/prospect-card";
import { ProspectList } from "@/components/prospect-list";
import { unProspect } from "../fixtures/prospect";

// Lot 5 : l'étiquette « À relancer », le tri qui la fait remonter, et le bouton « Relancé ».

afterEach(cleanup);

const changerEtape = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));

const gagne = unProspect({ nom: "Courtage Alpha", etape: "gagne" });
const aRelancer = unProspect({
  nom: "Courtage Bêta",
  etape: "contacte",
  dateEtape: "2027-01-01",
  relancesFaites: 1,
  derniereRelance: "2027-01-08",
  prochaineRelance: "2027-01-15",
  aRelancer: true,
  aCompleter: false,
});

describe("couche présentation : relances (lot 5)", () => {
  test("un prospect à relancer porte l'étiquette « À relancer »", () => {
    render(<ProspectList prospects={[gagne, aRelancer]} changerEtape={changerEtape} />);
    const [ligneGagne, ligneARelancer] = screen.getAllByRole("listitem");
    expect(within(ligneARelancer).getByText("À relancer")).toBeDefined();
    expect(within(ligneGagne).queryByText("À relancer")).toBeNull();
  });

  test("le tri « À relancer d'abord » fait remonter ces prospects en tête, et se désactive", () => {
    render(<ProspectList prospects={[gagne, aRelancer]} changerEtape={changerEtape} />);
    const tri = screen.getByRole("button", { name: "À relancer d'abord" });
    expect(tri.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(tri);
    expect(tri.getAttribute("aria-pressed")).toBe("true");
    expect(within(screen.getAllByRole("listitem")[0]).getByText("Courtage Bêta")).toBeDefined();

    fireEvent.click(tri);
    expect(within(screen.getAllByRole("listitem")[0]).getByText("Courtage Alpha")).toBeDefined();
  });

  test("la fiche dit où en sont les relances, et « Relancé » appelle l'action avec l'identifiant", async () => {
    const relancer = vi.fn<ActionRelance>(async () => ({ statut: "relance", prospect: aRelancer }));
    render(<ProspectList prospects={[aRelancer]} changerEtape={changerEtape} relancer={relancer} />);
    fireEvent.click(screen.getByRole("button", { name: /Courtage Bêta/ }));

    expect(screen.getByText("Relance 2 sur 4, prévue le 15 janvier 2027")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Relancé" }));
    await waitFor(() => expect(relancer).toHaveBeenCalledWith(aRelancer.id));
  });

  test("un prospect sans relance prévue (gagné) n'a pas de bouton « Relancé »", () => {
    render(<ProspectList prospects={[gagne]} changerEtape={changerEtape} relancer={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Courtage Alpha/ }));
    expect(screen.queryByRole("button", { name: "Relancé" })).toBeNull();
  });
});
