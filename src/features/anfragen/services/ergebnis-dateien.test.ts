import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ergebnisDateiErsetzen,
  ergebnisDateiPruefen,
  ergebnisDateienEntfernen,
  istErgebnisArt,
} from "@/features/anfragen/services/ergebnis-dateien";

const repo = vi.hoisted(() => ({
  listAnfrageDateien: vi.fn(),
  addAnfrageDatei: vi.fn(),
  deleteAnfrageDateien: vi.fn(),
}));
const platte = vi.hoisted(() => ({ dateiSpeichern: vi.fn(), dateiLoeschen: vi.fn() }));

vi.mock("@/lib/repositories/anfrage.repository", () => repo);
vi.mock("@/features/anfragen/services/dateien", async (original) => ({
  ...(await original<typeof import("@/features/anfragen/services/dateien")>()),
  ...platte,
}));

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const datei = (bytes: Uint8Array<ArrayBuffer>, name = "x") => new File([bytes], name);

beforeEach(() => vi.clearAllMocks());

describe("Ergebnisdateien prüfen", () => {
  it("kennt nur Studie, Bericht und Dachbild", () => {
    expect(istErgebnisArt("STUDIE")).toBe(true);
    expect(istErgebnisArt("FOTO")).toBe(false);
    expect(istErgebnisArt(3)).toBe(false);
  });

  it("nimmt ein PDF als Studie und ein PNG als Dachbild", async () => {
    const studie = await ergebnisDateiPruefen("STUDIE", datei(PDF));
    expect(studie.ok && studie.datei.typ.mime).toBe("application/pdf");
    const bild = await ergebnisDateiPruefen("DACHBILD", datei(PNG));
    expect(bild.ok && bild.datei.art).toBe("DACHBILD");
  });

  it("lehnt falsche Art, fehlende Datei und falschen Typ ab", async () => {
    expect(await ergebnisDateiPruefen("FOTO", datei(PDF))).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(await ergebnisDateiPruefen("STUDIE", "text")).toMatchObject({ ok: false, status: 400 });
    expect(await ergebnisDateiPruefen("STUDIE", datei(new Uint8Array()))).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(await ergebnisDateiPruefen("STUDIE", datei(PNG))).toMatchObject({
      ok: false,
      status: 415,
    });
  });

  it("lehnt Dateien über 10 MB ab", async () => {
    const gross = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "gross.pdf");
    expect(await ergebnisDateiPruefen("STUDIE", gross)).toMatchObject({ ok: false, status: 413 });
  });
});

describe("Ergebnisdateien ersetzen", () => {
  it("speichert die neue Datei und entfernt die alte derselben Art", async () => {
    repo.listAnfrageDateien.mockResolvedValue([{ id: "alt", pfad: "anfragen/a1/alt.pdf" }]);
    platte.dateiSpeichern.mockResolvedValue("anfragen/a1/neu.pdf");
    repo.addAnfrageDatei.mockResolvedValue({ id: "neu" });
    const geprueft = await ergebnisDateiPruefen("STUDIE", datei(PDF));
    if (!geprueft.ok) throw new Error("Prüfung");

    expect(await ergebnisDateiErsetzen("a1", "Rathaus", geprueft.datei)).toBe("neu");
    expect(repo.addAnfrageDatei).toHaveBeenCalledWith(
      "a1",
      expect.objectContaining({ art: "STUDIE", name: "Machbarkeitsstudie Rathaus.pdf" }),
    );
    expect(repo.deleteAnfrageDateien).toHaveBeenCalledWith(["alt"]);
    expect(platte.dateiLoeschen).toHaveBeenCalledWith("anfragen/a1/alt.pdf");
  });

  it("entfernt Arten ohne neue Datei, bei keiner Art nichts", async () => {
    repo.listAnfrageDateien.mockResolvedValue([{ id: "b", pfad: "anfragen/a1/b.png" }]);
    await ergebnisDateienEntfernen("a1", ["DACHBILD"]);
    expect(repo.listAnfrageDateien).toHaveBeenCalledWith("a1", ["DACHBILD"]);
    expect(repo.deleteAnfrageDateien).toHaveBeenCalledWith(["b"]);

    vi.clearAllMocks();
    await ergebnisDateienEntfernen("a1", []);
    expect(repo.listAnfrageDateien).not.toHaveBeenCalled();
  });
});
