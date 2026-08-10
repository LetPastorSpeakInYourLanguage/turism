"""
Load the real, GPS-surveyed field data (round 1 Bishoftu + round 2 Batu/
Ziway) into the live database, reconciling with the Table 2 draft worklist
seeded by `seed_table2_sites` where they're the same place.

This is what turns the app from "48 nameless drafts" into something with
actual content to present: ~18 attraction sites with real coordinates and
Afaan Oromo descriptions (transcribed from the two field-survey DOCX
reports, matched to their coordinates rather than by fragile text-position
parsing), and ~29 supporting facilities (police, health, fuel, bank, hotel,
transport, retail) from the two service-type CSVs.

Reconciliation: several of these sites are clearly the same place already
sitting in Table 2 under an Afaan Oromo transliteration (e.g. "Mount
Chukala" from the round-1 CSV is "Tulluu Cuqqaalaa" in Table 2, confirmed by
identical coordinates to 8 decimal places). Where a Table 2 draft name
matches, this command updates that record in place (geom + description +
category + verification) rather than creating a duplicate. Where there's no
match, it creates a new Site. A handful of narrative-only mentions in the
round-2 report (Gaara Allaattii, Bishaan Burqaa Gargadii) have no surveyed
coordinates and no clear Table 2 match -- they're intentionally left out
rather than guessed at; see the command's docstring in the repo history if
that content is wanted later.

Known data-quality note carried into the DB rather than silently fixed:
"Haroo koka" is recorded at 8.845292N, but the Koka facility cluster (CBE
Koka Branch, Koka Police/Health) sits at ~8.44N -- roughly 45km apart. This
looks like a transcription error in the original survey, not a code bug;
imported as surveyed with a data_issues flag rather than "corrected".
"""

from django.core.management.base import BaseCommand
from django.contrib.gis.geos import Point
from django.db import transaction

from tourism.models import Category, DataSource, Facility, FacilityType, Site

