import { useState, useEffect, useRef, useMemo } from 'react';
import { SUPPORTED_VERSIONS, formatVerseSelection } from './bibleService';

export function BibleReader({
  version,
  onVersionChange,
  bookName,
  bookIndex,
  chapter,
  verses,
  loading,
  error,
  onRetry,
  focusVerse,
  focusNonce,
  hasPrevChapter,
  hasNextChapter,
  onPrevChapter,
  onNextChapter,
  onOpenPicker,
  onOpenSettings,
  onMemorize,
  fontSizeClass,
  showHeadings
}) {
  const [selectedSet, setSelectedSet] = useState(() => new Set());
  const [highlightedVerse, setHighlightedVerse] = useState(null);

  const scrollContainerRef = useRef(null);
  const verseRefs = useRef({});
  const highlightTimerRef = useRef(null);

  // Clear selection when moving to a different book or chapter
  const chapterKey = `${bookIndex}:${chapter}`;
  const [prevChapterKey, setPrevChapterKey] = useState(chapterKey);
  if (prevChapterKey !== chapterKey) {
    setPrevChapterKey(chapterKey);
    if (selectedSet.size > 0) {
      setSelectedSet(new Set());
    }
  }

  // Scroll to target verse when chapter loads or picker jumps to a verse
  useEffect(() => {
    if (loading || verses.length === 0) return;

    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }

    if (focusVerse && focusVerse > 1) {
      const targetEl = verseRefs.current[focusVerse];
      if (targetEl) {
        const frameId = requestAnimationFrame(() => {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setHighlightedVerse(focusVerse);
          highlightTimerRef.current = setTimeout(() => {
            setHighlightedVerse(null);
          }, 2200);
        });
        return () => cancelAnimationFrame(frameId);
      }
    } else if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [loading, verses, focusVerse, focusNonce, bookIndex, chapter]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const selectedVersesList = useMemo(() => {
    if (selectedSet.size === 0) return [];
    return verses.filter(v => selectedSet.has(v.verseNum));
  }, [verses, selectedSet]);

  const selectedNums = useMemo(
    () => selectedVersesList.map(v => v.verseNum),
    [selectedVersesList]
  );

  const hasGapInSelection = useMemo(() => {
    if (selectedNums.length < 2) return false;
    const min = selectedNums[0];
    const max = selectedNums[selectedNums.length - 1];
    return max - min + 1 > selectedNums.length;
  }, [selectedNums]);

  function toggleVerse(verseNum) {
    setSelectedSet(prev => {
      const next = new Set(prev);
      if (next.has(verseNum)) {
        next.delete(verseNum);
      } else {
        next.add(verseNum);
      }
      return next;
    });
  }

  function fillSelectionRange() {
    if (selectedNums.length < 2) return;
    const min = selectedNums[0];
    const max = selectedNums[selectedNums.length - 1];
    const next = new Set();
    for (const v of verses) {
      if (v.verseNum >= min && v.verseNum <= max) {
        next.add(v.verseNum);
      }
    }
    setSelectedSet(next);
  }

  function handleMemorizeClick() {
    if (selectedVersesList.length === 0) return;
    onMemorize(selectedVersesList);
  }

  const selectionLabel = formatVerseSelection(selectedNums);

  return (
    <div className="flex flex-col h-[100dvh] w-full max-w-2xl mx-auto bg-surface shadow-2xl animate-fade-in">
      {/* Top Header */}
      <div className="shrink-0 flex items-center justify-between px-3 sm:px-4 py-3 border-b border-line bg-surface z-10 gap-2">
        <button
          type="button"
          onClick={onOpenPicker}
          className="flex items-center gap-1.5 sm:gap-2 bg-subtle hover:bg-subtle-hover text-ink font-bold text-xs sm:text-sm px-3 sm:px-3.5 py-2 rounded-full transition-all active:scale-95 min-w-0"
        >
          <i className="fa-solid fa-book-bible text-ink-muted text-xs shrink-0"></i>
          <span className="truncate">{bookName || 'Bible'} {chapter}</span>
          <i className="fa-solid fa-chevron-down text-[10px] text-ink-faint shrink-0"></i>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Version Switcher */}
          <div className="inline-flex bg-subtle p-0.5 rounded-lg border border-line-strong/70">
            {SUPPORTED_VERSIONS.map(v => (
              <button
                key={v.id}
                type="button"
                onClick={() => onVersionChange(v.id)}
                className={`px-1.5 sm:px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all
                  ${version === v.id
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-faint hover:text-ink-muted'}`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* Settings Gear Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            title="Theme & Reading Settings"
            className="w-8 h-8 rounded-full bg-subtle hover:bg-subtle-hover text-ink-muted hover:text-ink flex items-center justify-center transition-all active:scale-95"
          >
            <i className="fa-solid fa-gear text-xs sm:text-sm"></i>
          </button>
        </div>
      </div>

      {/* Main Scrollable Bible Text */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto bg-reader reader-surface px-5 sm:px-9 py-6"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-ink-faint py-20">
            <i className="fa-solid fa-spinner fa-spin text-xl"></i>
            <span className="text-sm font-medium">Loading {bookName} {chapter}...</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full gap-4 py-20 text-center">
            <div className="bg-red-500/10 text-red-500 border border-red-500/30 px-4 py-3 rounded-xl text-sm font-medium max-w-sm flex items-center gap-2">
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="bg-btn hover:bg-btn-hover text-btn-text text-xs font-bold px-4 py-2.5 rounded-xl transition-all active:scale-95"
            >
              Try Again
            </button>
          </div>
        ) : (
          <div className="max-w-prose mx-auto pb-8">
            {/* Chapter Heading */}
            <div className="mb-6 pb-4 border-b border-line-strong/70 flex items-baseline justify-between gap-2">
              <div>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
                  {bookName} {chapter}
                </h1>
                <p className="text-xs text-ink-faint mt-1">
                  Tap any verse to select and memorize
                </p>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-ink-muted bg-surface border border-line-strong/80 px-2 py-0.5 rounded-md">
                {version}
              </span>
            </div>

            {/* Verses List */}
            <div className={`space-y-1.5 font-serif text-ink-body ${fontSizeClass}`}>
              {verses.map((v, idx) => {
                const isSelected = selectedSet.has(v.verseNum);
                const isFocused = highlightedVerse === v.verseNum && !isSelected;
                const hasHeadings = showHeadings && v.headings && v.headings.length > 0;

                return (
                  <div key={v.verseNum}>
                    {hasHeadings && (
                      <div className={`${idx === 0 ? 'mt-0.5' : 'mt-6'} mb-2 space-y-1 select-none`}>
                        {v.headings.map((heading, hIdx) => (
                          <h2
                            key={hIdx}
                            className={
                              v.headings.length > 1 && hIdx === 0
                                ? 'font-sans text-[11px] font-bold uppercase tracking-widest text-heading-kicker'
                                : 'font-sans text-sm sm:text-base font-bold text-heading-title tracking-tight'
                            }
                          >
                            {heading}
                          </h2>
                        ))}
                      </div>
                    )}

                    <div
                      ref={el => { verseRefs.current[v.verseNum] = el; }}
                      onClick={() => toggleVerse(v.verseNum)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleVerse(v.verseNum);
                        }
                      }}
                      className={`rounded-xl px-2.5 py-1.5 -mx-2.5 cursor-pointer transition-all select-none
                        ${isSelected
                          ? 'bg-accent-soft ring-1 ring-accent-ring/80 text-ink'
                          : isFocused
                            ? 'bg-focus-bg ring-1 ring-focus-ring/80 text-ink'
                            : 'hover:bg-surface/65'}`}
                    >
                      <span
                        className={`inline-flex items-center justify-center font-sans font-bold text-[11px] mr-2 align-super min-w-[1.25rem] px-1 py-0.5 rounded-md transition-colors
                          ${isSelected
                            ? 'bg-accent text-white'
                            : isFocused
                              ? 'bg-focus-badge text-white'
                              : 'text-accent'}`}
                      >
                        {v.verseNum}
                      </span>
                      <span className={isSelected ? 'underline decoration-accent-ring decoration-2 underline-offset-4' : ''}>
                        {v.text}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* End-of-chapter Navigation */}
            <div className="mt-10 pt-5 border-t border-line-strong/70 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onPrevChapter}
                disabled={!hasPrevChapter}
                className="flex items-center gap-2 text-xs font-bold text-ink-muted hover:text-ink disabled:opacity-30 bg-surface border border-line-strong/80 px-4 py-2.5 rounded-xl transition-all active:scale-95 shadow-2xs"
              >
                <i className="fa-solid fa-arrow-left"></i>
                Previous Chapter
              </button>
              <button
                type="button"
                onClick={onNextChapter}
                disabled={!hasNextChapter}
                className="flex items-center gap-2 text-xs font-bold text-ink-muted hover:text-ink disabled:opacity-30 bg-surface border border-line-strong/80 px-4 py-2.5 rounded-xl transition-all active:scale-95 shadow-2xs"
              >
                Next Chapter
                <i className="fa-solid fa-arrow-right"></i>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar: Selection Memorize Bar OR Quick Navigation Bar */}
      <div className="shrink-0 bg-surface border-t border-line px-4 py-3 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.04)] z-10">
        {selectedVersesList.length > 0 ? (
          <div className="flex items-center justify-between gap-2 animate-fade-in">
            <div className="min-w-0 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSet(new Set())}
                aria-label="Clear selected verses"
                className="w-8 h-8 shrink-0 rounded-full bg-subtle hover:bg-subtle-hover text-ink-muted hover:text-ink flex items-center justify-center transition-colors"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
              <div className="min-w-0">
                <div className="text-xs font-bold text-ink truncate">
                  {bookName} {chapter}:{selectionLabel}
                </div>
                <div className="text-[10px] text-ink-faint font-medium">
                  {selectedVersesList.length} {selectedVersesList.length === 1 ? 'verse' : 'verses'} selected
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hasGapInSelection && (
                <button
                  type="button"
                  onClick={fillSelectionRange}
                  title="Select all verses between first and last selected"
                  className="text-[11px] font-bold text-accent bg-accent-soft hover:opacity-85 px-2.5 py-2 rounded-xl transition-opacity active:scale-95"
                >
                  Fill {selectedNums[0]}–{selectedNums[selectedNums.length - 1]}
                </button>
              )}
              <button
                type="button"
                onClick={handleMemorizeClick}
                className="bg-btn hover:bg-btn-hover text-btn-text font-semibold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-full transition-all shadow-md active:scale-95 flex items-center gap-2"
              >
                <i className="fa-solid fa-graduation-cap"></i>
                <span>Memorize</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onPrevChapter}
              disabled={!hasPrevChapter}
              aria-label="Previous chapter"
              className="text-ink-muted hover:text-ink disabled:opacity-30 font-semibold text-xs flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-subtle transition-all active:scale-95"
            >
              <i className="fa-solid fa-chevron-left"></i>
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={onOpenPicker}
              className="text-ink-body hover:text-ink bg-subtle hover:bg-subtle-hover font-bold text-xs px-4 py-2 rounded-full transition-all active:scale-95 flex items-center gap-2"
            >
              <i className="fa-solid fa-list-ul text-[11px] text-ink-faint"></i>
              <span>Browse Books</span>
            </button>

            <button
              type="button"
              onClick={onNextChapter}
              disabled={!hasNextChapter}
              aria-label="Next chapter"
              className="text-ink-muted hover:text-ink disabled:opacity-30 font-semibold text-xs flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-subtle transition-all active:scale-95"
            >
              <span>Next</span>
              <i className="fa-solid fa-chevron-right"></i>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
