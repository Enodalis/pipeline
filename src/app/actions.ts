"use server";

// Couche présentation : Server Action du formulaire d'ajout. Elle ne fait qu'appeler le service.
import { refresh } from "next/cache";
import type { EtatFormulaire } from "@/components/prospect-form";
import { getProspectService } from "@/services/container";

export async function ajouterProspect(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const saisie = {
    nom: String(donnees.get("nom") ?? ""),
    siren: String(donnees.get("siren") ?? ""),
  };
  const resultat = await getProspectService().ajouter(saisie);
  if (resultat.statut === "cree") refresh();
  return { ...resultat, saisie };
}
