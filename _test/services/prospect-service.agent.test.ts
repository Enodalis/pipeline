import { describe, expect, test } from "vitest";
import { createInMemoryProspectRepository } from "@/data/prospect-repository";
import { createProspectService } from "@/services/prospect-service";

// Lot 4 : l'agent ajoute, complète et marque les opposés, sans passer par l'écran. Données fictives.

function service() {
  const repo = createInMemoryProspectRepository();
  return { repo, prospects: createProspectService(repo, { aujourdhui: () => "2026-12-15" }) };
}

const trouveParAgent = {
  nom: "Courtage Exemple",
  siren: "123 456 789",
  provenance: "Annuaire des intermédiaires",
  dirigeant: "Camille Exemple",
  telephone: "01 00 00 00 00",
  email: "contact@exemple.fr",
  site: "exemple.fr",
  ville: "Rennes",
  taille: "6 à 9 salariés",
  raison: "Gère des flottes auto d'artisans.",
  segment: "Courtiers en assurance auto",
};

describe("couche service : ajouterDepuisAgent (lot 4)", () => {
  test("un prospect complet ajouté par l'agent apparaît dans la liste avec toutes ses informations", async () => {
    const { prospects } = service();
    const resultat = await prospects.ajouterDepuisAgent(trouveParAgent);
    expect(resultat).toEqual({
      statut: "cree",
      prospect: expect.objectContaining({
        ...trouveParAgent,
        siren: "123456789",
        etape: "a_contacter",
        aCompleter: false,
        oppose: false,
      }),
    });
    const { prospects: liste } = await prospects.tableau();
    expect(liste).toHaveLength(1);
    expect(liste[0]).toMatchObject({ nom: "Courtage Exemple", dirigeant: "Camille Exemple" });
  });

  test("un SIREN déjà enregistré n'est pas ajouté une seconde fois", async () => {
    const { prospects } = service();
    const premier = await prospects.ajouterDepuisAgent(trouveParAgent);
    const second = await prospects.ajouterDepuisAgent({ ...trouveParAgent, nom: "Autre nom", siren: "123456789" });
    expect(second).toEqual({ statut: "doublon", existant: premier.statut === "cree" ? premier.prospect : null });
    expect(await prospects.lister()).toHaveLength(1);
  });

  test("l'agent doit donner un nom, un SIREN de 9 chiffres et la provenance", async () => {
    const { prospects } = service();
    expect(await prospects.ajouterDepuisAgent({ nom: "", siren: "12345", provenance: "" })).toEqual({
      statut: "invalide",
      erreurs: {
        nom: "Le nom est obligatoire.",
        siren: "Le SIREN compte 9 chiffres.",
        provenance: "Indique où le prospect a été trouvé.",
      },
    });
    expect(await prospects.lister()).toEqual([]);
  });

  test("une entreprise opposée ne garde que son nom et son SIREN, avec la marque « opposé »", async () => {
    const { prospects } = service();
    const resultat = await prospects.ajouterDepuisAgent({ ...trouveParAgent, oppose: true });
    expect(resultat).toEqual({
      statut: "oppose",
      prospect: expect.objectContaining({
        nom: "Courtage Exemple",
        siren: "123456789",
        oppose: true,
        aCompleter: false,
        dirigeant: null,
        telephone: null,
        email: null,
        site: null,
        ville: null,
        taille: null,
        raison: null,
        segment: null,
      }),
    });
  });

  test("un prospect déjà enregistré que l'agent découvre opposé est réduit à son nom et son SIREN", async () => {
    const { prospects } = service();
    await prospects.ajouterDepuisAgent(trouveParAgent);
    const resultat = await prospects.ajouterDepuisAgent({ ...trouveParAgent, oppose: true });
    expect(resultat).toMatchObject({ statut: "oppose", prospect: { oppose: true, dirigeant: null, email: null } });
    expect(await prospects.lister()).toHaveLength(1);
  });
});

