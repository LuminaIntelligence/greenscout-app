/**
 * Solarwerkstatt: Anfrage abschließen (JSON).
 *
 *   { "status": "FERTIG", "text": "…", "zahlen": { "anlageKwp": 312, … } }
 *   { "status": "NICHT_UMSETZBAR", "text": "Begründung" }
 *   { "status": "RUECKFRAGE", "text": "Frage an den Scout" }
 *
 * FERTIG braucht eine hochgeladene Studie. NICHT_UMSETZBAR und
 * RUECKFRAGE brauchen einen Text, den der Scout sieht.
 */

import { NextResponse } from "next/server";

import { WERKSTATT_ORGANISATION } from "@/features/anfragen/constants";
import { abschlussSchema, ohneSchluessel } from "@/features/anfragen/services/werkstatt-api";
import { createAuditEntry } from "@/lib/repositories/audit-log.repository";
import { findAnfrageFuerWerkstatt, statusWechseln } from "@/lib/repositories/anfrage.repository";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const nein = await ohneSchluessel(request);
  if (nein) return nein;
  const { id } = await context.params;

  let roh: unknown;
  try {
    roh = await request.json();
  } catch {
    return NextResponse.json({ fehler: "Erwartet JSON." }, { status: 400 });
  }
  const parsed = abschlussSchema.safeParse(roh);
  if (!parsed.success) {
    return NextResponse.json(
      { fehler: "Ungültige Angaben.", details: parsed.error.issues },
      { status: 400 },
    );
  }
  const { status, text, zahlen } = parsed.data;

  const anfrage = await findAnfrageFuerWerkstatt(WERKSTATT_ORGANISATION, id);
  if (!anfrage) return NextResponse.json({ fehler: "Anfrage nicht gefunden." }, { status: 404 });
  if (anfrage.status !== "IN_BEARBEITUNG") {
    return NextResponse.json(
      { fehler: "Anfrage ist nicht in Bearbeitung.", status: anfrage.status },
      { status: 409 },
    );
  }
  if (status === "FERTIG" && !anfrage.dateien.some((d) => d.art === "STUDIE")) {
    return NextResponse.json(
      { fehler: "Für FERTIG zuerst die Studie hochladen." },
      { status: 409 },
    );
  }
  if (status !== "FERTIG" && !text) {
    return NextResponse.json(
      { fehler: "Bitte einen Text für den Scout mitschicken." },
      { status: 400 },
    );
  }

  const ok = await statusWechseln(id, ["IN_BEARBEITUNG"], {
    status,
    rueckmeldung: text ?? null,
    ...(status === "FERTIG" ? { ergebnis: zahlen ?? {}, fertigAm: new Date() } : {}),
  });
  if (!ok)
    return NextResponse.json({ fehler: "Anfrage wurde inzwischen geändert." }, { status: 409 });

  await createAuditEntry(WERKSTATT_ORGANISATION, {
    entityType: "Anfrage",
    entityId: id,
    action: "UPDATE",
    changeSet: { status: ["IN_BEARBEITUNG", status], quelle: "solarwerkstatt" },
  });
  return NextResponse.json({ ok: true, status });
}
