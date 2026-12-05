// Raised when a server capability is missing or overloaded (transcription engine down); answered with HTTP 503.
package io.github.alexbosch3000.voicenotes.shared;

public class UnavailableException extends RuntimeException {

    public UnavailableException(String message) {
        super(message);
    }
}
