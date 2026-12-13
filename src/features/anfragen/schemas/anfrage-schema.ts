/**
 * Eingaben der Anfrage-Maske. Gilt für „neu“ und „ergänzen“.
 *
 * Pflicht ist nur, was zum Finden der Fläche nötig ist: Name, Adresse,
 * Art der Fläche. Alles andere macht die Studie genauer.
 */

import { z } from "zod";

import { FLAECHENARTEN } from "@/features/anfragen/constants";
import { dachkartenFeldSchema } from "@/features/anfragen/schemas/dachkarten-schema";

const leerZuUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.trim() : v;

const text = (max: number) =>
  z.preprocess(leerZuUndefined, z.string().max(max, `Höchstens ${max} Zeichen.`).optional());

/** Zahl mit deutschem Komma, Tausenderpunkte erlaubt („420.000“, „28,5“). */
function zahl(min: number, max: number, ganz: boolean) {
  return z.preprocess(
    (v) => {
      if (typeof v !== "string") return v;
      const s = v.trim();
      if (s === "") return undefined;
      const normal = s.includes(",")
        ? s.replace(/\./g, "").replace(",", ".")
        : s.replace(/\.(?=\d{3}(\D|$))/g, "");
      const n = Number(normal);
      return Number.isFinite(n) ? n : Number.NaN;
    },
    (ganz ? z.number().int("Bitte eine ganze Zahl.") : z.number())
      .refine((n) => !Number.isNaN(n), "Bitte eine Zahl eintragen.")
      .refine((n) => n >= min && n <= max, `Bitte einen Wert zwischen ${min} und ${max}.`)
      .optional(),
  );
}

const FLAECHEN_WERTE = FLAECHENARTEN.map((f) => f.value) as [string, ...string[]];

export const anfrageSchema = z.object({
  crmNummer: z.preprocess(
    leerZuUndefined,
    z
      .string()
      .regex(/^\d{1,8}$/, "Die CRM-Nummer besteht nur aus Ziffern.")
      .optional(),
  ),
  objektName: z.preprocess(
    leerZuUndefined,
    z.string({ error: "Bitte Objekt oder Firma angeben." }).min(2).max(120),
  ),
  strasse: z.preprocess(
    leerZuUndefined,
    z.string({ error: "Bitte Straße und Hausnummer angeben." }).min(3).max(120),
  ),
  plz: z.preprocess(
    leerZuUndefined,
    z.string({ error: "Bitte die PLZ angeben." }).regex(/^\d{5}$/, "Die PLZ hat 5 Ziffern."),
  ),
  ort: z.preprocess(leerZuUndefined, z.string({ error: "Bitte den Ort angeben." }).min(2).max(80)),
  flurstueck: text(80),
  flaechenart: z.enum(FLAECHEN_WERTE, { error: "Bitte die Art der Fläche wählen." }),
  verbrauchKwhJahr: zahl(1, 100_000_000, true),
  strompreisCt: zahl(5, 150, false),
  branche: text(80),
  mitarbeitende: zahl(1, 100_000, true),
  volleinspeisung: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  pachtEurProKwp: zahl(0, 1000, false),
  laufzeitJahre: zahl(5, 40, true),
  ansprechpartner: text(80),
  terminvorschlaege: text(300),
  anmerkungen: text(2000),
  dachkarten: dachkartenFeldSchema,
});

export type AnfrageEingabe = z.infer<typeof anfrageSchema>;

/** Felder aus einem FormData lesen (nur die bekannten, Dateien getrennt). */
export function anfrageAusFormData(form: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(anfrageSchema.shape)) {
    const v = form.get(key);
    if (typeof v === "string") out[key] = v;
  }
  return out;
}

export function feldfehler(error: z.ZodError): Record<string, string> {
  return error.issues.reduce<Record<string, string>>((acc, issue) => {
    const key = issue.path.join(".");
    if (!acc[key]) acc[key] = issue.message;
    return acc;
  }, {});
}
