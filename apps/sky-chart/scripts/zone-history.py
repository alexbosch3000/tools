# Generates src/astro/data/zone-history.json: legal time before 1970 for the zones that browsers merge with another one.
# Offline tool, not run by CI. Needs make, awk, zic and the sources of the IANA time zone database (https://www.iana.org/time-zones):
#   uv run --no-project python scripts/zone-history.py <tz source directory> > src/astro/data/zone-history.json
"""Browsers are built from the main files of the database, which only guarantee the time since 1970: Stockholm is then a
mere link to Berlin. The file `backzone` keeps the separate history. Both versions are compiled here, and the zones
that differ are written with their offsets from 31 December 1899 to 1970."""
import calendar, json, pathlib, re, shutil, struct, subprocess, sys, tempfile

START = calendar.timegm((1899, 12, 31, 0, 0, 0))
END = 0


def compile_zones(source, target, *variables):
    """Compiles the database into `target`; returns its links, whose real target can be a link itself."""
    work = target / "src"
    shutil.copytree(source, work)
    subprocess.run(["make", "-s", "DATAFORM=main", *variables, "main.zi"], cwd=work, check=True, stdout=sys.stderr)
    subprocess.run(["zic", "-b", "fat", "-d", str(target / "zones"), "main.zi"], cwd=work, check=True)
    text = (work / "main.zi").read_text()
    return dict(re.findall(r"^Link\s+\S+\s+(\S+)\s+#=\s*(\S+)", text, re.M))


def transitions(path):
    """Offsets of a compiled zone (RFC 9636), from its 64-bit block: [(instant, seconds east of UTC)]."""
    data = path.read_bytes()
    header = lambda at: struct.unpack(">6l", data[at + 20:at + 44])
    isut, isstd, leap, times, types, chars = header(0)
    second = 44 + times * 5 + types * 6 + chars + leap * 8 + isstd + isut
    _, _, _, times, types, _ = header(second)
    at = second + 44
    instants = struct.unpack(f">{times}q", data[at:at + 8 * times])
    kinds = data[at + 8 * times:at + 9 * times]
    offsets = [struct.unpack(">l", data[at + 9 * times + 6 * i:][:4])[0] for i in range(types)]
    return [(-2**63, offsets[0])] + [(t, offsets[k]) for t, k in zip(instants, kinds)]


def history(zones, links, name):
    seen = set()
    while name in links and name not in seen:
        seen.add(name)
        name = links[name]
    steps = [[START, 0]]
    for instant, offset in transitions(zones / name):
        if instant <= START:
            steps[0][1] = offset
        elif instant < END and offset != steps[-1][1]:
            steps.append([instant, offset])
    return steps


source = pathlib.Path(sys.argv[1])
with tempfile.TemporaryDirectory() as tmp:
    full, short = pathlib.Path(tmp, "full"), pathlib.Path(tmp, "short")
    full_links = compile_zones(source, full, "PACKRATDATA=backzone", "PACKRATLIST=zone.tab")
    short_links = compile_zones(source, short)
    names = sorted(str(p.relative_to(full / "zones")) for p in (full / "zones").rglob("*") if p.is_file())
    zones, links, known = {}, {}, {}
    for name in names:
        steps = history(full / "zones", full_links, name)
        if steps == history(short / "zones", short_links, name):
            continue
        key = json.dumps(steps)
        if key in known:
            links[name] = known[key]
        else:
            known[key] = name
            zones[name] = steps

version = (source / "version").read_text().strip()
lines = [f"    {json.dumps(name)}: {json.dumps(steps, separators=(',', ':'))}" for name, steps in zones.items()]
print('{\n  "source": "IANA time zone database %s, with backzone",' % version)
print('  "zones": {\n' + ",\n".join(lines) + "\n  },")
print('  "links": ' + json.dumps(links, indent=2).replace("\n", "\n  ") + "\n}")
