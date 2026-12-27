'use client';

export interface CodenamesBankData {
  version: number;
  totalUnique: number;
  categories: Record<string, string[]>;
}

export interface ImpostorPairEntry {
  category: string;
  citizen: string;
  impostor: string;
  hints: {
    citizen: string[];
    impostor: string[];
  };
}

export interface ImpostorBankData {
  version: number;
  totalPairs: number;
  totalUniqueWords: number;
  categoryHints: Record<string, string[]>;
  categories: Record<string, [string, string][]>;
}

interface DeckCursor {
  seed: number;
  cursor: number;
}

interface IndexedDeck<T> {
  items: T[];
  order: Uint16Array;
  seed: number;
  cursor: number;
}

const CODENAMES_DECK_KEY = 'pritam_os_cn_deck_v2';
const IMPOSTOR_DECK_KEY = 'pritam_os_imp_deck_v2';

// Compact offline fallback banks (used only if static JSON fetch fails offline)
export const FALLBACK_CODENAMES_WORDS: string[] = [
  'PYTHON', 'JAVA', 'SERVER', 'DOCKER', 'KERNEL', 'CLOUD', 'SIGNAL', 'ORBIT',
  'CIPHER', 'MATRIX', 'LASER', 'ANCHOR', 'BRIDGE', 'COMPASS', 'CASTLE', 'SPARK',
  'PIXEL', 'ENGINE', 'ATLAS', 'PHOENIX', 'NEBULA', 'PRISM', 'SHIELD', 'QUANTUM',
  'CANYON', 'FOREST', 'GLACIER', 'DRIFT', 'PULSE', 'TURBO', 'ROCKET', 'VAULT',
  'COFFEE', 'GUITAR', 'LANTERN', 'HARBOR', 'VOLCANO', 'DIAMOND', 'FALCON', 'SUMMIT',
  'PIANO', 'ISLAND', 'CAMERA', 'JOURNAL', 'TROPHY',
];

