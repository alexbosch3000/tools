// Asks Claude to analyse a note with structured output; exists only when AI_ENABLED=true.
package io.github.alexbosch3000.voicenotes.assistant;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.http.HttpResponseFor;
import com.anthropic.errors.AnthropicException;
import com.anthropic.errors.AnthropicIoException;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.errors.InternalServerException;
import com.anthropic.errors.RateLimitException;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.StructuredMessage;
import com.anthropic.models.messages.StructuredMessageCreateParams;
import com.anthropic.models.messages.StructuredOutputConfig;
import com.anthropic.models.messages.StructuredTextBlock;
import jakarta.annotation.PreDestroy;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * One non-streaming request per note: the answer is short and bounded by AI_MAX_TOKENS. The SDK retries
 * rate limits, overloads (an InternalServerException) and server errors twice; what still fails is
 * reported as unavailable and is not retried automatically. The raw response is read for Anthropic's
 * request id, kept in the audit log. Neither the prompt nor the answer is logged.
 */
@Component
@ConditionalOnProperty(name = "ai.enabled", havingValue = "true")
class ClaudeNoteAssistant implements NoteAssistant {

    private static final Logger LOG = LoggerFactory.getLogger(ClaudeNoteAssistant.class);

    private final AiProperties properties;
    private final AnthropicClient client;

    @Autowired
    ClaudeNoteAssistant(AiProperties properties) {
        this(properties, null);
    }

    /** @param baseUrl another API address, for tests; null for Anthropic's */
    ClaudeNoteAssistant(AiProperties properties, @Nullable String baseUrl) {
        this.properties = properties;
        AnthropicOkHttpClient.Builder builder = AnthropicOkHttpClient.builder().apiKey(properties.resolveApiKey())
                .timeout(properties.timeout()).maxRetries(2);
        if (baseUrl != null) {
            builder.baseUrl(baseUrl);
        }
        this.client = builder.build();
    }

    @Override
    public Answer analyse(Prompt prompt) {
        StructuredMessageCreateParams<Analysis> params = MessageCreateParams.builder()
                .model(properties.model())
                .maxTokens(properties.maxTokens())
                .system(prompt.system())
                .addUserMessage(prompt.user())
                .outputConfig(StructuredOutputConfig.<Analysis>builder()
                        .effort(OutputConfig.Effort.of(properties.effort()))
                        .format(Analysis.class)
                        .build())
                .build();
        try (HttpResponseFor<Message> response = client.messages().withRawResponse().create(params.rawParams())) {
            String requestId = response.requestId().orElse(null);
            Message message = response.parse();
            long input = message.usage().inputTokens();
            long output = message.usage().outputTokens();
            StopReason stop = message.stopReason().orElse(null);
            if (StopReason.REFUSAL.equals(stop)) {
                throw new AssistantException(Outcome.REFUSED, input, output, requestId, null);
            }
            if (StopReason.MAX_TOKENS.equals(stop)) {
                throw new AssistantException(Outcome.TRUNCATED, input, output, requestId, null);
            }
            try {
                Analysis analysis = new StructuredMessage<>(Analysis.class, message).content().stream()
                        .flatMap(block -> block.text().stream()).map(StructuredTextBlock::text).findFirst()
                        .orElseThrow(() -> new AssistantException(Outcome.ERROR, input, output, requestId, null));
                return new Answer(analysis, input, output, requestId);
            } catch (AnthropicException e) {
                throw new AssistantException(Outcome.ERROR, input, output, requestId, e);
            }
        } catch (RateLimitException | InternalServerException | AnthropicIoException e) {
            throw new AssistantException(Outcome.UNAVAILABLE, 0, 0, requestIdOf(e), e);
        } catch (AnthropicServiceException e) {
            LOG.atWarn().addKeyValue("http.response.status_code", e.statusCode())
                    .addKeyValue("error.type", e.type().map(Object::toString).orElse("unknown"))
                    .log("AI call rejected by the API");
            throw new AssistantException(Outcome.ERROR, 0, 0, requestIdOf(e), e);
        } catch (AnthropicException e) {
            throw new AssistantException(Outcome.ERROR, 0, 0, null, e);
        }
    }

    private static @Nullable String requestIdOf(Exception e) {
        return e instanceof AnthropicServiceException service ? service.requestId().orElse(null) : null;
    }

    @PreDestroy
    void close() {
        client.close();
    }
}
