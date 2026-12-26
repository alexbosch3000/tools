# Availability

How the apps stay up, degrade, and come back after a failure. They are built for one household on one NAS: each runs as a single instance, so availability rests on restarting fast, degrading gracefully and restoring data, not on redundancy.

## Single instance by design

The services keep their data in SQLite, which allows one writer: they hold a single database connection and run as one container. Scaling out or running two instances side by side is not supported. A NAS outage stops every app; [Disaster recovery](#disaster-recovery) is how they come back elsewhere.

## Health and restarts

| App | Restart policy | Probes | Shutdown |
|---|---|---|---|
| my-todo-list | `unless-stopped` | `GET /healthz`, Docker health check | Not required for a user interface |
| sky-chart | `unless-stopped`; GitHub Pages serves the same site independently | `GET /healthz`, Docker health check | Not required for a user interface |
| swiss-knife | `unless-stopped` | `GET /healthz`, Docker health check | Not required for a user interface |
| family-hub | `unless-stopped` | `/healthz` (liveness), `/readyz` (database and 50 MB free on the data disk), Docker health check | Graceful, 30 seconds |
| voice-notes | `unless-stopped`, engine included | Same as family-hub; the transcription engine stays out of readiness | Graceful, 30 seconds |
| dupscan | none: started on demand | none | An interrupted scan resumes from its index |

Docker restarts a container whose process exits. Plain Docker Compose does not restart a container that is only reported unhealthy: the health status is shown in Container Manager, and monitoring is how someone learns about it: family-hub's alert rules include `FamilyHubDown`, raised when its metrics stop arriving for 5 minutes.

## Degraded modes

| App | When this fails | What still works |
|---|---|---|
| voice-notes | The transcription engine | Capture: recordings wait and are retried after 1, 5 and 15 minutes, 1 and 3 hours, then marked failed with a *Réessayer* button |
| voice-notes | The network between the phone and the NAS | Recording: notes wait on the phone and are sent when the network returns |
| voice-notes | The Claude API | Everything: the note keeps its transcript and local suggestion; a manual request answers `503` |
| family-hub | Tesseract (reading photos and scanned PDFs) | Everything else, pasted text included: reading a photo answers `503` |
| my-todo-list | The server | The page already loaded; tasks are in the browser |
| sky-chart | WebGL in the browser | Every view but the 3D ones, which show a notice |
| sky-chart | The NAS | The same site on GitHub Pages, with its own browser storage |
| swiss-knife | The server | The page already loaded: every tool runs in the browser |

## Data durability

| App | Data | Backup | What a loss costs |
|---|---|---|---|
| family-hub | SQLite database in `DATA_DIR` | Consistent copy from the UI or `GET /api/admin/backup` while it runs; a file copy of `DATA_DIR` only while it is stopped | Everything since the last backup |
| voice-notes | SQLite database in `DATA_DIR`, recordings included | Same, from *Réglages*; models are downloaded again | Everything since the last backup |
| my-todo-list | The browser's `localStorage` | none on the server | The tasks of that browser |
| sky-chart | The browser's `localStorage` | *Exporter* (JSON or Markdown, per chart) | The charts and settings of that browser |
| swiss-knife | none | not needed | Nothing |
| dupscan | Its index and reports in `DATA_DIR` | not needed | A full re-hash on the next scan |

The apps take no backup on their own: the recovery point is the last backup someone took. The backup endpoint can be scripted (see each service's operations page) and run by DSM's Task Scheduler; Hyper Backup can then keep the files off the NAS.

## Updates and rollback

A new version replaces the running container in seconds (`docker compose pull` then `up -d`). Rolling back means running an earlier `sha-` tag; a service's database migration is not undone by that, so a backup taken before the update is what restores the earlier state. See [Update and roll back](../deployment.md#update-and-roll-back).

## Disaster recovery

1. On a new host, install the app as [installation.md](../installation.md) and its own steps describe, with the image tag that was running.
2. Before publishing it, restore the latest backup from the first-run screen (`/api/setup/restore` for scripts): it checks the file, migrates an older schema and signs every device out.
3. Download what is not in the backup again (voice-notes models), recreate the secrets (voice-notes AI key), then publish the app through the reverse proxy.

The recovery time has not been measured; it is mostly the time to download the images and, for voice-notes, its models.
