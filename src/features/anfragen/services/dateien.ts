/**
 * Dateien einer Anfrage auf der Server-Festplatte.
 *
 * Abgelegt unter `<UPLOADS_DIR>/anfragen/<anfrageId>/<zufall>.<endung>`.
 * In der Datenbank steht nur der Pfad relativ zu `UPLOADS_DIR`. Beim
 * Lesen wird geprüft, dass der Pfad wirklich darin liegt.
 *
 * Der Dateityp wird an den ersten Bytes erkannt, nicht an der Endung.
 */

import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve as resolvePath, sep as pathSep } from "node:path";

import { ansehbar } from "@/features/anfragen/utils/anzeige";

export type DateiTyp = { mime: "application/pdf" | "image/png" | "image/jpeg"; endung: string };

export function dateityp(bytes: Uint8Array): DateiTyp | null {
  const b = bytes;
  if (
    b.length >= 5 &&
    b[0] === 0x25 &&
    b[1] === 0x50 &&
    b[2] === 0x44 &&
    b[3] === 0x46 &&
    b[4] === 0x2d
  ) {
    return { mime: "application/pdf", endung: "pdf" };
  }
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return { mime: "image/png", endung: "png" };
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return { mime: "image/jpeg", endung: "jpg" };
  }
  return null;
}

/** Anzeigename ohne Pfad und ohne Steuerzeichen, höchstens 120 Zeichen. */
export function anzeigename(name: string, ersatz: string): string {
  const ohnePfad = name.split(/[\\/]/).pop() ?? "";
  const sauber = ohnePfad.replace(/[\u0000-\u001f\u007f"]/g, "").trim();
  return (sauber || ersatz).slice(0, 120);
}

function wurzel(): string {
  return resolvePath(process.env.UPLOADS_DIR ?? "./uploads");
}

export function liegtInnerhalb(kind: string, eltern: string): boolean {
  const k = resolvePath(kind);
  const e = resolvePath(eltern);
  return k === e || k.startsWith(e + pathSep);
}

export async function dateiSpeichern(
  anfrageId: string,
  bytes: Uint8Array,
  typ: DateiTyp,
): Promise<string> {
  if (!/^[a-z0-9]+$/i.test(anfrageId)) throw new Error("ungültige Anfrage-ID");
  const relativ = join("anfragen", anfrageId, `${randomBytes(12).toString("hex")}.${typ.endung}`);
  const absolut = resolvePath(wurzel(), relativ);
  if (!liegtInnerhalb(absolut, wurzel())) throw new Error("Pfad außerhalb des Upload-Ordners");
  await mkdir(resolvePath(absolut, ".."), { recursive: true });
  await writeFile(absolut, bytes, { flag: "wx" });
  return relativ;
}

export async function dateiLesen(relativ: string): Promise<Buffer> {
  const absolut = resolvePath(wurzel(), relativ);
  if (!liegtInnerhalb(absolut, resolvePath(wurzel(), "anfragen"))) {
    throw new Error("Pfad außerhalb des Upload-Ordners");
  }
  return readFile(absolut);
}

export async function dateiLoeschen(relativ: string): Promise<void> {
  const absolut = resolvePath(wurzel(), relativ);
  if (!liegtInnerhalb(absolut, resolvePath(wurzel(), "anfragen"))) return;
  await rm(absolut, { force: true });
}

/**
 * Kopfzeilen für die Auslieferung einer Datei. Mit `ansehen` öffnet der
 * Browser PDFs und Bilder im Tab, statt sie herunterzuladen; andere
 * Dateitypen werden immer heruntergeladen.
 */
export function downloadHeader(
  name: string,
  mime: string,
  laenge: number,
  ansehen = false,
): Record<string, string> {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_");
  const art = ansehen && ansehbar(mime) ? "inline" : "attachment";
  return {
    "Content-Type": mime,
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${art}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    "Content-Length": String(laenge),
    "Cache-Control": "private, no-store",
  };
}