describe("couche service : fiches à compléter (lot 4)", () => {
  test("l'agent lit la liste des fiches à compléter, et seulement elles", async () => {
    const { prospects } = service();
    await prospects.ajouter({ nom: "Saisie par le nom" });
    await prospects.ajouterDepuisAgent(trouveParAgent);
    const aCompleter = await prospects.listerACompleter();
    expect(aCompleter.map((p) => p.nom)).toEqual(["Saisie par le nom"]);
  });

  test("compléter une fiche lui donne toutes ses informations et retire la marque", async () => {
    const { prospects } = service();
    const saisie = await prospects.ajouter({ nom: "Courtage Exemple" });
    const id = saisie.statut === "cree" ? saisie.prospect.id : -1;
    const resultat = await prospects.completer(id, { ...trouveParAgent });
    expect(resultat).toEqual({
      statut: "complete",
      prospect: expect.objectContaining({
        id,
        siren: "123456789",
        dirigeant: "Camille Exemple",
        aCompleter: false,
        provenance: "Saisie manuelle",
      }),
    });
    expect(await prospects.listerACompleter()).toEqual([]);
  });

  test("si le SIREN trouvé est déjà enregistré, il ne reste qu'une fiche : l'existante, complétée", async () => {
    const { prospects } = service();
    const existante = await prospects.ajouterDepuisAgent({ ...trouveParAgent, email: null, site: null });
    const idExistante = existante.statut === "cree" ? existante.prospect.id : -1;
    await prospects.changerEtape(idExistante, { etape: "contacte" });
    const saisie = await prospects.ajouter({ nom: "Courtage Exemple (saisie)" });
    const idSaisie = saisie.statut === "cree" ? saisie.prospect.id : -1;

    const resultat = await prospects.completer(idSaisie, { ...trouveParAgent, email: "nouveau@exemple.fr" });

    expect(resultat).toEqual({
      statut: "fusionne",
      supprime: idSaisie,
      prospect: expect.objectContaining({
        id: idExistante,
        etape: "contacte",
        email: "nouveau@exemple.fr",
        dirigeant: "Camille Exemple",
      }),
    });
    const liste = await prospects.lister();
    expect(liste).toHaveLength(1);
    expect(liste[0].id).toBe(idExistante);
  });

  test("une fiche à compléter que l'agent découvre opposée est réduite à son nom et son SIREN", async () => {
    const { prospects } = service();
    const saisie = await prospects.ajouter({ nom: "Courtage Exemple" });
    const id = saisie.statut === "cree" ? saisie.prospect.id : -1;
    expect(await prospects.completer(id, { ...trouveParAgent, oppose: true })).toMatchObject({
      statut: "oppose",
      prospect: { id, oppose: true, siren: "123456789", aCompleter: false, dirigeant: null },
    });
  });

  test("compléter une fiche dont le SIREN est celui d'un opposé ne lui recopie aucune coordonnée (#15)", async () => {
    const { prospects } = service();
    const oppose = await prospects.ajouterDepuisAgent({ ...trouveParAgent, oppose: true });
    const idOppose = oppose.statut === "oppose" ? oppose.prospect.id : -1;
    const saisie = await prospects.ajouter({ nom: "Courtage Exemple" });
    const idSaisie = saisie.statut === "cree" ? saisie.prospect.id : -1;

    const resultat = await prospects.completer(idSaisie, { ...trouveParAgent });

    expect(resultat).toMatchObject({
      statut: "oppose",
      prospect: { id: idOppose, oppose: true, dirigeant: null, telephone: null, email: null },
    });
    const liste = await prospects.lister();
    expect(liste).toHaveLength(1);
    expect(liste[0]).toMatchObject({ id: idOppose, oppose: true, dirigeant: null, email: null, site: null });
  });

  test("compléter une fiche qui n'est pas à compléter est refusé, sans rien supprimer (#16)", async () => {
    const { prospects } = service();
    const enCours = await prospects.ajouterDepuisAgent({ ...trouveParAgent, siren: "987654321" });
    const idEnCours = enCours.statut === "cree" ? enCours.prospect.id : -1;
    await prospects.changerEtape(idEnCours, { etape: "demo_faite" });
    await prospects.ajouterDepuisAgent(trouveParAgent);

    const resultat = await prospects.completer(idEnCours, { nom: "B", siren: "123456789" });

    expect(resultat).toEqual({ statut: "impossible", raison: expect.any(String) });
    const liste = await prospects.lister();
    expect(liste).toHaveLength(2);
    expect(liste.find((p) => p.id === idEnCours)).toMatchObject({ etape: "demo_faite", siren: "987654321" });
  });

  test("compléter un opposé est refusé : il ne retrouve pas de coordonnées (#16)", async () => {
    const { prospects } = service();
    const oppose = await prospects.ajouterDepuisAgent({ ...trouveParAgent, oppose: true });
    const idOppose = oppose.statut === "oppose" ? oppose.prospect.id : -1;

    const resultat = await prospects.completer(idOppose, { ...trouveParAgent });

    expect(resultat).toEqual({ statut: "impossible", raison: expect.any(String) });
    expect((await prospects.lister())[0]).toMatchObject({ oppose: true, dirigeant: null, email: null });
  });

  test("compléter un prospect inconnu le signale introuvable", async () => {
    const { prospects } = service();
    expect(await prospects.completer(424242, trouveParAgent)).toEqual({ statut: "introuvable" });
  });
});

describe("couche service : un SIREN opposé est refusé à la saisie manuelle (lot 4)", () => {
  test("ajouter à l'écran un SIREN marqué « opposé » est refusé", async () => {
    const { prospects } = service();
    const oppose = await prospects.ajouterDepuisAgent({ ...trouveParAgent, oppose: true });
    expect(await prospects.ajouter({ siren: "123 456 789" })).toEqual({
      statut: "oppose",
      existant: oppose.statut === "oppose" ? oppose.prospect : null,
    });
    expect(await prospects.lister()).toHaveLength(1);
  });
});
