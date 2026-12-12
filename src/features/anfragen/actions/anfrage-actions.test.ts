import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/repositories/anfrage.repository", () => ({
  addAnfrageDatei: vi.fn().mockResolvedValue(undefined),
  countOffeneAnfragen: vi.fn(),
  createAnfrage: vi.fn(),
  findAnfrage: vi.fn(),
  statusWechseln: vi.fn(),
}));

vi.mock("@/lib/repositories/audit-log.repository", () => ({
  createAuditEntry: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/anfragen/services/dateien", async (original) => ({
  ...(await original<typeof import("@/features/anfragen/services/dateien")>()),
  dateiSpeichern: vi.fn().mockResolvedValue("anfragen/a1/x.png"),
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) =>
      name === "x-forwarded-for" ? "203.0.113.7, 10.0.0.1" : name === "user-agent" ? "Test" : null,
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { auth } from "@/lib/auth";
import {
  addAnfrageDatei,
  countOffeneAnfragen,
  createAnfrage,
  findAnfrage,
  statusWechseln,
} from "@/lib/repositories/anfrage.repository";
import { createAuditEntry } from "@/lib/repositories/audit-log.repository";

import { anfrageErgaenzenAction, anfrageStellenAction } from "./anfrage-speichern";
import { anfrageZurueckziehenAction } from "./anfrage-zurueckziehen";

const mockedAuth = vi.mocked(auth) as unknown as ReturnType<typeof vi.fn<() => Promise<unknown>>>;

const SESSION = {
  user: { id: "scout-1", role: "BERATER" as const, organizationId: "greenscout" },
  expires: "2099-01-01T00:00:00.000Z",
};

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

function formular(extra: Record<string, string> = {}, dateien: File[] = []): FormData {
  const f = new FormData();
  const felder = {
    objektName: "Muster Logistik GmbH",
    strasse: "Musterweg 5",
    plz: "12345",
    ort: "Musterstadt",
    flaechenart: "HALLE",
    ...extra,
  };
  for (const [k, v] of Object.entries(felder)) f.set(k, v);
  for (const d of dateien) f.append("dateien", d);
  return f;
}

const ANFRAGE = {
  id: "a1",
  scoutId: "scout-1",
  status: "RUECKFRAGE",
  dateien: [{ art: "FOTO" }, { art: "STUDIE" }],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mockedAuth.mockResolvedValue(SESSION);
  vi.mocked(countOffeneAnfragen).mockResolvedValue(0);
  vi.mocked(createAnfrage).mockResolvedValue({ id: "a1" } as never);
  vi.mocked(findAnfrage).mockResolvedValue(ANFRAGE as never);
  vi.mocked(statusWechseln).mockResolvedValue(true);
});

describe("anfrageStellenAction", () => {
  it("verlangt eine Anmeldung", async () => {
    mockedAuth.mockResolvedValue(null);
    expect(await anfrageStellenAction(null, formular())).toMatchObject({ ok: false });
    expect(createAnfrage).not.toHaveBeenCalled();
  });

  it("meldet Feldfehler", async () => {
    const r = await anfrageStellenAction(null, formular({ plz: "12" }));
    expect(r).toMatchObject({ ok: false, meldung: "Bitte prüfe die markierten Felder." });
    expect(r && !r.ok && r.feldfehler?.plz).toBeTruthy();
  });

  it("begrenzt offene Anfragen je Scout", async () => {
    vi.mocked(countOffeneAnfragen).mockResolvedValue(10);
    const r = await anfrageStellenAction(null, formular());
    expect(r).toMatchObject({ ok: false });
    expect(r && !r.ok && r.meldung).toContain("10 offene Anfragen");
  });

  it("speichert Anfrage, Foto und Protokoll", async () => {
    const r = await anfrageStellenAction(
      null,
      formular({}, [new File([PNG], "Halle.png", { type: "image/png" })]),
    );
    expect(r).toEqual({ ok: true, anfrageId: "a1" });
    expect(createAnfrage).toHaveBeenCalledWith(
      "greenscout",
      "scout-1",
      expect.objectContaining({ objektName: "Muster Logistik GmbH", crmNummer: null }),
    );
    expect(addAnfrageDatei).toHaveBeenCalledWith(
      "a1",
      expect.objectContaining({ art: "FOTO", name: "Halle.png", mimeType: "image/png" }),
    );
    expect(createAuditEntry).toHaveBeenCalledWith(
      "greenscout",
      expect.objectContaining({ action: "CREATE", ipAddress: "203.0.113.7", userAgent: "Test" }),
    );
  });

  it("lehnt Dateien ab, die kein Bild oder PDF sind", async () => {
    const r = await anfrageStellenAction(
      null,
      formular({}, [new File(["<html>"], "boese.pdf", { type: "application/pdf" })]),
    );
    expect(r).toMatchObject({
      ok: false,
      feldfehler: { dateien: expect.stringContaining("kein PDF") },
    });
    expect(createAnfrage).not.toHaveBeenCalled();
  });

  it("lehnt zu viele Dateien ab", async () => {
    const viele = Array.from({ length: 6 }, (_, i) => new File([PNG], `${i}.png`));
    const r = await anfrageStellenAction(null, formular({}, viele));
    expect(r && !r.ok && r.meldung).toContain("Höchstens 5 Dateien");
  });

  it("lehnt zu große Dateien ab", async () => {
    const gross = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "gross.png");
    const r = await anfrageStellenAction(null, formular({}, [gross]));
    expect(r && !r.ok && r.meldung).toContain("größer als 10 MB");
  });

  it("lehnt zu viel zusammen ab", async () => {
    const halb = () => {
      const b = new Uint8Array(6 * 1024 * 1024);
      b.set(PNG);
      return new File([b], "teil.png");
    };
    const r = await anfrageStellenAction(null, formular({}, [halb(), halb()]));
    expect(r && !r.ok && r.meldung).toContain("zusammen");
  });

  it("meldet einen Fehler beim Speichern verständlich", async () => {
    vi.mocked(createAnfrage).mockRejectedValue(new Error("DB down"));
    const r = await anfrageStellenAction(null, formular());
    expect(r && !r.ok && r.meldung).toContain("nicht geklappt");
  });
});

