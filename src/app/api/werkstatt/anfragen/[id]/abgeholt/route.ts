/** Solarwerkstatt: Anfrage als abgeholt melden (NEU → IN_BEARBEITUNG). */

import { NextResponse } from "next/server";

import { WERKSTATT_ORGANISATION } from "@/features/anfragen/constants";
import { ohneSchluessel } from "@/features/anfragen/services/werkstatt-api";
import { findAnfrageFuerWerkstatt, statusWechseln } from "@/lib/repositories/anfrage.repository";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const nein = await ohneSchluessel(request);
  if (nein) return nein;
  const { id } = await context.params;
  const anfrage = await findAnfrageFuerWerkstatt(WERKSTATT_ORGANISATION, id);
  if (!anfrage) return NextResponse.json({ fehler: "Anfrage nicht gefunden." }, { status: 404 });
  if (anfrage.status === "IN_BEARBEITUNG")
    return NextResponse.json({ ok: true, status: anfrage.status });

  const ok = await statusWechseln(id, ["NEU"], {
    status: "IN_BEARBEITUNG",
    abgeholtAm: new Date(),
  });
  if (!ok) {
    return NextResponse.json(
      { fehler: "Anfrage ist nicht mehr offen.", status: anfrage.status },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true, status: "IN_BEARBEITUNG" });
}
