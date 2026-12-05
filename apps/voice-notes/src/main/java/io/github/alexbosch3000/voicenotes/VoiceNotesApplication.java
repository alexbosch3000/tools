// Entry point of the voice notes service: one process serving the API and the user interface.
package io.github.alexbosch3000.voicenotes;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Each direct sub-package is one area of the service (see docs/architecture.md). */
@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
public class VoiceNotesApplication {

    protected VoiceNotesApplication() {
        // Spring instantiates the configuration class; nothing else should.
    }

    public static void main(String[] args) throws IOException {
        // SQLite creates the database file but not its directory.
        Files.createDirectories(Path.of(System.getenv().getOrDefault("APP_DATA_DIR", "./data")));
        SpringApplication.run(VoiceNotesApplication.class, args);
    }
}
