"use client";

// Couche présentation : la fiche complète d'un prospect, dépliée dans la liste, et le changement d'étape.
// L'action est reçue en prop (la Server Action en production, une action factice en test).
import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ETAPES, type EtapeCode } from "@/services/prospect-rules";
import type {
  Prospect,
  ResultatChangementEtape,
  ResultatRelance,
  ResultatVerification,
} from "@/services/prospect-service";
import { formaterDate, formaterEuros, formaterSiren } from "./format";

export type EtatEtape = { statut: "initial" } | ResultatChangementEtape;
export type ActionEtape = (etat: EtatEtape, donnees: FormData) => Promise<EtatEtape>;
export type ActionVerification = (id: number) => Promise<ResultatVerification>;
export type ActionRelance = (id: number) => Promise<ResultatRelance>;

const ETAT_INITIAL: EtatEtape = { statut: "initial" };

const ETATS_ENTREPRISE = { active: "Active", fermee: "Fermée" } as const;

const MESSAGES_VERIFICATION: Partial<Record<ResultatVerification["statut"], string>> = {
  indisponible: "État non vérifié : la source publique ne répond pas. Nouvel essai à la prochaine ouverture.",
  inconnu: "Ce SIREN est introuvable au registre des entreprises.",
};

function champs(prospect: Prospect): [terme: string, valeur: string | null, chiffre: boolean][] {
  return [
    ["Dirigeant", prospect.dirigeant, false],
    ["Téléphone", prospect.telephone, true],
    ["E-mail", prospect.email, false],
    ["Site", prospect.site, false],
    ["SIREN", prospect.siren && formaterSiren(prospect.siren), true],
    ["État", prospect.etatEntreprise && ETATS_ENTREPRISE[prospect.etatEntreprise], false],
    ["Ville", prospect.ville, false],
    ["Taille", prospect.taille, false],
    [
      "Chiffre d'affaires",
      prospect.ca === null
        ? null
        : `${formaterEuros(prospect.ca)}${prospect.caAnnee === null ? "" : ` (${prospect.caAnnee})`}`,
      true,
    ],
    ["Segment", prospect.segment, false],
    ["Trouvé dans", prospect.provenance, false],
  ];
}

