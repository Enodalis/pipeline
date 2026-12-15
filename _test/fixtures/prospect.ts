// Fabrique de prospects fictifs pour les tests. Le dépôt est public : aucune donnée réelle.
import type { NouveauProspect } from "@/data/prospect-repository";
import type { Prospect } from "@/services/prospect-service";

let prochainId = 1000;

/** Un prospect complet, « À contacter », saisi à la main, dont on remplace les champs voulus. */
export function unProspect(remplacements: Partial<Prospect> = {}): Prospect {
  return {
    id: prochainId++,
    nom: "Courtage Exemple",
    siren: null,
    etape: "a_contacter",
    aCompleter: true,
    provenance: "Saisie manuelle",
    dirigeant: null,
    telephone: null,
    email: null,
    site: null,
    ville: null,
    taille: null,
    ca: null,
    raison: null,
    segment: null,
    dateDemarrage: null,
    enSommeil: false,
    etatEntreprise: null,
    caAnnee: null,
    verifieLe: null,
    oppose: false,
    dateEtape: null,
    relancesFaites: 0,
    derniereRelance: null,
    prochaineRelance: null,
    aRelancer: false,
    relancesMax: 4,
    ...remplacements,
  };
}

/** Les champs minimaux d'une nouvelle fiche, tels que le service les passe au dépôt. */
export function uneNouvelleFiche(remplacements: Partial<NouveauProspect> = {}): NouveauProspect {
  return {
    nom: "Courtage Exemple",
    siren: null,
    etape: "a_contacter",
    aCompleter: true,
    provenance: "Saisie manuelle",
    ...remplacements,
  };
}
