import Link from "next/link";
import { redirect } from "next/navigation";

import { AnfrageForm } from "@/features/anfragen/components/anfrage-form";
import { auth } from "@/lib/auth";
import { findUserById } from "@/lib/repositories/user.repository";

export const metadata = { title: "Studie anfordern — GreenScout" };
export const dynamic = "force-dynamic";

export default async function NeueAnfragePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const ich = await findUserById(session.user.organizationId, session.user.id);
  const name = ich ? `${ich.firstName} ${ich.lastName}`.trim() : "";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/anfragen"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Zurück zu meinen Anfragen
        </Link>
        <h1 className="mt-2 font-heading text-3xl text-forest-green">
          Machbarkeitsstudie anfordern
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pflicht sind nur Objekt, Adresse und Art der Fläche. Je mehr du weißt, desto genauer wird
          die Studie.
        </p>
      </div>
      <div className="rounded-lg border border-border bg-card p-6">
        <AnfrageForm vorbelegung={{ ansprechpartner: name }} />
      </div>
    </div>
  );
}
