// Crownhold — Centralized Localization System (English & Persian / فارسی)
// Pure ES6+ module. Zero external libraries or fonts.
// Persists preference in localStorage ('crownhold_lang_v1') without touching save-game data.

const LANG_STORAGE_KEY = 'crownhold_lang_v1';
export const SUPPORTED_LANGUAGES = ['en', 'fa'];
export const DEFAULT_LANGUAGE = 'en';

export const translations = {
  en: {
    // Brand & Meta
    appTitle: 'Crownhold',
    appTagline: 'Build Your Kingdom. Defend Your Legacy.',
    appFooter: 'Classic Medieval Real-Time Strategy · Pure Pixel Art',

    // Language Names (native)
    language: 'Language',
    langEn: 'English',
    langFa: 'فارسی',

    // Primary HUD & Navigation
    kingdom: 'Kingdom',
    economy: 'Economy',
    buildings: 'Buildings',
    build: 'Build',
    workers: 'Workers',
    army: 'Army',
    market: 'Market',
    map: 'Map',
    settings: 'Settings',
    resources: 'Resources',
    wood: 'Wood',
    stone: 'Stone',
    gold: 'Gold',
    food: 'Food',
    pop: 'Population',
    speed: 'Speed',
    pause: 'Pause',
    paused: 'Paused',
    resume: 'Resume',
    keep: 'Keep',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    raid: 'Raid',
    wave: 'Wave',
    close: 'Close',
    back: 'Back',
    confirm: 'Confirm',
    cancel: 'Cancel',
    rotate: 'Rotate',
    save: 'Save Game',
    restart: 'Restart',
    mainMenu: 'Main Menu',
    help: 'Field Guide',
    about: 'About',
    open: 'Open',
    on: 'On',
    off: 'Off',
    yes: 'Yes',
    no: 'No',
    none: 'None',
    selected: 'Selected',
    unavailable: 'Unavailable',

    // Contextual Actions
    move: 'Move',
    attack: 'Attack',
    defend: 'Defend',
    patrol: 'Patrol',
    hold: 'Hold',
    stop: 'Stop',
    protectKeep: 'Protect Keep',
    gatherJob: 'Gather / Job',
    repair: 'Repair',
    repairing: 'Repairing',
    repairTool: 'Repair Tool',
    demolish: 'Demolish',
    assignWorker: 'Assign Worker',
    removeWorker: 'Remove Worker',
    recruitWorker: 'Recruit Worker',
    autoRepair: 'Auto-Repair',
    autoRepairOn: 'Auto-Repair: On',
    autoRepairOff: 'Auto-Repair: Off',
    buy: 'Buy',
    sell: 'Sell',
    select: 'Select',
    selectAll: 'Select All',
    selectVisible: 'Select Visible',
    callRaid: 'Call Raid',
    centerKeep: 'Center Keep',
    openMarket: 'Open Market',
    westGate: 'West Gate',
    eastGate: 'East Gate',
    trainUnit: 'Train {name}',
    tradeAction: '{action} {qty} {resource}',
    workersCount: '{cur}/{max} Workers',
    outputRate: 'Output Rate',
    nearbyDeposits: 'Nearby Deposits',
    royalGuardEscort: 'Royal Guard Escort',
    carrying: 'Carrying {amount}',
    populationShort: 'Pop',
    freeWorkers: 'Free Workers',
    employed: 'Employed',
    hauling: 'Hauling',
    buildingRepairing: 'Building / Repairing',
    soldiers: 'Soldiers',
    totalWorkers: 'Total Workers',
    raiders: 'Raiders',
    forest: 'Forest',
    stoneDeposit: 'Stone Deposit',
    goldDeposit: 'Gold Deposit',
    storage: 'Storage',
    tradePrices: 'Market Prices',
    underConstruction: 'Under construction',
    noProductionYet: 'No production buildings yet. Build a Woodcutter\'s Hut, Quarry, Farm, or Gold Mine.',
    economyAlerts: '{count}: {name} — {reason}',
    depositsPreview: '{potential} ({count})',
    depositsLow: 'Low',
    depositsMedium: 'Medium',
    depositsHigh: 'Rich',

    // Categories
    cat_all: 'All',
    cat_residential: 'Residential',
    cat_economy: 'Economy',
    cat_storage: 'Storage',
    cat_trade: 'Trade',
    cat_military: 'Military',

    // Info Modal Stat Labels
    stat_hp: 'HP',
    stat_atk: 'ATK',
    stat_def: 'DEF',
    stat_spd: 'SPD',
    stat_rng: 'RNG',
    stat_cap: 'Cap',
    stat_dmg: 'DMG',
    stat_output: 'Output',
    stat_site: 'Site',
    stat_build: 'Build',
    stat_max: 'Max',
    stat_workers: 'Workers',

    // Resource Descriptions
    resDesc_wood: 'Timber gathered from nearby forests and used for buildings and defenses.',
    resDesc_stone: 'Masonry quarried from rocky deposits for sturdy structures.',
    resDesc_food: 'Rations sustain your people and recruit new workers and soldiers.',
    resDesc_gold: 'Treasury used to recruit troops and trade for supplies.',
    resDesc_pop: 'Houses increase capacity for workers and regular soldiers. Royal Guards are exempt.',

    // Buildings
    bldg_keep_name: 'Keep',
    bldg_keep_desc: 'Royal seat, home for workers & small reserve store.',
    bldg_house_name: 'House',
    bldg_house_desc: '+3 Population capacity for workers & soldiers.',
    bldg_woodcutter_name: "Woodcutter's Hut",
    bldg_woodcutter_desc: 'Fells nearby trees and hauls logs to storage.',
    bldg_woodcutter_req: 'Near trees',
    bldg_woodcutter_prod: '5–12 Wood/min',
    bldg_quarry_name: 'Stone Quarry',
    bldg_quarry_desc: 'Excavates stone blocks from rocky deposits.',
    bldg_quarry_req: 'Near stone deposits',
    bldg_quarry_prod: '4–10 Stone/min',
    bldg_gold_mine_name: 'Gold Mine',
    bldg_gold_mine_desc: 'Mines rare gold-bearing ore veins.',
    bldg_gold_mine_req: 'Near gold deposits',
    bldg_gold_mine_prod: '2–5 Gold/min',
    bldg_farm_name: 'Farm',
    bldg_farm_desc: 'Harvests grain sacks for the Granary.',
    bldg_farm_req: 'Open land',
    bldg_farm_prod: '6–14 Food/min',
    bldg_stockpile_name: 'Stockpile',
    bldg_stockpile_desc: 'Expands Wood and Stone storage capacity.',
    bldg_stockpile_prod: '+500 Wood & Stone cap',
    bldg_granary_name: 'Granary',
    bldg_granary_desc: 'Stores grain and food supplies.',
    bldg_granary_prod: '+500 Food cap',
    bldg_market_name: 'Market',
    bldg_market_desc: 'Trading post for Wood, Stone, Food & Gold.',
    bldg_market_prod: 'Buy & Sell resources',
    bldg_barracks_name: 'Barracks',
    bldg_barracks_desc: 'Trains Swordsmen and Archers.',
    bldg_watchtower_name: 'Watchtower',
    bldg_watchtower_desc: 'Fires arrows at nearby raiders.',
    bldg_wall_name: 'Wall',
    bldg_wall_desc: 'Modular stone barrier that blocks enemies.',

    // Units
    unit_worker_name: 'Worker',
    unit_worker_desc: 'Builds, repairs, gathers, and hauls resources.',
    unit_king_name: 'The King',
    unit_king_desc: 'Sovereign ruler of Crownhold. If the King falls, the kingdom is lost.',
    unit_royal_guard_name: 'Royal Guard',
    unit_royal_guard_desc: 'Elite sworn bodyguard. Protects the King above all else.',
    unit_swordsman_name: 'Swordsman',
    unit_swordsman_desc: 'Shielded melee infantry.',
    unit_elite_swordsman_name: 'Elite Swordsman',
    unit_elite_swordsman_desc: 'Veteran armored swordsman.',
    unit_archer_name: 'Archer',
    unit_archer_desc: 'Ranged bowman with high reach.',
    unit_raider_name: 'Raider',
    unit_raider_desc: 'Invading iron-helmed warrior.',
    unit_raider_archer_name: 'Raider Archer',
    unit_raider_archer_desc: 'Enemy skirmisher with bow.',

    // Resource Nodes
    node_shrub_small: 'Small Shrub',
    node_tree_small: 'Small Tree',
    node_tree_medium: 'Medium Tree',
    node_tree_large: 'Large Tree',
    node_tree_old: 'Dense Old Tree',
    node_rock_small: 'Small Stone Outcrop',
    node_rock_medium: 'Stone Deposit',
    node_rock_large: 'Rich Stone Quarry Vein',
    node_gold_medium: 'Gold Ore Vein',
    node_gold_large: 'Rich Gold Vein',

    // Settings
    set_sfx: 'SFX',
    set_soundOn: 'Sound On',
    set_soundOff: 'Sound Off',
    set_speed: 'Speed',
    set_quality: 'Quality',
    set_scale: 'Scale',
    set_pan: 'Pan',
    set_hints: 'Hints',
    set_hintsOn: 'Hints On',
    set_hintsOff: 'Hints Off',
    set_hi: 'Hi',
    set_med: 'Med',
    set_lo: 'Lo',
    set_tuneDesc: 'Tune display, language, pace, and audio controls.',

    // Modals & Outcomes
    victoryTitle: 'Victory!',
    victoryMsg: 'All raiding waves have been repelled. Crownhold stands strong!',
    keepPlaying: 'Keep Playing',
    playAgain: 'Play Again',
    kingFallenTitle: 'The King Has Fallen!',
    kingFallenMsg: 'Your sovereign fell in battle. Defend the King and rally Crownhold anew.',
    keepFallenTitle: 'Keep Fallen',
    keepFallenMsg: 'Your stone keep was breached by raiders. Rally anew and defend the valley.',
    statWave: 'Wave',
    statRaidersSlain: 'Raiders Slain',
    statBuilt: 'Built',
    statLost: 'Lost',

    // Field Guide
    guideTitle: 'Field Guide',
    guideSubtitle: 'Essential controls for commanding Crownhold.',
    guideMobileLabel: 'Mobile:',
    guideMobileText: 'Drag to pan · Pinch to zoom · Tap resource nodes to inspect reserves · Tap building/worker/soldier to command.',
    guideEconLabel: 'Economy:',
    guideEconText: "Build a Woodcutter's Hut, Quarry, Gold Mine, or Farm; one free worker is auto-assigned and physically gathers & hauls goods to storage.",
    guideRoyalLabel: 'Royal Retinue:',
    guideRoyalText: 'Protect The King! Five Royal Guards escort and defend him automatically. Houses add +3 population capacity each.',
    guideHotkeysLabel: 'Hotkeys:',
    guideHotkeysText: 'B Build · U Army · G Workers · K Kingdom · M Map · O Settings · H Keep · P Pause · Esc Cancel.',

    // Welcome Screen & Setup
    newCampaign: 'New Campaign',
    continueCampaign: 'Continue',
    setupSubtitle: 'Choose your battlefield and the strength of your foes',
    selectBattlefield: 'Select Battlefield',
    enemyDifficulty: 'Enemy Difficulty',
    campaignSummary: 'Campaign Summary',
    environment: 'Environment',
    difficulty: 'Difficulty',
    startingResources: 'Starting Resources',
    initialKeep: 'Initial Keep',
    initialKeepVal: '1 Keep · 1 Small House',
    startingForce: 'Starting Force',
    startingForceVal: '1 King · 5 Royal Guards · {count} Workers (Pop 3 / 3)',
    startCampaign: 'Start Campaign',
    campaignLabel: '{diff} Campaign · {env}',
    kingdomBegins: 'Your Kingdom Begins',
    aboutTitle: 'About Crownhold',
    aboutP1: 'Crownhold is a handcrafted medieval real-time strategy game built in pure HTML5, CSS3, Canvas API, and vanilla JavaScript.',
    aboutP2: 'Command builders who gather materials and construct staged castles, raise swordsmen and archers at the Barracks, defend against escalating raids across three distinct realms, and fortify your kingdom.',
    aboutF1Title: '3 Playable Realms:',
    aboutF1Text: 'Desert Oasis, Frozen Frontier & Highland Fortress',
    aboutF2Title: '3 Difficulty Tiers:',
    aboutF2Text: 'Real enemy stats, wave sizes & raid timing',
    aboutF3Title: 'Save & Continue:',
    aboutF3Text: 'Auto-saves on wave clear + manual save in Pause menu',

    // Maps
    map_desert_name: 'The Scorched Lands',
    map_desert_tagline: 'Sun-Baked Dunes & Hidden Oasis',
    map_desert_env: 'Arid Desert',
    map_desert_desc: 'Golden sands stretch wide around a life-giving oasis. Open flanks invite swift raids across sun-bleached dunes.',
    map_desert_traits: 'Open terrain|Oasis water|Palm groves|Drifting sands',

    map_snow_name: 'The Frozen Frontier',
    map_snow_tagline: 'Glacial Rivers & Frostbound Pines',
    map_snow_env: 'Tundra & Snow',
    map_snow_desc: 'A biting wind sweeps across snowdrifts and cracked ice rivers. Narrow frozen crossings shape every battle.',
    map_snow_traits: 'Frozen rivers|Dense snow pines|Icy rocks|Falling snow',

    map_mountain_name: 'The Highland Fortress',
    map_mountain_tagline: 'Rocky Cliffs & Alpine Valleys',
    map_mountain_env: 'Highland Valley',
    map_mountain_desc: 'Towers of dark granite guard a lush valley floor crossed by mountain streams and winding highland trails.',
    map_mountain_traits: 'Rocky chokepoints|Alpine streams|Pine valleys|Drifting clouds',

    // Difficulties
    diff_easy_name: 'Easy',
    diff_easy_sub: 'Peaceful Beginnings',
    diff_easy_desc: 'Smaller raiding parties, longer pauses between waves, and softer enemy strikes for relaxed building.',
    diff_easy_traits: 'Smaller waves|Longer prep time|Weaker enemies',

    diff_normal_name: 'Normal',
    diff_normal_sub: 'Kingdom at War',
    diff_normal_desc: 'A balanced medieval siege with steady raid pacing and fair, tactical resistance.',
    diff_normal_traits: 'Balanced waves|Standard timing|Classic challenge',

    diff_hard_name: 'Hard',
    diff_hard_sub: 'Ruthless Conquerors',
    diff_hard_desc: 'Relentless war parties arrive sooner with tougher, faster, and deadlier raiders.',
    diff_hard_traits: 'Larger waves|Shorter prep time|Aggressive foes',

    // Per-minute suffix
    perMinShort: '/m',
    perMin: '/min',
    secShort: 's',
    wavePrefix: 'W',

    // Worker / Soldier States
    status_idle: 'Idle',
    status_moving: 'Moving',
    status_gathering: 'Gathering',
    status_returning: 'Returning',
    status_transporting: 'Hauling',
    status_constructing: 'Building',
    status_repairing: 'Repairing',
    status_attacking: 'Attacking',
    status_defending: 'Defending',
    status_patrolling: 'Patrolling',
    status_holding: 'Holding',
    status_escorting: 'Escorting',
    status_working: 'Working',
  },

  fa: {
    // Brand & Meta
    appTitle: 'کرون‌هولد',
    appTagline: 'پادشاهی خود را بسازید. از میراث خود دفاع کنید.',
    appFooter: 'استراتژی هم‌زمان کلاسیک قرون وسطی · پیکسلی خالص',

    // Language Names (native)
    language: 'زبان',
    langEn: 'English',
    langFa: 'فارسی',

    // Primary HUD & Navigation
    kingdom: 'پادشاهی',
    economy: 'اقتصاد',
    buildings: 'ساختمان‌ها',
    build: 'ساخت‌وساز',
    workers: 'کارگران',
    army: 'ارتش',
    market: 'بازار',
    map: 'نقشه',
    settings: 'تنظیمات',
    resources: 'منابع',
    wood: 'چوب',
    stone: 'سنگ',
    gold: 'طلا',
    food: 'غذا',
    pop: 'جمعیت',
    speed: 'سرعت',
    pause: 'توقف',
    paused: 'متوقف',
    resume: 'ادامه',
    keep: 'قلعه اصلی',
    zoomIn: 'بزرگ‌نمایی',
    zoomOut: 'کوچک‌نمایی',
    raid: 'یورش',
    wave: 'موج',
    close: 'بستن',
    back: 'بازگشت',
    confirm: 'تأیید',
    cancel: 'لغو',
    rotate: 'چرخش',
    save: 'ذخیره بازی',
    restart: 'شروع مجدد',
    mainMenu: 'منوی اصلی',
    help: 'راهنما',
    about: 'درباره بازی',
    open: 'باز کردن',
    on: 'روشن',
    off: 'خاموش',
    yes: 'بله',
    no: 'خیر',
    none: 'هیچ',
    selected: 'انتخاب‌شده',
    unavailable: 'در دسترس نیست',

    // Contextual Actions
    move: 'حرکت',
    attack: 'حمله',
    defend: 'دفاع',
    patrol: 'گشت‌زنی',
    hold: 'توقف در موضع',
    stop: 'توقف',
    protectKeep: 'محافظت از قلعه',
    gatherJob: 'جمع‌آوری / کار',
    repair: 'تعمیر',
    repairing: 'در حال تعمیر',
    repairTool: 'ابزار تعمیر',
    demolish: 'تخریب',
    assignWorker: 'گماردن کارگر',
    removeWorker: 'برداشتن کارگر',
    recruitWorker: 'استخدام کارگر',
    autoRepair: 'تعمیر خودکار',
    autoRepairOn: 'تعمیر خودکار: روشن',
    autoRepairOff: 'تعمیر خودکار: خاموش',
    buy: 'خرید',
    sell: 'فروش',
    select: 'انتخاب',
    selectAll: 'انتخاب همه',
    selectVisible: 'انتخاب دیده‌شده‌ها',
    callRaid: 'آغاز فوری یورش',
    centerKeep: 'مرکز قلعه',
    openMarket: 'گشودن بازار',
    westGate: 'دروازه غربی',
    eastGate: 'دروازه شرقی',
    trainUnit: 'آموزش {name}',
    tradeAction: '{action} {qty} {resource}',
    workersCount: '{cur}/{max} کارگر',
    outputRate: 'نرخ تولید',
    nearbyDeposits: 'ذخایر نزدیک',
    royalGuardEscort: 'محافظان سلطنتی',
    carrying: 'در حال حمل {amount}',
    populationShort: 'جمعیت',
    freeWorkers: 'کارگران آزاد',
    employed: 'مشغول به کار',
    hauling: 'حمل بار',
    buildingRepairing: 'ساخت / تعمیر',
    soldiers: 'سربازان',
    totalWorkers: 'کل کارگران',
    raiders: 'مهاجمان',
    forest: 'جنگل',
    stoneDeposit: 'معدن سنگ',
    goldDeposit: 'رگه طلا',
    storage: 'انبار',
    tradePrices: 'قیمت‌های بازار',
    underConstruction: 'در حال ساخت',
    noProductionYet: 'هنوز ساختمان تولیدی ندارید. کلبه هیزم‌شکن، معدن سنگ، مزرعه یا معدن طلا بسازید.',
    economyAlerts: '{count}: {name} — {reason}',
    depositsPreview: '{potential} ({count})',
    depositsLow: 'کم',
    depositsMedium: 'متوسط',
    depositsHigh: 'غنی',

    // Categories
    cat_all: 'همه',
    cat_residential: 'مسکونی',
    cat_economy: 'اقتصادی',
    cat_storage: 'انبارداری',
    cat_trade: 'تجارت',
    cat_military: 'نظامی',

    // Info Modal Stat Labels
    stat_hp: 'سلامتی',
    stat_atk: 'حمله',
    stat_def: 'دفاع',
    stat_spd: 'سرعت',
    stat_rng: 'برد',
    stat_cap: 'ظرفیت',
    stat_dmg: 'آسیب',
    stat_output: 'تولید',
    stat_site: 'محل',
    stat_build: 'زمان ساخت',
    stat_max: 'حداکثر',
    stat_workers: 'کارگران',

    // Resource Descriptions
    resDesc_wood: 'چوبی که از جنگل‌های اطراف جمع‌آوری شده و برای ساخت‌وساز و دفاع استفاده می‌شود.',
    resDesc_stone: 'سنگ استخراج‌شده از معادن برای سازه‌های مستحکم و دیوارها.',
    resDesc_food: 'آذوقه‌ای که مردم را تغذیه می‌کند و برای استخدام کارگران و سربازان لازم است.',
    resDesc_gold: 'خزانه‌ای برای آموزش نیروهای نظامی و دادوستد منابع.',
    resDesc_pop: 'خانه‌ها ظرفیت جمعیت کارگران و سربازان را افزایش می‌دهند. گارد سلطنتی معاف است.',

    // Buildings
    bldg_keep_name: 'قلعه اصلی',
    bldg_keep_desc: 'مقر سلطنتی، خانه کارگران و انبار کوچک اولیه.',
    bldg_house_name: 'خانه',
    bldg_house_desc: '+۳ ظرفیت جمعیت برای کارگران و سربازان.',
    bldg_woodcutter_name: 'کلبه هیزم‌شکن',
    bldg_woodcutter_desc: 'درختان نزدیک را قطع کرده و چوب را به انبار می‌برد.',
    bldg_woodcutter_req: 'نزدیک درختان',
    bldg_woodcutter_prod: '۵–۱۲ چوب/دقیقه',
    bldg_quarry_name: 'معدن سنگ',
    bldg_quarry_desc: 'بلوک‌های سنگی را از صخره‌های نزدیک استخراج می‌کند.',
    bldg_quarry_req: 'نزدیک ذخایر سنگ',
    bldg_quarry_prod: '۴–۱۰ سنگ/دقیقه',
    bldg_gold_mine_name: 'معدن طلا',
    bldg_gold_mine_desc: 'رگه‌های کمیاب سنگ معدن طلا را استخراج می‌کند.',
    bldg_gold_mine_req: 'نزدیک ذخایر طلا',
    bldg_gold_mine_prod: '۲–۵ طلا/دقیقه',
    bldg_farm_name: 'مزرعه',
    bldg_farm_desc: 'کیسه‌های گندم و غذا را برای انبار غله برداشت می‌کند.',
    bldg_farm_req: 'زمین باز',
    bldg_farm_prod: '۶–۱۴ غذا/دقیقه',
    bldg_stockpile_name: 'انبار چوب و سنگ',
    bldg_stockpile_desc: 'ظرفیت نگهداری چوب و سنگ را افزایش می‌دهد.',
    bldg_stockpile_prod: '+۵۰۰ ظرفیت چوب و سنگ',
    bldg_granary_name: 'انبار غله',
    bldg_granary_desc: 'غلات و ذخایر غذایی پادشاهی را نگهداری می‌کند.',
    bldg_granary_prod: '+۵۰۰ ظرفیت غذا',
    bldg_market_name: 'بازار',
    bldg_market_desc: 'مرکز خرید و فروش چوب، سنگ، غذا و طلا.',
    bldg_market_prod: 'خرید و فروش منابع',
    bldg_barracks_name: 'سربازخانه',
    bldg_barracks_desc: 'شمشیرزنان و کمانداران را آموزش می‌دهد.',
    bldg_watchtower_name: 'برج دیده‌بانی',
    bldg_watchtower_desc: 'به سوی مهاجمان نزدیک تیر پرتاب می‌کند.',
    bldg_wall_name: 'دیوار',
    bldg_wall_desc: 'مانع سنگی ماژولار برای متوقف کردن دشمنان.',

    // Units
    unit_worker_name: 'کارگر',
    unit_worker_desc: 'می‌سازد، تعمیر می‌کند، منابع جمع‌آوری کرده و حمل می‌کند.',
    unit_king_name: 'پادشاه',
    unit_king_desc: 'فرمانروای کرون‌هولد. اگر پادشاه سقوط کند، پادشاهی از دست می‌رود.',
    unit_royal_guard_name: 'گارد سلطنتی',
    unit_royal_guard_desc: 'محافظان ویژه و سوگندخورده. بیش از هر چیز از پادشاه دفاع می‌کنند.',
    unit_swordsman_name: 'شمشیرزن',
    unit_swordsman_desc: 'پیاده‌نظام نزدیک‌رزم سپردار.',
    unit_elite_swordsman_name: 'شمشیرزن نخبه',
    unit_elite_swordsman_desc: 'شمشیرزن زره‌پوش و کهنه‌کار.',
    unit_archer_name: 'کماندار',
    unit_archer_desc: 'تیرانداز دوربرد با برد بالا.',
    unit_raider_name: 'مهاجم',
    unit_raider_desc: 'جنگجوی مهاجم با کلاهخود آهنی.',
    unit_raider_archer_name: 'کماندار مهاجم',
    unit_raider_archer_desc: 'تیرانداز دشمن مسلح به کمان.',

    // Resource Nodes
    node_shrub_small: 'بوته کوچک',
    node_tree_small: 'درخت کوچک',
    node_tree_medium: 'درخت متوسط',
    node_tree_large: 'درخت بزرگ',
    node_tree_old: 'درخت کهنسال انبوه',
    node_rock_small: 'تکه سنگ کوچک',
    node_rock_medium: 'ذخیره سنگ',
    node_rock_large: 'رگه غنی معدن سنگ',
    node_gold_medium: 'رگه سنگ طلا',
    node_gold_large: 'رگه غنی طلا',

    // Settings
    set_sfx: 'جلوه‌های صوتی',
    set_soundOn: 'صدا روشن',
    set_soundOff: 'صدا خاموش',
    set_speed: 'سرعت',
    set_quality: 'کیفیت',
    set_scale: 'مقیاس',
    set_pan: 'حرکت دوربین',
    set_hints: 'راهنماها',
    set_hintsOn: 'راهنماها روشن',
    set_hintsOff: 'راهنماها خاموش',
    set_hi: 'بالا',
    set_med: 'متوسط',
    set_lo: 'سریع',
    set_tuneDesc: 'تنظیم نمایش، زبان، سرعت و صدا.',

    // Modals & Outcomes
    victoryTitle: 'پیروزی!',
    victoryMsg: 'تمام موج‌های یورش دفع شدند. کرون‌هولد استوار ایستاده است!',
    keepPlaying: 'ادامه بازی',
    playAgain: 'بازی دوباره',
    kingFallenTitle: 'پادشاه سقوط کرد!',
    kingFallenMsg: 'فرمانروای شما در نبرد افتاد. دوباره صف‌آرایی کنید و از پادشاه دفاع کنید.',
    keepFallenTitle: 'قلعه سقوط کرد',
    keepFallenMsg: 'قلعه سنگی شما به دست مهاجمان سقوط کرد. دوباره برخیزید و از دره دفاع کنید.',
    statWave: 'موج',
    statRaidersSlain: 'مهاجمان کشته‌شده',
    statBuilt: 'ساخته‌شده',
    statLost: 'تلفات',

    // Field Guide
    guideTitle: 'راهنمای نبرد',
    guideSubtitle: 'کنترل‌های ضروری برای فرماندهی کرون‌هولد.',
    guideMobileLabel: 'موبایل:',
    guideMobileText: 'برای حرکت بکشید · با دو انگشت بزرگ‌نمایی کنید · روی منابع بزنید تا ذخیره را ببینید · روی ساختمان، کارگر یا سرباز بزنید تا دستور دهید.',
    guideEconLabel: 'اقتصاد:',
    guideEconText: 'کلبه هیزم‌شکن، معدن سنگ، معدن طلا یا مزرعه بسازید؛ یک کارگر آزاد خودکار اختصاص یافته و منابع را به انبار حمل می‌کند.',
    guideRoyalLabel: 'همراهان سلطنتی:',
    guideRoyalText: 'از پادشاه محافظت کنید! پنج گارد سلطنتی خودکار از او دفاع می‌کنند. هر خانه +۳ ظرفیت جمعیت می‌دهد.',
    guideHotkeysLabel: 'میانبرها:',
    guideHotkeysText: 'B ساخت · U ارتش · G کارگران · K پادشاهی · M نقشه · O تنظیمات · H قلعه · P توقف · Esc لغو.',

    // Welcome Screen & Setup
    newCampaign: 'کارزار جدید',
    continueCampaign: 'ادامه بازی',
    setupSubtitle: 'میدان نبرد و قدرت دشمنان خود را انتخاب کنید',
    selectBattlefield: 'انتخاب میدان نبرد',
    enemyDifficulty: 'درجه سختی دشمن',
    campaignSummary: 'خلاصه کارزار',
    environment: 'اقلیم',
    difficulty: 'سختی',
    startingResources: 'منابع اولیه',
    initialKeep: 'ساختمان اولیه',
    initialKeepVal: '۱ قلعه اصلی · ۱ خانه کوچک',
    startingForce: 'نیروهای اولیه',
    startingForceVal: '۱ پادشاه · ۵ گارد سلطنتی · {count} کارگر (جمعیت 3 / 3)',
    startCampaign: 'آغاز کارزار',
    campaignLabel: 'کارزار {diff} · {env}',
    kingdomBegins: 'پادشاهی شما آغاز می‌شود',
    aboutTitle: 'درباره کرون‌هولد',
    aboutP1: 'کرون‌هولد یک بازی استراتژی هم‌زمان قرون وسطایی دست‌ساز است که تنها با HTML5، CSS3، Canvas و جاوااسکریپت خالص ساخته شده است.',
    aboutP2: 'کارگرانی که منابع را جمع‌آوری کرده و قلعه‌ها را مرحله‌به‌مرحله می‌سازند فرماندهی کنید، شمشیرزنان و کمانداران را آموزش دهید و در سه سرزمین متفاوت از پادشاهی دفاع کنید.',
    aboutF1Title: '۳ سرزمین قابل بازی:',
    aboutF1Text: 'سرزمین‌های سوخته، مرزهای یخ‌زده و دژ کوهستانی',
    aboutF2Title: '۳ سطح سختی:',
    aboutF2Text: 'آمار واقعی دشمن، اندازه موج‌ها و زمان‌بندی یورش‌ها',
    aboutF3Title: 'ذخیره و ادامه:',
    aboutF3Text: 'ذخیره خودکار پس از هر موج + ذخیره دستی در منوی توقف',

    // Maps
    map_desert_name: 'سرزمین‌های سوخته',
    map_desert_tagline: 'تپه‌های آفتاب‌سوخته و واحه پنهان',
    map_desert_env: 'بیابان خشک',
    map_desert_desc: 'شن‌های طلایی پیرامون یک واحه زندگی‌بخش گسترده‌اند. کناره‌های باز امکان یورش‌های سریع را فراهم می‌کند.',
    map_desert_traits: 'زمین باز|آب واحه|نخلستان|شن‌های روان',

    map_snow_name: 'مرزهای یخ‌زده',
    map_snow_tagline: 'رودخانه‌های یخچالی و کاج‌های برفی',
    map_snow_env: 'توندرا و برف',
    map_snow_desc: 'باد سرد برف‌ها و رودهای یخ‌زده را درمی‌نوردد. گذرگاه‌های باریک یخی شکل نبرد را تعیین می‌کنند.',
    map_snow_traits: 'رودهای یخ‌زده|کاج‌های برفی|صخره‌های یخی|بارش برف',

    map_mountain_name: 'دژ کوهستانی',
    map_mountain_tagline: 'صخره‌های سنگی و دره‌های آلپی',
    map_mountain_env: 'دره کوهستانی',
    map_mountain_desc: 'برج‌های گرانیتی تیره از دره‌ای سرسبز با جویبارهای کوهستانی و مسیرهای پرپیچ‌وخم محافظت می‌کنند.',
    map_mountain_traits: 'تنگه‌های سنگی|جویبار آلپی|دره کاج‌ها|ابرهای روان',

    // Difficulties
    diff_easy_name: 'آسان',
    diff_easy_sub: 'آغازی آرام',
    diff_easy_desc: 'گروه‌های مهاجم کوچک‌تر، فاصله بیشتر میان موج‌ها و ضربات ملایم‌تر دشمن برای ساخت‌وساز آسوده‌تر.',
    diff_easy_traits: 'موج‌های کوچک‌تر|زمان آماده‌سازی بیشتر|دشمنان ضعیف‌تر',

    diff_normal_name: 'عادی',
    diff_normal_sub: 'پادشاهی در جنگ',
    diff_normal_desc: 'محاصره متعادل قرون وسطایی با ریتم منظم یورش‌ها و مقاومت تاکتیکی منصفانه.',
    diff_normal_traits: 'موج‌های متعادل|زمان‌بندی استاندارد|چالش کلاسیک',

    diff_hard_name: 'سخت',
    diff_hard_sub: 'فاتحان بی‌رحم',
    diff_hard_desc: 'دسته‌های جنگی بی‌امان زودتر می‌رسند و مهاجمان سرسخت‌تر، سریع‌تر و مرگبارترند.',
    diff_hard_traits: 'موج‌های بزرگ‌تر|زمان آماده‌سازی کمتر|دشمنان تهاجمی',

    // Per-minute suffix
    perMinShort: '/د',
    perMin: '/دقیقه',
    secShort: 'ث',
    wavePrefix: 'م',

    // Worker / Soldier States
    status_idle: 'بیکار',
    status_moving: 'در حال حرکت',
    status_gathering: 'در حال جمع‌آوری',
    status_returning: 'در حال بازگشت',
    status_transporting: 'در حال حمل',
    status_constructing: 'در حال ساخت',
    status_repairing: 'در حال تعمیر',
    status_attacking: 'در حال حمله',
    status_defending: 'در حال دفاع',
    status_patrolling: 'در حال گشت‌زنی',
    status_holding: 'در موضع',
    status_escorting: 'همراهی پادشاه',
    status_working: 'در حال کار',
  },
};

