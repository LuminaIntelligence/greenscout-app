import { redirect } from "next/navigation";

import { AnfragenListe } from "@/features/anfragen/components/anfragen-liste";
import { WerkstattSchluesselKarte } from "@/features/anfragen/components/werkstatt-schluessel-karte";
import { WERKSTATT_SCHLUESSEL_SETTING } from "@/features/anfragen/constants";
import { auth } from "@/lib/auth";
import { listAnfragen } from "@/lib/repositories/anfrage.repository";
import { getSetting } from "@/lib/repositories/setting.repository";

export const metadata = { title: "Anfragen — GreenScout" };
export const dynamic = "force-dynamic";

export default async function AnfragenPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const admin = session.user.role === "ADMIN";

  const anfragen = await listAnfragen(session.user.organizationId, session.user);
  const schluessel = admin ? await getSetting(WERKSTATT_SCHLUESSEL_SETTING) : null;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <AnfragenListe anfragen={anfragen} admin={admin} />
      {admin && <WerkstattSchluesselKarte vorhanden={schluessel !== null} />}
    </div>
  );
}
