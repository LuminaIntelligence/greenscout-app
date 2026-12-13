/**
 * Hilfen für die Schnittstelle der Solarwerkstatt (`/api/werkstatt/*`).
 *
 * Die Solarwerkstatt bekommt die Angaben der Anfrage, aber keine Daten
 * des Scouts (keine E-Mail, kein Konto). Den Ansprechpartner für die
 * Studie hat der Scout selbst eingetragen.
 */

import { NextResponse } from "next/server";
import { z } from "zod";

import { dachkartenAus } from "@/features/anfragen/schemas/dachkarten-schema";
import type { AnfrageMitDateien } from "@/lib/repositories/anfrage.repository";

import { werkstattBerechtigt } from "./werkstatt-schluessel";

export async function ohneSchluessel(request: Request): Promise<NextResponse | null> {
  if (await werkstattBerechtigt(request)) return null;
  return NextResponse.json({ fehler: "Schlüssel fehlt oder stimmt nicht." }, { status: 401 });
}

const zahl = (d: { toString(): string } | null) => (d === null ? null : Number(d.toString()));

export function fuerWerkstatt(a: AnfrageMitDateien) {
  return {
    id: a.id,
    nummer: a.nummer,
    status: a.status,
    eingereicht_am: a.createdAt.toISOString(),
    crm_nummer: a.crmNummer,
    objekt: a.objektName,
    strasse: a.strasse,
    plz: a.plz,
    ort: a.ort,
    flurstueck: a.flurstueck,
    flaechenart: a.flaechenart,
    verbrauch_kwh: a.verbrauchKwhJahr,
    strompreis_ct: zahl(a.strompreisCt),
    branche: a.branche,
    mitarbeitende: a.mitarbeitende,
    volleinspeisung: a.volleinspeisung,
    pacht_eur_kwp: zahl(a.pachtEurProKwp),
    laufzeit_jahre: a.laufzeitJahre,
    ansprechpartner: a.ansprechpartner,
    termine: a.terminvorschlaege,
    anmerkungen: a.anmerkungen,
    letzte_rueckfrage: a.rueckmeldung,
    // Dachkarten im Format der Solarwerkstatt (bridge/dachkarten.js)
    dachkarten: dachkartenAus(a.dachkarten).map((k) => ({
      name: k.name,
      art: k.art,
      belegung: k.belegung,
      traglast_kg_m2: k.traglastKgM2 ?? null,
      quelle: k.quelle ?? null,
      notiz: k.notiz ?? null,
    })),
    dateien: a.dateien
      .filter((d) => d.art === "FOTO")
      .map((d) => ({ id: d.id, name: d.name, typ: d.mimeType, groesse: d.groesseBytes })),
  };
}

const zahlenSchema = z
  .object({
    anlageKwp: z.number().nonnegative().max(1_000_000).optional(),
    ertragKwhJahr: z.number().nonnegative().max(10_000_000_000).optional(),
    eigenverbrauchProzent: z.number().min(0).max(100).optional(),
    ersparnisEurJahr: z.number().min(-10_000_000).max(1_000_000_000).optional(),
    pachtEur: z.number().nonnegative().max(1_000_000_000).optional(),
  })
  .strict();

export const abschlussSchema = z.object({
  status: z.enum(["FERTIG", "NICHT_UMSETZBAR", "RUECKFRAGE"]),
  text: z.string().trim().max(4000).optional(),
  zahlen: zahlenSchema.optional(),
});

/** Korrektur einer fertigen Anfrage: neue Kennzahlen, optional ein neuer Text für den Scout. */
export const korrekturSchema = z.object({
  text: z.string().trim().max(4000).optional(),
  zahlen: zahlenSchema,
});