# ---------------------------------------------------------------------------
# Attraction sites: (name_om, lon, lat, category_name, description_om,
#                     table2_name_om_to_update_or_None, data_issues)
# Coordinates and descriptions transcribed from the round-1/round-2 DOCX
# reports and cross-matched against the CSV coordinate exports.
# ---------------------------------------------------------------------------
SITES = [
    (
        "Lake Kilole", 39.08164068, 8.79803078, "Lake",
        "Haroowwan gurguddoo magaala Bishoftuu fi nannawa ishee uumamni badhaase keessaa haroon "
        "Kiilolee ishee tokkodha. Haroon kun Magaalaa Bishooftuu irraa Kallatttii kaaba bahaatti km 14 "
        "fagaatee kan argamu yoo ta'u bal'ina heektara 50-60 uwwisee argama. Bu'uuraaleen misoomaa "
        "kannen akka bilbilaa, daandii, Ibsaa fi kkf dhiyeenyatti waan argamuuf carraa misoomaa bal'aa "
        "qabdi. Haroon Kiloolee iddoo sirni irrreechaa Oromoota naannawa sanna itti gaggeeffamu fi "
        "hawwatummaa olaanaa waan qabuuf osoo misoomee bakka gahuumsaa turiizimii guddaa tahuu dandaha.",
        None, "",
    ),
    (
        "Holqa Girmii", 39.17002915, 8.93441232, "Cave",
        "Holqaawwan kun Magaalaa aanaa Guddittii Caffee Donsaa irraa tilmaaman km 10 fagaatee Kibba "
        "bahaa irratti argama. Dheerinni isaanii lafaa ol tilmaaman meetira 3 kan ta'anii dha. "
        "Holqaawwan kun yeroo durii iddoo jireenyaa namoonni durii akka mana jireenyatti kan itti "
        "fayadaman idoo ciisichaa (Hirribaa), midhaan itti kaayatanii fi kan itti nyaata bilcheefatan "
        "kan kana fakkatan of kesssatti qabuudha.",
        "Holqa Girmii", "",
    ),
    (
        "Holqa Xaaliyaanii", 39.06932835, 9.00010916, "Cave",
        "",
        "Holqa Xaaliyaanii", "No description recorded in the source survey (Italy Cave).",
    ),
    (
        "Dhakaa Mormaa", 39.06932835, 9.00010916, "Cultural / heritage site",
        "Hambaan Dhakaan Mormaa kan itti argamu godina Sh/Bahaa Aanaa gumbichuu ganda manjikso Xaddee "
        "kkeesati yoo tahu, Fageenya magaalaa Aanaa irra qabu tilmaaman 8 km fagaate argama. Hambicha "
        "wanta isa dinqisifachiisu kan jiran keessa ol fageenyi isaa dherina tilmaaman metira 5 kan "
        "olfagaatu dha.",
        "Dhakaa Mormaa", "Shares identical coordinates with Holqa Xaaliyaanii in the source survey.",
    ),
    (
        "Tulluu Cuqqaalaa", 38.89307915, 8.54029864, "Mountain",
        "Tullun Cuqqaalaa Magaalaa gudditti aanichaa irraa gara lixaatti km 3 fagaatee argama. "
        "Olka'iinsi Tulluu kanaas meetira 2998m dha. Halli qilensa isa gosa sadeenuu kan qabu dha. "
        "Bal'inni tulluu kanaas hektaara 42,580 akka tahe ragaan ni mirkaneessa. Tuullu kana wantoota "
        "adda isa taasisan keessa inni tokko fiixee isaa gubbaatti haroon (xaballi) tilmaaman meetira "
        "600-1000 gahu (creater lake) argamuu isaati.",
        "Tulluu Cuqqaalaa", "",
    ),
    (
        "Holqa Roggee Godeettii", 38.92029692, 8.61330826, "Cave",
        "Holqa Roggee Godeetti jedhamee beekamu kun magaalaa guditti Aanichaa irraa gara kaabaatti "
        "tilmaaman hanga 17km fagate ganda Qotee bulaa Daloollo Jilaa manadara Roggee jedhamuti argama. "
        "Bara xaaliyaani keesa namooni diina jalaa baqatanii akka iddoo dhokannatti itti fayadamu.",
        "Holqa Roggee Godeettii", "",
    ),
    (
        "Tulluu Erar", 38.96230461, 8.86399052, "Mountain",
        "Tulllun erar magaala Bishooftuu irra km 25 fagaate argama, Dheerini tulluu kana tilmaaman km "
        "10 ni taha. Tullun Erar kan moggafame maqaa Gondichaatin yoo ta'u bara durii namni maqaan isaa "
        "Erar jedhamu akka keessa jiraacha ture fi maqaan ganda kanas kanumarraa akka moggaasa argate "
        "dubbatama. Tulluwwan hedduu lakkofsan sagal (9) tahan walqabatani midhagina nama hawwatu dha.",
        "Tulluu fi Holqa Erar", "",
    ),
    (
        "Hara Laangaanoo (Lake Langano)", 38.70761, 7.658156, "Lake",
        "Haroon Laangaanoo haroowwan gurguddoo akkaa biyyattitti beekamanii keessaa tokko yoo ta'u, "
        "Godina Arsi Lixaa fi Godina Sh/Bahaa daangeessuudhaan kan argamuu dha. Haroo Langannoo "
        "irratti Rizoortiiwwan sadarkaa isaanii eggatanii gahumaa tuuristootaa ta'un tajaajilaa "
        "kennaanis ni jira.",
        "Hara Laangaanoo", "",
    ),
    (
        "Hara Abijaataa (Lake Abijatta)", 38.63071, 7.659573, "Lake",
        "Haroon Abijaataa kunis Aanaa Adaamii Tulluu Jiddoo Kombolchaa Ganda Dastaa Abijaataa keessatti "
        "gara kallattii kibbaatiin km 34 irratti argama. Haroo kana keessatti Qurxummiiwwan gosa gara "
        "garaa kanneen akka Ambaazzaa, Korosoo fi Allaattiwwan gosa gara garaa kanneen akka Filaamiingoo "
        "ija turiistootaa gammachiisan hedduminaan ni argamu.",
        "Hara Abijaataa", "",
    ),
    (
        "Odola Debresina", 38.77295, 7.905718, "Island",
        "Odola Xaddachaa, Odola Tulluu guddoo, Odola Funduroo, Odola Dabra sinaa fi Odola Galiilaa "
        "jedhamuun kan beekkamanii dha (Haroo Danbal keessatti argaman odoloota shanan keessaa isa "
        "tokko).",
        None, "",
    ),
    (
        "Odola Galilaa", 38.75522, 7.923593, "Island",
        "Odoloota Haroo Danbal keessaa Odola Galiilaa irratti Manni amantaa Ortodoksii Takla Mariyaam "
        "argama.",
        None, "",
    ),
    (
        "Odolaa Simbirootaa", 38.75112, 7.931578, "Island",
        "Odoloota Haroo Danbal keessaa isa tokko.",
        None, "",
    ),
    (
        "Hara Dambal (Lake Dambal)", 38.72972, 7.924623, "Lake",
        "Haroowwan sulula qiinxama guddicha Afrikaa bahaa keessatti argaman keessaa isa tokko kan ta'e, "
        "Haroon Dambal Godina Sh/Bahaa qarqara Magaalaa Baatuu irraatti kallatti bahaatiin danbali'ee "
        "argama. Bal'ina km isk 434 kan qabu yoo ta'u, gadi fageenyi isaa avarejjidhaan meetira 5-7 kan "
        "qabu. Wantoota adda taasisu keessaa inni tokko Odoloota gara garaa 5 ofi keessaa qabaachuu isaati.",
        "Hara Dambal", "",
    ),
    (
        "Gaara Gadamootaa", 38.65136, 7.947374, "Mountain",
        "Gaarri gadaamotaa Godina Shawaa Bahaa Aanaa Adaamii T/J/Kombolchaa gandaa qamoo garbii "
        "keessatti kallatti lixaatiin magaalaa Baatuu irraa km 12 fagatee ni argama. Bal'innii isaa "
        "tilmaaman heektaara 20 ni ta'a. Olka'insii isaa ammo galaana irraa m 904 ni ta'a.",
        "Gaara Gadamootaa", "",
    ),
    (
        "Liben Lodge", 38.79637, 8.107074, "Lodge / Resort",
        "",
        None, "",
    ),
    (
        "Haroo Koka (Lake Koka)", 39.07281, 8.845292, "Lake",
        "",
        None,
        "Coordinate looks suspect: recorded ~45km north of the Koka town facility cluster "
        "(CBE Koka Branch / Koka Police / Koka Health Center all sit at ~8.44N). Imported as "
        "surveyed rather than silently corrected -- needs field re-verification.",
    ),
    (
        "Bosona Sinqee Aayyoo", 39.18095, 8.55482, "Forest",
        "Bosonni kun magaalaa Adaamaa irraa gara Lixa biiftuutti fageenya km 15 hin caalle irratti "
        "Aanaa Lumee Ganda Xaddee jedhamu keessatti argama. Iddoon kun iddoo hawwata turiizimii "
        "waldaadhaan kunuunfamaa jiru yoo ta'uu bineensonni adda addaa gara bosona kanaatti galuudhaan "
        "gara minii paarkiitti jijjiiramee daawwatamaa kan jiruu dha.",
        "Bosona Sinqee Aayyoo", "",
    ),
    (
        "Resoortii Sodaree (Sodere Resort)", 39.3907788, 8.4043705, "Lodge / Resort",
        "Soodareen giddu gala baahannanaa sadarkaa biyyaatti beekaman keesaan isa tokko yoo ta'u, "
        "ho'ituu (Hot spring) fi teesa'uma lafa miidhagina qabu bu'uura godhachuun kan hundaa'e dha. "
        "Hooteelli Riizoortii baahannaan Soodaree Finfinnee irraa gara Bahaatti fageenya km 127 fi "
        "Adaamaa irra km 27 fagaachuun Godina Shawaa Bahaa Aanaa Adaamaa keessatti argamti.",
        None, "",
    ),
]

