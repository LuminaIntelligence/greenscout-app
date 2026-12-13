import { describe, expect, it } from "vitest";

import { anfrageSchema, feldfehler } from "@/features/anfragen/schemas/anfrage-schema";
import { dachkartenAus, dachkartenFuerDb } from "@/features/anfragen/schemas/dachkarten-schema";
import {
  anzeigename,
  dateityp,
  downloadHeader,
  liegtInnerhalb,
} from "@/features/anfragen/services/dateien";
import { abschlussSchema, korrekturSchema } from "@/features/anfragen/services/werkstatt-api";
import {
  schluesselErzeugen,
  schluesselPasst,
} from "@/features/anfragen/services/werkstatt-schluessel";
import { ansehbar, ergebnisZeilen, korrigiertAm } from "@/features/anfragen/utils/anzeige";

const PFLICHT = {
  objektName: "Rathaus Musterstadt",
  strasse: "Marktplatz 1",
  plz: "12345",
  ort: "Musterstadt",
  flaechenart: "DACH",
};

describe("anfrageSchema", () => {
  it("nimmt eine Anfrage nur mit Pflichtfeldern an", () => {
    const r = anfrageSchema.safeParse(PFLICHT);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.volleinspeisung).toBe(false);
      expect(r.data.verbrauchKwhJahr).toBeUndefined();
    }
  });

  it("liest deutsche Zahlen mit Tausenderpunkt und Komma", () => {
    const r = anfrageSchema.safeParse({
      ...PFLICHT,
      verbrauchKwhJahr: "420.000",
      strompreisCt: "28,5",
      pachtEurProKwp: "100",
      volleinspeisung: "on",
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.verbrauchKwhJahr).toBe(420000);
      expect(r.data.strompreisCt).toBe(28.5);
      expect(r.data.volleinspeisung).toBe(true);
    }
  });

  it("macht aus leeren Feldern undefined", () => {
    const r = anfrageSchema.safeParse({ ...PFLICHT, crmNummer: "  ", branche: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.crmNummer).toBeUndefined();
      expect(r.data.branche).toBeUndefined();
    }
  });

  it("lehnt falsche PLZ, Fläche, CRM-Nummer und Zahlen ab", () => {
    const r = anfrageSchema.safeParse({
      ...PFLICHT,
      plz: "123",
      flaechenart: "MOND",
      crmNummer: "SL-12",
      strompreisCt: "viel",
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const felder = r.error.issues.map((i) => i.path.join("."));
      expect(felder).toEqual(
        expect.arrayContaining(["plz", "flaechenart", "crmNummer", "strompreisCt"]),
      );
    }
  });

  it("verlangt Objekt, Adresse und Art der Fläche", () => {
    const r = anfrageSchema.safeParse({});
    expect(r.success).toBe(false);
    if (!r.success) {
      const felder = r.error.issues.map((i) => i.path.join("."));
      expect(felder).toEqual(
        expect.arrayContaining(["objektName", "strasse", "plz", "ort", "flaechenart"]),
      );
    }
  });
});

