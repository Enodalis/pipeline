// Couche données : la source publique officielle des entreprises (API Recherche d'entreprises de l'État,
// gratuite, sans clé). Seul fichier qui connaît son adresse et le format de ses réponses.

export type InfoEntreprise = {
  etat: "active" | "fermee";
  /** Chiffre d'affaires de la dernière année publiée, ou null s'il n'est pas publié (cas normal). */
  ca: number | null;
  caAnnee: number | null;
};

export interface SourceEntreprises {
  /** L'état et le CA d'une entreprise ; null si le SIREN est absent du registre. Lève SourceIndisponible. */
  chercher(siren: string): Promise<InfoEntreprise | null>;
}

export class SourceIndisponible extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "SourceIndisponible";
  }
}

const URL_RECHERCHE = "https://recherche-entreprises.api.gouv.fr/search";

type Resultat = {
  siren?: string;
  etat_administratif?: string;
  finances?: Record<string, { ca?: number | null } | null> | null;
};

/** Le CA de la dernière année qui en publie un. */
function dernierCa(finances: Resultat["finances"]): Pick<InfoEntreprise, "ca" | "caAnnee"> {
  const publies = Object.entries(finances ?? {})
    .filter(([annee, chiffres]) => /^\d{4}$/.test(annee) && typeof chiffres?.ca === "number")
    .map(([annee, chiffres]) => ({ annee: Number(annee), ca: chiffres!.ca as number }))
    .sort((a, b) => b.annee - a.annee);
  return publies.length > 0 ? { ca: publies[0].ca, caAnnee: publies[0].annee } : { ca: null, caAnnee: null };
}

export function createApiRechercheEntreprises({
  fetch: recuperer = globalThis.fetch,
  delaiMs = 5000,
}: { fetch?: typeof fetch; delaiMs?: number } = {}): SourceEntreprises {
  return {
    async chercher(siren) {
      const url = `${URL_RECHERCHE}?q=${encodeURIComponent(siren)}&per_page=5`;
      let reponse: Response;
      try {
        reponse = await recuperer(url, {
          signal: AbortSignal.timeout(delaiMs),
          headers: { Accept: "application/json" },
        });
      } catch (erreur) {
        throw new SourceIndisponible("La source publique ne répond pas.", { cause: erreur });
      }
      if (!reponse.ok) {
        throw new SourceIndisponible(`La source publique répond ${reponse.status}.`);
      }
      let corps: { results?: Resultat[] };
      try {
        corps = await reponse.json();
      } catch (erreur) {
        throw new SourceIndisponible("La réponse de la source publique est illisible.", { cause: erreur });
      }

      const entreprise = corps.results?.find((r) => r.siren === siren);
      if (!entreprise) return null;
      return {
        etat: entreprise.etat_administratif === "C" ? "fermee" : "active",
        ...dernierCa(entreprise.finances),
      };
    },
  };
}
