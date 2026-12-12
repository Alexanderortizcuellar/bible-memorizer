import { useState, useEffect, useMemo } from 'react';
import { fetchChapter, SUPPORTED_VERSIONS } from './bibleService';
import { normalizeWord } from './utils';

export function BiblePicker({
  books,
  version,
  onVersionChange,
  currentBookIndex,
  currentChapter,
  currentVerse,
  onSelect,
  onClose
}) {
  const [step, setStep] = useState('book');
  const [pickedBookIndex, setPickedBookIndex] = useState(currentBookIndex);
  const [pickedChapter, setPickedChapter] = useState(currentChapter);
  const [searchQuery, setSearchQuery] = useState('');
  const [testamentFilter, setTestamentFilter] = useState('all');

  const [verseNumbers, setVerseNumbers] = useState([]);
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [verseError, setVerseError] = useState(null);

  const pickedBook = useMemo(
    () => books?.find(b => b.index === pickedBookIndex) || books?.[0] || null,
    [books, pickedBookIndex]
  );

  // Clamp chapter to the current translation's chapter count (e.g., Joel 4 / Malachi 3 in sg21)
  const safePickedChapter = pickedBook
    ? Math.min(pickedChapter, pickedBook.chapters)
    : pickedChapter;

  // Load verse list whenever user enters the verse step
  useEffect(() => {
    if (step !== 'verse' || !pickedBook) return;
    let active = true;

    fetchChapter(version, pickedBook.index, safePickedChapter)
      .then(data => {
        if (!active) return;
        setVerseNumbers(data.verses.map(v => v.verseNum));
        setVerseError(null);
      })
      .catch(err => {
        if (!active) return;
        setVerseNumbers([]);
        setVerseError(err.message || 'Could not load verses.');
      })
      .finally(() => {
        if (active) setLoadingVerses(false);
      });

    return () => {
      active = false;
    };
  }, [step, version, pickedBook, safePickedChapter]);

  const filteredBooks = useMemo(() => {
    if (!books) return { ot: [], nt: [] };
    const q = normalizeWord(searchQuery);

    const matches = books.filter(b => {
      if (testamentFilter === 'ot' && b.index > 39) return false;
      if (testamentFilter === 'nt' && b.index <= 39) return false;
      if (!q) return true;
      return normalizeWord(b.name).includes(q);
    });

    return {
      ot: matches.filter(b => b.index <= 39),
      nt: matches.filter(b => b.index > 39)
    };
  }, [books, searchQuery, testamentFilter]);

  function handleBookClick(bookObj) {
    setPickedBookIndex(bookObj.index);
    const defaultChapter = bookObj.index === currentBookIndex
      ? Math.min(currentChapter, bookObj.chapters)
      : 1;
    setPickedChapter(defaultChapter);

    if (bookObj.chapters === 1) {
      setLoadingVerses(true);
      setVerseError(null);
      setStep('verse');
    } else {
      setStep('chapter');
    }
  }

  function handleChapterClick(ch) {
    setPickedChapter(ch);
    setLoadingVerses(true);
    setVerseError(null);
    setStep('verse');
  }

  function handleVerseClick(verseNum) {
    if (!pickedBook) return;
    onSelect({
      bookIndex: pickedBook.index,
      chapter: safePickedChapter,
      verse: verseNum
    });
  }

  const totalFiltered = filteredBooks.ot.length + filteredBooks.nt.length;

  return (
    <div className="flex flex-col h-[100dvh] w-full max-w-2xl mx-auto bg-surface shadow-2xl animate-fade-in">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-line bg-surface">
        <button
          type="button"
          onClick={onClose}
          className="text-ink-muted hover:text-ink font-semibold text-sm flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors"
        >
          <i className="fa-solid fa-xmark text-base"></i>
          <span>Close</span>
        </button>

        <h1 className="text-ink font-bold text-sm tracking-tight">
          Choose Passage
        </h1>

        {/* Version Switcher */}
        <div className="inline-flex bg-subtle p-0.5 rounded-lg border border-line-strong/70">
          {SUPPORTED_VERSIONS.map(v => (
            <button
              key={v.id}
              type="button"
              onClick={() => onVersionChange(v.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all
                ${version === v.id
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-faint hover:text-ink-muted'}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Step Breadcrumb Tabs */}
      <div className="shrink-0 grid grid-cols-3 border-b border-line bg-reader px-3 py-2 gap-1.5">
        <button
          type="button"
          onClick={() => setStep('book')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all truncate
            ${step === 'book'
              ? 'bg-btn text-btn-text shadow-sm'
              : 'bg-surface text-ink-body border border-line-strong/80 hover:border-ink-faint'}`}
        >
          <span className="opacity-60 text-[10px]">1</span>
          <span className="truncate">{pickedBook ? pickedBook.name : 'Book'}</span>
        </button>

        <button
          type="button"
          onClick={() => pickedBook && setStep('chapter')}
          disabled={!pickedBook}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all
            ${step === 'chapter'
              ? 'bg-btn text-btn-text shadow-sm'
              : 'bg-surface text-ink-body border border-line-strong/80 hover:border-ink-faint disabled:opacity-40'}`}
        >
          <span className="opacity-60 text-[10px]">2</span>
          <span>Ch. {safePickedChapter}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!pickedBook) return;
            setLoadingVerses(true);
            setVerseError(null);
            setStep('verse');
          }}
          disabled={!pickedBook}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all
            ${step === 'verse'
              ? 'bg-btn text-btn-text shadow-sm'
              : 'bg-surface text-ink-body border border-line-strong/80 hover:border-ink-faint disabled:opacity-40'}`}
        >
          <span className="opacity-60 text-[10px]">3</span>
          <span>Verse</span>
        </button>
      </div>

      {/* Step Content */}
      <div className="flex-1 overflow-y-auto bg-reader reader-surface">
        {/* STEP 1: BOOKS */}
        {step === 'book' && (
          <div className="p-4 space-y-4">
            {/* Search & Testament Filter */}
            <div className="space-y-2.5 sticky top-0 bg-reader/95 backdrop-blur-xs pt-0.5 pb-2 z-10">
              <div className="relative">
                <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint text-xs"></i>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search book (e.g. Psalms, Juan, Jean)..."
                  className="w-full bg-surface border border-line-strong rounded-xl pl-9 pr-9 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none focus:ring-2 focus:ring-accent-ring/50 focus:border-accent transition-all shadow-2xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink-muted p-1"
                  >
                    <i className="fa-solid fa-circle-xmark text-sm"></i>
                  </button>
                )}
              </div>

              <div className="flex gap-1.5">
                {[
                  { id: 'all', label: 'All (66)' },
                  { id: 'ot', label: 'Old Testament' },
                  { id: 'nt', label: 'New Testament' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTestamentFilter(tab.id)}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all
                      ${testamentFilter === tab.id
                        ? 'bg-btn text-btn-text shadow-xs'
                        : 'bg-surface text-ink-muted border border-line-strong/80 hover:text-ink'}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {!books ? (
              <div className="flex items-center justify-center py-16 text-ink-faint text-sm gap-2">
                <i className="fa-solid fa-spinner fa-spin"></i> Loading books...
              </div>
            ) : totalFiltered === 0 ? (
              <div className="text-center py-12 text-ink-faint text-sm">
                No books found for “{searchQuery}”.
              </div>
            ) : (
              <div className="space-y-5 pb-4">
                {filteredBooks.ot.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-ink-faint px-1">
                      Old Testament
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {filteredBooks.ot.map(b => {
                        const isActive = b.index === currentBookIndex;
                        return (
                          <button
                            key={b.index}
                            type="button"
                            onClick={() => handleBookClick(b)}
                            className={`flex items-center justify-between text-left px-3.5 py-2.5 rounded-xl border transition-all active:scale-[0.98]
                              ${isActive
                                ? 'bg-accent-soft border-accent-ring text-accent font-bold shadow-2xs'
                                : 'bg-surface border-line-strong/80 text-ink-body hover:border-ink-faint font-medium'}`}
                          >
                            <span className="text-sm truncate pr-2">{b.name}</span>
                            <span className={`text-[10px] shrink-0 font-semibold ${isActive ? 'text-accent' : 'text-ink-faint'}`}>
                              {b.chapters}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredBooks.nt.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-ink-faint px-1">
                      New Testament
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {filteredBooks.nt.map(b => {
                        const isActive = b.index === currentBookIndex;
                        return (
                          <button
                            key={b.index}
                            type="button"
                            onClick={() => handleBookClick(b)}
                            className={`flex items-center justify-between text-left px-3.5 py-2.5 rounded-xl border transition-all active:scale-[0.98]
                              ${isActive
                                ? 'bg-accent-soft border-accent-ring text-accent font-bold shadow-2xs'
                                : 'bg-surface border-line-strong/80 text-ink-body hover:border-ink-faint font-medium'}`}
                          >
                            <span className="text-sm truncate pr-2">{b.name}</span>
                            <span className={`text-[10px] shrink-0 font-semibold ${isActive ? 'text-accent' : 'text-ink-faint'}`}>
                              {b.chapters}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: CHAPTERS */}
        {step === 'chapter' && pickedBook && (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-ink">{pickedBook.name}</h2>
                <p className="text-xs text-ink-muted">Select a chapter ({pickedBook.chapters} total)</p>
              </div>
              <button
                type="button"
                onClick={() => setStep('book')}
                className="text-xs font-semibold text-accent bg-accent-soft hover:opacity-85 px-3 py-1.5 rounded-lg transition-opacity"
              >
                Change Book
              </button>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 pb-4">
              {Array.from({ length: pickedBook.chapters }, (_, i) => {
                const chNum = i + 1;
                const isCurrent = pickedBook.index === currentBookIndex && chNum === currentChapter;
                return (
                  <button
                    key={chNum}
                    type="button"
                    onClick={() => handleChapterClick(chNum)}
                    className={`aspect-square flex items-center justify-center rounded-xl text-sm font-bold border transition-all active:scale-95
                      ${isCurrent
                        ? 'bg-accent border-accent text-white shadow-sm'
                        : 'bg-surface border-line-strong/80 text-ink-body hover:border-ink-faint hover:bg-subtle'}`}
                  >
                    {chNum}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: VERSES */}
        {step === 'verse' && pickedBook && (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  {pickedBook.name} {safePickedChapter}
                </h2>
                <p className="text-xs text-ink-muted">
                  Jump to a specific verse or start from the beginning
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleVerseClick(1)}
                className="shrink-0 bg-btn hover:bg-btn-hover text-btn-text text-xs font-bold px-3.5 py-2 rounded-xl transition-all active:scale-95 flex items-center gap-1.5 shadow-sm"
              >
                <i className="fa-solid fa-book-open text-[11px]"></i>
                Read Chapter
              </button>
            </div>

            {loadingVerses ? (
              <div className="flex items-center justify-center py-16 text-ink-faint text-sm gap-2">
                <i className="fa-solid fa-spinner fa-spin"></i> Loading verses...
              </div>
            ) : verseError ? (
              <div className="bg-red-500/10 text-red-500 border border-red-500/30 p-4 rounded-xl text-xs font-medium flex items-center gap-2">
                <i className="fa-solid fa-circle-exclamation"></i>
                {verseError}
              </div>
            ) : (
              <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 pb-4">
                {verseNumbers.map(vNum => {
                  const isCurrent =
                    pickedBook.index === currentBookIndex &&
                    safePickedChapter === currentChapter &&
                    vNum === currentVerse;
                  return (
                    <button
                      key={vNum}
                      type="button"
                      onClick={() => handleVerseClick(vNum)}
                      className={`aspect-square flex items-center justify-center rounded-xl text-sm font-bold border transition-all active:scale-95
                        ${isCurrent
                          ? 'bg-accent border-accent text-white shadow-sm'
                          : 'bg-surface border-line-strong/80 text-ink-body hover:border-ink-faint hover:bg-subtle'}`}
                    >
                      {vNum}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
