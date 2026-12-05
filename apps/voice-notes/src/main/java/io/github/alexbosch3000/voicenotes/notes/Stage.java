// Processing stage of a note: waiting for its transcript, transcribed, or given up after repeated failures.
package io.github.alexbosch3000.voicenotes.notes;

public enum Stage { RECEIVED, TRANSCRIBED, FAILED }
