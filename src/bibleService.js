import { BASE_API_ROOT } from './constants.js';

const LAST_PASSAGE_CACHE_KEY = 'bible_memorizer_last_passage_v1';

export const DEFAULT_PASSAGE = {
  version: 'esv',
  bookIndex: 43, // John / S. Juan / Jean
  chapter: 3,
  verse: 16
};

export const SUPPORTED_VERSIONS = [
  { id: 'esv', label: 'ESV', speechLang: 'en-US', shortLang: 'EN' },
  { id: 'rvr1960', label: 'RVR1960', speechLang: 'es-ES', shortLang: 'ES' },
  { id: 'sg21', label: 'SG21', speechLang: 'fr-FR', shortLang: 'FR' }
];

export function getVersionMeta(versionId) {
  const key = (versionId || '').toLowerCase();
  return SUPPORTED_VERSIONS.find(v => v.id === key) || SUPPORTED_VERSIONS[0];
}

const booksCache = new Map();
const chapterCache = new Map();

export async function fetchBooks(version) {
  const key = version.toLowerCase();
  if (booksCache.has(key)) {
    return booksCache.get(key);
  }

  const url = `${BASE_API_ROOT}/${key}/books.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Could not load Bible books list.');
  }

  const data = await res.json();
  booksCache.set(key, data);
  return data;
}

export async function fetchChapter(version, bookIndex, chapter) {
  const key = `${version.toLowerCase()}:${bookIndex}:${chapter}`;
  if (chapterCache.has(key)) {
    return chapterCache.get(key);
  }

  const url = `${BASE_API_ROOT}/${version.toLowerCase()}/${bookIndex}/${chapter}.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Could not load chapter text. Please check your connection.');
  }

  const raw = await res.json();
  const rawHeadings = (raw && typeof raw.headings === 'object' && raw.headings !== null)
    ? raw.headings
    : {};

  const verses = Object.entries(raw)
    .filter(([k, val]) => /^\d+$/.test(k) && typeof val === 'string')
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([k, val]) => ({
      verseNum: parseInt(k, 10),
      headings: Array.isArray(rawHeadings[k])
        ? rawHeadings[k].filter(h => typeof h === 'string' && h.trim().length > 0)
        : [],
      text: val.trim()
    }));

  const parsed = {
    book: typeof raw.book === 'string' ? raw.book : '',
    chapter: typeof raw.chapter === 'number' ? raw.chapter : chapter,
    verses,
    verseCount: verses.length,
    maxVerse: verses.length > 0 ? verses[verses.length - 1].verseNum : 0
  };

  chapterCache.set(key, parsed);
  return parsed;
}

export function loadCachedPassage() {
  try {
    const raw = window.localStorage.getItem(LAST_PASSAGE_CACHE_KEY);
    if (!raw) return DEFAULT_PASSAGE;
    const parsed = JSON.parse(raw);
    const validVersion = SUPPORTED_VERSIONS.some(v => v.id === parsed.version)
      ? parsed.version
      : DEFAULT_PASSAGE.version;
    const bookIndex = Number.isInteger(parsed.bookIndex) && parsed.bookIndex >= 1 && parsed.bookIndex <= 66
      ? parsed.bookIndex
      : DEFAULT_PASSAGE.bookIndex;
    const chapter = Number.isInteger(parsed.chapter) && parsed.chapter >= 1
      ? parsed.chapter
      : DEFAULT_PASSAGE.chapter;
    const verse = Number.isInteger(parsed.verse) && parsed.verse >= 1
      ? parsed.verse
      : 1;

    return { version: validVersion, bookIndex, chapter, verse };
  } catch {
    return DEFAULT_PASSAGE;
  }
}

export function saveCachedPassage({ version, bookIndex, chapter, verse = 1 }) {
  try {
    window.localStorage.setItem(
      LAST_PASSAGE_CACHE_KEY,
      JSON.stringify({ version, bookIndex, chapter, verse })
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function formatVerseSelection(verseNums) {
  if (!verseNums || verseNums.length === 0) return '';
  const sorted = [...new Set(verseNums)].sort((a, b) => a - b);

  const ranges = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    if (curr === prev + 1) {
      prev = curr;
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = curr;
      prev = curr;
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return ranges.join(', ');
}
