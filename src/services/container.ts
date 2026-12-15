// Seul point de branchement entre services et base : crée les vrais dépôts et les passe aux services.
// Aucune règle métier ici. La base n'est ouverte qu'à la première demande, pas à l'import.
import { createDefaultProspectRepository } from "@/data/sqlite-prospect-repository";
import { createProspectService, type ProspectService } from "./prospect-service";

let prospectService: ProspectService | undefined;

export function getProspectService(): ProspectService {
  prospectService ??= createProspectService(createDefaultProspectRepository());
  return prospectService;
}
