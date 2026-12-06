// Recognition of recordings from their first bytes, whatever the client declares.
package io.github.alexbosch3000.voicenotes.notes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alexbosch3000.voicenotes.shared.InvalidRequestException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.junit.jupiter.api.Test;

class AudioUploadTest {

    private static byte[] bytes(String ascii, int length) {
        byte[] bytes = Arrays.copyOf(ascii.getBytes(StandardCharsets.ISO_8859_1), length);
        return bytes;
    }

    @Test
    void recognisesWhatBrowsersRecord() {
        assertThat(AudioUpload.of(new byte[] {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, 0}).contentType())
                .isEqualTo("audio/webm");
        assertThat(AudioUpload.of(bytes("OggS", 16)).contentType()).isEqualTo("audio/ogg");
        assertThat(AudioUpload.of(bytes("\0\0\0\u0018ftypM4A ", 16)).contentType()).isEqualTo("audio/mp4");
        assertThat(AudioUpload.of(bytes("RIFF\0\0\0\0WAVEfmt ", 16)).contentType()).isEqualTo("audio/wav");
    }

    @Test
    void refusesOtherContentWhateverItsName() {
        assertThatThrownBy(() -> AudioUpload.of(bytes("%PDF-1.7", 16)))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("Format audio");
        assertThatThrownBy(() -> AudioUpload.of(bytes("RIFF\0\0\0\0WEBPVP8 ", 16)))
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> AudioUpload.of(new byte[0])).isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void refusesMoreThanTenMegabytes() {
        byte[] large = bytes("OggS", AudioUpload.MAX_BYTES + 1);
        assertThatThrownBy(() -> AudioUpload.of(large)).hasMessageContaining("10 Mo");
        assertThat(AudioUpload.of(bytes("OggS", AudioUpload.MAX_BYTES)).bytes()).hasSize(AudioUpload.MAX_BYTES);
    }
}