# Table 2 draft rows updated by name above still lack a description if the
# narrative-only mention had no coordinates -- handled separately here.
DESCRIPTION_ONLY_UPDATES = [
    (
        "Hara Qooqaa",
        "Haroon Qooqaa Godina Sh/Bahaa Aanaa Lumee ganda Qooqaa Nagawoo jedhamu keeessatti magaalaa "
        "Mojoo irraa gara kibbaatti K.M 24 fagaatee argama. Haalli uumama haroo kanaa namtolchee yoo "
        "ta'u, bara 1938 A.L.I tti kan hundaa'eedha. Tajaajilli haroo kaanaas inni guddaa fi ijoon "
        "Humna ibsaa Haydiroo Elektirik Paaworii maddisiisuu dha.",
    ),
]

# ---------------------------------------------------------------------------
# Facilities: (source_csv, target_field_map). Committed via keyword-based
# FacilityType inference since these CSVs encode type inside the name text
# rather than in a separate column.
# ---------------------------------------------------------------------------
FACILITY_TYPE_KEYWORDS = [
    (("police",), "security"),
    (("health", "hospital", "clinic"), "health"),
    (("fuel",), "fuel"),
    (("cbe", "bank", "commercial bank"), "finance"),
    (("hotel", "lodge", "resort", "guest house"), "accommodation"),
    (("bus station",), "transport"),
    (("railway",), "transport"),
    (("grocery",), "retail"),
]

