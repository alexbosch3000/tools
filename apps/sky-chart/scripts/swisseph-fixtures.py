# Generates the reference values of src/astro/fixtures/swisseph.json with the Swiss Ephemeris (Moshier mode).
# Offline tool, not run by CI. Python runs through uv only (docs/development/dev-environment.md):
#   uv run --no-project --with pyswisseph==2.10.3.2 python scripts/swisseph-fixtures.py > src/astro/fixtures/swisseph.json
import json, swisseph as swe
cases = [
  ("2000-01-01T12:00:00Z", 48.8566, 2.3522),
  ("1950-07-15T06:30:00Z", 40.7128, -74.0060),
  ("1905-03-21T23:10:00Z", -33.8688, 151.2093),
  ("2029-11-03T17:45:00Z", 64.1466, -21.9426),
  ("1969-07-20T20:17:00Z", 69.6492, 18.9553),
  # Midheaven below the horizon: Sun just below it, midnight sun, and the same in the south.
  ("1990-01-17T10:20:00Z", 69.6489, 18.9551),
  ("2010-06-21T23:30:00Z", 78.2232, 15.6469),
  ("1995-12-21T13:00:00Z", -77.8463, 166.6682),
]
bodies = [("sun",swe.SUN),("moon",swe.MOON),("mercury",swe.MERCURY),("venus",swe.VENUS),("mars",swe.MARS),("jupiter",swe.JUPITER),("saturn",swe.SATURN),("uranus",swe.URANUS),("neptune",swe.NEPTUNE),("pluto",swe.PLUTO),("meanNode",swe.MEAN_NODE),("trueNode",swe.TRUE_NODE),("lilith",swe.MEAN_APOG),("trueLilith",swe.OSCU_APOG)]
out=[]
for iso, lat, lon in cases:
    y,mo,d = int(iso[0:4]),int(iso[5:7]),int(iso[8:10]); h,mi = int(iso[11:13]),int(iso[14:16])
    jd = swe.julday(y,mo,d,h+mi/60)
    flags = swe.FLG_MOSEPH | swe.FLG_SPEED
    rec = {"utc":iso,"lat":lat,"lon":lon,"bodies":{}, "houses":{}}
    for name, b in bodies:
        xx,_ = swe.calc_ut(jd,b,flags)
        rec["bodies"][name] = {"lon":round(xx[0],5),"lat":round(xx[1],5),"speed":round(xx[3],5)}
    for hs in "PKORCEW":
        try:
            cusps, ascmc = swe.houses_ex(jd, lat, lon, hs.encode())
            rec["houses"][hs] = [round(c,4) for c in cusps[:12]]
        except Exception as e:
            rec["houses"][hs] = str(e)
    cusps, ascmc = swe.houses_ex(jd, lat, lon, b'O')
    rec["asc"],rec["mc"],rec["armc"] = round(ascmc[0],4),round(ascmc[1],4),round(ascmc[2],4)
    sun = swe.calc_ut(jd, swe.SUN, flags)[0]
    rec["sunAltitude"] = round(swe.azalt(jd, swe.ECL2HOR, (lon, lat, 0), 0, 0, sun[:3])[1],4)
    rec["mcAltitude"] = round(swe.azalt(jd, swe.ECL2HOR, (lon, lat, 0), 0, 0, (ascmc[1], 0, 1))[1],4)
    rec["eps"] = round(swe.calc_ut(jd, swe.ECL_NUT, swe.FLG_MOSEPH)[0][0],6)
    out.append(rec)
print(json.dumps(out, indent=1))
