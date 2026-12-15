// Point d'entrée de la CLI de l'agent : `pnpm crm <commande> …`. Voir src/cli/commandes.ts.
// Lancé par tsx (qui résout les alias @/). Fonctionne sans que le serveur Next tourne : même base, mêmes services.
import { getProspectService } from "@/services/container";
import { executer } from "./commandes";

async function principal() {
  const { code, sortie } = await executer(process.argv.slice(2), getProspectService());
  process.stdout.write(`${sortie}\n`);
  process.exitCode = code;
}

void principal();
