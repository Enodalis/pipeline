import { describe, expect, test, vi } from "vitest";
import { createInMemoryProspectRepository } from "@/data/prospect-repository";
import { createProspectService } from "@/services/prospect-service";
import { uneNouvelleFiche } from "../fixtures/prospect";

function service() {
  return createProspectService(createInMemoryProspectRepository());
}

describe("couche service : le même SIREN ajouté au même moment ailleurs (#11)", () => {
  /** Un dépôt où, juste après la vérification par SIREN, un autre onglet (ou l'agent) enregistre ce SIREN. */
  function depotAvecAjoutConcurrent() {
    const repo = createInMemoryProspectRepository();
    let concurrentPasse = false;
    return {
      ...repo,
      async trouverParSiren(siren: string) {
        const trouve = await repo.trouverParSiren(siren);
        if (!concurrentPasse) {
          concurrentPasse = true;
          await repo.ajouter(uneNouvelleFiche({ nom: "Ajouté ailleurs", siren, aCompleter: false }));
        }
        return trouve;
      },
    };
  }

  test("à l'écran, le second ajout est signalé comme doublon au lieu de planter", async () => {
    const prospects = createProspectService(depotAvecAjoutConcurrent());
    expect(await prospects.ajouter({ siren: "123456789" })).toEqual({
      statut: "doublon",
      existant: expect.objectContaining({ nom: "Ajouté ailleurs", siren: "123456789" }),
    });
    expect(await prospects.lister()).toHaveLength(1);
  });

  test("par l'agent, le second ajout est signalé comme doublon au lieu de planter", async () => {
    const prospects = createProspectService(depotAvecAjoutConcurrent());
    expect(
      await prospects.ajouterDepuisAgent({ nom: "Courtage Exemple", siren: "123456789", provenance: "Annuaire fictif" }),
    ).toEqual({ statut: "doublon", existant: expect.objectContaining({ nom: "Ajouté ailleurs" }) });
    expect(await prospects.lister()).toHaveLength(1);
  });

  test("un échec d'enregistrement qui n'est pas un doublon remonte tel quel", async () => {
    const repo = createInMemoryProspectRepository();
    const prospects = createProspectService({
      ...repo,
      ajouter: async () => {
        throw new Error("disque plein");
      },
    });
    await expect(prospects.ajouter({ siren: "123456789" })).rejects.toThrow("disque plein");
  });
});

describe("couche service : une étape inconnue lue en base (#14)", () => {
  test("elle est signalée par une erreur qui nomme la fiche et l'étape, au lieu d'un badge vide", async () => {
    const repo = createInMemoryProspectRepository();
    const fiche = await repo.ajouter({ ...uneNouvelleFiche(), etape: "etape_disparue" });
    const prospects = createProspectService(repo);

    await expect(prospects.lister()).rejects.toThrow(`étape inconnue « etape_disparue » (fiche ${fiche.id})`);
  });
});

