# Airport Service

[![CI](https://github.com/Tomek93x/airport-service/actions/workflows/ci.yml/badge.svg)](https://github.com/Tomek93x/airport-service/actions/workflows/ci.yml)
[![Coverage](https://raw.githubusercontent.com/Tomek93x/airport-service/python-coverage-comment-action-data/badge.svg)](https://htmlpreview.github.io/?https://github.com/Tomek93x/airport-service/blob/python-coverage-comment-action-data/htmlcov/index.html)

Projekt portfolio: **REST API w Django** do obsługi lotniska (lotniska, trasy, samoloty,
załogi, rozkład lotów, **rezerwacja miejsc** z kontrolą zajętości) i **frontend w React**
w stylu aplikacji linii lotniczej: wyszukiwarka, mapa trasy, interaktywna mapa miejsc,
kreator rezerwacji i karty pokładowe.

## Demo
**https://airport.tomaszherman.eu**: przycisk „Wypróbuj demo” zakłada jednym kliknięciem
**konto gościa na 24 h** (bez rejestracji), na którym można naprawdę rezerwować i anulować
miejsca. Konta gości i ich rezerwacje usuwa co godzinę CronJob.

- API w przeglądarce: [/api/](https://airport.tomaszherman.eu/api/) (DRF Browsable API,
  logowanie na wspólne konto demo **tylko do odczytu**: zapis zwraca `403`),
- dokumentacja: [/swagger/](https://airport.tomaszherman.eu/swagger/).

Dane demo to 12 lotnisk, 18 tras, flota 6 samolotów i rozkład lotów na najbliższe dwa
tygodnie (odświeżany co godzinę) z częściowo zajętymi miejscami.

Lokalnie: `docker compose up --build` (API na http://localhost:8000) i `npm run dev`
w `frontend/` (http://localhost:5173), szczegóły niżej.

## Co umie
- **Rezerwacje:** zamówienie kilku biletów naraz w jednej transakcji; walidacja rzędu
  i miejsca względem samolotu, wykrycie miejsca zajętego wcześniej albo podanego dwa razy,
  a wyścig o to samo miejsce kończy się `400`, nie `500`.
- **Wyszukiwanie lotów:** filtry `source`, `destination`, `date`; liczba wolnych miejsc
  liczona w tym samym zapytaniu SQL (`annotate`), także w liście zamówień.
- **Uprawnienia:** JWT dla klientów API, sesja dla przeglądarki; zapis tras, samolotów
  i lotów tylko dla administratora, zamówienia widoczne tylko dla właściciela.
- **Konto demo tylko do odczytu:** bez hasła (nie da się pobrać dla niego JWT), z limitem
  zapytań liczonym per adres IP, a nie wspólnym dla wszystkich odwiedzających.
- **Zdjęcia samolotów:** upload przez osobny endpoint (tylko admin).
- **Dokumentacja:** OpenAPI 3 (drf-spectacular), Swagger UI, ReDoc, panel admina.
- **Frontend:** wyszukiwanie z filtrami (lotnisko, data, godziny, wolne miejsca)
  i sortowaniem, mapa trasy (Leaflet, łuk ortodromy), mapa miejsc w SVG obsługiwana
  myszą, dotykiem i klawiaturą, kreator rezerwacji z obsługą „miejsce zajęte
  w międzyczasie”, karty pokładowe z kodem QR, panel statystyk, PL/EN, jasny i ciemny
  motyw.
- **Jakość:** 91 testów backendu (pokrycie ~98%, testy liczby zapytań SQL), 40 testów
  komponentów (Vitest + Testing Library), 8 testów e2e (Playwright) z kontrolą
  dostępności axe (WCAG 2 A/AA, oba motywy); CI na PostgreSQL.
- **Wdrożenie:** dwa obrazy bez roota (gunicorn i nginx), chart Helm na k3s z routingiem
  ścieżek w Ingressie, migracje jako Job, CronJob sprzątający demo, HTTPS przez
  cert-managera ([docs/deploy.md](docs/deploy.md)).

## Zrzuty ekranu
| Strona główna | Wyniki wyszukiwania |
|---|---|
| ![Strona główna z wyszukiwarką i popularnymi kierunkami](docs/screenshots/app-home.png) | ![Wyniki: karty lotów z czasem lotu i paskiem zajętości](docs/screenshots/app-search.png) |

| Lot: mapa trasy i mapa miejsc | Moje podróże |
|---|---|
| ![Lot WAW-JFK z łukiem trasy i trzema wybranymi miejscami](docs/screenshots/app-flight.png) | ![Karty pokładowe z kodami QR](docs/screenshots/app-trips.png) |

| Statystyki (ciemny motyw) |
|---|
| ![Kafelki z liczbami, bilety dziennie, zajętość i popularne trasy](docs/screenshots/app-stats-dark.png) |

Telefon (390 px):

| Start | Wyniki | Mapa miejsc | Karta pokładowa |
|---|---|---|---|
| <img src="docs/screenshots/app-home-phone.png" alt="Strona główna na telefonie" width="190"> | <img src="docs/screenshots/app-search-phone.png" alt="Wyniki na telefonie" width="190"> | <img src="docs/screenshots/app-seats-phone.png" alt="Mapa miejsc z dwoma wybranymi miejscami" width="190"> | <img src="docs/screenshots/app-trips-phone.png" alt="Karta pokładowa z kodem QR" width="190"> |

API (Browsable API i Swagger UI):

| Lista lotów | Szczegóły lotu | Swagger UI |
|---|---|---|
| ![Lista lotów z filtrem source=Warsaw](docs/screenshots/flights.png) | ![Lot z trasą, samolotem i załogą](docs/screenshots/flight-detail.png) | ![Swagger UI](docs/screenshots/swagger.png) |

Zrzuty robią `scripts/frontend_screenshots.py` i `scripts/screenshots.py` (Playwright
z zainstalowanym Chrome) na działającej aplikacji z danymi demo.

## Uruchomienie

### Docker (zalecane)
```bash
docker compose up --build
```
Compose startuje Postgresa 17, wykonuje migracje, ładuje dane demo (`seed_demo`) i serwer
deweloperski z przeładowaniem kodu: http://localhost:8000. Konto administratora:
```bash
docker compose exec app python manage.py createsuperuser
```

### Bez Dockera
```bash
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
export DEBUG=1                       # Windows (PowerShell): $env:DEBUG=1
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```
Bez `DATABASE_URL` aplikacja używa SQLite.

### Frontend
```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173, /api przekierowane do Django na :8000
```
Inne skrypty: `npm run build`, `npm test` (Vitest), `npm run e2e` (Playwright: sam
uruchamia Django na świeżej bazie SQLite i zbudowany frontend), `npm run lint`,
`npm run typecheck`, `npm run api:types` (typy TS ze schematu `openapi.json`).

### Konfiguracja (zmienne środowiskowe)
| Zmienna | Domyślnie | Opis |
|---|---|---|
| `SECRET_KEY` | wymagany, gdy `DEBUG` wyłączony | klucz Django |
| `DEBUG` | `0` | tryb deweloperski |
| `DATABASE_URL` | SQLite w katalogu projektu | np. `postgresql://user:hasło@host:5432/baza` |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | lista po przecinku |
| `CSRF_TRUSTED_ORIGINS` | pusta | np. `https://airport.tomaszherman.eu` |
| `BEHIND_HTTPS_PROXY` | `0` | za proxy TLS: nagłówek `X-Forwarded-Proto`, cookies `Secure`, HSTS |
| `NUM_PROXIES` | brak | liczba proxy przed aplikacją (IP klienta do limitów) |
| `MEDIA_ROOT` | `media/` | katalog na zdjęcia samolotów |
| `DEMO_USERNAME` | `demo` | konto za przyciskiem „Wypróbuj demo” |
| `THROTTLE_ANON`, `THROTTLE_USER` | `100/day`, `1000/day` | limity zapytań |
| `THROTTLE_GUEST` | `20/hour` | zakładanie kont gościa (per IP) |
| `CORS_ALLOWED_ORIGINS` | localhost: 5173, 4173, 3000, 8080 | frontend na innym originie (w produkcji ten sam origin, CORS niepotrzebny) |

## API

| Metoda i ścieżka | Opis |
|---|---|
| `POST /api/token/`, `POST /api/token/refresh/` | JWT: para tokenów, odświeżenie |
| `POST /api/auth/guest/` | konto gościa na 24 h i para tokenów JWT |
| `GET /api/auth/me/` | bieżący użytkownik (gość, tylko do odczytu, limit miejsc) |
| `GET /api/airport/stats/` | statystyki dla panelu (publiczne, stała liczba zapytań) |
| `GET/POST /api/airport/airports/` | lotniska |
| `GET /api/airport/routes/`, `GET /api/airport/routes/{id}/` | trasy (zapis: admin) |
| `GET /api/airport/airplanes/`, `GET .../{id}/` | samoloty z pojemnością (zapis: admin) |
| `POST /api/airport/airplanes/{id}/upload-image/` | zdjęcie samolotu (admin) |
| `GET /api/airport/flights/?source=&destination=&date=` | loty z liczbą wolnych miejsc; też `departure_after`, `departure_before`, `min_seats`, `upcoming`, `ordering` |
| `GET /api/airport/flights/{id}/` | lot z trasą, samolotem, załogą i zajętymi miejscami |
| `GET/POST /api/airport/orders/`, `GET/DELETE .../{id}/` | zamówienia zalogowanego użytkownika; anulowanie do wylotu |
| `GET/POST /api/airport/crews/`, `GET/POST /api/airport/airplane-types/` | załogi, typy samolotów |
| `GET /health/`, `GET /ready/` | sondy: proces żyje / baza dostępna i zmigrowana |

Dokumentacja: `/api/doc/swagger/`, `/api/doc/redoc/`, schemat `/api/schema/`, panel `/admin/`.

Przykład: token i rezerwacja dwóch miejsc.
```bash
TOKEN=$(curl -s -X POST localhost:8000/api/token/ \
  -d "username=admin&password=..." | python -c "import sys,json; print(json.load(sys.stdin)['access'])")

curl -s -X POST localhost:8000/api/airport/orders/ \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"tickets": [{"flight": 1, "row": 12, "seat": 3}, {"flight": 1, "row": 12, "seat": 4}]}'
```

## Testy i jakość
```bash
pytest --cov          # testy z raportem pokrycia
flake8 .              # styl (cudzysłowy, nazwy, Django)
cd frontend && npm test && npm run e2e
```
CI (GitHub Actions) uruchamia flake8, sprawdza, czy migracje odpowiadają modelom,
i testy na PostgreSQL 17 z pokryciem. Dla frontendu: ESLint, Prettier, TypeScript,
sprawdzenie, czy `openapi.json` i wygenerowane typy są aktualne, Vitest z pokryciem, build
i Playwright, a Lighthouse mobile na obrazie produkcyjnym sprawdza budżet wydajności.
Po pushu do `main` buduje oba obrazy i publikuje je w GHCR.

### Liczba zapytań SQL: przed i po
`airport/test_queries.py` buduje te same dane dla 1 i dla 5 obiektów i sprawdza, że liczba
zapytań się nie zmienia (N+1 widać jako licznik rosnący z N). Dwa testy „baseline”
podmieniają queryset na wersję bez `select_related`/`prefetch_related` i potwierdzają, że
wtedy liczba rośnie, czyli pomiar faktycznie łapie problem.

| Widok (N = 1 → 5) | Przed | Po |
|---|---|---|
| `GET /flights/` | 3 → 3 | **2 → 2** |
| `GET /orders/` | 8 → 8 (bez `tickets_available`) | **4 → 4** |
| `POST /orders/` z N miejscami w jednym locie | 8 → 24 | **7 → 7** |
| admin: lista biletów | 9 → 24 | **6 → 6** |
| admin: edycja lotu (bilety inline) | 41 → 114 | **17 → 16** |
| admin: edycja zamówienia (bilety inline) | 24 → 160 | **12 → 11** |

Co było przyczyną:
- **Zamówienie:** dla każdego biletu osobno pobierany lot, potem jego samolot
  (w `validate`), sprawdzenie unikalności miejsca i `INSERT`. Teraz lot jest pobierany raz
  na żądanie (razem z samolotem), zajęte miejsca sprawdza jedno zapytanie z `OR`, a bilety
  zapisuje `bulk_create`.
- **Admin:** `__str__` lotu i trasy sięga po lotniska, więc każda opcja `<select>`
  i każda pozycja filtra robiła własne zapytania, a w inline cała lista była pobierana
  osobno dla każdego wiersza. Teraz querysety opcji mają `select_related` i są budowane raz
  na żądanie.
- **Lista zamówień:** łańcuch `prefetch_related` robił 7 zapytań, a pole
  `tickets_available` po cichu znikało z odpowiedzi (brak adnotacji, DRF pomija takie
  pole). Teraz `Prefetch` z adnotowanym querysetem lotów: 3 zapytania i pełne dane.

## Decyzje techniczne
- **Ulepszenia zamiast przepisywania.** Modele, serializery i viewsety zostały w pierwotnym
  układzie; poprawki są punktowe i każda ma test.
- **Konto demo bez hasła, zamiast publicznego loginu i hasła.** Przycisk wykonuje `POST`
  (z CSRF) i loguje do sesji; konto ma `unusable password`, więc nie da się dla niego
  wygenerować JWT ani zalogować formularzem. Tylko-do-odczytu pilnuje uprawnienie DRF
  (`ReadOnlyForDemoUser`) dołożone do każdego viewsetu, a nie ukrycie przycisków.
- **Limit zapytań demo per IP.** Wszyscy odwiedzający są tym samym użytkownikiem, więc
  zwykły `UserRateThrottle` dałby jedną pulę na wszystkich; dla konta demo kluczem jest
  adres klienta.
- **Prawdziwy adres odwiedzającego.** Load balancer k3s domyślnie podmieniał adres klienta
  i limity „per IP” były wspólne dla wszystkich; Traefik ma teraz
  `externalTrafficPolicy: Local`, a gunicorn loguje `X-Forwarded-For`, żeby dało się to
  sprawdzić ([docs/deploy.md](docs/deploy.md#adres-klienta-i-limity-zapytań)).
- **Wolne miejsca w SQL, nie w Pythonie.** `Flight.objects.with_tickets_available()`
  (`rows * seats_in_row - COUNT(tickets)`) działa w liście lotów i w liście zamówień.
  `GROUP BY` wyłącza `Meta.ordering`, więc lista ma jawne `order_by` (wcześniej strony
  paginacji nie były stabilne).
- **Unikalność miejsca w bazie, sprawdzenie w serializerze.** `unique_together` zostaje
  ostatnią linią obrony; serializer sprawdza całe zamówienie jednym zapytaniem
  i tłumaczy `IntegrityError` z wyścigu na `400`.
- **Sondy przed `ALLOWED_HOSTS`.** Kubernetes odpytuje pod po IP; zamiast dopisywać
  adresy podów do `ALLOWED_HOSTS`, middleware odpowiada na `/health/` i `/ready/` przed
  walidacją hosta. Reszta aplikacji dalej odrzuca obce nagłówki `Host`.
- **Migracje jako Job, pody czekają w init containerze.** `manage.py wait_for_db
  --migrated` czeka, aż baza ma wszystkie migracje, których oczekuje kod obrazu (ten sam
  wzorzec co w JobRadar).
- **Seed odświeżający rozkład.** `seed_demo` jest idempotentny i dokłada loty na brakujące
  dni; uruchamia go Job przy każdym wdrożeniu i co godzinę CronJob (razem
  z `cleanup_guests`), więc demo zawsze ma loty na najbliższe dwa tygodnie.
- **WhiteNoise i Django dla mediów.** Statyki są w obrazie (manifest z hashami), zdjęcia
  samolotów na małym wolumenie serwowane przez Django. Przy większym ruchu media
  powędrowałyby do object storage.
- **SQLite lokalnie, PostgreSQL w CI i produkcji.** Ta sama konfiguracja przez
  `DATABASE_URL`; testy liczby zapytań dają te same wyniki na obu bazach.

## Frontend – decyzje techniczne
- **Osobna aplikacja SPA, ten sam origin.** React 19 + TypeScript + Vite, zbudowany do
  plików statycznych i serwowany przez nginx w osobnym kontenerze. Ingress kieruje `/api`,
  `/admin`, `/static`, `/media`, `/swagger`, `/demo` i sondy `/health`, `/ready` do Django,
  resztę do frontendu, więc przeglądarka nie potrzebuje CORS, a cookies i CSP są proste.
- **Klient API z OpenAPI.** `manage.py spectacular` eksportuje schemat do
  `frontend/openapi.json`, `openapi-typescript` generuje typy, a `openapi-fetch` daje
  w pełni typowane wywołania (ścieżki, parametry, ciała). CI pada, gdy schemat albo typy
  są nieaktualne. Żeby ciała żądań nie zawierały pól tylko do odczytu, schemat ma osobne
  komponenty żądań (`COMPONENT_SPLIT_REQUEST`).
- **JWT z odświeżaniem.** Access token idzie w nagłówku; na `401` klient raz odświeża
  token (równoległe żądania czekają na to samo odświeżenie) i ponawia żądanie. Tokeny są
  w `localStorage`: to świadomy kompromis dla dema z kontami gości i ścisłym CSP; produkcyjna
  linia lotnicza trzymałaby refresh token w ciasteczku `httpOnly`.
- **Demo jako konto gościa.** `POST /api/auth/guest/` zakłada konto `guest-…` z limitem
  6 miejsc na zamówienie i limitem tworzenia per IP. Wejście na stronę z danymi bez sesji
  zakłada gościa automatycznie. Stare konto demo tylko do odczytu zostaje dla Browsable API.
- **Stan wyszukiwania w URL.** Filtry, sortowanie i strona są w query stringu
  (walidowanym przy odczycie), więc wyniki da się udostępnić i działa przycisk Wstecz.
  Godziny filtra są w strefie użytkownika i przeliczane na UTC przed wysłaniem.
- **Mapa miejsc w SVG zgodna ze wzorcem ARIA grid.** Jeden tab stop, strzałki,
  Home/End, PageUp/PageDown, Enter/spacja; każde miejsce ma etykietę „Rząd 12, miejsce C,
  wolne”. Litery pomijają `I`, przejścia wynikają z liczby miejsc w rzędzie (2-2, 3-3,
  3-3-3…). Wybór jest w `sessionStorage`, więc przeżywa przejście do kreatora i odświeżenie.
- **Konflikt „miejsce zajęte w międzyczasie”.** API zwraca `400` z `code: seat_taken`
  i listą zajętych miejsc; kreator odświeża mapę, usuwa stracone miejsca z wyboru,
  podświetla je i wraca do kroku wyboru, zachowując wpisane nazwiska. Test e2e odtwarza
  to drugim gościem rezerwującym to samo miejsce przez API.
- **Mapa trasy.** Łuk ortodromy liczony w TS (bez dodatkowej biblioteki), samolot w połowie
  trasy obrócony zgodnie z kursem. Kafelki OpenStreetMap; ciemny motyw odwraca je filtrem
  CSS zamiast ładować drugi zestaw kafelków.
- **Wydajność na telefonie, mierzona.** Strona główna jest prerenderowana przy buildzie
  (po polsku i angielsku, nginx wybiera wersję po cookie i `Accept-Language`) i hydratowana;
  CSS i skrypt motywu są w HTML (skrypt dopuszczony hashem w CSP), fonty przycięte do
  potrzebnych znaków (180 → 57 KB), zdjęcia w AVIF z WebP jako zapasem, Framer Motion
  i toasty ładowane leniwie, pliki `.gz` przygotowane przy buildzie. Lighthouse mobile
  (emulowany słaby telefon, wolne 4G):

  | Strona | Wydajność przed | po | LCP przed | po |
  |---|---|---|---|---|
  | `/` | 75 | **88** | 5,4 s | 3,8 s |
  | `/flights` | 75 | **82** (CI: 86) | 4,2 s | 3,5 s |
  | `/flights/:id` | 65 | **71** (CI: 79) | 5,2 s | 4,0 s |

  Dostępność, dobre praktyki i SEO 100 na wszystkich trzech. CI uruchamia Lighthouse na
  obrazie produkcyjnym przy każdym pushu z budżetem wyniku i rozmiaru JS. Metoda, kroki
  i to, czego jeszcze brakuje (strona lotu, brotli): [docs/performance.md](docs/performance.md).
- **Dostępność sprawdzana automatycznie.** axe w Playwright na wszystkich stronach w obu
  motywach (zero naruszeń WCAG 2 A/AA); znalazł m.in. suwak bez nazwy i dwa kolory
  o kontraście poniżej 4,5:1, które poprawiłem. Wykresy mają dane także w tabeli.
- **Kolory wykresów sprawdzone, nie na oko.** Paleta serii przeszła walidator
  (rozróżnialność przy daltonizmie i kontrast 3:1 w obu motywach). Bilety i zamówienia
  dziennie różnią się o dwa rzędy wielkości, więc wykres pokazuje jedną serię, a drugą
  w tooltipie i tabeli zamiast dwóch osi.
- **Zdjęcia na wolnych licencjach.** `scripts/fetch_destination_images.py` pobiera je
  z Wikimedia Commons przez API (tylko CC0, PD, CC BY, CC BY-SA), kadruje do webp i zapisuje
  autora i licencję, które są podpisane na każdej karcie.
- **Testy na dwóch poziomach.** Komponenty z MSW (sieć zamockowana na poziomie `fetch`,
  więc testowany jest też prawdziwy klient API) i e2e na prawdziwym stosie: Django
  z czystą bazą i seedem plus produkcyjny build frontendu.

## Struktura
```
airport/            modele, serializery, viewsety, admin, uprawnienia, testy
  management/       seed_demo, wait_for_db, cleanup_guests
  accounts.py       konta gości, /api/auth/me/
  stats.py          endpoint statystyk
  pages.py          strona startowa, logowanie demo, /health/, /ready/
airport_api/        ustawienia, URL-e, middleware sond
frontend/           aplikacja React (Vite), Dockerfile z nginx, testy Vitest i Playwright
  src/api/          klient i typy wygenerowane z OpenAPI, hooki TanStack Query
  src/components/   mapa miejsc, mapa trasy, karty lotów, layout, shadcn/ui
  src/pages/        strony (leniwie ładowane)
deploy/helm/        chart Helm (k3s, Traefik, cert-manager)
docs/               wdrożenie, zrzuty ekranu
scripts/            zrzuty ekranu (Playwright), zdjęcia kierunków z Wikimedia Commons
```
