// Porte d'entrée de l'agent : une ligne de commande qui répond en JSON (lot 4).
// Comme l'écran, elle ne parle qu'aux services : mêmes règles, même dédoublonnage, même traitement des opposés.
import type { ProspectService, SaisieAgent } from "@/services/prospect-service";

export type Reponse = { code: number; sortie: string };

const AIDE = {
  ajouter: "pnpm --silent crm ajouter '<prospect JSON>'  : nom, siren, provenance obligatoires ; oppose: true pour un opposé",
  "a-completer": "pnpm --silent crm a-completer              : les fiches saisies à la main, à compléter",
  completer: "pnpm --silent crm completer <id> '<JSON>'   : complète une fiche (nom et siren obligatoires)",
  "a-relancer": "pnpm --silent crm a-relancer           : les prospects dont la date de relance est atteinte",
  relance: "pnpm --silent crm relance <id>          : enregistre une relance faite, calcule la suivante",
  lister: "pnpm --silent crm lister               : tous les prospects",
  aide: "pnpm --silent crm aide                     : cette aide",
};

function repondre(contenu: unknown, code = 0): Reponse {
  return { code, sortie: JSON.stringify(contenu, null, 2) };
}

function erreur(message: string, contenu: Record<string, unknown> = {}): Reponse {
  return repondre({ statut: "erreur", message, ...contenu }, 1);
}

function lireProspect(json: string | undefined): SaisieAgent | null {
  try {
    const valeur: unknown = JSON.parse(json ?? "");
    return valeur !== null && typeof valeur === "object" && !Array.isArray(valeur) ? (valeur as SaisieAgent) : null;
  } catch {
    return null;
  }
}

/** Un résultat « invalide », « introuvable » ou « impossible » sort avec le code 1 ; les autres, avec le code 0. */
function selonStatut(resultat: { statut: string }): Reponse {
  return repondre(resultat, ["invalide", "introuvable", "impossible"].includes(resultat.statut) ? 1 : 0);
}

export async function executer(args: string[], prospects: ProspectService): Promise<Reponse> {
  const [commande, ...reste] = args;
  switch (commande) {
    case "ajouter": {
      const saisie = lireProspect(reste[0]);
      if (!saisie) return erreur("Le prospect doit être un objet JSON.");
      return selonStatut(await prospects.ajouterDepuisAgent(saisie));
    }
    case "a-completer":
      return repondre(await prospects.listerACompleter());
    case "completer": {
      const id = Number(reste[0]);
      if (!Number.isInteger(id) || id <= 0) return erreur("Donne l'identifiant de la fiche à compléter.");
      const saisie = lireProspect(reste[1]);
      if (!saisie) return erreur("Le prospect doit être un objet JSON.");
      return selonStatut(await prospects.completer(id, saisie));
    }
    case "a-relancer":
      return repondre(await prospects.listerARelancer());
    case "relance": {
      const id = Number(reste[0]);
      if (!Number.isInteger(id) || id <= 0) return erreur("Donne l'identifiant du prospect relancé.");
      return selonStatut(await prospects.relance(id));
    }
    case "lister":
      return repondre(await prospects.lister());
    case "aide":
      return repondre({ commandes: Object.keys(AIDE), aide: AIDE });
    default:
      return erreur(commande ? `Commande inconnue : ${commande}.` : "Aucune commande.", {
        commandes: Object.keys(AIDE),
        aide: AIDE,
      });
  }
}
