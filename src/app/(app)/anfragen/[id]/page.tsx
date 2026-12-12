import { notFound, redirect } from "next/navigation";

import { AnfrageDetail } from "@/features/anfragen/components/anfrage-detail";
import { auth } from "@/lib/auth";
import { findAnfrage } from "@/lib/repositories/anfrage.repository";

export const metadata = { title: "Anfrage — GreenScout" };
export const dynamic = "force-dynamic";

export default async function AnfragePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;
  const a = await findAnfrage(session.user.organizationId, session.user, id);
  if (!a) notFound();

  return (
    <AnfrageDetail
      a={a}
      eigene={a.scoutId === session.user.id}
      admin={session.user.role === "ADMIN"}
    />
  );
}
