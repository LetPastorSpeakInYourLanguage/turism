"""
Regenerate data/reference/boundaries/*.geojson from HDX COD-AB.

The full Ethiopia admin0-3 GeoJSON export is ~55MB zipped / ~55MB of raw
GeoJSON for admin3 alone (1148 features nationwide) -- too big and too
country-wide to commit. This script downloads it fresh and writes out just
the four small extracts `load_admin_boundaries` actually needs: Ethiopia,
Oromia, East Shewa Zone, and East Shewa's woredas/towns.

Only needs to be re-run if HDX publishes an updated COD-AB release, or if
another zone/region needs to be added later.

Usage:
    python scripts/fetch_admin_boundaries.py
"""

import io
import json
import zipfile
from pathlib import Path
from urllib.request import Request, urlopen

HDX_PACKAGE_API = "https://data.humdata.org/api/3/action/package_show?id=cod-ab-eth"
OUT_DIR = Path(__file__).resolve().parent.parent / "data" / "reference" / "boundaries"

ZONE_NAME = "East Shewa"
ZONE_PCODE_HINT = "shewa"  # case-insensitive substring match fallback


def _get(url: str) -> bytes:
    req = Request(url, headers={"User-Agent": "Mozilla/5.0 (OTC-Geoportal seed script)"})
    with urlopen(req, timeout=60) as resp:
        return resp.read()


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    package = json.loads(_get(HDX_PACKAGE_API))
    resources = package["result"]["resources"]
    geojson_zip_url = next(r["url"] for r in resources if r["format"] == "GeoJSON")
    print(f"Downloading {geojson_zip_url} ...")
    zip_bytes = _get(geojson_zip_url)
    zf = zipfile.ZipFile(io.BytesIO(zip_bytes))

    def load(name):
        with zf.open(name) as f:
            return json.load(f)

    def save(obj, name):
        out = OUT_DIR / name
        with open(out, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        print(f"wrote {out} ({out.stat().st_size:,} bytes)")

    adm0 = load("eth_admin0.geojson")
    save(adm0, "admin0_ethiopia.geojson")

    adm1 = load("eth_admin1.geojson")
    adm1["features"] = [f for f in adm1["features"] if f["properties"].get("adm1_name") == "Oromia"]
    save(adm1, "admin1_oromia.geojson")

    adm2 = load("eth_admin2.geojson")
    zone_feats = [f for f in adm2["features"] if f["properties"].get("adm2_name") == ZONE_NAME]
    if not zone_feats:
        zone_feats = [
            f for f in adm2["features"] if ZONE_PCODE_HINT in (f["properties"].get("adm2_name") or "").lower()
        ]
    if not zone_feats:
        raise SystemExit(f"Could not find zone '{ZONE_NAME}' in admin2 data.")
    zone_pcode = zone_feats[0]["properties"]["adm2_pcode"]
    adm2["features"] = zone_feats
    save(adm2, "admin2_east_shewa.geojson")

    adm3 = load("eth_admin3.geojson")
    adm3["features"] = [f for f in adm3["features"] if f["properties"].get("adm2_pcode") == zone_pcode]
    save(adm3, "admin3_east_shewa_woredas.geojson")

    print(f"Done. {len(adm3['features'])} admin3 units under {ZONE_NAME} ({zone_pcode}).")


if __name__ == "__main__":
    main()
