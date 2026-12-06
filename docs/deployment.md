# Deployment

How a change reaches the people who use an app: the images CI publishes, where they run, and how a host moves to a new version or back. The pipeline that builds them is described in [development/ci-cd.md](development/ci-cd.md); a first installation in [installation.md](installation.md).

## Images

- Registry: `ghcr.io/<owner>/<repo>/<app>`.
- Tags: `sha-<full commit sha>` on every push to `main`, plus `latest`. Deploy by digest or by `sha-` tag. The Synology `docker-compose.yml` files default to `latest` for convenience on a home NAS: set `IMAGE_TAG` to a `sha-` tag to freeze a version.
- Labels: OCI `org.opencontainers.image.*` labels, including the source commit.
- Provenance: verify an image with `gh attestation verify oci://ghcr.io/<owner>/<repo>/<app>:sha-<sha> --owner <owner>`.

## Deployment targets

| Target | When to use | Notes |
|---|---|---|
| GitHub Pages | One static site per repository | Pages hosts a single site: only one app owns it at a time, currently `sky-chart`. See [Hand over GitHub Pages](#hand-over-github-pages). |
| Synology NAS (Container Manager) | Private use at home | Each app's `docker-compose.yml` runs the GHCR image; see [installation.md](installation.md). The NAS pulls, nothing is pushed to it. |
| Container platform (Kubernetes, Azure Container Apps, ...) | Every other app | Pull the image from GHCR by digest. Declarative deployment (for example an ArgoCD-managed manifest repository) is kept outside this repository. |

## Hand over GitHub Pages

Pages is served at `https://<owner>.github.io/<repo>/`. The app that owns it builds its site with `make build BASE_PATH=/<repo>/` (static web app) or `make pages BASE_PATH=/<repo>/` (service with an embedded user interface, whose site then asks for the address of the server); see the baselines in [the app contract](development/app-contract.md#stack-baselines).

To give Pages to another app, in a single pull request:

1. In the current owner's workflow (`app-sky-chart.yml`), remove `pages: true` from the `verify` job, delete the `pages` job and the `reusable-pages.yml` trigger paths.
2. In the new owner's workflow, add `pages: true` to its `verify` job, copy the `pages` job and add `reusable-pages.yml` to its trigger paths.
3. Update the Deployment column of the root `README.md` and the owner named in [Deployment targets](#deployment-targets).

The previous app keeps being published as a container image. Two workflows must never deploy Pages at the same time: each deployment replaces the whole site. Data a previous app kept in the browser (`localStorage`) stays there but is no longer reachable from the site.

## Update and roll back

```bash
cd /volume1/docker/volumes/<app>
sudo docker compose pull
sudo docker compose up -d        # not needed for dupscan: the next run uses the new image
```

`IMAGE_TAG=latest` follows the `main` branch. To freeze a version, or to go back to the previous one, set `IMAGE_TAG=sha-<full commit sha>` in `.env` and run the same commands. The tags are listed on the package page of the repository on GitHub.

- The services (family-hub, voice-notes) migrate their database with Flyway when they start, and an older image does not undo a migration. Download a backup before updating: restoring it is how to go back to the state before the update.
- A `docker-compose.yml` can pin a second image by digest, such as the whisper.cpp engine of voice-notes. Dependabot updates that digest in the repository; copy the new `docker-compose.yml` to the NAS after such a change, then run the same commands.
