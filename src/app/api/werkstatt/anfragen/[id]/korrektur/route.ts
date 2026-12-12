/**
 * Solarwerkstatt: korrigierte Studie für eine fertige Anfrage (multipart).
 *
 *   STUDIE   (PDF, Pflicht), BERICHT (PDF), DACHBILD (PNG/JPEG)
 *   zahlen   JSON wie beim Abschluss, z. B. {"anlageKwp": 259.9}
 *   text     optional, ersetzt die Rückmeldung an den Scout
 *
 * Nur für Anfragen im Stand FERTIG. Erst wird alles geprüft; ist etwas
 * falsch, bleibt der alte Stand. Dann ersetzen die neuen Dateien die
 * alten, eine fehlende Art (etwa kein neues Dachbild) wird entfernt,
 * damit der Scout keine Datei zum falschen Gebäude behält. Der Scout
 * sieht „Studie korrigiert am …“.
 */

import { NextResponse } from "next/server";

import {
  ERGEBNIS_ARTEN,
  WERKSTATT_ORGANISATION,
  type ErgebnisArt,
} from "@/features/anfragen/constants";
import {
  ergebnisDateiErsetzen,
  ergebnisDateiPruefen,
  ergebnisDateienEntfernen,
  type GepruefteDatei,
} from "@/features/anfragen/services/ergebnis-dateien";
import { korrekturSchema, ohneSchluessel } from "@/features/anfragen/services/werkstatt-api";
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
  const anfrage = await findAnfrageFuerWerkstatt(WERKSTATT_ORGANISATION, id);
  if (!anfrage) return NextResponse.json({ fehler: "Anfrage nicht gefunden." }, { status: 404 });
  if (anfrage.status !== "FERTIG") {
    return NextResponse.json(
      { fehler: "Korrigieren lässt sich nur eine fertige Anfrage.", status: anfrage.status },
      { status: 409 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ fehler: "Erwartet multipart/form-data." }, { status: 400 });
  }

  let zahlenRoh: unknown;
  try {
    zahlenRoh = JSON.parse(String(form.get("zahlen") ?? ""));
  } catch {
    return NextResponse.json({ fehler: "Feld zahlen muss JSON sein." }, { status: 400 });
  }
  const textRoh = form.get("text");
  const parsed = korrekturSchema.safeParse({
    zahlen: zahlenRoh,
    ...(typeof textRoh === "string" && textRoh.trim() ? { text: textRoh } : {}),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { fehler: "Ungültige Angaben.", details: parsed.error.issues },
      { status: 400 },
    );
  }

  // 1. alles prüfen, bevor etwas geändert wird
  if (!form.get("STUDIE")) {
    return NextResponse.json({ fehler: "Die Studie fehlt." }, { status: 400 });
  }
  const neue: GepruefteDatei[] = [];
  for (const art of ERGEBNIS_ARTEN) {
    const datei = form.get(art);
    if (datei === null) continue;
    const pruefung = await ergebnisDateiPruefen(art, datei);
    if (!pruefung.ok) {
      return NextResponse.json(
        { fehler: `${art}: ${pruefung.fehler}` },
        { status: pruefung.status },
      );
    }
    neue.push(pruefung.datei);
  }

  // 2. ersetzen; was nicht neu mitkam, gehört zum alten Stand und geht weg
  for (const datei of neue) await ergebnisDateiErsetzen(id, anfrage.objektName, datei);
  const ohne: ErgebnisArt[] = ERGEBNIS_ARTEN.filter((art) => !neue.some((d) => d.art === art));
  await ergebnisDateienEntfernen(id, ohne);

  const { zahlen, text } = parsed.data;
  const korrigiertAm = new Date().toISOString();
  const ok = await statusWechseln(id, ["FERTIG"], {
    ergebnis: { ...zahlen, korrigiertAm },
    ...(text ? { rueckmeldung: text } : {}),
  });
  if (!ok)
    return NextResponse.json({ fehler: "Anfrage wurde inzwischen geändert." }, { status: 409 });

  await createAuditEntry(WERKSTATT_ORGANISATION, {
    entityType: "Anfrage",
    entityId: id,
    action: "UPDATE",
    changeSet: { korrektur: [null, korrigiertAm], quelle: "solarwerkstatt" },
  });
  return NextResponse.json({ ok: true, korrigiertAm, dateien: neue.map((d) => d.art) });
}
