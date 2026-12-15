// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ProspectCard, type ActionEtape, type ActionVerification } from "@/components/prospect-card";
import { unProspect } from "../fixtures/prospect";

// Lot 3 : l'état et le CA de l'entreprise dans la fiche, vérifiés auprès de la source publique.

afterEach(cleanup);

const actionEtape = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));
const valeur = (terme: string) => screen.getByText(terme).nextElementSibling?.textContent;

const verifiee = unProspect({
  siren: "123456789",
  etatEntreprise: "active",
  ca: 1240000,
  caAnnee: 2025,
  verifieLe: "2026-12-10",
});

describe("couche présentation : ProspectCard, état et CA (lot 3)", () => {
  test("une entreprise active qui publie son CA : « Active » et le CA avec son année, sans nouvel appel", () => {
    const verifier = vi.fn<ActionVerification>();
    render(<ProspectCard prospect={verifiee} action={actionEtape} verifier={verifier} />);
    expect(valeur("État")).toBe("Active");
    expect(valeur("Chiffre d'affaires")).toBe("1 240 000 € (2025)");
    expect(verifier).not.toHaveBeenCalled();
  });

  test("un CA non publié laisse la case vide, sans message d'erreur", () => {
    render(
      <ProspectCard prospect={{ ...verifiee, ca: null, caAnnee: null }} action={actionEtape} verifier={vi.fn()} />,
    );
    expect(valeur("Chiffre d'affaires")).toBe("—");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("une entreprise fermée affiche « Fermée »", () => {
    render(
      <ProspectCard prospect={{ ...verifiee, etatEntreprise: "fermee" }} action={actionEtape} verifier={vi.fn()} />,
    );
    expect(valeur("État")).toBe("Fermée");
  });

  test("à l'ouverture, une fiche avec SIREN jamais vérifiée est vérifiée, puis affiche l'état et le CA", async () => {
    const aVerifier = unProspect({ siren: "123456789" });
    const verifier = vi.fn<ActionVerification>(async () => ({
      statut: "verifie",
      prospect: { ...aVerifier, etatEntreprise: "active", ca: 1240000, caAnnee: 2025, verifieLe: "2026-12-15" },
    }));
    render(<ProspectCard prospect={aVerifier} action={actionEtape} verifier={verifier} />);

    expect(verifier).toHaveBeenCalledWith(aVerifier.id);
    expect(await screen.findByText("Active")).toBeDefined();
    expect(valeur("Chiffre d'affaires")).toBe("1 240 000 € (2025)");
  });

  test("si la source ne répond pas, la fiche s'affiche quand même et dit que l'état n'a pas pu être vérifié", async () => {
    const aVerifier = unProspect({ siren: "123456789", dirigeant: "Camille Exemple" });
    const verifier = vi.fn<ActionVerification>(async () => ({ statut: "indisponible", prospect: aVerifier }));
    render(<ProspectCard prospect={aVerifier} action={actionEtape} verifier={verifier} />);

    expect(
      await screen.findByText("État non vérifié : la source publique ne répond pas. Nouvel essai à la prochaine ouverture."),
    ).toBeDefined();
    expect(valeur("Dirigeant")).toBe("Camille Exemple");
  });

  test("une fiche sans SIREN n'est pas vérifiée", () => {
    const verifier = vi.fn<ActionVerification>();
    render(<ProspectCard prospect={unProspect()} action={actionEtape} verifier={verifier} />);
    expect(verifier).not.toHaveBeenCalled();
    expect(valeur("État")).toBe("—");
  });
});
