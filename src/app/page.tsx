import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { ProspectForm } from "@/components/prospect-form";
import { ProspectList } from "@/components/prospect-list";
import { StageCounters } from "@/components/stage-counters";
import { getProspectService } from "@/services/container";
import { ajouterProspect, changerEtapeProspect, relancerProspect, verifierEntrepriseProspect } from "./actions";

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

/** En haut les compteurs, puis l'ajout, puis la liste triée de Gagné à À contacter. */
async function Tableau({ formulaire }: { formulaire: ReactNode }) {
  // La base est lue de façon synchrone : sans connection(), le tableau serait figé au build.
  await connection();
  const { compteurs, prospects } = await getProspectService().tableau();
  return (
    <>
      <StageCounters compteurs={compteurs} />
      {formulaire}
      <ProspectList
        prospects={prospects}
        changerEtape={changerEtapeProspect}
        verifier={verifierEntrepriseProspect}
        relancer={relancerProspect}
      />
    </>
  );
}
