"use client";

/**
 * Nur für Admins: Schlüssel für die Solarwerkstatt erzeugen. Er wird
 * einmal angezeigt; gespeichert ist nur sein Hash.
 */

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { werkstattSchluesselErzeugenAction } from "@/features/anfragen/actions/werkstatt-schluessel-erzeugen";

export function WerkstattSchluesselKarte({ vorhanden }: { vorhanden: boolean }) {
  const [schluessel, setSchluessel] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [kopiert, setKopiert] = useState(false);
  const [laeuft, starten] = useTransition();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg text-forest-green">
          Verbindung zur Solarwerkstatt
        </CardTitle>
        <CardDescription>
          {vorhanden
            ? "Ein Schlüssel ist eingerichtet. Ein neuer ersetzt ihn sofort."
            : "Noch kein Schlüssel eingerichtet. Ohne ihn holt die Solarwerkstatt keine Anfragen ab."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {schluessel ? (
          <>
            <p className="text-sm">Nur jetzt sichtbar. Trage ihn nach der Anleitung im Dorf ein.</p>
            <code className="block break-all rounded-md bg-muted p-3 font-mono text-xs">
              {schluessel}
            </code>
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(schluessel);
                  setKopiert(true);
                } catch {
                  setKopiert(false);
                }
              }}
            >
              {kopiert ? "Kopiert" : "Kopieren"}
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            disabled={laeuft}
            onClick={() =>
              starten(async () => {
                setFehler(null);
                const r = await werkstattSchluesselErzeugenAction();
                if (r.ok) setSchluessel(r.schluessel);
                else setFehler(r.meldung);
              })
            }
          >
            {vorhanden ? "Neuen Schlüssel erzeugen" : "Schlüssel erzeugen"}
          </Button>
        )}
        {fehler && (
          <p role="alert" className="text-sm text-destructive">
            {fehler}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
