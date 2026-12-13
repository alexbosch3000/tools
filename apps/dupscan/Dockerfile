# Builds the runnable jar, then runs the CLI on a JRE-only image as a non-root user.
# Base images are pinned by digest; Dependabot keeps them up to date.

FROM maven:3.10.0-eclipse-temurin-27@sha256:a83dca2f65c72ace081f55a63231adbd6d88741caa4fdc68f7d5c9e450d1070c AS build
WORKDIR /build
# Warm the dependency cache from the manifests alone, so editing sources does not
# re-download the world. Best-effort: the package step below is what must succeed.
COPY pom.xml ./
COPY dupscan-core/pom.xml dupscan-core/
COPY dupscan-cli/pom.xml dupscan-cli/
RUN mvn -B -ntp -DskipTests dependency:go-offline || true
COPY . .
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:25-jre-alpine@sha256:69c2a26e9894016e274c880fa542956d005b3755f84db765145185e87405bd89
# Version of the image (the CI passes sha-<commit>).
ARG VERSION=dev
# Apply OS security fixes published after the base image was built, then create the
# unprivileged account the container runs as. The no-op reference to VERSION makes the CI rerun this layer
# for every commit instead of replaying a cached, outdated upgrade.
RUN : "image ${VERSION}" \
    && apk upgrade --no-cache \
    && addgroup -S dupscan \
    && adduser -S -u 10001 -G dupscan dupscan
COPY --from=build /build/dupscan-cli/target/dupscan.jar /app/dupscan.jar
# Keep the default index path (~/.dupscan) on tmpfs so the image works with a
# read-only root filesystem; mount a volume and pass --index for a persistent index.
ENV HOME=/tmp
WORKDIR /data
USER 10001
ENTRYPOINT ["java", "-jar", "/app/dupscan.jar"]
CMD ["--help"]