describe("anfrageErgaenzenAction", () => {
  const ergaenzt = (extra: Record<string, string> = {}, dateien: File[] = []) =>
    formular({ anfrageId: "a1", anmerkungen: "Halle 2", ...extra }, dateien);

  it("verlangt eine Anmeldung", async () => {
    mockedAuth.mockResolvedValue(null);
    expect(await anfrageErgaenzenAction(null, ergaenzt())).toMatchObject({ ok: false });
  });

  it("braucht eine Anfrage-ID", async () => {
    expect(await anfrageErgaenzenAction(null, formular())).toMatchObject({
      ok: false,
      meldung: "Anfrage nicht gefunden.",
    });
  });

  it("nur die eigene Anfrage", async () => {
    vi.mocked(findAnfrage).mockResolvedValue({ ...ANFRAGE, scoutId: "anderer" } as never);
    expect(await anfrageErgaenzenAction(null, ergaenzt())).toMatchObject({
      meldung: "Anfrage nicht gefunden.",
    });
  });

  it("nur nach einer Rückfrage", async () => {
    vi.mocked(findAnfrage).mockResolvedValue({ ...ANFRAGE, status: "NEU" } as never);
    expect(await anfrageErgaenzenAction(null, ergaenzt())).toMatchObject({
      meldung: expect.stringContaining("nicht geändert"),
    });
  });

  it("meldet Feldfehler", async () => {
    expect(await anfrageErgaenzenAction(null, ergaenzt({ objektName: "" }))).toMatchObject({
      meldung: "Bitte prüfe die markierten Felder.",
    });
  });

  it("zählt vorhandene Fotos mit", async () => {
    const fuenf = Array.from({ length: 5 }, (_, i) => new File([PNG], `${i}.png`));
    expect(await anfrageErgaenzenAction(null, ergaenzt({}, fuenf))).toMatchObject({
      feldfehler: { dateien: expect.stringContaining("Höchstens") },
    });
  });

  it("setzt die Anfrage wieder auf NEU", async () => {
    const r = await anfrageErgaenzenAction(null, ergaenzt({}, [new File([PNG], "neu.png")]));
    expect(r).toEqual({ ok: true, anfrageId: "a1" });
    expect(statusWechseln).toHaveBeenCalledWith(
      "a1",
      ["RUECKFRAGE"],
      expect.objectContaining({ status: "NEU", anmerkungen: "Halle 2" }),
    );
    expect(addAnfrageDatei).toHaveBeenCalledTimes(1);
  });

  it("merkt, wenn sich der Status inzwischen geändert hat", async () => {
    vi.mocked(statusWechseln).mockResolvedValue(false);
    expect(await anfrageErgaenzenAction(null, ergaenzt())).toMatchObject({ ok: false });
    expect(createAuditEntry).not.toHaveBeenCalled();
  });

  it("meldet einen Fehler beim Speichern verständlich", async () => {
    vi.mocked(statusWechseln).mockRejectedValue(new Error("DB down"));
    const r = await anfrageErgaenzenAction(null, ergaenzt());
    expect(r && !r.ok && r.meldung).toContain("nicht geklappt");
  });
});

describe("anfrageZurueckziehenAction", () => {
  it("verlangt eine Anmeldung", async () => {
    mockedAuth.mockResolvedValue(null);
    expect(await anfrageZurueckziehenAction("a1")).toMatchObject({ ok: false });
  });

  it("nur die eigene Anfrage", async () => {
    vi.mocked(findAnfrage).mockResolvedValue(null);
    expect(await anfrageZurueckziehenAction("a1")).toEqual({
      ok: false,
      meldung: "Anfrage nicht gefunden.",
    });
  });

  it("nicht mehr, wenn schon gerechnet wird", async () => {
    vi.mocked(statusWechseln).mockResolvedValue(false);
    expect(await anfrageZurueckziehenAction("a1")).toMatchObject({
      meldung: expect.stringContaining("schon bearbeitet"),
    });
  });

  it("zieht zurück und protokolliert", async () => {
    expect(await anfrageZurueckziehenAction("a1")).toEqual({ ok: true });
    expect(statusWechseln).toHaveBeenCalledWith("a1", ["NEU", "RUECKFRAGE"], {
      status: "ZURUECKGEZOGEN",
    });
    expect(createAuditEntry).toHaveBeenCalledWith(
      "greenscout",
      expect.objectContaining({ changeSet: { status: ["RUECKFRAGE", "ZURUECKGEZOGEN"] } }),
    );
  });
});
