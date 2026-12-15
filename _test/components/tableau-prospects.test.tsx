// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ActionEtape } from "@/components/prospect-card";
import { TableauProspects } from "@/components/tableau-prospects";
import { compterParEtape } from "@/services/prospect-rules";
import { unProspect } from "../fixtures/prospect";

// Évolution du lot 2 : le total des prospects, et les compteurs qui filtrent la liste.

afterEach(cleanup);

const changerEtape = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));

const prospects = [
  unProspect({ nom: "Courtage Alpha", etape: "gagne" }),
  unProspect({ nom: "Courtage Bêta", etape: "contacte" }),
  unProspect({ nom: "Courtage Gamma", etape: "contacte" }),
  unProspect({ nom: "Courtage Opposé", oppose: true }),
];

function afficher() {
  render(<TableauProspects compteurs={compterParEtape(prospects)} prospects={prospects} changerEtape={changerEtape} />);
}

const noms = () => screen.getAllByRole("listitem").filter((li) => li.closest("ul[aria-label]") === null).map((li) => within(li).getAllByText(/^Courtage/)[0].textContent);

describe("couche présentation : TableauProspects, total et filtre par étape", () => {
  test("affiche le nombre total de prospects suivis (les opposés n'en font pas partie)", () => {
    afficher();
    const total = screen.getByRole("button", { name: /^Total :/ });
    expect(total.textContent).toBe("3Total");
    expect(total.getAttribute("aria-pressed")).toBe("true");
  });

  test("un clic sur un compteur filtre la liste sur cette étape", () => {
    afficher();
    fireEvent.click(screen.getByRole("button", { name: /^Contacté :/ }));
    expect(screen.getByRole("button", { name: /^Contacté :/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /^Total :/ }).getAttribute("aria-pressed")).toBe("false");
    expect(noms()).toEqual(["Courtage Bêta", "Courtage Gamma"]);
    expect(screen.getByText("Filtré sur « Contacté » : 2 prospects")).toBeDefined();
  });

  test("un second clic sur le même compteur, le total ou « Tout afficher » retire le filtre", () => {
    afficher();
    const contacte = () => screen.getByRole("button", { name: /^Contacté :/ });
    for (const retirer of [
      () => fireEvent.click(contacte()),
      () => fireEvent.click(screen.getByRole("button", { name: /^Total :/ })),
      () => fireEvent.click(screen.getByRole("button", { name: "Tout afficher" })),
    ]) {
      fireEvent.click(contacte());
      retirer();
      expect(noms()).toHaveLength(4);
      expect(screen.queryByText(/^Filtré sur/)).toBeNull();
    }
  });

  test("une étape sans prospect affiche un message, et l'on peut revenir à la liste entière", () => {
    afficher();
    fireEvent.click(screen.getByRole("button", { name: /^Démo faite :/ }));
    expect(screen.getByText("Aucun prospect à l'étape « Démo faite ».")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Tout afficher" }));
    expect(noms()).toHaveLength(4);
  });
});
