"""
Seed the 47(-ish) attraction sites listed in proposal Table 2 ("List of
tourist attraction sites in east Shewa zone", Source: East Shewa Tourism
office, 2018) as draft, coordinate-less Site records.

This turns "47 sites the proposal committed to" into an actual worklist:
every row here is `status=draft`, `geom=None`, and carries the woreda/kebele
and the three distances the source table gives. Field teams (or the ingest
pipeline, or the map editor) fill in coordinates later -- the DB CHECK
constraint `site_published_requires_geom` means none of these can be
published without one.

Table 2 itself is transcribed here as clean data. The source table uses
ditto marks (", ', '') to mean "same as the cell above" for the Zone/Wereda/
Kebele columns; those have already been resolved during transcription. Two
data problems in the source table are preserved rather than silently fixed,
and are recorded in `data_issues` on the affected row:
  - Lak #23 is used twice ("Holqa Sholaa Manzee" and "Tulluu Farraa").
  - Row between #25 and #26 ("Tulluu fi holqa Erar") has no Lak number.
  - Row #44's "distance from Adama" is given as the malformed "82-".

Zone is "Sh/Bahaa" (East Shewa) for all 47 rows, so it isn't stored per-row.
Wereda short forms are mapped to `geodata.AdminBoundary` where the mapping is
unambiguous (see WEREDA_MAP); anything else keeps the original label in
`woreda_label_raw` and leaves `woreda` unset rather than guessing.
"""

from django.core.management.base import BaseCommand
from django.db import transaction

from geodata.models import AdminBoundary
from tourism.models import DataSource, Site

# Table 2 short-form wereda name -> geodata.AdminBoundary pcode.
# ATJK = Adama Tulu Jido Kombolcha; L/Cuqqaalaa = Liben Chukala;
# Mataharaa = Metehara (town); Aqaaqii = Akaki.
WEREDA_MAP = {
    "Mataharaa": "ET040799",       # Metehara town
    "Fantaallee": "ET040701",      # Fentale
    "L/Cuqqaalaa": "ET040711",     # Liben Chukala
    "Booraa": "ET040710",          # Bora (OR)
    "Gumbichuu": "ET040705",       # Gimbichu
    "Ada'aa": "ET040706",          # Ada'a
    "Lumee": "ET040704",           # Lome (OR)
    "Boosat": "ET040702",          # Boset
    "ATJK": "ET040708",            # Adama Tulu Jido Kombolcha
    "Dugdaa": "ET040707",          # Dugda
    "Aqaaqii": "ET040712",         # Akaki
}

