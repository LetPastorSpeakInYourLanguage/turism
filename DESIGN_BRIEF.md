## 0. One-line summary

Design and build an **interactive, map-first tourist discovery app** for the tourist
attractions of East Shewa Zone, Oromia, Ethiopia — where the map *is* the homepage, hovering
or clicking a location summons a beautiful floating card with a photo carousel, and visitors
can sign in to comment, upload their own photos, and suggest new places and facilities that
an admin approves.

The single most important thing to get right: **the moment a tourist's cursor meets a point
on the map.** That moment should feel cinematic and make them want to go there.

---

## 1. Who this is for and what it must feel like

**Primary audience:** tourists and travellers — international visitors, Ethiopian domestic
travellers, and day-trippers from Addis Ababa (about 50–100 km away) — browsing on a phone
over a cellular connection or on a laptop while planning a trip.

**Secondary audience:** local guides, tour operators, and Oromia Tourism Commission staff.

**Emotional target:** the app should feel like *National Geographic meets Airbnb* — photography
forward, generous whitespace, confident typography, motion that feels expensive but never
slow. A tourist should be able to land on the homepage knowing nothing about Ethiopia and
within 20 seconds be looking at a photo of a volcanic crater lake thinking "I want to go here."

**Anti-target:** it must not read as a government data portal, a GIS tool, or a CMS. No dense
grey sidebars of dropdowns. No tables. No "Filter by administrative division" as the first
thing anyone sees.

---

## 2. What exists today, and why it's being redesigned

The current build is a Django server-rendered app with a Leaflet map, and it is functionally
correct but visually and interactively stale. Concretely, today's "Explore" page is:

- A fixed **320px white sidebar** on the left holding a search input and two native
  `<select>` dropdowns (Category, Woreda), plus a checkbox for "show facilities", plus a flat
  vertical list of 48×48px thumbnails.
- A Leaflet map filling the remaining space, with generic teardrop pin markers in a single
  category colour.
- Clicking a pin opens a **default Leaflet popup** — a small white rounded box with one image,
  a bold name, a grey category line, and a "View details →" link.
- Site detail pages are a 2fr/1fr grid: a 38vh hero image with a dark gradient and the name
  bottom-left, a paragraph of description, a grid of 90px-tall gallery thumbnails, a sidebar
  of facilities as `name ......... 1.2 km` rows, and a small mini-map.
- Fonts are Inter + Noto Sans Ethiopic; the palette is Tailwind-ish slate/blue
  (`#2563eb` blue, `#0f172a` near-black header, `#f8fafc` background). Everything is
  `border-radius: 8px` and `border: 1px solid #e2e8f0`.

Read that as the **floor to beat**, not as a style guide to continue. Keep only two things
from it: the multilingual/Ethiopic type support, and the category colour-coding idea.

**Entirely missing today, and central to this redesign:** there are no tourist user accounts,
no comments, no user photo uploads, no way for a visitor to suggest a place or correct
information, and no admin moderation UI other than raw Django admin. All of that needs to be
designed from scratch.

---

## 3. The place, so the prototype can be filled with real content

Do **not** use lorem ipsum or generic stock-photo cities. Use these real names and
coordinates. Names are given as `Afaan Oromoo (English)` — most sites genuinely have both, and
the UI must handle showing both gracefully.

**Region:** East Shewa Zone, Oromia Region, Ethiopia. This is Great Rift Valley country —
volcanic crater lakes, soda lakes full of flamingos, lava fields, active volcanoes, limestone
caves, and island monasteries. Map centre roughly `[8.35, 39.05]`, bounds roughly
lat `7.55 → 9.05`, lon `38.55 → 40.05`.

**Sites with real surveyed coordinates** (use these exact values):

