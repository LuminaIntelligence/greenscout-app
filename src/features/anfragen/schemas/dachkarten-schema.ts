/**
 * Dachkarten in der Anfrage (Flächen-Assistent, Stufe A).
 *
 * Der Scout beschreibt je Dach, was er aus Exposé, Plänen oder vor Ort weiß:
 * Art (etwa Glasdach), Belegung (normal, nur Leichtbau, keine Module),
 * Traglast und woher die Angabe kommt. Die Maske schickt die Liste als JSON in
 * einem versteckten Feld; zugeordnet werden die Karten später in der
 * Solarwerkstatt auf dem Luftbild.
 */

import { z } from "zod";

import { DACH_ARTEN, DACH_BELEGUNGEN, MAX_DACHKARTEN } from "@/features/anfragen/constants";

const ARTEN = DACH_ARTEN.map((a) => a.value) as [string, ...string[]];
const BELEGUNGEN = DACH_BELEGUNGEN.map((b) => b.value) as [string, ...string[]];

const kurz = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v),
    z.string().max(max, `Höchstens ${max} Zeichen.`).optional(),
  );

const traglast = z.preprocess(
  (v) => {
    if (typeof v === "number") return v;
    if (typeof v !== "string" || v.trim() === "") return undefined;
    const n = Number(v.trim().replace(",", "."));
    return Number.isFinite(n) ? n : Number.NaN;
  },
  z
    .number()
    .refine((n) => !Number.isNaN(n), "Die Traglast ist eine Zahl in kg/m².")
    .refine((n) => n > 0 && n <= 2000, "Die Traglast liegt zwischen 1 und 2000 kg/m².")
    .optional(),
);

export const dachkarteSchema = z
  .object({
    name: z.preprocess(
      (v) => (typeof v === "string" ? v.trim() : v),
      z
        .string({ error: "Bitte dem Dach einen Namen geben." })
        .min(1, "Bitte dem Dach einen Namen geben.")
        .max(80),
    ),
    art: z.enum(ARTEN, { error: "Bitte die Art des Dachs wählen." }),
    belegung: z.enum(BELEGUNGEN).optional(),
    traglastKgM2: traglast,
    quelle: kurz(120),
    notiz: kurz(400),
  })
  // Glas trägt ohne andere Angabe keine Module
  .transform((k) => ({ ...k, belegung: k.belegung ?? (k.art === "glas" ? "keine" : "normal") }));

export type Dachkarte = z.output<typeof dachkarteSchema>;

/** Das versteckte Feld: leer oder JSON-Liste. */
export const dachkartenFeldSchema = z.preprocess(
  (v) => {
    if (v === undefined || v === null) return [];
    if (typeof v !== "string") return v;
    if (v.trim() === "") return [];
    try {
      return JSON.parse(v) as unknown;
    } catch {
      return Number.NaN;
    }
  },
  z
    .array(dachkarteSchema, { error: "Die Dachkarten konnten nicht gelesen werden." })
    .max(MAX_DACHKARTEN, `Höchstens ${MAX_DACHKARTEN} Dachkarten.`),
);

/** Für die Datenbank (Json): nur einfache Werte, fehlende als null. */
export function dachkartenFuerDb(karten: Dachkarte[]) {
  return karten.map((k) => ({
    name: k.name,
    art: k.art,
    belegung: k.belegung,
    traglastKgM2: k.traglastKgM2 ?? null,
    quelle: k.quelle ?? null,
    notiz: k.notiz ?? null,
  }));
}

/** Aus der Datenbank lesen; was nicht passt, fällt weg. */
export function dachkartenAus(json: unknown): Dachkarte[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((k: unknown) => {
    const r = dachkarteSchema.safeParse(
      k && typeof k === "object"
        ? Object.fromEntries(Object.entries(k).filter(([, w]) => w !== null))
        : k,
    );
    return r.success ? [r.data] : [];
  });
}
