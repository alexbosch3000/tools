// Access to the recording samples under src/test/resources/samples and to their expected results.
package io.github.alexbosch3000.voicenotes;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Each recording {@code <name>.<ext>} comes with {@code <name>.expected.txt}: words its transcript must
 * contain, one per line. Lines starting with # are comments, except {@code # min-recall: 0.75}, the
 * share of the words that must be found (1.0 by default), and {@code # theme: Courses}, the theme the
 * note belongs to.
 */
public final class Samples {

    public static final Path ROOT = Path.of("src/test/resources/samples");
    private static final String MIN_RECALL = "# min-recall:";
    private static final String THEME = "# theme:";

    private Samples() {
    }

    /** What a recording must give. */
    public record Expected(List<String> words, double minRecall, Optional<String> theme) {

        /** Share of the expected words found in the transcript, ignoring case and accents. */
        public double recall(String transcript) {
            String text = fold(transcript);
            return words.isEmpty() ? 1
                    : (double) words.stream().filter(w -> text.contains(fold(w))).count() / words.size();
        }
    }

    /** Recordings of a folder, by name; empty when the folder does not exist. */
    public static List<Path> recordings(Path folder) {
        if (!Files.isDirectory(folder)) {
            return List.of();
        }
        try (Stream<Path> files = Files.list(folder)) {
            return files.filter(f -> f.getFileName().toString().toLowerCase(Locale.ROOT)
                    .matches(".+\\.(webm|ogg|m4a|mp4|wav)")).sorted().toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** The file next to a sample with another suffix, e.g. sibling(recording, ".json"). */
    public static Path sibling(Path sample, String suffix) {
        String name = sample.getFileName().toString();
        return sample.resolveSibling(name.substring(0, name.lastIndexOf('.')) + suffix);
    }

    public static Expected expected(Path sample) {
        List<String> lines = read(sibling(sample, ".expected.txt")).lines().map(String::strip).toList();
        double minRecall = lines.stream().filter(l -> l.startsWith(MIN_RECALL)).findFirst()
                .map(l -> Double.parseDouble(l.substring(MIN_RECALL.length()).strip())).orElse(1.0);
        Optional<String> theme = lines.stream().filter(l -> l.startsWith(THEME)).findFirst()
                .map(l -> l.substring(THEME.length()).strip());
        List<String> words = lines.stream().filter(l -> !l.isEmpty() && !l.startsWith("#")).toList();
        return new Expected(words, minRecall, theme);
    }

    public static String read(Path file) {
        try {
            return Files.readString(file, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public static byte[] bytes(Path file) {
        try {
            return Files.readAllBytes(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String fold(String text) {
        return Normalizer.normalize(text.toLowerCase(Locale.FRENCH), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
    }
}