| Name (Afaan Oromoo) | Name (English) | Category | Lat | Lon |
|---|---|---|---|---|
| Hara Kiilolee | Lake Kilole | Crater lake | 8.79803 | 39.08164 |
| Holqa Girmii | Girmi Caves | Cave | 8.93441 | 39.17003 |
| Holqa Xaaliyaanii | Italy Cave | Cave | 9.00011 | 39.06933 |
| Dhakaa Mormaa | Morma (Neck) Rock | Cultural / heritage | 9.00011 | 39.06933 |
| Tulluu Cuqqaalaa | Mount Chukala | Mountain | 8.54030 | 38.89308 |
| Holqa Roggee Godeettii | Roge Godettii Cave | Cave | 8.61331 | 38.92030 |
| Tulluu fi Holqa Erar | Mount Erer | Mountain | 8.86399 | 38.96230 |
| Hara Laggaannoo | Lake Langano | Lake | 7.65816 | 38.70761 |
| Hara Abijaataa | Lake Abijatta | Lake | 7.65957 | 38.63071 |
| Odola Debresina | Debre Sina Island | Island | 7.90572 | 38.77295 |
| Odola Galilaa | Galila Island | Island | 7.92359 | 38.75522 |
| Odolaa Simbirootaa | Bird Island | Island | 7.93158 | 38.75112 |
| Haroo Dambal | Lake Ziway (Dembel) | Lake | 7.92462 | 38.72972 |
| Gaara Gadamootaa | Mount Gademota | Mountain | 7.94737 | 38.65136 |
| Liben Lodge | Liben Lodge | Lodge / Resort | 8.10707 | 38.79637 |
| Haroo Koka | Lake Koka | Lake | 8.84529 | 39.07281 |

**Sites that exist in the register but have no coordinates yet** — deliberately included,
because the UI must handle half-empty records beautifully (see §6): Hara Basaqaa (Lake
Beseka), Tulluu Fantaallee (Mount Fantale), Hora Hulluuqa, Gaara Booraa, Gaafarsa Kormaa,
Holqa Maramii Booraa, Gaara Gaachanani, Holqa Abbaa Taklee, Holqa Sholaa Manzee, Tulluu
Farraa, Hara Qooqaa, Bosona Sinqee Aayyoo (Sinqee Aayyoo Forest), Xabala Doonii, Gaara
Boosat, Holqa Hoomaa Waraabessaa (Hyena Cave), Tulluu Dukkaniitii.

**Site categories** (each has its own colour and icon — pick a palette that is legible against
both a light and a dark basemap): Lake, Crater lake, Cave, Mountain, Forest, Hot spring,
Waterfall, Island, Cultural / heritage site, Park, Lodge / Resort.

**Facility types** (supporting services near attractions, shown as a secondary marker layer):
Hotel / Lodge / Guest House, Restaurant, Hospital / Clinic, Pharmacy, Police station, Fuel
station, Bank, Bus station, Railway station, Grocery.

**Real facilities to use in mock data:** Tokuma Hotel, Bishoftu Railway Station, Chafe Donsa
Bus Station, Commercial Bank of Ethiopia (Chafe Donsa), Chafe Donsa Health Center, Adulala
Health Center, Hidi Police Station, Kena Grocery, Geberewoch Grocery.

**Woredas (districts) for filtering:** Ada'a, Lume, Gimbichu, Boset, Fentale, Bora, Dugda,
Adami Tulu Jido Kombolcha, Liban Chukala, Akaki.

**Languages.** The app is genuinely multilingual, and this shapes layout. Nine languages ship:
English, Afaan Oromoo, አማርኛ (Amharic), Français, Español, العربية (Arabic — **RTL, the whole
layout must mirror**), 中文, Русский, Kiswahili. Amharic uses Ethiopic script, which is taller
than Latin — line-heights must not clip it. Design the language switcher as a real,
findable, pleasant control, not an afterthought `<select>` in the header.

---

## 4. Screen 1 — Explore. This is the app.

This screen carries the product. Spend most of the design effort here.

**Layout.** The map is full-bleed edge to edge, the whole viewport. Everything else floats
over it as translucent, blurred-backdrop layers. No fixed opaque sidebar carving up the
screen.

