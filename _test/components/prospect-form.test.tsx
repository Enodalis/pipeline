// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProspectForm, type ActionAjout, type EtatFormulaire } from "@/components/prospect-form";
import { unProspect } from "../fixtures/prospect";

afterEach(cleanup);

function ouvrirEtEnvoyer(action: ActionAjout, saisie: { nom?: string; siren?: string }) {
  render(<ProspectForm action={action} />);
  fireEvent.click(screen.getByRole("button", { name: "Ajouter une entreprise" }));
  if (saisie.nom !== undefined) {
    fireEvent.change(screen.getByLabelText("Nom de l'entreprise"), { target: { value: saisie.nom } });
  }
  if (saisie.siren !== undefined) {
    fireEvent.change(screen.getByLabelText("SIREN"), { target: { value: saisie.siren } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
}

describe("couche présentation : ProspectForm", () => {
  test("le formulaire est fermé tant qu'on ne l'ouvre pas", () => {
    render(<ProspectForm action={vi.fn()} />);
    expect(screen.queryByLabelText("Nom de l'entreprise")).toBeNull();
  });

  test("envoie le nom et le SIREN saisis à l'action", async () => {
    const action = vi.fn<ActionAjout>(async () => ({ statut: "initial" }));
    ouvrirEtEnvoyer(action, { nom: "Courtage Exemple", siren: "123 456 789" });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const donnees = action.mock.calls[0][1];
    expect(donnees.get("nom")).toBe("Courtage Exemple");
    expect(donnees.get("siren")).toBe("123 456 789");
  });

  test("affiche le refus d'une saisie vide", async () => {
    const action = async (): Promise<EtatFormulaire> => ({
      statut: "invalide",
      erreurs: { general: "Indique un nom ou un SIREN." },
      saisie: { nom: "", siren: "" },
    });
    ouvrirEtEnvoyer(action, {});
    expect(await screen.findByText("Indique un nom ou un SIREN.")).toBeDefined();
  });

  test("affiche l'erreur de SIREN sous le champ, marqué invalide, et garde la saisie", async () => {
    const action = async (): Promise<EtatFormulaire> => ({
      statut: "invalide",
      erreurs: { siren: "Le SIREN compte 9 chiffres." },
      saisie: { nom: "Courtage Exemple", siren: "12345678" },
    });
    ouvrirEtEnvoyer(action, { nom: "Courtage Exemple", siren: "12345678" });
    expect(await screen.findByText("Le SIREN compte 9 chiffres.")).toBeDefined();
    const champ = screen.getByLabelText("SIREN") as HTMLInputElement;
    expect(champ.getAttribute("aria-invalid")).toBe("true");
    expect(champ.value).toBe("12345678");
  });

  test("affiche l'erreur de nom sous le champ, marqué invalide et relié au message (#24)", async () => {
    const message = "Le nom compte au plus 200 caractères.";
    const action = async (): Promise<EtatFormulaire> => ({
      statut: "invalide",
      erreurs: { nom: message },
      saisie: { nom: "Courtage Exemple", siren: "" },
    });
    ouvrirEtEnvoyer(action, { nom: "Courtage Exemple" });
    const erreur = await screen.findByText(message);
    const champ = screen.getByLabelText("Nom de l'entreprise");
    expect(champ.getAttribute("aria-invalid")).toBe("true");
    expect(champ.getAttribute("aria-describedby")).toBe(erreur.id);
  });

  test("signale la fiche existante quand le SIREN est déjà enregistré", async () => {
    const action = async (): Promise<EtatFormulaire> => ({
      statut: "doublon",
      existant: unProspect({ id: 1, siren: "123456789" }),
      saisie: { nom: "", siren: "123456789" },
    });
    ouvrirEtEnvoyer(action, { siren: "123456789" });
    expect(
      await screen.findByText("Ce SIREN est déjà enregistré : Courtage Exemple."),
    ).toBeDefined();
  });

  test("confirme l'ajout", async () => {
    const action = async (): Promise<EtatFormulaire> => ({
      statut: "cree",
      prospect: unProspect({ id: 1 }),
      saisie: { nom: "Courtage Exemple", siren: "" },
    });
    ouvrirEtEnvoyer(action, { nom: "Courtage Exemple" });
    expect(await screen.findByText("Courtage Exemple ajoutée.")).toBeDefined();
  });

  test("rouvert après « Fermer », le formulaire repart vide, sans l'ancien message (#13)", async () => {
    const action = async (): Promise<EtatFormulaire> => ({
      statut: "invalide",
      erreurs: { siren: "Le SIREN compte 9 chiffres." },
      saisie: { nom: "", siren: "12345678" },
    });
    ouvrirEtEnvoyer(action, { siren: "12345678" });
    await screen.findByText("Le SIREN compte 9 chiffres.");

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une entreprise" }));

    expect(screen.queryByText("Le SIREN compte 9 chiffres.")).toBeNull();
    expect((screen.getByLabelText("SIREN") as HTMLInputElement).value).toBe("");
  });

  test("rouvert après un ajout, le formulaire n'affiche plus la confirmation (#13)", async () => {
    const action = async (): Promise<EtatFormulaire> => ({
      statut: "cree",
      prospect: unProspect({ id: 1 }),
      saisie: { nom: "Courtage Exemple", siren: "" },
    });
    ouvrirEtEnvoyer(action, { nom: "Courtage Exemple" });
    await screen.findByText("Courtage Exemple ajoutée.");

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une entreprise" }));

    expect(screen.queryByText("Courtage Exemple ajoutée.")).toBeNull();
  });

  test("refuse un SIREN marqué « opposé », avec un message clair (lot 4)", async () => {
    const action = async (): Promise<EtatFormulaire> => ({
      statut: "oppose",
      existant: unProspect({ id: 1, siren: "123456789", oppose: true }),
      saisie: { nom: "", siren: "123456789" },
    });
    ouvrirEtEnvoyer(action, { siren: "123456789" });
    expect(
      await screen.findByText(
        "Courtage Exemple s'est opposé à la prospection commerciale : il ne peut pas être ajouté.",
      ),
    ).toBeDefined();
  });
});
