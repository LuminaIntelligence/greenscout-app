import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/features/anfragen/components/status-badge";
import {
  anfrageNummer,
  flaechenartText,
  type AnfrageStatusWert,
} from "@/features/anfragen/constants";
import { datumText } from "@/features/anfragen/utils/anzeige";

export interface AnfrageZeile {
  id: string;
  nummer: number;
  objektName: string;
  flaechenart: string;
  ort: string;
  createdAt: Date;
  status: AnfrageStatusWert;
  scout: { firstName: string; lastName: string };
}

/** Kopf, Tabelle oder leerer Zustand der Seite „Meine Anfragen“. */
export function AnfragenListe({ anfragen, admin }: { anfragen: AnfrageZeile[]; admin: boolean }) {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl text-forest-green">
            {admin ? "Alle Anfragen" : "Meine Anfragen"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Hier siehst du den Stand deiner Anfragen und lädst fertige Studien herunter.
          </p>
        </div>
        <Button asChild>
          <Link href="/anfragen/neu">Neue Studie anfordern</Link>
        </Button>
      </div>

      {anfragen.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center">
          <p className="font-heading text-lg text-forest-green">Noch keine Anfrage</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Trag die Adresse einer Fläche ein. Wir prüfen sie und schicken dir eine
            Machbarkeitsstudie.
          </p>
          <Button asChild className="mt-4">
            <Link href="/anfragen/neu">Erste Studie anfordern</Link>
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Anfrage</TableHead>
                <TableHead>Objekt</TableHead>
                <TableHead className="hidden sm:table-cell">Ort</TableHead>
                {admin && <TableHead className="hidden md:table-cell">Von</TableHead>}
                <TableHead className="hidden sm:table-cell">Eingereicht</TableHead>
                <TableHead>Stand</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {anfragen.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap">
                    <Link
                      href={`/anfragen/${a.id}`}
                      className="focus-visible:ring-3 focus-visible:ring-ring/50 font-medium text-forest-green underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none"
                    >
                      {anfrageNummer(a.nummer)}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[16rem] truncate" title={a.objektName}>
                    {a.objektName}
                    <span className="block text-xs text-muted-foreground">
                      {flaechenartText(a.flaechenart)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden max-w-[10rem] truncate sm:table-cell" title={a.ort}>
                    {a.ort}
                  </TableCell>
                  {admin && (
                    <TableCell className="hidden max-w-[10rem] truncate md:table-cell">
                      {a.scout.firstName} {a.scout.lastName}
                    </TableCell>
                  )}
                  <TableCell className="hidden whitespace-nowrap tabular-nums sm:table-cell">
                    {datumText(a.createdAt)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={a.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
