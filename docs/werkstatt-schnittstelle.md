# Schnittstelle für die Solarwerkstatt

Über diese Routen holt die GreenScout-Solarwerkstatt eingereichte Anfragen ab und lädt Studie und Bericht zurück. Der Scout sieht davon nur den Stand seiner Anfrage.

## Schlüssel

Jede Anfrage braucht den Header `x-werkstatt-key: gsw_<64 Hex-Zeichen>`.

- Ein Admin erzeugt den Schlüssel auf `/anfragen` mit **Schlüssel erzeugen**. Er wird nur einmal angezeigt. Gespeichert ist nur sein SHA-256.
- Ein neuer Schlüssel ersetzt den alten sofort.
- Fehlt der Schlüssel oder stimmt er nicht, antwortet jede Route mit `401`.

## Ablauf

1. `GET /api/werkstatt/anfragen`: Liefert bis zu 50 Anfragen im Stand `NEU`, älteste zuerst.
2. `POST /api/werkstatt/anfragen/<id>/abgeholt`: Setzt den Stand von `NEU` auf `IN_BEARBEITUNG`. Ein zweiter Aufruf liefert `200` ohne Änderung. Wurde die Anfrage inzwischen zurückgezogen, kommt `409`.
3. `GET /api/werkstatt/anfragen/<id>/dateien/<dateiId>`: Lädt ein Foto oder einen Plan des Scouts.
4. `POST /api/werkstatt/anfragen/<id>/datei` mit `multipart/form-data`:
   - Felder `art` (`STUDIE`, `BERICHT` oder `DACHBILD`) und `datei`;
   - Studie und Bericht als PDF, das Dachbild als PNG oder JPG;
   - höchstens 10 MB je Datei;
   - eine neue Datei derselben Art ersetzt die alte;
   - nur im Stand `IN_BEARBEITUNG`.
5. `POST /api/werkstatt/anfragen/<id>/abschluss` mit JSON:

```json
{ "status": "FERTIG", "text": "Gerechnet nur für Halle 2.", "zahlen": { "anlageKwp": 312, "ertragKwhJahr": 291400, "eigenverbrauchProzent": 58, "ersparnisEurJahr": 47300, "pachtEur": 31300 } }
{ "status": "RUECKFRAGE", "text": "Welche der beiden Hallen ist gemeint?" }
{ "status": "NICHT_UMSETZBAR", "text": "Das Dach ist laut Luftbild zu stark verschattet." }
```

Für `FERTIG` muss vorher eine `STUDIE` hochgeladen sein. `RUECKFRAGE` und `NICHT_UMSETZBAR` brauchen einen Text; der Scout sieht ihn. Alle Felder in `zahlen` sind freiwillig, andere Felder werden abgelehnt. Nach einer Rückfrage ergänzt der Scout seine Angaben, und die Anfrage steht wieder auf `NEU`.

## Felder einer Anfrage (Abholung)

`id`, `nummer`, `status`, `eingereicht_am`, `crm_nummer`, `objekt`, `strasse`, `plz`, `ort`, `flurstueck`, `flaechenart` (`DACH`, `HALLE`, `FREIFLAECHE`, `PARKPLATZ`, `SPEICHER`), `verbrauch_kwh`, `strompreis_ct`, `branche`, `mitarbeitende`, `volleinspeisung`, `pacht_eur_kwp`, `laufzeit_jahre`, `ansprechpartner`, `termine`, `anmerkungen`, `letzte_rueckfrage`, `dateien` (`id`, `name`, `typ`, `groesse`).

Leere Angaben kommen als `null`. Die Werkstatt setzt dann ihre Standardwerte ein: Branchenschnitt, 100 € Pacht je kWp (einmalig) und 20 Jahre Laufzeit.
