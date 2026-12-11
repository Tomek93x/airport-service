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
