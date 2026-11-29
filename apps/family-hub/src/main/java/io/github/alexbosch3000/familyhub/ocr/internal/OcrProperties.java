// Settings of the text recognition, bound from the app.ocr.* properties (APP_OCR_* environment variables).
package io.github.alexbosch3000.familyhub.ocr.internal;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param command  Tesseract executable, looked up in the PATH when not absolute
 * @param language Tesseract language data, e.g. fra
 * @param timeout  longest time one page may take before it is abandoned
 */
@ConfigurationProperties("app.ocr")
public record OcrProperties(String command, String language, Duration timeout) {
}
