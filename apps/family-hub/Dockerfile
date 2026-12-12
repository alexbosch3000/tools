# Builds the React user interface and the Spring Boot jar that serves it, then runs the service on a
# JRE-only image as a non-root user. Base images are pinned by digest; Dependabot keeps them up to date.

FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
# --ignore-scripts: the `prepare` hook generates API types from sources not copied yet; `npm run build` does it.
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY web/ ./
RUN npm run build

FROM maven:3.10.0-eclipse-temurin-27@sha256:a83dca2f65c72ace081f55a63231adbd6d88741caa4fdc68f7d5c9e450d1070c AS build
WORKDIR /build
# Warm the dependency cache from the manifest alone, so editing sources does not re-download the
# world. Best-effort: the package step below is what must succeed.
COPY pom.xml ./
RUN mvn -B -ntp -DskipTests dependency:go-offline || true
COPY src ./src
COPY --from=web /web/dist ./web/dist
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:25-jre-alpine@sha256:69c2a26e9894016e274c880fa542956d005b3755f84db765145185e87405bd89
# Version of the image (the CI passes sha-<commit>), reported as service.version in every signal.
ARG VERSION=dev
# Apply OS security fixes published after the base image was built, then create the unprivileged
# account the container runs as and the directory of its database. The no-op reference to VERSION
# makes the CI rerun this layer for every commit instead of replaying a cached, outdated upgrade.
# Tesseract with its French data reads photos locally: nothing is sent to an online service.
RUN : "image ${VERSION}" \
    && apk upgrade --no-cache \
    && apk add --no-cache tesseract-ocr tesseract-ocr-data-fra \
    && addgroup -S familyhub \
    && adduser -S -u 10001 -G familyhub familyhub \
    && mkdir /data && chown 10001:familyhub /data
COPY --from=build /build/target/family-hub.jar /app/family-hub.jar
COPY --from=build /build/target/otel/opentelemetry-javaagent.jar /otel/opentelemetry-javaagent.jar
COPY --chmod=755 docker-entrypoint.sh /app/docker-entrypoint.sh
ENV HOME=/tmp \
    APP_DATA_DIR=/data \
    OTEL_SERVICE_NAME=family-hub \
    OTEL_RESOURCE_ATTRIBUTES=service.namespace=tools,service.version=${VERSION} \
    OTEL_JAVAAGENT_LOGGING=application \
    OTEL_INSTRUMENTATION_MICROMETER_ENABLED=true \
    OTEL_INSTRUMENTATION_LOGBACK_APPENDER_EXPERIMENTAL_CAPTURE_KEY_VALUE_PAIR_ATTRIBUTES=true \
    OTEL_INSTRUMENTATION_COMMON_LOGGING_TRACE_ID=trace.id \
    OTEL_INSTRUMENTATION_COMMON_LOGGING_SPAN_ID=span.id \
    OTEL_INSTRUMENTATION_COMMON_LOGGING_TRACE_FLAGS=trace.flags
WORKDIR /app
USER 10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1
# Telemetry is configured with the standard OTEL_* variables; setting OTEL_EXPORTER_OTLP_ENDPOINT
# attaches the agent, which exports traces, logs and metrics over OTLP.
ENTRYPOINT ["/app/docker-entrypoint.sh"]
