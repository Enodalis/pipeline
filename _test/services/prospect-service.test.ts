import { describe, expect, test } from "vitest";
import { createInMemoryProspectRepository } from "@/data/prospect-repository";
import { createProspectService } from "@/services/prospect-service";

function service() {
  return createProspectService(createInMemoryProspectRepository());
}

describe("couche service : ProspectService.ajouter", () => {
  test("un nom seul crée une fiche « À contacter », à compléter, en saisie manuelle", async () => {
    const prospects = service();
    const resultat = await prospects.ajouter({ nom: "Courtage Exemple" });

    expect(resultat).toEqual({
      statut: "cree",
      prospect: expect.objectContaining({
        nom: "Courtage Exemple",
        siren: null,
        etape: "a_contacter",
        aCompleter: true,
        provenance: "Saisie manuelle",
      }),
    });
    expect(await prospects.lister()).toEqual([
      resultat.statut === "cree" ? resultat.prospect : null,
    ]);
  });

  test("un SIREN seul de 9 chiffres crée une fiche avec ce SIREN", async () => {
    const resultat = await service().ajouter({ siren: "123 456 789" });
    expect(resultat).toEqual({
      statut: "cree",
      prospect: expect.objectContaining({ nom: null, siren: "123456789", aCompleter: true }),
    });
  });

  test("une saisie invalide est refusée et rien n'est enregistré", async () => {
    const prospects = service();
    expect(await prospects.ajouter({})).toEqual({
      statut: "invalide",
      erreurs: { general: "Indique un nom ou un SIREN." },
    });
    expect(await prospects.ajouter({ siren: "12345678" })).toEqual({
      statut: "invalide",
      erreurs: { siren: "Le SIREN compte 9 chiffres." },
    });
    expect(await prospects.lister()).toEqual([]);
  });

  test("un SIREN déjà enregistré ne crée pas de doublon et rend la fiche existante", async () => {
    const prospects = service();
    const premier = await prospects.ajouter({ nom: "Courtage Exemple", siren: "123456789" });
    const second = await prospects.ajouter({ nom: "Autre nom", siren: "123 456 789" });

    expect(second).toEqual({
      statut: "doublon",
      existant: premier.statut === "cree" ? premier.prospect : null,
    });
    expect(await prospects.lister()).toHaveLength(1);
  });

  test("deux fiches au même nom mais sans SIREN sont acceptées", async () => {
    const prospects = service();
    await prospects.ajouter({ nom: "Courtage Exemple" });
    await prospects.ajouter({ nom: "Courtage Exemple" });
    expect(await prospects.lister()).toHaveLength(2);
  });
});
