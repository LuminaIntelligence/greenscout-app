/**
 * Schlüssel für die GreenScout-Solarwerkstatt (holt Anfragen ab und gibt
 * Ergebnisse zurück). Gespeichert wird nur der SHA-256 in `Setting`.
 * Der Schlüssel selbst wird einmal angezeigt und nie wieder.
 */

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { getSetting, setSetting } from "@/lib/repositories/setting.repository";

import { WERKSTATT_SCHLUESSEL_SETTING } from "@/features/anfragen/constants";

const FORM = /^gsw_[0-9a-f]{64}$/;

export function sha256(wert: string): string {
  return createHash("sha256").update(wert, "utf8").digest("hex");
}

export function schluesselErzeugen(): { schluessel: string; hash: string } {
  const schluessel = `gsw_${randomBytes(32).toString("hex")}`;
  return { schluessel, hash: sha256(schluessel) };
}

/** Vergleicht einen mitgeschickten Schlüssel mit dem gespeicherten Hash. */
export function schluesselPasst(
  mitgeschickt: string | null,
  gespeicherterHash: string | null,
): boolean {
  if (!mitgeschickt || !gespeicherterHash) return false;
  if (!FORM.test(mitgeschickt)) return false;
  const a = Buffer.from(sha256(mitgeschickt), "hex");
  const b = Buffer.from(gespeicherterHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function werkstattBerechtigt(request: Request): Promise<boolean> {
  const setting = await getSetting(WERKSTATT_SCHLUESSEL_SETTING);
  return schluesselPasst(request.headers.get("x-werkstatt-key"), setting?.value ?? null);
}

export async function neuenSchluesselSpeichern(): Promise<string> {
  const { schluessel, hash } = schluesselErzeugen();
  await setSetting(WERKSTATT_SCHLUESSEL_SETTING, hash);
  return schluessel;
}
