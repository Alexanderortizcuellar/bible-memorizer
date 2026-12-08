import { HIDE_PERCENTAGE, MIN_HIDE_COUNT, PICK_OPTIONS_COUNT } from './constants.js';
import {
  shuffleArray,
  shuffleDifferent,
  removeAccents,
  normalizeWord,
  splitTokensIntoPhrases,
  isSpokenWordMatch
} from './utils.js';

export function generatePickOptionsForIndex(index, order, wordBank) {
  if (index >= order.length) return [];
  const correctId = order[index];
  const correct = wordBank.find(w => w.id === correctId);
  if (!correct) return [];

  const uniqueValues = new Set();
  uniqueValues.add(removeAccents(correct.value.toUpperCase()));

  const distractorPool = [];
  for (const w of shuffleArray(wordBank)) {
    const upperVal = removeAccents(w.value.toUpperCase());
    if (!uniqueValues.has(upperVal)) {
      uniqueValues.add(upperVal);
      distractorPool.push(w);
    }
  }

  const distractors = distractorPool.slice(0, PICK_OPTIONS_COUNT - 1);
  return shuffleArray([correct, ...distractors]);
}

export const modes = {
  hide: {
    initialize() { return { hidden: new Set() }; },
    action(state, tokens) {
      const wordIds = tokens.filter(t => t.type === "word").map(t => t.id);
      const remaining = wordIds.filter(id => !state.hidden.has(id));
      if (remaining.length === 0) return state;

      let amountToHide = Math.max(MIN_HIDE_COUNT, Math.floor(remaining.length * HIDE_PERCENTAGE));
      amountToHide = Math.min(amountToHide, remaining.length);

      const selected = shuffleArray(remaining).slice(0, amountToHide);
      const newSet = new Set(state.hidden);
      selected.forEach(id => newSet.add(id));
      return { hidden: newSet };
    },
    isComplete(state, tokens) {
      const totalWords = tokens.filter(t => t.type === "word").length;
      return state.hidden.size >= totalWords;
    },
    getProgress(state, totalWords) {
      return totalWords === 0 ? 0 : (state.hidden.size / totalWords) * 100;
    }
  },
  pick: {
    initialize(tokens) {
      const words = tokens.filter(t => t.type === "word");
      const order = words.map(t => t.id);
      const wordBank = words.map(t => ({ id: t.id, value: t.value }));
      const currentOptions = generatePickOptionsForIndex(0, order, wordBank);
      return { index: 0, order, wordBank, currentOptions };
    },
    action(state, tokens, payload) {
      if (!payload) return state;
      const expected = state.order[state.index];
      if (payload.id === expected) {
        const nextIndex = state.index + 1;
        return {
          ...state,
          index: nextIndex,
          currentOptions: generatePickOptionsForIndex(nextIndex, state.order, state.wordBank)
        };
      }
      return state;
    },
    isComplete(state) {
      return state.index >= state.order.length;
    },
    getProgress(state, totalWords) {
      return totalWords === 0 ? 0 : (state.index / totalWords) * 100;
    }
  },
  type: {
    initialize(tokens) {
      const words = tokens.filter(t => t.type === "word");
      return { index: 0, order: words.map(t => t.id) };
    },
    action(state, tokens, payload) {
      if (!payload) return state;
      const expectedId = state.order[state.index];
      const token = tokens.find(t => t.id === expectedId);
      if (!token) return state;

      const userChar = removeAccents(payload.toLowerCase());
      const expectedChar = removeAccents(token.value[0].toLowerCase());

      if (userChar === expectedChar) return { ...state, index: state.index + 1 };
      return state;
    },
    isComplete(state) {
      return state.index >= state.order.length;
    },
    getProgress(state, totalWords) {
      return totalWords === 0 ? 0 : (state.index / totalWords) * 100;
    }
  },
  train: {
    initialize() {
      return { firstLetterOnly: true, peeked: new Set() };
    },
    action(state, tokens, payload) {
      if (!payload || payload.type === "toggle") {
        return {
          firstLetterOnly: !state.firstLetterOnly,
          peeked: new Set()
        };
      }
      if (payload.type === "setMode") {
        return {
          firstLetterOnly: Boolean(payload.firstLetterOnly),
          peeked: new Set()
        };
      }
      if (payload.type === "peek" && payload.id != null) {
        if (!state.firstLetterOnly) return state;
        const nextPeeked = new Set(state.peeked);
        if (nextPeeked.has(payload.id)) {
          nextPeeked.delete(payload.id);
        } else {
          nextPeeked.add(payload.id);
        }
        return { ...state, peeked: nextPeeked };
      }
      return state;
    },
    isComplete() {
      return false;
    },
    getProgress() {
      return 0;
    }
  },
  scramble: {
    initialize(tokens) {
      const chunks = splitTokensIntoPhrases(tokens);
      const shuffledChunks = shuffleDifferent(chunks, c => c.id);
      return {
        index: 0,
        chunks,
        shuffledChunks,
        usedIds: new Set(),
        lastWrongChunkId: null
      };
    },
    action(state, tokens, payload) {
      if (!payload || state.usedIds.has(payload.id)) return state;
      const expected = state.chunks[state.index];
      if (!expected) return state;

      const isMatch =
        payload.id === expected.id ||
        normalizeWord(payload.text) === normalizeWord(expected.text);

      if (isMatch) {
        const nextUsed = new Set(state.usedIds);
        nextUsed.add(payload.id);
        return {
          ...state,
          index: state.index + 1,
          usedIds: nextUsed,
          lastWrongChunkId: null
        };
      }

      return {
        ...state,
        lastWrongChunkId: payload.id
      };
    },
    isComplete(state) {
      return state.index >= state.chunks.length;
    },
    getProgress(state) {
      return state.chunks.length === 0 ? 0 : (state.index / state.chunks.length) * 100;
    }
  },
  order: {
    initialize(versesData) {
      const items = versesData.map(v => ({
        verseNum: v.verseNum,
        text: v.tokens.map(t => t.value).join("").trim()
      }));
      const shuffled = shuffleDifferent(items, v => v.verseNum);
      return {
        index: 0,
        correctOrder: items,
        shuffled,
        placedVerseNums: new Set(),
        mistakes: {},
        lastWrongVerseNum: null,
        hintVerseNum: null
      };
    },
    action(state, _unused, payload) {
      if (!payload) return state;
      if (payload.type === "hint") {
        const expected = state.correctOrder[state.index];
        return expected ? { ...state, hintVerseNum: expected.verseNum } : state;
      }
      if (state.placedVerseNums.has(payload.verseNum)) return state;

      const expected = state.correctOrder[state.index];
      if (!expected) return state;

      if (payload.verseNum === expected.verseNum) {
        const nextPlaced = new Set(state.placedVerseNums);
        nextPlaced.add(payload.verseNum);
        return {
          ...state,
          index: state.index + 1,
          placedVerseNums: nextPlaced,
          lastWrongVerseNum: null,
          hintVerseNum: null
        };
      }

      return {
        ...state,
        lastWrongVerseNum: payload.verseNum,
        mistakes: {
          ...state.mistakes,
          [expected.verseNum]: (state.mistakes[expected.verseNum] || 0) + 1
        }
      };
    },
    isComplete(state) {
      return state.index >= state.correctOrder.length;
    },
    getProgress(state) {
      return state.correctOrder.length === 0
        ? 0
        : (state.index / state.correctOrder.length) * 100;
    }
  },
  speak: {
    initialize(tokens) {
      const words = tokens.filter(t => t.type === "word");
      return {
        index: 0,
        order: words.map(t => t.id)
      };
    },
    action(state, tokens, payload) {
      if (!payload) return state;

      if (payload.type === "peek") {
        if (state.index >= state.order.length) return state;
        return { ...state, index: state.index + 1 };
      }

      if (payload.type === "advance" && typeof payload.nextIndex === "number") {
        const clamped = Math.min(payload.nextIndex, state.order.length);
        return clamped > state.index ? { ...state, index: clamped } : state;
      }

      return state;
    },
    isComplete(state) {
      return state.index >= state.order.length;
    },
    getProgress(state, totalWords) {
      return totalWords === 0 ? 0 : (state.index / totalWords) * 100;
    }
  }
};

