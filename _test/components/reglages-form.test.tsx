// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ReglagesForm, type ActionReglages } from "@/components/reglages-form";

// Lot 6 : le panneau des réglages des relances, ouvert sur le même écran.

afterEach(cleanup);

const actuels = { delaisProposition: [3, 7, 14, 21], delaiHebdo: 7, maxRelances: 4, rappelSommeilMois: 3 };

function ouvrir(action: ActionReglages) {
  render(<ReglagesForm reglages={actuels} action={action} />);
  fireEvent.click(screen.getByRole("button", { name: "Réglages des relances" }));
}

describe("couche présentation : ReglagesForm (lot 6)", () => {
  test("le panneau est fermé tant qu'on ne l'ouvre pas", () => {
    render(<ReglagesForm reglages={actuels} action={vi.fn()} />);
    expect(screen.queryByLabelText("Délai entre deux relances (jours)")).toBeNull();
  });

  test("affiche les réglages actuels", () => {
    ouvrir(vi.fn());
    expect((screen.getByLabelText("Délais après une proposition (jours)") as HTMLInputElement).value).toBe("3, 7, 14, 21");
    expect((screen.getByLabelText("Délai entre deux relances (jours)") as HTMLInputElement).value).toBe("7");
    expect((screen.getByLabelText("Relances avant la mise en sommeil") as HTMLInputElement).value).toBe("4");
    expect((screen.getByLabelText("Rappel d'un prospect en sommeil (mois)") as HTMLInputElement).value).toBe("3");
  });

  test("envoie les réglages modifiés à l'action et confirme le recalcul", async () => {
    const action = vi.fn<ActionReglages>(async () => ({ statut: "enregistre", reglages: { ...actuels, delaiHebdo: 10 } }));
    ouvrir(action);
    fireEvent.change(screen.getByLabelText("Délai entre deux relances (jours)"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer les réglages" }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const donnees = action.mock.calls[0][1];
    expect(donnees.get("delaiHebdo")).toBe("10");
    expect(donnees.get("delaisProposition")).toBe("3, 7, 14, 21");
    expect(await screen.findByText("Réglages enregistrés : les prochaines dates de relance sont recalculées.")).toBeDefined();
  });

  test("affiche l'erreur d'un réglage refusé sous son champ", async () => {
    const action = vi.fn<ActionReglages>(async () => ({
      statut: "invalide",
      erreurs: { delaiHebdo: "Un nombre de jours entre 1 et 90." },
    }));
    ouvrir(action);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer les réglages" }));
    expect(await screen.findByText("Un nombre de jours entre 1 et 90.")).toBeDefined();
    expect(screen.getByLabelText("Délai entre deux relances (jours)").getAttribute("aria-invalid")).toBe("true");
  });
});