export const FALLBACK_IMPOSTOR_PAIRS: ImpostorPairEntry[] = [
  { category: 'Food', citizen: 'Coffee', impostor: 'Tea', hints: { citizen: ['Espresso', 'Roast', 'Morning', 'Cafe', 'Caffeine'], impostor: ['Kettle', 'Leaves', 'Steep', 'Cup', 'Warm'] } },
  { category: 'Music', citizen: 'Guitar', impostor: 'Violin', hints: { citizen: ['Strings', 'Chord', 'Fret', 'Acoustic', 'Band'], impostor: ['Wood', 'Concert', 'Classical', 'Solo', 'Bow'] } },
  { category: 'Tech', citizen: 'Laptop', impostor: 'Tablet', hints: { citizen: ['Keyboard', 'Coding', 'Screen', 'Trackpad', 'Portable'], impostor: ['Touch', 'Slim', 'Portable', 'Display', 'Apps'] } },
  { category: 'Food', citizen: 'Pizza', impostor: 'Burger', hints: { citizen: ['Slice', 'Oven', 'Cheese', 'Crust', 'Delivery'], impostor: ['Grill', 'Patty', 'Cheese', 'Combo', 'Fries'] } },
  { category: 'Nature', citizen: 'Ocean', impostor: 'Lake', hints: { citizen: ['Saltwater', 'Tides', 'Waves', 'Deep', 'Whales'], impostor: ['Shore', 'Blue', 'Boat', 'Calm', 'Swim'] } },
  { category: 'Tech', citizen: 'Java', impostor: 'Python', hints: { citizen: ['JVM', 'Backend', 'Types', 'Spring', 'Classes'], impostor: ['Script', 'Indent', 'Data', 'Popular', 'Code'] } },
  { category: 'Sports', citizen: 'Cricket', impostor: 'Baseball', hints: { citizen: ['Wicket', 'Pitch', 'Over', 'Bat', 'Boundary'], impostor: ['Diamond', 'Home', 'Inning', 'Glove', 'Strike'] } },
  { category: 'Animals', citizen: 'Lion', impostor: 'Tiger', hints: { citizen: ['Savanna', 'Mane', 'Roar', 'Pride', 'Safari'], impostor: ['Stripes', 'Jungle', 'Stealth', 'Claws', 'Bengal'] } },
  { category: 'Food', citizen: 'Pancake', impostor: 'Waffle', hints: { citizen: ['Syrup', 'Stack', 'Breakfast', 'Griddle', 'Sweet'], impostor: ['Grid', 'Crispy', 'Syrup', 'Morning', 'Golden'] } },
  { category: 'Places', citizen: 'Museum', impostor: 'Art Gallery', hints: { citizen: ['History', 'Exhibit', 'Quiet', 'Artifacts', 'Tour'], impostor: ['Frames', 'Canvas', 'Paintings', 'Quiet', 'Curator'] } },
  { category: 'Nature', citizen: 'Mountain', impostor: 'Volcano', hints: { citizen: ['Peak', 'Climb', 'Snow', 'Ridge', 'Trail'], impostor: ['Lava', 'Crater', 'Ash', 'Slope', 'Dormant'] } },
  { category: 'Sports', citizen: 'Tennis', impostor: 'Badminton', hints: { citizen: ['Court', 'Racket', 'Serve', 'Grand', 'Net'], impostor: ['Shuttle', 'Feather', 'Indoor', 'Fast', 'Net'] } },
  { category: 'Objects', citizen: 'Backpack', impostor: 'Suitcase', hints: { citizen: ['Straps', 'Campus', 'Hike', 'Zipper', 'Shoulders'], impostor: ['Wheels', 'Airport', 'Handle', 'Luggage', 'Pack'] } },
  { category: 'Music', citizen: 'Piano', impostor: 'Keyboard', hints: { citizen: ['Ivory', 'Grand', 'Pedals', 'Classical', 'Chords'], impostor: ['Synth', 'Portable', 'Keys', 'Volume', 'Stage'] } },
  { category: 'Animals', citizen: 'Dolphin', impostor: 'Whale', hints: { citizen: ['Flippers', 'Smart', 'Pod', 'Echo', 'Jump'], impostor: ['Massive', 'Blue', 'Deep', 'Ocean', 'Spout'] } },
  { category: 'Places', citizen: 'Bakery', impostor: 'Cafe', hints: { citizen: ['Loaf', 'Oven', 'Pastry', 'Flour', 'Warm'], impostor: ['Cup', 'Latte', 'Table', 'WiFi', 'Roast'] } },
];

const DEFAULT_CATEGORY_HINTS: Record<string, string[]> = {
  Food: ['Kitchen', 'Flavor', 'Fresh', 'Menu', 'Savory', 'Tasty', 'Plate', 'Recipe', 'Dining', 'Snack', 'Warm', 'Sweet'],
  Sports: ['Arena', 'Team', 'Match', 'Coach', 'Trophy', 'Sprint', 'Score', 'League', 'Court', 'Field', 'Medal', 'Play'],
  Tech: ['Screen', 'Digital', 'Network', 'Device', 'Code', 'Signal', 'Cloud', 'System', 'Modern', 'Smart', 'Data', 'Power'],
  Nature: ['Earth', 'Outdoor', 'Scenic', 'Wild', 'Horizon', 'Weather', 'Natural', 'Forest', 'Water', 'Sky', 'Peak', 'Trail'],
  Animals: ['Wildlife', 'Creature', 'Habitat', 'Wild', 'Nature', 'Speed', 'Tracks', 'Pack', 'Coast', 'Forest', 'Wings', 'Paws'],
  Places: ['City', 'Visit', 'Map', 'Building', 'Public', 'Travel', 'Landmark', 'Street', 'Crowd', 'Ticket', 'Entrance', 'Tour'],
  Objects: ['Useful', 'Handy', 'Craft', 'Material', 'Daily', 'Portable', 'Shelf', 'Design', 'Smooth', 'Handle', 'Indoor', 'Carry'],
  Music: ['Rhythm', 'Stage', 'Sound', 'Melody', 'Band', 'Concert', 'Listen', 'Beat', 'Tone', 'Acoustic', 'Studio', 'Note'],
  Movies: ['Cinema', 'Screen', 'Director', 'Plot', 'Theater', 'Story', 'Cast', 'Genre', 'Scene', 'Popcorn', 'Drama', 'Show'],
  'Everyday Life': ['Routine', 'Travel', 'Daily', 'Morning', 'Work', 'Commute', 'Street', 'People', 'Schedule', 'Bag', 'Local', 'Motion'],
};

