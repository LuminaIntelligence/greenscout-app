"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/lib/auth";
import { findAnfrage, statusWechseln } from "@/lib/repositories/anfrage.repository";
import { createAuditEntry } from "@/lib/repositories/audit-log.repository";

export type ZurueckziehenErgebnis = { ok: true } | { ok: false; meldung: string };

/** Zurückziehen geht, solange noch niemand daran arbeitet (oder bei einer Rückfrage). */
export async function anfrageZurueckziehenAction(
  anfrageId: string,
): Promise<ZurueckziehenErgebnis> {
  const session = await auth();
  if (!session?.user) return { ok: false, meldung: "Bitte melde dich erneut an." };

  const anfrage = await findAnfrage(session.user.organizationId, session.user, anfrageId);
  if (!anfrage || anfrage.scoutId !== session.user.id) {
    return { ok: false, meldung: "Anfrage nicht gefunden." };
  }
  const ok = await statusWechseln(anfrageId, ["NEU", "RUECKFRAGE"], { status: "ZURUECKGEZOGEN" });
  if (!ok)
    return {
      ok: false,
      meldung: "Die Anfrage wird schon bearbeitet und lässt sich nicht mehr zurückziehen.",
    };

  await createAuditEntry(session.user.organizationId, {
    user: { connect: { id: session.user.id } },
    entityType: "Anfrage",
    entityId: anfrageId,
    action: "UPDATE",
    changeSet: { status: [anfrage.status, "ZURUECKGEZOGEN"] },
  });
  revalidatePath("/anfragen");
  revalidatePath(`/anfragen/${anfrageId}`);
  return { ok: true };
}
