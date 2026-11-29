// Decoding of uploaded files and detection of their kind from their content.
package io.github.alexbosch3000.familyhub.shared;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Base64;
import org.junit.jupiter.api.Test;

class UploadTest {

    private static String base64(byte... bytes) {
        return Base64.getEncoder().encodeToString(bytes);
    }

    @Test
    void detectsTheKindFromTheContentNotTheName() {
        byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0};
        assertThat(Upload.fromBase64("photo.pdf", base64(jpeg), 100).isImage()).isTrue();
        assertThat(Upload.fromBase64("a.jpg", base64("%PDF-1.7".getBytes()), 100).isPdf()).isTrue();
        assertThat(Upload.fromBase64("a.webp", base64("RIFF0000WEBPVP8 ".getBytes()), 100).isImage()).isTrue();
        assertThat(Upload.fromBase64("a.png", base64("hello".getBytes()), 100).isImage()).isFalse();
    }

    @Test
    void refusesInvalidOrOversizedContent() {
        assertThatThrownBy(() -> Upload.fromBase64("a", "not base64 !", 100))
                .isInstanceOf(InvalidRequestException.class).hasMessage("Fichier illisible.");
        assertThatThrownBy(() -> Upload.fromBase64("a", base64(new byte[101]), 100))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("trop volumineux");
    }
}
