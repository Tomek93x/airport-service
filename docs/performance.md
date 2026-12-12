# Wydajność frontendu na telefonie

Cel: Lighthouse **mobile** – wydajność ≥ 85 na stronie głównej, wynikach wyszukiwania
i szczegółach lotu, bez pogorszenia pozostałych kategorii.

## Jak mierzę
`frontend/lighthouse/run.sh` (Lighthouse 13 przez `@lhci/cli`):
- obraz produkcyjny z `frontend/Dockerfile` (nginx z prawdziwymi nagłówkami, cache
  i kompresją); `/api` przekierowane do Django na świeżej bazie z danymi demo,
  jak Ingress w klastrze;
- domyślny profil mobilny Lighthouse: emulowany Moto G Power, symulowane wolne 4G
  (150 ms RTT, 1,6 Mb/s), procesor spowolniony 4×;
- 3 przebiegi na stronę, w tabeli przebieg z medianą wyniku wydajności (tak samo liczy
  `lhci assert`).

```bash
cd frontend
PYTHON=../.venv/Scripts/python ./lighthouse/run.sh          # pomiar
PYTHON=../.venv/Scripts/python ./lighthouse/run.sh --assert # pomiar + budżet z lighthouserc.json
```

Kolumny JS i Razem to bajty przesłane przez sieć (po kompresji). Wyniki z laptopa różnią się
o kilka punktów między seriami; liczy się kierunek zmian.

## Stan wyjściowy

| Strona | Wydajność | Dostępność | Dobre praktyki | SEO | FCP | LCP | TBT | CLS | Speed Index | JS | Razem |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | 75 | 100 | 100 | 100 | 2.5 s | 5.4 s | 158 ms | 0.000 | 2.5 s | 256 KB | 884 KB |
| `/flights` | 75 | 100 | 100 | 100 | 1.0 s | 4.2 s | 426 ms | 0.000 | 2.8 s | 273 KB | 453 KB |
| `/flights/:id` | 65 | 100 | 96 | 100 | 1.0 s | 5.2 s | 591 ms | 0.000 | 3.1 s | 320 KB | 629 KB |

Co ciąży:
- **JS na start:** główny plik ma 215 KB po gzip; jego wykonanie to ok. 850 ms przy
  spowolnionym procesorze. Dopóki się nie wykona, strona jest pusta (renderowanie tylko
  w przeglądarce).
- **Fonty:** ok. 180 KB (Inter `latin` 48 KB + `latin-ext` 84 KB, Plus Jakarta Sans
  `latin` + `latin-ext`); polskie znaki są w `latin-ext`, więc pobierane są oba podzbiory.
- **Zdjęcia kierunków:** sześć zdjęć (do 163 KB) pobieranych od razu, choć na telefonie są
  poniżej pierwszego ekranu.
- **Blokujące renderowanie:** CSS (15 KB) i `theme-init.js` (osobne żądanie przed
  pierwszym malowaniem).
- **Strona lotu:** kafelki mapy 256 px na ekranie o gęstości 1,75 (audyt
  `image-size-responsive`, stąd 96 w dobrych praktykach).

## Kroki

Wydajność (mediana z 3 przebiegów) i LCP po każdym kroku:

| Krok | `/` | `/flights` | `/flights/:id` |
|---|---|---|---|
| stan wyjściowy | 75 (LCP 5,4 s) | 75 (4,2 s) | 65 (5,2 s) |
| 1. prerendering strony głównej | 79 (5,3 s) | 75 (4,4 s) | 68 (5,0 s) |
| 2–3. podział kodu, analiza bundla | 81 (4,9 s) | 76 (4,2 s) | 68 (5,3 s) |
| 4. obrazy | 82 (4,5 s) | 74 (4,2 s) | 63 (5,0 s) |
| 5. fonty | 87 (3,8 s) | 83 (3,7 s) | 74 (4,4 s) |
| 6. nginx: kompresja i cache | 87 (3,9 s) | 81 (3,7 s) | 68 (4,4 s) |
| 7. krytyczny CSS, preconnect, lżejsza mapa miejsc | 81–87 (3,5–3,8 s) | 82 (3,5 s) | 72 (4,3 s) |