export function ProspectCard({
  prospect: prospectRecu,
  action,
  verifier,
  relancer,
}: {
  prospect: Prospect;
  action: ActionEtape;
  verifier?: ActionVerification;
  relancer?: ActionRelance;
}) {
  // À l'ouverture, une fiche avec SIREN jamais vérifiée est vérifiée auprès de la source publique.
  const [verification, setVerification] = useState<ResultatVerification | null>(null);
  const [verificationEnCours, demarrerVerification] = useTransition();
  const lancee = useRef(false);
  useEffect(() => {
    if (!verifier || !prospectRecu.siren || prospectRecu.verifieLe || prospectRecu.oppose || lancee.current) return;
    lancee.current = true;
    demarrerVerification(async () => {
      const resultat = await verifier(prospectRecu.id);
      setVerification(resultat);
    });
  }, [verifier, prospectRecu.id, prospectRecu.siren, prospectRecu.verifieLe, prospectRecu.oppose]);

  const prospect: Prospect =
    verification?.statut === "verifie" && !prospectRecu.verifieLe
      ? {
          ...prospectRecu,
          etatEntreprise: verification.prospect.etatEntreprise,
          ca: verification.prospect.ca,
          caAnnee: verification.prospect.caAnnee,
          verifieLe: verification.prospect.verifieLe,
        }
      : prospectRecu;
  const messageVerification = verification && MESSAGES_VERIFICATION[verification.statut];

  // L'identifiant voyage avec le formulaire sans champ caché : on l'ajoute aux données envoyées.
  const [etat, envoyer, enCours] = useActionState<EtatEtape, FormData>((precedent, donnees) => {
    donnees.set("id", String(prospect.id));
    return action(precedent, donnees);
  }, ETAT_INITIAL);
  const [etape, setEtape] = useState<EtapeCode>(prospect.etape);
  const id = useId();
  const erreurs = etat.statut === "invalide" ? etat.erreurs : {};
  const [relance, setRelance] = useState<ResultatRelance | null>(null);
  const [relanceEnCours, demarrerRelance] = useTransition();

  // Un opposé n'a que son nom et son SIREN : rien à contacter, rien à faire avancer (lot 4).
  if (prospect.oppose) {
    return (
      <div className="grid gap-3 border-t bg-background px-4 py-4">
        <p className="text-sm font-medium text-destructive">
          Opposé à la prospection commerciale : ne jamais le contacter ni le relancer.
        </p>
        <dl>
          <dt className="text-xs text-muted-foreground">SIREN</dt>
          <dd className="font-mono text-sm">{prospect.siren ? formaterSiren(prospect.siren) : "—"}</dd>
        </dl>
      </div>
    );
  }

  return (
    <div className="grid gap-5 border-t bg-background px-4 py-4">
      {prospect.etape === "gagne" && prospect.dateDemarrage && (
        <p className="font-medium text-won">Démarrage le {formaterDate(prospect.dateDemarrage)}</p>
      )}

      {prospect.prochaineRelance && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">
            {prospect.enSommeil
              ? `En sommeil après ${prospect.relancesFaites} relances sans réponse : rappel prévu le ${formaterDate(prospect.prochaineRelance)}`
              : `Relance ${prospect.relancesFaites + 1} sur ${prospect.relancesMax}, prévue le ${formaterDate(prospect.prochaineRelance)}`}
          </p>
          {relancer && (
            <Button
              type="button"
              disabled={relanceEnCours}
              onClick={() =>
                demarrerRelance(async () => {
                  setRelance(await relancer(prospect.id));
                })
              }
            >
              Relancé
            </Button>
          )}
          {relance?.statut === "impossible" && (
            <p role="alert" className="text-sm text-destructive">
              {relance.raison}
            </p>
          )}
        </div>
      )}

      {verificationEnCours && (
        <p role="status" className="text-sm text-muted-foreground">
          Vérification auprès du registre des entreprises…
        </p>
      )}
      {messageVerification && (
        <p role="status" className="text-sm text-muted-foreground">
          {messageVerification}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
        {champs(prospect).map(([terme, valeur, chiffre]) => (
          <div key={terme} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{terme}</dt>
            <dd className={cn("wrap-anywhere", chiffre && valeur && "font-mono text-sm")}>{valeur ?? "—"}</dd>
          </div>
        ))}
        <div className="col-span-full">
          <dt className="text-xs text-muted-foreground">Raison de le contacter</dt>
          <dd>{prospect.raison ?? "—"}</dd>
        </div>
      </dl>

      <form action={envoyer} className="flex flex-wrap items-start gap-3" noValidate>
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-etape`}>Étape</Label>
          <Select
            name="etape"
            items={ETAPES}
            value={etape}
            onValueChange={(valeur) => valeur && setEtape(valeur as EtapeCode)}
          >
            <SelectTrigger id={`${id}-etape`} className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ETAPES).map(([valeur, libelle]) => (
                <SelectItem key={valeur} value={valeur}>
                  {libelle}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {erreurs.etape && <p className="text-xs text-destructive">{erreurs.etape}</p>}
        </div>

        {etape === "gagne" && (
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-date`}>Date de démarrage</Label>
            <Input
              id={`${id}-date`}
              type="date"
              name="dateDemarrage"
              defaultValue={prospect.dateDemarrage ?? ""}
              className="w-44 font-mono"
              aria-invalid={erreurs.dateDemarrage ? true : undefined}
              aria-describedby={erreurs.dateDemarrage ? `${id}-date-erreur` : undefined}
            />
            {erreurs.dateDemarrage && (
              <p id={`${id}-date-erreur`} className="text-xs text-destructive">
                {erreurs.dateDemarrage}
              </p>
            )}
          </div>
        )}

        <Button type="submit" variant="outline" disabled={enCours} className="mt-6">
          Changer d&apos;étape
        </Button>
      </form>

      {etat.statut === "introuvable" && (
        <p role="alert" className="text-sm text-destructive">
          Ce prospect n&apos;existe plus. Recharge la page.
        </p>
      )}
    </div>
  );
}
