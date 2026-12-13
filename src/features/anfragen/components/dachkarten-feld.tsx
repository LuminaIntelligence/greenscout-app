"use client";

/**
 * Dachkarten in der Anfrage-Maske (Flächen-Assistent, Stufe A).
 *
 * Freiwillig. Für Objekte mit mehreren Dächern, Glasdächern oder Dächern,
 * die nur Leichtbaumodule tragen. Die Liste geht als JSON in einem
 * versteckten Feld mit; geprüft wird sie auf dem Server
 * (dachkarten-schema.ts).
 */

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DACH_ARTEN, DACH_BELEGUNGEN, MAX_DACHKARTEN } from "@/features/anfragen/constants";

export interface DachkarteEntwurf {
  name: string;
  art: string;
  belegung: string;
  traglast: string;
  quelle: string;
  notiz: string;
}

const SELECT_KLASSEN =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

const LEER: DachkarteEntwurf = {
  name: "",
  art: "flach",
  belegung: "normal",
  traglast: "",
  quelle: "",
  notiz: "",
};

export function DachkartenFeld({
  vorher,
  fehler,
}: {
  vorher: DachkarteEntwurf[];
  fehler?: string;
}) {
  const [karten, setKarten] = useState<DachkarteEntwurf[]>(vorher);
  const basis = useId();

  const aendern = (i: number, teil: Partial<DachkarteEntwurf>) =>
    setKarten((alt) =>
      alt.map((k, j) => {
        if (j !== i) return k;
        const neu = { ...k, ...teil };
        // Glas trägt keine Module, solange der Scout nichts anderes wählt
        if (teil.art === "glas") neu.belegung = "keine";
        return neu;
      }),
    );

  const json = JSON.stringify(
    karten.map((k) => ({
      name: k.name,
      art: k.art,
      belegung: k.belegung,
      traglastKgM2: k.traglast,
      quelle: k.quelle,
      notiz: k.notiz,
    })),
  );

  return (
    <div className="space-y-3 sm:col-span-2">
      <input type="hidden" name="dachkarten" value={karten.length ? json : ""} />
      {karten.length > 0 && (
        <ol className="space-y-3">
          {karten.map((k, i) => {
            const id = `${basis}-${i}`;
            return (
              <li key={i} className="space-y-3 rounded-lg border border-border p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1.5 sm:col-span-2">
                    <Label htmlFor={`${id}-name`}>Name des Dachs</Label>
                    <Input
                      id={`${id}-name`}
                      value={k.name}
                      placeholder="zum Beispiel Halle B oder Glasdach Innenhof"
                      onChange={(e) => aendern(i, { name: e.target.value })}
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor={`${id}-art`}>Art</Label>
                    <select
                      id={`${id}-art`}
                      value={k.art}
                      className={SELECT_KLASSEN}
                      onChange={(e) => aendern(i, { art: e.target.value })}
                    >
                      {DACH_ARTEN.map((a) => (
                        <option key={a.value} value={a.value}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor={`${id}-belegung`}>Was das Dach trägt</Label>
                    <select
                      id={`${id}-belegung`}
                      value={k.belegung}
                      className={SELECT_KLASSEN}
                      onChange={(e) => aendern(i, { belegung: e.target.value })}
                    >
                      {DACH_BELEGUNGEN.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor={`${id}-traglast`}>Traglast (kg/m²)</Label>
                    <Input
                      id={`${id}-traglast`}
                      value={k.traglast}
                      inputMode="decimal"
                      placeholder="falls bekannt"
                      onChange={(e) => aendern(i, { traglast: e.target.value })}
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor={`${id}-quelle`}>Woher die Angabe kommt</Label>
                    <Input
                      id={`${id}-quelle`}
                      value={k.quelle}
                      placeholder="zum Beispiel Exposé, Seite 5"
                      onChange={(e) => aendern(i, { quelle: e.target.value })}
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5 sm:col-span-2">
                    <Label htmlFor={`${id}-notiz`}>Notiz</Label>
                    <Input
                      id={`${id}-notiz`}
                      value={k.notiz}
                      placeholder="zum Beispiel: Dach 2015 saniert"
                      onChange={(e) => aendern(i, { notiz: e.target.value })}
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setKarten((alt) => alt.filter((_, j) => j !== i))}
                >
                  Dach entfernen
                </Button>
              </li>
            );
          })}
        </ol>
      )}
      {fehler && <p className="text-xs text-destructive">{fehler}</p>}
      <Button
        type="button"
        variant="outline"
        disabled={karten.length >= MAX_DACHKARTEN}
        onClick={() => setKarten((alt) => [...alt, { ...LEER }])}
      >
        Dach hinzufügen
      </Button>
    </div>
  );
}
