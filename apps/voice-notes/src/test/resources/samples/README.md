# Recording samples

Synthetic French speech generated with `espeak-ng -v fr` and encoded the way browsers record (WebM and
Ogg in Opus, MP4 in AAC): no personal data. Each `<name>.<ext>` comes with:

| File | Content |
|---|---|
| `<name>.expected.txt` | Words the transcript must contain, one per line; `# min-recall: 0.75` lowers the share that must be found; `# theme: Courses` names the theme the note must be suggested |
| `<name>.json` | Answer of the whisper.cpp server for this recording, replayed by `make ci` |

The `.json` files committed with the samples were written from the text given to `espeak-ng`, in the
shape the server answers with `response_format=json`. Run `make whisper-model whisper stt-fixtures` to
replace them with the real output of the engine, then commit the result.

Real recordings go to `private/`, which git ignores; `make test-stt` reads them too.
