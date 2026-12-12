/**
 * Solarwerkstatt: eine Ergebnisdatei hochladen (multipart, Felder `art`
 * und `datei`). Je Art gibt es genau eine Datei; eine neue ersetzt die
 * alte. Nur solange die Anfrage IN_BEARBEITUNG ist. Für den Scout
 * sichtbar wird sie erst mit dem Abschluss FERTIG.
 */

import { NextResponse } from "next/server";

import { WERKSTATT_ORGANISATION } from "@/features/anfragen/constants";
import {
  ergebnisDateiErsetzen,
  ergebnisDateiPruefen,
} from "@/features/anfragen/services/ergebnis-dateien";
import { ohneSchluessel } from "@/features/anfragen/services/werkstatt-api";
import { findAnfrageFuerWerkstatt } from "@/lib/repositories/anfrage.repository";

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
  if (anfrage.status !== "IN_BEARBEITUNG") {
    return NextResponse.json(
      { fehler: "Anfrage ist nicht in Bearbeitung.", status: anfrage.status },
      { status: 409 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ fehler: "Erwartet multipart/form-data." }, { status: 400 });
  }
  const pruefung = await ergebnisDateiPruefen(form.get("art"), form.get("datei"));
  if (!pruefung.ok) {
    return NextResponse.json({ fehler: pruefung.fehler }, { status: pruefung.status });
  }
  const neueId = await ergebnisDateiErsetzen(id, anfrage.objektName, pruefung.datei);
  return NextResponse.json({ ok: true, id: neueId });
}
