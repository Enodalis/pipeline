import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { ProspectForm } from "@/components/prospect-form";
import { ReglagesForm } from "@/components/reglages-form";
import { TableauProspects } from "@/components/tableau-prospects";
import { getProspectService } from "@/services/container";
import {
  ajouterProspect,
  changerEtapeProspect,
  modifierReglagesRelance,
  relancerProspect,
  verifierEntrepriseProspect,
} from "./actions";

export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-5xl gap-6 px-6 py-10">
      <h1 className="text-3xl font-semibold">Pipeline</h1>
      <Suspense fallback={<p className="text-muted-foreground">Chargement des prospects…</p>}>
        <Tableau formulaire={<ProspectForm action={ajouterProspect} />} />
      </Suspense>
    </main>
  );
}

/** En haut le total et les compteurs (qui filtrent la liste), puis l'ajout et les réglages, puis la liste. */
async function Tableau({ formulaire }: { formulaire: ReactNode }) {
  // La base est lue de façon synchrone : sans connection(), le tableau serait figé au build.
  await connection();
  const service = getProspectService();
  const { compteurs, prospects } = await service.tableau();
  const reglages = await service.reglages();
  return (
    <TableauProspects
      compteurs={compteurs}
      prospects={prospects}
      changerEtape={changerEtapeProspect}
      verifier={verifierEntrepriseProspect}
      relancer={relancerProspect}
    >
      <div className="flex flex-wrap items-start gap-3">
        {formulaire}
        <ReglagesForm reglages={reglages} action={modifierReglagesRelance} />
      </div>
    </TableauProspects>
  );
}
