// Raised when a capability of the server is missing or overloaded (no OCR engine, OCR too slow); answered with 503.
package io.github.alexbosch3000.familyhub.shared;

public class UnavailableException extends RuntimeException {

    public UnavailableException(String message) {
        super(message);
    }
}
