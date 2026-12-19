// docker-compose.yml, .env.example and application.yml agree: every documented setting reaches the container.
package io.github.alexbosch3000.voicenotes;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/**
 * Docker Compose reads `.env` only to fill the `${...}` of docker-compose.yml: a variable the file does not name
 * never reaches the service, and setting it on the NAS silently does nothing.
 */
class DeploymentFilesTest {

    private static final Pattern ENV_LINE = Pattern.compile("^([A-Z][A-Z0-9_]*)=", Pattern.MULTILINE);
    private static final Pattern COMPOSE_REF = Pattern.compile("\\$\\{([A-Z][A-Z0-9_]*)(?::-([^}]*))?}");
    private static final Pattern SPRING_REF = Pattern.compile("\\$\\{([A-Z][A-Z0-9_]*):([^}]*)}");

    private static String read(String file) throws IOException {
        return Files.readString(Path.of(file));
    }

    private static List<String> envNames() throws IOException {
        List<String> names = new ArrayList<>();
        Matcher m = ENV_LINE.matcher(read(".env.example"));
        while (m.find()) {
            names.add(m.group(1));
        }
        return names;
    }

    /** Variable name to its default; an empty string when the reference has none. */
    private static Map<String, String> references(String file, Pattern pattern) throws IOException {
        Map<String, String> refs = new LinkedHashMap<>();
        Matcher m = pattern.matcher(read(file));
        while (m.find()) {
            refs.put(m.group(1), m.group(2) == null ? "" : m.group(2));
        }
        return refs;
    }

    @Test
    void everyVariableOfTheExampleIsUsedByCompose_once() throws IOException {
        List<String> names = envNames();

        assertThat(names).doesNotHaveDuplicates();
        assertThat(references("docker-compose.yml", COMPOSE_REF)).containsKeys(names.toArray(String[]::new));
    }

    @Test
    void composePassesEveryAiSetting_withTheServiceDefault() throws IOException {
        Map<String, String> compose = references("docker-compose.yml", COMPOSE_REF);
        Map<String, String> service = references("src/main/resources/application.yml", SPRING_REF);

        service.forEach((name, value) -> {
            if (name.startsWith("AI_")) {
                assertThat(compose).as(name).containsEntry(name, value);
            }
        });
        compose.forEach((name, value) -> {
            if (service.containsKey(name)) {
                assertThat(value).as("default of " + name).isEqualTo(service.get(name));
            }
        });
    }
}