# (lak, name_om, wereda_label, kebele, dist_addis_km, dist_adama_km, dist_wereda_km, data_issues)
TABLE2_ROWS = [
    (1, "Lojii Haroo Basaqaa", "Mataharaa", "Matahaaraa 01", 196, 96, 1, ""),
    (2, "Hara Basaqaa", "Fantaallee", "Matahaaraa 01", 196, 96, 1, ""),
    (3, "Paarkii B/Awaash", "Fantaallee", "", 230, 130, 27, ""),
    (4, "Holqa Hoomaa Waraabessaa", "Fantaallee", "", 187, 87, 13, ""),
    (5, "Loojii Beenuunaa", "Fantaallee", "", 195, 95, 5, ""),
    (6, "Tulluu Fantaallee", "Fantaallee", "Dheebitii fi Harooqarsaa", 230, 130, 30, ""),
    (7, "Tulluu Cuqqaalaa", "L/Cuqqaalaa", "", None, None, 87, ""),
    (8, "Holqa Roggee Godeettii", "L/Cuqqaalaa", "Ganada Roggee", 160, 80, 8, ""),
    (9, "Holqa Wanbar", "L/Cuqqaalaa", "Ganda Wanbar", 165, 95, 12, ""),
    (10, "Tulluu Ilmoo Cuqqaala", "L/Cuqqaalaa", "Gan Ilmoo Cuq", 180, 100, 18, ""),
    (11, "Gaara Booraa", "Booraa", "J/Booraa", 168, 68, 12.5, ""),
    (12, "Gaafarsa Kormaa", "Booraa", "M/Bari", 146, 46, 10, ""),
    (13, "Holqa Maramii Booraa", "Booraa", "J/Booraa", 165, 68, 12.5, ""),
    (14, "Hora Hulluuqa", "Booraa", "D/Lamaa", None, 77, 21, ""),
    (16, "Gaara Gaachanani", "Booraa", "J/Booraa", 160, 68.5, 12.5, ""),
    (17, "Gaara Baarrichaa", "Booraa", "B/Dhabaa", 155, 65, 9, ""),
    (18, "Loojii Mi'aa Gafarsaa", "Booraa", "M/Baii", 155, 65, 8, ""),
    (19, "Dhakaa Mormaa", "Gumbichuu", "M/Goraa", 45, 90, 8, ""),
    (20, "Holqa Girmii", "Gumbichuu", "Garmaamii", 150, 102, 12, ""),
    (21, "Holqa Xaaliyaanii", "Gumbichuu", "Girmii", 145, 90, 1, ""),
    (22, "Holqa Abbaa Taklee", "Gumbichuu", "Bu'ii", None, None, None, ""),
    (23, "Holqa Sholaa Manzee", "Gumbichuu", "Dihoom Caffee", None, None, None, "Lak #23 reused (source table lists two sites as #23)."),
    (23, "Tulluu Farraa", "Gumbichuu", "Ganda T/Farraa", 125, 140, 30, "Lak #23 reused (source table lists two sites as #23)."),
    (24, "Hara Kiilolee", "Ada'aa", "Hiddii", 62, 62, 12, ""),
    (25, "Tulluu Dukkaniitii", "Ada'aa", "", 60, 63, 15, ""),
    (None, "Tulluu fi Holqa Erar", "Ada'aa", "", 65, 68, 15, "No Lak number in the source table (falls between #25 and #26)."),
    (26, "Holqa Finca'aa Maariyaam", "Lumee", "Dhu. B", 85, 44, 24, ""),
    (27, "Hara Qooqaa", "Lumee", "Qooqaa Nagoo", 143, 43, 18, ""),
    (28, "Fincaa'aa Laga Mojoo", "Lumee", "", 70, 35, 3, ""),
    (29, "Bosona Sinqee Aayyoo", "Lumee", "Xaddee", 130, 33, 8, ""),
    (30, "Xabala Doonii", "Boosat", "", 133, 33, 8, ""),
    (31, "Bishaan Ho'aa Garrii - Billaachaa", "Boosat", "", 133, 33, 8, ""),
    (32, "Gaara Boosat", "Boosat", "Ganda Buttaa", 137, 37, 12, ""),
    (33, "Boosat Karra Torbaa", "Boosat", "Ganda Buttaa", 137, 37, 12, ""),
    (34, "Bosona Buttaa Daalacha Gadaa", "Boosat", "Ganda Buttaa", 135, 35, 10, ""),
    (35, "Bosona Hara Baatee", "Boosat", "Ganda Harabaatee", 135, 35, 10, ""),
    (36, "Min Paarkii Biyyoo Bisiqqee", "Boosat", "Ganda Biyyoo", 110, 35, 6, ""),
    (37, "Hara Dambal", "ATJK", "", 113, 1, None, ""),
    (38, "Hara Laangaanoo", "ATJK", "Habulee Baasumaa", 158, 132, 42, ""),
    (39, "Hara Abijaataa", "ATJK", "Ganda Dasta Abijaataa", 157, 138, 52, ""),
    (40, "Gaara Gadamootaa", "ATJK", "", 171, 71, 5, ""),
    (41, "Gaara Aluutoo", "ATJK", "Habulee Baasumaa", 158, 132, 42, ""),
    (42, "Adaamii Tulluu", "ATJK", "", 160, 25, 105, ""),
    (43, "Odaa Tuutaa", "Dugdaa", "Baqalee Girisaa", 186, 86, 6, ""),
    (44, "Loojii Liiban", "Dugdaa", "Baqalee Girisaa", 145, None, 5, "Distance from Adama given as malformed '82-' in the source table; left blank."),
    (45, "Riqicha Abbaa Saamuel", "Aqaaqii", "Ganda A/Samuel", 40, 60, 15, ""),
    (46, "Holqa Nadheenii", "Aqaaqii", "Ganda A/Samuel", 50, 65, 20, ""),
    (47, "Odaa Nabee", "Aqaaqii", "Ganda A/Samuel", 60, 60, 5, ""),
]


class Command(BaseCommand):
    help = "Seed draft Site records from proposal Table 2 (47 attraction sites, no coordinates yet)."

    def handle(self, *args, **options):
        source, _ = DataSource.objects.get_or_create(
            title="List of tourist attraction sites in East Shewa Zone (Table 2)",
            defaults=dict(
                organisation="East Shewa Tourism Office",
                date="2018-01-01",
                file_reference="Endris Revised final OTC project proposal.docx.md, Table 2",
                notes="Zonal worklist of attraction sites with woreda/kebele and distances, "
                "no coordinates. Source cited in the proposal as East Shewa Tourism office, 2018.",
            ),
        )

        woredas = {pcode: AdminBoundary.objects.filter(pcode=pcode).first() for pcode in set(WEREDA_MAP.values())}
        missing = [p for p, b in woredas.items() if b is None]
        if missing:
            self.stderr.write(
                self.style.WARNING(
                    f"AdminBoundary pcodes not found (run load_admin_boundaries first): {missing}"
                )
            )

        created, existing = 0, 0
        with transaction.atomic():
            for lak, name_om, wereda_label, kebele, d_addis, d_adama, d_wereda, issues in TABLE2_ROWS:
                woreda_pcode = WEREDA_MAP.get(wereda_label)
                woreda = woredas.get(woreda_pcode) if woreda_pcode else None

                obj, was_created = Site.objects.get_or_create(
                    name_om=name_om,
                    defaults=dict(
                        woreda=woreda,
                        woreda_label_raw=wereda_label,
                        kebele_ganda=kebele,
                        dist_addis_km=d_addis,
                        dist_adama_km=d_adama,
                        dist_woreda_town_km=d_wereda,
                        source=source,
                        collected_by="East Shewa Tourism Office",
                        data_issues=issues,
                        status="draft",
                    ),
                )
                if was_created:
                    created += 1
                    self.stdout.write(f"  created: #{lak} {name_om}")
                else:
                    existing += 1

        self.stdout.write(self.style.SUCCESS(f"Table 2 seed: {created} created, {existing} already existed."))
        self.stdout.write(f"Total rows in Table 2 transcription: {len(TABLE2_ROWS)}.")
