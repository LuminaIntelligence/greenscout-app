import type { AnfrageVorbelegung } from "@/features/anfragen/components/anfrage-form";
import { dachkartenAus } from "@/features/anfragen/schemas/dachkarten-schema";

type Dezimal = { toString(): string } | null;

export function zahlText(wert: number | Dezimal | undefined, stellen = 0): string | undefined {
  if (wert === null || wert === undefined) return undefined;
  const n = typeof wert === "number" ? wert : Number(wert.toString());
  if (!Number.isFinite(n)) return undefined;
  return n.toLocaleString("de-DE", { maximumFractionDigits: stellen, useGrouping: false });
}

/** Dateitypen, die der Browser selbst anzeigen kann (Augensymbol „Ansehen“). */
const ANSEHBAR = new Set(["application/pdf", "image/png", "image/jpeg"]);

export function ansehbar(mime: string): boolean {
  return ANSEHBAR.has(mime);
}

export function datumText(d: Date): string {
  return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function vorbelegungAus(a: {
  crmNummer: string | null;
  objektName: string;
  strasse: string;
  plz: string;
  ort: string;
  flurstueck: string | null;
  flaechenart: string;
  verbrauchKwhJahr: number | null;
  strompreisCt: Dezimal;
  branche: string | null;
  mitarbeitende: number | null;
  volleinspeisung: boolean;
  pachtEurProKwp: Dezimal;
  laufzeitJahre: number | null;
  ansprechpartner: string | null;
  terminvorschlaege: string | null;
  anmerkungen: string | null;
  dachkarten?: unknown;
}): AnfrageVorbelegung {
  return {
    crmNummer: a.crmNummer ?? undefined,
    objektName: a.objektName,
    strasse: a.strasse,
    plz: a.plz,
    ort: a.ort,
    flurstueck: a.flurstueck ?? undefined,
    flaechenart: a.flaechenart,
    verbrauchKwhJahr: zahlText(a.verbrauchKwhJahr),
    strompreisCt: zahlText(a.strompreisCt, 2),
    branche: a.branche ?? undefined,
    mitarbeitende: zahlText(a.mitarbeitende),
    volleinspeisung: a.volleinspeisung,
    pachtEurProKwp: zahlText(a.pachtEurProKwp, 2),
    laufzeitJahre: zahlText(a.laufzeitJahre),
    ansprechpartner: a.ansprechpartner ?? undefined,
    terminvorschlaege: a.terminvorschlaege ?? undefined,
    anmerkungen: a.anmerkungen ?? undefined,
    dachkarten: dachkartenAus(a.dachkarten).map((k) => ({
      name: k.name,
      art: k.art,
      belegung: k.belegung,
      traglast: zahlText(k.traglastKgM2, 1) ?? "",
      quelle: k.quelle ?? "",
      notiz: k.notiz ?? "",
    })),
  };
}

/** Kennzahlen, die GreenScout mit dem Ergebnis zurückgibt (alle freiwillig). */
export interface ErgebnisZahlen {
  anlageKwp?: number;
  ertragKwhJahr?: number;
  eigenverbrauchProzent?: number;
  ersparnisEurJahr?: number;
  pachtEur?: number;
}

/** Datum der letzten Korrektur (Solarwerkstatt hat eine neue Studie gesendet), sonst null. */
export function korrigiertAm(e: unknown): Date | null {
  if (!e || typeof e !== "object" || !("korrigiertAm" in e)) return null;
  const roh = (e as { korrigiertAm: unknown }).korrigiertAm;
  if (typeof roh !== "string") return null;
  const d = new Date(roh);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function ergebnisZeilen(e: unknown): { label: string; wert: string }[] {
  if (!e || typeof e !== "object") return [];
  const z = e as ErgebnisZahlen;
  const fmt = (n: number, stellen = 0) =>
    n.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
  const zeilen: { label: string; wert: string }[] = [];
  if (typeof z.anlageKwp === "number")
    zeilen.push({ label: "Anlagenleistung", wert: `${fmt(z.anlageKwp, 1)} kWp` });
  if (typeof z.ertragKwhJahr === "number")
    zeilen.push({ label: "Ertrag im Jahr", wert: `${fmt(z.ertragKwhJahr)} kWh` });
  if (typeof z.eigenverbrauchProzent === "number")
    zeilen.push({ label: "Eigenverbrauch", wert: `${fmt(z.eigenverbrauchProzent)} %` });
  if (typeof z.ersparnisEurJahr === "number")
    zeilen.push({ label: "Ersparnis im Jahr", wert: `${fmt(z.ersparnisEurJahr)} €` });
  if (typeof z.pachtEur === "number")
    zeilen.push({ label: "Pacht, einmalig", wert: `${fmt(z.pachtEur)} €` });
  return zeilen;
}