describe("couche service : ProspectService.tableau et changerEtape (lot 2)", () => {
  async function avecTroisProspects() {
    const repo = createInMemoryProspectRepository();
    const contacte = await repo.ajouter({ ...uneNouvelleFiche({ nom: "Contacté" }), etape: "contacte" });
    await repo.ajouter({ ...uneNouvelleFiche({ nom: "Démo réservée" }), etape: "demo_reservee" });
    const proposition = await repo.ajouter({
      ...uneNouvelleFiche({ nom: "Proposition" }),
      etape: "proposition_envoyee",
    });
    return { prospects: createProspectService(repo), contacte, proposition };
  }

  const nombre = (compteurs: { groupe: string; nombre: number }[], groupe: string) =>
    compteurs.find((c) => c.groupe === groupe)?.nombre;

  test("tableau rend les compteurs par étape et la liste triée", async () => {
    const { prospects } = await avecTroisProspects();
    const { compteurs, prospects: liste } = await prospects.tableau();
    expect(liste.map((p) => p.nom)).toEqual(["Proposition", "Démo réservée", "Contacté"]);
    expect(nombre(compteurs, "contacte")).toBe(1);
    expect(nombre(compteurs, "proposition_envoyee")).toBe(1);
    expect(compteurs).toHaveLength(8);
  });

  test("passer de « Contacté » à « Démo faite » change sa place et les compteurs", async () => {
    const { prospects, contacte } = await avecTroisProspects();
    const resultat = await prospects.changerEtape(contacte.id, { etape: "demo_faite" });
    expect(resultat).toEqual({
      statut: "change",
      prospect: expect.objectContaining({ id: contacte.id, etape: "demo_faite" }),
    });

    const { compteurs, prospects: liste } = await prospects.tableau();
    expect(liste.map((p) => p.nom)).toEqual(["Proposition", "Contacté", "Démo réservée"]);
    expect(nombre(compteurs, "contacte")).toBe(0);
    expect(nombre(compteurs, "demo_faite")).toBe(1);
  });

  test("passer à « Gagné » avec une date l'enregistre", async () => {
    const { prospects, proposition } = await avecTroisProspects();
    const resultat = await prospects.changerEtape(proposition.id, {
      etape: "gagne",
      dateDemarrage: "2027-01-05",
    });
    expect(resultat).toEqual({
      statut: "change",
      prospect: expect.objectContaining({ etape: "gagne", dateDemarrage: "2027-01-05" }),
    });
  });

  test("passer à « Gagné » sans date est refusé et rien ne change", async () => {
    const { prospects, proposition } = await avecTroisProspects();
    expect(await prospects.changerEtape(proposition.id, { etape: "gagne" })).toEqual({
      statut: "invalide",
      erreurs: { dateDemarrage: "Indique la date de démarrage." },
    });
    const { prospects: liste } = await prospects.tableau();
    expect(liste.find((p) => p.id === proposition.id)?.etape).toBe("proposition_envoyee");
  });

  test("quitter « Gagné » efface la date de démarrage", async () => {
    const { prospects, proposition } = await avecTroisProspects();
    await prospects.changerEtape(proposition.id, { etape: "gagne", dateDemarrage: "2027-01-05" });
    const resultat = await prospects.changerEtape(proposition.id, { etape: "perdu" });
    expect(resultat).toEqual({
      statut: "change",
      prospect: expect.objectContaining({ etape: "perdu", dateDemarrage: null }),
    });
  });

  test("un prospect inconnu est signalé introuvable", async () => {
    expect(await service().changerEtape(424242, { etape: "contacte" })).toEqual({ statut: "introuvable" });
  });
});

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

describe("couche service : un identifiant invalide (#26)", () => {
  /** Un dépôt qui compte ses lectures par identifiant : un identifiant invalide ne doit pas l'atteindre. */
  function depotEspion() {
    const repo = createInMemoryProspectRepository();
    const trouverParId = vi.fn(repo.trouverParId);
    return { repo: { ...repo, trouverParId }, trouverParId };
  }

  // Ce qu'une Server Action forgée peut envoyer : NaN (Number d'un champ absent), une chaîne, zéro, un décimal.
  const invalides = [Number.NaN, "3" as unknown as number, 0, -1, 1.5];

  test.each(invalides)("relance, vérification, changement d'étape et complétion rendent « introuvable » pour %s", async (id) => {
    const { repo, trouverParId } = depotEspion();
    const prospects = createProspectService(repo);
    expect(await prospects.relance(id)).toEqual({ statut: "introuvable" });
    expect(await prospects.verifierEntreprise(id)).toEqual({ statut: "introuvable" });
    expect(await prospects.changerEtape(id, { etape: "contacte", dateDemarrage: null })).toEqual({
      statut: "introuvable",
    });
    expect(
      await prospects.completer(id, { nom: "Courtage Exemple", siren: "123456789", provenance: "Annuaire fictif" }),
    ).toEqual({ statut: "introuvable" });
    expect(trouverParId).not.toHaveBeenCalled();
  });
});
