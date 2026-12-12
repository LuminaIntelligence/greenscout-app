import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import { STATUS_TEXT, type AnfrageStatusWert } from "@/features/anfragen/constants";

const VARIANTE: Record<AnfrageStatusWert, "default" | "secondary" | "outline" | "destructive"> = {
  NEU: "outline",
  IN_BEARBEITUNG: "secondary",
  RUECKFRAGE: "destructive",
  FERTIG: "default",
  NICHT_UMSETZBAR: "outline",
  ZURUECKGEZOGEN: "outline",
};

export function StatusBadge({ status }: { status: AnfrageStatusWert }) {
  return (
    <Badge
      variant={VARIANTE[status]}
      // „Fertig“ in Waldgrün statt Pflanzengrün: weiße Schrift auf
      // Pflanzengrün erreicht nur 3,7:1, auf Waldgrün über 9:1.
      className={cn("whitespace-nowrap", status === "FERTIG" && "bg-forest-green text-white")}
    >
      {STATUS_TEXT[status]}
    </Badge>
  );
}