// Module-level singleton caches & in-memory O(1) shuffled index decks
let cachedCodenames: CodenamesBankData | null = null;
let codenamesLoadPromise: Promise<CodenamesBankData> | null = null;
const codenamesDecks = new Map<string, IndexedDeck<string>>();

let cachedImpostor: ImpostorBankData | null = null;
let impostorLoadPromise: Promise<ImpostorBankData> | null = null;
const impostorDecks = new Map<string, IndexedDeck<{ category: string; a: string; b: string }>>();

function randomSeed(): number {
  return ((Math.random() * 0x7ffffffe) | 0) + 1;
}

// Fast deterministic PRNG so only { seed, cursor } (~40 bytes) is persisted in localStorage
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildShuffledIndices(length: number, seed: number): Uint16Array {
  const arr = new Uint16Array(length);
  for (let i = 0; i < length; i++) arr[i] = i;
  const rng = mulberry32(seed);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function readDeckCursors(storageKey: string): Record<string, DeckCursor> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, DeckCursor>) : {};
  } catch {
    return {};
  }
}

function saveDeckCursor(storageKey: string, category: string, state: DeckCursor) {
  if (typeof window === 'undefined') return;
  try {
    const all = readDeckCursors(storageKey);
    all[category] = state;
    localStorage.setItem(storageKey, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

export function clearWordBankHistory(which: 'codenames' | 'impostor' | 'both' = 'both') {
  if (typeof window === 'undefined') return;
  try {
    if (which === 'codenames' || which === 'both') {
      localStorage.removeItem(CODENAMES_DECK_KEY);
      localStorage.removeItem('pritam_os_codenames_recent_v1');
      codenamesDecks.clear();
    }
    if (which === 'impostor' || which === 'both') {
      localStorage.removeItem(IMPOSTOR_DECK_KEY);
      localStorage.removeItem('pritam_os_impostor_recent_v1');
      impostorDecks.clear();
    }
  } catch {
    /* ignore */
  }
}

export async function loadCodenamesBank(): Promise<CodenamesBankData> {
  if (cachedCodenames) return cachedCodenames;
  if (codenamesLoadPromise) return codenamesLoadPromise;

  codenamesLoadPromise = (async () => {
    try {
      const res = await fetch('/data/codenames-words.json');
      if (res.ok) {
        const json = (await res.json()) as CodenamesBankData;
        if (json?.categories && Object.keys(json.categories).length > 0) {
          cachedCodenames = json;
          codenamesDecks.clear();
          return json;
        }
      }
    } catch {
      /* offline fallback */
    }
    const fallback: CodenamesBankData = {
      version: 1,
      totalUnique: FALLBACK_CODENAMES_WORDS.length,
      categories: { General: FALLBACK_CODENAMES_WORDS },
    };
    cachedCodenames = fallback;
    return fallback;
  })();

  return codenamesLoadPromise;
}

export async function loadImpostorBank(): Promise<ImpostorBankData> {
  if (cachedImpostor) return cachedImpostor;
  if (impostorLoadPromise) return impostorLoadPromise;

  impostorLoadPromise = (async () => {
    try {
      const res = await fetch('/data/impostor-pairs.json');
      if (res.ok) {
        const json = (await res.json()) as ImpostorBankData;
        if (json?.categories && Object.keys(json.categories).length > 0) {
          cachedImpostor = json;
          impostorDecks.clear();
          return json;
        }
      }
    } catch {
      /* offline fallback */
    }
    const grouped: Record<string, [string, string][]> = {};
    for (const p of FALLBACK_IMPOSTOR_PAIRS) {
      if (!grouped[p.category]) grouped[p.category] = [];
      grouped[p.category].push([p.citizen, p.impostor]);
    }
    const fallback: ImpostorBankData = {
      version: 1,
      totalPairs: FALLBACK_IMPOSTOR_PAIRS.length,
      totalUniqueWords: FALLBACK_IMPOSTOR_PAIRS.length * 2,
      categoryHints: DEFAULT_CATEGORY_HINTS,
      categories: grouped,
    };
    cachedImpostor = fallback;
    return fallback;
  })();

  return impostorLoadPromise;
}

function getOrCreateCodenamesDeck(
  bank: CodenamesBankData | null,
  categoryFilter: string
): IndexedDeck<string> {
  const existing = codenamesDecks.get(categoryFilter);
  if (existing) return existing;

  const rawItems = bank
    ? categoryFilter !== 'All' && bank.categories[categoryFilter]
      ? bank.categories[categoryFilter]
      : Object.values(bank.categories).flat()
    : FALLBACK_CODENAMES_WORDS;

  const items = rawItems.length > 0 ? rawItems : FALLBACK_CODENAMES_WORDS;
  const saved = readDeckCursors(CODENAMES_DECK_KEY)[categoryFilter];
  const seed = saved?.seed && saved.seed > 0 ? saved.seed : randomSeed();
  const cursor = saved && saved.cursor >= 0 && saved.cursor < items.length ? saved.cursor : 0;

  const deck: IndexedDeck<string> = {
    items,
    order: buildShuffledIndices(items.length, seed),
    seed,
    cursor,
  };
  codenamesDecks.set(categoryFilter, deck);
  return deck;
}

function popNextFromDeck<T>(
  deck: IndexedDeck<T>,
  storageKey: string,
  categoryKey: string,
  persistNow = false
): T {
  if (deck.cursor >= deck.order.length) {
    deck.seed = randomSeed();
    deck.cursor = 0;
    deck.order = buildShuffledIndices(deck.items.length, deck.seed);
  }
  const item = deck.items[deck.order[deck.cursor]];
  deck.cursor += 1;
  if (persistNow) {
    saveDeckCursor(storageKey, categoryKey, { seed: deck.seed, cursor: deck.cursor });
  }
  return item;
}

// O(1) amortized draw from pre-shuffled index deck (zero full-bank scans or includes)
export function drawCodenamesWords(
  bank: CodenamesBankData | null,
  count = 25,
  categoryFilter = 'All'
): string[] {
  const deck = getOrCreateCodenamesDeck(bank, categoryFilter);
  const chosen: string[] = [];
  const usedExact = new Set<string>();
  const usedTokens = new Set<string>();
  const maxAttempts = Math.min(deck.items.length, count * 6);

  for (let attempts = 0; attempts < maxAttempts && chosen.length < count; attempts++) {
    const candidate = popNextFromDeck(deck, CODENAMES_DECK_KEY, categoryFilter, false).trim().toUpperCase();
    if (usedExact.has(candidate)) continue;
    const tokens = candidate.split(/\s+/);
    if (tokens.some((t) => usedTokens.has(t))) continue;
    usedExact.add(candidate);
    for (const t of tokens) usedTokens.add(t);
    chosen.push(candidate);
  }

  // Second pass for smaller single-category selections: allow shared tokens as long as exact card is unique
  if (chosen.length < count) {
    for (let attempts = 0; attempts < count * 3 && chosen.length < count; attempts++) {
      const candidate = popNextFromDeck(deck, CODENAMES_DECK_KEY, categoryFilter, false).trim().toUpperCase();
      if (!usedExact.has(candidate)) {
        usedExact.add(candidate);
        chosen.push(candidate);
      }
    }
  }

  // Fallback fill if filtered deck was smaller than 25 cards
  if (chosen.length < count) {
    for (let i = 0; i < FALLBACK_CODENAMES_WORDS.length && chosen.length < count; i++) {
      const w = FALLBACK_CODENAMES_WORDS[i].toUpperCase();
      if (!usedExact.has(w)) {
        usedExact.add(w);
        chosen.push(w);
      }
    }
  }

  saveDeckCursor(CODENAMES_DECK_KEY, categoryFilter, { seed: deck.seed, cursor: deck.cursor });
  return chosen;
}

function getOrCreateImpostorDeck(
  bank: ImpostorBankData | null,
  categoryFilter: string
): IndexedDeck<{ category: string; a: string; b: string }> {
  const existing = impostorDecks.get(categoryFilter);
  if (existing) return existing;

  const items: { category: string; a: string; b: string }[] = [];
  if (bank) {
    const cats =
      categoryFilter !== 'All' && bank.categories[categoryFilter]
        ? [categoryFilter]
        : Object.keys(bank.categories);
    for (const cat of cats) {
      for (const pair of bank.categories[cat] || []) {
        items.push({ category: cat, a: pair[0], b: pair[1] });
      }
    }
  } else {
    for (const p of FALLBACK_IMPOSTOR_PAIRS) {
      if (categoryFilter === 'All' || p.category === categoryFilter) {
        items.push({ category: p.category, a: p.citizen, b: p.impostor });
      }
    }
  }

  const finalItems =
    items.length > 0
      ? items
      : FALLBACK_IMPOSTOR_PAIRS.map((p) => ({ category: p.category, a: p.citizen, b: p.impostor }));

  const saved = readDeckCursors(IMPOSTOR_DECK_KEY)[categoryFilter];
  const seed = saved?.seed && saved.seed > 0 ? saved.seed : randomSeed();
  const cursor = saved && saved.cursor >= 0 && saved.cursor < finalItems.length ? saved.cursor : 0;

  const deck: IndexedDeck<{ category: string; a: string; b: string }> = {
    items: finalItems,
    order: buildShuffledIndices(finalItems.length, seed),
    seed,
    cursor,
  };
  impostorDecks.set(categoryFilter, deck);
  return deck;
}

// O(1) sequential draw from shuffled pair index deck
export function drawImpostorPair(
  bank: ImpostorBankData | null,
  categoryFilter = 'All'
): ImpostorPairEntry {
  const deck = getOrCreateImpostorDeck(bank, categoryFilter);
  const picked = popNextFromDeck(deck, IMPOSTOR_DECK_KEY, categoryFilter, true);

  const flip = Math.random() < 0.5;
  const citizen = flip ? picked.b : picked.a;
  const impostor = flip ? picked.a : picked.b;

  const rawHints =
    bank?.categoryHints?.[picked.category] ||
    DEFAULT_CATEGORY_HINTS[picked.category] ||
    DEFAULT_CATEGORY_HINTS['Everyday Life'];

  const cLower = citizen.toLowerCase();
  const iLower = impostor.toLowerCase();
  const safeHints: string[] = [];
  for (let i = 0; i < rawHints.length; i++) {
    const h = rawHints[i];
    const hl = h.toLowerCase();
    if (!cLower.includes(hl) && !iLower.includes(hl) && !hl.includes(cLower) && !hl.includes(iLower)) {
      safeHints.push(h);
    }
  }

  // Pick a random slice offset in O(1) without shuffling arrays
  const offset = safeHints.length > 0 ? Math.floor(Math.random() * safeHints.length) : 0;
  const rotatedHints = safeHints.map((_, idx) => safeHints[(idx + offset) % safeHints.length]);

  return {
    category: picked.category,
    citizen,
    impostor,
    hints: {
      citizen: rotatedHints.slice(0, 6),
      impostor: rotatedHints.slice(Math.min(2, Math.max(0, rotatedHints.length - 6)), 8),
    },
  };
}