describe("dateityp", () => {
  it("erkennt PDF, PNG und JPEG am Inhalt", () => {
    expect(dateityp(new TextEncoder().encode("%PDF-1.7"))?.mime).toBe("application/pdf");
    expect(dateityp(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.mime).toBe(
      "image/png",
    );
    expect(dateityp(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
  });

  it("lehnt andere Dateien ab, auch mit passender Endung", () => {
    expect(dateityp(new TextEncoder().encode("<html>"))).toBeNull();
    expect(dateityp(new TextEncoder().encode("PK\u0003\u0004"))).toBeNull();
    expect(dateityp(new Uint8Array())).toBeNull();
  });
});

describe("Korrektur einer fertigen Anfrage", () => {
  it("verlangt Kennzahlen im Format des Abschlusses", () => {
    expect(korrekturSchema.safeParse({ zahlen: { anlageKwp: 259.9 } }).success).toBe(true);
    expect(korrekturSchema.safeParse({ zahlen: { kontakt: "x@y.de" } }).success).toBe(false);
    expect(korrekturSchema.safeParse({}).success).toBe(false);
  });

  it("liest das Korrekturdatum aus dem Ergebnis", () => {
    expect(korrigiertAm({ anlageKwp: 1, korrigiertAm: "2026-12-12T21:50:00.000Z" })).toEqual(
      new Date("2026-12-12T21:50:00.000Z"),
    );
    expect(korrigiertAm({ anlageKwp: 1 })).toBeNull();
    expect(korrigiertAm({ korrigiertAm: "kein Datum" })).toBeNull();
    expect(korrigiertAm({ korrigiertAm: 5 })).toBeNull();
    expect(korrigiertAm(null)).toBeNull();
  });
});

describe("Ansehen im Browser", () => {
  it("lässt nur PDFs und Bilder ansehen", () => {
    expect(ansehbar("application/pdf")).toBe(true);
    expect(ansehbar("image/png")).toBe(true);
    expect(ansehbar("image/jpeg")).toBe(true);
    expect(ansehbar("text/html")).toBe(false);
    expect(ansehbar("image/svg+xml")).toBe(false);
  });

  it("liefert ansehbare Dateien mit ?ansehen inline, sonst als Download", () => {
    expect(downloadHeader("Studie.pdf", "application/pdf", 9)["Content-Disposition"]).toMatch(
      /^attachment;/,
    );
    const inline = downloadHeader("Studie.pdf", "application/pdf", 9, true);
    expect(inline["Content-Disposition"]).toMatch(/^inline; filename="Studie.pdf"/);
    expect(inline["X-Content-Type-Options"]).toBe("nosniff");
    expect(downloadHeader("x.zip", "application/zip", 9, true)["Content-Disposition"]).toMatch(
      /^attachment;/,
    );
  });
});

describe("Dateinamen und Pfade", () => {
  it("entfernt Pfade und Steuerzeichen aus Anzeigenamen", () => {
    expect(anzeigename("C:\\fotos\\dach.jpg", "x")).toBe("dach.jpg");
    expect(anzeigename('../../"etc"/passwd\u0000', "x")).toBe("passwd");
    expect(anzeigename("", "Datei.pdf")).toBe("Datei.pdf");
    expect(anzeigename("a".repeat(300), "x")).toHaveLength(120);
  });

  it("erkennt Pfade außerhalb des Ordners", () => {
    expect(liegtInnerhalb("/data/uploads/anfragen/a/b.pdf", "/data/uploads/anfragen")).toBe(true);
    expect(liegtInnerhalb("/data/uploads/anfragen/../geheim", "/data/uploads/anfragen")).toBe(
      false,
    );
    expect(liegtInnerhalb("/data/uploads/anfragen-x/b.pdf", "/data/uploads/anfragen")).toBe(false);
  });
});

describe("Schlüssel der Solarwerkstatt", () => {
  it("passt nur der erzeugte Schlüssel", () => {
    const { schluessel, hash } = schluesselErzeugen();
    expect(schluessel).toMatch(/^gsw_[0-9a-f]{64}$/);
    expect(schluesselPasst(schluessel, hash)).toBe(true);
    expect(schluesselPasst(schluesselErzeugen().schluessel, hash)).toBe(false);
  });

  it("lehnt fehlende oder falsch geformte Schlüssel ab", () => {
    const { hash } = schluesselErzeugen();
    expect(schluesselPasst(null, hash)).toBe(false);
    expect(schluesselPasst("gsw_kurz", hash)).toBe(false);
    expect(schluesselPasst(hash, hash)).toBe(false);
    expect(schluesselPasst(schluesselErzeugen().schluessel, null)).toBe(false);
  });
});

describe("Abschluss durch die Solarwerkstatt", () => {
  it("nimmt FERTIG mit Zahlen an", () => {
    const r = abschlussSchema.safeParse({
      status: "FERTIG",
      zahlen: { anlageKwp: 312, ertragKwhJahr: 291400, eigenverbrauchProzent: 58 },
    });
    expect(r.success).toBe(true);
  });

  it("lehnt unbekannte Status und Felder ab", () => {
    expect(abschlussSchema.safeParse({ status: "NEU" }).success).toBe(false);
    expect(
      abschlussSchema.safeParse({ status: "FERTIG", zahlen: { kontakt: "x@y.de" } }).success,
    ).toBe(false);
    expect(
      abschlussSchema.safeParse({ status: "FERTIG", zahlen: { eigenverbrauchProzent: 140 } })
        .success,
    ).toBe(false);
  });
});

describe("ergebnisZeilen", () => {
  it("zeigt nur vorhandene Kennzahlen, deutsch formatiert", () => {
    const z = ergebnisZeilen({ anlageKwp: 312, ertragKwhJahr: 291400 });
    expect(z.map((x) => x.wert)).toEqual(["312,0 kWp", "291.400 kWh"]);
    expect(ergebnisZeilen(null)).toEqual([]);
  });
});

describe("Dachkarten in der Anfrage (Flächen-Assistent Stufe A)", () => {
  it("ohne Dachkarten ist die Liste leer", () => {
    const r = anfrageSchema.safeParse({ ...PFLICHT, dachkarten: "" });
    expect(r.success && r.data.dachkarten).toEqual([]);
  });

  it("liest die Liste aus dem versteckten Feld, Glas ohne Angabe trägt keine Module", () => {
    const r = anfrageSchema.safeParse({
      ...PFLICHT,
      dachkarten: JSON.stringify([
        { name: "Glasdach Hof", art: "glas", quelle: "Exposé, S. 5", traglastKgM2: "" },
        { name: "Halle B", art: "flach", belegung: "leicht", traglastKgM2: "15,5" },
      ]),
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.dachkarten[0]).toMatchObject({
      art: "glas",
      belegung: "keine",
      quelle: "Exposé, S. 5",
    });
    expect(r.data.dachkarten[0]?.traglastKgM2).toBeUndefined();
    expect(r.data.dachkarten[1]).toMatchObject({ belegung: "leicht", traglastKgM2: 15.5 });
    expect(dachkartenFuerDb(r.data.dachkarten)[0]).toEqual({
      name: "Glasdach Hof",
      art: "glas",
      belegung: "keine",
      traglastKgM2: null,
      quelle: "Exposé, S. 5",
      notiz: null,
    });
  });

  it("lehnt Dächer ohne Namen, unbekannte Arten und kaputtes JSON ab", () => {
    for (const roh of [
      JSON.stringify([{ name: " ", art: "flach" }]),
      JSON.stringify([{ name: "A", art: "stroh" }]),
      "{kaputt",
    ]) {
      const r = anfrageSchema.safeParse({ ...PFLICHT, dachkarten: roh });
      expect(r.success).toBe(false);
      if (!r.success) expect(Object.keys(feldfehler(r.error))[0]).toMatch(/^dachkarten/);
    }
  });

  it("dachkartenAus übergeht, was nicht passt", () => {
    expect(dachkartenAus(null)).toEqual([]);
    expect(
      dachkartenAus([
        {
          name: "Halle",
          art: "flach",
          belegung: "normal",
          traglastKgM2: null,
          quelle: null,
          notiz: null,
        },
        { name: "", art: "flach" },
      ]),
    ).toHaveLength(1);
  });
});
