/**
 * Repository für Anfragen des Scout-Portals.
 *
 * Jede Abfrage filtert nach `organizationId` und `deletedAt: null`.
 * Ein Scout sieht nur seine eigenen Anfragen; Admins sehen alle.
 */

import type { Anfrage, AnfrageDatei, AnfrageStatus, Prisma } from "@/generated/prisma";

import { prisma } from "@/lib/db";

export type AnfrageMitDateien = Anfrage & {
  dateien: AnfrageDatei[];
  scout: { firstName: string; lastName: string };
};

interface Betrachter {
  id: string;
  role: "ADMIN" | "BERATER";
}

function sichtbarFuer(organizationId: string, betrachter: Betrachter): Prisma.AnfrageWhereInput {
  return {
    organizationId,
    deletedAt: null,
    ...(betrachter.role === "ADMIN" ? {} : { scoutId: betrachter.id }),
  };
}

const MIT_DATEIEN = {
  dateien: { orderBy: { createdAt: "asc" as const } },
  scout: { select: { firstName: true, lastName: true } },
};

export async function listAnfragen(
  organizationId: string,
  betrachter: Betrachter,
): Promise<AnfrageMitDateien[]> {
  return prisma.anfrage.findMany({
    where: sichtbarFuer(organizationId, betrachter),
    include: MIT_DATEIEN,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function findAnfrage(
  organizationId: string,
  betrachter: Betrachter,
  id: string,
): Promise<AnfrageMitDateien | null> {
  return prisma.anfrage.findFirst({
    where: { ...sichtbarFuer(organizationId, betrachter), id },
    include: MIT_DATEIEN,
  });
}

export async function countOffeneAnfragen(
  organizationId: string,
  scoutId: string,
  offen: AnfrageStatus[],
): Promise<number> {
  return prisma.anfrage.count({
    where: { organizationId, scoutId, deletedAt: null, status: { in: offen } },
  });
}

export async function createAnfrage(
  organizationId: string,
  scoutId: string,
  data: Omit<Prisma.AnfrageCreateInput, "scout" | "organizationId">,
): Promise<Anfrage> {
  return prisma.anfrage.create({
    data: { ...data, organizationId, scout: { connect: { id: scoutId } } },
  });
}

export async function updateAnfrage(id: string, data: Prisma.AnfrageUpdateInput): Promise<Anfrage> {
  return prisma.anfrage.update({ where: { id }, data });
}

/**
 * Statuswechsel nur, wenn der Status noch der erwartete ist. Gibt `false`
 * zurück, wenn sich inzwischen etwas geändert hat.
 */
export async function statusWechseln(
  id: string,
  von: AnfrageStatus[],
  data: Prisma.AnfrageUpdateManyMutationInput,
): Promise<boolean> {
  const r = await prisma.anfrage.updateMany({
    where: { id, deletedAt: null, status: { in: von } },
    data,
  });
  return r.count === 1;
}

export async function addAnfrageDatei(
  anfrageId: string,
  data: { art: string; name: string; pfad: string; mimeType: string; groesseBytes: number },
): Promise<AnfrageDatei> {
  return prisma.anfrageDatei.create({ data: { ...data, anfrageId } });
}

export async function listAnfrageDateien(
  anfrageId: string,
  arten: string[],
): Promise<AnfrageDatei[]> {
  return prisma.anfrageDatei.findMany({ where: { anfrageId, art: { in: arten } } });
}

export async function deleteAnfrageDateien(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await prisma.anfrageDatei.deleteMany({ where: { id: { in: ids } } });
}

/** Für die Solarwerkstatt: alle eingereichten Anfragen, älteste zuerst. */
export async function listNeueAnfragen(
  organizationId: string,
  take = 50,
): Promise<AnfrageMitDateien[]> {
  return prisma.anfrage.findMany({
    where: { organizationId, deletedAt: null, status: "NEU" },
    include: MIT_DATEIEN,
    orderBy: { createdAt: "asc" },
    take,
  });
}

export async function findAnfrageFuerWerkstatt(
  organizationId: string,
  id: string,
): Promise<AnfrageMitDateien | null> {
  return prisma.anfrage.findFirst({
    where: { organizationId, deletedAt: null, id },
    include: MIT_DATEIEN,
  });
}
