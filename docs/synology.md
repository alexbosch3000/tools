# Run the apps on a Synology NAS

How to run the published images with Container Manager on DSM 7. The images are built for `linux/amd64`, so they need a Synology model with an x86_64 (Intel or AMD) processor. On an ARM model they fail with `exec format error`.

The NAS pulls the images from GHCR, which is public: no registry login, and nothing is pushed to the NAS.

## Prerequisites

- **Container Manager** installed from Package Center.
- **SSH** enabled (Control Panel → Terminal & SNMP). Every command below runs over SSH, and Docker needs `sudo` on DSM. If `docker compose` is not found, use `docker-compose`.

## Install an app

The steps are the same for every app under `apps/`:

1. Create `/volume1/docker/volumes/<app>` and copy `docker-compose.yml` and `.env.example` from `apps/<app>/` into it (File Station or `scp`). Rename `.env.example` to `.env` and adjust it. The variables are listed in the app's README.
2. Start it from that folder:

   ```bash
   cd /volume1/docker/volumes/<app>
   sudo docker compose up -d
   ```

Container Manager → Project → Create can also use the folder.

## my-todo-list

It answers on `http://<nas>:8080` (change `HOST_PORT` if the port is taken; DSM itself uses 5000 and 5001). The container exposes `GET /healthz`, and Docker reports its health in Container Manager.

To reach it over HTTPS, add a rule in Control Panel → Login Portal → Advanced → Reverse Proxy that forwards `https://<hostname>:443` to `http://localhost:8080`, with a certificate from Control Panel → Security → Certificate. Do not forward port 8080 on the router.

Tasks are stored in each browser's `localStorage`: they are not shared between devices, nor with the GitHub Pages version of the app.

## sky-chart

It answers on `http://<nas>:8083` (`HOST_PORT`), with `GET /healthz` for Container Manager. Like my-todo-list it is a static site: put an HTTPS reverse proxy rule in front of it rather than forwarding the port on the router. The same site is published on GitHub Pages (`https://alexbosch3000.github.io/tools/`). Charts and settings stay in each browser's `localStorage`, separately for the NAS and for GitHub Pages.

## family-hub

It answers on `http://<nas>:8081` (`HOST_PORT`). The database lives in `DATA_DIR`, which must exist and belong to the account in `PUID:PGID` before the first start:

```bash
id <your-dsm-user>                                  # uid=1026(...) gid=100(users) -> PUID=1026, PGID=100
sudo mkdir -p /volume1/docker/volumes/family-hub/data
sudo chown 1026:100 /volume1/docker/volumes/family-hub/data   # your PUID:PGID
cd /volume1/docker/volumes/family-hub && sudo docker compose up -d
```

