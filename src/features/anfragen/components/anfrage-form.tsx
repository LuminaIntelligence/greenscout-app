"use client";

/**
 * Maske „Machbarkeitsstudie anfordern“ für Scouts und Partner.
 *
 * Normales <form> mit Server Action (useActionState), damit Fotos und
 * Pläne ohne zusätzlichen Upload-Schritt mitgehen. Pflicht sind nur Name,
 * Adresse und Art der Fläche.
 */

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useId } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import {
  anfrageErgaenzenAction,
  anfrageStellenAction,
  type AnfrageFormZustand,
} from "@/features/anfragen/actions/anfrage-speichern";
import {
  DachkartenFeld,
  type DachkarteEntwurf,
} from "@/features/anfragen/components/dachkarten-feld";
import { FLAECHENARTEN, MAX_DATEIEN } from "@/features/anfragen/constants";

export interface AnfrageVorbelegung {
  crmNummer?: string;
  objektName?: string;
  strasse?: string;
  plz?: string;
  ort?: string;
  flurstueck?: string;
  flaechenart?: string;
  verbrauchKwhJahr?: string;
  strompreisCt?: string;
  branche?: string;
  mitarbeitende?: string;
  volleinspeisung?: boolean;
  pachtEurProKwp?: string;
  laufzeitJahre?: string;
  ansprechpartner?: string;
  terminvorschlaege?: string;
  anmerkungen?: string;
  dachkarten?: DachkarteEntwurf[];
}

interface Props {
  vorbelegung: AnfrageVorbelegung;
  /** Gesetzt beim Ergänzen nach einer Rückfrage. */
  anfrageId?: string;
  vorhandeneFotos?: number;
}

const SELECT_KLASSEN =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm";

function Feld({
  name,
  label,
  hinweis,
  fehler,
  breit,
  children,
}: {
  name: string;
  label: string;
  hinweis?: string;
  fehler?: string;
  breit?: boolean;
  children: (props: {
    id: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => React.ReactNode;
}) {
  const id = `${useId()}-${name}`;
  const beschreibung = [hinweis ? `${id}-hinweis` : null, fehler ? `${id}-fehler` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cn("min-w-0 space-y-1.5", breit && "sm:col-span-2")}>
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        ...(fehler ? { "aria-invalid": true as const } : {}),
        ...(beschreibung ? { "aria-describedby": beschreibung } : {}),
      })}
      {hinweis && (
        <p id={`${id}-hinweis`} className="text-xs text-muted-foreground">
          {hinweis}
        </p>
      )}
      {fehler && (
        <p id={`${id}-fehler`} className="text-xs text-destructive">
          {fehler}
        </p>
      )}
    </div>
  );
}

