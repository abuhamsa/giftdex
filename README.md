# GiftDex 🎁

Geschenkideen sammeln für Familie und Freunde, im Stil eines kleinen Pokédex: Jede Person ist ein
Dex-Eintrag mit Nummer, Avatar und «Typen» (Interessen). Ideen gelten als _gesehen_, verschenkte als
_gefangen_.

## Funktionen

- **Personen** mit Avatar, Kartenfarbe, Geburtstag (Countdown, Jahr freiwillig), Interessen,
  Profil (mag / mag nicht / hat schon / Notizen) und Grössen
- **Ideen** mit Link, Preis, Anlass, Kategorie, Notiz und Bild. Beim Einfügen eines Links holt
  GiftDex Titel, Preis und Bild automatisch (OpenGraph und JSON-LD `Product`). Ohne Bild zeigt
  es das Kategorie-Icon.
- **Teilen** pro Person mit anderen GiftDex-Benutzern, als _Ansehen_ oder _Bearbeiten_. Wer
  nichts teilt, sammelt für sich allein.
- **Überraschungsschutz:** Nutzt die beschenkte Person selbst GiftDex, verknüpft man ihr Konto.
  Dann sieht sie den Eintrag nie, auch nicht über die Suche oder einen direkten Link.
- **Status:** Idee → Reserviert → Gekauft → Verschenkt (mit Datum), damit nichts doppelt gekauft
  wird. Die Reservierung einer anderen Person kann nur sie selbst oder jemand mit
  Bearbeiten-Recht zurücksetzen.
- **Bewerten** mit 1–5 Herzen (pro Person, angezeigt wird der Durchschnitt), **Favoriten** (persönlich)
  und **Kommentare**
- **Gefangen-Tab:** Geschenkhistorie pro Person, nach Jahr
- **Sortieren, gruppieren, filtern:** nach Datum, Preis, Bewertung, Favoriten und Name; gruppieren
  nach Anlass, Status, Kategorie oder Person; filtern nach Status, Anlass, Kategorie, Höchstpreis
  und eigenen Favoriten. Die Einstellungen stehen in der URL.
- **Globale Suche** (SQLite FTS5, Präfix, ohne Akzente) über Personen und Ideen, nur über das,
  was man sehen darf
- PWA-Manifest (auf dem Handy installierbar), Dark Mode nach Systemeinstellung

## Technik

SvelteKit 3 (Svelte 5, adapter-node), TypeScript, SQLite (better-sqlite3 + Drizzle-Migrationen,
FTS5), Tailwind CSS 4, sharp für Bilder. Ein Container, Daten in `/data`.

- **Login:** Authentik Forward Auth über SWAG. Die App liest `X-authentik-uid`, `-username`,
  `-name` und `-email` und legt Benutzer beim ersten Besuch an. Der Container hat keine
  veröffentlichten Ports und ist nur über SWAG erreichbar.
- **Zugriff:** eine Regel an einer Stelle (`src/lib/server/access.ts`), die alle Abfragen und
  die Suche verwenden.
- **Bilder** werden serverseitig geladen (SSRF-Schutz: keine privaten Adressen, Timeouts,
  Grössenlimit), per Magic Bytes geprüft, als WebP neu kodiert und nur über `/img/<name>` mit
  Zugriffsprüfung ausgeliefert. Der Browser lädt nichts von Dritten (strikte CSP).

## Entwicklung

Node 24 ist nötig (SvelteKit 3).

```sh
npm install
DEV_USER=demo npm run dev        # ohne Authentik: alle sind "demo"
npm run check && npm run lint    # Typen, Prettier, ESLint
npm test                         # Unit-Tests (Vitest)
npm run build && npm run test:e2e   # E2E mit mehreren Benutzern (Playwright)
```

Schemaänderungen: `src/lib/server/db/schema.ts` anpassen, dann `npm run db:generate`. Die App
migriert beim Start selbst und legt vorher ein Backup in `/data/backups` an.

## Konfiguration

| Variable                                                          | Standard          | Zweck                                                                           |
| ----------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------- |
| `ORIGIN`                                                          | –                 | Öffentliche URL, z. B. `https://giftdex.example.ch` (für CSRF-Schutz nötig)     |
| `DATA_DIR`                                                        | `/data`           | Datenbank, Bilder, Backups                                                      |
| `AUTH_UID_HEADER`                                                 | `X-authentik-uid` | Header mit der eindeutigen Benutzer-ID                                          |
| `AUTH_USERNAME_HEADER` / `AUTH_NAME_HEADER` / `AUTH_EMAIL_HEADER` | `X-authentik-…`   | Anzeigename usw.                                                                |
| `DEV_USER`                                                        | –                 | Nur lokal: Anmeldung ohne Authentik. Wird mit `NODE_ENV=production` verweigert. |
| `TZ`                                                              | `Europe/Zurich`   | Zeitzone                                                                        |

## Deployment

Jeder Push auf `main` baut über [abuhamsa/workflows](https://github.com/abuhamsa/workflows) ein
Image `ghcr.io/abuhamsa/giftdex:X.Y.Z`, taggt `vX.Y.Z` und pinnt die Version im GitOps-Repo.
Dockhand deployt per Webhook. `#minor` / `#major` im Commit oder PR-Titel für grössere Sprünge.
Die laufende Version steht im Footer.
