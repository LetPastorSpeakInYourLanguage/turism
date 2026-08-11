/* mockData.js — East Shewa tourist discovery prototype.
   Shapes mirror the Django/GeoDjango models in §9 of the brief one-to-one, so
   swapping this for real API calls is a one-file change.

   Site.geom is [lat, lon] or null (nullable in the DB).
   Every image carries `imageUrl` (null here) — the UI falls back to a generated
   category plate. Drop real URLs in and the plates disappear.
   Multilingual fields are {om, am, en}; missing translations fall back to en.
*/

export const LANGS = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr' },
  { code: 'om', label: 'Afaan Oromoo', native: 'Afaan Oromoo', dir: 'ltr' },
  { code: 'am', label: 'Amharic', native: 'አማርኛ', dir: 'ltr' },
  { code: 'fr', label: 'French', native: 'Français', dir: 'ltr', stub: true },
  { code: 'es', label: 'Spanish', native: 'Español', dir: 'ltr', stub: true },
  { code: 'ar', label: 'Arabic', native: 'العربية', dir: 'rtl', stub: true },
  { code: 'zh', label: 'Chinese', native: '中文', dir: 'ltr', stub: true },
  { code: 'ru', label: 'Russian', native: 'Русский', dir: 'ltr', stub: true },
  { code: 'sw', label: 'Swahili', native: 'Kiswahili', dir: 'ltr', stub: true },
];

/* Category — multilingual names, slug, icon (lucide name), tone (ramp step), order.
   Note: `color` in the DB is a hex; this design system is mono, so `tone` names a
   step of the steel ramp and identity is carried by the glyph. See hand-back notes. */
export const categories = [
  { slug: 'crater-lake', order: 1, icon: 'crater', tone: 300, name: { en: 'Crater lake', om: 'Haroo bo\u2019oo', am: 'የእሳተ ገሞራ ሐይቅ' } },
  { slug: 'lake', order: 2, icon: 'waves', tone: 400, name: { en: 'Lake', om: 'Haroo', am: 'ሐይቅ' } },
  { slug: 'cave', order: 3, icon: 'cave', tone: 700, name: { en: 'Cave', om: 'Holqa', am: 'ዋሻ' } },
  { slug: 'mountain', order: 4, icon: 'mountain', tone: 600, name: { en: 'Mountain', om: 'Tulluu', am: 'ተራራ' } },
  { slug: 'island', order: 5, icon: 'island', tone: 350, name: { en: 'Island', om: 'Odola', am: 'ደሴት' } },
  { slug: 'hot-spring', order: 6, icon: 'spring', tone: 450, name: { en: 'Hot spring', om: 'Hora ho\u2019aa', am: 'ሙቅ ምንጭ' } },
  { slug: 'forest', order: 7, icon: 'forest', tone: 550, name: { en: 'Forest', om: 'Bosona', am: 'ደን' } },
  { slug: 'waterfall', order: 8, icon: 'waterfall', tone: 380, name: { en: 'Waterfall', om: 'Fincaa\u2019aa', am: 'ፏፏቴ' } },
  { slug: 'cultural', order: 9, icon: 'stele', tone: 650, name: { en: 'Cultural site', om: 'Bakka aadaa', am: 'የባህል ቦታ' } },
  { slug: 'park', order: 10, icon: 'park', tone: 500, name: { en: 'Park', om: 'Paarkii', am: 'ፓርክ' } },
  { slug: 'lodge', order: 11, icon: 'lodge', tone: 250, name: { en: 'Lodge / Resort', om: 'Loojii', am: 'ሎጅ' } },
];

export const woredas = [
  { pcode: 'ET040701', slug: 'adaa', at: [8.75, 38.98], name: { en: 'Ada\u2019a', om: 'Ada\u2019aa', am: 'አዳአ' } },
  { pcode: 'ET040702', slug: 'lume', at: [8.58, 39.14], name: { en: 'Lume', om: 'Lumee', am: 'ሉሜ' } },
  { pcode: 'ET040703', slug: 'gimbichu', at: [8.99, 39.18], name: { en: 'Gimbichu', om: 'Gimbichuu', am: 'ግምቢቹ' } },
  { pcode: 'ET040704', slug: 'boset', at: [8.72, 39.56], name: { en: 'Boset', om: 'Boosat', am: 'ቦሰት' } },
  { pcode: 'ET040705', slug: 'fentale', at: [8.96, 39.88], name: { en: 'Fentale', om: 'Fantaallee', am: 'ፈንታሌ' } },
  { pcode: 'ET040706', slug: 'bora', at: [8.18, 38.99], name: { en: 'Bora', om: 'Booraa', am: 'ቦራ' } },
  { pcode: 'ET040707', slug: 'dugda', at: [8.02, 38.88], name: { en: 'Dugda', om: 'Dugdaa', am: 'ዱግዳ' } },
  { pcode: 'ET040708', slug: 'atjk', at: [7.68, 38.58], name: { en: 'Adami Tulu Jido Kombolcha', om: 'Adaamii Tulluu Jiddoo Kombolcha', am: 'አዳሚ ቱሉ ጅዶ ኮምቦልቻ' } },
  { pcode: 'ET040709', slug: 'liban-chukala', at: [8.47, 38.83], name: { en: 'Liban Chukala', om: 'Libaan Cuqqaalaa', am: 'ሊበን ጩቃላ' } },
  { pcode: 'ET040710', slug: 'akaki', at: [8.89, 38.76], name: { en: 'Akaki', om: 'Aqaaqii', am: 'አቃቂ' } },
];

export const facilityTypes = [
  { slug: 'hotel', group: 'accommodation', icon: 'bed', name: { en: 'Hotel / Guest house', om: 'Hoteela', am: 'ሆቴል' } },
  { slug: 'restaurant', group: 'accommodation', icon: 'fork', name: { en: 'Restaurant', om: 'Mana nyaataa', am: 'ምግብ ቤት' } },
  { slug: 'health', group: 'health', icon: 'cross', name: { en: 'Hospital / Clinic', om: 'Hospitaala', am: 'ሆስፒታል' } },
  { slug: 'pharmacy', group: 'health', icon: 'pill', name: { en: 'Pharmacy', om: 'Faarmasii', am: 'ፋርማሲ' } },
  { slug: 'police', group: 'security', icon: 'shield', name: { en: 'Police station', om: 'Buufata poolisii', am: 'ፖሊስ ጣቢያ' } },
  { slug: 'fuel', group: 'fuel', icon: 'fuel', name: { en: 'Fuel station', om: 'Buufata boba\u2019aa', am: 'ነዳጅ ማደያ' } },
  { slug: 'bank', group: 'finance', icon: 'bank', name: { en: 'Bank', om: 'Baankii', am: 'ባንክ' } },
  { slug: 'bus', group: 'transport', icon: 'bus', name: { en: 'Bus station', om: 'Buufata konkolaataa', am: 'አውቶቡስ ጣቢያ' } },
  { slug: 'rail', group: 'transport', icon: 'train', name: { en: 'Railway station', om: 'Buufata baaburaa', am: 'የባቡር ጣቢያ' } },
  { slug: 'grocery', group: 'retail', icon: 'basket', name: { en: 'Grocery', om: 'Suuqii', am: 'ሱቅ' } },
];

