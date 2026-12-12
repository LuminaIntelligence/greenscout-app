/** Solarwerkstatt: ein Foto oder einen Plan des Scouts herunterladen. */

import { NextResponse } from "next/server";

import { WERKSTATT_ORGANISATION } from "@/features/anfragen/constants";
import { dateiLesen, downloadHeader } from "@/features/anfragen/services/dateien";
import { ohneSchluessel } from "@/features/anfragen/services/werkstatt-api";
import { findAnfrageFuerWerkstatt } from "@/lib/repositories/anfrage.repository";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; dateiId: string }> },
): Promise<NextResponse> {
  const nein = await ohneSchluessel(request);
  if (nein) return nein;
  const { id, dateiId } = await context.params;
  const anfrage = await findAnfrageFuerWerkstatt(WERKSTATT_ORGANISATION, id);
  const datei = anfrage?.dateien.find((d) => d.id === dateiId && d.art === "FOTO");
  if (!datei) return NextResponse.json({ fehler: "Datei nicht gefunden." }, { status: 404 });
  let bytes: Buffer;
  try {
    bytes = await dateiLesen(datei.pfad);
  } catch {
    return NextResponse.json({ fehler: "Datei fehlt auf dem Server." }, { status: 500 });
  }
  return new NextResponse(bytes as unknown as BodyInit, {
    status: 200,
    headers: downloadHeader(datei.name, datei.mimeType, bytes.length),
  });
}
