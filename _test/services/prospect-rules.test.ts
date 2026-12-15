import { describe, expect, test } from "vitest";
import {
  ETAPES,
  NOM_MAX,
  compterParEtape,
  estIdentifiant,
  filtrerParGroupe,
  normaliserSiren,
  totalProspects,
  trierPourAffichage,
  validerAjout,
  validerChangementEtape,
  validerSaisieAgent,
} from "@/services/prospect-rules";
import { unProspect } from "../fixtures/prospect";

describe("règle : total et filtre par étape (évolution du lot 2)", () => {
  const liste = [
    unProspect({ nom: "Contacté", etape: "contacte" }),
    unProspect({ nom: "Endormi", etape: "contacte", enSommeil: true }),
    unProspect({ nom: "Opposé", oppose: true }),
  ];

  test("le total est la somme des compteurs : les opposés n'y sont pas", () => {
    expect(totalProspects(compterParEtape(liste))).toBe(2);
  });

  test("filtrer sur un groupe ne garde que ses prospects ; sans groupe, tous", () => {
    expect(filtrerParGroupe(liste, "contacte").map((p) => p.nom)).toEqual(["Contacté"]);
    expect(filtrerParGroupe(liste, "en_sommeil").map((p) => p.nom)).toEqual(["Endormi"]);
    expect(filtrerParGroupe(liste, null)).toEqual(liste);
  });
});

describe("règle : les opposés (lot 4)", () => {
  test("les opposés vont tout en bas de la liste, après les perdus", () => {
    const liste = trierPourAffichage([
      unProspect({ nom: "Opposé", oppose: true }),
      unProspect({ nom: "Perdu", etape: "perdu" }),
      unProspect({ nom: "À contacter" }),
    ]);
    expect(liste.map((p) => p.nom)).toEqual(["À contacter", "Perdu", "Opposé"]);
  });

  test("les opposés ne comptent dans aucun compteur", () => {
    const compteurs = compterParEtape([unProspect({ oppose: true }), unProspect()]);
    expect(compteurs).toHaveLength(8);
    expect(compteurs.reduce((total, c) => total + c.nombre, 0)).toBe(1);
  });
});

describe("règle : trierPourAffichage (lot 2)", () => {
  test("va de Gagné à À contacter, avec en sommeil puis perdus tout en bas", () => {
    const prospects = [
      unProspect({ nom: "A contacter", etape: "a_contacter" }),
      unProspect({ nom: "Perdu", etape: "perdu" }),
      unProspect({ nom: "Démo réservée", etape: "demo_reservee" }),
      unProspect({ nom: "En sommeil", etape: "contacte", enSommeil: true }),
      unProspect({ nom: "Gagné", etape: "gagne", dateDemarrage: "2027-01-05" }),
      unProspect({ nom: "Contacté", etape: "contacte" }),
      unProspect({ nom: "Proposition", etape: "proposition_envoyee" }),
      unProspect({ nom: "Démo faite", etape: "demo_faite" }),
    ];
    expect(trierPourAffichage(prospects).map((p) => p.nom)).toEqual([
      "Gagné",
      "Proposition",
      "Démo faite",
      "Démo réservée",
      "Contacté",
      "A contacter",
      "En sommeil",
      "Perdu",
    ]);
  });

  test("dans une même étape, la fiche la plus récente est en tête", () => {
    const ancienne = unProspect({ id: 1, etape: "contacte" });
    const recente = unProspect({ id: 2, etape: "contacte" });
    expect(trierPourAffichage([ancienne, recente])).toEqual([recente, ancienne]);
  });

  test("ne modifie pas la liste reçue", () => {
    const prospects = [unProspect({ etape: "a_contacter" }), unProspect({ etape: "gagne" })];
    const copie = [...prospects];
    trierPourAffichage(prospects);
    expect(prospects).toEqual(copie);
  });
});