function Abschnitt({
  titel,
  text,
  children,
}: {
  titel: string;
  text?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="space-y-4 border-t border-border pt-6 first-of-type:border-t-0 first-of-type:pt-0">
      <div>
        <legend className="font-heading text-lg text-forest-green">{titel}</legend>
        {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function AnfrageForm({ vorbelegung: v, anfrageId, vorhandeneFotos = 0 }: Props) {
  const router = useRouter();
  const action = anfrageId ? anfrageErgaenzenAction : anfrageStellenAction;
  const [zustand, senden, laeuft] = useActionState<AnfrageFormZustand, FormData>(action, null);
  const f = zustand && !zustand.ok ? (zustand.feldfehler ?? {}) : {};

  useEffect(() => {
    if (zustand?.ok) router.push(`/anfragen/${zustand.anfrageId}`);
  }, [zustand, router]);

  const freieFotos = Math.max(0, MAX_DATEIEN - vorhandeneFotos);
  const dachFehler = Object.entries(f).find(([k]) => k.startsWith("dachkarten"));

  return (
    // Absenden über onSubmit statt `action`: Mit `action` setzt React das
    // Formular nach jedem Senden zurück, auch wenn der Server einen Fehler
    // meldet. Dann wären alle Angaben und die gewählten Fotos weg.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        startTransition(() => senden(daten));
      }}
      className="flex flex-col gap-8"
      noValidate
    >
      {anfrageId && <input type="hidden" name="anfrageId" value={anfrageId} />}

      {zustand && !zustand.ok && zustand.meldung && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{zustand.meldung}</AlertDescription>
        </Alert>
      )}

      <Abschnitt titel="Die Fläche" text="Damit finden wir das Gebäude oder Grundstück.">
        <Feld name="objektName" label="Objekt oder Firma" fehler={f.objektName} breit>
          {(p) => (
            <Input
              {...p}
              name="objektName"
              defaultValue={v.objektName}
              autoComplete="organization"
              required
            />
          )}
        </Feld>
        <Feld name="strasse" label="Straße und Hausnummer" fehler={f.strasse} breit>
          {(p) => (
            <Input
              {...p}
              name="strasse"
              defaultValue={v.strasse}
              autoComplete="street-address"
              required
            />
          )}
        </Feld>
        <Feld name="plz" label="PLZ" fehler={f.plz}>
          {(p) => (
            <Input
              {...p}
              name="plz"
              defaultValue={v.plz}
              inputMode="numeric"
              autoComplete="postal-code"
              required
            />
          )}
        </Feld>
        <Feld name="ort" label="Ort" fehler={f.ort}>
          {(p) => (
            <Input {...p} name="ort" defaultValue={v.ort} autoComplete="address-level2" required />
          )}
        </Feld>
        <Feld name="flaechenart" label="Art der Fläche" fehler={f.flaechenart}>
          {(p) => (
            <select
              {...p}
              name="flaechenart"
              defaultValue={v.flaechenart ?? ""}
              className={SELECT_KLASSEN}
              required
            >
              <option value="" disabled>
                Bitte wählen
              </option>
              {FLAECHENARTEN.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          )}
        </Feld>
        <Feld name="flurstueck" label="Flurstück" hinweis="Falls bekannt." fehler={f.flurstueck}>
          {(p) => <Input {...p} name="flurstueck" defaultValue={v.flurstueck} />}
        </Feld>
        <Feld
          name="crmNummer"
          label="CRM-Nummer"
          hinweis="Falls die Fläche schon im GreenScout-CRM steht."
          fehler={f.crmNummer}
        >
          {(p) => <Input {...p} name="crmNummer" defaultValue={v.crmNummer} inputMode="numeric" />}
        </Feld>
      </Abschnitt>

      <Abschnitt
        titel="Mehrere Dächer, Glas oder wenig Traglast"
        text="Freiwillig. Hat das Objekt Glasdächer, Dächer, die nur leichte Module tragen, oder mehrere Dächer mit Angaben aus dem Exposé? Dann je Dach eine Zeile. Wir ordnen sie beim Rechnen auf dem Luftbild zu."
      >
        <DachkartenFeld
          vorher={v.dachkarten ?? []}
          fehler={dachFehler ? `Dächer: ${dachFehler[1]}` : undefined}
        />
      </Abschnitt>

      <Abschnitt
        titel="Verbrauch und Strompreis"
        text="Damit rechnen wir Eigenverbrauch und Ersparnis. Fehlt der Verbrauch, schätzen wir ihn aus Branche und Mitarbeitenden oder aus der Gebäudeart (etwa Rathaus, Schule); passt nichts, rechnen wir ohne Eigenverbrauch. Den Strompreis bitte immer angeben."
      >
        <Feld
          name="verbrauchKwhJahr"
          label="Stromverbrauch im Jahr (kWh)"
          fehler={f.verbrauchKwhJahr}
        >
          {(p) => (
            <Input
              {...p}
              name="verbrauchKwhJahr"
              defaultValue={v.verbrauchKwhJahr}
              inputMode="numeric"
            />
          )}
        </Feld>
        <Feld name="strompreisCt" label="Strompreis heute (Cent je kWh)" fehler={f.strompreisCt}>
          {(p) => (
            <Input {...p} name="strompreisCt" defaultValue={v.strompreisCt} inputMode="decimal" />
          )}
        </Feld>
        <Feld name="branche" label="Branche" fehler={f.branche}>
          {(p) => <Input {...p} name="branche" defaultValue={v.branche} />}
        </Feld>
        <Feld name="mitarbeitende" label="Mitarbeitende" fehler={f.mitarbeitende}>
          {(p) => (
            <Input {...p} name="mitarbeitende" defaultValue={v.mitarbeitende} inputMode="numeric" />
          )}
        </Feld>
        <div className="flex items-start gap-2 sm:col-span-2">
          <input
            id="volleinspeisung"
            type="checkbox"
            name="volleinspeisung"
            defaultChecked={v.volleinspeisung}
            className="focus-visible:ring-3 focus-visible:ring-ring/50 mt-0.5 size-4 rounded border-input accent-plant-green focus-visible:outline-none"
          />
          <Label htmlFor="volleinspeisung" className="font-normal leading-snug">
            Der Strom soll ganz ins Netz gehen (Volleinspeisung, ohne Eigenverbrauch)
          </Label>
        </div>
      </Abschnitt>

      <Abschnitt
        titel="Für die Studie"
        text="Freiwillig. Ohne Angabe gelten 100 € Pacht je kWp (einmalig) und 20 Jahre Laufzeit."
      >
        <Feld name="pachtEurProKwp" label="Pacht je kWp, einmalig (€)" fehler={f.pachtEurProKwp}>
          {(p) => (
            <Input
              {...p}
              name="pachtEurProKwp"
              defaultValue={v.pachtEurProKwp}
              inputMode="decimal"
            />
          )}
        </Feld>
        <Feld name="laufzeitJahre" label="Laufzeit (Jahre)" fehler={f.laufzeitJahre}>
          {(p) => (
            <Input {...p} name="laufzeitJahre" defaultValue={v.laufzeitJahre} inputMode="numeric" />
          )}
        </Feld>
        <Feld
          name="ansprechpartner"
          label="Ansprechpartner in der Studie"
          hinweis="Steht als Berater auf der Studie."
          fehler={f.ansprechpartner}
        >
          {(p) => <Input {...p} name="ansprechpartner" defaultValue={v.ansprechpartner} />}
        </Feld>
        <Feld
          name="terminvorschlaege"
          label="Terminvorschläge"
          hinweis="Zum Beispiel „Di 15.12. 10 Uhr“."
          fehler={f.terminvorschlaege}
        >
          {(p) => <Input {...p} name="terminvorschlaege" defaultValue={v.terminvorschlaege} />}
        </Feld>
      </Abschnitt>

      <Abschnitt titel="Fotos, Pläne und Hinweise" text="Freiwillig. Alles, was beim Prüfen hilft.">
        <Feld
          name="dateien"
          label="Fotos und Pläne"
          hinweis={
            freieFotos > 0
              ? `PDF, JPG oder PNG. Noch ${freieFotos} Dateien, zusammen höchstens 10 MB.`
              : "Es sind schon 5 Dateien angehängt."
          }
          fehler={f.dateien}
          breit
        >
          {(p) => (
            <Input
              {...p}
              type="file"
              name="dateien"
              multiple
              accept="application/pdf,image/png,image/jpeg"
              disabled={freieFotos === 0}
              className="h-auto py-1.5"
            />
          )}
        </Feld>
        <Feld
          name="anmerkungen"
          label="Hinweise für uns"
          hinweis="Bitte keine Telefonnummern oder E-Mail-Adressen von Eigentümern."
          fehler={f.anmerkungen}
          breit
        >
          {(p) => <Textarea {...p} name="anmerkungen" defaultValue={v.anmerkungen} rows={4} />}
        </Feld>
      </Abschnitt>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
        <Button type="submit" disabled={laeuft}>
          {laeuft ? "Wird gesendet…" : anfrageId ? "Ergänzt erneut senden" : "Studie anfordern"}
        </Button>
        <p className="text-sm text-muted-foreground">Die Studie ist für dich kostenlos.</p>
      </div>
    </form>
  );
}
