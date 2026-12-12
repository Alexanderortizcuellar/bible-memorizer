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
  onMemorize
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
    <div className="flex flex-col h-[100dvh] w-full max-w-2xl mx-auto bg-white shadow-2xl animate-fade-in">
      {/* Top Header */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-white z-10 gap-2">
        <button
          type="button"
          onClick={onOpenPicker}
          className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-bold text-sm px-3.5 py-2 rounded-full transition-all active:scale-95 max-w-[65%]"
        >
          <i className="fa-solid fa-book-bible text-slate-500 text-xs shrink-0"></i>
          <span className="truncate">{bookName || 'Bible'} {chapter}</span>
          <i className="fa-solid fa-chevron-down text-[10px] text-slate-400 shrink-0"></i>
        </button>

        {/* Version Switcher */}
        <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200/70 shrink-0">
          {SUPPORTED_VERSIONS.map(v => (
            <button
              key={v.id}
              type="button"
              onClick={() => onVersionChange(v.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all
                ${version === v.id
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-400 hover:text-slate-600'}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Scrollable Bible Text */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto bg-slate-50/70 px-5 sm:px-9 py-6"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400 py-20">
            <i className="fa-solid fa-spinner fa-spin text-xl"></i>
            <span className="text-sm font-medium">Loading {bookName} {chapter}...</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full gap-4 py-20 text-center">
            <div className="bg-red-50 text-red-600 px-4 py-3 rounded-xl text-sm font-medium max-w-sm flex items-center gap-2">
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all active:scale-95"
            >
              Try Again
            </button>
          </div>
        ) : (
          <div className="max-w-prose mx-auto pb-8">
            {/* Chapter Heading */}
            <div className="mb-6 pb-4 border-b border-slate-200/70 flex items-baseline justify-between gap-2">
              <div>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-800 tracking-tight">
                  {bookName} {chapter}
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Tap any verse to select and memorize
                </p>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-white border border-slate-200/80 px-2 py-0.5 rounded-md">
                {version}
              </span>
            </div>

            {/* Verses List */}
            <div className="space-y-1.5 font-serif text-lg sm:text-[21px] leading-[1.8] text-slate-700">
              {verses.map((v, idx) => {
                const isSelected = selectedSet.has(v.verseNum);
                const isFocused = highlightedVerse === v.verseNum && !isSelected;
                const hasHeadings = v.headings && v.headings.length > 0;

                return (
                  <div key={v.verseNum}>
                    {hasHeadings && (
                      <div className={`${idx === 0 ? 'mt-0.5' : 'mt-6'} mb-2 space-y-1 select-none`}>
                        {v.headings.map((heading, hIdx) => (
                          <h2
                            key={hIdx}
                            className={
                              v.headings.length > 1 && hIdx === 0
                                ? 'font-sans text-[11px] font-bold uppercase tracking-widest text-slate-400'
                                : 'font-sans text-sm sm:text-base font-bold text-slate-800 tracking-tight'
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
                          ? 'bg-blue-50/95 ring-1 ring-blue-300/80 text-slate-900'
                          : isFocused
                            ? 'bg-amber-50/95 ring-1 ring-amber-300/80 text-slate-900'
                            : 'hover:bg-white/90'}`}
                    >
                      <span
                        className={`inline-flex items-center justify-center font-sans font-bold text-[11px] mr-2 align-super min-w-[1.25rem] px-1 py-0.5 rounded-md transition-colors
                          ${isSelected
                            ? 'bg-blue-600 text-white'
                            : isFocused
                              ? 'bg-amber-400 text-white'
                              : 'text-blue-500/90'}`}
                      >
                        {v.verseNum}
                      </span>
                      <span className={isSelected ? 'underline decoration-blue-300 decoration-2 underline-offset-4' : ''}>
                        {v.text}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* End-of-chapter Navigation */}
            <div className="mt-10 pt-5 border-t border-slate-200/70 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onPrevChapter}
                disabled={!hasPrevChapter}
                className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 disabled:opacity-30 bg-white border border-slate-200/80 px-4 py-2.5 rounded-xl transition-all active:scale-95 shadow-2xs"
              >
                <i className="fa-solid fa-arrow-left"></i>
                Previous Chapter
              </button>
              <button
                type="button"
                onClick={onNextChapter}
                disabled={!hasNextChapter}
                className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 disabled:opacity-30 bg-white border border-slate-200/80 px-4 py-2.5 rounded-xl transition-all active:scale-95 shadow-2xs"
              >
                Next Chapter
                <i className="fa-solid fa-arrow-right"></i>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar: Selection Memorize Bar OR Quick Navigation Bar */}
      <div className="shrink-0 bg-white border-t border-slate-100 px-4 py-3 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.03)] z-10">
        {selectedVersesList.length > 0 ? (
          <div className="flex items-center justify-between gap-2 animate-fade-in">
            <div className="min-w-0 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSet(new Set())}
                aria-label="Clear selected verses"
                className="w-8 h-8 shrink-0 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 truncate">
                  {bookName} {chapter}:{selectionLabel}
                </div>
                <div className="text-[10px] text-slate-400 font-medium">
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
                  className="text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-2.5 py-2 rounded-xl transition-colors active:scale-95"
                >
                  Fill {selectedNums[0]}–{selectedNums[selectedNums.length - 1]}
                </button>
              )}
              <button
                type="button"
                onClick={handleMemorizeClick}
                className="bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-full transition-all shadow-md active:scale-95 flex items-center gap-2"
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
              className="text-slate-500 hover:text-slate-800 disabled:opacity-30 font-semibold text-xs flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-slate-50 transition-all active:scale-95"
            >
              <i className="fa-solid fa-chevron-left"></i>
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={onOpenPicker}
              className="text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 font-bold text-xs px-4 py-2 rounded-full transition-all active:scale-95 flex items-center gap-2"
            >
              <i className="fa-solid fa-list-ul text-[11px] text-slate-400"></i>
              <span>Browse Books</span>
            </button>

            <button
              type="button"
              onClick={onNextChapter}
              disabled={!hasNextChapter}
              aria-label="Next chapter"
              className="text-slate-500 hover:text-slate-800 disabled:opacity-30 font-semibold text-xs flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-slate-50 transition-all active:scale-95"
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