Open the app once from the local network and create the first parent account before publishing it: until then, the first visitor would create it. To reach it from outside, add a reverse proxy rule (Control Panel → Login Portal → Advanced → Reverse Proxy) from `https://<hostname>:443` to `http://localhost:8081`, with a certificate for `<hostname>` (Control Panel → Security → Certificate, Let's Encrypt). Never forward port 8081 on the router.

Use the interface served by the NAS: GitHub Pages (`https://alexbosch3000.github.io/tools/`) now publishes sky-chart. Keep `APP_ALLOWED_ORIGINS` empty (the default of `.env.example`): that origin is shared by every GitHub Pages site of the account and no longer serves family-hub. If family-hub takes Pages back ([Hand over GitHub Pages](ci-cd.md#hand-over-github-pages)), its Pages interface asks once for the server address, `https://<hostname>`, which requires the HTTPS reverse proxy above and `APP_ALLOWED_ORIGINS=https://alexbosch3000.github.io`.

Observability: set `OTEL_EXPORTER_OTLP_ENDPOINT` in `.env` to an OpenTelemetry collector (for example `http://<collector>:4318`) to export traces, logs and metrics; Prometheus can also scrape `/actuator/prometheus`.

Backups: the *Famille* page offers a consistent copy of the database to download. With Hyper Backup, back up `DATA_DIR` while the container is stopped: a copy of a running SQLite database can miss its latest changes, which are still in `family-hub.db-wal`.

## dupscan

A scan runs to completion and exits, so the project is started on demand rather than kept running.

1. Find the account that owns your photos and put its ids in `.env`:

   ```bash
   id <your-dsm-user>        # uid=1026(...) gid=100(users) -> PUID=1026, PGID=100
   ```

2. Create the output folder and give it to that account:

   ```bash
   sudo mkdir -p /volume1/docker/volumes/dupscan
   sudo chown 1026:100 /volume1/docker/volumes/dupscan     # your PUID:PGID
   ```

3. Run a scan:

   ```bash
   cd /volume1/docker/volumes/dupscan
   sudo docker compose run --rm dupscan
   ```

The reports `duplicates.xlsx` and `duplicates.csv` and the index `index.db` are written to `DATA_DIR`. The photos are mounted read-only and are never modified. The index makes later scans incremental. Thumbnails in `@eaDir` are skipped.

To schedule it, create a user-defined script in Control Panel → Task Scheduler running as `root`. The tool exits with `1` when it finds duplicates, which Task Scheduler would report as a failure, so accept that code:

```bash
cd /volume1/docker/volumes/dupscan && docker compose run --rm dupscan || [ $? -eq 1 ]
```

## voice-notes

Two containers: the service on `http://<nas>:8082` (`HOST_PORT`) and the whisper.cpp server that transcribes the recordings. The engine publishes no port and has no route outside: only voice-notes reaches it.

1. Create the folders and give them to the account in `PUID:PGID`:

   ```bash
   id <your-dsm-user>                                     # uid=1026(...) gid=100(users) -> PUID=1026, PGID=100
   sudo mkdir -p /volume1/docker/volumes/voice-notes/data /volume1/docker/volumes/voice-notes/models
   sudo chown 1026:100 /volume1/docker/volumes/voice-notes/data /volume1/docker/volumes/voice-notes/models   # your PUID:PGID
   ```

2. Download the Whisper model and the Silero voice activity model into `MODELS_DIR` (about 190 MB for `small-q5_1`). With another `WHISPER_MODEL`, download `ggml-<model>.bin` instead:

   ```bash
   cd /volume1/docker/volumes/voice-notes/models
   curl -fLO https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin
   curl -fLO https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v6.2.0.bin
   ```

3. Start it: `cd /volume1/docker/volumes/voice-notes && sudo docker compose up -d`. *Réglages* shows whether the engine answers; until it does, recordings wait and are transcribed later.

Open the app once from the local network and create the owner account before publishing it: until then, the first visitor would create it. The microphone only works in a secure context, so the phone must reach the app over HTTPS: add a reverse proxy rule (Control Panel → Login Portal → Advanced → Reverse Proxy) from `https://<hostname>:443` to `http://localhost:8082`, with a certificate for `<hostname>` (Control Panel → Security → Certificate, Let's Encrypt). Never forward port 8082 on the router. Then, on the phone, open `https://<hostname>` and install it (Chrome: *Ajouter à l'écran d'accueil*); a long press on the icon offers *Nouvelle note*.

Optional AI: create the key file, readable by `PUID` only, then set `AI_ENABLED=true` in `.env` and uncomment the `secrets` lines and `ANTHROPIC_API_KEY_FILE` in `docker-compose.yml`. Only then does voice-notes reach `api.anthropic.com`.

```bash
sudo mkdir -p /volume1/docker/volumes/voice-notes/secrets
sudo sh -c 'umask 077 && cat > /volume1/docker/volumes/voice-notes/secrets/anthropic_api_key'   # paste the key, then Ctrl-D
sudo chown 1026:100 /volume1/docker/volumes/voice-notes/secrets/anthropic_api_key               # your PUID:PGID
```

Memory: `MEM_LIMIT` (`512m`) bounds the service and `WHISPER_MEM_LIMIT` (`1g`) the engine, which runs `WHISPER_THREADS` (2) threads at a lower CPU priority than other containers. `small-q5_1` needs about 0.5 GB while transcribing; raise `WHISPER_MEM_LIMIT` for a larger model, and lower `WHISPER_THREADS` if transcriptions slow the NAS down.

Backups: *Réglages* offers a consistent copy of the database, recordings included, which also restores a fresh instance (see the app README). With Hyper Backup, back up `DATA_DIR` while the containers are stopped: a copy of a running SQLite database can miss its latest changes, which are still in `voice-notes.db-wal`. `MODELS_DIR` needs no backup: download the models again.

## Update and roll back

```bash
cd /volume1/docker/volumes/<app>
sudo docker compose pull
sudo docker compose up -d        # not needed for dupscan: the next run uses the new image
```

`IMAGE_TAG=latest` follows the `main` branch. To freeze a version, or to go back to the previous one, set `IMAGE_TAG=sha-<full commit sha>` in `.env` and run the same commands. The tags are listed on the package page of the repository on GitHub.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `exec format error` | The NAS has an ARM processor | These images are amd64 only; an ARM model needs an `arm64` build. |
| `Cannot open index at /data/index.db` | `PUID:PGID` cannot write `DATA_DIR` | `chown` the folder to that account, or fix the ids in `.env`. |
| voice-notes: *Réglages* says the transcription engine does not answer | A model file is missing from `MODELS_DIR`, or the engine ran out of memory | `sudo docker compose logs whisper`; download the model, or raise `WHISPER_MEM_LIMIT`. |
| voice-notes: recording asks for a secure connection | The page is served over plain HTTP, where browsers hide the microphone | Use the reverse proxy address `https://<hostname>`. |
| `NanoCPUs can not be set` | The Synology kernel has no CPU quota support | Remove the `cpus:` line from `docker-compose.yml`. |
| `PIDs limit discarded` warning at start | The Synology kernel cannot limit the number of processes | Nothing to do: the containers start, without that limit. |
| `port is already allocated` | Another service uses `HOST_PORT` | Set another `HOST_PORT` in `.env`. |
| `dupscan` exits with code `1` | Duplicates were found | Expected: the reports list them. `2` is a usage error, `3` a runtime error. |

Container logs rotate at three files of 10 MB, so they cannot fill the volume.
