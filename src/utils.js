export function safeFetchJSON(url) {
  return fetch(url).then(res => {
    if (!res.ok) throw new Error("Could not find data. Please check your inputs.");
    return res.json();
  });
}

export function shuffleArray(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function parseVerseRange(input, maxVerse) {
  if (!input) return null;
  const clean = input.trim();

  if (clean.includes("-")) {
    const [start, end] = clean.split("-").map(v => parseInt(v.trim(), 10));
    if (isNaN(start) || isNaN(end) || start < 1 || end < start || end > maxVerse) return null;
    return { start, end };
  }

  const single = parseInt(clean, 10);
  if (isNaN(single) || single < 1 || single > maxVerse) return null;
  return { start: single, end: single };
}

export function removeAccents(str) {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function normalizeWord(str) {
  if (!str) return "";
  return removeAccents(str.toLowerCase()).replace(/[^\p{L}\p{N}]/gu, "");
}

export function shuffleDifferent(array, getKey = (item) => item) {
  if (array.length <= 1) return [...array];
  const originalKeys = array.map(getKey);

  for (let attempt = 0; attempt < 5; attempt++) {
    const shuffled = shuffleArray(array);
    const isSame = shuffled.every((item, idx) => getKey(item) === originalKeys[idx]);
    if (!isSame) return shuffled;
  }

  const fallback = [...array];
  [fallback[0], fallback[1]] = [fallback[1], fallback[0]];
  return fallback;
}

export function splitTokensIntoPhrases(tokens) {
  const allWords = tokens.filter(t => t.type === "word");
  if (allWords.length <= 3) {
    // Very short verse: scramble word-by-word
    return allWords.map((w, idx) => ({
      id: idx,
      wordIds: [w.id],
      text: w.value
    }));
  }

  const chunks = [];
  let currentTokens = [];
  let currentWordIds = [];

  const flushChunk = () => {
    if (currentWordIds.length === 0) return;
    chunks.push({
      id: chunks.length,
      wordIds: [...currentWordIds],
      text: currentTokens.map(t => t.value).join("").trim()
    });
    currentTokens = [];
    currentWordIds = [];
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    if (token.type === "word") {
      currentTokens.push(token);
      currentWordIds.push(token.id);
    } else if (token.type === "punct") {
      currentTokens.push(token);
      if (/[,.;:!?—]/.test(token.value) && currentWordIds.length >= 2) {
        flushChunk();
      }
    } else if (token.type === "space") {
      if (currentWordIds.length >= 3) {
        flushChunk();
      } else if (currentTokens.length > 0) {
        currentTokens.push(token);
      }
    }
  }

  if (currentWordIds.length > 0) {
    // Avoid a 1-word orphan chunk at the end when possible
    if (chunks.length > 0 && currentWordIds.length === 1 && chunks[chunks.length - 1].wordIds.length <= 3) {
      const prev = chunks[chunks.length - 1];
      prev.wordIds.push(...currentWordIds);
      const tailText = currentTokens.map(t => t.value).join("").trim();
      prev.text = `${prev.text} ${tailText}`.trim();
    } else {
      flushChunk();
    }
  } else if (currentTokens.length > 0 && chunks.length > 0) {
    // Attach trailing punctuation (e.g. closing quote) to last chunk
    const tailText = currentTokens.map(t => t.value).join("").trim();
    if (tailText) {
      chunks[chunks.length - 1].text = `${chunks[chunks.length - 1].text}${tailText}`;
    }
  }

  return chunks;
}

const EQUIVALENT_WORD_GROUPS = [
  ["for", "four"],
  ["to", "too", "two", "2", "dos", "deux"],
  ["one", "won", "1", "uno", "un", "une"],
  ["three", "3", "tres", "trois"],
  ["four", "4", "cuatro", "quatre"],
  ["five", "5", "cinco", "cinq"],
  ["six", "6", "seis"],
  ["seven", "7", "siete", "sept"],
  ["eight", "ate", "8", "ocho", "huit"],
  ["nine", "9", "nueve", "neuf"],
  ["ten", "10", "diez", "dix"],
  ["twelve", "12", "doce", "douze"],
  ["forty", "40", "cuarenta", "quarante"],
  ["son", "sun"],
  ["know", "no"],
  ["their", "there", "theyre"],
  ["your", "youre"],
  ["peace", "piece"],
  ["soul", "sole"],
  ["see", "sea"],
  ["hear", "here"],
  ["our", "hour"],
  ["be", "bee"],
  ["by", "buy"],
  ["in", "inn"],
  ["not", "knot"],
  ["whole", "hole"],
  ["lord", "laud"],
  ["him", "hymn"],
  ["eye", "i"],
  ["sent", "cent", "scent"],
  ["die", "dye"],
  ["weak", "week"],
  ["way", "weigh"],
  ["made", "maid"],
  ["meet", "meat"],
  ["bread", "bred"],
  ["pray", "prey"],
  ["praise", "prays"],
  ["reign", "rain"],
  ["throne", "thrown"],
  ["yoke", "yolk"],
  ["holy", "wholly"],
  ["aloud", "allowed"],
  ["great", "grate"],
  ["might", "mite"],
  ["night", "knight"],
  ["right", "write"],
  ["light", "lite"],
  ["wait", "weight"],
  ["heal", "heel"],
  ["steal", "steel"],
  ["through", "threw"],
  ["sow", "so", "sew"],
  ["woe", "whoa"],
  ["unto", "onto"],
  ["thy", "die"],
  ["thee", "the"],
  ["ye", "yeah"],
  ["verdad", "verdad"],
  ["vez", "ves"],
  ["voz", "vos"],
  ["has", "haz"],
  ["hecho", "echo"],
  ["haya", "alla"],
  ["vaya", "valla"],
  ["sino", "si"],
  ["mas", "mas"],
  ["aun", "aun"],
  ["saint", "sein", "sain"],
  ["paix", "paie"],
  ["foi", "fois", "foie"],
  ["voix", "voie", "vois"],
  ["dieu", "dieux"],
  ["fils", "fil"],
  ["mer", "mere"],
  ["sang", "sans", "cent"],
  ["tout", "tous"],
  ["ver", "vers", "verre"],
  ["air", "ere", "erre"]
];

const EQUIVALENT_MAP = new Map();
for (const group of EQUIVALENT_WORD_GROUPS) {
  for (const word of group) {
    if (!EQUIVALENT_MAP.has(word)) {
      EQUIVALENT_MAP.set(word, new Set());
    }
    for (const peer of group) {
      EQUIVALENT_MAP.get(word).add(peer);
    }
  }
}

function levenshteinDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let curr = new Array(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

export function isSpokenWordMatch(spokenRaw, targetRaw) {
  const spoken = normalizeWord(spokenRaw);
  const target = normalizeWord(targetRaw);
  if (!spoken || !target) return false;
  if (spoken === target) return true;

  const eq = EQUIVALENT_MAP.get(target);
  if (eq && eq.has(spoken)) return true;

  // Forgiving fuzzy match for longer words / biblical names
  if (target.length >= 5 && Math.abs(spoken.length - target.length) <= 2) {
    const maxDist = target.length >= 9 ? 2 : 1;
    if (levenshteinDistance(spoken, target) <= maxDist) return true;
  }

  return false;
}

export function tokenizeText(text) {
  const regex = /(\s+|[^\p{L}\p{N}_]+|[\p{L}\p{N}_]+)/gu;
  const rawTokens = text.match(regex) || [];

  return rawTokens.map((value, index) => {
    let type = "word";
    if (/^\s+$/.test(value)) type = "space";
    else if (/^[^\p{L}\p{N}_]+$/u.test(value)) type = "punct";
    return { id: index, type, value };
  });
}
