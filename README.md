# Airport Service API

[![CI](https://github.com/Tomek93x/airport-service/actions/workflows/ci.yml/badge.svg)](https://github.com/Tomek93x/airport-service/actions/workflows/ci.yml)
[![Coverage](https://raw.githubusercontent.com/Tomek93x/airport-service/python-coverage-comment-action-data/badge.svg)](https://htmlpreview.github.io/?https://github.com/Tomek93x/airport-service/blob/python-coverage-comment-action-data/htmlcov/index.html)

Projekt portfolio: **REST API w Django** do obsługi lotniska: lotniska, trasy, samoloty,
załogi, rozkład lotów i **rezerwacja miejsc** z kontrolą zajętości.

## Demo
**https://airport.tomaszherman.eu**: przycisk „Wypróbuj demo” loguje jednym kliknięciem na
wspólne konto **tylko do odczytu**. Można przeglądać wszystkie zasoby w przeglądarce
(DRF Browsable API) i w Swagger UI; próba zapisu zwraca `403`.

Dane demo to 12 lotnisk, 18 tras, flota 6 samolotów i rozkład lotów na najbliższe dwa
tygodnie (odświeżany przy każdym wdrożeniu) z częściowo zajętymi miejscami.

Lokalnie: `docker compose up --build` i http://localhost:8000.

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
- **Jakość:** 58 testów (78 z przypadkami `subTest`), pokrycie ~97%, testy liczby zapytań SQL, flake8, CI na
  PostgreSQL.
- **Wdrożenie:** obraz bez roota, chart Helm na k3s, migracje jako Job, HTTPS przez
  cert-managera ([docs/deploy.md](docs/deploy.md)).

## Zrzuty ekranu
| Strona startowa | Lista lotów (Browsable API) | Szczegóły lotu |
|---|---|---|
| ![Strona startowa z przyciskiem demo](docs/screenshots/landing.png) | ![Lista lotów z filtrem source=Warsaw](docs/screenshots/flights.png) | ![Lot z trasą, samolotem i załogą](docs/screenshots/flight-detail.png) |

| Zamówienia konta demo | Swagger UI | Telefon (390 px) |
|---|---|---|
| ![Zamówienia z wolnymi miejscami w locie](docs/screenshots/orders.png) | ![Swagger UI](docs/screenshots/swagger.png) | <img src="docs/screenshots/landing-mobile.png" alt="Strona startowa na telefonie" width="200"> |

Zrzuty robi `scripts/screenshots.py` (Playwright z zainstalowanym Chrome) na działającej
aplikacji z danymi demo.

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

## API

| Metoda i ścieżka | Opis |
|---|---|
| `POST /api/token/`, `POST /api/token/refresh/` | JWT: para tokenów, odświeżenie |
| `GET/POST /api/airport/airports/` | lotniska |
| `GET /api/airport/routes/`, `GET /api/airport/routes/{id}/` | trasy (zapis: admin) |
| `GET /api/airport/airplanes/`, `GET .../{id}/` | samoloty z pojemnością (zapis: admin) |
| `POST /api/airport/airplanes/{id}/upload-image/` | zdjęcie samolotu (admin) |
| `GET /api/airport/flights/?source=&destination=&date=` | loty z liczbą wolnych miejsc |
| `GET /api/airport/flights/{id}/` | lot z trasą, samolotem, załogą i zajętymi miejscami |
| `GET/POST /api/airport/orders/`, `GET .../{id}/` | zamówienia zalogowanego użytkownika |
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
```
CI (GitHub Actions) uruchamia flake8, sprawdza, czy migracje odpowiadają modelom,
i testy na PostgreSQL 17 z pokryciem; po pushu do `main` buduje obraz i publikuje go
w GHCR.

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
- **Limity minutowe w produkcji.** Load balancer k3s podmienia adres klienta, więc limity
  „per IP” są w praktyce wspólne; limit minutowy sprawia, że nadmiar ruchu blokuje demo
  i Swaggera na minutę, a nie do końca doby (szczegóły i poprawka po stronie klastra:
  [docs/deploy.md](docs/deploy.md#adres-klienta-i-limity-zapytań)).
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
  dni, więc demo po każdym wdrożeniu ma loty na najbliższe dwa tygodnie, bez crona.
- **WhiteNoise i Django dla mediów.** Statyki są w obrazie (manifest z hashami), zdjęcia
  samolotów na małym wolumenie serwowane przez Django. Przy większym ruchu media
  powędrowałyby do object storage.
- **SQLite lokalnie, PostgreSQL w CI i produkcji.** Ta sama konfiguracja przez
  `DATABASE_URL`; testy liczby zapytań dają te same wyniki na obu bazach.

## Struktura
```
airport/            modele, serializery, viewsety, admin, uprawnienia, testy
  management/       seed_demo, wait_for_db
  pages.py          strona startowa, logowanie demo, /health/, /ready/
airport_api/        ustawienia, URL-e, middleware sond
deploy/helm/        chart Helm (k3s, Traefik, cert-manager)
docs/               wdrożenie, zrzuty ekranu
scripts/            zrzuty ekranu (Playwright)
```
