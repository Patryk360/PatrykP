# PatrykP

Portfolio Patryka Pogonowskiego, studenta Automatyki i Robotyki na Politechnice Morskiej w Szczecinie. Aplikacja serwerowa w Node.js (Express + EJS) z blogiem, kontami użytkowników i narzędziami.

## Funkcje

- Strona główna z wybranymi projektami: aplikacja PM Dojazd, bot Discord Edward, gra The Dark Side (Unity), przeglądarkowy prequel The Dark Side Adventure, Karton Simulator, media-server, stacja pogodowa LoRa i samo portfolio
- Strona aplikacji PM Dojazd pod adresem `/pm-dojazd` (stary adres `/pm-schedule` przekierowuje) z pobieraniem APK i wersją wczytywaną dynamicznie z API aplikacji
- CV pod adresem `/cv`
- Blog z kontami użytkowników, weryfikacją e-mail i uploadem obrazów
- Narzędzia i mini-gry (m.in. Snake, nauka słówek)
- Zabezpieczenia: sesje z ciasteczkiem `httpOnly`, sanitizacja treści bloga, Helmet, limity prób logowania i rejestracji

## Uruchomienie lokalne

Wymagania: Node.js 22, Yarn 4 oraz działający serwer RethinkDB.

```bash
yarn install
cp .env.example .env   # uzupełnij wartości w .env
node app.js
```

Aplikacja domyślnie działa pod adresem `http://localhost:8080`.

## Zmienne środowiskowe

Nazwy zmiennych są w pliku `.env.example` (bez wartości):

- `NODE_ENV`, `PORT`, `DOMAIN` — tryb pracy, port i adres strony
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` — połączenie z RethinkDB
- `MAIL_USER`, `MAIL_PASS` — poczta do weryfikacji kont
- `STRIPE_SECRET_KEY` — klucz Stripe

Nigdy nie commituj pliku `.env` ani prawdziwych haseł do repozytorium.
