// Couche présentation : liste des prospects, pilotée par ses props. Elle ne connaît ni la base ni les règles.
import { Badge } from "@/components/ui/badge";
import { ETAPES } from "@/services/prospect-rules";
import type { Prospect } from "@/services/prospect-service";

/** « 123456789 » s'affiche « 123 456 789 ». */
export function formaterSiren(siren: string) {
  return siren.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
}

export function ProspectList({ prospects }: { prospects: Prospect[] }) {
  if (prospects.length === 0) {
    return (
      <p className="rounded-lg border border-dashed px-4 py-10 text-center text-muted-foreground">
        Aucun prospect pour l&apos;instant. Ajoute une entreprise par son nom ou son SIREN.
      </p>
    );
  }

  return (
    <ul className="divide-y overflow-hidden rounded-lg border bg-card">
      {prospects.map((prospect) => (
        <li key={prospect.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <span className="min-w-48 flex-1 font-medium">
            {prospect.nom ?? <span className="text-muted-foreground">Sans nom</span>}
          </span>
          {prospect.siren && (
            <span className="font-mono text-sm text-muted-foreground">{formaterSiren(prospect.siren)}</span>
          )}
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="bg-card">
              <span aria-hidden className="size-2 rounded-xs bg-stage-1" />
              {ETAPES[prospect.etape]}
            </Badge>
            {prospect.aCompleter && <Badge variant="secondary">À compléter</Badge>}
            <span className="text-xs text-muted-foreground">{prospect.provenance}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