// Pattern-based translator for engine-emitted messages, reasons, and economy warnings
// Keeps simulation & save data strictly language-independent.
const DYNAMIC_EXACT_FA = {
  'Building is not ready.': 'ساختمان آماده نیست.',
  'Not a production workplace.': 'این ساختمان یک کارگاه تولیدی نیست.',
  'Workplace is full.': 'ظرفیت این کارگاه تکمیل است.',
  'No available workers.': 'کارگر آزادی در دسترس نیست.',
  'No workers assigned.': 'هیچ کارگری به این ساختمان گماشته نشده است.',
  'Worker not found.': 'کارگر پیدا نشد.',
  'Under construction': 'در حال ساخت',
  'No assigned workers': 'بدون کارگر',
  'Storage full': 'انبار پر است',
  'Invalid trade selection.': 'انتخاب معامله نامعتبر است.',
  'Build a Market first.': 'ابتدا یک بازار بسازید.',
  'Gold treasury is full.': 'خزانه طلا پر است.',
  'Insufficient gold.': 'طلای کافی ندارید.',
  'Invalid building': 'ساختمان نامعتبر',
  'Outside kingdom map': 'خارج از محدوده نقشه',
  'Cannot build on water': 'ساخت‌وساز روی آب ممکن نیست',
  'Blocked by trees': 'مسدود توسط درختان',
  'Blocked by stone': 'مسدود توسط سنگ',
  'Blocked by gold vein': 'مسدود توسط رگه طلا',
  'Tile occupied': 'این خانه اشغال شده است',
  'Not enough resources': 'منابع کافی نیست',
  'Kingdom saved.': 'پادشاهی ذخیره شد.',
  'Unable to save game.': 'ذخیره بازی ممکن نشد.',
  'Save data could not be loaded.': 'بارگذاری فایل ذخیره ممکن نشد.',
  'No active construction or repair jobs.': 'هیچ کار ساخت یا تعمیر فعالی وجود ندارد.',
  'No active construction site.': 'هیچ کارگاه ساخت فعالی وجود ندارد.',
  'All buildings intact.': 'همه ساختمان‌ها سالم هستند.',
  'No matching soldiers available.': 'سرباز مناسبی در دسترس نیست.',
  'Select a damaged building to repair.': 'یک ساختمان آسیب‌دیده را برای تعمیر انتخاب کنید.',
  'Moved to nearest reachable ground.': 'به نزدیک‌ترین نقطه قابل دسترس منتقل شد.',
  'Destination unreachable.': 'مقصد قابل دسترسی نیست.',
  'Tap passable land to move.': 'برای حرکت روی زمین قابل عبور بزنید.',
  'Select soldiers first to order an attack.': 'ابتدا سربازان را برای دستور حمله انتخاب کنید.',
  'No nearby trees': 'درختی در نزدیکی نیست',
  'No nearby stone deposits': 'سنگ در نزدیکی نیست',
  'No nearby gold deposits': 'طلا در نزدیکی نیست',
  'Good': 'خوب',
  'Low': 'کم',
  'Medium': 'متوسط',
  'Rich': 'غنی',
  'Depleted': 'تخلیه‌شده',
  'Pending': 'در انتظار',
  'Ready': 'آماده',
  'None': 'هیچ',
  'N/A': '—',
};

