# Standard targets shared by every app in this repository (see docs/development/app-contract.md).
# Two toolchains: npm for the user interface in web/, Maven for the service that serves it.
# Run `make help` to list them.

APP   := voice-notes
IMAGE ?= $(APP):local
PORT  ?= 8080
MVN   := ./mvnw -B -ntp
NPM   := npm --prefix web
JAR   := target/$(APP).jar

# Port the smoke test publishes on the loopback interface.
SMOKE_PORT ?= 18080

# Container hardening: read-only root filesystem, no capabilities, no privilege escalation. The
# SQLite driver extracts its native library to /tmp and loads it from there, so /tmp allows exec;
# /data holds the database (a volume in production).
HARDENING := --read-only --tmpfs /tmp:exec --tmpfs /data:uid=10001,gid=10001 --cap-drop ALL --security-opt no-new-privileges

# Local whisper.cpp server for `make run` and the transcription samples. The image is the one of
# docker-compose.yml, pinned by digest; the command line mirrors the one there.
WHISPER_IMAGE := ghcr.io/ggml-org/whisper.cpp:main@sha256:7f379c932430f3ef3eb6bd731e96ca6442b342d56f3a3ea62b0f083a1735fef5
WHISPER_MODEL ?= small-q5_1
WHISPER_THREADS ?= 2
WHISPER_PORT ?= 8178
VAD_MODEL := ggml-silero-v6.2.0.bin
MODELS := models
SAMPLES := src/test/resources/samples

.DEFAULT_GOAL := help
.PHONY: help install lint test audit build api run dev-web image image-run smoke whisper-model whisper stt-fixtures test-stt ci clean

help: ## List available targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

install: ## Install dependencies exactly as locked
	$(NPM) ci --no-fund
	$(MVN) -DskipTests dependency:go-offline

lint: ## Run static analysis
	$(NPM) run lint
	$(MVN) checkstyle:check

test: ## Run unit and integration tests (Vitest, then JUnit on a temporary SQLite file)
	$(NPM) test
	$(MVN) verify

audit: ## Fail on high or critical known vulnerabilities
	$(NPM) audit --audit-level=high
	$(MVN) -DskipTests package ossindex:audit

build: ## Build the user interface, then the runnable jar that serves it
	$(NPM) run build
	$(MVN) -DskipTests package

api: ## After an API change: rewrite the OpenAPI contract and regenerate the TypeScript client types
	$(MVN) test -Dtest=OpenApiContractTest -DupdateContract=true -Dsurefire.failIfNoSpecifiedTests=false
	$(NPM) run gen:api

run: build ## Start the service on http://localhost:8080 with its database in ./data
	java --enable-native-access=ALL-UNNAMED -jar $(JAR)

dev-web: ## Start the UI with hot reload on http://localhost:5173, proxying /api to `make run`
	$(NPM) run dev

image: ## Build the container image
	docker build -t $(IMAGE) .

image-run: ## Run the container image with production-like hardening
	docker run --rm -p $(PORT):8080 $(HARDENING) $(IMAGE)

smoke: ## Check the hardened image starts, migrates its database and answers on /readyz and /healthz
	@cid=$$(docker run -d -p 127.0.0.1:$(SMOKE_PORT):8080 $(HARDENING) $(IMAGE)) && \
	trap 'docker rm -f $$cid >/dev/null' EXIT && \
	for i in $$(seq 1 30); do \
	  curl -fsS http://127.0.0.1:$(SMOKE_PORT)/readyz >/dev/null 2>&1 && \
	  curl -fsS http://127.0.0.1:$(SMOKE_PORT)/healthz && echo && exit 0; sleep 1; \
	done; \
	echo "readyz did not answer" >&2; docker logs $$cid >&2; exit 1

whisper-model: ## Download the Whisper model (WHISPER_MODEL) and the Silero voice activity model into ./models
	mkdir -p $(MODELS)
	[ -s $(MODELS)/ggml-$(WHISPER_MODEL).bin ] || curl -fL --proto =https -o $(MODELS)/ggml-$(WHISPER_MODEL).bin \
	  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-$(WHISPER_MODEL).bin
	[ -s $(MODELS)/$(VAD_MODEL) ] || curl -fL --proto =https -o $(MODELS)/$(VAD_MODEL) \
	  https://huggingface.co/ggml-org/whisper-vad/resolve/main/$(VAD_MODEL)

whisper: ## Start a local whisper.cpp server on http://localhost:8178, the default STT_URL (needs `make whisper-model`)
	docker run --rm -p 127.0.0.1:$(WHISPER_PORT):8080 -v $(CURDIR)/$(MODELS):/models:ro \
	  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges --entrypoint sh $(WHISPER_IMAGE) \
	  -c "exec whisper-server --host 0.0.0.0 --port 8080 -m /models/ggml-$(WHISPER_MODEL).bin -l fr \
	      --convert --tmp-dir /tmp --vad --vad-model /models/$(VAD_MODEL) -t $(WHISPER_THREADS)"

stt-fixtures: ## After adding recordings: record the answer of the local server (`make whisper`) for each sample
	@for audio in $(SAMPLES)/*.webm $(SAMPLES)/*.ogg $(SAMPLES)/*.m4a $(SAMPLES)/*.wav; do \
	  [ -e "$$audio" ] || continue; echo "$$audio"; \
	  curl -fsS -F "file=@$$audio" -F response_format=json -F temperature=0 \
	    http://127.0.0.1:$(WHISPER_PORT)/inference > "$${audio%.*}.json" || exit 1; \
	done

test-stt: ## Transcribe every sample, private ones included, with the local server and print the recall per file
	VOICENOTES_STT_TESTS=1 STT_URL=http://127.0.0.1:$(WHISPER_PORT) \
	  $(MVN) test -Dtest=SttAcceptanceTest -Dsurefire.failIfNoSpecifiedTests=false

ci: install lint test audit build ## Run the same checks as CI

clean: ## Remove build output and dependencies (the local database in ./data is kept)
	$(MVN) clean
	rm -rf web/dist web/node_modules