const img = (i, opts = {}) => ({
  id: opts.id || `img-${i}`,
  imageUrl: null,                       // real photo drops in here
  seed: opts.seed != null ? opts.seed : i * 37 + 11,
  caption: opts.caption || null,
  credit: opts.credit || 'Oromia Tourism Commission',
  taken_on: opts.taken_on || '2024-11-08',
  is_primary: !!opts.is_primary,
  order: i,
  source: opts.source || 'official',    // official | visitor  (new field)
  contributor: opts.contributor || null,
  status: opts.status || 'approved',    // approved | pending  (PhotoSubmission)
});

/* ── Sites ────────────────────────────────────────────────────────────────
   Coordinates are the surveyed values from the register and are authoritative.
   Everything else is plausible mock content, flagged in the hand-back notes. */
export const sites = [
  {
    slug: 'hara-kiilolee',
    name: { om: 'Hara Kiilolee', am: 'ሐይቅ ኪሎሌ', en: 'Lake Kilole' },
    alt_names: ['Kilole', 'Kiloolee', 'Hora Kilole', 'Bishoftu crater'],
    category: 'crater-lake',
    geom: [8.79803, 39.08164],
    elevation_m: 1878,
    woreda: 'ET040701',
    kebele_ganda: 'Kurkura Adamitulu',
    nearest_town: 'Bishoftu',
    dist_addis_km: 55, dist_adama_km: 42, dist_woreda_town_km: 9,
    description: {
      en: 'A near-perfect volcanic crater ringed by basalt cliffs that fall straight into jade-green water. The rim road ends at a viewpoint where the whole lake opens at once — 400 m across, 65 m deep, and so still on a windless morning that the cliffs double. Fish eagles work the north shore at dawn; the crater walls hold heat, so the last hour of light is warm long after the surrounding plateau has cooled.',
      om: 'Bo\u2019oo volkaanoo bareedaa dhagaa basaltiin marfamee bishaan magariisa keessaa qabu. Karaan qarqara bo\u2019oo bakka haroon guutuun tokkoon ilaalamutti dhaabata — bal\u2019ina meetira 400 fi gadi fageenya meetira 65.',
      am: 'በባዝልት ገደሎች የተከበበ ፍጹም የሆነ የእሳተ ገሞራ ጉድጓድ ሐይቅ። የጠርዙ መንገድ ሐይቁ በሙሉ በአንድ ጊዜ ወደሚታይበት መመልከቻ ይደርሳል።',
    },
    history: 'Local Oromo tradition holds the crater as a hora — a mineral water place where cattle were brought at the end of the dry season. The Italian occupation road along the north rim is still driveable.',
    best_season: 'October – March',
    entrance_fee: 'ETB 50 (foreign) / ETB 20 (national)',
    opening_hours: '06:00 – 18:30, daily',
    contact_name: 'Bishoftu Culture & Tourism Office',
    contact_phone: '+251 11 433 0912',
    managing_office: 'Ada\u2019a Woreda Tourism Office',
    verification_status: 'field-verified',
    coordinate_confidence: 'survey-grade',
    status: 'published',
    stats: { photos: 18, comments: 24 },
    images: [
      img(0, { is_primary: true, caption: { en: 'The east rim at first light', am: 'የምስራቅ ጠርዝ በንጋት' }, seed: 3 }),
      img(1, { is_primary: true, caption: { en: 'Basalt cliff, north shore' }, seed: 17 }),
      img(2, { is_primary: true, caption: { en: 'Rim viewpoint' }, seed: 41 }),
      img(3, { source: 'visitor', contributor: 'Marta A.', taken_on: '2025-01-14', caption: { en: 'Swimming platform' }, seed: 58 }),
      img(4, { seed: 72 }), img(5, { seed: 91 }),
      img(6, { source: 'visitor', contributor: 'Yonas T.', taken_on: '2025-02-02', seed: 105 }),
      img(7, { seed: 123 }), img(8, { seed: 140 }), img(9, { seed: 158 }),
      img(10, { source: 'visitor', contributor: 'Hanna G.', status: 'pending', taken_on: '2025-03-19', seed: 176 }),
      img(11, { seed: 194 }),
    ],
    attributes: [
      { key: { en: 'Crater diameter', om: 'Bal\u2019ina bo\u2019oo', am: 'የጉድጓድ ስፋት' }, value: '400 m', icon: 'ruler' },
      { key: { en: 'Depth', om: 'Gad fageenya', am: 'ጥልቀት' }, value: '65 m', icon: 'depth' },
      { key: { en: 'Water', om: 'Bishaan', am: 'ውሃ' }, value: 'Alkaline, swimmable', icon: 'waves' },
      { key: { en: 'Camel trekking available', om: 'Gaala yaabbachuun ni jira', am: 'የግመል ጉዞ አለ' }, value: 'Yes — arranged at the gate, ETB 300/hr', icon: null },
      { key: { en: 'Guides', om: 'Qajeelchitoota', am: 'መሪዎች' }, value: '4 registered, Afaan Oromoo / Amharic / English', icon: 'guide' },
    ],
  },
  {
    slug: 'tulluu-cuqqaalaa',
    name: { om: 'Tulluu Cuqqaalaa', am: 'ዝቋላ ተራራ', en: 'Mount Chukala' },
    alt_names: ['Chukala', 'Zuqualla', 'Zukala', 'Mount Zuqualla', 'Cuqqaalaa'],
    category: 'mountain',
    geom: [8.54030, 38.89308],
    elevation_m: 2989,
    woreda: 'ET040709',
    nearest_town: 'Dukem',
    dist_addis_km: 68, dist_adama_km: 74, dist_woreda_town_km: 14,
    description: {
      en: 'A dormant volcano standing 1,400 m above the rift floor with a crater lake in its summit caldera and a fourteenth-century monastery on the rim. The climb takes three hours through juniper forest; the last kilometre opens onto the caldera edge and the whole Rift Valley behind you.',
      om: 'Volkaanoo bal\u2019aa lafa rifti irraa meetira 1,400 ol dhaabatu, haroo bo\u2019oo fiixee isaa irraa fi mana amantaa jaarraa 14ffaa qabu.',
      am: 'ከሪፍት ወለል በ1,400 ሜትር ከፍ ብሎ የቆመ የተኛ እሳተ ገሞራ፣ በጫፉ ላይ የጉድጓድ ሐይቅና የ14ኛው ክፍለ ዘመን ገዳም ይዞ።',
    },
    history: 'The monastery of Zuqualla Abo draws two large pilgrimages a year, in Meskerem and Megabit.',
    best_season: 'November – February',
    entrance_fee: 'ETB 100',
    opening_hours: 'Daylight hours',
    managing_office: 'Liban Chukala Woreda Tourism Office',
    verification_status: 'field-verified',
    coordinate_confidence: 'GPS',
    status: 'published',
    stats: { photos: 11, comments: 9 },
    images: [img(0, { is_primary: true, seed: 5 }), img(1, { is_primary: true, seed: 23 }), img(2, { is_primary: true, seed: 47 }), img(3, { seed: 63 }), img(4, { source: 'visitor', contributor: 'Dawit K.', seed: 88 })],
    attributes: [
      { key: { en: 'Summit', om: 'Fiixee', am: 'ጫፍ' }, value: '2,989 m', icon: 'mountain' },
      { key: { en: 'Ascent time', om: 'Yeroo koruu', am: 'የመውጣት ጊዜ' }, value: '3 hr on foot, 1 hr by 4×4', icon: 'clock' },
      { key: { en: 'Pilgrimage', om: 'Deemsa amantii', am: 'ጉዞ' }, value: 'Meskerem & Megabit', icon: null },
    ],
  },
  {
    slug: 'haroo-dambal',
    name: { om: 'Haroo Dambal', am: 'ዝዋይ ሐይቅ', en: 'Lake Ziway (Dembel)' },
    alt_names: ['Ziway', 'Zway', 'Dembel', 'Batu'],
    category: 'lake',
    geom: [7.92462, 38.72972],
    elevation_m: 1636,
    woreda: 'ET040707',
    nearest_town: 'Batu (Ziway)',
    dist_addis_km: 163, dist_adama_km: 96, dist_woreda_town_km: 3,
    description: {
      en: 'The freshwater lake at the head of the rift chain, 440 km² of shallow water with five islands, marabou storks on the fish landing, and a papyrus fringe worked by tankwa boats. Boats to the island monasteries leave from the Batu jetty all morning.',
      om: 'Haroo bishaan qulqulluu 440 km² bal\u2019atu, odoloota shan qabu, bidiruudhaan gara odoloota manneen amantaatti deemama.',
      am: 'በሪፍት ሰንሰለት አናት ላይ ያለ የንጹህ ውሃ ሐይቅ፣ 440 ካሬ ኪሎ ሜትር ጥልቀት የሌለው ውሃ ከአምስት ደሴቶች ጋር።',
    },
    best_season: 'Year-round; birding peaks December – February',
    entrance_fee: 'Free; boat hire ETB 1,200 / half day',
    managing_office: 'Dugda Woreda Tourism Office',
    verification_status: 'field-verified',
    coordinate_confidence: 'GPS',
    status: 'published',
    stats: { photos: 14, comments: 12 },
    images: [img(0, { is_primary: true, seed: 9 }), img(1, { is_primary: true, seed: 29 }), img(2, { is_primary: true, seed: 55 }), img(3, { seed: 77 })],
    attributes: [
      { key: { en: 'Surface area', om: 'Bal\u2019ina', am: 'ስፋት' }, value: '440 km\u00b2', icon: 'ruler' },
      { key: { en: 'Islands', om: 'Odoloota', am: 'ደሴቶች' }, value: '5 — Debre Sina, Galila, Tsedecha, Funduro, Bird Island', icon: 'island' },
      { key: { en: 'Boat hire', om: 'Bidiruu kireeffachuu', am: 'የጀልባ ኪራይ' }, value: 'From the Batu jetty, 07:00–17:00', icon: 'clock' },
    ],
  },
  {
    slug: 'hara-laggaannoo',
    name: { om: 'Hara Laggaannoo', am: 'ላንጋኖ ሐይቅ', en: 'Lake Langano' },
    alt_names: ['Langano', 'Laggano'],
    category: 'lake',
    geom: [7.65816, 38.70761],
    elevation_m: 1585,
    woreda: 'ET040708',
    nearest_town: 'Bulbula',
    dist_addis_km: 202, dist_adama_km: 135,
    description: {
      en: 'The brown lake — bilharzia-free, warm, and the only rift lake people swim in without a second thought. A line of lodges along the west shore looks across to the Arsi escarpment.',
      om: 'Haroo daalachaa — bilharziyaa hin qabne, ho\u2019aa, kan namoonni bishaan keessatti daakan.',
      am: 'ቡናማው ሐይቅ — ከቢልሃርዚያ ነጻ፣ ሞቅ ያለ፣ ሰዎች ያለምንም ሥጋት የሚዋኙበት።',
    },
    best_season: 'Year-round',
    entrance_fee: 'Lodge day-use ETB 200 – 400',
    verification_status: 'desk-verified',
    coordinate_confidence: 'GPS',
    status: 'published',
    stats: { photos: 9, comments: 7 },
    images: [img(0, { is_primary: true, seed: 13 }), img(1, { is_primary: true, seed: 34 }), img(2, { seed: 61 })],
    attributes: [
      { key: { en: 'Swimming', om: 'Daakuu', am: 'መዋኛ' }, value: 'Safe — bilharzia-free', icon: 'waves' },
    ],
  },
  {
    slug: 'hara-abijaataa',
    name: { om: 'Hara Abijaataa', am: 'አቢጃታ ሐይቅ', en: 'Lake Abijatta' },
    alt_names: ['Abijatta', 'Abiyata', 'Abijata'],
    category: 'lake',
    geom: [7.65957, 38.63071],
    elevation_m: 1573,
    woreda: 'ET040708',
    nearest_town: 'Bulbula',
    dist_addis_km: 207,
    description: {
      en: 'A shallow soda lake whose shoreline moves by hundreds of metres between seasons. When the algae bloom the flamingos arrive in thousands and the whole southern shore turns pink.',
      om: 'Haroo soodaa gad-fageenya xiqqaa qabu; yeroo algaan guddatu, flaamiingoon kumaatamaan dhufu.',
      am: 'ጥልቀት የሌለው የሶዳ ሐይቅ፤ አልጌው ሲያብብ ፍላሚንጎዎች በሺዎች ይመጣሉ።',
    },
    best_season: 'November – January (flamingo)',
    verification_status: 'desk-verified',
    coordinate_confidence: 'approximate',
    status: 'published',
    stats: { photos: 6, comments: 4 },
    images: [img(0, { is_primary: true, seed: 21 }), img(1, { is_primary: true, seed: 44 })],
    attributes: [
      { key: { en: 'Flamingo season', om: 'Yeroo flaamiingoo', am: 'የፍላሚንጎ ወቅት' }, value: 'Arrive November, peak December', icon: 'bird' },
      { key: { en: 'Part of', om: 'Kutaa', am: 'አካል' }, value: 'Abijatta-Shalla National Park', icon: 'park' },
    ],
  },
  {
    slug: 'holqa-girmii',
    name: { om: 'Holqa Girmii', am: 'የግርሚ ዋሻ', en: 'Girmi Caves' },
    alt_names: ['Girmi', 'Girmii'],
    category: 'cave',
    geom: [8.93441, 39.17003],
    woreda: 'ET040703',
    nearest_town: 'Chafe Donsa',
    dist_addis_km: 82, dist_woreda_town_km: 7,
    description: {
      en: 'Three limestone chambers cut into the escarpment, cool enough that herders still shelter in them at midday. The second chamber carries soot from centuries of fires.',
      om: 'Kutaawwan dhagaa nooca sadii, tiksoonni guyyaa keessa itti boqotan.',
      am: 'በገደሉ ውስጥ የተቆረጡ ሶስት የኖራ ድንጋይ ክፍሎች።',
    },
    best_season: 'October – March',
    verification_status: 'field-verified',
    coordinate_confidence: 'GPS',
    status: 'published',
    stats: { photos: 4, comments: 2 },
    images: [img(0, { is_primary: true, seed: 27 }), img(1, { is_primary: true, seed: 52 })],
    attributes: [{ key: { en: 'Chambers', om: 'Kutaawwan', am: 'ክፍሎች' }, value: '3, connected', icon: 'cave' }],
  },
  {
    slug: 'holqa-xaaliyaanii',
    name: { om: 'Holqa Xaaliyaanii', am: 'የጣልያን ዋሻ', en: 'Italy Cave' },
    alt_names: ['Italian cave', 'Xaaliyaanii', 'Taliyani'],
    category: 'cave',
    geom: [9.00011, 39.06933],
    woreda: 'ET040703',
    nearest_town: 'Chafe Donsa',
    description: {
      en: 'Cut by Italian forces during the occupation and never finished — a straight gallery driven 60 m into the hillside, square-shouldered and unmistakably engineered.',
      om: 'Yeroo weerara Xaaliyaanii qotamee kan hin xumuramne — meetira 60 gara gaaraa seena.',
      am: 'በጣልያን ወረራ ጊዜ የተቆፈረና ያልተጠናቀቀ — 60 ሜትር ወደ ኮረብታው የገባ።',
    },
    verification_status: 'unverified',
    coordinate_confidence: 'approximate',
    status: 'published',
    stats: { photos: 2, comments: 1 },
    images: [img(0, { is_primary: true, seed: 33 })],
    attributes: [{ key: { en: 'Length', om: 'Dheerina', am: 'ርዝመት' }, value: '~60 m', icon: 'ruler' }],
  },
  {
    slug: 'dhakaa-mormaa',
    name: { om: 'Dhakaa Mormaa', am: 'የሞርማ ድንጋይ', en: 'Morma (Neck) Rock' },
    alt_names: ['Morma', 'Neck rock'],
    category: 'cultural',
    geom: [9.00011, 39.06933],
    woreda: 'ET040703',
    description: {
      en: 'A volcanic neck left standing when the softer cone around it eroded away. Oath-taking and rain ceremonies were held at its base within living memory.',
      om: 'Dhagaa volkaanoo dhaabatee hafe; yeroo darbe sirni kakuu fi kadhaa rooba jalatti gaggeeffama ture.',
      am: 'ለስላሳው ሾጣጣ ሲሸረሸር ቆሞ የቀረ የእሳተ ገሞራ አንገት።',
    },
    verification_status: 'unverified',
    coordinate_confidence: 'unknown',
    status: 'published',
    stats: { photos: 1, comments: 0 },
    images: [img(0, { is_primary: true, seed: 39 })],
    attributes: [],
  },
  {
    slug: 'holqa-roggee-godeettii',
    name: { om: 'Holqa Roggee Godeettii', am: 'የሮጌ ጎደቲ ዋሻ', en: 'Roge Godettii Cave' },
    alt_names: ['Roge', 'Godettii', 'Rogge'],
    category: 'cave',
    geom: [8.61331, 38.92030],
    woreda: 'ET040701',
    nearest_town: 'Dukem',
    verification_status: 'desk-verified',
    coordinate_confidence: 'approximate',
    status: 'published',
    stats: { photos: 2, comments: 0 },
    images: [img(0, { is_primary: true, seed: 45 })],
    description: { en: 'A low, wide cave mouth under a basalt shelf, used as a livestock pen in the rains.' },
    attributes: [],
  },
  {
    slug: 'tulluu-fi-holqa-erar',
    name: { om: 'Tulluu fi Holqa Erar', am: 'የረር ተራራ', en: 'Mount Erer' },
    alt_names: ['Erer', 'Yerer', 'Mount Yerer'],
    category: 'mountain',
    geom: [8.86399, 38.96230],
    elevation_m: 3100,
    woreda: 'ET040710',
    nearest_town: 'Akaki',
    dist_addis_km: 42,
    description: {
      en: 'The nearest real mountain to Addis — an eroded volcano with a breached crater, a cave system in its south flank, and a two-hour walk to a summit that shows you the whole eastern approach to the capital.',
      om: 'Tulluu Finfinneetti dhiyoo jiru — volkaanoo dulloomaa, holqa qabu, sa\u2019aatii lamaan fiixee ga\u2019ama.',
      am: 'ለአዲስ አበባ በጣም ቅርብ የሆነው ተራራ — የተሸረሸረ እሳተ ገሞራ ከዋሻ ጋር።',
    },
    best_season: 'October – March',
    verification_status: 'field-verified',
    coordinate_confidence: 'GPS',
    status: 'published',
    stats: { photos: 7, comments: 5 },
    images: [img(0, { is_primary: true, seed: 51 }), img(1, { is_primary: true, seed: 69 }), img(2, { seed: 84 })],
    attributes: [
      { key: { en: 'Summit', om: 'Fiixee', am: 'ጫፍ' }, value: '3,100 m', icon: 'mountain' },
      { key: { en: 'Ascent time', om: 'Yeroo koruu', am: 'የመውጣት ጊዜ' }, value: '2 hr', icon: 'clock' },
    ],
  },
  {
    slug: 'odola-debresina',
    name: { om: 'Odola Debresina', am: 'ደብረ ሲና ደሴት', en: 'Debre Sina Island' },
    alt_names: ['Debre Sina', 'Debresina', 'Tullu Gudo'],
    category: 'island',
    geom: [7.90572, 38.77295],
    woreda: 'ET040707',
    description: {
      en: 'The largest island in Lake Ziway, carrying a monastery whose community claims custody of the Ark during the ninth-century flight from Axum. Forty minutes by boat from Batu.',
      om: 'Odola guddicha Haroo Dambal, mana amantaa kan seenaa dheeraa qabu qabata. Bidiruudhaan daqiiqaa 40.',
      am: 'በዝዋይ ሐይቅ ትልቁ ደሴት፣ ረጅም ታሪክ ያለው ገዳም ይዞ። ከባቱ በጀልባ 40 ደቂቃ።',
    },
    best_season: 'Year-round',
    entrance_fee: 'ETB 100 monastery contribution',
    verification_status: 'field-verified',
    coordinate_confidence: 'GPS',
    status: 'published',
    stats: { photos: 5, comments: 6 },
    images: [img(0, { is_primary: true, seed: 57 }), img(1, { is_primary: true, seed: 73 })],
    attributes: [{ key: { en: 'Crossing', om: 'Ce\u2019umsa', am: 'መሻገሪያ' }, value: '40 min by boat from Batu', icon: 'clock' }],
  },
  {
    slug: 'odola-galilaa',
    name: { om: 'Odola Galilaa', am: 'ገሊላ ደሴት', en: 'Galila Island' },
    alt_names: ['Galila'], category: 'island', geom: [7.92359, 38.75522], woreda: 'ET040707',
    verification_status: 'desk-verified', coordinate_confidence: 'GPS', status: 'published',
    stats: { photos: 2, comments: 1 },
    images: [img(0, { is_primary: true, seed: 65 })],
    description: { en: 'A low green island with a small fishing community on its south beach.' },
    attributes: [],
  },
  {
    slug: 'odolaa-simbirootaa',
    name: { om: 'Odolaa Simbirootaa', am: 'የወፎች ደሴት', en: 'Bird Island' },
    alt_names: ['Bird island', 'Simbirootaa'], category: 'island', geom: [7.93158, 38.75112], woreda: 'ET040707',
    verification_status: 'desk-verified', coordinate_confidence: 'GPS', status: 'published',
    stats: { photos: 3, comments: 2 },
    images: [img(0, { is_primary: true, seed: 79 }), img(1, { is_primary: true, seed: 96 })],
    description: { en: 'A rock stack colonised by pelicans and cormorants — best approached slowly, early.' },
    attributes: [{ key: { en: 'Best time', om: 'Yeroo gaarii', am: 'ጥሩ ሰዓት' }, value: '06:30 – 08:00', icon: 'clock' }],
  },
  {
    slug: 'gaara-gadamootaa',
    name: { om: 'Gaara Gadamootaa', am: 'የጋደሞታ ተራራ', en: 'Mount Gademota' },
    alt_names: ['Gademota', 'Gademotta'], category: 'mountain', geom: [7.94737, 38.65136], woreda: 'ET040707',
    elevation_m: 2100, verification_status: 'desk-verified', coordinate_confidence: 'approximate', status: 'published',
    stats: { photos: 3, comments: 1 },
    images: [img(0, { is_primary: true, seed: 87 })],
    description: { en: 'The ridge west of Ziway — obsidian scatters on the slopes have made it one of the most-studied Middle Stone Age sites in the rift.' },
    attributes: [{ key: { en: 'Archaeology', om: 'Qorannoo durii', am: 'አርኪኦሎጂ' }, value: 'Middle Stone Age obsidian scatters', icon: null }],
  },
  {
    slug: 'liben-lodge',
    name: { om: 'Liben Lodge', am: 'ሊበን ሎጅ', en: 'Liben Lodge' },
    alt_names: ['Liben'], category: 'lodge', geom: [8.10707, 38.79637], woreda: 'ET040706',
    nearest_town: 'Meki', dist_addis_km: 133,
    verification_status: 'field-verified', coordinate_confidence: 'GPS', status: 'published',
    stats: { photos: 6, comments: 8 },
    images: [img(0, { is_primary: true, seed: 99 }), img(1, { is_primary: true, seed: 112 })],
    description: { en: 'Twelve rooms on the Meki road, a courtyard of fever trees, and the last reliable coffee before the lake turn-off.' },
    opening_hours: 'Reception 24 hr',
    contact_phone: '+251 92 118 4460',
    attributes: [
      { key: { en: 'Rooms', om: 'Kutaawwan', am: 'ክፍሎች' }, value: '12', icon: 'bed' },
      { key: { en: 'From', om: 'Irraa', am: 'ጀምሮ' }, value: 'ETB 2,400 / night', icon: null },
    ],
  },
  {
    slug: 'haroo-koka',
    name: { om: 'Haroo Koka', am: 'ኮካ ሐይቅ', en: 'Lake Koka' },
    alt_names: ['Koka', 'Koka reservoir', 'Qooqaa'], category: 'lake', geom: [8.84529, 39.07281], woreda: 'ET040702',
    nearest_town: 'Mojo', dist_addis_km: 76,
    description: {
      en: 'The reservoir behind the 1960 Awash dam — a flooded valley of bays and drowned trees, pelicans on the open water and hippo in the reed arms.',
      om: 'Haroo hidhaa Awaash kan bara 1960 duuba jiru — sulula bishaan guute.',
      am: 'ከ1960ው የአዋሽ ግድብ ጀርባ ያለው ሐይቅ።',
    },
    best_season: 'September – December',
    verification_status: 'desk-verified',
    coordinate_confidence: 'approximate',
    status: 'published',
    stats: { photos: 5, comments: 3 },
    images: [img(0, { is_primary: true, seed: 118 }), img(1, { is_primary: true, seed: 131 })],
    attributes: [{ key: { en: 'Dam completed', om: 'Hidhaan xumurame', am: 'ግድብ ተጠናቀቀ' }, value: '1960', icon: null }],
  },
];

