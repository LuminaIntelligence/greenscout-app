import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AnfrageForm } from "@/features/anfragen/components/anfrage-form";
import { vorbelegungAus } from "@/features/anfragen/utils/anzeige";
import { auth } from "@/lib/auth";
import { findAnfrage } from "@/lib/repositories/anfrage.repository";

export const metadata = { title: "Anfrage ergänzen — GreenScout" };
export const dynamic = "force-dynamic";

export default async function AnfrageErgaenzenPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;
  const a = await findAnfrage(session.user.organizationId, session.user, id);
  if (!a || a.scoutId !== session.user.id) notFound();
  if (a.status !== "RUECKFRAGE") redirect(`/anfragen/${a.id}`);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={`/anfragen/${a.id}`}
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Zurück zur Anfrage
        </Link>
        <h1 className="mt-2 font-heading text-3xl text-forest-green">Angaben ergänzen</h1>
      </div>
      <Alert>
        <AlertTitle>Unsere Rückfrage</AlertTitle>
        <AlertDescription className="whitespace-pre-line">{a.rueckmeldung}</AlertDescription>
      </Alert>
      <div className="rounded-lg border border-border bg-card p-6">
        <AnfrageForm
          vorbelegung={vorbelegungAus(a)}
          anfrageId={a.id}
          vorhandeneFotos={a.dateien.filter((d) => d.art === "FOTO").length}
        />
      </div>
    </div>
  );
}
