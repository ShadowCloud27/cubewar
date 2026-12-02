// CubeMind AI Concept Dictionary for CubeWar
// Server-side only, no LLM key required
// Enhanced with fuzzy matching, bigram support, and dynamic learning

// ===== CATEGORIES WITH BASE COSTS (10-290 Küp clamped, rounded to 5) =====
const CATEGORIES = {
  melee: { base: 60, behavior: "melee", glow: 0xff5555 },
  air: { base: 15, behavior: "ranged", glow: 0x88ccff },
  water: { base: 15, behavior: "ranged", glow: 0x55aaff },
  earth: { base: 20, behavior: "melee", glow: 0x8b572a },
  fireball: { base: 30, behavior: "explosive", glow: 0xff5555 },
  explosive: { base: 130, behavior: "explosive", glow: 0xff5555 },
  frostbite: { base: 25, behavior: "control", glow: 0x88ccff },
  lightning: { base: 30, behavior: "strike", glow: 0x9b59b6 },
  ice2: { base: 25, behavior: "control", glow: 0x88ccff },
  poison2: { base: 25, behavior: "damage-over-time", glow: 0x8b572a },
  sound: { base: 10, behavior: "support", glow: 0xffffff },
  magic: { base: 35, behavior: "spell", glow: 0x9b59b6 },
  cyber2: { base: 20, behavior: "tech", glow: 0xffd93d },
  virus: { base: 15, behavior: "damage", glow: 0x8b572a },
  dimensions: { base: 20, behavior: "utility", glow: 0x9b59b6 },
  temporal2: { base: 15, behavior: "utility", glow: 0x9b59b6 },
  force: { base: 25, behavior: "impact", glow: 0xffd93d },
  heat: { base: 15, behavior: "damage", glow: 0xff5555 },
  cold2: { base: 20, behavior: "control", glow: 0x88ccff },
  light2: { base: 10, behavior: "glow", glow: 0xffd700 },
  weather: { base: 15, behavior: "environment", glow: 0x88ccff },
  shadow: { base: 10, behavior: "stealth", glow: 0x2c3e50 },
  darkness: { base: 10, behavior: "stealth", glow: 0x1a1a1a },
  light: { base: 10, behavior: "glow", glow: 0xffd700 },
  music: { base: 15, behavior: "support", glow: 0xffe5b4 },
  voice: { base: 10, behavior: "support", glow: 0xffe5b4 },
  noise: { base: 5, behavior: "ambient", glow: 0x7f8c8d },
  quiet: { base: 5, behavior: "ambient", glow: 0xecf0f1 },
  loud: { base: 20, behavior: "impact", glow: 0xff5555 },
  weapon: { base: 40, behavior: "ranged", glow: 0xd35400 },
  sword: { base: 30, behavior: "melee", glow: 0xc0392b },
  axe: { base: 35, behavior: "melee", glow: 0xc0392b },
  spear: { base: 30, behavior: "melee", glow: 0xc0392b },
  bow: { base: 30, behavior: "ranged", glow: 0xc0392b },
  dagger: { base: 20, behavior: "melee", glow: 0xc0392b },
  shield: { base: 25, behavior: "defense", glow: 0x3498db },
  armor: { base: 30, behavior: "defense", glow: 0x3498db },
  helmet: { base: 15, behavior: "defense", glow: 0x3498db },
  monster: { base: 80, behavior: "enemy", glow: 0xe74c3c },
  dragon: { base: 120, behavior: "boss", glow: 0xe74c3c },
  wolf: { base: 70, behavior: "enemy", glow: 0xe74c3c },
  zombie: { base: 30, behavior: "enemy", glow: 0xe74c3c },
  skeleton: { base: 25, behavior: "enemy", glow: 0xe74c3c },
  ghost: { base: 30, behavior: "ghost", glow: 0x9b59b6 },
  spirit: { base: 20, behavior: "support", glow: 0x9b59b6 },
  demon: { base: 50, behavior: "boss", glow: 0xe74c3c },
  angel: { base: 50, behavior: "support", glow: 0x2ecc71 },
  fairy: { base: 20, behavior: "support", glow: 0x2ecc71 },
  cyber: { base: 25, behavior: "tech", glow: 0xffd93d },
  virus2: { base: 20, behavior: "damage", glow: 0x8b572a },
  vehicle: { base: 40, behavior: "ranged", glow: 0xd35400 },
  food: { base: 15, behavior: "consumable", glow: 0x84c7c4 },
  // Hayvanlar silah değil, yanında savaşan evcil hayvan (yoldaş).
  animal: { base: 60, behavior: "companion", glow: 0x84c7c4 },
  nature: { base: 20, behavior: "environment", glow: 0x84c7c4 },
  element: { base: 20, behavior: "elemental", glow: 0x9b59b6 },
  time: { base: 10, behavior: "utility", glow: 0x9b59b6 },
  space: { base: 20, behavior: "utility", glow: 0x9b59b6 },
  color: { base: 10, behavior: "utility", glow: 0x9b59b6 },
  shape: { base: 10, behavior: "utility", glow: 0x9b59b6 },
  military: { base: 45, behavior: "ranged", glow: 0xd35400 },
  police: { base: 40, behavior: "ranged", glow: 0xd35400 },
  firefighter: { base: 35, behavior: "support", glow: 0xc0392b },
  medic: { base: 30, behavior: "support", glow: 0x2ecc71 },
  teacher: { base: 15, behavior: "support", glow: 0x9b59b6 },
  artist: { base: 20, behavior: "creative", glow: 0x9b59b6 },
  athlete: { base: 20, behavior: "sport", glow: 0x3498db },
  musician: { base: 15, behavior: "creative", glow: 0x9b59b6 },
  writer: { base: 15, behavior: "creative", glow: 0x9b59b6 },
  chef: { base: 15, behavior: "creative", glow: 0x84c7c4 },
  dancer: { base: 15, behavior: "creative", glow: 0x9b59b6 },
  science: { base: 30, behavior: "research", glow: 0x9b59b6 },
  technology: { base: 30, behavior: "tech", glow: 0xffd93d },
  gaming: { base: 20, behavior: "entertainment", glow: 0x9b59b6 },
  programming: { base: 25, behavior: "tech", glow: 0xffd93d },
  internet: { base: 15, behavior: "connectivity", glow: 0x9b59b6 },
  security: { base: 25, behavior: "protection", glow: 0xff5555 },
  design: { base: 20, behavior: "creative", glow: 0x9b59b6 },
  architecture: { base: 30, behavior: "structure", glow: 0x9b59b6 },
  art: { base: 20, behavior: "creative", glow: 0x9b59b6 },
  history: { base: 15, behavior: "knowledge", glow: 0x9b59b6 },
  geography: { base: 15, behavior: "knowledge", glow: 0x9b59b6 },
  philosophy: { base: 20, behavior: "thought", glow: 0x9b59b6 },
  religion: { base: 20, behavior: "faith", glow: 0x9b59b6 },
  mythology: { base: 25, behavior: "legend", glow: 0x9b59b6 },
  literature: { base: 20, behavior: "story", glow: 0x9b59b6 },
  poetry: { base: 15, behavior: "verse", glow: 0x9b59b6 },
  drama: { base: 20, behavior: "performance", glow: 0x9b59b6 },
  comedy: { base: 15, behavior: "humor", glow: 0x9b59b6 },
  tragedy: { base: 20, behavior: "drama", glow: 0x9b59b6 },
  travel: { base: 25, behavior: "journey", glow: 0x9b59b6 },
  hotel: { base: 20, behavior: "accommodation", glow: 0x9b59b6 },
  restaurant: { base: 20, behavior: "dining", glow: 0x9b59b6 },
  coffee: { base: 10, behavior: "stimulant", glow: 0xffd700 },
  tea: { base: 10, behavior: "stimulant", glow: 0xffd700 },
  beer: { base: 15, behavior: "drink", glow: 0x9b59b6 },
  wine: { base: 20, behavior: "drink", glow: 0x9b59b6 },
  cocktail: { base: 20, behavior: "drink", glow: 0x9b59b6 },
  spirit2: { base: 25, behavior: "drink", glow: 0x9b59b6 },
  military2: { base: 50, behavior: "ranged", glow: 0xd35400 },
  police2: { base: 45, behavior: "ranged", glow: 0xd35400 },
  fire2: { base: 35, behavior: "damage", glow: 0xff5555 },
  medical2: { base: 30, behavior: "support", glow: 0x2ecc71 },
  science2: { base: 35, behavior: "research", glow: 0x9b59b6 },
  technology2: { base: 35, behavior: "tech", glow: 0xffd93d },
  gaming2: { base: 25, behavior: "entertainment", glow: 0x9b59b6 },
  programming2: { base: 30, behavior: "tech", glow: 0xffd93d },
  internet2: { base: 20, behavior: "connectivity", glow: 0x9b59b6 },
  security2: { base: 30, behavior: "protection", glow: 0xff5555 },
  design2: { base: 25, behavior: "creative", glow: 0x9b59b6 },
  art2: { base: 25, behavior: "creative", glow: 0x9b59b6 },
  sports: { base: 25, behavior: "sport", glow: 0x3498db },
  racing: { base: 30, behavior: "racing", glow: 0xf1c40f },
  mountain: { base: 30, behavior: "terrain", glow: 0x9b59b6 },
  beach: { base: 15, behavior: "terrain", glow: 0x9b59b6 },
  desert: { base: 20, behavior: "terrain", glow: 0x9b59b6 },
  forest: { base: 25, behavior: "terrain", glow: 0x84c7c4 },
  river: { base: 15, behavior: "terrain", glow: 0x9b59b6 },
  // Anime karakterleri: yanında savaşan refakatçi
  anime: { base: 55, behavior: "companion", glow: 0xfd79a8 },
  // Dev yaratık / dinozor refakatçisi
  pet: { base: 85, behavior: "companion", glow: 0x6ee7a8 },
  // Ek refakatçi/types kompanyon tipleri
  companion: { base: 30, behavior: "companion", glow: 0x84c7c4 },
  robot: { base: 70, behavior: "companion", glow: 0xf1c40f },
  lion: { base: 75, behavior: "companion", glow: 0xffa726 },
  // YENI NESIL ALETLER
  throwable: { base: 45, behavior: "throwable", glow: 0x9b59b6 },
  tool: { base: 35, behavior: "melee", glow: 0xd35400 },
  utility2: { base: 40, behavior: "utility", glow: 0x7f9bbc },
  // Companion category for animal summons/pets
  companion: { base: 30, behavior: "companion", glow: 0x84c7c4 },
  // Aladdin'in sihirli lambasi: cin cagirir
  genie: { base: 95, behavior: "companion", glow: 0xffc94d },

  // ===== YENI NESIL KATEGORILER =====
  // Binilebilir: uzerine binilen canli/arac, seninle savasir
  rideable: { base: 90, behavior: "companion", glow: 0xd9a441 },
  // Giyilebilir: zirh, kask, bot, pelerin -> kalkan etkisi
  wearable: { base: 40, behavior: "defense", glow: 0x3498db },
  // Surulebilir: arac benzeri, ates ederken hareket
  drivable: { base: 85, behavior: "ranged", glow: 0xf1c40f },
  // Koyulabilir: yere konan taret, duvar, tuzak
  placeable: { base: 45, behavior: "ranged", glow: 0x7f9bbc },
  // Basılabilir: buton, kaldirac, tuzak tetigi -> destek etkisi
  pressable: { base: 20, behavior: "support", glow: 0x6ee7a8 },
  // Konulabilir/yerlestirilebilir buyuk yapi
  deployable: { base: 60, behavior: "defense", glow: 0x9b59b6 },
  // Tuketilebilir: iksir, yemek, sifa
  consumable2: { base: 15, behavior: "support", glow: 0x84c7c4 },
  // Cagirma: buyuk yaratik cagirir
  summon: { base: 100, behavior: "companion", glow: 0xb06bff },
  // Tek kullanımlık tüketilebilir (iksir, ilaç): kullanınca envanterden düşer.
  consumable: { base: 25, behavior: "consumable", glow: 0x6ee7a8 },
  // Mermi paketi: kullanınca 3'lü seri atış yapar ve tükenir.
  ammo: { base: 18, behavior: "consumable", glow: 0xffcf5c },
  // ---- v1.9.9: yeni nesil kategoriler ----
  sniper: { base: 120, behavior: "ranged", glow: 0x9fe7ff },
  shotgun: { base: 90, behavior: "ranged", glow: 0xffb347 },
  minigun: { base: 150, behavior: "ranged", glow: 0xff6b6b },
  launcher: { base: 170, behavior: "explosive", glow: 0xff8a3d },
  grenade: { base: 45, behavior: "throwable", glow: 0xffcf5c },
  flashbang: { base: 35, behavior: "throwable", glow: 0xffffff },
  turret: { base: 140, behavior: "companion", glow: 0x35d0ff },
  drone: { base: 110, behavior: "companion", glow: 0x6ee7a8 },
  energyShield: { base: 80, behavior: "defense", glow: 0x3498db },
  boomerang: { base: 50, behavior: "throwable", glow: 0xd9a441 },
  hammer: { base: 70, behavior: "melee", glow: 0x9aa7b8 },
  crossbow: { base: 95, behavior: "ranged", glow: 0xb06bff },
  // Yapi: duvar, kopru, kule
  structure: { base: 55, behavior: "defense", glow: 0x9aa7b8 },
  // Alet/cihaz: kanca, radar, kalkan ureteci
  gadget: { base: 35, behavior: "utility", glow: 0x35d0ff },
  // Tuzak: mayin, diken, ag
  trap: { base: 40, behavior: "explosive", glow: 0xff8a3d },
  // Paten/bot kaymasi gibi hareket aleti
  mobility: { base: 30, behavior: "utility", glow: 0x6ee7a8 },
  // Firlatilabilir buyuk nesne (kaya, varil, araba)
  hurl: { base: 50, behavior: "throwable", glow: 0x8b572a }
};