/* Register entries with no coordinates yet — §6. These must still search, list
   and invite a contribution. Hora Hulluuqa is the extreme case: a name, nothing else. */
const noGeom = [
  ['hora-hulluuqa', 'Hora Hulluuqa', null, 'Hora Hulluuqa', null, 'ET040704', 0, 0],
  ['hara-basaqaa', 'Hara Basaqaa', 'ሐይቅ በሰቃ', 'Lake Beseka', 'lake', 'ET040705', 3, 1],
  ['tulluu-fantaallee', 'Tulluu Fantaallee', 'ፈንታሌ ተራራ', 'Mount Fantale', 'mountain', 'ET040705', 2, 2],
  ['gaara-booraa', 'Gaara Booraa', null, 'Mount Bora', 'mountain', 'ET040706', 0, 0],
  ['gaafarsa-kormaa', 'Gaafarsa Kormaa', null, 'Gafarsa Korma', null, 'ET040704', 0, 0],
  ['holqa-maramii-booraa', 'Holqa Maramii Booraa', null, 'Marami Bora Cave', 'cave', 'ET040706', 1, 0],
  ['gaara-gaachanani', 'Gaara Gaachanani', null, 'Mount Gachanani', 'mountain', 'ET040709', 0, 0],
  ['holqa-abbaa-taklee', 'Holqa Abbaa Taklee', null, 'Abba Takle Cave', 'cave', 'ET040703', 1, 1],
  ['holqa-sholaa-manzee', 'Holqa Sholaa Manzee', null, 'Shola Manze Cave', 'cave', 'ET040703', 0, 0],
  ['tulluu-farraa', 'Tulluu Farraa', null, 'Mount Fara', 'mountain', 'ET040704', 0, 0],
  ['hara-qooqaa', 'Hara Qooqaa', null, 'Lake Qoqa', 'lake', 'ET040702', 1, 0],
  ['bosona-sinqee-aayyoo', 'Bosona Sinqee Aayyoo', null, 'Sinqee Aayyoo Forest', 'forest', 'ET040708', 2, 1],
  ['xabala-doonii', 'Xabala Doonii', null, 'Tabala Doni hot spring', 'hot-spring', 'ET040705', 1, 0],
  ['gaara-boosat', 'Gaara Boosat', null, 'Mount Boset', 'mountain', 'ET040704', 0, 0],
  ['holqa-hoomaa-waraabessaa', 'Holqa Hoomaa Waraabessaa', null, 'Hyena Cave', 'cave', 'ET040705', 2, 3],
  ['tulluu-dukkaniitii', 'Tulluu Dukkaniitii', null, 'Mount Dukkanitii', 'mountain', 'ET040704', 0, 0],
];

