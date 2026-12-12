/**
 * Download einer Datei aus einer Anfrage (angemeldet).
 *
 * Scouts bekommen nur Dateien ihrer eigenen Anfragen; Admins alle.
 * Ergebnisdateien (Studie, Bericht, Dachbild) gibt es erst, wenn die
 * Anfrage den Stand FERTIG hat. Mit `?ansehen=1` öffnet der Browser
 * PDFs und Bilder im Tab, statt sie herunterzuladen.
 */

import { NextResponse } from "next/server";

import { dateiLesen, downloadHeader } from "@/features/anfragen/services/dateien";
import { auth } from "@/lib/auth";
import { findAnfrage } from "@/lib/repositories/anfrage.repository";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; dateiId: string }> },
): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, dateiId } = await context.params;
  const anfrage = await findAnfrage(session.user.organizationId, session.user, id);
  const datei = anfrage?.dateien.find((d) => d.id === dateiId);
  if (!anfrage || !datei) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (datei.art !== "FOTO" && anfrage.status !== "FERTIG") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let bytes: Buffer;
  try {
    bytes = await dateiLesen(datei.pfad);
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 500 });
  }
  return new NextResponse(bytes as unknown as BodyInit, {
    status: 200,
    headers: downloadHeader(
      datei.name,
      datei.mimeType,
      bytes.length,
      new URL(request.url).searchParams.get("ansehen") === "1",
    ),
  });
}