// ===== EXPANDED CONCEPTS DICTIONARY =====
// Core concepts matching against keys (Japanese/Turkish normalized)
// Keys are normalized: ı→i, İ→i, ' removed, NFD diacritics removed

const CONCEPTS = [
  // Melee category - foundational weapons
  { cats: "melee", keys: ["zeka", "knife", "blade", "axe", "hammer", "spear", "energy sword", "katana", "dagger", "scythe", "gauntlet", "tomahawk", "machete", "sword", "blade", "cutlass", "rapier", "estoc", "triceratops", "flail", "morning star", "nun chucks", "katar", "kirpan", "chain and sickle", "energy whip", "monomolecular whip", "chainsaw", "viking axe", "sais", "katar", "blade", "edge", "slash", "stab", "thrust", "parry", "riposte", "disarm", "deflect", "counter", "combo", "finish move", "finishers", "finishing move", "ultimate slash", "ultimate stab", "heavy attack", "light attack", "power attack", "weak point", "critical hit", "critical", "crit", "headshot", "neckshot", "bodyshot", "weakspot"] },
  { cats: "melee", keys: ["energy katana", "plasma sword", "plasma", "vibroblade", "monomolecular edge", "monomolecular kama", "mono molecular", "vibroedge", "hyperblade", "neural blade", "psychoblade", "spirit blade", "phantom blade", "spirit slash", "soul cutter", "spirit sword", "ghost blade", "shadow blade", "dark blade", "void blade", "void edge", "dimensional blade", "reality blade", "concept blade", "idea blade", "thought blade", "mind blade"] },
  { cats: "melee", keys: ["bastard sword", "hand-and-a-half sword", "two-handed sword", "claymore", "great sword", "greatsword", "two-hand sword", "zwei händer", "grete sword", "hyperbolic sword", "ultra sword", "mega sword", "excalibur", "king arthur", "excalibur sword", "north star", "imperial gold", "golden sword", "gold blade", "golden katan", "golden blade", "golden edge", "golden point"] },
  { cats: "melee", keys: ["werewolf claw", "lycan claw", "werewolf paw", "lycan paw", "beast claw", "claw", "beast", "monster claw", "dragon claw", "dragon claw", "wyvern claw", "wyvern claw", "drake claw", "drake claw", "wyrm claw", "wyrm claw", "serpent", "snake", "snake", "serpent", "serpent", "serpent claw"] },
  { cats: "melee", keys: ["vampiric touch", "vampiric grip", "vampiric embrace", "vampiric fist", "vampire claw", "vampiric", "blood drain", "blood steal", "life steal", "life drain", "siphon life", "energy steal", "essence steal", "soul steal", "essence drain", "vampiric touch", "sanguine", "sanguine blade", "blood moon", "night prowler", "night"] },
  // Basic elements
  { cats: "air", keys: ["wind", "breeze", "gale", "zephyr", "hurricane", "tornado", "mist", "steam", "vapor", "smoke"] },
  { cats: "water", keys: ["river", "ocean", "lake", "stream", "waterfall", "rain", "flood", "tide", "wave", "droplet"] },
  { cats: "earth", keys: ["mountain", "hill", "valley", "soil", "dirt", "rock", "mount", "cliff", "canyon", "cave"] },
  { cats: "fireball", keys: ["fireball", "flameball", "inferno", "blaze", "wildfire", "conflagration", "combustion", "pyro", "magma", "lava"] },
  { cats: "explosive", keys: ["bazooka", "rocket", "grenade", "dynamite", "c4", "tnt", "explosion", "detonation"] },
  { cats: "frostbite", keys: ["frostbite", "frost", "freeze", "icebrand", "glacier", "permafrost", "chill", "arctic", "snow", "blizzard"] },
  { cats: "lightning", keys: ["lightning", "thunder", "storm", "thunderbolt", "stormcloud", "strike", "discharge", "flash", "bolt", "thundershower"] },
  { cats: "ice2", keys: ["ice2", "glacier2", "arctic2", "snow2", "hail2", "icicle2", "permafrost2", "freeze2", "cold2", "cool2"] },
  { cats: "poison2", keys: ["poison2", "toxin2", "venom2", "pollution2", "contamination2", "pollutant2", "venomous2", "toxic2", "hazard2", "danger2"] },
  { cats: "sound", keys: ["sound", "noise", "volume", "quiet", "loud", "silence", "music", "tone", "frequency", "pitch"] },
  { cats: "magic", keys: ["magic", "spell", "cast", "ritual", "enchant", "curse", "bless", "hex", "ward", "rune"] },
  { cats: "cyber2", keys: ["cyber2", "net", "web", "data", "code", "hack", "cybersecurity", "firewall2", "encryption", "server"] },
  { cats: "virus", keys: ["virus", "malware", "worm", "trojan", "spyware", "ransomware", "phishing", "scam", "breach", "hack"] },
  { cats: "dimensions", keys: ["dimensions", "universe", "reality", "multiverse", "parallel", "quantum", "string", "brane", "cosmos", "void"] },
  { cats: "temporal2", keys: ["temporal2", "time", "past", "future", "present", "eternity", "moment", "epoch", "age", "era"] },
  { cats: "force", keys: ["force", "power", "energy", "strength", "might", "might2", "violence", "attack", "strike", "impact"] },
  { cats: "heat", keys: ["heat", "temperature", "warm", "hot", "boiling", "scalding", "fever", "thermal", "heatwave", "thermal"] },
  { cats: "cold2", keys: ["cold2", "freezing", "freeze2", "ice2", "frost2", "arctic2", "arctic", "snow2", "blizzard2", "chill2"] },
  { cats: "light2", keys: ["light2", "glow2", "shine2", "glimmer2", "flash2", "flare2", "blaze2", "combustion2", "ignite2", "spark2"] },
  // ANIME CHARACTERS - key names for recognition
  // These are the most recognizable anime protagonists and their signature abilities
  { cats: "anime", keys: ["naruto", "uzumaki", "shadow clone", "rasengan", "senjutsu", "sage mode"] },
  { cats: "anime", keys: ["emon", "sharingan", "mangekyou", "rinnegan", "susanoo"] },
  { cats: "anime", keys: ["luffy", "gum gum", "gear 4", "lastik adam"] },
  { cats: "anime", keys: ["zoro", "roronoa", "three sword style"] },
  { cats: "anime", keys: ["eren", "titan", "attack"] },
  { cats: "anime", keys: ["levi", "cleaning", "squad", "captain"] },
  { cats: "anime", keys: ["goku", "super sayan", "spirit bomb"] },
  { cats: "anime", keys: ["ichigo", "zanpakuto", "bankai"] },
  { cats: "anime", keys: ["asuna", "sword art online", "kirito"] },
  { cats: "anime", keys: ["sasuke", "itachi", "mikasa", "sanji", "killua", "gon"] },
  // Dinozor / dev yaratık refakatçileri
  // trex yazınca T-Rex kompanyonu çıkar (kılıç çıkmasın)
  { cats: "pet", keys: ["trex", "t rex", "tyrannosaurus", "tyrannosaur", "dinozor", "dino", "raptor", "velociraptor", "godzilla", "dinosour"] },
  { cats: "pet", keys: ["robot", "mecha", "cyborg", "android"] },
  { cats: "pet", keys: ["aslan", "lion", "tiger", "big cat", "kavgalı aslan"] },
  { cats: "anime", keys: ["light yagami", "death note", "shinigami"] },
  { cats: "anime", keys: ["saber", "excalibur", "king arthur"] },
  { cats: "anime", keys: ["tanjirou", "nezuko", "demon", "nichirin", "kill", "hashira"] },
  { cats: "anime", keys: ["deku", "one for all", "orangutan", "detroit smash", "motorcyle", "character design"] },
  { cats: "anime", keys: ["lingering", "giyu", "water breathing", "flower"] },
  { cats: "anime", keys: ["yonko", "blackbeard", "whitebeard", "ace", "hinata", "sakura"] },
  // COMPANION ANIMALS - key names for recognition
  // These are recognizable animals/pets that function as companions
  { cats: "companion", keys: ["aslan", "aslan kavgalı", "lion", "tiger", "leopard", "kavgalı aslan", "kopek", "hund", "dog", "horse", "at", "atlı"] },
  // Tek kullanımlık malzemeler: mermi seri atış yapar, iksir tek seferlik iyileştirir.
  { cats: "ammo", keys: ["mermi", "kursun", "bullet", "ammo", "sarjor", "magazine", "top mermisi", "fisek", "ok demeti"] },
  { cats: "consumable", keys: ["iksir", "ilac", "potion", "tek kullanimlik", "sifa paketi", "medkit", "enerji icecegi"] },
  // ---- v1.9.9: yeni nesil kategori anahtarları ----
  { cats: "sniper", keys: ["sniper", "keskin nisanci", "durbunlu", "durbunlu tufek", "awp", "50 kalibre"] },
  { cats: "shotgun", keys: ["pompali", "shotgun", "sacma", "av tufegi", "cift namlu"] },
  { cats: "minigun", keys: ["minigun", "gatling", "makineli tufek"] },
  { cats: "launcher", keys: ["roketatar", "bazuka", "rpg", "fuzeatar", "granat atar", "bomba atar"] },
  { cats: "grenade", keys: ["el bombasi", "granat", "grenade"] },
  { cats: "flashbang", keys: ["flashbang", "flas bombasi", "sis bombasi", "sok bombasi"] },
  { cats: "turret", keys: ["taret", "turret", "savunma kulesi", "otomatik kule"] },
  { cats: "drone", keys: ["drone", "dron", "iha", "ucan robot", "saldiri dronu"] },
  { cats: "energyShield", keys: ["enerji kalkani", "kalkan ureteci", "enerji bariyeri", "force field"] },
  { cats: "boomerang", keys: ["bumerang", "boomerang"] },
  { cats: "hammer", keys: ["cekic", "balyoz", "hammer", "savas cekici"] },
  { cats: "crossbow", keys: ["arbalet", "crossbow", "tatar yayi"] },
  // ---- TURKCE KAVRAMLAR (Turkce karakter yazmadan, norm() sadelestirir) ----
  { cats: "melee", keys: ["kilic", "bicak", "balta", "mizrak", "sopa", "hancer", "pala", "kama", "tirpan", "teber", "kilici"] },
  { cats: "weapon", keys: ["tabanca", "tufek", "silah", "pompali", "makineli", "av tufegi", "revolver", "top tufegi"] },
  { cats: "explosive", keys: ["bomba", "el bombasi", "roket", "bazuka", "mayin", "dinamit", "patlayici", "hava roketi"] },
  { cats: "fireball", keys: ["ates", "ates topu", "alev", "yangin", "atesli", "ates puskurten"] },
  { cats: "frostbite", keys: ["buz", "kar topu", "dondurucu", "buzul", "buzlanma", "kar firtinasi"] },
  { cats: "lightning", keys: ["simsek", "yildirim", "elektrik", "firtina", "simsek cakmasi", "yildirim cakmasi"] },
  { cats: "water", keys: ["su topu", "okyanus", "nehir", "gol", "sel", "dalga", "deniz", "su baskini"] },
  { cats: "air", keys: ["ruzgar", "kasirga", "hortum", "hava akimi", "siklon"] },
  { cats: "earth", keys: ["tas", "kaya", "toprak", "dag", "magara", "kum", "kaya parcasi"] },
  { cats: "monster", keys: ["canavar", "zombi", "iskelet", "dev", "troll", "ork", "goblin", "ucube", "gulyabani"] },
  { cats: "dragon", keys: ["ejderha", "ejder", "ejderhasi"] },
  { cats: "shield", keys: ["kalkan", "zirh", "kask", "siper", "koruyucu kalkan"] },
  { cats: "medic", keys: ["sifa", "ilac", "iyilestirme", "sifa otu", "doktor cantasi", "saglik"] },
  { cats: "vehicle", keys: ["araba", "ucak", "tank", "motorsiklet", "gemi", "helikopter", "arac", "jet"] },
  { cats: "food", keys: ["ekmek", "elma", "pizza", "hamburger", "yemek", "meyve", "dondurma", "pasta"] },
  { cats: "magic", keys: ["buyu", "sihir", "asa", "buyucu", "tilsim", "buyulu"] },
  { cats: "cyber2", keys: ["robot", "bilgisayar", "lazer", "drone", "yapay zeka", "lazer silahi", "lazer kilici"] },
  { cats: "animal", keys: ["kaplan", "kurt", "ayi", "kartal", "yilan", "kedi", "fil", "maymun", "timsah", "dinozor", "balik", "kus", "koyun", "inek", "tavsan", "bocek", "kopek", "zurafa", "penguen", "baykus", "horoz", "tavuk", "geyik", "domuz", "fare", "kurbaga", "yunus", "balina", "orumcek", "akrep", "kaplumbaga", "panda", "koala", "sincap", "kelebek", "ari", "aslan", "leopar", "ceylan", "midilli", "at", "ordek", "guvercin", "papagan", "kertenkele", "kartal"] },
  // ---- YENI ALETLER / FIRLATILABILIRLER ----
  { cats: "throwable", keys: ["ender incisi", "ender pearl", "ender gozu", "inci", "boncuk", "teleport incisi", "isinlanma incisi", "portal incisi", "firlatma incisi"] },
  // ===== BINILEBILIR =====
  { cats: "rideable", keys: ["binek", "binilebilir", "at", "horse", "binek ati", "savas ati", "binilebilir ejder", "rideable", "mount", "binek dinozor", "binek kurt", "binek aslan", "ucan binek", "ata binme", "binmek"] },
  // ===== GIYILEBILIR =====
  { cats: "wearable", keys: ["giyilebilir", "giy", "wearable", "zirh", "armor", "kask", "helmet", "bot", "pelerin", "cape", "eldiven", "glove", "gogusluk", "chestplate", "pantolon", "tulum", "elbise", "kiyafet", "kostum", "maske", "gozluk", "sirt cantasi", "jetpack", "yelek"] },
  // ===== SURULEBILIR =====
  { cats: "drivable", keys: ["surulebilir", "sur", "drivable", "surulen", "araba surme", "arac kullan", "kamyon", "kamyonet", "tir", "otobus", "minibus", "jipe", "jeep", "atv", "karting", "formula", "yaris arabasi", "traktor", "buldozer", "forklift", "scooter", "paten", "kaykay", "hoverboard", "ucan araba", "uzay gemisi"] },
  // ===== KOYULABILIR =====
  { cats: "placeable", keys: ["koyulabilir", "koy", "yerlestir", "placeable", "taret", "turret", "kule", "duvar", "bariyer", "kalkan duvari", "mayin", "tuzak kur", "kamp atesi", "sancak", "bayrak dik", "sandik", "kasa", "jenerator"] },
  // ===== BASILABILIR =====
  { cats: "pressable", keys: ["basilabilir", "bas", "buton", "button", "kaldirac", "lever", "siviç", "switch", "tetik", "panel", "konsol", "terminal", "dugme", "pedal", "klakson"] },
  // ===== TUZAK / YAPI / CIHAZ / HAREKET / FIRLATMA =====
  { cats: "trap", keys: ["tuzak", "kapan", "diken tuzagi", "ag", "net tuzagi", "cukur tuzagi", "elektrik tuzagi", "buz tuzagi", "ates tuzagi", "bear trap"] },
  { cats: "structure", keys: ["yapi", "bina", "ev", "kale", "kopru", "merdiven", "iskele", "kule insa", "siginak", "baraka", "depo", "fabrika", "piramit", "heykel"] },
  { cats: "gadget", keys: ["cihaz", "gadget", "radar", "sonar", "dedektor", "termal kamera", "drone", "kamera", "sensor", "alarm", "jammer", "sinyal bozucu"] },
  { cats: "mobility", keys: ["paten", "kaykay", "zipla botu", "spring boots", "itici", "thruster", "sirt jeti", "jetpack", "paraşüt", "parasut", "yelken kanat", "wingsuit", "halat", "zip line"] },
  { cats: "hurl", keys: ["firlatilabilir kaya", "kaya firlat", "varil firlat", "araba firlat", "agir nesne", "hurl", "catapult", "mancinik", "trebuchet"] },
  { cats: "consumable2", keys: ["iksir", "potion", "sifa iksiri", "enerji icecegi", "yemek", "sosisli", "donut", "kahve", "redbull", "enerji", "kudret lokumu", "lokum", "macun"] },
  { cats: "summon", keys: ["cagir", "summon", "cagirma", "ruh cagir", "ordu cagir", "iskelet ordusu", "ejderha cagir", "cin cagir", "tanri cagir", "meteor cagir"] },
  // Yeni silah kategorileri
  { cats: "weapon", keys: ["minigun", "gatling", "cakıl tüfeği", "rapid fire", "assault rifle"] },
  { cats: "weapon", keys: ["lion weapon", "aslan atan silah", "tiger weapon", "aslan ateş", "big cat weapon", "aslan atan", "aslan firlatan", "aslan topu", "aslan tufegi", "aslan ates eden silah"] },
  { cats: "weapon", keys: ["minigun", "minigun", "cakıl gun", "continuous fire"] },
  { cats: "weapon", keys: ["teleport gun", "teleport tabancasi", "teleport pistol", "isinlanma tabancasi", "isinlanma silahi", "isin tabancasi", "portal tabancasi", "portal gun", "warp gun", "warp tabancasi", "isik hizi tabancasi", "boyutlar arasi tabanca"] },
  { cats: "genie", keys: ["aladdin", "aleaddin", "alaaddin", "aladdinin sihirli lambasi", "sihirli lamba", "sihirli lambasi", "cin lambasi", "magic lamp", "genie lamp", "genie", "lamba", "cin"] },
  { cats: "throwable", keys: ["bumerang", "boomerang", "firlatma bicagi", "atilir bicak", "kartal pencesi"] },
  { cats: "throwable", keys: ["kanca", "kanca tabancasi", "grappling hook", "grapple", "zipkin kancasi", "cekip cekme"] },
  { cats: "throwable", keys: ["kar topu", "kartopu", "su balonu", "boya bombasi", "cam topu"] },
  { cats: "tool", keys: ["kazma", "pickaxe", "cekic", "matkap", "orak", "kurek", "balik oltasi", "pense", "tornavida", "ingiliz anahtari", "kup kirici"] },
  { cats: "shield", keys: ["kalkan", "zirh", "kask", "enerji kalkani", "buyu kalkani", "kalkan duvari", "koruyucu baloncuk"] },
  { cats: "dimensions", keys: ["kara delik", "karadelik", "uzay", "galaksi", "yildiz", "gezegen", "kuantum", "paralel evren", "portal", "solucan deligi"] },
  { cats: "temporal2", keys: ["zaman", "zaman makinesi", "gecmis", "gelecek", "sonsuzluk", "kronometre"] },
  { cats: "weather", keys: ["hava durumu", "kasirga", "tornado", "deprem", "volkan", "tsunami"] },
  // Sozluk disi her istek asagidaki CubeMind motorunda metinden turetilir (sinirsiz)
];