for (const [slug, om, am, en, category, woreda, photos, comments] of noGeom) {
  sites.push({
    slug, name: { om, am, en }, alt_names: [], category, geom: null,
    woreda, status: 'published', verification_status: 'unverified', coordinate_confidence: 'unknown',
    stats: { photos, comments },
    images: Array.from({ length: photos }, (_, i) => img(i, { is_primary: i < 3, seed: slug.length * 13 + i * 29 })),
    attributes: [],
    description: slug === 'hara-basaqaa'
      ? { en: 'A soda lake that has been growing for forty years, swallowing the old Addis–Awash road. Hot springs feed it from the Fantale side.' }
      : slug === 'holqa-hoomaa-waraabessaa'
        ? { en: 'Hyenas den here through the day and leave at dusk in single file — the walk out is the point.' }
        : null,
  });
}

export const facilities = [
  { slug: 'tokuma-hotel', name: { en: 'Tokuma Hotel', om: 'Hoteela Tokummaa', am: 'ቶኩማ ሆቴል' }, type: 'hotel', geom: [8.78990, 39.09310], woreda: 'ET040701', town: 'Bishoftu', phone: '+251 91 220 7714', near: { 'hara-kiilolee': 1.2 } },
  { slug: 'bishoftu-railway', name: { en: 'Bishoftu Railway Station', om: 'Buufata Baaburaa Bishooftuu', am: 'የቢሾፍቱ ባቡር ጣቢያ' }, type: 'rail', geom: [8.75120, 38.99820], woreda: 'ET040701', town: 'Bishoftu', near: { 'hara-kiilolee': 9.4 } },
  { slug: 'chafe-donsa-bus', name: { en: 'Chafe Donsa Bus Station', om: 'Buufata Konkolaataa Caffee Doonsaa', am: 'የጨፌ ዶንሳ አውቶቡስ ጣቢያ' }, type: 'bus', geom: [8.95410, 39.10240], woreda: 'ET040703', town: 'Chafe Donsa', near: { 'holqa-girmii': 6.8, 'holqa-xaaliyaanii': 5.1 } },
  { slug: 'cbe-chafe-donsa', name: { en: 'Commercial Bank of Ethiopia', om: 'Baankii Daldalaa Itoophiyaa', am: 'የኢትዮጵያ ንግድ ባንክ' }, type: 'bank', geom: [8.95610, 39.10510], woreda: 'ET040703', town: 'Chafe Donsa', near: { 'holqa-girmii': 7.0 } },
  { slug: 'chafe-donsa-health', name: { en: 'Chafe Donsa Health Center', om: 'Buufata Fayyaa Caffee Doonsaa', am: 'የጨፌ ዶንሳ ጤና ጣቢያ' }, type: 'health', geom: [8.95820, 39.09930], woreda: 'ET040703', town: 'Chafe Donsa', phone: '+251 22 337 0044', near: { 'holqa-girmii': 6.4, 'hara-kiilolee': 2.8 } },
  { slug: 'adulala-health', name: { en: 'Adulala Health Center', om: 'Buufata Fayyaa Aduulaalaa', am: 'የአዱላላ ጤና ጣቢያ' }, type: 'health', geom: [8.66200, 39.03700], woreda: 'ET040701', town: 'Adulala', near: { 'holqa-roggee-godeettii': 9.9 } },
  { slug: 'hidi-police', name: { en: 'Hidi Police Station', om: 'Buufata Poolisii Hidii', am: 'የሂዲ ፖሊስ ጣቢያ' }, type: 'police', geom: [8.83100, 39.13900], woreda: 'ET040701', town: 'Hidi', near: { 'hara-kiilolee': 5.6 } },
  { slug: 'kena-grocery', name: { en: 'Kena Grocery', om: 'Suuqii Qeenaa', am: 'ቀና ግሮሰሪ' }, type: 'grocery', geom: [8.80400, 39.09900], woreda: 'ET040701', town: 'Bishoftu', near: { 'hara-kiilolee': 0.9 } },
  { slug: 'geberewoch-grocery', name: { en: 'Geberewoch Grocery', om: 'Suuqii Gabaree', am: 'ገበሬዎች ግሮሰሪ' }, type: 'grocery', geom: [8.94900, 39.11800], woreda: 'ET040703', town: 'Chafe Donsa', near: { 'holqa-girmii': 5.9 } },
];

