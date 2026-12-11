# Wdrożenie: k3s, Helm, wspólny Postgres

Airport Service działa na tym samym serwerze co JobRadar (VPS z k3s, Traefik, cert-manager)
i korzysta z jego wspólnej infrastruktury: jednego Postgresa w przestrzeni nazw `infra`,
`ClusterIssuer` `letsencrypt-prod` i middleware'u `infra/redirect-https`. Przygotowanie
serwera od zera (k3s, cert-manager, infra, kopie zapasowe) opisuje
[docs/deploy.md w repozytorium JobRadar](https://github.com/Tomek93x/jobradar/blob/main/docs/deploy.md);
tutaj są tylko kroki tej aplikacji.

| Adres | Co | Przestrzeń nazw |
|---|---|---|
| https://airport.tomaszherman.eu | frontend React; `/api`, `/api-auth`, `/admin`, `/static`, `/media`, `/swagger`, `/demo`, `/health`, `/ready` → Django (chart `deploy/helm/airport-service`, `values-prod.yaml`) | `airport` |
| (wewnętrznie) | baza `airport` i rola `airport` we wspólnym Postgresie | `infra` |

Co trafia do klastra:

| Komponent | Zasób | Uwagi |
|---|---|---|
| Web (Django + gunicorn) | Deployment + Service | 2 workery × 2 wątki; `/health/` (liveness), `/ready/` (readiness: baza i migracje) |
| Frontend (nginx) | Deployment + Service | pliki z `npm run build`, SPA fallback, CSP; `/healthz` |
| Sprzątanie demo | CronJob co godzinę (`:17`) | `cleanup_guests --hours 24` (konta gości i ich rezerwacje), potem `seed_demo` |
| Migracje | Job na każdą rewizję wydania | `migrate` i `seed_demo` (idempotentny); pody web czekają w init containerze (`wait_for_db --migrated`) |
| Zdjęcia samolotów | PVC 1 GiB (`local-path`) | `helm.sh/resource-policy: keep`, przeżywa `helm uninstall` |
| Ingress | Traefik | TLS z Let's Encrypt (cert-manager), przekierowanie HTTP → HTTPS; ścieżki Django do web, reszta do frontendu (`frontend.djangoPaths`) |
| Konfiguracja | ConfigMap | `ALLOWED_HOSTS` i `CSRF_TRUSTED_ORIGINS` wyliczane z `ingress.host` |
| Sekrety | Secret `airport-service-secrets` | tworzony `kubectl`, nigdy w repo ani w values |

Limity zasobów: web `requests` 50m CPU / 192 MiB, `limits` 384 MiB; Job migracji 50m / 128 MiB,
limit 384 MiB; init container 10m / 64 MiB, limit 192 MiB; frontend 10m / 24 MiB, limit
64 MiB; CronJob 20m / 128 MiB, limit 384 MiB. Kontenery działają bez roota (Django UID 10001,
nginx UID 101), z systemem plików tylko do odczytu (`/tmp` to `emptyDir`) i bez capabilities.
`frontend.enabled=false` przywraca układ bez frontendu (Django odpowiada na `/`).

## Obraz
CI (GitHub Actions) po zielonych testach na `main` publikuje:
- `ghcr.io/tomek93x/airport-service:sha-<7 znaków commita>` (API, do wdrożeń) i `:latest`;
- `ghcr.io/tomek93x/airport-service-frontend:sha-<7 znaków commita>` (nginx z buildem
  frontendu) i `:latest`.

Oba obrazy z jednego commita mają ten sam tag, więc `--set image.tag=sha-<commit>` ustawia
oba (`frontend.image.tag` domyślnie bierze `image.tag`). Pakiety w GHCR są publiczne
(Packages → pakiet → Package settings → Change visibility), więc serwer pobiera obrazy bez
logowania.

## Pierwsze wdrożenie
Wszystko na serwerze (`ssh admin@tomaszherman.eu`); hasła generowane na miejscu, nie
pojawiają się w historii powłoki ani w plikach.

1. **Baza i rola** we wspólnym Postgresie:
   ```bash
   DB_PASSWORD=$(openssl rand -hex 32)
   printf '%s' "$DB_PASSWORD" | sudo create-app-db airport
   ```
2. **Sekret** (w tej samej sesji, bo używa `$DB_PASSWORD`):
   ```bash
   kubectl create namespace airport
   kubectl -n airport create secret generic airport-service-secrets \
     --from-literal=SECRET_KEY="$(openssl rand -hex 50)" \
     --from-literal=DATABASE_URL="postgresql://airport:$DB_PASSWORD@postgres.infra.svc.cluster.local:5432/airport"
   unset DB_PASSWORD
   ```
3. **Chart** (katalog `deploy/helm` skopiowany na serwer, np. do `~/airport-deploy`):
   ```bash
   scp -r deploy/helm admin@tomaszherman.eu:airport-deploy     # z własnego komputera
   cd ~/airport-deploy
   helm upgrade --install airport-service airport-service -n airport \
     -f values-prod.yaml --set image.tag=sha-<commit> --wait --timeout 10m
   ```
   Kolejność startu: Job `airport-service-migrate-<rewizja>` czeka na bazę, migruje i ładuje
   dane demo; pod web czeka w init containerze, aż schemat będzie aktualny.
4. **Sprawdzenie:**
   ```bash
   kubectl -n airport get pods,certificate                     # web Running, migrate Completed, READY True
   curl -I https://airport.tomaszherman.eu/health/             # HTTP/2 200
   ```
5. **Konto administratora** (opcjonalnie):
   ```bash
   kubectl -n airport exec -it deploy/airport-service-web -- python manage.py createsuperuser
   ```

## Nowa wersja i rollback
```bash
cd ~/airport-deploy        # po skopiowaniu aktualnego deploy/helm, jeśli chart się zmienił
helm upgrade airport-service airport-service -n airport -f values-prod.yaml \
  --set image.tag=sha-<commit> --wait --timeout 10m
helm history airport-service -n airport
helm rollback airport-service <rewizja> -n airport
```
- Każda rewizja dostaje nowy Job migracji; nowy pod web przyjmuje ruch dopiero po migracji
  i udanym `/ready/` (`maxUnavailable: 0`, więc strona działa w trakcie wymiany).
- `seed_demo` przy każdym wdrożeniu i co godzinę (CronJob) dokłada loty na brakujące dni;
  rozkład demo nie „starzeje się”. Ręczne uruchomienie sprzątania:
  `kubectl -n airport create job --from=cronjob/airport-service-demo-reset demo-reset-now`.
- Rollback nie cofa migracji: przy zmianie schematu najpierw `migrate airport <poprzednia>`
  na kopii bazy.

## Adres klienta i limity zapytań
Limity zapytań działają per odwiedzający: goście `100/day` na adres IP, zalogowani
`1000/day` na użytkownika, a wspólne konto demo `1000/day` na adres IP (`THROTTLE_ANON`,
`THROTTLE_USER` w `values.yaml`).

To wymaga, żeby do aplikacji docierał prawdziwy adres. Traefik z k3s ma
`externalTrafficPolicy: Local` (`HelmChartConfig` w
[`deploy/infra/traefik-config.yaml` w repozytorium JobRadar](https://github.com/Tomek93x/jobradar/blob/main/deploy/infra/traefik-config.yaml)).
Przy domyślnym `Cluster` load balancer k3s (svclb) podmieniał adres źródłowy i każdy
odwiedzający był widoczny jako `10.42.0.1`, więc limity „per IP” były wspólne dla wszystkich.

Sprawdzenie: pierwsze pole linii logu gunicorna to `X-Forwarded-For`, czyli adres
odwiedzającego, a nie `10.42.0.1`:
```bash
kubectl -n airport logs deploy/airport-service-web -c web --since=5m | grep -v kube-probe | tail
```

## Sekrety po wdrożeniu
Zmiana (np. nowy `SECRET_KEY`): `kubectl -n airport edit secret airport-service-secrets`
(wartości w base64) albo ponowne `create secret ... --dry-run=client -o yaml | kubectl apply -f -`,
potem `kubectl -n airport rollout restart deploy/airport-service-web`.

## Kopie zapasowe
Baza `airport` jest we wspólnym Postgresie, więc obejmuje ją codzienny `pg-backup`
(`/var/backups/postgres/airport-<data>.dump`, 7 dni). Odtworzenie:
```bash
kubectl -n airport scale deploy/airport-service-web --replicas=0
kubectl -n infra cp airport-2026-12-11.dump postgres-0:/tmp/r.dump
kubectl -n infra exec postgres-0 -- pg_restore -U postgres -d airport --clean --if-exists --no-owner --role=airport /tmp/r.dump
kubectl -n airport scale deploy/airport-service-web --replicas=1
```

## Test lokalny chartu
Chart da się zainstalować bez zewnętrznych sekretów (np. na k3d, z Postgresem w klastrze
albo na komputerze):
```bash
helm install airport-service deploy/helm/airport-service -n airport --create-namespace \
  --set ingress.host=airport.localhost --set ingress.tls.enabled=false \
  --set secrets.create=true --set secrets.values.SECRET_KEY=test \
  --set secrets.values.DATABASE_URL=postgresql://user:pass@host:5432/db
```
W CI chart przechodzi `helm lint` i walidację wyrenderowanych manifestów (kubeconform).

## Rozwiązywanie problemów
| Objaw | Przyczyna i rozwiązanie |
|---|---|
| Pod web wisi na `Init:0/1` | Czeka na migracje: `kubectl -n airport logs job/airport-service-migrate-<N> -c migrate`. |
| Job migracji `CreateContainerConfigError` | Brak Secretu albo klucza `SECRET_KEY` / `DATABASE_URL`: `kubectl -n airport describe pod <pod>`. |
| `password authentication failed` | Hasło w `DATABASE_URL` różne od nadanego przez `create-app-db`; nadaj je ponownie tym samym skryptem. |
| `400 Bad Request` na stronie | Inny host niż `ingress.host` (`ALLOWED_HOSTS`). |
| `403 CSRF` przy logowaniu demo | Strona otwarta nie przez HTTPS albo inny host niż w `CSRF_TRUSTED_ORIGINS`. |
| `ImagePullBackOff` | Pakiet GHCR prywatny albo literówka w tagu. |
