"use server";

/**
 * Anfrage stellen (neu) oder nach einer Rückfrage ergänzen.
 *
 * Läuft als Server Action mit FormData, damit Fotos und Pläne in einem
 * Schritt mitkommen. Die Dateien werden am Inhalt geprüft (PDF, PNG, JPEG).
 */

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { auth } from "@/lib/auth";
import {
  addAnfrageDatei,
  countOffeneAnfragen,
  createAnfrage,
  findAnfrage,
  statusWechseln,
} from "@/lib/repositories/anfrage.repository";
import { createAuditEntry } from "@/lib/repositories/audit-log.repository";

import {
  MAX_DATEI_BYTES,
  MAX_DATEIEN,
  MAX_DATEIEN_GESAMT_BYTES,
  MAX_OFFEN_JE_SCOUT,
  OFFENE_STATUS,
} from "@/features/anfragen/constants";
import {
  anfrageAusFormData,
  anfrageSchema,
  feldfehler,
  type AnfrageEingabe,
} from "@/features/anfragen/schemas/anfrage-schema";
import { dachkartenFuerDb } from "@/features/anfragen/schemas/dachkarten-schema";
import {
  anzeigename,
  dateiSpeichern,
  dateityp,
  type DateiTyp,
} from "@/features/anfragen/services/dateien";

export type AnfrageFormZustand =
  | { ok: true; anfrageId: string }
  | { ok: false; meldung?: string; feldfehler?: Record<string, string> }
  | null;

type GepruefteDatei = { name: string; bytes: Uint8Array; typ: DateiTyp };

async function dateienPruefen(
  form: FormData,
  schonVorhanden: number,
): Promise<GepruefteDatei[] | string> {
  const dateien = form.getAll("dateien").filter((d): d is File => d instanceof File && d.size > 0);
  if (dateien.length + schonVorhanden > MAX_DATEIEN) {
    return `Höchstens ${MAX_DATEIEN} Dateien je Anfrage.`;
  }
  let gesamt = 0;
  const out: GepruefteDatei[] = [];
  for (const d of dateien) {
    if (d.size > MAX_DATEI_BYTES) return `„${anzeigename(d.name, "Datei")}“ ist größer als 10 MB.`;
    gesamt += d.size;
    if (gesamt > MAX_DATEIEN_GESAMT_BYTES)
      return "Alle Dateien zusammen dürfen höchstens 10 MB groß sein.";
    const bytes = new Uint8Array(await d.arrayBuffer());
    const typ = dateityp(bytes);
    if (!typ) return `„${anzeigename(d.name, "Datei")}“ ist kein PDF, JPG oder PNG.`;
    out.push({ name: anzeigename(d.name, `Datei.${typ.endung}`), bytes, typ });
  }
  return out;
}

function felder(d: AnfrageEingabe) {
  return {
    crmNummer: d.crmNummer ?? null,
    objektName: d.objektName,
    strasse: d.strasse,
    plz: d.plz,
    ort: d.ort,
    flurstueck: d.flurstueck ?? null,
    flaechenart: d.flaechenart,
    verbrauchKwhJahr: d.verbrauchKwhJahr ?? null,
    strompreisCt: d.strompreisCt ?? null,
    branche: d.branche ?? null,
    mitarbeitende: d.mitarbeitende ?? null,
    volleinspeisung: d.volleinspeisung,
    pachtEurProKwp: d.pachtEurProKwp ?? null,
    laufzeitJahre: d.laufzeitJahre ?? null,
    ansprechpartner: d.ansprechpartner ?? null,
    terminvorschlaege: d.terminvorschlaege ?? null,
    anmerkungen: d.anmerkungen ?? null,
    dachkarten: dachkartenFuerDb(d.dachkarten),
  };
}

async function herkunft() {
  const h = await headers();
  return {
    ipAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent") ?? null,
  };
}

async function dateienAblegen(anfrageId: string, dateien: GepruefteDatei[]) {
  for (const d of dateien) {
    const pfad = await dateiSpeichern(anfrageId, d.bytes, d.typ);
    await addAnfrageDatei(anfrageId, {
      art: "FOTO",
      name: d.name,
      pfad,
      mimeType: d.typ.mime,
      groesseBytes: d.bytes.length,
    });
  }
}