/* Comment — new entity. author FK → user, site FK, body, created, likes,
   images[], status (visible | removed), removed_reason. */
export const comments = [
  { id: 'c1', site: 'hara-kiilolee', author: { name: 'Marta Alemu', initials: 'MA', home: 'Addis Ababa', contributions: 14 }, created: '3 days ago', likes: 12, liked: false, images: [{ seed: 58 }], status: 'visible',
    body: 'Went down the east path at 6:40 and had the whole rim to myself. The water is warmer than it looks. Take the second turning after the Total station, not the first — the first ends at a private gate.' },
  { id: 'c2', site: 'hara-kiilolee', author: { name: 'Yonas Tesfaye', initials: 'YT', home: 'Bishoftu', contributions: 42 }, created: '1 week ago', likes: 5, liked: false, images: [], status: 'visible',
    body: 'Entrance is 50 birr for foreigners now, not 30. Guides wait at the top gate and 300 birr for two hours was fair.' },
  { id: 'c3', site: 'hara-kiilolee', author: { name: 'Hanna Girma', initials: 'HG', home: 'Adama', contributions: 3 }, created: '2 weeks ago', likes: 2, liked: false, images: [{ seed: 176 }, { seed: 91 }], status: 'visible',
    body: 'Ni bareeda! Bishaan isaa akkaan qulqulluudha. Guyyaa Sanbataa baay\u2019ee namaan guutama, kanaafuu Kamisa dhaqaa.' },
  { id: 'c4', site: 'hara-kiilolee', author: { name: 'removed', initials: '—' }, created: '3 weeks ago', likes: 0, images: [], status: 'removed', removed_reason: 'Removed by a moderator — off-topic advertising.' },
];

