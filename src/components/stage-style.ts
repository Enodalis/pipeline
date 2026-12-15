// Couche présentation : la pastille de couleur de chaque groupe, tirée des jetons du thème (globals.css).
// Plus l'étape est avancée, plus la couleur est franche ; Gagné en vert ; en sommeil et perdu en gris.
import type { GroupeAffichage } from "@/services/prospect-rules";

export const PASTILLE: Record<GroupeAffichage, string> = {
  gagne: "bg-won",
  proposition_envoyee: "bg-stage-5",
  demo_faite: "bg-stage-4",
  demo_reservee: "bg-stage-3",
  contacte: "bg-stage-2",
  a_contacter: "bg-stage-1",
  en_sommeil: "border-[1.5px] border-stage-off",
  perdu: "bg-stage-off",
  oppose: "bg-destructive",
};
