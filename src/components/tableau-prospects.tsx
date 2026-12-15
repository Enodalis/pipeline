"use client";

// Couche présentation : les compteurs et la liste, reliés par le filtre par étape (évolution du lot 2).
// Ce qui se place entre les deux (ajout, réglages) arrive en children.
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { filtrerParGroupe, LIBELLES_GROUPES, type Compteur, type GroupeAffichage } from "@/services/prospect-rules";
import type { Prospect } from "@/services/prospect-service";
import type { ActionEtape, ActionRelance, ActionVerification } from "./prospect-card";
import { ProspectList } from "./prospect-list";
import { StageCounters } from "./stage-counters";

export function TableauProspects({
  compteurs,
  prospects,
  children,
  ...actions
}: {
  compteurs: Compteur[];
  prospects: Prospect[];
  children?: ReactNode;
  changerEtape: ActionEtape;
  verifier?: ActionVerification;
  relancer?: ActionRelance;
}) {
  const [filtre, setFiltre] = useState<GroupeAffichage | null>(null);
  const affiches = filtrerParGroupe(prospects, filtre);

  return (
    <>
      <StageCounters compteurs={compteurs} filtre={filtre} onFiltrer={setFiltre} />
      {children}
      {filtre !== null && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p>
            Filtré sur « {LIBELLES_GROUPES[filtre]} » : {affiches.length}{" "}
            {affiches.length > 1 ? "prospects" : "prospect"}
          </p>
          <Button type="button" variant="ghost" onClick={() => setFiltre(null)}>
            Tout afficher
          </Button>
        </div>
      )}
      {filtre !== null && affiches.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-10 text-center text-muted-foreground">
          Aucun prospect à l&apos;étape « {LIBELLES_GROUPES[filtre]} ».
        </p>
      ) : (
        <ProspectList prospects={affiches} {...actions} />
      )}
    </>
  );
}