/* PhotoSubmission / Suggestion — new entities, each with a pending → approved |
   rejected lifecycle plus a reviewer note. The admin queue below mixes all types. */
export const queue = [
  { id: 'q1', kind: 'photo', site: 'hara-kiilolee', submitted: '2 hours ago', by: { name: 'Hanna Girma', initials: 'HG', contributions: 3, priorApproved: 2 },
    photos: [{ seed: 176, caption: 'Flamingos on the south shore, 6am' }, { seed: 205, caption: 'Rim path' }, { seed: 88, caption: '' }] },
  { id: 'q2', kind: 'place', submitted: '5 hours ago', by: { name: 'Dawit Kebede', initials: 'DK', contributions: 27, priorApproved: 24 },
    place: { name_om: 'Holqa Ciicoo', name_en: 'Chicho Cave', category: 'cave', geom: [8.6820, 39.2410], woreda: 'ET040702', description: 'Small cave about forty minutes above the Mojo road, the entrance faces west. Local name may also be spelled Cicho.', photos: [{ seed: 143 }, { seed: 160 }] } },
  { id: 'q3', kind: 'edit', site: 'hara-kiilolee', submitted: '1 day ago', by: { name: 'Yonas Tesfaye', initials: 'YT', contributions: 42, priorApproved: 39 },
    field: 'entrance_fee', label: 'Entrance fee',
    before: 'ETB 30 (foreign) / ETB 10 (national)',
    after: 'ETB 50 (foreign) / ETB 20 (national)',
    note: 'Prices went up in Tikimt. Receipt photo attached.' },
  { id: 'q4', kind: 'facility', submitted: '1 day ago', by: { name: 'Marta Alemu', initials: 'MA', contributions: 14, priorApproved: 11 },
    place: { name_en: 'Rift Pharmacy', category: 'pharmacy', geom: [8.7930, 39.0940], woreda: 'ET040701', description: 'Open late, on the road up to the crater.' } },
  { id: 'q5', kind: 'flag', site: 'hara-laggaannoo', submitted: '2 days ago', by: { name: 'Auto-flag', initials: '!' },
    comment: { author: 'Anonymous', body: 'Best deals on lake tours call 09xx xxx xxx cheapest price guaranteed!!!', reason: 'Reported as spam by 3 users' } },
  { id: 'q6', kind: 'edit', site: 'tulluu-cuqqaalaa', submitted: '3 days ago', by: { name: 'Sara Bekele', initials: 'SB', contributions: 6, priorApproved: 5 },
    field: 'elevation_m', label: 'Elevation',
    before: '2,900 m', after: '2,989 m', note: 'GPS reading at the monastery gate, averaged over 5 min.' },
];

