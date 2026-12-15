import { describe, expect, test } from "vitest";
import { ETAPES, normaliserSiren, validerAjout } from "@/services/prospect-rules";

describe("règle : normaliserSiren", () => {
  test("retire les espaces, y compris insécables", () => {
    expect(normaliserSiren("123 456 789")).toBe("123456789");
    expect(normaliserSiren(" 123 456 789 ")).toBe("123456789");
  });
});

describe("règle : validerAjout", () => {
  test("accepte un nom seul", () => {
    expect(validerAjout({ nom: "  Courtage Exemple  " })).toEqual({
      ok: true,
      valeurs: { nom: "Courtage Exemple", siren: null },
    });
  });

  test("accepte un SIREN seul de 9 chiffres, normalisé", () => {
    expect(validerAjout({ siren: "123 456 789" })).toEqual({
      ok: true,
      valeurs: { nom: null, siren: "123456789" },
    });
  });

  test("accepte un nom et un SIREN", () => {
    expect(validerAjout({ nom: "Courtage Exemple", siren: "123456789" })).toEqual({
      ok: true,
      valeurs: { nom: "Courtage Exemple", siren: "123456789" },
    });
  });

  test("refuse une saisie sans nom ni SIREN", () => {
    for (const saisie of [{}, { nom: "", siren: "" }, { nom: "   ", siren: " " }]) {
      expect(validerAjout(saisie)).toEqual({
        ok: false,
        erreurs: { general: "Indique un nom ou un SIREN." },
      });
    }
  });

  test("refuse un SIREN qui n'a pas 9 chiffres", () => {
    for (const siren of ["12345678", "1234567890", "12345678A"]) {
      expect(validerAjout({ nom: "Courtage Exemple", siren })).toEqual({
        ok: false,
        erreurs: { siren: "Le SIREN compte 9 chiffres." },
      });
    }
  });
});

describe("règle : étapes", () => {
  test("« À contacter » est la première étape", () => {
    expect(Object.keys(ETAPES)[0]).toBe("a_contacter");
    expect(ETAPES.a_contacter).toBe("À contacter");
  });
});
