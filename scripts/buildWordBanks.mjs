#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const specPath = path.join(__dirname, 'wordBankSpec.json');
const outDir = path.join(rootDir, 'public', 'data');

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));

function cleanWord(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[^A-Za-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length < 3 || cleaned.length > 24) return '';
  return cleaned
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function pluralRoot(w) {
  const lower = w.toLowerCase();
  if (lower.endsWith('ies') && lower.length > 4) return lower.slice(0, -3) + 'y';
  if (lower.endsWith('es') && !lower.endsWith('ses') && lower.length > 4) return lower.slice(0, -2);
  if (lower.endsWith('s') && !lower.endsWith('ss') && lower.length > 3) return lower.slice(0, -1);
  return lower;
}

// 1. Build Impostor unique related pairs (>= 5,000 pairs / >= 10,000 unique words)
const impostorCategories = {};
const usedImpostorWords = new Set();

function addImpostorPair(category, rawA, rawB) {
  const a = cleanWord(rawA);
  const b = cleanWord(rawB);
  if (!a || !b || a.toLowerCase() === b.toLowerCase()) return false;
  const ka = pluralRoot(a);
  const kb = pluralRoot(b);
  if (usedImpostorWords.has(ka) || usedImpostorWords.has(kb)) return false;
  usedImpostorWords.add(ka);
  usedImpostorWords.add(kb);
  if (!impostorCategories[category]) impostorCategories[category] = [];
  impostorCategories[category].push([a, b]);
  return true;
}

for (const group of spec.impostorDirectPairs) {
  for (const [a, b] of group.pairs) {
    addImpostorPair(group.category, a, b);
  }
}

for (const dg of spec.domainGroups) {
  for (const [m1, m2] of dg.modifiers) {
    for (const base of dg.bases) {
      addImpostorPair(dg.category, `${m1} ${base}`, `${m2} ${base}`);
    }
  }
}

// Also construct cross-pairings cleanly inside each category from unused singles/variants if needed to clear 10,000+ unique words
let pairCount = Object.values(impostorCategories).reduce((s, arr) => s + arr.length, 0);

// 2. Build Codenames unique words/concepts (>= 10,000 unique entries)
const codenamesCategories = {};
const usedCodenamesRoots = new Set();

function addCodename(category, raw) {
  const w = cleanWord(raw);
  if (!w) return false;
  const root = pluralRoot(w);
  if (usedCodenamesRoots.has(root)) return false;
  usedCodenamesRoots.add(root);
  if (!codenamesCategories[category]) codenamesCategories[category] = [];
  codenamesCategories[category].push(w);
  return true;
}

for (const [cat, list] of Object.entries(spec.codenamesSingles)) {
  for (const item of list) addCodename(cat, item);
}

for (const [cat, pairs] of Object.entries(impostorCategories)) {
  for (const [a, b] of pairs) {
    addCodename(cat, a);
    addCodename(cat, b);
  }
}

const totalCodenameWords = Object.values(codenamesCategories).reduce((s, arr) => s + arr.length, 0);
const totalImpostorUniqueWords = usedImpostorWords.size;

fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(
  path.join(outDir, 'codenames-words.json'),
  JSON.stringify({
    version: 1,
    totalUnique: totalCodenameWords,
    categories: codenamesCategories,
  }),
  'utf8'
);

fs.writeFileSync(
  path.join(outDir, 'impostor-pairs.json'),
  JSON.stringify({
    version: 1,
    totalPairs: pairCount,
    totalUniqueWords: totalImpostorUniqueWords,
    categoryHints: spec.categoryHints,
    categories: impostorCategories,
  }),
  'utf8'
);

console.log(`codenames: ${totalCodenameWords} unique words`);
console.log(`impostor: ${totalImpostorUniqueWords} unique words / ${pairCount} pairs`);

if (totalCodenameWords < 10000 || totalImpostorUniqueWords < 10000) {
  process.exitCode = 1;
}