let currentLang = loadStoredLanguage();

function loadStoredLanguage() {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_STORAGE_KEY) : null;
    if (saved && SUPPORTED_LANGUAGES.includes(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_LANGUAGE;
}

export function getLanguage() {
  return currentLang;
}

export function isRTL() {
  return currentLang === 'fa';
}

export function applyDocumentDirection() {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.lang = currentLang;
  html.dir = currentLang === 'fa' ? 'rtl' : 'ltr';
  if (document.body) {
    document.body.classList.toggle('is-rtl', currentLang === 'fa');
  }
}

export function setLanguage(lang) {
  const next = SUPPORTED_LANGUAGES.includes(lang) ? lang : DEFAULT_LANGUAGE;
  currentLang = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    }
  } catch {
    // Ignore storage errors
  }
  applyDocumentDirection();
  return currentLang;
}

export function t(key, vars = null) {
  const dict = translations[currentLang] || translations.en;
  let str = dict[key];
  if (str === undefined) str = translations.en[key];
  if (str === undefined) return key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

export function getBuildingName(id, fallback = '') {
  const key = `bldg_${id}_name`;
  const val = t(key);
  return val === key ? (fallback || id) : val;
}

export function getBuildingDesc(id, fallback = '') {
  const key = `bldg_${id}_desc`;
  const val = t(key);
  return val === key ? fallback : val;
}

export function getBuildingReq(id, fallback = '') {
  const key = `bldg_${id}_req`;
  const val = t(key);
  return val === key ? fallback : val;
}

export function getBuildingProd(id, fallback = '') {
  const key = `bldg_${id}_prod`;
  const val = t(key);
  return val === key ? fallback : val;
}

export function getUnitName(id, fallback = '') {
  const key = `unit_${id}_name`;
  const val = t(key);
  return val === key ? (fallback || id) : val;
}

export function getUnitDesc(id, fallback = '') {
  const key = `unit_${id}_desc`;
  const val = t(key);
  return val === key ? fallback : val;
}

export function getResourceName(key) {
  const k = String(key || '').toLowerCase();
  if (['wood', 'stone', 'food', 'gold', 'pop'].includes(k)) return t(k);
  return key;
}

export function getNodeName(id, fallback = '') {
  const key = `node_${id}`;
  const val = t(key);
  return val === key ? (fallback || id) : val;
}

export function getMapLoc(id, fallbackDef = {}) {
  const traitsStr = t(`map_${id}_traits`);
  return {
    name: t(`map_${id}_name`) !== `map_${id}_name` ? t(`map_${id}_name`) : fallbackDef.name || id,
    tagline: t(`map_${id}_tagline`) !== `map_${id}_tagline` ? t(`map_${id}_tagline`) : fallbackDef.tagline || '',
    environment: t(`map_${id}_env`) !== `map_${id}_env` ? t(`map_${id}_env`) : fallbackDef.environment || '',
    description: t(`map_${id}_desc`) !== `map_${id}_desc` ? t(`map_${id}_desc`) : fallbackDef.description || '',
    traits: traitsStr !== `map_${id}_traits` ? traitsStr.split('|') : fallbackDef.traits || [],
  };
}

export function getDiffLoc(id, fallbackDef = {}) {
  const traitsStr = t(`diff_${id}_traits`);
  return {
    name: t(`diff_${id}_name`) !== `diff_${id}_name` ? t(`diff_${id}_name`) : fallbackDef.name || id,
    subtitle: t(`diff_${id}_sub`) !== `diff_${id}_sub` ? t(`diff_${id}_sub`) : fallbackDef.subtitle || '',
    description: t(`diff_${id}_desc`) !== `diff_${id}_desc` ? t(`diff_${id}_desc`) : fallbackDef.description || '',
    traits: traitsStr !== `diff_${id}_traits` ? traitsStr.split('|') : fallbackDef.traits || [],
  };
}

export function getStatusLabel(rawStatus) {
  if (!rawStatus) return '';
  const norm = String(rawStatus).toLowerCase().trim();
  const keyMap = {
    idle: 'status_idle',
    free: 'status_idle',
    available: 'status_idle',
    moving: 'status_moving',
    walking: 'status_moving',
    gathering: 'status_gathering',
    chopping: 'status_gathering',
    mining: 'status_gathering',
    harvesting: 'status_gathering',
    returning: 'status_returning',
    hauling: 'status_transporting',
    transporting: 'status_transporting',
    delivering: 'status_transporting',
    constructing: 'status_constructing',
    building: 'status_constructing',
    repairing: 'status_repairing',
    attacking: 'status_attacking',
    defending: 'status_defending',
    patrolling: 'status_patrolling',
    holding: 'status_holding',
    escorting: 'status_escorting',
    working: 'status_working',
  };
  const k = keyMap[norm];
  return k ? t(k) : rawStatus;
}

export function translateDynamicText(text) {
  if (!text || currentLang === 'en') return text;
  const s = String(text).trim();
  if (DYNAMIC_EXACT_FA[s]) return DYNAMIC_EXACT_FA[s];

  let m;
  if ((m = s.match(/^Game speed:\s*(.+)$/i))) return `سرعت بازی: ${m[1]}`;
  if ((m = s.match(/^Wave (\d+) cleared! \+(\d+) Gold$/i))) return `موج ${m[1]} پاکسازی شد! +${m[2]} طلا`;
  if ((m = s.match(/^Not enough (.+)!$/i))) {
    const items = m[1].split(/\s+or\s+/i).map((r) => getResourceName(r.trim())).join(' یا ');
    return `${items} کافی نیست!`;
  }
  if ((m = s.match(/^Must be placed near (.+)$/i))) {
    const target = m[1].toLowerCase().includes('tree') ? 'درختان'
      : m[1].toLowerCase().includes('stone') ? 'ذخایر سنگ'
      : m[1].toLowerCase().includes('gold') ? 'ذخایر طلا'
      : m[1];
    return `باید نزدیک ${target} قرار گیرد`;
  }
  if ((m = s.match(/^Need (\d+) Gold\.$/i))) return `به ${m[1]} طلا نیاز دارید.`;
  if ((m = s.match(/^Need (\d+) free (\w+) storage\.$/i))) return `به ${m[1]} فضای خالی ${getResourceName(m[2])} نیاز است.`;
  if ((m = s.match(/^Not enough (\w+) in storage\.$/i))) return `${getResourceName(m[1])} کافی در انبار نیست.`;
  if ((m = s.match(/^Insufficient (\w+)\.$/i))) return `${getResourceName(m[1])} کافی نیست.`;
  if ((m = s.match(/^Bought (\d+) (\w+) for (\d+) Gold\.$/i))) return `${m[1]} ${getResourceName(m[2])} به قیمت ${m[3]} طلا خریداری شد.`;
  if ((m = s.match(/^Sold (\d+) (\w+) for (\d+) Gold\.$/i))) return `${m[1]} ${getResourceName(m[2])} به قیمت ${m[3]} طلا فروخته شد.`;
  if ((m = s.match(/^(\d+) soldiers? holding position\.$/i))) return `${m[1]} سرباز در موضع مستقر شدند.`;
  if ((m = s.match(/^(\d+) soldiers? defending position\.$/i))) return `${m[1]} سرباز در حال دفاع از موضع هستند.`;
  if ((m = s.match(/^(.+) construction started\.$/i))) return `ساخت ${m[1]} آغاز شد.`;
  if ((m = s.match(/^(.+) assigned to (.+)\.$/i))) return `${m[1]} به ${m[2]} گماشته شد.`;
  if ((m = s.match(/^(.+) sent to repair (.+)\.$/i))) return `${m[1]} برای تعمیر ${m[2]} اعزام شد.`;
  if ((m = s.match(/^(.+) released to Keep\.$/i))) return `${m[1]} به قلعه بازگشت.`;
  if ((m = s.match(/^(.+) task cancelled\.$/i))) return `مأموریت ${m[1]} لغو شد.`;
  if ((m = s.match(/^Resumed (.+) \(Wave (\d+)\)\.$/i))) return `ادامه ${m[1]} (موج ${m[2]}).`;

  return text;
}

export function applyStaticTranslations() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-i18n-tooltip]').forEach((el) => {
    const key = el.getAttribute('data-i18n-tooltip');
    const txt = t(key);
    el.setAttribute('data-tooltip', txt);
    el.setAttribute('aria-label', txt);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  });
  document.title = currentLang === 'fa'
    ? 'کرون‌هولد — استراتژی پیکسلی قرون وسطی'
    : 'Crownhold — Pixel Medieval Strategy';
}
