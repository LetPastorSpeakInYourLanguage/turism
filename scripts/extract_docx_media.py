"""
Pull the images embedded in the two field-survey DOCX reports out into plain
files, so they can be attached to sites through the map editor's photo
uploader (Phase 3) instead of staying locked inside Word documents.

A .docx is just a zip file; embedded images live under word/media/. This
doesn't try to guess which image belongs to which site -- the two reports
interleave photos with narrative text in an order that's only reliable by
opening the source document, so matching them up is a one-time manual
review task for whoever collected the data, not something to guess at here.

Usage:
    python scripts/extract_docx_media.py
"""

import zipfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SOURCE_DIR = BASE_DIR / "data" / "reference" / "2026_OTC_Proposal_and_sample_Data"
OUT_DIR = BASE_DIR / "data" / "reference" / "extracted_photos"

DOCX_FILES = [
    ("East Shoa Zone Bishoftu Team 1st Trip Round Report( Tourisim Data) docx.docx", "round1_bishoftu"),
    ("Round Two data collected for East shewa tou.docx", "round2_batu_ziway"),
]


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    total = 0
    for filename, subdir in DOCX_FILES:
        src = SOURCE_DIR / filename
        if not src.exists():
            print(f"SKIP (not found): {src}")
            continue
        dest_dir = OUT_DIR / subdir
        dest_dir.mkdir(parents=True, exist_ok=True)

        with zipfile.ZipFile(src) as z:
            media = sorted(n for n in z.namelist() if n.startswith("word/media/"))
            for name in media:
                ext = name.rsplit(".", 1)[-1]
                out_name = Path(name).stem + "." + ext
                out_path = dest_dir / out_name
                out_path.write_bytes(z.read(name))
                total += 1
            print(f"{filename}: extracted {len(media)} images -> {dest_dir}")

    print(f"Done. {total} images extracted to {OUT_DIR}")
    print("These are NOT auto-attached to any site -- review each report's photos "
          "and upload them to the matching site via /manage/sites/<id>/edit/.")


if __name__ == "__main__":
    main()