### 1. Prerendering strony głównej
- `vite build --ssr src/prerender.tsx` i `scripts/prerender.mjs` renderują `/` do HTML
  (`react-dom/static`, te same trasy i providery co w przeglądarce) po polsku i po angielsku;
  przeglądarka robi `hydrateRoot`. Pozostałe adresy dostają pustą powłokę `app.html`.
- nginx wybiera wersję językową z ciasteczka `airport_lang` (aplikacja ustawia je przy
  wyborze języka), a bez niego z `Accept-Language`, tak jak aplikacja wybiera język.
  `vite preview` robi to samo, więc testy e2e idą po tych samych plikach.
- Bez skryptów inline (CSP `script-src 'self'`): router bez stanu do hydratacji, a React
  dostaje `progressiveChunkSize`, żeby nie wydzielał dużych fragmentów odsłanianych skryptem.
- To, co istnieje tylko w przeglądarce, czeka na koniec hydratacji (`useHydrated`, magazyny
  z `getServerSnapshot`): minimalna data w kalendarzu, zapisany motyw. Ikona motywu wynika
  z klasy `html.dark`, ustawianej przed pierwszym malowaniem.
- Test e2e sprawdza HTML w obu językach, brak skryptów inline, hydratację bez błędów
  w konsoli, zapamiętanie języka i zgodność identyfikatorów z serwera.

Efekt: pierwsze malowanie strony głównej z 2,5 s do 1,0 s. LCP prawie bez zmian: to akapit
pod nagłówkiem, przemalowany po wczytaniu fontów (ok. 180 KB, krok 5).

### 2. Podział kodu
Trasy poza stroną główną były już leniwe (`React.lazy`), a Leaflet, Recharts i QR ładowały
się tylko ze swoimi stronami. W głównym pliku zostawały:
- **Framer Motion** (silnik i `LazyMotion` w providerach, które od razu dociągały 37 KB
  funkcji animacji): strona główna i nagłówek animują się teraz w CSS (pojawianie się kart
  przy przewijaniu przez `IntersectionObserver`, rysowana linia w hero, przesuwane
  podkreślenie w nawigacji), a strony z animacjami dostają `MotionProvider` ładowany
  równolegle z kodem strony;
- **sonner** (powiadomienia): `lib/toast.ts` ma to samo API, a pierwsze powiadomienie
  ładuje bibliotekę, montuje toaster i pokazuje komunikaty zebrane w międzyczasie.

### 3. Analiza bundla
`ANALYZE=1 npm run build` zapisuje mapę bundla (`rollup-plugin-visualizer`, rozmiary po
gzip i brotli) do `frontend/bundle-stats.html`. Główny plik: 221 → 199 KB po gzip. Zostały
React DOM, rdzeń routera danych (`createBrowserRouter`: obsługa błędów tras, przywracanie
przewinięcia), i18next, TanStack Query, `tailwind-merge` oraz Radix Select i Dropdown Menu
(formularz wyszukiwania i menu w nagłówku). Usunięta nieużywana zależność `cn`.

### 4. Obrazy
- Zdjęcia kierunków w `<picture>`: AVIF (ok. 40% mniej bajtów niż WebP przy podobnym
  wyglądzie), WebP jako zapas; po 480 i 800 px, `sizes` liczone z faktycznej szerokości kart
  w siatce. `loading="lazy"`, `fetchpriority="low"`, wymiary w atrybutach i `aspect-ratio`
  w CSS, więc nic się nie przesuwa (CLS 0). Strona główna: 829 → 687 KB.
- `scripts/fetch_destination_images.py --same` koduje od nowa te same zdjęcia z Wikimedia
  Commons (z zapisanych stron plików), więc wygląd i podpisy autorów się nie zmieniają.
- Mapa trasy: `detectRetina` w Leaflet. Na ekranach o gęstości powyżej 1 bierze kafelki
  o poziom bliższe w połowie rozmiaru, więc 256-pikselowe kafelki nie są rozciągane: znika
  ostrzeżenie `image-size-responsive` (dobre praktyki 96 → 100), a mapa jest ostrzejsza.
  Kosztem jest więcej kafelków (ok. 450 KB), pobieranych po wyświetleniu treści.
- Wyniki strony lotu skaczą między przebiegami (TBT 470–1080 ms): liczy się tu głównie
  wykonanie JS i łańcuch żądań (JS → konto gościa → dane lotu), czym zajmują się dalsze kroki.

