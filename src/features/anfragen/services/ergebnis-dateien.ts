/**
 * Ergebnisdateien der Solarwerkstatt (Studie, Bericht, Dachbild).
 *
 * Gemeinsam für das Hochladen während der Bearbeitung und für die
 * Korrektur einer fertigen Anfrage: erst wird jede Datei geprüft, dann
 * ersetzt eine neue Datei die alte derselben Art.
 */

import { ERGEBNIS_ARTEN, MAX_DATEI_BYTES, type ErgebnisArt } from "@/features/anfragen/constants";
import {
  anzeigename,
  dateiLoeschen,
  dateiSpeichern,
  dateityp,
  type DateiTyp,
} from "@/features/anfragen/services/dateien";
import {
  addAnfrageDatei,
  deleteAnfrageDateien,
  listAnfrageDateien,
} from "@/lib/repositories/anfrage.repository";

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

export type GepruefteDatei = { art: ErgebnisArt; bytes: Uint8Array; typ: DateiTyp };
export type Pruefung =
  | { ok: true; datei: GepruefteDatei }
  | { ok: false; fehler: string; status: number };

export function istErgebnisArt(art: unknown): art is ErgebnisArt {
  return typeof art === "string" && (ERGEBNIS_ARTEN as readonly string[]).includes(art);
}

/** Prüft Art, Größe und Dateityp (an den ersten Bytes). Schreibt nichts. */
export async function ergebnisDateiPruefen(art: unknown, datei: unknown): Promise<Pruefung> {
  if (!istErgebnisArt(art)) {
    return { ok: false, fehler: `art muss ${ERGEBNIS_ARTEN.join(", ")} sein.`, status: 400 };
  }
  if (!(datei instanceof File) || datei.size === 0) {
    return { ok: false, fehler: "Feld datei fehlt.", status: 400 };
  }
  if (datei.size > MAX_DATEI_BYTES) {
    return { ok: false, fehler: "Datei größer als 10 MB.", status: 413 };
  }
  const bytes = new Uint8Array(await datei.arrayBuffer());
  const typ = dateityp(bytes);
  if (!typ || !ERLAUBT[art].includes(typ.mime)) {
    return { ok: false, fehler: "Dateityp passt nicht zur Art.", status: 415 };
  }
  return { ok: true, datei: { art, bytes, typ } };
}

/** Speichert die Datei und entfernt die alte derselben Art. Gibt die id der neuen Datei. */
export async function ergebnisDateiErsetzen(
  anfrageId: string,
  objektName: string,
  { art, bytes, typ }: GepruefteDatei,
): Promise<string> {
  const alte = await listAnfrageDateien(anfrageId, [art]);
  const pfad = await dateiSpeichern(anfrageId, bytes, typ);
  const neu = await addAnfrageDatei(anfrageId, {
    art,
    name: anzeigename(`${NAME[art]} ${objektName}.${typ.endung}`, `${NAME[art]}.${typ.endung}`),
    pfad,
    mimeType: typ.mime,
    groesseBytes: bytes.length,
  });
  await deleteAnfrageDateien(alte.map((d) => d.id));
  await Promise.all(alte.map((d) => dateiLoeschen(d.pfad)));
  return neu.id;
}

/** Entfernt die Ergebnisdateien der genannten Arten (Korrektur ohne neuen Bericht oder ohne Dachbild). */
export async function ergebnisDateienEntfernen(
  anfrageId: string,
  arten: ErgebnisArt[],
): Promise<void> {
  if (arten.length === 0) return;
  const alte = await listAnfrageDateien(anfrageId, arten);
  await deleteAnfrageDateien(alte.map((d) => d.id));
  await Promise.all(alte.map((d) => dateiLoeschen(d.pfad)));
}
