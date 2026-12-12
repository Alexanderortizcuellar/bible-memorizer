import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { tokenizeText } from './utils';
import { modes, matchSpokenWords } from './modes';
import { useSpeechRecognition } from './useSpeechRecognition';
import { ModeMenu } from './ModeMenu';
import { BibleReader } from './BibleReader';
import { BiblePicker } from './BiblePicker';
import { SettingsModal } from './SettingsModal';
import {
  fetchBooks,
  fetchChapter,
  getVersionMeta,
  loadCachedPassage,
  saveCachedPassage,
  formatVerseSelection
} from './bibleService';
import {
  loadSettings,
  saveSettings,
  applyThemeToDocument,
  getFontSizeClasses
} from './settingsService';

function App() {
  const [initialPassage] = useState(() => loadCachedPassage());
  const [settings, setSettings] = useState(() => {
    const initial = loadSettings();
    applyThemeToDocument(initial.theme);
    return initial;
  });
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Screens: "read" (main Bible reader), "picker" (book/chapter/verse selector), "memorize"
  const [screen, setScreen] = useState("read");
  const [activeMode, setActiveMode] = useState(null);

  const [version, setVersion] = useState(initialPassage.version);
  const [bookIndex, setBookIndex] = useState(initialPassage.bookIndex);
  const [chapter, setChapter] = useState(initialPassage.chapter);
  const [focusVerse, setFocusVerse] = useState(initialPassage.verse);
  const [focusNonce, setFocusNonce] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);

  const [booksByVersion, setBooksByVersion] = useState({});
  const [loadedChapter, setLoadedChapter] = useState({ key: null, verses: [], error: null });

  const [versesData, setVersesData] = useState([]);
  const [currentVerseIndex, setCurrentVerseIndex] = useState(0);

  const [modeState, setModeState] = useState(null);
  const [feedbackStatus, setFeedbackStatus] = useState(null);
  const [feedbackTargetId, setFeedbackTargetId] = useState(null);
  const [wrongItemId, setWrongItemId] = useState(null);

  // Track mistakes per word for the heatmap color coding
  const [wordMistakes, setWordMistakes] = useState({});

  // Sync theme to document & persist settings in localStorage
  useEffect(() => {
    applyThemeToDocument(settings.theme);
    saveSettings(settings);
  }, [settings]);

  const fontSizeClasses = getFontSizeClasses(settings.fontSize);

  const booksData = booksByVersion[version] || null;
  const currentBookObj = useMemo(
    () => booksData?.find(b => b.index === bookIndex) || null,
    [booksData, bookIndex]
  );
  const bookName = currentBookObj ? currentBookObj.name : '';

  // Respect per-translation chapter counts (e.g., Joel has 4 and Malachi has 3 in sg21)
  const effectiveChapter = currentBookObj
    ? Math.min(chapter, currentBookObj.chapters)
    : chapter;

  const chapterKey = `${version}:${bookIndex}:${effectiveChapter}:${retryNonce}`;
  const hasLoadResult = loadedChapter.key === chapterKey;
  const chapterLoading = !hasLoadResult && (!currentBookObj ? loadedChapter.key !== `books-err:${version}:${retryNonce}` : true);
  const chapterVerses = hasLoadResult ? loadedChapter.verses : [];
  const chapterError = hasLoadResult
    ? loadedChapter.error
    : (loadedChapter.key === `books-err:${version}:${retryNonce}` ? loadedChapter.error : null);

  // Persist latest opened passage in localStorage
  useEffect(() => {
    saveCachedPassage({ version, bookIndex, chapter: effectiveChapter, verse: focusVerse });
  }, [version, bookIndex, effectiveChapter, focusVerse]);

  // Fetch books list for the active translation
  useEffect(() => {
    let active = true;
    fetchBooks(version)
      .then(data => {
        if (!active) return;
        setBooksByVersion(prev => ({ ...prev, [version]: data }));
      })
      .catch(err => {
        if (!active) return;
        setLoadedChapter({
          key: `books-err:${version}:${retryNonce}`,
          verses: [],
          error: err.message || 'Could not load Bible books.'
        });
      });

    return () => {
      active = false;
    };
  }, [version, retryNonce]);

  // Fetch current chapter verses once books metadata for this version is known
  useEffect(() => {
    if (!currentBookObj) return;
    let active = true;
    fetchChapter(version, bookIndex, effectiveChapter)
      .then(data => {
        if (!active) return;
        setLoadedChapter({ key: chapterKey, verses: data.verses, error: null });
      })
      .catch(err => {
        if (!active) return;
        setLoadedChapter({
          key: chapterKey,
          verses: [],
          error: err.message || 'Could not load chapter.'
        });
      });

    return () => {
      active = false;
    };
  }, [version, bookIndex, effectiveChapter, chapterKey, currentBookObj]);

  // Keep synchronous ref for real-time speech recognition callbacks
  const speakSessionRef = useRef({
    active: false,
    index: 0,
    order: [],
    tokens: []
  });

  const activeVerseObj = versesData[currentVerseIndex];
  const activeTokens = useMemo(
    () => (activeVerseObj ? activeVerseObj.tokens : []),
    [activeVerseObj]
  );

  useEffect(() => {
    if (activeMode === "speak" && modeState) {
      speakSessionRef.current = {
        active: true,
        index: modeState.index,
        order: modeState.order,
        tokens: activeTokens
      };
    } else {
      speakSessionRef.current.active = false;
    }
  }, [activeMode, modeState, activeTokens]);

  const versionMeta = getVersionMeta(version);
  const speechLang = versionMeta.speechLang;
  const stopListeningRef = useRef(null);

  const handleSpokenWords = useCallback((pendingWords) => {
    const session = speakSessionRef.current;
    if (!session.active) return 0;

    const { nextIndex, consumedCount } = matchSpokenWords(
      session.index,
      session.order,
      session.tokens,
      pendingWords
    );

    if (nextIndex > session.index) {
      const matchedTargetId = session.order[nextIndex - 1];
      session.index = nextIndex;

      setFeedbackTargetId(matchedTargetId);
      setFeedbackStatus('correct');
      setTimeout(() => setFeedbackStatus(null), 250);

      setModeState(prev => {
        if (!prev) return prev;
        return modes.speak.action(prev, session.tokens, {
          type: 'advance',
          nextIndex
        });
      });

      if (nextIndex >= session.order.length && stopListeningRef.current) {
        stopListeningRef.current();
      }
    }

    return consumedCount;
  }, []);

  const {
    isSupported: isSpeechSupported,
    isListening,
    transcript,
    speechError,
    toggleListening,
    stopListening,
    resetTranscript
  } = useSpeechRecognition({
    lang: speechLang,
    onWords: handleSpokenWords
  });

  useEffect(() => {
    stopListeningRef.current = stopListening;
  }, [stopListening]);

  // Bible navigation helpers
  const hasPrevChapter = bookIndex > 1 || effectiveChapter > 1;
  const hasNextChapter = currentBookObj
    ? (effectiveChapter < currentBookObj.chapters || bookIndex < 66)
    : bookIndex < 66;

  function handlePrevChapter() {
    if (effectiveChapter > 1) {
      setChapter(effectiveChapter - 1);
      setFocusVerse(1);
      setFocusNonce(n => n + 1);
    } else if (bookIndex > 1 && booksData) {
      const prevBook = booksData.find(b => b.index === bookIndex - 1);
      if (prevBook) {
        setBookIndex(prevBook.index);
        setChapter(prevBook.chapters);
        setFocusVerse(1);
        setFocusNonce(n => n + 1);
      }
    }
  }

  function handleNextChapter() {
    if (currentBookObj && effectiveChapter < currentBookObj.chapters) {
      setChapter(effectiveChapter + 1);
      setFocusVerse(1);
      setFocusNonce(n => n + 1);
    } else if (bookIndex < 66) {
      setBookIndex(bookIndex + 1);
      setChapter(1);
      setFocusVerse(1);
      setFocusNonce(n => n + 1);
    }
  }

  function handlePickerSelect({ bookIndex: nextBookIdx, chapter: nextChapter, verse: nextVerse }) {
    setBookIndex(nextBookIdx);
    setChapter(nextChapter);
    setFocusVerse(nextVerse);
    setFocusNonce(n => n + 1);
    setScreen("read");
  }

  function handleStartMemorizeFromReader(selectedVerses) {
    if (!selectedVerses || selectedVerses.length === 0) return;

    const parsedVerses = selectedVerses.map(v => ({
      verseNum: v.verseNum,
      tokens: tokenizeText(v.text)
    }));

    stopListening();
    resetTranscript();
    setFocusVerse(parsedVerses[0].verseNum);
    setVersesData(parsedVerses);
    setCurrentVerseIndex(0);
    setActiveMode(null);
    setModeState(null);
    setWordMistakes({});
    setWrongItemId(null);
    setScreen("memorize");
  }

  function startMode(newMode) {
    if (newMode === "order" && versesData.length < 2) return;

    stopListening();
    resetTranscript();
    setActiveMode(newMode);

    if (newMode === "order") {
      setModeState(modes.order.initialize(versesData));
    } else {
      const currentTokens = versesData[currentVerseIndex].tokens;
      const initialState = modes[newMode].initialize(currentTokens);
      setModeState(initialState);
      if (newMode === "speak") {
        speakSessionRef.current = {
          active: true,
          index: initialState.index,
          order: initialState.order,
          tokens: currentTokens
        };
      }
    }

    setFeedbackStatus(null);
    setFeedbackTargetId(null);
    setWrongItemId(null);
    setWordMistakes({});
  }

  function handleVerseChange(newIndex) {
    if (newIndex >= 0 && newIndex < versesData.length) {
      stopListening();
      resetTranscript();
      setCurrentVerseIndex(newIndex);
      if (activeMode && activeMode !== "order") {
        const nextTokens = versesData[newIndex].tokens;
        const initialState = modes[activeMode].initialize(nextTokens);
        setModeState(initialState);
        if (activeMode === "speak") {
          speakSessionRef.current = {
            active: true,
            index: initialState.index,
            order: initialState.order,
            tokens: nextTokens
          };
        }
        setFeedbackStatus(null);
        setFeedbackTargetId(null);
        setWrongItemId(null);
        setWordMistakes({});
      }
    }
  }

  function handleAction(payload) {
    if (!modeState || !activeMode) return;

    if (activeMode === "order") {
      const oldIndex = modeState.index;
      const newState = modes.order.action(modeState, versesData, payload);

      if (payload?.type !== "hint") {
        if (newState.index > oldIndex) {
          setFeedbackStatus('correct');
          setWrongItemId(null);
          setTimeout(() => setFeedbackStatus(null), 250);
        } else if (payload?.verseNum != null) {
          setFeedbackStatus('incorrect');
          setWrongItemId(payload.verseNum);
          setTimeout(() => {
            setFeedbackStatus(null);
            setWrongItemId(null);
          }, 350);
        }
      }

      setModeState(newState);
      return;
    }

    const currentTokens = versesData[currentVerseIndex].tokens;
    const expectedId = modeState.order ? modeState.order[modeState.index] : null;
    const oldIndex = modeState.index;

    const newState = modes[activeMode].action(modeState, currentTokens, payload);

    // Feedback and Mistake Tracking Logic
    if (activeMode === 'pick' || activeMode === 'type') {
      if (newState.index > oldIndex) {
        setFeedbackTargetId(expectedId);
        setFeedbackStatus('correct');
        setTimeout(() => setFeedbackStatus(null), 250);
      } else if (payload) {
        setFeedbackTargetId(expectedId);
        setFeedbackStatus('incorrect');

        setWordMistakes(prev => ({
          ...prev,
          [expectedId]: (prev[expectedId] || 0) + 1
        }));

        setTimeout(() => setFeedbackStatus(null), 350);
      }
    } else if (activeMode === 'scramble') {
      const expectedChunk = modeState.chunks[oldIndex];
      const targetWordId = expectedChunk?.wordIds?.[0] ?? null;

      if (newState.index > oldIndex) {
        setFeedbackTargetId(targetWordId);
        setFeedbackStatus('correct');
        setWrongItemId(null);
        setTimeout(() => setFeedbackStatus(null), 250);
      } else if (payload) {
        setFeedbackTargetId(targetWordId);
        setFeedbackStatus('incorrect');
        setWrongItemId(payload.id);

        if (targetWordId != null) {
          setWordMistakes(prev => ({
            ...prev,
            [targetWordId]: (prev[targetWordId] || 0) + 1
          }));
        }

        setTimeout(() => {
          setFeedbackStatus(null);
          setWrongItemId(null);
        }, 350);
      }
    } else if (activeMode === 'speak' && payload?.type === 'peek') {
      if (newState.index > oldIndex) {
        setWordMistakes(prev => ({
          ...prev,
          [expectedId]: (prev[expectedId] || 0) + 1
        }));
        if (newState.index >= newState.order.length) {
          stopListening();
        }
      }
    }

    setModeState(newState);
  }

  function exitMode() {
    stopListening();
    resetTranscript();
    setActiveMode(null);
    setModeState(null);
    setWrongItemId(null);
    setWordMistakes({});
  }

  function goBackToReader() {
    stopListening();
    resetTranscript();
    setScreen("read");
    setActiveMode(null);
    setModeState(null);
    setWrongItemId(null);
    setFocusNonce(n => n + 1);
  }

  const settingsModalElem = settingsOpen ? (
    <SettingsModal
      settings={settings}
      onChange={setSettings}
      onClose={() => setSettingsOpen(false)}
    />
  ) : null;

  /* --- Bible Picker Screen --- */
  if (screen === "picker") {
    return (
      <>
        <BiblePicker
          books={booksData}
          version={version}
          onVersionChange={setVersion}
          currentBookIndex={bookIndex}
          currentChapter={effectiveChapter}
          currentVerse={focusVerse}
          onSelect={handlePickerSelect}
          onClose={() => setScreen("read")}
        />
        {settingsModalElem}
      </>
    );
  }

  /* --- Bible Reader Screen (Main Screen) --- */
  if (screen === "read") {
    return (
      <>
        <BibleReader
          version={version}
          onVersionChange={setVersion}
          bookName={bookName}
          bookIndex={bookIndex}
          chapter={effectiveChapter}
          verses={chapterVerses}
          loading={chapterLoading}
          error={chapterError}
          onRetry={() => setRetryNonce(n => n + 1)}
          focusVerse={focusVerse}
          focusNonce={focusNonce}
          hasPrevChapter={hasPrevChapter}
          hasNextChapter={hasNextChapter}
          onPrevChapter={handlePrevChapter}
          onNextChapter={handleNextChapter}
          onOpenPicker={() => setScreen("picker")}
          onOpenSettings={() => setSettingsOpen(true)}
          onMemorize={handleStartMemorizeFromReader}
          fontSizeClass={fontSizeClasses.readerClass}
          showHeadings={settings.showHeadings}
        />
        {settingsModalElem}
      </>
    );
  }

  /* --- Memorize Screen --- */
  const totalWords = activeTokens.filter(t => t.type === "word").length;
  const memorizeVerseLabel = formatVerseSelection(versesData.map(v => v.verseNum));

  const progress = (activeMode && modeState) ? modes[activeMode].getProgress(modeState, totalWords) : 0;
  const isDone = (activeMode && modeState)
    ? (activeMode === "order"
      ? modes.order.isComplete(modeState)
      : modes[activeMode].isComplete(modeState, activeTokens))
    : false;

  // Precompute revealed word IDs for phrase scramble mode
  let scrambleRevealedWords = null;
  let scrambleCurrentChunkWords = null;
  if (activeMode === "scramble" && modeState) {
    scrambleRevealedWords = new Set();
    for (let i = 0; i < modeState.index; i++) {
      for (const wId of modeState.chunks[i].wordIds) {
        scrambleRevealedWords.add(wId);
      }
    }
    const activeChunk = modeState.chunks[modeState.index];
    scrambleCurrentChunkWords = activeChunk ? new Set(activeChunk.wordIds) : new Set();
  }

  function renderTokens() {
    return activeTokens.map((token, index) => {
      const verseNumElem = index === 0 ? <sup key={`v-${activeVerseObj.verseNum}`} className="text-accent font-sans font-bold mr-1 text-sm md:text-base select-none">{activeVerseObj.verseNum}</sup> : null;

      if (token.type !== "word") {
        return <span key={token.id}>{verseNumElem}{token.value}</span>;
      }

      // Train Mode: toggle between full verse and first-letter-only view (tap any word to peek)
      if (activeMode === "train" && modeState) {
        if (modeState.firstLetterOnly) {
          const isPeeked = modeState.peeked.has(token.id);
          if (isPeeked) {
            return (
              <span
                key={token.id}
                onClick={() => handleAction({ type: "peek", id: token.id })}
                className="text-accent underline decoration-accent-ring underline-offset-4 cursor-pointer rounded px-0.5 transition-colors"
                title="Tap to hide back to first letter"
              >
                {verseNumElem}{token.value}
              </span>
            );
          }

          const firstChar = token.value[0];
          const restChars = token.value.slice(1);
          return (
            <span
              key={token.id}
              onClick={() => handleAction({ type: "peek", id: token.id })}
              className="cursor-pointer hover:bg-accent-soft rounded px-[1px] transition-colors"
              title="Tap to peek word"
            >
              {verseNumElem}
              <span className="text-ink font-semibold">{firstChar}</span>
              {restChars && (
                <span className="text-transparent border-b-2 border-line-strong select-none">
                  {restChars}
                </span>
              )}
            </span>
          );
        }

        return (
          <span key={token.id} className="text-ink transition-colors duration-200">
            {verseNumElem}{token.value}
          </span>
        );
      }

      let isHidden = false;
      let isCurrentTarget = false;

      if (activeMode === "hide" && modeState) {
        isHidden = modeState.hidden.has(token.id);
      } else if ((activeMode === "pick" || activeMode === "type" || activeMode === "speak") && modeState) {
        const tIndex = modeState.order.indexOf(token.id);
        isHidden = tIndex >= modeState.index;
        isCurrentTarget = tIndex === modeState.index;
      } else if (activeMode === "scramble" && scrambleRevealedWords) {
        isHidden = !scrambleRevealedWords.has(token.id);
        isCurrentTarget = scrambleCurrentChunkWords.has(token.id);
      }

      // Hidden block styling
      let blockClasses = "bg-hidden-word text-transparent rounded px-1 mx-[1px] select-none inline-block transition-colors duration-200";

      const isFeedbackHit =
        (activeMode === "scramble" && isCurrentTarget && feedbackStatus) ||
        (token.id === feedbackTargetId && feedbackStatus);

      if (isHidden && isFeedbackHit) {
        if (feedbackStatus === 'incorrect') {
          blockClasses = "bg-red-500/15 text-transparent rounded px-1 mx-[1px] ring-1 ring-red-400 animate-shake inline-block";
        } else if (feedbackStatus === 'correct') {
          blockClasses = "bg-emerald-500/20 text-transparent rounded px-1 mx-[1px] ring-1 ring-emerald-400 inline-block";
        }
      } else if (isHidden && isCurrentTarget && (activeMode === "speak" || activeMode === "type" || activeMode === "pick")) {
        blockClasses = activeMode === "speak" && isListening
          ? "bg-accent-soft text-transparent rounded px-1 mx-[1px] ring-2 ring-accent animate-pulse inline-block"
          : "bg-hidden-active text-transparent rounded px-1 mx-[1px] ring-1 ring-accent-ring inline-block";
      }

      if (isHidden) {
        return <span key={token.id}>{verseNumElem}<span className={blockClasses}>{token.value}</span></span>;
      }

      // Revealed word coloring based on mistake heatmap
      let revealedColor = "text-ink";
      if (wordMistakes[token.id]) {
        const mistakes = wordMistakes[token.id];
        if (mistakes === 1) revealedColor = "text-orange-400";
        else if (mistakes === 2) revealedColor = "text-orange-500";
        else if (mistakes >= 3) revealedColor = "text-red-500";
      }

      return <span key={token.id} className={`${revealedColor} transition-colors duration-300`}>{verseNumElem}{token.value}</span>;
    });
  }

  function renderOrderMode() {
    if (!modeState) return null;

    const placedVerses = modeState.correctOrder.slice(0, modeState.index);
    const remainingVerses = modeState.shuffled.filter(v => !modeState.placedVerseNums.has(v.verseNum));

    return (
      <div className="px-4 py-6 md:px-8 space-y-5 w-full">
        {/* Placed Verses */}
        {placedVerses.length > 0 && (
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5 px-1">
              <i className="fa-solid fa-check-double"></i> Ordered Passage
            </div>
            <div className="bg-surface rounded-xl border border-emerald-500/35 p-4 md:p-5 space-y-3 shadow-sm">
              {placedVerses.map(v => {
                const mistakes = modeState.mistakes[v.verseNum] || 0;
                let numColor = "text-accent";
                if (mistakes === 1) numColor = "text-orange-400";
                else if (mistakes === 2) numColor = "text-orange-500";
                else if (mistakes >= 3) numColor = "text-red-500";

                return (
                  <p key={v.verseNum} className="font-serif text-lg md:text-xl leading-relaxed text-ink animate-fade-in">
                    <sup className={`${numColor} font-sans font-bold mr-1.5 text-xs md:text-sm select-none`}>{v.verseNum}</sup>
                    {v.text}
                  </p>
                );
              })}
            </div>
          </div>
        )}

        {/* Shuffled Remaining Verses */}
        {remainingVerses.length > 0 && (
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-faint px-1">
              Tap verse {modeState.index + 1} of {modeState.correctOrder.length}
            </div>
            <div className="space-y-2.5">
              {remainingVerses.map(v => {
                const isWrong = wrongItemId === v.verseNum;
                const isHinted = modeState.hintVerseNum === v.verseNum;

                return (
                  <button
                    key={v.verseNum}
                    onClick={() => handleAction(v)}
                    className={`w-full text-left font-serif text-base md:text-lg leading-relaxed p-4 rounded-xl border transition-all active:scale-[0.99] shadow-sm
                      ${isWrong
                        ? 'bg-red-500/10 border-red-400 text-red-500 animate-shake'
                        : isHinted
                          ? 'bg-accent-soft border-accent text-ink ring-2 ring-accent-ring/50'
                          : 'bg-surface border-line-strong text-ink-body hover:border-ink-faint hover:bg-subtle/60'}`}
                  >
                    {v.text}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  const menuModes = [
    { id: "hide", icon: "fa-eye-slash", label: "Hide", disabled: false },
    { id: "train", icon: "fa-graduation-cap", label: "Train", disabled: false },
    { id: "pick", icon: "fa-hand-pointer", label: "Pick", disabled: false },
    { id: "scramble", icon: "fa-puzzle-piece", label: "Phrases", disabled: false },
    { id: "type", icon: "fa-font", label: "Type", disabled: false },
    { id: "speak", icon: "fa-microphone", label: "Speak", disabled: false },
    { id: "order", icon: "fa-list-ol", label: "Verses", disabled: versesData.length < 2 }
  ];

  return (
    <>
      <div className="flex flex-col h-[100dvh] w-full max-w-2xl mx-auto bg-surface animate-fade-in shadow-2xl md:my-0">

        {/* Top Header */}
        <div className="shrink-0 flex items-center justify-between p-4 border-b border-line relative bg-surface z-10">
          {activeMode && activeMode !== "train" && (
            <div className="absolute top-0 left-0 w-full h-1 bg-subtle">
              <div className="h-full bg-emerald-400 progress-bar" style={{ width: `${progress}%` }}></div>
            </div>
          )}

          {activeMode ? (
            <button onClick={exitMode} className="text-ink-muted hover:text-ink font-semibold text-sm flex items-center gap-2 px-2 py-1 transition-colors">
              <i className="fa-solid fa-chevron-left"></i> Menu
            </button>
          ) : (
            <button onClick={goBackToReader} className="text-ink-muted hover:text-ink font-semibold text-sm flex items-center gap-2 px-2 py-1 transition-colors">
              <i className="fa-solid fa-chevron-left"></i> Read
            </button>
          )}

          <div className="text-ink font-bold text-sm tracking-tight truncate px-2">
            {bookName} {effectiveChapter}{memorizeVerseLabel ? `:${memorizeVerseLabel}` : ''}{' '}
            <span className="text-ink-faint font-normal uppercase text-xs ml-1">{version}</span>
          </div>

          <div className="w-[68px] flex items-center justify-end shrink-0">
            {activeMode ? (
              <span className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                {menuModes.find(m => m.id === activeMode)?.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open settings"
                title="Theme & Reading Settings"
                className="w-8 h-8 rounded-full bg-subtle hover:bg-subtle-hover text-ink-muted hover:text-ink flex items-center justify-center transition-all active:scale-95"
              >
                <i className="fa-solid fa-gear text-xs"></i>
              </button>
            )}
          </div>
        </div>

        {/* Middle Verse Area */}
        <div className="flex-1 overflow-y-auto bg-reader reader-surface flex flex-col justify-between relative">

          {activeMode === "order" ? (
            renderOrderMode()
          ) : (
            <>
              {/* Verse Text Container */}
              <div className={`px-6 pt-8 pb-4 md:px-10 md:pt-12 font-serif text-ink-body w-full ${fontSizeClasses.memorizeClass}`}>
                {activeTokens && renderTokens()}
              </div>

              {/* Minimal Verse Navigator */}
              {versesData.length > 1 && (
                <div className="flex justify-between items-center px-6 py-4 bg-reader/80 border-t border-line mt-auto">
                  <button
                    onClick={() => handleVerseChange(currentVerseIndex - 1)}
                    disabled={currentVerseIndex === 0}
                    className="text-ink-muted hover:text-accent disabled:opacity-30 p-2 transition-colors flex items-center gap-1 text-sm font-semibold"
                  >
                    <i className="fa-solid fa-arrow-left"></i> Prev
                  </button>
                  <div className="text-xs font-bold text-ink-muted bg-surface px-3 py-1 rounded-full shadow-sm border border-line-strong/80">
                    Verse {currentVerseIndex + 1} of {versesData.length}
                  </div>
                  <button
                    onClick={() => handleVerseChange(currentVerseIndex + 1)}
                    disabled={currentVerseIndex === versesData.length - 1}
                    className="text-ink-muted hover:text-accent disabled:opacity-30 p-2 transition-colors flex items-center gap-1 text-sm font-semibold"
                  >
                    Next <i className="fa-solid fa-arrow-right"></i>
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Action Area */}
        <div className="shrink-0 bg-surface border-t border-line p-4 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.03)] z-10 min-h-[100px] max-h-[42vh] overflow-y-auto flex items-center justify-center">

          {/* Menu State */}
          {!activeMode && (
            <ModeMenu modes={menuModes} onSelect={startMode} />
          )}

          {/* Activity Completed State */}
          {activeMode && isDone && (
            <div className="flex flex-col items-center gap-3 w-full animate-fade-in py-1">
              <div className="text-emerald-500 font-bold text-lg flex items-center justify-center gap-2">
                <i className="fa-solid fa-circle-check"></i>
                {activeMode === "order" ? "Passage Ordered!" : "Verse Completed!"}
              </div>
              <button
                onClick={() => startMode(activeMode)}
                className="text-accent bg-accent-soft hover:opacity-85 font-semibold px-4 py-2 rounded-lg text-sm transition-opacity flex items-center gap-2"
              >
                <i className="fa-solid fa-rotate-right"></i> Restart Activity
              </button>
            </div>
          )}

          {/* Hide Mode */}
          {activeMode === "hide" && !isDone && (
            <button
              onClick={() => handleAction()}
              className="bg-btn hover:bg-btn-hover text-btn-text font-medium px-8 py-3 rounded-full transition-all shadow-md active:scale-95 text-sm"
            >
              Hide words
            </button>
          )}

          {/* Train (First-Letter) Mode */}
          {activeMode === "train" && modeState && (
            <div className="flex flex-col items-center gap-2.5 w-full">
              <div className="inline-flex bg-subtle p-1 rounded-full border border-line-strong/80">
                <button
                  onClick={() => handleAction({ type: "setMode", firstLetterOnly: false })}
                  className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all
                    ${!modeState.firstLetterOnly
                      ? 'bg-btn text-btn-text shadow-sm'
                      : 'text-ink-muted hover:text-ink'}`}
                >
                  Full Text
                </button>
                <button
                  onClick={() => handleAction({ type: "setMode", firstLetterOnly: true })}
                  className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all
                    ${modeState.firstLetterOnly
                      ? 'bg-btn text-btn-text shadow-sm'
                      : 'text-ink-muted hover:text-ink'}`}
                >
                  First Letters
                </button>
              </div>
              <p className="text-[11px] text-ink-faint">
                {modeState.firstLetterOnly
                  ? "Read aloud using the first letters • Tap any word to peek"
                  : "Read the full passage, then switch to First Letters"}
              </p>
            </div>
          )}

          {/* Pick Mode */}
          {activeMode === "pick" && !isDone && modeState && (
            <div className="grid grid-cols-2 gap-2 w-full max-w-sm mx-auto">
              {modeState.currentOptions && modeState.currentOptions.map((option, idx) => (
                <button
                  key={option.id + "-" + modeState.index + "-" + idx}
                  onClick={() => handleAction(option)}
                  className="bg-subtle border border-line-strong text-ink-body font-semibold uppercase hover:bg-subtle-hover rounded-lg px-2 py-3 transition-all active:scale-95 text-sm"
                >
                  {option.value}
                </button>
              ))}
            </div>
          )}

          {/* Phrase Scramble Mode */}
          {activeMode === "scramble" && !isDone && modeState && (
            <div className="flex flex-wrap justify-center gap-2 w-full py-1">
              {modeState.shuffledChunks
                .filter(chunk => !modeState.usedIds.has(chunk.id))
                .map(chunk => {
                  const isWrong = wrongItemId === chunk.id;
                  return (
                    <button
                      key={chunk.id}
                      onClick={() => handleAction(chunk)}
                      className={`border font-medium rounded-xl px-3.5 py-2 text-sm transition-all active:scale-95 shadow-xs
                        ${isWrong
                          ? 'bg-red-500/10 border-red-400 text-red-500 animate-shake'
                          : 'bg-subtle border-line-strong text-ink-body hover:bg-subtle-hover'}`}
                    >
                      {chunk.text}
                    </button>
                  );
                })}
            </div>
          )}

          {/* Type Mode */}
          {activeMode === "type" && !isDone && (
            <div className="w-full flex justify-center py-2">
              <input
                autoFocus
                maxLength={1}
                className={`border-2 rounded-xl text-center text-2xl font-bold w-14 h-14 focus:outline-none transition-all uppercase shadow-sm
                  ${feedbackStatus === 'incorrect' ? 'border-red-400 bg-red-500/10 text-red-500 animate-shake' :
                    feedbackStatus === 'correct' ? 'border-emerald-400 bg-emerald-500/10 text-emerald-500' :
                      'border-line-strong text-ink focus:border-accent bg-surface placeholder-ink-faint/50'}`}
                onChange={e => {
                  handleAction(e.target.value);
                  e.target.value = "";
                }}
                placeholder="A"
              />
            </div>
          )}

          {/* Speak (Web Speech Recognition) Mode */}
          {activeMode === "speak" && !isDone && modeState && (
            <div className="flex flex-col items-center gap-2.5 w-full py-1">
              {!isSpeechSupported ? (
                <div className="bg-amber-500/10 text-amber-600 border border-amber-500/30 px-4 py-2.5 rounded-xl text-xs text-center max-w-sm">
                  <i className="fa-solid fa-triangle-exclamation mr-1.5"></i>
                  Web Speech Recognition is not supported in this browser. Try Chrome, Edge, or Safari.
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={toggleListening}
                      className={`flex items-center gap-2.5 px-6 py-3 rounded-full font-semibold text-sm transition-all shadow-md active:scale-95
                        ${isListening
                          ? 'bg-red-500 hover:bg-red-600 text-white ring-4 ring-red-500/20'
                          : 'bg-btn hover:bg-btn-hover text-btn-text'}`}
                    >
                      <i className={`fa-solid ${isListening ? 'fa-stop' : 'fa-microphone'} ${isListening ? 'animate-pulse' : ''}`}></i>
                      {isListening ? 'Listening...' : 'Start Speaking'}
                      <span className="text-[10px] font-bold uppercase opacity-75 bg-white/15 px-1.5 py-0.5 rounded">
                        {versionMeta.shortLang}
                      </span>
                    </button>

                    <button
                      onClick={() => handleAction({ type: 'peek' })}
                      title="Reveal the next word if speech recognition gets stuck"
                      className="text-ink-muted hover:text-ink bg-subtle hover:bg-subtle-hover font-semibold px-3.5 py-3 rounded-full text-xs transition-all active:scale-95 flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-eye"></i> Peek
                    </button>
                  </div>

                  {speechError ? (
                    <p className="text-xs text-red-500 text-center max-w-sm">
                      <i className="fa-solid fa-circle-exclamation mr-1"></i>
                      {speechError}
                    </p>
                  ) : (
                    <p className="text-xs text-ink-faint text-center max-w-sm truncate px-2">
                      {transcript
                        ? <>Heard: <span className="text-ink-muted italic">“{transcript}”</span></>
                        : isListening
                          ? "Recite the verse aloud..."
                          : "Tap the microphone and recite the verse aloud"}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {/* Order (Verse Scramble) Mode */}
          {activeMode === "order" && !isDone && modeState && (
            <div className="flex items-center justify-between w-full max-w-sm px-2">
              <div className="text-xs font-semibold text-ink-muted">
                Ordered <span className="text-ink font-bold">{modeState.index}</span> of <span className="text-ink font-bold">{modeState.correctOrder.length}</span> verses
              </div>
              <button
                onClick={() => handleAction({ type: "hint" })}
                className="text-accent bg-accent-soft hover:opacity-85 font-semibold px-3.5 py-2 rounded-lg text-xs transition-opacity flex items-center gap-1.5 active:scale-95"
              >
                <i className="fa-solid fa-lightbulb"></i> Hint
              </button>
            </div>
          )}
        </div>

      </div>
      {settingsModalElem}
    </>
  );
}

export default App;
