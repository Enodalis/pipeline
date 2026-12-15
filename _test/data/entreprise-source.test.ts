import { describe, expect, test, vi } from "vitest";
import { createApiRechercheEntreprises, SourceIndisponible } from "@/data/entreprise-source";

// Réponses factices au format de l'API Recherche d'entreprises. SIREN et chiffres inventés : aucun appel réseau.
function reponse(corps: unknown, statut = 200) {
  return new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json" } });
}

function resultat(remplacements: Record<string, unknown> = {}) {
  return {
    siren: "123456789",
    nom_complet: "COURTAGE EXEMPLE",
    etat_administratif: "A",
    finances: { "2024": { ca: 980000, resultat_net: 12000 }, "2025": { ca: 1240000, resultat_net: 15000 } },
    ...remplacements,
  };
}

function source(fetchFactice: typeof fetch) {
  return createApiRechercheEntreprises({ fetch: fetchFactice, delaiMs: 50 });
}

describe("couche données : source Recherche d'entreprises (lot 3)", () => {
  test("une entreprise active qui publie son CA : état actif et CA de la dernière année publiée", async () => {
    const fetchFactice = vi.fn<typeof fetch>(async () => reponse({ results: [resultat()] }));
    expect(await source(fetchFactice).chercher("123456789")).toEqual({
      etat: "active",
      ca: 1240000,
      caAnnee: 2025,
    });
    const url = String(fetchFactice.mock.calls[0][0]);
    expect(url).toContain("recherche-entreprises.api.gouv.fr/search");
    expect(url).toContain("q=123456789");
  });

  test("un CA non publié est un cas normal : CA vide, sans erreur", async () => {
    for (const finances of [null, {}, { "2025": { ca: null, resultat_net: null } }]) {
      const fetchFactice = vi.fn<typeof fetch>(async () => reponse({ results: [resultat({ finances })] }));
      expect(await source(fetchFactice).chercher("123456789")).toEqual({ etat: "active", ca: null, caAnnee: null });
    }
  });

  test("une entreprise fermée est rendue « fermee »", async () => {
    const fetchFactice = vi.fn<typeof fetch>(async () =>
      reponse({ results: [resultat({ etat_administratif: "C", finances: null })] }),
    );
    expect(await source(fetchFactice).chercher("123456789")).toMatchObject({ etat: "fermee" });
  });

  test("un SIREN absent du registre rend null", async () => {
    const autre = resultat({ siren: "987654321" });
    for (const corps of [{ results: [] }, { results: [autre] }]) {
      const fetchFactice = vi.fn<typeof fetch>(async () => reponse(corps));
      expect(await source(fetchFactice).chercher("123456789")).toBeNull();
    }
  });

  test("une source qui ne répond pas lève SourceIndisponible", async () => {
    const pannes: (typeof fetch)[] = [
      async () => {
        throw new TypeError("fetch failed");
      },
      async () => reponse({ erreur: "indisponible" }, 503),
      async () => reponse({ erreur: "trop de requêtes" }, 429),
      (_url, init) =>
        new Promise((_ok, echec) => init?.signal?.addEventListener("abort", () => echec(new Error("abandon")))),
    ];
    for (const panne of pannes) {
      await expect(source(panne).chercher("123456789")).rejects.toBeInstanceOf(SourceIndisponible);
    }
  });
});
