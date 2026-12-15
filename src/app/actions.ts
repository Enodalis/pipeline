"use server";

// Couche présentation : Server Actions de l'écran. Elles ne font qu'appeler le service.
import { refresh } from "next/cache";
import type { EtatEtape } from "@/components/prospect-card";
import type { EtatFormulaire } from "@/components/prospect-form";
import { getProspectService } from "@/services/container";
import type { ResultatRelance, ResultatVerification } from "@/services/prospect-service";

export async function relancerProspect(id: number): Promise<ResultatRelance> {
  const resultat = await getProspectService().relance(id);
  if (resultat.statut === "relance") refresh();
  return resultat;
}

export async function verifierEntrepriseProspect(id: number): Promise<ResultatVerification> {
  const resultat = await getProspectService().verifierEntreprise(id);
  if (resultat.statut === "verifie") refresh();
  return resultat;
}

export async function changerEtapeProspect(_etat: EtatEtape, donnees: FormData): Promise<EtatEtape> {
  const resultat = await getProspectService().changerEtape(Number(donnees.get("id")), {
    etape: String(donnees.get("etape") ?? ""),
    dateDemarrage: donnees.has("dateDemarrage") ? String(donnees.get("dateDemarrage")) : null,
  });
  if (resultat.statut === "change") refresh();
  return resultat;
}

export async function ajouterProspect(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const saisie = {
    nom: String(donnees.get("nom") ?? ""),
    siren: String(donnees.get("siren") ?? ""),
  };
  const resultat = await getProspectService().ajouter(saisie);
  if (resultat.statut === "cree") refresh();
  return { ...resultat, saisie };
}
