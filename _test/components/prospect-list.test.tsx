// @vitest-environment jsdom
import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Prospect } from "@/services/prospect-service";
import { ProspectList } from "@/components/prospect-list";

afterEach(cleanup);

const courtage: Prospect = {
  id: 1,
  nom: "Courtage Exemple",
  siren: null,
  etape: "a_contacter",
  aCompleter: true,
  provenance: "Saisie manuelle",
};

describe("couche présentation : ProspectList", () => {
  test("une liste vide invite à ajouter une entreprise", () => {
    render(<ProspectList prospects={[]} />);
    expect(
      screen.getByText("Aucun prospect pour l'instant. Ajoute une entreprise par son nom ou son SIREN."),
    ).toBeDefined();
  });

  test("une fiche montre son nom, son étape, la marque « À compléter » et sa provenance", () => {
    render(<ProspectList prospects={[courtage]} />);
    const ligne = screen.getByRole("listitem");
    expect(within(ligne).getByText("Courtage Exemple")).toBeDefined();
    expect(within(ligne).getByText("À contacter")).toBeDefined();
    expect(within(ligne).getByText("À compléter")).toBeDefined();
    expect(within(ligne).getByText("Saisie manuelle")).toBeDefined();
  });

  test("une fiche saisie par son SIREN montre « Sans nom » et le SIREN groupé", () => {
    render(<ProspectList prospects={[{ ...courtage, id: 2, nom: null, siren: "123456789" }]} />);
    const ligne = screen.getByRole("listitem");
    expect(within(ligne).getByText("Sans nom")).toBeDefined();
    expect(within(ligne).getByText("123 456 789")).toBeDefined();
  });
});
