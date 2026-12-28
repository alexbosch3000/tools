# Observability

What each app tells about itself while it runs, and how to collect it. The requirements are the logs, metrics and traces rows of the [runtime contract](../development/app-contract.md#runtime-contract); the Java services implement them as their [stack baseline](../development/app-contract.md#java-service-spring-boot-maven) describes.

## Signals per app

| App | Kind | Logs | Health | Metrics | Traces | Dashboards and alerts | Details |
|---|---|---|---|---|---|---|---|
| my-todo-list | User interface | NGINX access log, one JSON object per request on stdout; `/healthz` not logged | `GET /healthz`, Docker health check | none | none | none | [Operations](../../apps/my-todo-list/README.md#operations) |
| sky-chart | User interface | NGINX access log, one JSON object per request on stdout; `/healthz` not logged | `GET /healthz`, Docker health check | none | none | none | [Operations](../../apps/sky-chart/README.md#operations) |
| swiss-knife | User interface | NGINX access log, one JSON object per request on stdout; `/healthz` not logged | `GET /healthz`, Docker health check | none | none | none | [Operations](../../apps/swiss-knife/README.md#operations) |
| family-hub | Service | ECS JSON on stdout, with trace ids | `/healthz`, `/readyz`, Docker health check | `/actuator/prometheus`, business metrics `familyhub.*` | OpenTelemetry Java agent | Grafana dashboard and Prometheus alert rules in `observability/`, local stack with `make observe` | [Observability](../../apps/family-hub/docs/operations.md#observability) |
| voice-notes | Service | ECS JSON on stdout, with trace ids, never note contents | `/healthz`, `/readyz`, Docker health check; the engine in `/actuator/health`, outside readiness | `/actuator/prometheus`, business metrics `voicenotes.*` | OpenTelemetry Java agent | none yet | [Observability](../../apps/voice-notes/docs/operations.md#observability) |
| dupscan | Command-line tool | Progress and warnings on stderr, report table on stdout | none: it runs to completion | none | none | none | [Operations](../../apps/dupscan/README.md#operations) |

A command-line tool reports through its exit code instead; dupscan documents its codes in its README.

## Collect the signals

| Signal | How |
|---|---|
| Logs | `sudo docker compose logs <service>` on the host. Docker keeps three files of 10 MB per container. To keep them longer, ship stdout to a log store (Loki, Splunk) or set the OTLP endpoint below |
| Metrics | Scrape `/actuator/prometheus` from the local network on the app's `HOST_PORT`, or set the OTLP endpoint below. Metric names follow the Prometheus conventions, under a prefix per app |
| Traces, logs and metrics over OTLP | Set `OTEL_EXPORTER_OTLP_ENDPOINT` in the app's `.env`, for example `http://<collector>:4318`. The image then attaches the OpenTelemetry Java agent; with no endpoint, nothing is exported |
| Health | Container Manager shows the Docker health status; `/readyz` answers `503` when the database or its disk cannot take writes |

Every service sets the same resource attributes: `service.name` (the app), `service.namespace=tools` and `service.version` (the image tag, `sha-<commit>`), so a trace or a metric leads back to the commit that produced it.

## Content rules

Logs and spans carry ids and outcomes, never passwords, tokens or note contents; family-hub logs no amounts either, which only its aggregated spending metric reports. Metric labels take a small fixed set of values, so their number of series stays bounded.

## Gaps

- voice-notes has no dashboard or alert rules yet; family-hub's under `apps/family-hub/observability/` are the model to follow.
- The repository ships no central collector: each host chooses its own, through the standard `OTEL_*` variables.
