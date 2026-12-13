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

/**
 * Dachkarten (Flächen-Assistent, Stufe A): je Dach Art, Belegung und Herkunft der Angabe.
 * Gleiches Format wie in der Solarwerkstatt (Dorf #199) und im PV-Rechner.
 */
export const DACH_ARTEN = [
  { value: "flach", label: "Flachdach" },
  { value: "sattel", label: "Satteldach" },
  { value: "pult", label: "Pultdach" },
  { value: "shed", label: "Sheddach" },
  { value: "glas", label: "Glasdach" },
  { value: "gruen", label: "Gründach" },
  { value: "sonst", label: "anderes Dach" },
] as const;

export const DACH_BELEGUNGEN = [
  { value: "normal", label: "normale Module" },
  { value: "leicht", label: "nur Leichtbaumodule" },
  { value: "keine", label: "keine Module" },
] as const;

export const MAX_DACHKARTEN = 20;

export function dachArtText(value: string): string {
  return DACH_ARTEN.find((a) => a.value === value)?.label ?? value;
}

export function dachBelegungText(value: string): string {
  return DACH_BELEGUNGEN.find((b) => b.value === value)?.label ?? value;
}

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