export function matchSpokenWords(startIndex, order, tokens, spokenWords) {
  if (!spokenWords || spokenWords.length === 0 || startIndex >= order.length) {
    return { nextIndex: startIndex, consumedCount: 0 };
  }

  const tokenMap = new Map();
  for (const t of tokens) {
    if (t.type === "word") tokenMap.set(t.id, t);
  }

  let idx = startIndex;
  let consumedCount = 0;

  for (let i = 0; i < spokenWords.length; i++) {
    if (idx >= order.length) break;

    const spoken = spokenWords[i];
    const targetToken = tokenMap.get(order[idx]);
    if (!targetToken) break;

    // 1. Direct / fuzzy / homophone match
    if (isSpokenWordMatch(spoken, targetToken.value)) {
      idx += 1;
      consumedCount = i + 1;
      continue;
    }

    // 2. 1-word lookahead when recognizer drops a short connector word or next 2 words align
    if (idx + 1 < order.length) {
      const nextToken = tokenMap.get(order[idx + 1]);
      if (nextToken && isSpokenWordMatch(spoken, nextToken.value)) {
        const isShortTarget = normalizeWord(targetToken.value).length <= 3;
        const confirmsFollowingWord =
          i + 1 < spokenWords.length &&
          idx + 2 < order.length &&
          isSpokenWordMatch(spokenWords[i + 1], tokenMap.get(order[idx + 2])?.value);

        if (isShortTarget || confirmsFollowingWord) {
          idx += 2;
          consumedCount = i + 1;
          continue;
        }
      }
    }
  }

  return { nextIndex: idx, consumedCount };
}
