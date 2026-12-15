import { describe, expect, test } from "vitest";
import { createInMemoryProspectRepository } from "@/data/prospect-repository";
import { executer } from "@/cli/commandes";
import { createProspectService } from "@/services/prospect-service";

// Lot 4 : la porte d'entrée de l'agent, une ligne de commande qui répond en JSON. Données fictives.

function prospects() {
  return createProspectService(createInMemoryProspectRepository(), { aujourdhui: () => "2026-12-15" });
}

const trouve = JSON.stringify({
  nom: "Courtage Exemple",
  siren: "123456789",
  provenance: "Annuaire des intermédiaires",
  dirigeant: "Camille Exemple",
});

describe("CLI de l'agent : executer (lot 4)", () => {
  test("ajouter crée le prospect et répond en JSON", async () => {
    const service = prospects();
    const { code, sortie } = await executer(["ajouter", trouve], service);
    expect(code).toBe(0);
    expect(JSON.parse(sortie)).toMatchObject({ statut: "cree", prospect: { nom: "Courtage Exemple", aCompleter: false } });
    expect(await service.lister()).toHaveLength(1);
  });

  test("ajouter un SIREN déjà enregistré répond « doublon », avec un code de sortie 0", async () => {
    const service = prospects();
    await executer(["ajouter", trouve], service);
    const { code, sortie } = await executer(["ajouter", trouve], service);
    expect(code).toBe(0);
    expect(JSON.parse(sortie)).toMatchObject({ statut: "doublon" });
    expect(await service.lister()).toHaveLength(1);
  });

  test("a-completer liste les fiches à compléter, puis completer en complète une", async () => {
    const service = prospects();
    const saisie = await service.ajouter({ nom: "Courtage Exemple" });
    const id = saisie.statut === "cree" ? saisie.prospect.id : -1;

    const liste = await executer(["a-completer"], service);
    expect(JSON.parse(liste.sortie)).toEqual([expect.objectContaining({ id, nom: "Courtage Exemple" })]);

    const { code, sortie } = await executer(["completer", String(id), trouve], service);
    expect(code).toBe(0);
    expect(JSON.parse(sortie)).toMatchObject({ statut: "complete", prospect: { id, aCompleter: false } });
    expect(JSON.parse((await executer(["a-completer"], service)).sortie)).toEqual([]);
  });

  test("a-relancer liste les prospects à relancer, et relance enregistre une relance faite (lot 5)", async () => {
    const horloge = { jour: "2027-01-01" };
    const service = createProspectService(createInMemoryProspectRepository(), { aujourdhui: () => horloge.jour });
    const ajout = JSON.parse((await executer(["ajouter", trouve], service)).sortie);
    horloge.jour = "2027-01-08";

    const aRelancer = JSON.parse((await executer(["a-relancer"], service)).sortie);
    expect(aRelancer).toEqual([expect.objectContaining({ id: ajout.prospect.id, aRelancer: true })]);

    const { code, sortie } = await executer(["relance", String(ajout.prospect.id)], service);
    expect(code).toBe(0);
    expect(JSON.parse(sortie)).toMatchObject({ statut: "relance", prospect: { relancesFaites: 1, aRelancer: false } });
    expect(JSON.parse((await executer(["a-relancer"], service)).sortie)).toEqual([]);
  });

  test("lister rend tous les prospects", async () => {
    const service = prospects();
    await executer(["ajouter", trouve], service);
    expect(JSON.parse((await executer(["lister"], service)).sortie)).toHaveLength(1);
  });

  test("une saisie invalide répond « invalide » avec un code de sortie 1", async () => {
    const { code, sortie } = await executer(["ajouter", JSON.stringify({ nom: "Sans SIREN" })], prospects());
    expect(code).toBe(1);
    expect(JSON.parse(sortie)).toMatchObject({ statut: "invalide" });
  });

  test("un JSON illisible est refusé avec un message clair", async () => {
    const { code, sortie } = await executer(["ajouter", "{pas du json"], prospects());
    expect(code).toBe(1);
    expect(JSON.parse(sortie)).toEqual({ statut: "erreur", message: "Le prospect doit être un objet JSON." });
  });

  test("une commande inconnue, ou aucune, affiche l'aide avec un code de sortie 1", async () => {
    for (const args of [[], ["supprimer-tout"]]) {
      const { code, sortie } = await executer(args, prospects());
      expect(code).toBe(1);
      expect(JSON.parse(sortie)).toMatchObject({ statut: "erreur", commandes: expect.arrayContaining(["ajouter"]) });
    }
  });
});
