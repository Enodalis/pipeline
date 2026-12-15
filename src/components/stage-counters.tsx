// Couche présentation : les compteurs par étape, en haut de l'écran.
import { cn } from "@/lib/utils";
import type { Compteur } from "@/services/prospect-rules";
import { PASTILLE } from "./stage-style";

export function StageCounters({ compteurs }: { compteurs: Compteur[] }) {
  return (
    <ul aria-label="Prospects par étape" className="grid grid-cols-4 gap-2 lg:grid-cols-8">
      {compteurs.map((compteur) => (
        <li key={compteur.groupe} className="rounded-md border bg-card px-3 py-2">
          <span className="flex items-center gap-2">
            <span aria-hidden className={cn("size-2 shrink-0 rounded-xs", PASTILLE[compteur.groupe])} />
            <span className="font-heading text-2xl font-semibold tabular-nums">{compteur.nombre}</span>
          </span>
          <span className="block text-xs leading-tight text-muted-foreground">{compteur.libelle}</span>
        </li>
      ))}
    </ul>
  );
}
