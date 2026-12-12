/**
 * Scout-Portal: feste Werte und Texte.
 *
 * Die Texte liegen hier statt in `src/i18n/de.ts`, weil sie nur in diesem
 * Feature vorkommen (siehe DECISIONS.md → "Scout-Portal").
 */

export const FLAECHENARTEN = [
  { value: "DACH", label: "Dach" },
  { value: "HALLE", label: "Hallendach" },
  { value: "FREIFLAECHE", label: "Freifläche" },
  { value: "PARKPLATZ", label: "Parkplatz" },
  { value: "SPEICHER", label: "Fläche für einen Speicher" },
] as const;

export type Flaechenart = (typeof FLAECHENARTEN)[number]["value"];

export function flaechenartText(value: string): string {
  return FLAECHENARTEN.find((f) => f.value === value)?.label ?? value;
}

export type AnfrageStatusWert =
  | "NEU"
  | "IN_BEARBEITUNG"
  | "RUECKFRAGE"
  | "FERTIG"
  | "NICHT_UMSETZBAR"
  | "ZURUECKGEZOGEN";

export const STATUS_TEXT: Record<AnfrageStatusWert, string> = {
  NEU: "Eingereicht",
  IN_BEARBEITUNG: "In Bearbeitung",
  RUECKFRAGE: "Rückfrage",
  FERTIG: "Fertig",
  NICHT_UMSETZBAR: "Nicht umsetzbar",
  ZURUECKGEZOGEN: "Zurückgezogen",
};

/** Status, in denen eine Anfrage noch „offen“ ist (zählt fürs Limit). */
export const OFFENE_STATUS: AnfrageStatusWert[] = ["NEU", "IN_BEARBEITUNG", "RUECKFRAGE"];

/** Höchstens so viele offene Anfragen je Scout. */
export const MAX_OFFEN_JE_SCOUT = 10;

/** Dateien vom Scout: Fotos und Pläne. nginx lässt 12 MB je Anfrage durch. */
export const MAX_DATEIEN = 5;
export const MAX_DATEI_BYTES = 10 * 1024 * 1024;
export const MAX_DATEIEN_GESAMT_BYTES = 10 * 1024 * 1024;

/** Dateien, die GreenScout zurückgibt. */
export const ERGEBNIS_ARTEN = ["STUDIE", "BERICHT", "DACHBILD"] as const;
export type ErgebnisArt = (typeof ERGEBNIS_ARTEN)[number];

export const DATEI_ART_TEXT: Record<string, string> = {
  FOTO: "Foto oder Plan",
  STUDIE: "Machbarkeitsstudie",
  BERICHT: "Simulationsbericht",
  DACHBILD: "Dachbild mit Modulen",
};

export function anfrageNummer(nummer: number): string {
  return `A-${String(nummer).padStart(4, "0")}`;
}

/** Schlüssel der Solarwerkstatt: nur der SHA-256 steht in der Tabelle Setting. */
export const WERKSTATT_SCHLUESSEL_SETTING = "werkstatt.schluessel_sha256";
export const WERKSTATT_ORGANISATION = "greenscout";
