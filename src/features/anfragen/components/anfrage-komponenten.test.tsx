import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const router = { refresh: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

vi.mock("@/features/anfragen/actions/anfrage-speichern", () => ({
  anfrageStellenAction: vi.fn(),
  anfrageErgaenzenAction: vi.fn(),
}));
vi.mock("@/features/anfragen/actions/anfrage-zurueckziehen", () => ({
  anfrageZurueckziehenAction: vi.fn(),
}));
vi.mock("@/features/anfragen/actions/werkstatt-schluessel-erzeugen", () => ({
  werkstattSchluesselErzeugenAction: vi.fn(),
}));
vi.mock("@/features/anfragen/services/werkstatt-schluessel", () => ({
  werkstattBerechtigt: vi.fn(),
}));

import { anfrageStellenAction } from "@/features/anfragen/actions/anfrage-speichern";
import { anfrageZurueckziehenAction } from "@/features/anfragen/actions/anfrage-zurueckziehen";
import { werkstattSchluesselErzeugenAction } from "@/features/anfragen/actions/werkstatt-schluessel-erzeugen";
import { werkstattBerechtigt } from "@/features/anfragen/services/werkstatt-schluessel";
import { fuerWerkstatt, ohneSchluessel } from "@/features/anfragen/services/werkstatt-api";
import { anfrageNummer, flaechenartText } from "@/features/anfragen/constants";
import { vorbelegungAus, zahlText } from "@/features/anfragen/utils/anzeige";
import type { AnfrageMitDateien } from "@/lib/repositories/anfrage.repository";

import { AnfrageDetail } from "./anfrage-detail";
import { AnfrageForm } from "./anfrage-form";
import { AnfragenListe } from "./anfragen-liste";
import { WerkstattSchluesselKarte } from "./werkstatt-schluessel-karte";

const dezimal = (n: number) => ({ toString: () => String(n) });

function anfrage(extra: Partial<Record<keyof AnfrageMitDateien, unknown>> = {}): AnfrageMitDateien {
  return {
    id: "a1",
    nummer: 7,
    organizationId: "greenscout",
    scoutId: "scout-1",
    status: "NEU",
    crmNummer: "412",
    objektName: "Muster Logistik GmbH",
    strasse: "Musterweg 5",
    plz: "12345",
    ort: "Musterstadt",
    flurstueck: "Flur 3, 17/2",
    flaechenart: "HALLE",
    verbrauchKwhJahr: 420000,
    strompreisCt: dezimal(28.5),
    branche: "Logistik",
    mitarbeitende: 85,
    volleinspeisung: true,
    pachtEurProKwp: dezimal(100),
    laufzeitJahre: 20,
    ansprechpartner: "Erika Beispiel",
    terminvorschlaege: "Di vormittags",
    anmerkungen: "Halle 2",
    rueckmeldung: null,
    ergebnis: null,
    createdAt: new Date("2026-12-10T09:00:00Z"),
    updatedAt: new Date("2026-12-10T09:00:00Z"),
    abgeholtAm: null,
    deletedAt: null,
    scout: { firstName: "Max", lastName: "Scout" },
    dateien: [
      { id: "f1", art: "FOTO", name: "Halle.png", mimeType: "image/png", groesseBytes: 3 },
      { id: "s1", art: "STUDIE", name: "Studie.pdf", mimeType: "application/pdf", groesseBytes: 9 },
      {
        id: "b1",
        art: "BERICHT",
        name: "Bericht.pdf",
        mimeType: "application/pdf",
        groesseBytes: 9,
      },
    ],
    ...extra,
  } as unknown as AnfrageMitDateien;
}

beforeEach(() => vi.clearAllMocks());

describe("AnfrageDetail", () => {
  it("zeigt die Angaben und die Fotos, aber keine Ergebnisse vor FERTIG", () => {
    render(<AnfrageDetail a={anfrage()} eigene admin={false} />);
    expect(screen.getByRole("heading", { name: "Muster Logistik GmbH" })).toBeInTheDocument();
    expect(screen.getByText("Musterweg 5, 12345 Musterstadt")).toBeInTheDocument();
    expect(screen.getByText("28,5 ct/kWh")).toBeInTheDocument();
    expect(screen.getByText("20 Jahre")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Halle.png" })).toHaveAttribute(
      "href",
      "/api/anfragen/a1/dateien/f1",
    );
    expect(screen.queryByText("Deine Studie ist fertig")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anfrage zurückziehen" })).toBeInTheDocument();
  });

  it("FERTIG: Kennzahlen und Downloads", () => {
    render(
      <AnfrageDetail
        a={anfrage({
          status: "FERTIG",
          rueckmeldung: "Nur Halle 2 gerechnet.",
          ergebnis: { anlageKwp: 312.84, pachtEur: 31300 },
        })}
        eigene
        admin={false}
      />,
    );
    expect(screen.getByText("Deine Studie ist fertig")).toBeInTheDocument();
    expect(screen.getByText("312,8 kWp")).toBeInTheDocument();
    expect(screen.getByText("Pacht, einmalig")).toBeInTheDocument();
    expect(screen.getByText("Nur Halle 2 gerechnet.")).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Machbarkeitsstudie|Simulationsbericht/ }),
    ).toHaveLength(4);
    const auge = screen.getByRole("link", { name: "Machbarkeitsstudie ansehen" });
    expect(auge).toHaveAttribute("href", "/api/anfragen/a1/dateien/s1?ansehen=1");
    expect(auge).toHaveAttribute("target", "_blank");
    expect(auge).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.queryByRole("button", { name: "Anfrage zurückziehen" })).not.toBeInTheDocument();
  });

  it("FERTIG nach Korrektur: Hinweis mit Datum", () => {
    render(
      <AnfrageDetail
        a={anfrage({
          status: "FERTIG",
          ergebnis: { anlageKwp: 259.9, korrigiertAm: "2026-12-12T21:50:00.000Z" },
        })}
        eigene
        admin={false}
      />,
    );
    expect(screen.getByText(/Studie korrigiert am 12\.12\.2026/)).toBeInTheDocument();
  });

  it("RUECKFRAGE: Frage und Link zum Ergänzen", () => {
    render(
      <AnfrageDetail
        a={anfrage({ status: "RUECKFRAGE", rueckmeldung: "Welche Halle?" })}
        eigene
        admin={false}
      />,
    );
    expect(screen.getByText("Welche Halle?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Angaben ergänzen" })).toHaveAttribute(
      "href",
      "/anfragen/a1/ergaenzen",
    );
  });

  it("NICHT_UMSETZBAR und Admin-Ansicht einer fremden Anfrage", () => {
    render(
      <AnfrageDetail
        a={anfrage({
          status: "NICHT_UMSETZBAR",
          rueckmeldung: "Zu stark verschattet.",
          volleinspeisung: false,
          strompreisCt: null,
          pachtEurProKwp: null,
          verbrauchKwhJahr: null,
          laufzeitJahre: null,
          anmerkungen: null,
          dateien: [],
        })}
        eigene={false}
        admin
      />,
    );
    expect(screen.getByText("Zu stark verschattet.")).toBeInTheDocument();
    expect(screen.getByText(/von Max Scout/)).toBeInTheDocument();
    expect(screen.queryByText("Volleinspeisung")).not.toBeInTheDocument();
  });
});

