"use server";

import { auth } from "@/lib/auth";
import { createAuditEntry } from "@/lib/repositories/audit-log.repository";

import { neuenSchluesselSpeichern } from "@/features/anfragen/services/werkstatt-schluessel";

export type SchluesselErgebnis = { ok: true; schluessel: string } | { ok: false; meldung: string };

/**
 * Nur für Admins: neuen Schlüssel für die Solarwerkstatt erzeugen. Der
 * alte gilt danach nicht mehr. Der neue wird genau einmal zurückgegeben.
 */
export async function werkstattSchluesselErzeugenAction(): Promise<SchluesselErgebnis> {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return { ok: false, meldung: "Nur für Admins." };
  }
  const schluessel = await neuenSchluesselSpeichern();
  await createAuditEntry(session.user.organizationId, {
    user: { connect: { id: session.user.id } },
    entityType: "Setting",
    entityId: "werkstatt.schluessel_sha256",
    action: "UPDATE",
    changeSet: { schluessel: "neu erzeugt" },
  });
  return { ok: true, schluessel };
}
