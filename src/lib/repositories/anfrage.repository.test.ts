import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => {
  const anfrage = {
    findMany: vi.fn().mockResolvedValue([]),
    findFirst: vi.fn().mockResolvedValue(null),
    count: vi.fn().mockResolvedValue(0),
    create: vi.fn().mockResolvedValue({ id: "a1" }),
    update: vi.fn().mockResolvedValue({ id: "a1" }),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
  };
  const anfrageDatei = {
    create: vi.fn().mockResolvedValue({ id: "d1" }),
    findMany: vi.fn().mockResolvedValue([]),
    deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
  };
  return { prisma: { anfrage, anfrageDatei } };
});

import { prisma } from "@/lib/db";

import {
  addAnfrageDatei,
  countOffeneAnfragen,
  createAnfrage,
  deleteAnfrageDateien,
  findAnfrage,
  findAnfrageFuerWerkstatt,
  listAnfrageDateien,
  listAnfragen,
  listNeueAnfragen,
  statusWechseln,
  updateAnfrage,
} from "./anfrage.repository";

const ORG = "greenscout";
const SCOUT = { id: "scout-1", role: "BERATER" as const };
const ADMIN = { id: "admin-1", role: "ADMIN" as const };

beforeEach(() => vi.clearAllMocks());

describe("anfrage.repository", () => {
  it("ein Scout sieht nur seine Anfragen, ein Admin alle", async () => {
    await listAnfragen(ORG, SCOUT);
    expect(vi.mocked(prisma.anfrage.findMany).mock.calls[0]?.[0]?.where).toEqual({
      organizationId: ORG,
      deletedAt: null,
      scoutId: "scout-1",
    });
    await listAnfragen(ORG, ADMIN);
    expect(vi.mocked(prisma.anfrage.findMany).mock.calls[1]?.[0]?.where).toEqual({
      organizationId: ORG,
      deletedAt: null,
    });
  });

  it("findAnfrage filtert nach Betrachter und ID", async () => {
    await findAnfrage(ORG, SCOUT, "a1");
    expect(vi.mocked(prisma.anfrage.findFirst).mock.calls[0]?.[0]?.where).toMatchObject({
      id: "a1",
      scoutId: "scout-1",
    });
  });

  it("zählt offene Anfragen eines Scouts", async () => {
    await countOffeneAnfragen(ORG, "scout-1", ["NEU"]);
    expect(prisma.anfrage.count).toHaveBeenCalledWith({
      where: { organizationId: ORG, scoutId: "scout-1", deletedAt: null, status: { in: ["NEU"] } },
    });
  });

  it("legt eine Anfrage für den Scout an", async () => {
    await createAnfrage(ORG, "scout-1", {
      objektName: "X",
      strasse: "S",
      plz: "12345",
      ort: "O",
      flaechenart: "DACH",
    });
    expect(vi.mocked(prisma.anfrage.create).mock.calls[0]?.[0]?.data).toMatchObject({
      organizationId: ORG,
      scout: { connect: { id: "scout-1" } },
    });
  });

  it("updateAnfrage ändert per ID", async () => {
    await updateAnfrage("a1", { rueckmeldung: "x" });
    expect(prisma.anfrage.update).toHaveBeenCalledWith({
      where: { id: "a1" },
      data: { rueckmeldung: "x" },
    });
  });

  it("statusWechseln nur aus dem erwarteten Status", async () => {
    expect(await statusWechseln("a1", ["NEU"], { status: "IN_BEARBEITUNG" })).toBe(true);
    vi.mocked(prisma.anfrage.updateMany).mockResolvedValueOnce({ count: 0 });
    expect(await statusWechseln("a1", ["NEU"], { status: "IN_BEARBEITUNG" })).toBe(false);
  });

  it("Dateien anlegen, auflisten und löschen", async () => {
    await addAnfrageDatei("a1", {
      art: "FOTO",
      name: "x.png",
      pfad: "p",
      mimeType: "image/png",
      groesseBytes: 3,
    });
    expect(vi.mocked(prisma.anfrageDatei.create).mock.calls[0]?.[0]?.data).toMatchObject({
      anfrageId: "a1",
    });
    await listAnfrageDateien("a1", ["STUDIE"]);
    expect(prisma.anfrageDatei.findMany).toHaveBeenCalledWith({
      where: { anfrageId: "a1", art: { in: ["STUDIE"] } },
    });
    await deleteAnfrageDateien([]);
    expect(prisma.anfrageDatei.deleteMany).not.toHaveBeenCalled();
    await deleteAnfrageDateien(["d1"]);
    expect(prisma.anfrageDatei.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["d1"] } } });
  });

  it("für die Werkstatt: nur neue, älteste zuerst", async () => {
    await listNeueAnfragen(ORG);
    expect(vi.mocked(prisma.anfrage.findMany).mock.calls[0]?.[0]).toMatchObject({
      where: { organizationId: ORG, deletedAt: null, status: "NEU" },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
    await findAnfrageFuerWerkstatt(ORG, "a1");
    expect(vi.mocked(prisma.anfrage.findFirst).mock.calls[0]?.[0]?.where).toEqual({
      organizationId: ORG,
      deletedAt: null,
      id: "a1",
    });
  });
});
