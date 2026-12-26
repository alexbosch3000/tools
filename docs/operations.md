# Operations

How to run the installed apps day to day: check them, read their logs, back them up, and find each app's own procedures. Installing is in [installation.md](installation.md), updating and rolling back in [deployment.md](deployment.md#update-and-roll-back). The guarantees behind these procedures are in [quality/](quality).

## Per app

| App | Check it | Back it up | Its procedures |
|---|---|---|---|
| my-todo-list | `GET /healthz` | Nothing on the server: tasks stay in each browser | [Operations](../apps/my-todo-list/README.md#operations) |
| sky-chart | `GET /healthz` | Nothing on the server: charts and settings stay in each browser; *Exporter* saves a chart as a file | [Operations](../apps/sky-chart/README.md#operations) |
| swiss-knife | `GET /healthz` | Nothing to back up: the app stores no data | [Operations](../apps/swiss-knife/README.md#operations) |
| family-hub | `GET /readyz`, Docker health status | *Famille* → backup, or `GET /api/admin/backup` | [operations.md](../apps/family-hub/docs/operations.md) |
| voice-notes | `GET /readyz`, Docker health status; the transcription engine in *Réglages* | *Réglages* → backup, or `GET /api/admin/backup` | [operations.md](../apps/voice-notes/docs/operations.md) |
| dupscan | Its exit code: `0` nothing found, `1` duplicates found, `2` usage error, `3` runtime error | Not needed: the index is rebuilt by a full scan | [Operations](../apps/dupscan/README.md#operations) |

## Common tasks

From the app's folder on the NAS, `/volume1/docker/volumes/<app>`:

```bash
sudo docker compose ps                     # state and health of each container
sudo docker compose logs --tail=100 -f     # recent logs, JSON, one event per line
sudo docker compose restart                # restart without changing the image
curl -fsS http://localhost:<HOST_PORT>/readyz; echo   # a service is ready
```

- **Backups.** The services' backup endpoint gives a consistent copy while they run; a file copy of `DATA_DIR`, with Hyper Backup for example, is consistent only while the containers are stopped. Nothing takes backups automatically: schedule the scripted backup with DSM's Task Scheduler, or take one before every update. Why it matters is in [quality/availability.md](quality/availability.md#data-durability).
- **Restore.** From the app's settings screen, or from the first-run screen of a fresh instance. Every device is signed out afterwards. The steps of a rebuild are in [quality/availability.md](quality/availability.md#disaster-recovery).
- **Telemetry.** Metrics, traces and log shipping are set up as [quality/observability.md](quality/observability.md#collect-the-signals) describes.
- **Problems.** Start with the [installation troubleshooting](installation.md#troubleshooting), then the app's own table.
