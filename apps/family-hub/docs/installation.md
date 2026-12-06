# family-hub installation

How to install family-hub on a Synology NAS. The steps every app shares (prerequisites, `PUID:PGID`, reverse proxy) are in [docs/installation.md](../../../docs/installation.md); this page adds what family-hub needs. Day-to-day operation is in [operations.md](operations.md).

[`docker-compose.yml`](../docker-compose.yml) runs the published image with a read-only filesystem, no capabilities and log rotation, and keeps the database in `DATA_DIR`. `MEM_LIMIT` defaults to `768m`: Tesseract runs beside the JVM when a photo is read.

## 1. Data folder and start

Create `/volume1/docker/volumes/family-hub` with `docker-compose.yml` and `.env` as described in [Install an app](../../../docs/installation.md#install-an-app). `DATA_DIR` must exist and belong to `PUID:PGID` before the first start:

```bash
sudo mkdir -p /volume1/docker/volumes/family-hub/data
sudo chown 1026:100 /volume1/docker/volumes/family-hub/data   # your PUID:PGID
cd /volume1/docker/volumes/family-hub && sudo docker compose up -d
```

It answers on `http://<nas>:8081` (`HOST_PORT`).

## 2. First parent account

The first visit asks for the first parent's name, login and password. Do this before exposing the service: until then, anyone reaching it can create that account. Parents then add the other members in *Famille*; a member without login only appears as an assignee.

## 3. HTTPS

Publish it as [Expose an app over HTTPS](../../../docs/installation.md#expose-an-app-over-https) explains, to port `8081`.

## 4. Interface on GitHub Pages

Use the interface served by the NAS. The repository's GitHub Pages site (`https://alexbosch3000.github.io/tools/`) belongs to one app at a time, currently `sky-chart`, so the family-hub interface is not published there. Keep `APP_ALLOWED_ORIGINS` empty, the default of `.env.example`: that origin is shared by every GitHub Pages site of the account.

To take Pages back, follow [Hand over GitHub Pages](../../../docs/deployment.md#hand-over-github-pages): the `app-family-hub` workflow then publishes the interface built by `make pages`. At first use it asks for the address of the family's server and keeps it in the browser, with the access token. The server must then:

- be reached over HTTPS (an HTTPS page cannot call an HTTP server), through the reverse proxy of step 3;
- list `https://alexbosch3000.github.io` in `APP_ALLOWED_ORIGINS`.

The Pages build carries a Content Security Policy that only allows calls to HTTPS servers. Sessions use a Bearer token rather than a cookie: browsers block third-party cookies, and a token in a header is not sent automatically, so no CSRF protection is needed.