// ===== CUBEMIND MOTORU =====
// Kelime skorlama + kombinasyon + serbest metin uretimi.
// Uzun aciklamalar (10.000+ kelime) kirpilmadan analiz edilir.
// Sozlukte eslesme yoksa metnin kendisinden tutarli bir esya turetilir.
const MAX_ANALYZE = 200000;

function norm(value) {
  return String(value || "")
    .toLocaleLowerCase("tr")
    .replaceAll("ı", "i")
    .replaceAll("İ", "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("tr")
    .replace(/['’`"]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const KEY_CACHE = new Map();
function normKey(key) {
  if (!KEY_CACHE.has(key)) KEY_CACHE.set(key, norm(key));
  return KEY_CACHE.get(key);
}

function scoreConcept(concept, text, padded, textWords) {
  let best = 0;
  let bestKey = "";
  for (const raw of concept.keys || []) {
    const k = normKey(raw);
    if (!k) continue;
    let s = 0;
    if (k === text) s = 130 + k.length;
    else if (padded.includes(" " + k + " ")) s = 90 + Math.min(30, k.length);
    else if (k.length >= 4 && (text.startsWith(k) || text.endsWith(k))) s = 60 + k.length;
    else if (k.length >= 5 && text.includes(k)) s = 32 + Math.min(20, k.length);
    // Turkce ekler: "tankı" -> "tank", "kılıcı" -> "kilic"
    else if (k.length >= 4 && textWords.some((w) => w.startsWith(k))) s = 50 + k.length;
    if (s > best) {
      best = s;
      bestKey = k;
    }
  }
  return best ? { cat: concept.cats, score: best, key: bestKey } : null;
}

function findHits(text) {
  const t = norm(text);
  if (!t) return [];
  const padded = " " + t + " ";
  const textWords = t.split(" ");
  const perCat = new Map();
  for (const concept of CONCEPTS) {
    const hit = scoreConcept(concept, t, padded, textWords);
    if (!hit) continue;
    const cur = perCat.get(hit.cat);
    if (!cur || hit.score > cur.score) perCat.set(hit.cat, hit);
  }
  return [...perCat.values()].sort((a, b) => b.score - a.score);
}

const ELEMENTS = [
  { cats: ["fireball", "heat", "fire2"], adj: "Ateşli", color: 0xff7a3d, splash: 1.8 },
  { cats: ["frostbite", "ice2", "cold2"], adj: "Buzlu", color: 0x88ccff, splash: 1.2 },
  { cats: ["lightning"], adj: "Yıldırımlı", color: 0xffd93d, chain: 2 },
  { cats: ["poison2"], adj: "Zehirli", color: 0x8bc34a, splash: 1.4 },
  { cats: ["explosive"], adj: "Patlayıcı", color: 0xff5555, splash: 4 },
  { cats: ["magic"], adj: "Büyülü", color: 0xb06cff, splash: 1.3 },
  { cats: ["dimensions", "shadow", "darkness"], adj: "Karanlık", color: 0x7b5cff, splash: 1.5 }
];

const PRIMARY_ORDER = [
  "sniper", "shotgun", "minigun", "launcher", "crossbow", "grenade", "flashbang",
  "turret", "drone", "energyShield", "boomerang", "hammer",
  "melee", "throwable", "weapon", "tool", "sword", "axe", "spear", "dagger", "bow",
  "explosive", "fireball", "lightning", "frostbite", "ice2", "cold2", "poison2",
  "magic", "shield", "armor", "helmet", "companion", "pet", "anime", "genie", "monster", "dragon", "vehicle",
  "food", "medic", "air", "water", "earth", "cyber2"
];

const SYNTHETIC_CATS = ["melee", "throwable", "weapon", "tool", "explosive", "lightning", "frostbite", "magic", "shield", "fireball"];

const STOP_WORDS = new Set(["bir", "ve", "ile", "olan", "bu", "su", "o", "the", "a", "an", "of", "for", "gibi", "cok", "daha", "en", "mi", "da", "de"]);

// İstemcinin küp model kütüphanesindeki anahtar. Tanınmayan isteklerde türe göre
// makul bir gövde seçilir; böylece her eşya aynı "tüfek" modeline düşmez.
function detectModel(t, cat) {
  if (/\bluffy\b|lastik adam/.test(t)) return "luffy";
  if (/\bzoro\b|roronoa/.test(t)) return "zoro";
  if (/naruto|uzumaki/.test(t)) return "naruto";
  if (/\bgoku\b|saiyan|sayayin/.test(t)) return "goku";
  if (/\b(trex|t rex|tyranno\w*|dinozor|dino\w*|raptor|godzilla)\b/.test(t)) return "trex";
  if (/ejderha|ejder|dragon|wyvern|drake/.test(t)) return "dragon";
  if (/aslan|lion/.test(t)) return "lion";
  if (/kurt|wolf/.test(t)) return "wolf";
  if (/robot|android|mecha|\bmech\b|cyborg/.test(t)) return "robot";
  if (/tank|panzer/.test(t)) return "tank";
  if (/jetpack|jet paketi|sirt jeti/.test(t)) return "jetpack";
  if (/kalkan|shield|kubbe/.test(t)) return "shield";
  if (/minigun|gatling/.test(t)) return "minigun";
  if (/bazooka|bazuka|roket|rocket|\brpg\b|lan[cç]er/.test(t)) return "bazooka";
  if (/bomba|bomb|grenade|dinamit|\bc4\b|\btnt\b/.test(t)) return "bomb";
  if (/teleport|isinlan|portal|warp/.test(t)) return "portalgun";
  if (/mizrak|spear|mizrak/.test(t)) return "spear";
  if (/balta|\baxe\b/.test(t)) return "axe";
  if (/yay\b|\bbow\b|okcu/.test(t)) return "bow";
  if (/kilic|sword|blade|katana|saber/.test(t)) return "sword";
  if (/asa\b|staff|wand|sihirli degnek/.test(t)) return "staff";
  if (/lamba|genie/.test(t)) return "genie";
  if (/tabanca|pistol|revolver/.test(t)) return "pistol";
  if (/tufek|rifle|sniper|av tufegi/.test(t)) return "rifle";
  if (/pompali|shotgun/.test(t)) return "shotgun";
  if (cat === "genie") return "genie";
  // Hayvanların hepsi T-Rex olmasın: model boş kalır, istemci metinden
  // (kedi, köpek, zürafa…) gerçek prosedürel modeli kurar.
  if (cat === "pet" || cat === "animal") return "";
  if (cat === "anime") return "hero";
  if (cat === "magic") return "staff";
  if (cat === "throwable") return "orb";
  if (cat === "shield" || cat === "armor") return "shield";
  if (cat === "tool") return "pickaxe";
  if (cat === "explosive") return "bomb";
  if (cat === "melee" || cat === "sword" || cat === "axe" || cat === "spear") return "sword";
  if (cat === "weapon" || cat === "military" || cat === "police") return "rifle";
  return "gun";
}

function titleize(key) {
  return String(key || "")
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toLocaleUpperCase("tr") + w.slice(1))
    .join(" ");
}

// Anahtar kelimeyi kullanicinin yazdigi orijinal kelimelerle geri bulur
// ("kilic" anahtari -> "kılıç" yazimi korunur)
function originalPhrase(rawText, key) {
  const rawWords = String(rawText || "").replace(/\s+/g, " ").trim().split(" ");
  const keyWords = String(key || "").split(" ").filter(Boolean);
  if (!keyWords.length) return null;
  for (let i = 0; i + keyWords.length <= rawWords.length; i++) {
    const seq = rawWords.slice(i, i + keyWords.length);
    const joined = norm(seq.join(" "));
    if (joined === key || joined.startsWith(key) || key.startsWith(joined)) return seq.join(" ");
  }
  for (const word of rawWords) {
    const nw = norm(word);
    if (!nw) continue;
    if (nw === key) return word;
    if (key.length >= 4 && nw.startsWith(key)) return word;
    if (nw.length >= 4 && key.startsWith(nw)) return word;
  }
  return null;
}

function titleizeOriginal(rawText, key) {
  const phrase = originalPhrase(rawText, key) || key;
  return String(phrase)
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toLocaleUpperCase("tr") + w.slice(1))
    .join(" ");
}

function hashText(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) >>> 0;
}

function shortTitle(rawText) {
  const words = String(rawText || "").replace(/\s+/g, " ").trim().split(" ").slice(0, 40);
  const picked = [];
  for (const w of words) {
    const clean = w.replace(/[^\p{L}\p{N}]/gu, "");
    if (!clean || STOP_WORDS.has(norm(clean))) continue;
    picked.push(clean);
    if (picked.length >= 3) break;
  }
  const base = picked
    .map((w) => w.charAt(0).toLocaleUpperCase("tr") + w.slice(1).toLocaleLowerCase("tr"))
    .join(" ");
  return (base || "Gizemli Küp").slice(0, 26);
}

function generateItem(rawText) {
  const raw = String(rawText || "");
  const analyzed = raw.slice(0, MAX_ANALYZE);
  const t = norm(analyzed);
  const words = t ? t.split(" ") : [];
  const hits = findHits(analyzed);
  const hash = hashText(t || "bos");

  // ana kategori: silah benzeri kategoriler oncelikli
  const weaponish = (c) => ["melee", "ranged", "throwable", "explosive", "strike"].includes(CATEGORIES[c]?.behavior);
  const ordered = [...hits].sort((a, b) => {
    const ia = PRIMARY_ORDER.indexOf(a.cat);
    const ib = PRIMARY_ORDER.indexOf(b.cat);
    return (ia < 0 ? 90 : ia) - (ib < 0 ? 90 : ib);
  });
  let primary = hits[0] || null;
  // Yaratık/refakatçi metnin öznesiyse (ör. "aslan ateş eden silah") o öncelikli
  const creatureCats = new Set(["companion", "pet", "anime", "genie", "monster", "dragon", "animal", "wolf", "zombie", "skeleton", "ghost", "demon", "angel", "fairy"]);
  const best = hits[0];
  const creature = best ? hits.find((h) => creatureCats.has(h.cat) && h.score >= best.score - 10) : null;
  if (creature) primary = creature;
  else if (ordered.length && weaponish(ordered[0].cat)) primary = ordered[0];
  // Element tek başına eşya olmasın: yanında gerçek bir alet varsa o öncelikli
  const elementCats = new Set(ELEMENTS.flatMap((e) => e.cats));
  if (primary && elementCats.has(primary.cat)) {
    const better = ordered.find((h) => weaponish(h.cat) && !elementCats.has(h.cat));
    if (better) primary = better;
  }

  // Tanınmış karakter / yaratık adları görsel modeli de belirler.
  let model = detectModel(t, primary?.cat);
  const heroModel = ["luffy", "zoro", "naruto", "goku"].includes(model);
  const trexModel = model === "trex";
  const beastModel = ["trex", "dragon", "lion", "wolf", "robot", "tank"].includes(model);

  // "aslan atan silah" gibi istekler: silah kelimesi + hayvan kelimesi bir arada ise
  // silah, o hayvani mermi olarak firlatir.
  const ANIMAL_AMMO = [
    ["aslan", "lion"], ["lion", "lion"], ["kaplan", "tiger"], ["tiger", "tiger"],
    ["kurt", "wolf"], ["wolf", "wolf"], ["ejderha", "dragon"], ["dragon", "dragon"],
    ["trex", "trex"], ["t-rex", "trex"], ["dinozor", "trex"], ["dino", "trex"],
    ["ayi", "wolf"], ["ayı", "wolf"], ["fil", "tank"], ["elephant", "tank"],
    ["kartal", "dragon"], ["eagle", "dragon"], ["kedi", "cat"], ["cat", "cat"],
    ["kopek", "dog"], ["köpek", "dog"], ["dog", "dog"], ["balik", "fish"], ["fish", "fish"]
  ];
  // "ateş eden aslan" bir yoldaştır; "aslan atan silah" bir silahtır.
  const gunWord = /(silah|tabanca|tufek|tüfek|minigun|gatling|top\b|cannon|launcher|gun\b|atar|firlat|fırlat)/.test(t);
  let animalAmmo = null;
  let ammoLabel = null;
  if (gunWord) {
    for (const [key, val] of ANIMAL_AMMO) {
      if (t.includes(key)) {
        animalAmmo = val;
        ammoLabel = key;
        break;
      }
    }
  }

  let synthetic = false;
  let catKey = primary ? primary.cat : null;
  if (beastModel) catKey = "pet";
  if (heroModel) catKey = "anime";
  // Hayvan atan silah: kati bir silah olarak kalir, yoldasa donusmez.
  if (animalAmmo) {
    catKey = "weapon";
    model = /(minigun|gatling|makineli)/.test(t) ? "minigun" : "rifle";
  }
  // Acik kategori ipuclari: kullanici "binilebilir / surulebilir / koyulabilir / basilabilir"
  // yazdiginda o kategori kesin kazanir.
  if (!animalAmmo) {
    if (/(binilebilir|binek|binmek|rideable|mount)/.test(t)) catKey = "rideable";
    else if (/(surulebilir|sürülebilir|surulen|drivable|kullanilabilir arac)/.test(t)) catKey = "drivable";
    else if (/(koyulabilir|koyulur|yerlestir|placeable)/.test(t)) catKey = "placeable";
    else if (/(basilabilir|basılabilir|dugme|buton|kaldirac|pressable)/.test(t)) catKey = "pressable";
    else if (/(giyilebilir|giyilir|wearable)/.test(t)) catKey = "wearable";
  }
  // Yeni kategorilerin istemcide taninmis makul gorselleri
  if (!animalAmmo) {
    if (catKey === "rideable" && !beastModel) model = "wolf";
    else if (catKey === "wearable") model = "shield";
    else if (catKey === "placeable") model = "minigun";
    else if (catKey === "drivable" && !beastModel) model = "tank";
    else if (catKey === "summon") model = "dragon";
    else if (catKey === "structure") model = "shield";
    else if (catKey === "gadget" || catKey === "mobility") model = "jetpack";
    else if (catKey === "hurl" || catKey === "trap") model = "bomb";
    else if (catKey === "consumable2") model = "staff";
    else if (catKey === "pressable") model = "jetpack";
    else if (catKey === "vehicle" && !beastModel) model = "tank";
    else if (catKey === "consumable") model = "staff";
    else if (catKey === "ammo") model = "bomb";
    // v1.9.9 yeni kategorilerin görsel karşılıkları
    else if (catKey === "sniper") model = "sniper";
    else if (catKey === "shotgun") model = "shotgun";
    else if (catKey === "minigun") model = "minigun";
    else if (catKey === "launcher") model = "bazooka";
    else if (catKey === "grenade" || catKey === "flashbang") model = "bomb";
    else if (catKey === "turret" || catKey === "drone") model = "robot";
    else if (catKey === "energyShield") model = "shield";
    else if (catKey === "boomerang") model = "sword";
    else if (catKey === "hammer") model = "axe";
    else if (catKey === "crossbow") model = "bow";
    else if (!beastModel && ["animal", "pet", "companion", "rideable"].includes(catKey)) model = "wolf";
  }
  if (!catKey) {
    synthetic = true;
    catKey = SYNTHETIC_CATS[hash % SYNTHETIC_CATS.length];
  }
  const cat = CATEGORIES[catKey] || CATEGORIES.melee;

  // element / kombinasyon
  const catList = hits.map((h) => h.cat);
  const element = ELEMENTS.find((e) => e.cats.some((c) => catList.includes(c))) || null;
  const teleportish = /(ender|inci|isinlan|teleport|portal|kaybol)/.test(t);
  const teleportGun = /(teleport|isinlan|warp|portal|isik hizi)/.test(t) && /(gun|tabanca|silah|pistol|rifle|tufek)/.test(t);

  // maliyet
  const POWER_WORDS = ["power", "mega", "hyper", "ultra", "super", "dev", "efsane", "tanrisal"];
  const MINI_WORDS = ["mini", "kucuk", "small", "pocket", "minik"];
  const hasModifier = POWER_WORDS.some((w) => t.includes(w)) || MINI_WORDS.some((w) => t.includes(w));
  const detailBonus = Math.min(30, Math.floor(words.length / 8) * 5);
  const comboBonus = Math.min(36, Math.max(0, hits.length - 1) * 12);
  const elementBonus = element && primary && !element.cats.includes(primary.cat) ? 15 : 0;
  // Yeni zemin ekonomisi: karo başına 9/4/1 küp geldiği için maliyetler ölçeklenir.
  const rawCost = cat.base + (hasModifier ? 0 : 20) + detailBonus + comboBonus + elementBonus;
  let cost = Math.max(10, Math.min(170, Math.round((rawCost * 0.55) / 5) * 5));

  // Devasa varlıklar minyatür cikmasin: boyutuna gore en az maliyet.
  // (trex eskiden 60 kup ile oyuncudan kucuk cikiyordu)
  const COST_FLOOR = {
    pet: 180, summon: 200, rideable: 150, genie: 240, dragon: 240,
    anime: 140, robot: 160, lion: 170, tank: 180, drivable: 150,
    deployable: 110, structure: 100, placeable: 80, wearable: 70, hurl: 80, trap: 70
  };
  const HUGE_WORDS = ["dev", "giant", "mega", "godzilla", "ejderha", "dragon", "titan", "tanrisal", "efsane", "ultra", "koloss", "gigant"];
  const HUGE_MODEL = ["trex", "dragon", "godzilla"].includes(model);
  if (COST_FLOOR[catKey]) cost = Math.max(cost, COST_FLOOR[catKey]);
  if (HUGE_WORDS.some((w) => t.includes(w))) cost = Math.min(400, Math.round((cost * 1.3) / 5) * 5);
  if (HUGE_MODEL) cost = Math.min(400, Math.round((cost * 1.12) / 5) * 5);
  // Hayvan atan silah: firlatilan mermi pahali, silah da pahali
  if (animalAmmo) cost = Math.min(400, Math.max(cost, animalAmmo === "tank" ? 220 : 150));
  // Minigun / gatling gercek bir agir silah: ucuz olmamali
  if (/(minigun|gatling|makineli)/.test(t)) cost = Math.min(400, Math.max(cost, 120));

  // davranis / istatistik
  let behavior = cat.behavior;
  // Tek kullanımlık etkisi: mermi seri atış, iksir iyileştirme.
  let effect = catKey === "ammo" ? "burst" : catKey === "consumable" ? "heal" : null;
  let gravity = -1.2;
  let splash = element ? element.splash : 0;
  let chain = element && element.chain ? element.chain : 0;
  let teleport = 0;
  let shield = 0;
  let speed = 40;
  let cooldown = catKey === "tool" ? 0.32 : 0.55;

  if (behavior === "melee") {
    speed = 0;
    cooldown = catKey === "tool" ? 0.32 : 0.55;
  }
  if (behavior === "throwable") {
    gravity = -24;
    speed = 22;
    cooldown = 0.8;
  }
  if (teleportish && ["throwable", "magic", "dimensions", "temporal2", "utility2"].includes(catKey)) {
    teleport = 1;
    behavior = "throwable";
    gravity = -24;
    speed = 22;
  }
  // Teleport tabancasi: mermi carpinca sahibini oraya isinlar (yerde/duvarda da calisir)
  if (teleportGun) {
    teleport = 1;
    behavior = "ranged";
    gravity = -1.2;
    speed = 56;
    cooldown = 0.85;
    splash = 0;
    chain = 0;
  }
  // Hayvan atan silah: mermi olarak o hayvani firlatir
  if (animalAmmo) {
    const fast = /(minigun|gatling|makineli|rapid)/.test(t);
    behavior = "ranged";
    gravity = -8;
    speed = fast ? 62 : 46;
    cooldown = fast ? 0.1 : 0.7;
    splash = Math.max(splash, 1.6);
  }
  if (catKey === "genie") {
    behavior = "companion";
    gravity = -1.2;
    speed = 30;
    cooldown = 1.05;
    splash = 0;
  }
  if (catKey === "pet" || catKey === "anime") {
    behavior = "companion";
    gravity = -1.2;
    speed = 34;
    cooldown = catKey === "pet" ? 0.95 : 1.1;
    splash = 0;
  }
  if (behavior === "explosive") {
    gravity = -9;
    speed = 30;
    splash = Math.max(splash, 3.5);
  }
  if (behavior === "defense") {
    shield = 1;
    speed = 0;
    cooldown = 1.5;
  }
  if (behavior === "consumable") {
    speed = 0;
    gravity = -1.2;
    cooldown = 1.1;
  }

  const damageBase = 16 + Math.min(4, Math.max(1, hits.length)) * 2.4;
  let damage = Math.max(1, Math.round(damageBase * (cost / 100) * (behavior === "melee" ? 1.3 : 1)));
  cooldown = Math.max(0.1, cooldown * (100 / Math.max(cost, 10)));
  if (shield) damage = Math.max(1, Math.round(damage * 0.5));
  if (behavior === "companion") {
    damage = Math.max(12, Math.round(damage * 1.8));
    cooldown = Math.max(0.85, Math.min(1.4, cooldown));
  }
  if (beastModel) damage = Math.max(damage, 32);
  // v1.9.9: kategoriye özel atış hissi ve denge
  if (catKey === "sniper") { cooldown = 1.7; speed = 95; damage = Math.round(damage * 2.4); }
  if (catKey === "shotgun") { cooldown = 0.85; speed = 44; }
  if (catKey === "minigun") { cooldown = 0.09; speed = 64; }
  if (catKey === "launcher") { cooldown = 1.5; speed = 36; splash = Math.max(splash, 4.5); }
  if (catKey === "grenade" || catKey === "flashbang") { cooldown = 0.9; splash = Math.max(splash, 3.2); }
  if (catKey === "crossbow") { cooldown = 1.1; speed = 70; }
  if (catKey === "hammer") { damage = Math.round(damage * 1.35); }

  // isim
  let label;
  if (synthetic) {
    label = shortTitle(raw);
  } else if (hits.length > 1 && element && !element.cats.includes(primary.cat)) {
    label = element.adj + " " + titleizeOriginal(raw, primary.key);
  } else if (hits.length > 1) {
    const second = hits.find((h) => h.cat !== primary.cat) || hits[1];
    const first = titleizeOriginal(raw, primary.key);
    const other = titleizeOriginal(raw, second.key);
    const lowFirst = norm(first);
    const lowOther = norm(other);
    // "Kılıcı + Lazer Kılıcı" gibi tekrarları birlestir
    if (lowFirst.includes(lowOther) || lowOther.includes(lowFirst)) {
      label = first.length >= other.length ? first : other;
    } else {
      label = first + " + " + other;
    }
  } else {
    label = titleizeOriginal(raw, primary?.key);
  }
  if (catKey === "genie") label = "Aladdin'in Sihirli Lambası";
  if (animalAmmo) {
    const animalName = String(ammoLabel || animalAmmo).replace(/^./, (c) => c.toLocaleUpperCase("tr"));
    label = /(minigun|gatling|makineli)/.test(t) ? `${animalName} Atan Minigun` : `${animalName} Atan Silah`;
  }
  if (trexModel && !animalAmmo && /trex|t rex|tyranno|godzilla|dinozor|dino/.test(t)) label = "T-Rex";
  if (heroModel && !animalAmmo) label = model[0].toUpperCase() + model.slice(1);
  label = label.slice(0, 30);

  let color = element ? element.color : cat.glow;
  let glow = element ? cat.glow : 0x35d0ff;
  // Aladdin'in lambasi her zaman pirinc/altin renginde kalsin
  if (catKey === "genie") {
    color = 0xffc94d;
    glow = 0xffe9a3;
  }
  const duration = Math.max(1.2, Math.min(6, Math.round((cost / 40) * 10) / 10));
  const id = hashText(label) % 100000;
  const selfHeal = catKey === "medic" || catKey === "food" ? 35 : (behavior === "consumable" && effect === "heal" ? 45 : 0);
  const stats = {
    damage,
    cooldown,
    splash,
    speed,
    range: behavior === "melee" ? 3.4 : behavior === "companion" ? (catKey === "genie" ? 28 : catKey === "pet" ? 24 : 21) : 60,
    selfHeal,
    gravity,
    teleport,
    chain,
    shield,
    ammoModel: animalAmmo || null,
    ammoScale: animalAmmo ? 0.34 : 1,
    // Taret/drone gibi yoldaşlar menzilden ateş eder (server/tickCompanions).
    ranged: ["turret", "drone"].includes(catKey)
  };

  return {
    id,
    input: analyzed.slice(0, 200),
    // Serbest metin → istemci metinden prosedürel model üretir. Anahtar kelime
    // bulunamadığında ya da yalnızca genel varsayılan model (gun/minigun/rifle)
    // seçildiğinde devreye girer; "ne yazarsan yaz" gerçek bir model çıkar.
    procedural: (() => {
      const explicitWeapon = /(tabanca|pistol|tufek|rifle|silah|\bgun\b|lazer|laser|blaster|bazooka|minigun|gatling|makineli|roketatar|cannon|\btop\b)/.test(t);
      const genericModel = model === 'gun' || model === 'minigun' || model === 'rifle';
      if (!explicitWeapon && (hits.length === 0 || genericModel)) return raw.slice(0, 120);
      return null;
    })(),
    inputLength: raw.length,
    label,
    labelEn: label,
    model,
    ammoModel: animalAmmo || null,
    cost,
    category: catKey,
    behavior,
    effect,
    duration,
    power: Math.max(1, Math.round(cost / 10)),
    stats,
    // geriye donuk alanlar
    damage,
    cooldown,
    splash,
    speed,
    range: stats.range,
    selfHeal,
    element: element ? element.adj : null,
    combo: hits.length > 1 ? hits.map((h) => h.cat) : [],
    comboLabel: hits.length > 1 ? hits.slice(0, 3).map((h) => h.cat).join(" + ") : null,
    synthetic,
    detail: words.length,
    color,
    glow,
    palette: [color, glow]
  };
}

export { generateItem };
