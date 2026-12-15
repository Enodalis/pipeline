// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProspectCard, type ActionEtape } from "@/components/prospect-card";
import { unProspect } from "../fixtures/prospect";

afterEach(cleanup);

const actionVide = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));

// Un vrai clic de souris : appui puis clic. Base UI ignore un clic d'option sans appui préalable.
async function choisirEtape(libelle: string) {
  fireEvent.click(screen.getByRole("combobox", { name: "Étape" }));
  const option = await screen.findByRole("option", { name: libelle });
  fireEvent.pointerDown(option, { pointerType: "mouse" });
  fireEvent.click(option);
}

describe("couche présentation : ProspectCard (lot 2)", () => {
  test("affiche tous les champs de la fiche, « — » quand un champ est vide", () => {
    render(
      <ProspectCard
        prospect={unProspect({
          siren: "123456789",
          dirigeant: "Camille Exemple",
          telephone: "01 00 00 00 00",
          ca: 1240000,
          raison: "Gère des flottes auto d'artisans.",
        })}
        action={actionVide}
      />,
    );
    const valeur = (terme: string) => screen.getByText(terme).nextElementSibling?.textContent;
    expect(valeur("Dirigeant")).toBe("Camille Exemple");
    expect(valeur("Téléphone")).toBe("01 00 00 00 00");
    expect(valeur("SIREN")).toBe("123 456 789");
    expect(valeur("Chiffre d'affaires")).toBe("1 240 000 €");
    expect(valeur("Trouvé dans")).toBe("Saisie manuelle");
    expect(valeur("Raison de le contacter")).toBe("Gère des flottes auto d'artisans.");
    for (const terme of ["E-mail", "Site", "Ville", "Taille", "Segment"]) {
      expect(valeur(terme)).toBe("—");
    }
  });

  test("une fiche gagnée affiche sa date de démarrage", () => {
    render(
      <ProspectCard prospect={unProspect({ etape: "gagne", dateDemarrage: "2027-01-05" })} action={actionVide} />,
    );
    expect(screen.getByText("Démarrage le 5 janvier 2027")).toBeDefined();
  });

  test("le champ de date de démarrage n'apparaît que quand « Gagné » est choisi", async () => {
    render(<ProspectCard prospect={unProspect({ etape: "proposition_envoyee" })} action={actionVide} />);
    expect(screen.queryByLabelText("Date de démarrage")).toBeNull();
    await choisirEtape("Gagné");
    expect(screen.getByLabelText("Date de démarrage")).toBeDefined();
  });

  test("envoie l'identifiant, la nouvelle étape et la date à l'action", async () => {
    const action = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));
    const prospect = unProspect({ etape: "proposition_envoyee" });
    render(<ProspectCard prospect={prospect} action={action} />);

    await choisirEtape("Gagné");
    fireEvent.change(screen.getByLabelText("Date de démarrage"), { target: { value: "2027-01-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Changer d'étape" }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const donnees = action.mock.calls[0][1];
    expect(donnees.get("id")).toBe(String(prospect.id));
    expect(donnees.get("etape")).toBe("gagne");
    expect(donnees.get("dateDemarrage")).toBe("2027-01-05");
  });

  test("permet de sauter une étape : de « Contacté » directement à « Démo faite »", async () => {
    const action = vi.fn<ActionEtape>(async () => ({ statut: "initial" }));
    render(<ProspectCard prospect={unProspect({ etape: "contacte" })} action={action} />);

    await choisirEtape("Démo faite");
    fireEvent.click(screen.getByRole("button", { name: "Changer d'étape" }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][1].get("etape")).toBe("demo_faite");
  });

  test("affiche le refus d'une date de démarrage manquante", async () => {
    const action = vi.fn<ActionEtape>(async () => ({
      statut: "invalide",
      erreurs: { dateDemarrage: "Indique la date de démarrage." },
    }));
    render(<ProspectCard prospect={unProspect({ etape: "proposition_envoyee" })} action={action} />);

    await choisirEtape("Gagné");
    fireEvent.click(screen.getByRole("button", { name: "Changer d'étape" }));

    expect(await screen.findByText("Indique la date de démarrage.")).toBeDefined();
  });
});
