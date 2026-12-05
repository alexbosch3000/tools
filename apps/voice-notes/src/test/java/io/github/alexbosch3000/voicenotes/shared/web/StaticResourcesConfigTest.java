// The web server announces the PWA manifest with its registered media type.
package io.github.alexbosch3000.voicenotes.shared.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory;

class StaticResourcesConfigTest {

    @Test
    void theManifestIsServedAsAManifest() {
        TomcatServletWebServerFactory factory = new TomcatServletWebServerFactory();

        StaticResourcesConfig.webManifestType().customize(factory);

        assertThat(factory.getSettings().getMimeMappings().get("webmanifest")).isEqualTo("application/manifest+json");
        assertThat(factory.getSettings().getMimeMappings().get("js")).as("defaults kept").isEqualTo("text/javascript");
    }
}
