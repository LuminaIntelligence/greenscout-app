import { Download, Eye } from "lucide-react";
import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/features/anfragen/components/status-badge";
import { ZurueckziehenButton } from "@/features/anfragen/components/zurueckziehen-button";
import {
  DATEI_ART_TEXT,
  anfrageNummer,
  dachArtText,
  dachBelegungText,
  flaechenartText,
} from "@/features/anfragen/constants";
import { dachkartenAus } from "@/features/anfragen/schemas/dachkarten-schema";
import {
  ansehbar,
  datumText,
  ergebnisZeilen,
  korrigiertAm,
  zahlText,
} from "@/features/anfragen/utils/anzeige";
import type { AnfrageMitDateien } from "@/lib/repositories/anfrage.repository";

const STAND_TEXT: Record<string, string> = {
  NEU: "Wir haben deine Anfrage erhalten und prüfen sie bald.",
  IN_BEARBEITUNG: "Wir rechnen gerade. Sobald die Studie fertig ist, findest du sie hier.",
  ZURUECKGEZOGEN: "Du hast diese Anfrage zurückgezogen.",
};

function Angabe({ label, wert }: { label: string; wert?: string | null }) {
  if (!wert) return null;
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">{wert}</dd>
    </div>
  );
}

export function AnfrageDetail({
  a,
  eigene,
  admin,
}: {
  a: AnfrageMitDateien;
  eigene: boolean;
  admin: boolean;
}) {
  const korrektur = korrigiertAm(a.ergebnis);
  const ergebnisDateien = a.status === "FERTIG" ? a.dateien.filter((d) => d.art !== "FOTO") : [];
  const fotos = a.dateien.filter((d) => d.art === "FOTO");
  const zeilen = a.status === "FERTIG" ? ergebnisZeilen(a.ergebnis) : [];
  const daecher = dachkartenAus(a.dachkarten);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/anfragen"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Zurück zu den Anfragen
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 break-words font-heading text-3xl text-forest-green">
            {a.objektName}
          </h1>
          <StatusBadge status={a.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {anfrageNummer(a.nummer)}, eingereicht am {datumText(a.createdAt)}
          {admin && !eigene ? ` von ${a.scout.firstName} ${a.scout.lastName}` : ""}
        </p>
      </div>

      {STAND_TEXT[a.status] && <p className="text-sm">{STAND_TEXT[a.status]}</p>}

      {a.status === "RUECKFRAGE" && (
        <Alert>
          <AlertTitle>Wir haben eine Rückfrage</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{a.rueckmeldung}</AlertDescription>
          {eigene && (
            <Button asChild className="mt-3">
              <Link href={`/anfragen/${a.id}/ergaenzen`}>Angaben ergänzen</Link>
            </Button>
          )}
        </Alert>
      )}

      {a.status === "NICHT_UMSETZBAR" && (
        <Alert>
          <AlertTitle>Diese Fläche ist leider nicht geeignet</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{a.rueckmeldung}</AlertDescription>
        </Alert>
      )}

      {a.status === "FERTIG" && (
        <section
          aria-labelledby="ergebnis"
          className="space-y-4 rounded-lg border border-border bg-muted p-6"
        >
          <h2 id="ergebnis" className="font-heading text-xl text-forest-green">
            Deine Studie ist fertig
          </h2>
          {korrektur && (
            <p className="text-sm text-forest-green">
              Studie korrigiert am {datumText(korrektur)}. Die Dateien unten sind der neue Stand.
            </p>
          )}
          {zeilen.length > 0 && (
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {zeilen.map((z) => (
                <div key={z.label} className="min-w-0">
                  <dt className="text-xs text-forest-green">{z.label}</dt>
                  <dd className="font-heading text-lg tabular-nums text-forest-green">{z.wert}</dd>
                </div>
              ))}
            </dl>
          )}
          {a.rueckmeldung && <p className="whitespace-pre-line text-sm">{a.rueckmeldung}</p>}
          <ul className="flex flex-wrap gap-3">
            {ergebnisDateien.map((d) => {
              const text = DATEI_ART_TEXT[d.art] ?? d.name;
              const pfad = `/api/anfragen/${a.id}/dateien/${d.id}`;
              return (
                <li key={d.id} className="flex items-center gap-1">
                  <Button asChild variant={d.art === "STUDIE" ? "default" : "outline"}>
                    <a href={pfad}>
                      <Download className="size-4" aria-hidden="true" />
                      {text}
                    </a>
                  </Button>
                  {ansehbar(d.mimeType) && (
                    <Button asChild variant="ghost" size="icon">
                      <a
                        href={`${pfad}?ansehen=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${text} ansehen`}
                        title={`${text} ansehen`}
                      >
                        <Eye className="size-4" aria-hidden="true" />
                      </a>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="angaben" className="space-y-4 rounded-lg border border-border p-6">
        <h2 id="angaben" className="font-heading text-xl text-forest-green">
          Deine Angaben
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Angabe label="Adresse" wert={`${a.strasse}, ${a.plz} ${a.ort}`} />
          <Angabe label="Art der Fläche" wert={flaechenartText(a.flaechenart)} />
          <Angabe label="Flurstück" wert={a.flurstueck} />
          <Angabe label="CRM-Nummer" wert={a.crmNummer} />
          <Angabe
            label="Stromverbrauch im Jahr"
            wert={a.verbrauchKwhJahr ? `${a.verbrauchKwhJahr.toLocaleString("de-DE")} kWh` : null}
          />
          <Angabe
            label="Strompreis"
            wert={a.strompreisCt ? `${zahlText(a.strompreisCt, 2)} ct/kWh` : null}
          />
          <Angabe label="Branche" wert={a.branche} />
          <Angabe label="Mitarbeitende" wert={zahlText(a.mitarbeitende)} />
          <Angabe label="Volleinspeisung" wert={a.volleinspeisung ? "ja" : null} />
          <Angabe
            label="Pacht je kWp"
            wert={a.pachtEurProKwp ? `${zahlText(a.pachtEurProKwp, 2)} €` : null}
          />
          <Angabe label="Laufzeit" wert={a.laufzeitJahre ? `${a.laufzeitJahre} Jahre` : null} />
          <Angabe label="Ansprechpartner" wert={a.ansprechpartner} />
          <Angabe label="Terminvorschläge" wert={a.terminvorschlaege} />
        </dl>
        {daecher.length > 0 && (
          <div>
            <h3 className="text-xs text-muted-foreground">Dächer</h3>
            <ul className="mt-1 space-y-1 text-sm">
              {daecher.map((k, i) => (
                <li key={i} className="break-words">
                  {[
                    k.name,
                    dachArtText(k.art),
                    dachBelegungText(k.belegung),
                    k.traglastKgM2 ? `${zahlText(k.traglastKgM2, 1)} kg/m²` : null,
                    k.quelle ? `laut ${k.quelle}` : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  {k.notiz ? `. ${k.notiz}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
        {a.anmerkungen && (
          <div>
            <p className="text-xs text-muted-foreground">Hinweise</p>
            <p className="whitespace-pre-line break-words text-sm">{a.anmerkungen}</p>
          </div>
        )}
        {fotos.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground">Fotos und Pläne</p>
            <ul className="mt-1 space-y-1 text-sm">
              {fotos.map((d) => (
                <li key={d.id} className="min-w-0 truncate">
                  <a
                    href={`/api/anfragen/${a.id}/dateien/${d.id}`}
                    className="text-link underline-offset-4 hover:underline"
                  >
                    {d.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {eigene && (a.status === "NEU" || a.status === "RUECKFRAGE") && (
        <ZurueckziehenButton anfrageId={a.id} />
      )}
    </div>
  );
}
