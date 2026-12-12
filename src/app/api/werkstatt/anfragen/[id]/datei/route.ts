/**
 * Solarwerkstatt: eine Ergebnisdatei hochladen (multipart, Felder `art`
 * und `datei`). Je Art gibt es genau eine Datei; eine neue ersetzt die
 * alte. Nur solange die Anfrage IN_BEARBEITUNG ist. Für den Scout
 * sichtbar wird sie erst mit dem Abschluss FERTIG.
 */

import { NextResponse } from "next/server";

import {
  ERGEBNIS_ARTEN,
  MAX_DATEI_BYTES,
  WERKSTATT_ORGANISATION,
  type ErgebnisArt,
} from "@/features/anfragen/constants";
import {
  anzeigename,
  dateiLoeschen,
  dateiSpeichern,
  dateityp,
} from "@/features/anfragen/services/dateien";
import { ohneSchluessel } from "@/features/anfragen/services/werkstatt-api";
import {
  addAnfrageDatei,
  deleteAnfrageDateien,
  findAnfrageFuerWerkstatt,
  listAnfrageDateien,
} from "@/lib/repositories/anfrage.repository";

export const dynamic = "force-dynamic";

const ERLAUBT: Record<ErgebnisArt, string[]> = {
  STUDIE: ["application/pdf"],
  BERICHT: ["application/pdf"],
  DACHBILD: ["image/png", "image/jpeg"],
};

const NAME: Record<ErgebnisArt, string> = {
  STUDIE: "Machbarkeitsstudie",
  BERICHT: "Simulationsbericht",
  DACHBILD: "Dachbild",
};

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
  const art = form.get("art");
  const datei = form.get("datei");
  if (typeof art !== "string" || !(ERGEBNIS_ARTEN as readonly string[]).includes(art)) {
    return NextResponse.json(
      { fehler: `art muss ${ERGEBNIS_ARTEN.join(", ")} sein.` },
      { status: 400 },
    );
  }
  if (!(datei instanceof File) || datei.size === 0) {
    return NextResponse.json({ fehler: "Feld datei fehlt." }, { status: 400 });
  }
  if (datei.size > MAX_DATEI_BYTES) {
    return NextResponse.json({ fehler: "Datei größer als 10 MB." }, { status: 413 });
  }
  const bytes = new Uint8Array(await datei.arrayBuffer());
  const typ = dateityp(bytes);
  const ergebnisArt = art as ErgebnisArt;
  if (!typ || !ERLAUBT[ergebnisArt].includes(typ.mime)) {
    return NextResponse.json({ fehler: "Dateityp passt nicht zur Art." }, { status: 415 });
  }

  const alte = await listAnfrageDateien(id, [ergebnisArt]);
  const pfad = await dateiSpeichern(id, bytes, typ);
  const neu = await addAnfrageDatei(id, {
    art: ergebnisArt,
    name: anzeigename(
      `${NAME[ergebnisArt]} ${anfrage.objektName}.${typ.endung}`,
      `${NAME[ergebnisArt]}.${typ.endung}`,
    ),
    pfad,
    mimeType: typ.mime,
    groesseBytes: bytes.length,
  });
  await deleteAnfrageDateien(alte.map((d) => d.id));
  await Promise.all(alte.map((d) => dateiLoeschen(d.pfad)));
  return NextResponse.json({ ok: true, id: neu.id });
}
