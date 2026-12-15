"use client";

// Couche présentation : formulaire d'ajout manuel, ouvert sur le même écran.
// L'action est reçue en prop (la Server Action en production, une action factice en test).
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ResultatAjout } from "@/services/prospect-service";
import { formaterSiren } from "./format";

export type SaisieFormulaire = { nom: string; siren: string };
export type EtatFormulaire = { statut: "initial" } | (ResultatAjout & { saisie: SaisieFormulaire });
export type ActionAjout = (etat: EtatFormulaire, donnees: FormData) => Promise<EtatFormulaire>;

const ETAT_INITIAL: EtatFormulaire = { statut: "initial" };

function message(etat: EtatFormulaire): string | null {
  switch (etat.statut) {
    case "cree":
      return etat.prospect.nom
        ? `${etat.prospect.nom} ajoutée.`
        : `SIREN ${formaterSiren(etat.prospect.siren ?? "")} ajouté.`;
    case "doublon":
      return `Ce SIREN est déjà enregistré : ${etat.existant.nom ?? formaterSiren(etat.existant.siren ?? "")}.`;
    case "oppose":
      return `${etat.existant.nom ?? `Le SIREN ${formaterSiren(etat.existant.siren ?? "")}`} s'est opposé à la prospection commerciale : il ne peut pas être ajouté.`;
    default:
      return null;
  }
}

export function ProspectForm({ action }: { action: ActionAjout }) {
  const [ouvert, setOuvert] = useState(false);

  if (!ouvert) {
    return (
      <div>
        <Button type="button" onClick={() => setOuvert(true)}>
          Ajouter une entreprise
        </Button>
      </div>
    );
  }
  return <FormulaireAjout action={action} fermer={() => setOuvert(false)} />;
}

/** Le formulaire ouvert. Démonté à la fermeture : rouvert, il repart vide, sans l'ancien message. */
function FormulaireAjout({ action, fermer }: { action: ActionAjout; fermer: () => void }) {
  const [etat, envoyer, enCours] = useActionState(action, ETAT_INITIAL);
  const id = useId();

  // Après un refus, la saisie est conservée ; après un ajout, le formulaire repart vide.
  const valeurs = etat.statut === "invalide" || etat.statut === "doublon" ? etat.saisie : { nom: "", siren: "" };
  const erreurs = etat.statut === "invalide" ? etat.erreurs : {};
  const info = message(etat);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg font-semibold">Ajouter une entreprise</CardTitle>
        <CardDescription>
          Un nom ou un SIREN suffit : l&apos;agent complétera la fiche à sa prochaine session.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={envoyer} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="grid content-start gap-1.5">
            <Label htmlFor={`${id}-nom`}>Nom de l&apos;entreprise</Label>
            <Input
              id={`${id}-nom`}
              name="nom"
              defaultValue={valeurs.nom}
              autoComplete="off"
              aria-invalid={erreurs.nom ? true : undefined}
              aria-describedby={erreurs.nom ? `${id}-nom-erreur` : undefined}
            />
            {erreurs.nom && (
              <p id={`${id}-nom-erreur`} className="text-xs text-destructive">
                {erreurs.nom}
              </p>
            )}
          </div>
          <div className="grid content-start gap-1.5">
            <Label htmlFor={`${id}-siren`}>SIREN</Label>
            <Input
              id={`${id}-siren`}
              name="siren"
              defaultValue={valeurs.siren}
              inputMode="numeric"
              autoComplete="off"
              className="font-mono"
              aria-invalid={erreurs.siren ? true : undefined}
              aria-describedby={erreurs.siren ? `${id}-siren-erreur` : undefined}
            />
            {erreurs.siren && (
              <p id={`${id}-siren-erreur`} className="text-xs text-destructive">
                {erreurs.siren}
              </p>
            )}
          </div>

          {erreurs.general && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {erreurs.general}
            </p>
          )}
          {info && (
            <p role="status" className="text-sm sm:col-span-2">
              {info}
            </p>
          )}

          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={enCours}>
              Ajouter
            </Button>
            <Button type="button" variant="ghost" onClick={fermer}>
              Fermer
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