**The search + filter cluster.** A floating rounded search pill, top-centre on desktop
(top-full-width on mobile), with a soft shadow and a backdrop blur. Typing opens a rich
dropdown of results — each row a small photo, the name in the active language with the other
name below it in muted type, a category dot, and the woreda. Search should feel instant and
forgiving: it needs to match "Chukala", "Cuqqaalaa", and "Mount Chukala" as the same place.

Below the search pill, a **horizontally scrollable row of category filter chips**, each chip
carrying its category icon and colour, with a count. Selected chips fill with their colour.
Add a small overflow control for the secondary filters — woreda, "has photos", "open now",
distance from me — in a popover, not a permanent panel.

**Markers.** Not default Leaflet teardrops. Design a custom marker system: category-coloured,
with a small glyph, that grows a subtle ring on hover; clustered at low zoom with a count
badge that inherits the dominant category colour; and at high zoom, sites with photos should
promote to a small circular photo-thumbnail marker. Selected marker gets a persistent lifted
state so the user never loses their place.

**Hover → the preview card.** This is the interaction the whole product is built around.
Hovering a marker (after ~150 ms, cancelled instantly on leave) floats a compact card near
the cursor — smart-positioned so it never leaves the viewport. It contains one hero photo
that begins a slow gentle Ken Burns drift, the name, the category chip, and a one-line hook.
It should fade + rise into place over ~180 ms with an ease-out curve. On touch devices there
is no hover — first tap does the preview, second tap opens the full card.

**Click → the detail card.** Clicking a marker opens the full floating card. On desktop this
is a panel that slides in from the left or right over the map (the map pans so the marker
stays visible, never hidden behind the card). On mobile it is a **bottom sheet with three
snap points** — a peek strip showing photo + name, a half-height card, and a full-screen
state — draggable between them with real momentum.

The card contains, in order:

1. **A full-width image carousel.** Swipeable, arrow controls on desktop, dot indicators,
   counter ("3 / 12"), and a subtle gradient scrim so overlaid text stays readable. The three
   images shown here are the ones an admin has *featured* for this site (see §7). Tapping an
   image opens a full-screen lightbox.
2. Name in the active language, with the alternate-language name beneath it in lighter type.
3. Category chip + woreda + a "field-verified" trust badge where applicable.
4. A short description with a "read more" that expands in place rather than navigating away.
5. **A key-facts grid** rendered from arbitrary key/value pairs — see §6, this must be
   generic, not a fixed set of fields. Typical keys: distance from Addis Ababa, distance from
   Adama, elevation, best season, entrance fee, opening hours, managing office.
6. **Nearby facilities** as a horizontal strip of small icon cards with distances — "Tokuma
   Hotel · 1.2 km", "Chafe Donsa Health Center · 2.8 km".
7. **Community strip**: photo count, comment count, and the two most recent comments with
   avatars, plus "See all 24 comments".
8. **Actions**: Open full page · Get directions · Save · Share · Add a photo · Suggest an edit.

**The card rail (alternate browse mode).** Offer a toggle between "map" and a bottom
horizontal rail of large site cards that stays synced with the map — scrolling the rail pans
the map and highlights the matching marker, and vice versa. This is how people browse when
they don't yet know what they're looking for.

**Basemap.** Offer a style switcher: streets, terrain (best for this volcanic landscape), and
satellite. Design a beautiful, muted basemap so the category colours pop; the map should never
out-shout the content.

