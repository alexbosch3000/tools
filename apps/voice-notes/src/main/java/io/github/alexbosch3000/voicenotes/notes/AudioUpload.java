// A recording sent by the capture screen, its format recognised from its first bytes.
package io.github.alexbosch3000.voicenotes.notes;

import io.github.alexbosch3000.voicenotes.shared.InvalidRequestException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * The format is detected from the content, never from the declared name or type, which the client
 * controls: WebM (Chrome, Firefox), Ogg, MP4 (Safari) and WAV are what browsers record or what
 * ffmpeg in the transcription engine converts.
 */
public record AudioUpload(String contentType, byte[] bytes) {

    public static final int MAX_BYTES = 10 * 1024 * 1024;

    private static final byte[] EBML = {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3};

    /** Recognises the format, refusing empty, oversized or unknown content. */
    public static AudioUpload of(byte[] bytes) {
        if (bytes.length == 0) {
            throw new InvalidRequestException("Enregistrement vide.");
        }
        if (bytes.length > MAX_BYTES) {
            throw new InvalidRequestException("Enregistrement trop volumineux (10 Mo au plus).");
        }
        return new AudioUpload(detect(bytes), bytes);
    }

    private static String detect(byte[] bytes) {
        if (startsWith(bytes, 0, EBML)) {
            return "audio/webm";
        }
        if (startsWith(bytes, 0, ascii("OggS"))) {
            return "audio/ogg";
        }
        if (startsWith(bytes, 4, ascii("ftyp"))) {
            return "audio/mp4";
        }
        if (startsWith(bytes, 0, ascii("RIFF")) && startsWith(bytes, 8, ascii("WAVE"))) {
            return "audio/wav";
        }
        throw new InvalidRequestException("Format audio non reconnu (WebM, Ogg, MP4 ou WAV attendu).");
    }

    private static byte[] ascii(String text) {
        return text.getBytes(StandardCharsets.US_ASCII);
    }

    private static boolean startsWith(byte[] bytes, int offset, byte[] signature) {
        return bytes.length >= offset + signature.length
                && Arrays.equals(bytes, offset, offset + signature.length, signature, 0, signature.length);
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof AudioUpload upload && contentType.equals(upload.contentType)
                && Arrays.equals(bytes, upload.bytes);
    }

    @Override
    public int hashCode() {
        return 31 * contentType.hashCode() + Arrays.hashCode(bytes);
    }

    @Override
    public String toString() {
        return "AudioUpload[" + contentType + ", " + bytes.length + " bytes]";
    }
}
