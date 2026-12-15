// Couche présentation : les compteurs par étape, en haut de l'écran, précédés du total.
// Un clic sur un compteur filtre la liste sur son étape ; un clic sur le total, ou de nouveau sur le compteur
// actif, retire le filtre.
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { totalProspects, type Compteur, type GroupeAffichage } from "@/services/prospect-rules";
import { PASTILLE } from "./stage-style";

const CASE = "h-auto w-full flex-col items-start gap-0 rounded-md px-3 py-2 text-left font-normal whitespace-normal";
const CASE_ACTIVE = "border-primary bg-card ring-2 ring-primary/30";

export function StageCounters({
  compteurs,
  filtre = null,
  onFiltrer,
}: {
  compteurs: Compteur[];
  filtre?: GroupeAffichage | null;
  onFiltrer?: (groupe: GroupeAffichage | null) => void;
}) {
  const total = totalProspects(compteurs);
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
      <Button
        type="button"
        variant="outline"
        aria-pressed={filtre === null}
        aria-label={`Total : ${total}`}
        onClick={() => onFiltrer?.(null)}
        className={cn(CASE, "bg-secondary", filtre === null && CASE_ACTIVE)}
      >
        <span className="font-heading text-2xl font-semibold tabular-nums">{total}</span>
        <span className="text-xs leading-tight text-muted-foreground">Total</span>
      </Button>
      <ul aria-label="Prospects par étape" className="contents">
        {compteurs.map((compteur) => {
          const actif = filtre === compteur.groupe;
          return (
            <li key={compteur.groupe}>
              <Button
                type="button"
                variant="outline"
                aria-pressed={actif}
                aria-label={`${compteur.libelle} : ${compteur.nombre}`}
                onClick={() => onFiltrer?.(actif ? null : compteur.groupe)}
                className={cn(CASE, "bg-card", actif && CASE_ACTIVE)}
              >
                <span className="flex items-center gap-2">
                  <span aria-hidden className={cn("size-2 shrink-0 rounded-sm", PASTILLE[compteur.groupe])} />
                  <span className="font-heading text-2xl font-semibold tabular-nums">{compteur.nombre}</span>
                </span>
                <span className="text-xs leading-tight text-muted-foreground">{compteur.libelle}</span>
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
