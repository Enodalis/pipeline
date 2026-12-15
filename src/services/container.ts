// Seul point de branchement entre services et données : crée les vrais dépôts et sources et les passe aux
// services, avec la date du jour. Aucune règle métier ici. La base n'est ouverte qu'à la première demande.
import { createApiRechercheEntreprises } from "@/data/entreprise-source";
import { createDefaultBase } from "@/data/sqlite-prospect-repository";
import { aujourdhuiLocal } from "@/lib/horloge";
import { createProspectService, type ProspectService } from "./prospect-service";

let prospectService: ProspectService | undefined;

export function getProspectService(): ProspectService {
  if (!prospectService) {
    const base = createDefaultBase();
    prospectService = createProspectService(base.prospects, {
      source: createApiRechercheEntreprises(),
      aujourdhui: aujourdhuiLocal,
      reglages: base.reglages,
    });
  }
  return prospectService;
}
