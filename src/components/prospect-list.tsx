"use client";

// Couche présentation : la liste des prospects, dans l'ordre reçu du service. Chaque ligne déplie sa fiche
// sur place. Elle ne connaît ni la base ni les règles.
import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ETAPES, groupeAffichage } from "@/services/prospect-rules";
import type { Prospect } from "@/services/prospect-service";
import { trierRelancesDabord } from "@/services/relances";
import { ProspectCard, type ActionEtape, type ActionRelance, type ActionVerification } from "./prospect-card";
import { formaterSiren } from "./format";
import { PASTILLE } from "./stage-style";

type Actions = { changerEtape: ActionEtape; verifier?: ActionVerification; relancer?: ActionRelance };

export function ProspectList({ prospects, ...actions }: { prospects: Prospect[] } & Actions) {
  const [relancesDabord, setRelancesDabord] = useState(false);
  if (prospects.length === 0) {
    return (
      <p className="rounded-lg border border-dashed px-4 py-10 text-center text-muted-foreground">
        Aucun prospect pour l&apos;instant. Ajoute une entreprise par son nom ou son SIREN.
      </p>
    );
  }

  const affiches = relancesDabord ? trierRelancesDabord(prospects) : prospects;
  return (
    <div className="grid gap-3">
      <div>
        <Button
          type="button"
          variant="outline"
          aria-pressed={relancesDabord}
          onClick={() => setRelancesDabord((actif) => !actif)}
          className="aria-pressed:border-relance aria-pressed:text-relance"
        >
          À relancer d&apos;abord
        </Button>
      </div>
      <ul className="divide-y overflow-hidden rounded-lg border bg-card">
        {affiches.map((prospect) => (
          <LigneProspect key={prospect.id} prospect={prospect} {...actions} />
        ))}
      </ul>
    </div>
  );
}

function LigneProspect({ prospect, changerEtape, verifier, relancer }: { prospect: Prospect } & Actions) {
  const [ouverte, setOuverte] = useState(false);
  const idFiche = useId();

  return (
    <li>
      <Button
        type="button"
        variant="ghost"
        aria-expanded={ouverte}
        aria-controls={idFiche}
        onClick={() => setOuverte((o) => !o)}
        className="h-auto w-full flex-wrap justify-start gap-x-4 gap-y-2 rounded-none px-4 py-3 text-left font-normal whitespace-normal"
      >
        <span className="min-w-48 flex-1 font-medium">
          {prospect.nom ?? <span className="text-muted-foreground">Sans nom</span>}
        </span>
        {prospect.siren && (
          <span className="font-mono text-sm text-muted-foreground">{formaterSiren(prospect.siren)}</span>
        )}
        <span className="flex flex-wrap items-center gap-2">
          {prospect.oppose ? (
            <Badge variant="outline" className="border-destructive bg-card text-destructive">
              <span aria-hidden className={cn("size-2 rounded-sm", PASTILLE.oppose)} />
              Opposé
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-card">
              <span aria-hidden className={cn("size-2 rounded-sm", PASTILLE[prospect.etape])} />
              {ETAPES[prospect.etape]}
            </Badge>
          )}
          {groupeAffichage(prospect) === "en_sommeil" && (
            <Badge variant="outline" className="bg-card text-muted-foreground">
              <span aria-hidden className={cn("size-2 rounded-sm", PASTILLE.en_sommeil)} />
              En sommeil
            </Badge>
          )}
          {prospect.aRelancer && <Badge variant="relance">À relancer</Badge>}
          {prospect.aCompleter && <Badge variant="secondary">À compléter</Badge>}
          <span className="text-xs text-muted-foreground">{prospect.provenance}</span>
        </span>
      </Button>
      {ouverte && (
        <div id={idFiche}>
          <ProspectCard prospect={prospect} action={changerEtape} verifier={verifier} relancer={relancer} />
        </div>
      )}
    </li>
  );
}
