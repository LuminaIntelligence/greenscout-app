/**
 * Dev-Vorschau des Scout-Portals mit erfundenen Daten (nur
 * NODE_ENV=development; in Production notFound()). Dient der Sichtprüfung
 * ohne Datenbank, wie /dev/slides.
 */

import { notFound } from "next/navigation";

import { AnfrageDetail } from "@/features/anfragen/components/anfrage-detail";
import { AnfrageForm } from "@/features/anfragen/components/anfrage-form";
import { AnfragenListe, type AnfrageZeile } from "@/features/anfragen/components/anfragen-liste";
import type { AnfrageMitDateien } from "@/lib/repositories/anfrage.repository";

export const dynamic = "force-dynamic";

const scout = { firstName: "Scout", lastName: "Beispiel" };
const tag = (d: number) => new Date(Date.UTC(2026, 11, d, 9, 0));

const ZEILEN: AnfrageZeile[] = [
  {
    id: "a7",
    nummer: 7,
    objektName: "Muster Logistik GmbH",
    flaechenart: "HALLE",
    ort: "Musterstadt",
    createdAt: tag(12),
    status: "FERTIG",
    scout,
  },
  {
    id: "a8",
    nummer: 8,
    objektName: "Autohaus Beispiel mit einem sehr langen Firmennamen GmbH & Co. KG",
    flaechenart: "DACH",
    ort: "Beispielhausen an der Weinstraße",
    createdAt: tag(11),
    status: "IN_BEARBEITUNG",
    scout,
  },
  {
    id: "a6",
    nummer: 6,
    objektName: "Hof Testdorf",
    flaechenart: "FREIFLAECHE",
    ort: "Testdorf",
    createdAt: tag(9),
    status: "RUECKFRAGE",
    scout,
  },
  {
    id: "a5",
    nummer: 5,
    objektName: "Parkplatz Nordort",
    flaechenart: "PARKPLATZ",
    ort: "Nordort",
    createdAt: tag(5),
    status: "NICHT_UMSETZBAR",
    scout,
  },
];

const DETAIL = {
  id: "a7",
  nummer: 7,
  scoutId: "s1",
  scout,
  status: "FERTIG",
  crmNummer: "412",
  objektName: "Muster Logistik GmbH",
  strasse: "Musterweg 5",
  plz: "12345",
  ort: "Musterstadt",
  flurstueck: null,
  flaechenart: "HALLE",
  verbrauchKwhJahr: 420000,
  strompreisCt: { toString: () => "28" },
  branche: "Logistik",
  mitarbeitende: 85,
  volleinspeisung: false,
  pachtEurProKwp: { toString: () => "100" },
  laufzeitJahre: 20,
  ansprechpartner: "Scout Beispiel",
  terminvorschlaege: "Di 15.12. 10 Uhr",
  anmerkungen: "Halle 2 hat ein neues Dach (2023), Halle 1 eher nicht.",
  dachkarten: [
    {
      name: "Glasdach Innenhof",
      art: "glas",
      belegung: "keine",
      traglastKgM2: null,
      quelle: "Exposé, Seite 5",
      notiz: null,
    },
    {
      name: "Halle 1",
      art: "flach",
      belegung: "leicht",
      traglastKgM2: 15,
      quelle: "Statik 1998",
      notiz: "Trapezblech",
    },
  ],
  rueckmeldung: "Gerechnet nur für Halle 2, wie gewünscht.",
  ergebnis: {
    anlageKwp: 312,
    ertragKwhJahr: 291400,
    eigenverbrauchProzent: 58,
    ersparnisEurJahr: 47300,
    pachtEur: 31300,
  },
  abgeholtAm: tag(12),
  fertigAm: tag(12),
  dateien: [
    {
      id: "d1",
      anfrageId: "a7",
      art: "STUDIE",
      name: "Machbarkeitsstudie.pdf",
      pfad: "",
      mimeType: "application/pdf",
      groesseBytes: 1,
      createdAt: tag(12),
    },
    {
      id: "d2",
      anfrageId: "a7",
      art: "BERICHT",
      name: "Simulationsbericht.pdf",
      pfad: "",
      mimeType: "application/pdf",
      groesseBytes: 1,
      createdAt: tag(12),
    },
    {
      id: "d3",
      anfrageId: "a7",
      art: "DACHBILD",
      name: "Dachbild.png",
      pfad: "",
      mimeType: "image/png",
      groesseBytes: 1,
      createdAt: tag(12),
    },
    {
      id: "d4",
      anfrageId: "a7",
      art: "FOTO",
      name: "Halle-2-Sueden.jpg",
      pfad: "",
      mimeType: "image/jpeg",
      groesseBytes: 1,
      createdAt: tag(12),
    },
  ],
  deletedAt: null,
  organizationId: "greenscout",
  createdAt: tag(12),
  updatedAt: tag(12),
} as unknown as AnfrageMitDateien;

export default function PortalVorschau() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="container mx-auto space-y-16 p-6">
      <div className="mx-auto max-w-5xl space-y-8">
        <AnfragenListe anfragen={ZEILEN} admin={false} />
      </div>
      <div className="mx-auto max-w-5xl space-y-8">
        <AnfragenListe anfragen={[]} admin={false} />
      </div>
      <AnfrageDetail a={DETAIL} eigene admin={false} />
      <div className="mx-auto max-w-3xl rounded-lg border border-border bg-card p-6">
        <AnfrageForm
          vorbelegung={{
            ansprechpartner: "Scout Beispiel",
            dachkarten: [
              {
                name: "Glasdach Innenhof",
                art: "glas",
                belegung: "keine",
                traglast: "",
                quelle: "Exposé, Seite 5",
                notiz: "",
              },
            ],
          }}
        />
      </div>
    </main>
  );
}