BATU_FACILITIES = [
    (38.65173, 7.716825, "Bulbula JR Fuel station"),
    (38.65099, 7.717687, "Bulbula Police Station"),
    (38.64214, 7.724323, "Bulbula Health Center"),
    (38.61551, 7.717419, "CBE Bulbula branch"),
    (38.71613, 7.937222, "Batu Fuel station"),
    (38.71613, 7.937222, "Batu Police station"),
    (38.71946, 7.938253, "Batu Health Center"),
    (38.71531, 7.929487, "CBE Batu branch"),
    (38.70475, 7.927995, "Batu Hospital"),
    (38.80662, 8.133574, "African Oil Ethiopia (Koka)"),
    (38.81523, 8.14407, "CBE Meki branch"),
    (38.81937, 8.146709, "Meki Police station"),
    (38.8063, 8.145587, "Meki Health center"),
    (39.03181, 8.440607, "CBE koka Branch"),
    (39.03224, 8.440897, "Koka Police Station"),
    (39.06202, 8.463549, "Koka Health Center"),
]

BISHOFTU_FACILITIES = [
    (39.08417654, 8.79076812, "Hidi Police station", "Ada'a", "Hidi"),
    (39.08228781, 8.79071192, "Hidi Health center", "Ada'a", "Hidi"),
    (39.01872884, 8.76431542, "Bishoftu Railway station", "Ada'a", "Bishoftu"),
    (39.12302712, 8.97050345, "Commercial Bank of Ethiopia", "Gumbichu", "Chafe Donsa"),
    (39.12770362, 8.97048051, "Chafe Donsa Police station", "Gumbichu", "Chafe Donsa"),
    (39.12513514, 8.97063827, "Chafe Donsa Bus station", "Gumbichu", "Chafe Donsa"),
    (39.12337498, 8.96939432, "Tokuma Hotel", "Gumbichu", "Chafe Donsa"),
    (39.12331993, 8.96941886, "Geberewoch Grocery", "Gumbichu", "Chafe Donsa"),
    (39.11529019, 8.96761158, "Chafe donsa health center", "Gumbichu", "Chafe Donsa"),
    (38.89995633, 8.53986746, "Adulala Health center", "Liban Chukala", "Adulala"),
    (38.89913889, 8.53985983, "Adulala Police station", "Liban Chukala", "Adulala"),
    (38.90206535, 8.53893292, "Kena Grocery", "Liban Chukala", "Adulala"),
]


def infer_facility_type(name: str) -> FacilityType:
    lname = name.lower()
    for keywords, group in FACILITY_TYPE_KEYWORDS:
        if any(k in lname for k in keywords):
            ft = FacilityType.objects.filter(group=group).first()
            if ft:
                return ft
    return FacilityType.objects.get_or_create(
        name_en="Uncategorised", defaults=dict(name_om="Uncategorised", group="other")
    )[0]


