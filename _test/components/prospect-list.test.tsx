// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ActionEtape } from "@/components/prospect-card";
import { ProspectList } from "@/components/prospect-list";
import { unProspect } from "../fixtures/prospect";

afterEach(cleanup);

const courtage = unProspect({ id: 1 });
const changerEtape = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));

describe("couche présentation : ProspectList", () => {
  test("une liste vide invite à ajouter une entreprise", () => {
    render(<ProspectList prospects={[]} changerEtape={changerEtape} />);
    expect(
      screen.getByText("Aucun prospect pour l'instant. Ajoute une entreprise par son nom ou son SIREN."),
    ).toBeDefined();
  });

  test("une fiche montre son nom, son étape, la marque « À compléter » et sa provenance", () => {
    render(<ProspectList prospects={[courtage]} changerEtape={changerEtape} />);
    const ligne = screen.getByRole("listitem");
    expect(within(ligne).getByText("Courtage Exemple")).toBeDefined();
    expect(within(ligne).getByText("À contacter")).toBeDefined();
    expect(within(ligne).getByText("À compléter")).toBeDefined();
    expect(within(ligne).getByText("Saisie manuelle")).toBeDefined();
  });

  test("une fiche saisie par son SIREN montre « Sans nom » et le SIREN groupé", () => {
    render(
      <ProspectList prospects={[{ ...courtage, id: 2, nom: null, siren: "123456789" }]} changerEtape={changerEtape} />,
    );
    const ligne = screen.getByRole("listitem");
    expect(within(ligne).getByText("Sans nom")).toBeDefined();
    expect(within(ligne).getByText("123 456 789")).toBeDefined();
  });

  // Lot 2

  test("affiche les fiches dans l'ordre reçu du service", () => {
    render(
      <ProspectList
        prospects={[
          unProspect({ nom: "Courtage Alpha", etape: "gagne" }),
          unProspect({ nom: "Courtage Bêta", etape: "contacte" }),
        ]}
        changerEtape={changerEtape}
      />,
    );
    const lignes = screen.getAllByRole("listitem");
    expect(within(lignes[0]).getByText("Courtage Alpha")).toBeDefined();
    expect(within(lignes[0]).getByText("Gagné")).toBeDefined();
    expect(within(lignes[1]).getByText("Courtage Bêta")).toBeDefined();
    expect(within(lignes[1]).getByText("Contacté")).toBeDefined();
  });

  test("un clic sur un prospect déplie sa fiche complète sur place, sans lien vers une autre page", () => {
    render(
      <ProspectList prospects={[unProspect({ dirigeant: "Camille Exemple" })]} changerEtape={changerEtape} />,
    );
    const bouton = screen.getByRole("button", { name: /Courtage Exemple/ });
    expect(bouton.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Camille Exemple")).toBeNull();

    fireEvent.click(bouton);

    expect(bouton.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Camille Exemple")).toBeDefined();
    expect(screen.getByRole("button", { name: "Changer d'étape" })).toBeDefined();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  test("un second clic replie la fiche", () => {
    render(<ProspectList prospects={[unProspect({ dirigeant: "Camille Exemple" })]} changerEtape={changerEtape} />);
    const bouton = screen.getByRole("button", { name: /Courtage Exemple/ });
    fireEvent.click(bouton);
    fireEvent.click(bouton);
    expect(bouton.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Camille Exemple")).toBeNull();
  });

  test("un prospect en sommeil porte la marque « En sommeil »", () => {
    render(<ProspectList prospects={[unProspect({ etape: "contacte", enSommeil: true })]} changerEtape={changerEtape} />);
    expect(within(screen.getByRole("listitem")).getByText("En sommeil")).toBeDefined();
  });
});
