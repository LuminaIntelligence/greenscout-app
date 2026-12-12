/**
 * Solarwerkstatt: eingereichte Anfragen abholen (Stand NEU).
 * Schutz: Header `x-werkstatt-key` (siehe werkstatt-schluessel.ts).
 */

import { NextResponse } from "next/server";

import { WERKSTATT_ORGANISATION } from "@/features/anfragen/constants";
import { fuerWerkstatt, ohneSchluessel } from "@/features/anfragen/services/werkstatt-api";
import { listNeueAnfragen } from "@/lib/repositories/anfrage.repository";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const nein = await ohneSchluessel(request);
  if (nein) return nein;
  const anfragen = await listNeueAnfragen(WERKSTATT_ORGANISATION);
  return NextResponse.json(
    { anfragen: anfragen.map(fuerWerkstatt) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