export const currentUser = { name: 'Marta Alemu', initials: 'MA', home: 'Addis Ababa', joined: 'January 2025', counts: { photos: 9, comments: 14, places: 2 } };

/* ── Stylised vector basemap ──────────────────────────────────────────────
   Hand-drawn geometry in real lat/lon so it swaps for Leaflet/MapLibre tiles
   without re-projection. Lakes are simplified outlines, not survey polygons. */
export const basemap = {
  bounds: { minLat: 7.45, maxLat: 9.10, minLon: 38.45, maxLon: 40.10 },
  lakes: [
    { name: 'Haroo Dambal', en: 'Lake Ziway', ring: [[8.05, 38.75], [8.02, 38.80], [7.98, 38.83], [7.93, 38.84], [7.88, 38.82], [7.84, 38.78], [7.83, 38.73], [7.85, 38.69], [7.89, 38.67], [7.94, 38.66], [7.99, 38.68], [8.03, 38.71]] },
    { name: 'Haroo Koka', en: 'Lake Koka', ring: [[8.48, 39.03], [8.45, 39.07], [8.41, 39.09], [8.38, 39.06], [8.36, 39.02], [8.33, 38.99], [8.34, 38.96], [8.38, 38.95], [8.42, 38.97], [8.45, 38.99]] },
    { name: 'Hara Laggaannoo', en: 'Lake Langano', ring: [[7.70, 38.75], [7.68, 38.81], [7.63, 38.84], [7.58, 38.83], [7.53, 38.79], [7.51, 38.74], [7.55, 38.71], [7.61, 38.71], [7.66, 38.72]] },
    { name: 'Hara Abijaataa', en: 'Lake Abijatta', ring: [[7.70, 38.60], [7.68, 38.64], [7.63, 38.66], [7.58, 38.64], [7.55, 38.60], [7.56, 38.56], [7.61, 38.54], [7.66, 38.56]] },
    { name: 'Hara Basaqaa', en: 'Lake Beseka', ring: [[8.92, 39.85], [8.91, 39.89], [8.87, 39.91], [8.84, 39.88], [8.85, 39.84], [8.89, 39.83]] },
  ],
  rivers: [{ name: 'Awash', line: [[8.90, 38.55], [8.75, 38.70], [8.60, 38.86], [8.48, 38.96], [8.40, 39.02], [8.44, 39.14], [8.58, 39.32], [8.72, 39.52], [8.85, 39.75], [8.96, 40.05]] }],
  roads: [
    { ref: 'A1', line: [[9.05, 38.72], [8.90, 38.82], [8.77, 38.90], [8.75, 38.98], [8.62, 39.06], [8.58, 39.14], [8.54, 39.27]] },
    { ref: 'A1', line: [[8.54, 39.27], [8.62, 39.44], [8.72, 39.58], [8.84, 39.74], [8.94, 39.94]] },
    { ref: 'A7', line: [[8.58, 39.14], [8.42, 39.00], [8.30, 38.94], [8.15, 38.83], [8.02, 38.76], [7.93, 38.72], [7.78, 38.70], [7.62, 38.68], [7.50, 38.62]] },
    { ref: 'R', line: [[8.75, 38.98], [8.82, 39.06], [8.90, 39.09], [8.95, 39.10], [9.02, 39.16]] },
    { ref: 'R', line: [[8.54, 38.89], [8.62, 38.94], [8.70, 38.92], [8.77, 38.90]] },
  ],
  towns: [
    { name: 'Bishoftu', at: [8.75, 38.98], rank: 1 }, { name: 'Adama', at: [8.54, 39.27], rank: 1 },
    { name: 'Mojo', at: [8.58, 39.14], rank: 2 }, { name: 'Batu (Ziway)', at: [7.93, 38.72], rank: 1 },
    { name: 'Meki', at: [8.15, 38.83], rank: 2 }, { name: 'Chafe Donsa', at: [8.95, 39.10], rank: 2 },
    { name: 'Metehara', at: [8.90, 39.92], rank: 2 }, { name: 'Dukem', at: [8.77, 38.90], rank: 3 },
    { name: 'Alem Tena', at: [8.30, 38.94], rank: 3 }, { name: 'Bulbula', at: [7.68, 38.70], rank: 3 },
  ],
  zone: [[9.08, 38.66], [9.06, 39.20], [9.00, 39.70], [8.98, 40.06], [8.62, 40.00], [8.44, 39.62], [8.30, 39.24], [8.14, 39.06], [7.92, 39.00], [7.66, 38.96], [7.47, 38.78], [7.48, 38.52], [7.80, 38.48], [8.20, 38.56], [8.52, 38.60], [8.86, 38.56]],
};

