"""Fetch every known planet-hosting star from the NASA Exoplanet Archive and write a compact JSON for the star chart.

Run:  python tools/build_data.py
Output: data/hosts.json  ->  { "src": ..., "hosts": [[name, ra_deg, dec_deg, dist_pc, teff_k, n_planets], ...] }
"""
import csv, io, json, os, urllib.request, urllib.parse

QUERY = "select hostname,ra,dec,sy_dist,st_teff,sy_pnum from pscomppars"
URL = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?" + urllib.parse.urlencode({"query": QUERY, "format": "csv"})

with urllib.request.urlopen(URL, timeout=120) as r:
    text = r.read().decode("utf-8")

seen = {}
for row in csv.DictReader(io.StringIO(text)):
    if not row["ra"] or not row["dec"] or not row["sy_dist"]:
        continue
    name = row["hostname"]
    if name in seen:
        continue
    teff = int(float(row["st_teff"])) if row["st_teff"] else 0
    seen[name] = [name, round(float(row["ra"]), 4), round(float(row["dec"]), 4),
                  round(float(row["sy_dist"]), 3), teff, int(float(row["sy_pnum"] or 1))]

out = os.path.join(os.path.dirname(__file__), "..", "data", "hosts.json")
with open(out, "w", encoding="utf-8") as f:
    json.dump({"src": "NASA Exoplanet Archive (pscomppars)", "hosts": list(seen.values())}, f, separators=(",", ":"))
print(len(seen), "host stars written to", os.path.abspath(out))
