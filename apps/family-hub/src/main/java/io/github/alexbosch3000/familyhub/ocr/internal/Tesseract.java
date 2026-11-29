// Runs the Tesseract command on one image at a time and returns the lines it read.
package io.github.alexbosch3000.familyhub.ocr.internal;

import io.github.alexbosch3000.familyhub.ocr.Layout;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.shared.UnavailableException;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The command is started with an argument list, never through a shell, so a file name cannot inject
 * anything. One recognition runs at a time with a single thread: on a NAS, Tesseract next to the JVM
 * would otherwise compete for the few cores and the memory.
 */
@Component
public class Tesseract {

    private static final Logger LOG = LoggerFactory.getLogger(Tesseract.class);
    private static final String MISSING =
            "La lecture de photos n'est pas disponible sur ce serveur (Tesseract absent).";

    private final OcrProperties properties;
    private final Semaphore oneAtATime = new Semaphore(1);
    private volatile @Nullable Boolean available;

    Tesseract(OcrProperties properties) {
        this.properties = properties;
    }

    /** Whether the command runs and knows the configured language; checked once. */
    public boolean available() {
        Boolean known = available;
        if (known == null) {
            known = probe();
            available = known;
        }
        return known;
    }

    private boolean probe() {
        try {
            Process process = new ProcessBuilder(properties.command(), "--list-langs").redirectErrorStream(true)
                    .start();
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            if (!process.waitFor(10, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                return false;
            }
            boolean known = output.lines().map(String::strip).anyMatch(properties.language()::equals);
            if (!known) {
                LOG.atWarn().addKeyValue("ocr.language", properties.language())
                        .log("Tesseract does not know the configured language");
            }
            return known;
        } catch (IOException e) {
            LOG.atWarn().log("Tesseract is not installed: photos cannot be read");
            return false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    /** Lines of the image, all on page 1. */
    public List<TextLine> recognize(byte[] image, Layout layout) {
        if (!available()) {
            throw new UnavailableException(MISSING);
        }
        try {
            oneAtATime.acquire();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new UnavailableException("Lecture interrompue.");
        }
        Path dir = null;
        try {
            dir = Files.createTempDirectory("family-hub-ocr");
            Path input = dir.resolve("page");
            Path output = dir.resolve("result");
            Files.write(input, image);
            ProcessBuilder builder = new ProcessBuilder(properties.command(), input.toString(), output.toString(),
                    "-l", properties.language(), "--psm", Integer.toString(layout.pageSegmentation()), "tsv")
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD);
            builder.environment().put("OMP_THREAD_LIMIT", "1");
            Process process = builder.start();
            if (!process.waitFor(properties.timeout().toMillis(), TimeUnit.MILLISECONDS)) {
                process.destroyForcibly();
                throw new UnavailableException("Lecture trop longue : essayez une photo plus nette ou plus petite.");
            }
            Path tsv = dir.resolve("result.tsv");
            if (process.exitValue() != 0 || !Files.exists(tsv)) {
                throw new UnavailableException("La photo n'a pas pu être lue.");
            }
            return TsvParser.parse(Files.readString(tsv, StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new UnavailableException("Lecture interrompue.");
        } finally {
            oneAtATime.release();
            delete(dir);
        }
    }

    private static void delete(@Nullable Path dir) {
        if (dir == null) {
            return;
        }
        try (Stream<Path> files = Files.walk(dir)) {
            files.sorted(Comparator.reverseOrder()).forEach(path -> path.toFile().delete());
        } catch (IOException e) {
            LOG.atWarn().log("Temporary OCR files could not be deleted");
        }
    }
}
