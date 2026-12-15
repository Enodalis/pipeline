import { describe, expect, test } from "vitest";
import type { ProspectRecord } from "@/data/prospect-repository";
import { versParametres } from "@/data/schema";

describe("couche données : versParametres (#27)", () => {
  test("ne garde que les champs de la table COLONNES, booléens en 0 ou 1", () => {
    expect(versParametres({ nom: "Courtage Exemple", aCompleter: true, ville: null })).toEqual({
      nom: "Courtage Exemple",
      a_completer: 1,
      ville: null,
    });
  });

  test("ignore une clé héritée du prototype (toString, constructor) ou inconnue", () => {
    const champs = { toString: "x", constructor: "y", inconnu: "z", nom: "Courtage Exemple" };
    expect(versParametres(champs as unknown as Partial<Omit<ProspectRecord, "id">>)).toEqual({
      nom: "Courtage Exemple",
    });
  });
});