describe("règle : compterParEtape (lot 2)", () => {
  test("donne 8 compteurs dans l'ordre de la liste, à zéro quand l'étape est vide", () => {
    expect(compterParEtape([])).toEqual([
      { groupe: "gagne", libelle: "Gagné", nombre: 0 },
      { groupe: "proposition_envoyee", libelle: "Proposition envoyée", nombre: 0 },
      { groupe: "demo_faite", libelle: "Démo faite", nombre: 0 },
      { groupe: "demo_reservee", libelle: "Démo réservée", nombre: 0 },
      { groupe: "contacte", libelle: "Contacté", nombre: 0 },
      { groupe: "a_contacter", libelle: "À contacter", nombre: 0 },
      { groupe: "en_sommeil", libelle: "En sommeil", nombre: 0 },
      { groupe: "perdu", libelle: "Perdu", nombre: 0 },
    ]);
  });

  test("compte chaque prospect dans son étape, et un prospect en sommeil hors de son étape", () => {
    const compteurs = compterParEtape([
      unProspect({ etape: "contacte" }),
      unProspect({ etape: "contacte" }),
      unProspect({ etape: "contacte", enSommeil: true }),
      unProspect({ etape: "gagne" }),
      unProspect({ etape: "perdu" }),
    ]);
    const nombre = (groupe: string) => compteurs.find((c) => c.groupe === groupe)?.nombre;
    expect(nombre("contacte")).toBe(2);
    expect(nombre("en_sommeil")).toBe(1);
    expect(nombre("gagne")).toBe(1);
    expect(nombre("perdu")).toBe(1);
    expect(nombre("a_contacter")).toBe(0);
    expect(compteurs.reduce((total, c) => total + c.nombre, 0)).toBe(5);
  });
});

describe("règle : validerChangementEtape (lot 2)", () => {
  test("accepte n'importe quelle étape, y compris en sautant une étape", () => {
    expect(validerChangementEtape({ etape: "demo_faite" })).toEqual({
      ok: true,
      valeurs: { etape: "demo_faite", dateDemarrage: null },
    });
  });

  test("refuse une étape inconnue", () => {
    expect(validerChangementEtape({ etape: "en_vacances" })).toEqual({
      ok: false,
      erreurs: { etape: "Choisis une étape." },
    });
  });

  test("« Gagné » exige une date de démarrage", () => {
    for (const dateDemarrage of [undefined, null, ""]) {
      expect(validerChangementEtape({ etape: "gagne", dateDemarrage })).toEqual({
        ok: false,
        erreurs: { dateDemarrage: "Indique la date de démarrage." },
      });
    }
  });

  test("« Gagné » refuse une date qui n'existe pas ou mal écrite", () => {
    for (const dateDemarrage of ["2027-02-30", "05/01/2027", "2027-1-5"]) {
      expect(validerChangementEtape({ etape: "gagne", dateDemarrage })).toEqual({
        ok: false,
        erreurs: { dateDemarrage: "Indique la date de démarrage." },
      });
    }
  });

  test("« Gagné » avec une date valide garde la date", () => {
    expect(validerChangementEtape({ etape: "gagne", dateDemarrage: "2027-01-05" })).toEqual({
      ok: true,
      valeurs: { etape: "gagne", dateDemarrage: "2027-01-05" },
    });
  });

  test("hors de « Gagné », la date de démarrage est effacée", () => {
    expect(validerChangementEtape({ etape: "perdu", dateDemarrage: "2027-01-05" })).toEqual({
      ok: true,
      valeurs: { etape: "perdu", dateDemarrage: null },
    });
  });
});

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

describe("règle : estIdentifiant (#26)", () => {
  test("un identifiant est un entier strictement positif", () => {
    expect(estIdentifiant(1)).toBe(true);
    expect(estIdentifiant(42)).toBe(true);
  });

  test("zéro, un négatif, un décimal, NaN, une chaîne ou rien ne sont pas des identifiants", () => {
    for (const valeur of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "3", null, undefined, {}]) {
      expect(estIdentifiant(valeur)).toBe(false);
    }
  });
});

describe("règle : longueur du nom (#24)", () => {
  const trop = "N".repeat(NOM_MAX + 1);
  const limite = "N".repeat(NOM_MAX);

  test("la saisie à l'écran refuse un nom trop long et accepte un nom à la limite", () => {
    expect(validerAjout({ nom: trop })).toEqual({
      ok: false,
      erreurs: { nom: `Le nom compte au plus ${NOM_MAX} caractères.` },
    });
    expect(validerAjout({ nom: limite })).toEqual({ ok: true, valeurs: { nom: limite, siren: null } });
  });

  test("la longueur se compte après avoir retiré les espaces autour", () => {
    expect(validerAjout({ nom: `  ${limite}  ` })).toMatchObject({ ok: true, valeurs: { nom: limite } });
  });

  test("la saisie de l'agent refuse aussi un nom trop long", () => {
    expect(
      validerSaisieAgent({ nom: trop, siren: "123456789", provenance: "Annuaire fictif" }, { provenanceRequise: true }),
    ).toEqual({ ok: false, erreurs: { nom: `Le nom compte au plus ${NOM_MAX} caractères.` } });
  });
});