describe("ZurueckziehenButton", () => {
  it("zieht nach Bestätigung zurück oder zeigt den Fehler", async () => {
    vi.mocked(anfrageZurueckziehenAction).mockResolvedValueOnce({
      ok: false,
      meldung: "Schon in Arbeit.",
    });
    render(<AnfrageDetail a={anfrage()} eigene admin={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Anfrage zurückziehen" }));
    fireEvent.click(await screen.findByRole("button", { name: "Zurückziehen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Schon in Arbeit.");

    vi.mocked(anfrageZurueckziehenAction).mockResolvedValueOnce({ ok: true });
    fireEvent.click(screen.getByRole("button", { name: "Anfrage zurückziehen" }));
    fireEvent.click(await screen.findByRole("button", { name: "Zurückziehen" }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
  });
});

describe("AnfragenListe", () => {
  it("leerer Zustand", () => {
    render(<AnfragenListe anfragen={[]} admin={false} />);
    expect(screen.getByRole("heading", { name: "Meine Anfragen" })).toBeInTheDocument();
    expect(screen.getByText("Noch keine Anfrage")).toBeInTheDocument();
  });

  it("Tabelle für Admins mit Spalte „Von“", () => {
    render(
      <AnfragenListe
        admin
        anfragen={[
          {
            id: "a1",
            nummer: 7,
            objektName: "Muster Logistik GmbH",
            flaechenart: "HALLE",
            ort: "Musterstadt",
            createdAt: new Date("2026-12-10T09:00:00Z"),
            status: "FERTIG",
            scout: { firstName: "Max", lastName: "Scout" },
          },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Alle Anfragen" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Von" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "A-0007" })).toHaveAttribute("href", "/anfragen/a1");
  });
});

describe("AnfrageForm", () => {
  it("neue Anfrage: Pflichtfelder und Hinweis zur Pacht", () => {
    render(<AnfrageForm vorbelegung={{}} />);
    expect(screen.getByLabelText(/Objekt oder Firma/)).toBeInTheDocument();
    expect(screen.getByLabelText("Pacht je kWp, einmalig (€)")).toBeInTheDocument();
    expect(document.querySelector('input[name="anfrageId"]')).toBeNull();
  });

  it("ergänzen: vorbelegt und mit Anfrage-ID", () => {
    const v = vorbelegungAus(anfrage());
    render(<AnfrageForm vorbelegung={v} anfrageId="a1" vorhandeneFotos={2} />);
    expect(document.querySelector('input[name="anfrageId"]')).toHaveValue("a1");
    expect(screen.getByDisplayValue("Muster Logistik GmbH")).toBeInTheDocument();
    expect(screen.getByDisplayValue("28,5")).toBeInTheDocument();
  });
});

describe("AnfrageForm bei einem Fehler", () => {
  it("behält alle Eingaben, wenn der Server etwas bemängelt", async () => {
    vi.mocked(anfrageStellenAction).mockResolvedValue({
      ok: false,
      meldung: "Bitte prüfe die markierten Felder.",
      feldfehler: { plz: "Bitte eine fünfstellige PLZ eintragen." },
    });
    const { container } = render(<AnfrageForm vorbelegung={{}} />);
    fireEvent.change(screen.getByLabelText(/Objekt oder Firma/), {
      target: { value: "Muster Logistik GmbH" },
    });
    fireEvent.change(screen.getByLabelText("Pacht je kWp, einmalig (€)"), {
      target: { value: "120" },
    });
    const form = container.querySelector("form");
    if (!form) throw new Error("kein Formular");
    fireEvent.submit(form);
    expect(await screen.findByText("Bitte prüfe die markierten Felder.")).toBeInTheDocument();
    expect(anfrageStellenAction).toHaveBeenCalledTimes(1);
    const gesendet = vi.mocked(anfrageStellenAction).mock.calls[0]?.[1];
    expect(gesendet?.get("objektName")).toBe("Muster Logistik GmbH");
    expect(screen.getByLabelText(/Objekt oder Firma/)).toHaveValue("Muster Logistik GmbH");
    expect(screen.getByLabelText("Pacht je kWp, einmalig (€)")).toHaveValue("120");
  });
});

describe("WerkstattSchluesselKarte", () => {
  it("zeigt den neuen Schlüssel einmal und kopiert ihn", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    vi.mocked(werkstattSchluesselErzeugenAction).mockResolvedValue({
      ok: true,
      schluessel: "gsw_test",
    });
    render(<WerkstattSchluesselKarte vorhanden={false} />);
    expect(screen.getByText(/Noch kein Schlüssel/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Schlüssel erzeugen" }));
    expect(await screen.findByText("gsw_test")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kopieren" }));
    expect(await screen.findByRole("button", { name: "Kopiert" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("gsw_test");
  });

  it("zeigt einen Fehler", async () => {
    vi.mocked(werkstattSchluesselErzeugenAction).mockResolvedValue({
      ok: false,
      meldung: "Nur für Admins.",
    });
    render(<WerkstattSchluesselKarte vorhanden />);
    fireEvent.click(screen.getByRole("button", { name: "Neuen Schlüssel erzeugen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nur für Admins.");
  });
});

describe("Hilfen", () => {
  it("zahlText und Konstanten", () => {
    expect(zahlText(null)).toBeUndefined();
    expect(zahlText(dezimal(Number.NaN))).toBeUndefined();
    expect(zahlText(1234.567, 2)).toBe("1234,57");
    expect(anfrageNummer(7)).toBe("A-0007");
    expect(flaechenartText("HALLE")).toBeTruthy();
    expect(flaechenartText("UNBEKANNT")).toBe("UNBEKANNT");
  });

  it("vorbelegungAus lässt leere Felder weg", () => {
    const v = vorbelegungAus(
      anfrage({ crmNummer: null, flurstueck: null, strompreisCt: null, branche: null }),
    );
    expect(v.crmNummer).toBeUndefined();
    expect(v.strompreisCt).toBeUndefined();
    expect(v.pachtEurProKwp).toBe("100");
  });

  it("fuerWerkstatt gibt keine Scout-Daten und nur Fotos weiter", () => {
    const w = fuerWerkstatt(anfrage({ pachtEurProKwp: null }));
    expect(w).not.toHaveProperty("scout");
    expect(w.strompreis_ct).toBe(28.5);
    expect(w.pacht_eur_kwp).toBeNull();
    expect(w.dateien).toEqual([{ id: "f1", name: "Halle.png", typ: "image/png", groesse: 3 }]);
  });

  it("ohneSchluessel: 401 ohne gültigen Schlüssel", async () => {
    vi.mocked(werkstattBerechtigt).mockResolvedValueOnce(false);
    expect((await ohneSchluessel(new Request("http://x")))?.status).toBe(401);
    vi.mocked(werkstattBerechtigt).mockResolvedValueOnce(true);
    expect(await ohneSchluessel(new Request("http://x"))).toBeNull();
  });
});

describe("Dachkarten (Flächen-Assistent Stufe A)", () => {
  const karten = [
    {
      name: "Glasdach Hof",
      art: "glas",
      belegung: "keine",
      traglastKgM2: null,
      quelle: "Exposé, S. 5",
      notiz: null,
    },
    {
      name: "Halle B",
      art: "flach",
      belegung: "leicht",
      traglastKgM2: 15,
      quelle: null,
      notiz: "saniert 2015",
    },
  ];

  it("die Maske legt Dächer an, Glas trägt keine Module, das versteckte Feld enthält die Liste", () => {
    const { container } = render(<AnfrageForm vorbelegung={{}} />);
    const feld = () => container.querySelector<HTMLInputElement>('input[name="dachkarten"]');
    expect(feld()?.value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Dach hinzufügen" }));
    fireEvent.change(screen.getByLabelText("Name des Dachs"), {
      target: { value: "Glasdach Hof" },
    });
    fireEvent.change(screen.getByLabelText("Art"), { target: { value: "glas" } });
    expect(screen.getByLabelText<HTMLSelectElement>("Was das Dach trägt").value).toBe("keine");
    expect(JSON.parse(feld()?.value ?? "[]")).toEqual([
      expect.objectContaining({ name: "Glasdach Hof", art: "glas", belegung: "keine" }),
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Dach entfernen" }));
    expect(feld()?.value).toBe("");
  });

  it("Ergänzen übernimmt gespeicherte Dächer", () => {
    const v = vorbelegungAus(anfrage({ dachkarten: karten }));
    expect(v.dachkarten).toHaveLength(2);
    expect(v.dachkarten?.[1]).toMatchObject({ belegung: "leicht", traglast: "15" });
    render(<AnfrageForm vorbelegung={v} anfrageId="a1" />);
    expect(screen.getAllByLabelText("Name des Dachs")).toHaveLength(2);
  });

  it("die Ansicht zeigt die Dächer, die Werkstatt bekommt sie in ihrem Format", () => {
    render(<AnfrageDetail a={anfrage({ dachkarten: karten })} eigene admin={false} />);
    expect(
      screen.getByText(/Glasdach Hof, Glasdach, keine Module, laut Exposé, S\. 5/),
    ).toBeTruthy();
    expect(screen.getByText(/Halle B, Flachdach, nur Leichtbaumodule, 15 kg\/m²/)).toBeTruthy();
    const w = fuerWerkstatt(anfrage({ dachkarten: karten }));
    expect(w.dachkarten).toEqual([
      {
        name: "Glasdach Hof",
        art: "glas",
        belegung: "keine",
        traglast_kg_m2: null,
        quelle: "Exposé, S. 5",
        notiz: null,
      },
      {
        name: "Halle B",
        art: "flach",
        belegung: "leicht",
        traglast_kg_m2: 15,
        quelle: null,
        notiz: "saniert 2015",
      },
    ]);
    expect(fuerWerkstatt(anfrage()).dachkarten).toEqual([]);
  });
});
