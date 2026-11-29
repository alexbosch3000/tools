// A file sent by the user interface as base64 in a JSON body: a photo or a PDF to read.
package io.github.alexbosch3000.familyhub.shared;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;

/**
 * The kind of file is detected from its first bytes, never from the declared name or type, which the
 * client controls.
 */
public record Upload(String fileName, byte[] bytes) {

    public static final int MAX_BYTES = 10 * 1024 * 1024;

    /** Decodes base64 content, refusing anything that is not base64 or is larger than {@code maxBytes}. */
    public static Upload fromBase64(String fileName, String base64, int maxBytes) {
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(base64.strip());
        } catch (IllegalArgumentException e) {
            throw new InvalidRequestException("Fichier illisible.");
        }
        if (bytes.length == 0) {
            throw new InvalidRequestException("Fichier illisible.");
        }
        if (bytes.length > maxBytes) {
            throw new InvalidRequestException("Fichier trop volumineux (10 Mo au plus).");
        }
        return new Upload(fileName, bytes);
    }

    public boolean isPdf() {
        return startsWith(0, "%PDF".getBytes(StandardCharsets.US_ASCII));
    }

    /** JPEG, PNG or WebP. */
    public boolean isImage() {
        return startsWith(0, new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF})
                || startsWith(0, new byte[] {(byte) 0x89, 0x50, 0x4E, 0x47})
                || startsWith(0, "RIFF".getBytes(StandardCharsets.US_ASCII))
                        && startsWith(8, "WEBP".getBytes(StandardCharsets.US_ASCII));
    }

    private boolean startsWith(int offset, byte[] signature) {
        return bytes.length >= offset + signature.length
                && Arrays.equals(bytes, offset, offset + signature.length, signature, 0, signature.length);
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof Upload upload && fileName.equals(upload.fileName)
                && Arrays.equals(bytes, upload.bytes);
    }

    @Override
    public int hashCode() {
        return 31 * fileName.hashCode() + Arrays.hashCode(bytes);
    }

    @Override
    public String toString() {
        return "Upload[" + fileName + ", " + bytes.length + " bytes]";
    }
}
