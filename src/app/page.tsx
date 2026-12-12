import { redirect } from "next/navigation";

/**
 * Startseite: nach der Anmeldung geht es direkt zu den Anfragen
 * (Scout-Portal, 2026-12-12). Die frühere UI-Testseite der Bausteine
 * ist entfallen; die Bausteine liegen unverändert in `src/components/ui`.
 */
export default function Home(): never {
  redirect("/anfragen");
}