### 5. Fonty
Fonty były już na własnym serwerze (`@fontsource-variable`, `font-display: swap`), ale
polski tekst ściągał oprócz podzbioru `latin` cały podzbiór `latin-ext` (Inter 85 KB,
Plus Jakarta Sans 22 KB) dla 18 liter. `scripts/subset_fonts.py` (fontTools) tnie te same
pliki fontsource:
- `*-pl.woff2`: tylko ĄąĆćĘęŁłŃńŚśŹźŻż (3–4 KB),
- `*-latin.woff2`: podzbiór `latin` z osią grubości ograniczoną do używanych wartości
  (Inter 400–700, nagłówki 400–800): Inter 48 → 34 KB.

Te same kształty liter (zrzut przed i po różni się o 2 piksele na 742 tys.). W `index.css`
nowe ściany są zadeklarowane po fontsource'owych z tymi samymi deskryptorami, więc
przeglądarka bierze je dla liter łacińskich i polskich, a pliki fontsource ładuje tylko dla
rzadszych znaków. Wtyczka w `vite.config.ts` dodaje `<link rel="preload">` dla czterech
plików (strona angielska bez dwóch polskich). Fonty: ok. 180 → 57 KB, zaczynają się pobierać
razem z CSS zamiast po nim.

### 6. nginx: kompresja i cache
- `scripts/compress.mjs` zapisuje przy buildzie `.gz` (gzip -9) obok każdego pliku
  tekstowego powyżej 1 KB, a nginx (`gzip_static on`) wysyła go bez kompresji na każde
  żądanie; reszta jest kompresowana w locie jak wcześniej. Smoke test obrazu w CI sprawdza
  `Content-Encoding: gzip`.
- Cache bez zmian, bo był już ustawiony: pliki z hashem w nazwie (`/assets/`) na rok
  z `immutable`, zdjęcia na tydzień, HTML z `no-cache` (zawsze sprawdzany, ETag), więc nowa
  wersja jest widoczna od razu.
- Brotli (ok. 15% mniej niż gzip dla JS) wymaga modułu `ngx_brotli`, którego obraz nginx
  z nginx.org nie ma; zob. „Co dalej”.
- Wynik bez wyraźnej zmiany (gzip -9 to kilka procent mniej niż poziom 6 w locie; różnice
  mieszczą się w rozrzucie pomiaru).

### 7. Krytyczny CSS, preconnect, mapa miejsc
- Arkusz stylów (15 KB po gzip) wstawiony w całości do HTML, a skrypt motywu inline
  z hashem SHA-256 w CSP zamiast osobnego pliku: przed pierwszym malowaniem nic poza
  HTML nie blokuje. Build przerywa się, gdy hash w `nginx/security-headers.conf` jest
  nieaktualny; test e2e sprawdza, że jedyny skrypt inline ma hash z CSP.
- `preconnect('https://tile.openstreetmap.org')` (React 19) na stronie lotu, a kod mapy
  trasy zaczyna się pobierać razem ze stroną, równolegle z danymi lotu. Preconnect do API
  nie jest potrzebny: API jest pod tym samym adresem co frontend.
- Mapa miejsc (ponad 300 foteli) nie tworzy już obiektu animacji Framer Motion dla
  każdego fotela: powiększenie przy wyborze, najechaniu i kliknięciu oraz rysowany
  znacznik to przejścia CSS (`.seat-body`, `.seat-check` w `index.css`, z
  `prefers-reduced-motion`).
- Wypróbowane i cofnięte: `content-visibility: auto` na mapie miejsc. Nie dało mierzalnego
  zysku, a zastępczy rozmiar poszerzał stronę na telefonie (CLS 0,07–0,24 na runnerze CI,
  przesuwał się dolny pasek nawigacji).
- Wyniki: `/flights` 77–82, `/flights/:id` 60–72 w kolejnych seriach po 5 przebiegów.
  Strona główna, której ten krok nie zmienia, wahała się między 81 a 87, więc różnice
  w obrębie kilku punktów to szum pomiaru (CPU spowolnione 4×, zależne od obciążenia
  komputera).
- Na stronie lotu pozostaje główny bundle (ok. 650 ms wykonania przy spowolnieniu 4×)
  i łańcuch żądań JS → sesja gościa → dane lotu, więc LCP ok. 4,3 s.
