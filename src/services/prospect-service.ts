// Couche service : ajout et lecture des prospects. Le dépôt est injecté ; seul son type est importé.
import type { ProspectRecord, ProspectRepository } from "@/data/prospect-repository";
import {
  PROVENANCE_SAISIE_MANUELLE,
  validerAjout,
  type EtapeCode,
  type ErreursAjout,
  type SaisieAjout,
} from "./prospect-rules";

export type Prospect = Omit<ProspectRecord, "etape"> & { etape: EtapeCode };

export type ResultatAjout =
  | { statut: "cree"; prospect: Prospect }
  | { statut: "invalide"; erreurs: ErreursAjout }
  | { statut: "doublon"; existant: Prospect };

export type ProspectService = {
  /** Saisie manuelle : la fiche part à « À contacter », marquée « à compléter » pour l'agent. */
  ajouter(saisie: SaisieAjout): Promise<ResultatAjout>;
  lister(): Promise<Prospect[]>;
};

function versProspect(fiche: ProspectRecord): Prospect {
  return { ...fiche, etape: fiche.etape as EtapeCode };
}

export function createProspectService(repo: ProspectRepository): ProspectService {
  return {
    async ajouter(saisie) {
      const validation = validerAjout(saisie);
      if (!validation.ok) {
        return { statut: "invalide", erreurs: validation.erreurs };
      }
      const { nom, siren } = validation.valeurs;

      if (siren !== null) {
        const existant = await repo.trouverParSiren(siren);
        if (existant) return { statut: "doublon", existant: versProspect(existant) };
      }

      const fiche = await repo.ajouter({
        nom,
        siren,
        etape: "a_contacter",
        aCompleter: true,
        provenance: PROVENANCE_SAISIE_MANUELLE,
      });
      return { statut: "cree", prospect: versProspect(fiche) };
    },

    async lister() {
      return (await repo.lister()).map(versProspect);
    },
  };
}
