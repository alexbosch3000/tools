// Access to the real-world samples under src/test/resources/samples and to their expected results.
package io.github.alexbosch3000.familyhub;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.function.Predicate;
import java.util.stream.Stream;

/**
 * Each sample {@code <name>.<ext>} comes with {@code <name>.expected.txt} (or {@code .csv}), one expected
 * entry per line. Lines starting with # are comments; a first comment {@code # min-recall: 0.6} sets the
 * share of expected entries that must be found, 1.0 by default.
 */
public final class Samples {

    public static final Path ROOT = Path.of("src/test/resources/samples");
    private static final String MIN_RECALL = "# min-recall:";

    private Samples() {
    }

    /** What a sample must give: entries and the share of them that must be found. */
    public record Expected(List<String> entries, double minRecall) {

        /** Share of the entries for which {@code found} is true. */
        public double recall(Predicate<String> found) {
            return entries.isEmpty() ? 1 : (double) entries.stream().filter(found).count() / entries.size();
        }
    }

    /** Photos and PDFs of a folder, by name; empty when the folder does not exist. */
    public static List<Path> documents(Path folder) {
        if (!Files.isDirectory(folder)) {
            return List.of();
        }
        try (Stream<Path> files = Files.list(folder)) {
            return files.filter(f -> f.getFileName().toString().toLowerCase(Locale.ROOT)
                    .matches(".+\\.(jpe?g|png|webp|pdf)")).sorted().toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** The file next to a sample with another suffix, e.g. sibling(photo, ".tsv"). */
    public static Path sibling(Path sample, String suffix) {
        String name = sample.getFileName().toString();
        return sample.resolveSibling(name.substring(0, name.lastIndexOf('.')) + suffix);
    }

    public static Expected expected(Path sample) {
        Path file = Files.exists(sibling(sample, ".expected.txt")) ? sibling(sample, ".expected.txt")
                : sibling(sample, ".expected.csv");
        try {
            List<String> lines = Files.readAllLines(file, StandardCharsets.UTF_8);
            double minRecall = lines.stream().filter(l -> l.startsWith(MIN_RECALL)).findFirst()
                    .map(l -> Double.parseDouble(l.substring(MIN_RECALL.length()).strip())).orElse(1.0);
            List<String> entries = lines.stream().map(String::strip)
                    .filter(l -> !l.isEmpty() && !l.startsWith("#")).toList();
            return new Expected(entries, minRecall);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public static String read(Path file) {
        try {
            return Files.readString(file, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