export async function anfrageStellenAction(
  _vorher: AnfrageFormZustand,
  form: FormData,
): Promise<AnfrageFormZustand> {
  const session = await auth();
  if (!session?.user) return { ok: false, meldung: "Bitte melde dich erneut an." };

  const parsed = anfrageSchema.safeParse(anfrageAusFormData(form));
  if (!parsed.success) {
    return {
      ok: false,
      meldung: "Bitte prüfe die markierten Felder.",
      feldfehler: feldfehler(parsed.error),
    };
  }

  const offen = await countOffeneAnfragen(
    session.user.organizationId,
    session.user.id,
    OFFENE_STATUS,
  );
  if (offen >= MAX_OFFEN_JE_SCOUT) {
    return {
      ok: false,
      meldung: `Du hast schon ${offen} offene Anfragen. Neue gehen wieder, sobald eine davon fertig ist.`,
    };
  }

  const dateien = await dateienPruefen(form, 0);
  if (typeof dateien === "string") return { ok: false, meldung: dateien, feldfehler: { dateien } };

  try {
    const anfrage = await createAnfrage(
      session.user.organizationId,
      session.user.id,
      felder(parsed.data),
    );
    await dateienAblegen(anfrage.id, dateien);
    await createAuditEntry(session.user.organizationId, {
      user: { connect: { id: session.user.id } },
      entityType: "Anfrage",
      entityId: anfrage.id,
      action: "CREATE",
      changeSet: { dateien: dateien.length },
      ...(await herkunft()),
    });
    revalidatePath("/anfragen");
    return { ok: true, anfrageId: anfrage.id };
  } catch (err) {
    console.error("[anfrage-stellen]", err);
    return { ok: false, meldung: "Speichern hat nicht geklappt. Bitte versuche es noch einmal." };
  }
}

/** Nach einer Rückfrage: Angaben ändern und erneut einreichen. */
export async function anfrageErgaenzenAction(
  _vorher: AnfrageFormZustand,
  form: FormData,
): Promise<AnfrageFormZustand> {
  const session = await auth();
  if (!session?.user) return { ok: false, meldung: "Bitte melde dich erneut an." };

  const id = form.get("anfrageId");
  if (typeof id !== "string") return { ok: false, meldung: "Anfrage nicht gefunden." };
  const anfrage = await findAnfrage(session.user.organizationId, session.user, id);
  if (!anfrage || anfrage.scoutId !== session.user.id)
    return { ok: false, meldung: "Anfrage nicht gefunden." };
  if (anfrage.status !== "RUECKFRAGE") {
    return { ok: false, meldung: "Diese Anfrage kann gerade nicht geändert werden." };
  }

  const parsed = anfrageSchema.safeParse(anfrageAusFormData(form));
  if (!parsed.success) {
    return {
      ok: false,
      meldung: "Bitte prüfe die markierten Felder.",
      feldfehler: feldfehler(parsed.error),
    };
  }
  const fotos = anfrage.dateien.filter((d) => d.art === "FOTO").length;
  const dateien = await dateienPruefen(form, fotos);
  if (typeof dateien === "string") return { ok: false, meldung: dateien, feldfehler: { dateien } };

  try {
    const gewechselt = await statusWechseln(id, ["RUECKFRAGE"], {
      ...felder(parsed.data),
      status: "NEU",
    });
    if (!gewechselt)
      return { ok: false, meldung: "Diese Anfrage kann gerade nicht geändert werden." };
    await dateienAblegen(id, dateien);
    await createAuditEntry(session.user.organizationId, {
      user: { connect: { id: session.user.id } },
      entityType: "Anfrage",
      entityId: id,
      action: "UPDATE",
      changeSet: { status: ["RUECKFRAGE", "NEU"], dateien: dateien.length },
      ...(await herkunft()),
    });
    revalidatePath("/anfragen");
    revalidatePath(`/anfragen/${id}`);
    return { ok: true, anfrageId: id };
  } catch (err) {
    console.error("[anfrage-ergaenzen]", err);
    return { ok: false, meldung: "Speichern hat nicht geklappt. Bitte versuche es noch einmal." };
  }
}
