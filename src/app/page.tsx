import { Suspense } from "react";
import { connection } from "next/server";
import { ProspectForm } from "@/components/prospect-form";
import { ProspectList } from "@/components/prospect-list";
import { getProspectService } from "@/services/container";
import { ajouterProspect } from "./actions";

export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-4xl gap-6 px-6 py-10">
      <h1 className="text-3xl font-semibold">Pipeline</h1>
      <ProspectForm action={ajouterProspect} />
      <Suspense fallback={<p className="text-muted-foreground">Chargement des prospects…</p>}>
        <Prospects />
      </Suspense>
    </main>
  );
}

async function Prospects() {
  // La base est lue de façon synchrone : sans connection(), la liste serait figée au build.
  await connection();
  const prospects = await getProspectService().lister();
  return <ProspectList prospects={prospects} />;
}