**States.** Design the loading state (shimmering skeleton cards, not a spinner), the empty
search state (suggest categories to try, don't just say "no results"), and a geolocation
prompt that appears as a soft invitation rather than a browser-modal ambush.

---

## 5. Screen 2 — Site detail page

The floating card is for browsing; this is for deciding. Server-rendered and shareable.

- **Immersive hero** built from the three admin-featured images — a cinematic asymmetric
  layout (one large, two stacked) that collapses to a swipeable carousel on mobile. The name,
  category, and woreda sit over it. A "View all 18 photos" button opens the full gallery.
- **Sticky sub-navigation** that appears on scroll: Overview · Photos · Nearby · Comments · Map.
- **Overview**: the description, then the key-facts grid (again, generic key/value pairs), then
  history/cultural background where present.
- **Photo gallery**: a masonry grid with a full-screen lightbox. Visually distinguish
  **official** photos from **visitor-contributed** ones (a small attribution chip with the
  contributor's name and date). Include an inviting "Add your photos" tile as the last cell of
  the grid.
- **Nearby**: facilities and other attractions as rich cards with distance and travel time,
  each with its own thumbnail.
- **Comments**: the social heart of the page. Avatar, display name, timestamp, body, optional
  attached photos rendered inline, a like control, and a quiet report control. A comment
  composer at the top that expands on focus. Design the signed-out state — show the comments,
  and replace the composer with a warm sign-in invitation, never a hard wall.
- **A mini map** with the site pin and surrounding facility pins, plus a "Directions" action.
- **Two persistent floating actions** on this page: **Add photos** and **Suggest an edit**.

---

## 6. The idea that shapes everything: places grow over time

This is the most important structural requirement and the easiest to get wrong.

A place is **never complete**. A record may begin life as nothing but a name — "Hora Hulluuqa",
no coordinates, no description, no photo. Over weeks it accretes a description, then a GPS
reading, then three photos, then an entrance fee, then a note that flamingos arrive in
November, then twelve tourist comments. Every field is optional, and the set of fields is
**open-ended** — arbitrary key/value pairs get added over time, so the design cannot assume a
fixed schema.

Design for that explicitly:

- **A half-empty site must still look good.** Never render empty labelled slots, dashes, or
  "N/A". Absent sections simply don't exist. A site with only a name and one photo should
  still produce a card a tourist would want to tap.
- **Turn every gap into an invitation.** Where information is missing, show a soft,
  low-pressure prompt in its place — "No one's described this place yet. Know it? Tell us."
  or "Missing photos — be the first." These are the contribution funnel.
- **Design a completeness indicator** — a quiet ring or bar showing how filled-in a place is.
  This should feel like an invitation to help, never like a scolding.
- **The key-facts grid must render arbitrary pairs.** Design how it looks with 2 facts, with
  9 facts, with a very long value, and with a key nobody anticipated ("Camel trekking
  available: Yes"). Icons where a key is recognised, a sensible default otherwise.
- **Design the no-coordinates state.** A site without a location can't be a map marker, so
  design how it appears in search results and lists, and design the "Help us find this place —
  drop a pin" contribution CTA it carries.

---

## 7. Accounts, contribution, and moderation

**Sign-in is lightweight and non-blocking.** Browsing, searching, and reading comments require
no account, ever. Sign-in is a modal — never a full page redirect that loses the user's place
— offering email and social options, triggered at the moment a contribution is attempted.
After signing in, the user returns to exactly what they were doing.

**What a signed-in tourist can do:**

1. **Comment** on a place. Comments publish immediately with no review — but an admin can
   remove them. Design the composer, an optional photo attachment, and the removed-comment
   state.
2. **Upload photos** to a place. Drag-and-drop or file picker, a preview grid with per-photo
   captions, and a clear, friendly note that photos appear once approved. Design the pending
   state the contributor sees on their own photo.
3. **Suggest a new attraction.** The form must honour §6 — the minimum viable submission is
   *just a name*. Everything else is progressive and optional: drop a pin on a map, pick a
   category, write a description, add photos, add custom key/value facts. Design this as a
   friendly stepped flow with a visible "you can stop here and submit" escape at every step,
   not a long intimidating form.
4. **Suggest a facility** near an attraction — same pattern, shorter.
5. **Suggest an edit to existing information** — inline, click-to-edit affordances on the
   detail page rather than a separate form. Design the "your suggestion is pending" state
   shown next to the field.
6. **"My contributions"** — a personal dashboard of everything they've submitted with clear
   status pills: Pending review · Approved · Needs changes. This is the retention loop; make
   it feel rewarding. Consider a light contributor profile with counts.

**Admin.** Not the Django admin — a purpose-built, pleasant, *fast* moderation surface. Admins
are not power users and their job is mostly saying yes.

- **A moderation inbox** as a card queue, filterable by type (photos · new places · info
  edits · flagged comments). Each card shows everything needed to decide, with large
  Approve / Reject actions, an optional reason on reject, and keyboard shortcuts (A / R /
  arrow keys) for burning through a backlog. Show a batch-approve affordance for photos.
- **Info-edit review** must show a clear **before → after** diff of the changed field.
- **The featured-images picker.** A dedicated, delightful screen: all approved photos for a
  place in a grid on one side, three "featured" slots on the other, populated by drag and
  drop and reorderable. The three featured images are what the map card carousel and the
  detail hero display. Show a live preview of the resulting card as slots change.
- **Comment moderation** — a stream with quick remove, and a view of reported comments.
- **A place editor** for admins to create and edit places directly, no approval needed: map
  pin drop / drag to relocate, the progressive optional fields from §6, and an "add custom
  field" control for arbitrary key/value pairs.

---

## 8. Visual direction

Propose a distinctive identity rather than defaulting to generic SaaS blue-on-white. Some
direction, not a cage:

- **Draw the palette from the landscape**: Rift Valley volcanic blacks and basalt greys, the
  turquoise and jade of crater lakes, the alkaline pink of flamingo soda lakes, acacia gold,
  savanna ochre. Category colours should feel like a considered family, not eleven random hues.
- **Consider a dark-first treatment for the map screen** — dark basemap, luminous markers,
  glass cards — with light mode for the reading-heavy detail and admin screens. Ship both
  themes properly if you offer them.
- **Typography with a real voice.** A characterful display face for place names paired with a
  highly legible UI face. Critically: whatever you choose must have an Ethiopic-script
  companion (Noto Serif/Sans Ethiopic) and cover Arabic, Cyrillic, and CJK, or degrade
  gracefully. Test your headings with "ሐራ ኪሎሌ" and "Tulluu Cuqqaalaa" in them.
- **Motion is part of the design, and it must be cheap.** Card entrances, carousel
  transitions, marker hover, sheet dragging, the map's pan-to-marker. Everything should
  respect `prefers-reduced-motion`.
- **Photography is the hero.** Layouts must be built so that images fill the frame and
  everything else defers to them.

**Non-negotiables:** mobile-first and genuinely excellent at 375 px wide — many tourists will
use this standing at a bus station on a phone. Full RTL mirroring for Arabic. Keyboard
navigable, visible focus states, and AA contrast for all text over images.

---

## 9. Backend reality — what the prototype must be portable onto

There is a working Django 5 + GeoDjango + PostGIS backend with real survey data, an
admin-facing bulk GIS ingest pipeline (Shapefile/GeoJSON/KML/GPX/CSV/XLSX), spatial analysis
tools, and a nine-language content-translation layer. **Do not design around replacing it.**
Shape the prototype's mock data so it maps one-to-one onto these existing models — that's what
makes the design implementable rather than a nice picture.

**Existing entities and their meaningful fields:**

- **Site** — `slug`, `name_om` / `name_am` / `name_en`, `alt_names[]` (alternate spellings, for
  search), `category` (FK), `geom` (point, **nullable**), `elevation_m`, `woreda` (FK),
  `kebele_ganda`, `nearest_town`, `dist_addis_km`, `dist_adama_km`, `dist_woreda_town_km`,
  `description_om` / `_am` / `_en`, `history`, `best_season`, `entrance_fee`, `opening_hours`,
  `contact_name`, `contact_phone`, `managing_office`, `verification_status`
  (unverified / desk-verified / field-verified), `coordinate_confidence`
  (unknown / approximate / GPS / survey-grade), `status` (draft / in_review / published / archived).
- **SiteImage** — `image`, `caption_om` / `_am` / `_en`, `credit`, `taken_on`, `is_primary`, `order`.
  *(The "three featured images" feature in §7 is an extension of `is_primary` + `order`.)*
- **Facility** — `slug`, multilingual names, `type` (FK to FacilityType with a group:
  accommodation / health / security / fuel / finance / transport / retail), `geom`, `woreda`,
  `town`, `phone`, `notes`, `status`.
- **Category** — multilingual names, `slug`, `icon`, `color` (hex), `order`.
- **AdminBoundary** — the region → zone → woreda hierarchy, with polygon geometry and `pcode`.

**Existing endpoints the prototype should assume:**

- `GET /sites.geojson?q=&category=<slug>&woreda=<pcode>&lang=<code>` → a GeoJSON
  FeatureCollection; each feature's `properties` carries `slug`, `name`, `category`,
  `category_slug`, `color`, `icon`, `url`, `primary_image`.
- `GET /facilities.geojson?type=<slug>&woreda=<pcode>&near=<site-slug>&lang=<code>` → same shape,
  with `name`, `type`, `type_slug`, `color`, `phone`.
- `GET /sites/<slug>/` → the detail page.
- `GET /sites/<slug>/download.geojson` and `.gpx`.

**New entities this design implies** (these don't exist yet — design them, and name the fields
you invent so they can be built): user accounts and profiles, `Comment`, `PhotoSubmission`,
`Suggestion` (covering new places, new facilities, and field edits, each with a
pending/approved/rejected lifecycle and a reviewer note), and a generic `SiteAttribute`
key/value table backing the open-ended facts from §6.

---

## 10. What to build, and how to hand it back

Build a **working, clickable React + Tailwind prototype**, componentised so each screen and
each major piece (marker, preview card, detail card, carousel, bottom sheet, comment thread,
moderation card, featured-image picker) is its own component and can be lifted out.

Deliver these screens, in this priority order:

1. **Explore** — full map, search, category chips, marker hover preview, click-to-open floating
   card with working carousel, mobile bottom sheet with snap points, card rail mode.
2. **Site detail** — for a rich, fully-populated place (use Lake Kilole or Mount Chukala).
3. **Site detail** — for a nearly-empty place (use Hora Hulluuqa: name only), demonstrating §6.
4. **Contribute** — sign-in modal, add-photos flow, suggest-a-place progressive flow,
   inline suggest-an-edit, "My contributions" dashboard.
5. **Admin** — moderation inbox with before/after diff, featured-images picker, place editor.

**Practical constraints for the prototype environment:**

- **Map tiles.** If external tile servers aren't reachable in your environment, do **not**
  ship a broken grey map. Render a stylised vector basemap instead — hand-drawn SVG for the
  Rift Valley lakes (Ziway, Koka, Langano, Abijatta, Beseka), the major roads, and the woreda
  outlines — so that every interaction is fully demonstrable. The interaction model matters
  far more than real tiles here; real Leaflet/MapLibre tiles get wired up at implementation
  time.
- **Photos.** Likewise, if remote images aren't loadable, generate beautiful CSS/SVG
  placeholders that evoke each category — a crater lake, a cave mouth, a volcanic ridge — and
  keep every one behind a documented `imageUrl` field so real photos drop straight in.
- Put all mock content in one clearly separated `mockData.js` whose shape mirrors §9 exactly,
  so swapping it for real API calls is a one-file change.
- No component should hold data it wasn't passed. Keep fetching at the screen level.

**Along with the code, hand back:** the colour tokens and type scale you chose, the marker and
category icon system, the motion timings you used, and short notes on any interaction you
designed that isn't self-evident from the code.

Where this brief is silent, make a strong, opinionated choice and note it. A confident,
coherent design that goes beyond what's written here is far more useful than a cautious one
that only does what it was told.
