# Installation on a Synology NAS

How to install the published images with Container Manager on DSM 7: the steps every app shares. Each app's own steps (folders, first account, models, secrets) are in its documentation, listed in [Per-app steps](#per-app-steps).

The images are built for `linux/amd64`, so they need a Synology model with an x86_64 (Intel or AMD) processor. On an ARM model they fail with `exec format error`. The NAS pulls the images from GHCR, where their packages are public: no registry login, and nothing is pushed to the NAS.

## Prerequisites

- **Container Manager** installed from Package Center.
- **SSH** enabled (Control Panel → Terminal & SNMP). Every command below runs over SSH, and Docker needs `sudo` on DSM. If `docker compose` is not found, use `docker-compose`.

## Install an app

1. Find the account that will own the app's files and note its ids for `PUID` and `PGID`:

   ```bash
   id <your-dsm-user>        # uid=1026(...) gid=100(users) -> PUID=1026, PGID=100
   ```

2. Create `/volume1/docker/volumes/<app>` and copy `docker-compose.yml` and `.env.example` from `apps/<app>/` into it (File Station or `scp`). Rename `.env.example` to `.env` and adjust it. The variables are listed in the app's README.
3. Create the folders the app writes to, as its own steps say, and give them to that account (`sudo chown <PUID>:<PGID> <folder>`).
4. Start it from that folder:

   ```bash
   cd /volume1/docker/volumes/<app>
   sudo docker compose up -d
   ```

Container Manager → Project → Create can also use the folder. Updating and rolling back are described in [deployment.md](deployment.md#update-and-roll-back).

## Expose an app over HTTPS

A user interface or a service published beyond the local network goes through the DSM reverse proxy, never through a port forwarded on the router.

1. Get a certificate for `<hostname>`: Control Panel → Security → Certificate, Let's Encrypt.
2. Add a rule in Control Panel → Login Portal → Advanced → Reverse Proxy: source `HTTPS`, `<hostname>`, port `443`; destination `HTTP`, `localhost`, the app's `HOST_PORT`. Assign the certificate to `<hostname>`.

An app that creates its first account on the first visit is set up from the local network before this step: until then, the first visitor would create that account.

## Per-app steps

| App | Kind | Port (`HOST_PORT`) | Steps |
|---|---|---|---|
| my-todo-list | User interface | `8080` | [README, Installation](../apps/my-todo-list/README.md#installation) |
| sky-chart | User interface, also on GitHub Pages | `8083` | [README, Installation](../apps/sky-chart/README.md#installation) |
| swiss-knife | User interface | `8084` | [README, Installation](../apps/swiss-knife/README.md#installation) |
| family-hub | Service | `8081` | [docs/installation.md](../apps/family-hub/docs/installation.md) |
| voice-notes | Service, with a transcription engine | `8082` | [docs/installation.md](../apps/voice-notes/docs/installation.md) |
| dupscan | Command-line tool, run on demand | none | [README, Installation](../apps/dupscan/README.md#installation) |

DSM itself uses ports 5000 and 5001.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `exec format error` | The NAS has an ARM processor | These images are amd64 only; an ARM model needs an `arm64` build. |
| `denied` or `not found` when pulling an image | The package is private, or not published yet | See [Repository settings](development/ci-cd.md#repository-settings). |
| The container cannot write to its data folder | `PUID:PGID` does not own `DATA_DIR` | `chown` the folder to that account, or fix the ids in `.env`. |
| `NanoCPUs can not be set` | The Synology kernel has no CPU quota support | Remove the `cpus:` line from `docker-compose.yml`; the apps use none. |
| `PIDs limit discarded` warning at start | The Synology kernel cannot limit the number of processes | Nothing to do: the containers start, without that limit. |
| `port is already allocated` | Another service uses `HOST_PORT` | Set another `HOST_PORT` in `.env`, and in the reverse proxy rule. |

Each app lists its own symptoms in its operations documentation. Container logs rotate at three files of 10 MB, so they cannot fill the volume.
