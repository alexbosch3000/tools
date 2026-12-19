# voice-notes installation

How to install voice-notes on a Synology NAS. The steps every app shares (prerequisites, `PUID:PGID`, reverse proxy) are in [docs/installation.md](../../../docs/installation.md); this page adds what voice-notes needs. Day-to-day operation is in [operations.md](operations.md).

[`docker-compose.yml`](../docker-compose.yml) runs two containers, both with a read-only filesystem, no capabilities, capped memory and log rotation:

| Container | Role | Network |
|---|---|---|
| `voice-notes` | API, user interface, SQLite database in `DATA_DIR` | `HOST_PORT` (`8082`) on the NAS, published through the HTTPS reverse proxy |
| `whisper` | whisper.cpp server: transcribes one recording at a time, in French | An internal network shared with voice-notes only: no published port, no route outside. It has no authentication |

## 1. Folders

Create `/volume1/docker/volumes/voice-notes` with `docker-compose.yml` and `.env` as described in [Install an app](../../../docs/installation.md#install-an-app), then the data, model and secret folders. Docker mounts the API key file as a secret and refuses to start the service when it is missing, so create it empty even if the AI stays off:

```bash
cd /volume1/docker/volumes/voice-notes
sudo mkdir -p data models secrets
sudo touch secrets/anthropic_api_key && sudo chmod 600 secrets/anthropic_api_key   # empty while the AI is off
sudo chown 1026:100 data models secrets secrets/anthropic_api_key                 # your PUID:PGID
```

## 2. Models

Download the Whisper model and the Silero voice activity model into `MODELS_DIR`, under the names `docker-compose.yml` loads:

```bash
cd /volume1/docker/volumes/voice-notes/models
curl -fLO https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin
curl -fLO https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v6.2.0.bin
```

| `WHISPER_MODEL` | Trade-off |
|---|---|
| `small-q5_1` (default) | A good balance on a NAS |
| `small` | More accurate, slower |
| `base` | Faster, less accurate |

With another `WHISPER_MODEL`, download `ggml-<model>.bin` instead. `make whisper-model` downloads the same files on a development machine.

## 3. Start

```bash
cd /volume1/docker/volumes/voice-notes && sudo docker compose up -d
curl -fsS http://localhost:8082/readyz; echo
```

`/readyz` does not depend on the engine: capture works while it starts, and recordings wait until it answers. *Réglages* shows whether it does.

## 4. Owner account, HTTPS and phone

1. From the local network, open `http://<nas>:8082` and create the owner account, or restore a backup from the same screen. Do this before publishing the app: until then, the first visitor would create that account.
2. Publish it over HTTPS as [Expose an app over HTTPS](../../../docs/installation.md#expose-an-app-over-https) explains, to port `8082`. The microphone only works in a secure context: over plain HTTP, the app asks for a secure connection instead of recording.
3. On the phone, open `https://<hostname>`, sign in and install it: Chrome on Android, menu → *Ajouter à l'écran d'accueil*; Safari on iPhone, Share → *Sur l'écran d'accueil*. On Android, a long press on the icon offers *Nouvelle note*, which opens the recording screen directly.

## 5. AI (optional)

The AI is off by default and nothing leaves the NAS. To enable it, write the Anthropic API key, alone, into the file created in step 1, never into `.env`:

```bash
sudo sh -c 'cat > /volume1/docker/volumes/voice-notes/secrets/anthropic_api_key'   # paste the key, then Ctrl-D
```

The file keeps its owner and its `600` mode. `docker-compose.yml` mounts it as the Docker secret `anthropic_api_key`, from `SECRETS_DIR`, and points `ANTHROPIC_API_KEY_FILE` at it; the service reads it only when the AI is enabled. Set `AI_ENABLED=true` in `.env`, and run `sudo docker compose up -d`. voice-notes then reaches `api.anthropic.com` over HTTPS; the service refuses to start when the AI is enabled without a key. The `AI_*` settings are in the [README](../README.md#configuration).

## Resources

`MEM_LIMIT` (`512m`) caps the service. `WHISPER_MEM_LIMIT` (`1g`) caps the engine and `WHISPER_THREADS` (`2`) bounds a transcription; the engine also runs at a lower CPU priority than the other containers (`cpu_shares: 512`), so that a transcription never starves the NAS. Raise the memory for a larger model, and lower the threads if transcriptions slow the NAS down. A `cpus` quota is not used: Synology kernels refuse to create a container that asks for one.