class Command(BaseCommand):
    help = "Load the real GPS-surveyed sites and facilities, reconciling with the Table 2 worklist."

    def handle(self, *args, **options):
        source1, _ = DataSource.objects.get_or_create(
            title="East Shoa Zone Bishoftu Team 1st Trip Round Report (Tourism Data)",
            defaults=dict(organisation="ASTU", survey_round="Round 1 - Bishoftu", date="2023-04-01"),
        )
        source2, _ = DataSource.objects.get_or_create(
            title="Round Two data collected for East Shewa tourism (Batu/Ziway)",
            defaults=dict(organisation="ASTU", survey_round="Round 2 - Batu/Ziway", date="2023-06-01"),
        )

        with transaction.atomic():
            created, updated = self._load_sites(source1, source2)
            desc_updated = self._update_descriptions_only()
            fac_created = self._load_facilities(source1, source2)

        self.stdout.write(self.style.SUCCESS(
            f"Sites: {created} created, {updated} updated (+{desc_updated} description-only updates). "
            f"Facilities: {fac_created} created."
        ))

    def _load_sites(self, source1, source2):
        created = updated = 0
        for name_om, lon, lat, cat_name, desc, table2_name, issues in SITES:
            category = Category.objects.filter(name_en=cat_name).first()
            geom = Point(lon, lat, srid=4326)
            source = source1 if name_om in (
                "Lake Kilole", "Holqa Girmii", "Holqa Xaaliyaanii", "Dhakaa Mormaa",
                "Tulluu Cuqqaalaa", "Holqa Roggee Godeettii", "Tulluu Erar",
            ) else source2

            existing = None
            if table2_name:
                existing = Site.objects.filter(name_om=table2_name).first()

            if existing:
                existing.geom = geom
                existing.category = category
                if desc:
                    existing.description_om = desc
                existing.source = source
                existing.collected_by = "ASTU field survey team"
                existing.verification_status = "field_verified"
                existing.coordinate_confidence = "gps"
                existing.status = "published"
                if issues:
                    existing.data_issues = (existing.data_issues + " " + issues).strip()
                existing.save()
                updated += 1
                self.stdout.write(f"  updated: {existing.name_om} <- {name_om}")
            else:
                if Site.objects.filter(name_om=name_om).exists():
                    continue
                Site.objects.create(
                    name_om=name_om,
                    category=category,
                    geom=geom,
                    description_om=desc,
                    source=source,
                    collected_by="ASTU field survey team",
                    verification_status="field_verified",
                    coordinate_confidence="gps",
                    status="published",
                    data_issues=issues,
                )
                created += 1
                self.stdout.write(f"  created: {name_om}")
        return created, updated

    def _update_descriptions_only(self):
        n = 0
        for table2_name, desc in DESCRIPTION_ONLY_UPDATES:
            n += Site.objects.filter(name_om=table2_name).update(description_om=desc)
        return n

    def _load_facilities(self, source1, source2):
        created = 0
        for lon, lat, name in BATU_FACILITIES:
            if Facility.objects.filter(name_en=name).exists():
                continue
            issues = (
                "Source CSV split this facility across two rows (blank-coordinate 'African Oil "
                "Ethiopia(' followed by 'Koka)'); reconciled into one record here."
                if name == "African Oil Ethiopia (Koka)" else ""
            )
            Facility.objects.create(
                name_en=name,
                type=infer_facility_type(name),
                geom=Point(lon, lat, srid=4326),
                source=source2,
                collected_by="ASTU field survey team",
                verification_status="field_verified",
                coordinate_confidence="gps",
                status="published",
                data_issues=issues,
            )
            created += 1

        for lon, lat, name, woreda_label, town in BISHOFTU_FACILITIES:
            if Facility.objects.filter(name_en=name).exists():
                continue
            Facility.objects.create(
                name_en=name,
                type=infer_facility_type(name),
                geom=Point(lon, lat, srid=4326),
                town=town,
                source=source1,
                collected_by="ASTU field survey team",
                verification_status="field_verified",
                coordinate_confidence="gps",
                status="published",
            )
            created += 1
        return created
