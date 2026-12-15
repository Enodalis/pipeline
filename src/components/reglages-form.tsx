"use client";

// Couche présentation : le panneau des réglages des relances, ouvert sur le même écran (lot 6).
// L'action est reçue en prop (la Server Action en production, une action factice en test).
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { ResultatReglages } from "@/services/prospect-service";
import type { ReglagesRelance } from "@/services/relances";

export type EtatReglages = { statut: "initial" } | ResultatReglages;
export type ActionReglages = (etat: EtatReglages, donnees: FormData) => Promise<EtatReglages>;

const ETAT_INITIAL: EtatReglages = { statut: "initial" };

const CHAMPS: { nom: keyof ReglagesRelance; libelle: string; aide?: string }[] = [
  { nom: "delaisProposition", libelle: "Délais après une proposition (jours)", aide: "Par exemple : 3, 7, 14, 21" },
  { nom: "delaiHebdo", libelle: "Délai entre deux relances (jours)", aide: "Aux autres étapes" },
  { nom: "maxRelances", libelle: "Relances avant la mise en sommeil" },
  { nom: "rappelSommeilMois", libelle: "Rappel d'un prospect en sommeil (mois)" },
];

function enTexte(reglages: ReglagesRelance, nom: keyof ReglagesRelance): string {
  const valeur = reglages[nom];
  return Array.isArray(valeur) ? valeur.join(", ") : String(valeur);
}

export function ReglagesForm({ reglages, action }: { reglages: ReglagesRelance; action: ActionReglages }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, envoyer, enCours] = useActionState(action, ETAT_INITIAL);
  const id = useId();

  if (!ouvert) {
    return (
      <div>
        <Button type="button" variant="outline" onClick={() => setOuvert(true)}>
          Réglages des relances
        </Button>
      </div>
    );
  }

  const valeurs = etat.statut === "enregistre" ? etat.reglages : reglages;
  const erreurs = etat.statut === "invalide" ? etat.erreurs : {};

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg font-semibold">Réglages des relances</CardTitle>
        <CardDescription>Les prochaines dates de relance de tous les prospects suivent ces réglages.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={envoyer} className="grid gap-4 sm:grid-cols-2" noValidate>
          {CHAMPS.map((champ) => (
            <div key={champ.nom} className="grid content-start gap-1.5">
              <Label htmlFor={`${id}-${champ.nom}`}>{champ.libelle}</Label>
              <Input
                id={`${id}-${champ.nom}`}
                name={champ.nom}
                defaultValue={enTexte(valeurs, champ.nom)}
                inputMode="numeric"
                className="font-mono"
                aria-invalid={erreurs[champ.nom] ? true : undefined}
                aria-describedby={`${id}-${champ.nom}-aide`}
              />
              <p id={`${id}-${champ.nom}-aide`} className={cn("text-xs", erreurs[champ.nom] ? "text-destructive" : "text-muted-foreground")}>
                {erreurs[champ.nom] ?? champ.aide}
              </p>
            </div>
          ))}

          {etat.statut === "enregistre" && (
            <p role="status" className="text-sm sm:col-span-2">
              Réglages enregistrés : les prochaines dates de relance sont recalculées.
            </p>
          )}

          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={enCours}>
              Enregistrer les réglages
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOuvert(false)}>
              Fermer
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
