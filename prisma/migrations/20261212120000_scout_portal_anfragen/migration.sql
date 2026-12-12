-- CreateEnum
CREATE TYPE "AnfrageStatus" AS ENUM ('NEU', 'IN_BEARBEITUNG', 'RUECKFRAGE', 'FERTIG', 'NICHT_UMSETZBAR', 'ZURUECKGEZOGEN');

-- CreateTable
CREATE TABLE "Anfrage" (
    "id" TEXT NOT NULL,
    "nummer" SERIAL NOT NULL,
    "scout_id" TEXT NOT NULL,
    "status" "AnfrageStatus" NOT NULL DEFAULT 'NEU',
    "crm_nummer" TEXT,
    "objekt_name" TEXT NOT NULL,
    "strasse" TEXT NOT NULL,
    "plz" TEXT NOT NULL,
    "ort" TEXT NOT NULL,
    "flurstueck" TEXT,
    "flaechenart" TEXT NOT NULL,
    "verbrauch_kwh_jahr" INTEGER,
    "strompreis_ct" DECIMAL(6,2),
    "branche" TEXT,
    "mitarbeitende" INTEGER,
    "volleinspeisung" BOOLEAN NOT NULL DEFAULT false,
    "pacht_eur_pro_kwp" DECIMAL(8,2),
    "laufzeit_jahre" INTEGER,
    "ansprechpartner" TEXT,
    "terminvorschlaege" TEXT,
    "anmerkungen" TEXT,
    "rueckmeldung" TEXT,
    "ergebnis" JSONB,
    "abgeholt_am" TIMESTAMP(3),
    "fertig_am" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "organization_id" TEXT NOT NULL DEFAULT 'greenscout',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Anfrage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnfrageDatei" (
    "id" TEXT NOT NULL,
    "anfrage_id" TEXT NOT NULL,
    "art" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pfad" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "groesse_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnfrageDatei_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Anfrage_nummer_key" ON "Anfrage"("nummer");

-- CreateIndex
CREATE INDEX "Anfrage_organization_id_scout_id_deleted_at_idx" ON "Anfrage"("organization_id", "scout_id", "deleted_at");

-- CreateIndex
CREATE INDEX "Anfrage_organization_id_status_idx" ON "Anfrage"("organization_id", "status");

-- CreateIndex
CREATE INDEX "AnfrageDatei_anfrage_id_art_idx" ON "AnfrageDatei"("anfrage_id", "art");

-- AddForeignKey
ALTER TABLE "Anfrage" ADD CONSTRAINT "Anfrage_scout_id_fkey" FOREIGN KEY ("scout_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnfrageDatei" ADD CONSTRAINT "AnfrageDatei_anfrage_id_fkey" FOREIGN KEY ("anfrage_id") REFERENCES "Anfrage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

