import { describe, expect, test, vi } from "vitest";
import { createInMemoryProspectRepository } from "@/data/prospect-repository";
import { SourceIndisponible, type InfoEntreprise, type SourceEntreprises } from "@/data/entreprise-source";
import { createProspectService } from "@/services/prospect-service";

// Lot 3 : vérifier une entreprise par son SIREN, auprès d'une source factice (aucun appel réseau).

const AUJOURDHUI = "2026-12-15";

function sourceQuiRend(info: InfoEntreprise | null): SourceEntreprises {
  return { chercher: vi.fn(async () => info) };
}

const sourceEnPanne: SourceEntreprises = {
  chercher: vi.fn(async () => {
    throw new SourceIndisponible("la source ne répond pas");
  }),
};

function service(source: SourceEntreprises) {
  const repo = createInMemoryProspectRepository();
  return { repo, prospects: createProspectService(repo, { source, aujourdhui: () => AUJOURDHUI }) };
}

async function ficheAvecSiren(repo: ReturnType<typeof createInMemoryProspectRepository>) {
  return repo.ajouter({
    nom: "Courtage Exemple",
    siren: "123456789",
    etape: "contacte",
    aCompleter: false,
    provenance: "Annuaire fictif",
  });
}

describe("couche service : verifierEntreprise (lot 3)", () => {
  test("une entreprise active qui publie son CA : la fiche porte « active », le CA et son année", async () => {
    const { repo, prospects } = service(sourceQuiRend({ etat: "active", ca: 1240000, caAnnee: 2025 }));
    const fiche = await ficheAvecSiren(repo);
    expect(await prospects.verifierEntreprise(fiche.id)).toEqual({
      statut: "verifie",
      prospect: expect.objectContaining({
        etatEntreprise: "active",
        ca: 1240000,
        caAnnee: 2025,
        verifieLe: AUJOURDHUI,
      }),
    });
    expect(await repo.trouverParId(fiche.id)).toMatchObject({ etatEntreprise: "active", ca: 1240000 });
  });

  test("un CA non publié laisse le CA vide, sans erreur", async () => {
    const { repo, prospects } = service(sourceQuiRend({ etat: "active", ca: null, caAnnee: null }));
    const fiche = await ficheAvecSiren(repo);
    expect(await prospects.verifierEntreprise(fiche.id)).toEqual({
      statut: "verifie",
      prospect: expect.objectContaining({ etatEntreprise: "active", ca: null, caAnnee: null }),
    });
  });

  test("une entreprise fermée est marquée « fermee »", async () => {
    const { repo, prospects } = service(sourceQuiRend({ etat: "fermee", ca: null, caAnnee: null }));
    const fiche = await ficheAvecSiren(repo);
    expect(await prospects.verifierEntreprise(fiche.id)).toMatchObject({
      statut: "verifie",
      prospect: { etatEntreprise: "fermee" },
    });
  });

  test("un SIREN absent du registre est signalé « inconnu », sans rien enregistrer", async () => {
    const { repo, prospects } = service(sourceQuiRend(null));
    const fiche = await ficheAvecSiren(repo);
    expect(await prospects.verifierEntreprise(fiche.id)).toMatchObject({ statut: "inconnu" });
    expect(await repo.trouverParId(fiche.id)).toMatchObject({ etatEntreprise: null, verifieLe: null });
  });

  test("une source qui ne répond pas : « indisponible », la fiche reste lisible et rien n'est enregistré", async () => {
    const { repo, prospects } = service(sourceEnPanne);
    const fiche = await ficheAvecSiren(repo);
    expect(await prospects.verifierEntreprise(fiche.id)).toEqual({
      statut: "indisponible",
      prospect: expect.objectContaining({ id: fiche.id, nom: "Courtage Exemple", etatEntreprise: null }),
    });
  });

  test("une fiche sans SIREN n'interroge pas la source", async () => {
    const source = sourceQuiRend({ etat: "active", ca: null, caAnnee: null });
    const { repo, prospects } = service(source);
    const fiche = await repo.ajouter({
      nom: "Sans SIREN",
      siren: null,
      etape: "a_contacter",
      aCompleter: true,
      provenance: "Saisie manuelle",
    });
    expect(await prospects.verifierEntreprise(fiche.id)).toEqual({ statut: "sans-siren" });
    expect(source.chercher).not.toHaveBeenCalled();
  });

  test("un prospect inconnu est signalé introuvable", async () => {
    const { prospects } = service(sourceQuiRend(null));
    expect(await prospects.verifierEntreprise(424242)).toEqual({ statut: "introuvable" });
  });
});

describe("couche service : ajout par SIREN vérifié sans attendre l'agent (lot 3)", () => {
  test("une entreprise ajoutée par son seul SIREN porte tout de suite son état et son CA", async () => {
    const { prospects } = service(sourceQuiRend({ etat: "active", ca: 1240000, caAnnee: 2025 }));
    const resultat = await prospects.ajouter({ siren: "123 456 789" });
    expect(resultat).toEqual({
      statut: "cree",
      prospect: expect.objectContaining({ siren: "123456789", etatEntreprise: "active", ca: 1240000, caAnnee: 2025 }),
    });
  });

  test("si la source ne répond pas, l'ajout réussit quand même, sans état", async () => {
    const { prospects } = service(sourceEnPanne);
    const resultat = await prospects.ajouter({ siren: "123456789" });
    expect(resultat).toEqual({
      statut: "cree",
      prospect: expect.objectContaining({ siren: "123456789", etatEntreprise: null }),
    });
  });

  test("un ajout par le seul nom n'interroge pas la source", async () => {
    const source = sourceQuiRend(null);
    const { prospects } = service(source);
    await prospects.ajouter({ nom: "Courtage Exemple" });
    expect(source.chercher).not.toHaveBeenCalled();
  });
});