/* UI strings — English, Afaan Oromoo and Amharic are real; the other six ship
   with the switcher and fall back to English until translation lands. */
export const strings = {
  en: {
    search: 'Search places, caves, lakes…', all: 'All', nearby: 'Nearby', photos: 'Photos', comments: 'Comments',
    readMore: 'Read more', readLess: 'Read less', directions: 'Directions', save: 'Save', share: 'Share',
    addPhoto: 'Add a photo', suggestEdit: 'Suggest an edit', openPage: 'Open full page', map: 'Map', cards: 'Cards',
    keyFacts: 'Key facts', filters: 'Filters', woreda: 'Woreda', basemap: 'Basemap', signIn: 'Sign in',
    fieldVerified: 'Field-verified', noLocation: 'No location yet', dropPin: 'Help us find it — drop a pin',
    describePrompt: 'No one has described this place yet. Know it? Tell us.',
    beFirstPhoto: 'No photos yet — be the first.', noResults: 'Nothing matched', places: 'places',
    seeAll: 'See all', complete: 'complete', results: 'results', addPlace: 'Suggest a place',
    nearYou: 'Use my location', tryThese: 'Try one of these', from: 'from', of: 'of',
  },
  om: {
    search: 'Bakkeewwan, holqaa, haroo barbaadi…', all: 'Hunda', nearby: 'Naannoo', photos: 'Suuraawwan', comments: 'Yaadota',
    readMore: 'Dabalata dubbisi', readLess: 'Xiqqeessi', directions: 'Karaa argisiisi', save: 'Olkaa\u2019i', share: 'Qoodi',
    addPhoto: 'Suuraa dabali', suggestEdit: 'Sirreeffama yaadi', openPage: 'Fuula guutuu bani', map: 'Kaartaa', cards: 'Kaardii',
    keyFacts: 'Ragaa ijoo', filters: 'Gingilchaa', woreda: 'Aanaa', basemap: 'Kaartaa bu\u2019uuraa', signIn: 'Seeni',
    fieldVerified: 'Dirreetti mirkanaa\u2019e', noLocation: 'Bakki hin beekamne', dropPin: 'Nu gargaari — tuqaa kaa\u2019i',
    describePrompt: 'Namni tokkollee waa\u2019ee bakka kanaa hin barreessine. Ni beektaa? Nutti himi.',
    beFirstPhoto: 'Suuraan hin jiru — kan jalqabaa ta\u2019i.', noResults: 'Homaa hin argamne', places: 'bakkeewwan',
    seeAll: 'Hunda ilaali', complete: 'guutuu', results: 'bu\u2019aa', addPlace: 'Bakka haaraa yaadi',
    nearYou: 'Bakka koo fayyadami', tryThese: 'Kanneen yaali', from: 'irraa', of: 'kan',
  },
  am: {
    search: 'ቦታዎችን፣ ዋሻዎችን፣ ሐይቆችን ይፈልጉ…', all: 'ሁሉም', nearby: 'አቅራቢያ', photos: 'ፎቶዎች', comments: 'አስተያየቶች',
    readMore: 'ተጨማሪ አንብብ', readLess: 'ቀንስ', directions: 'አቅጣጫ', save: 'አስቀምጥ', share: 'አጋራ',
    addPhoto: 'ፎቶ ጨምር', suggestEdit: 'እርማት አቅርብ', openPage: 'ሙሉ ገጽ ክፈት', map: 'ካርታ', cards: 'ካርዶች',
    keyFacts: 'ዋና መረጃ', filters: 'ማጣሪያ', woreda: 'ወረዳ', basemap: 'መሠረታዊ ካርታ', signIn: 'ግባ',
    fieldVerified: 'በመስክ የተረጋገጠ', noLocation: 'ቦታው አልታወቀም', dropPin: 'እንድናገኘው ያግዙን — ፒን ያኑሩ',
    describePrompt: 'ስለዚህ ቦታ ማንም ገና አልጻፈም። ያውቁታል? ይንገሩን።',
    beFirstPhoto: 'ፎቶ የለም — የመጀመሪያው ይሁኑ።', noResults: 'ምንም አልተገኘም', places: 'ቦታዎች',
    seeAll: 'ሁሉንም ይመልከቱ', complete: 'ተሟልቷል', results: 'ውጤቶች', addPlace: 'ቦታ አቅርብ',
    nearYou: 'የእኔን አካባቢ ተጠቀም', tryThese: 'እነዚህን ይሞክሩ', from: 'ከ', of: 'ከ',
  },
};
