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
    <div className="flex flex-col h-[100dvh] w-full max-w-2xl mx-auto bg-white shadow-2xl animate-fade-in">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-slate-100 bg-white">
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-800 font-semibold text-sm flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors"
        >
          <i className="fa-solid fa-xmark text-base"></i>
          <span>Close</span>
        </button>

        <h1 className="text-slate-800 font-bold text-sm tracking-tight">
          Choose Passage
        </h1>

        {/* Version Switcher */}
        <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200/70">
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

      {/* 3-Step Breadcrumb Tabs */}
      <div className="shrink-0 grid grid-cols-3 border-b border-slate-100 bg-slate-50/70 px-3 py-2 gap-1.5">
        <button
          type="button"
          onClick={() => setStep('book')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all truncate
            ${step === 'book'
              ? 'bg-slate-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200/80 hover:border-slate-300'}`}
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
              ? 'bg-slate-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200/80 hover:border-slate-300 disabled:opacity-40'}`}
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
              ? 'bg-slate-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200/80 hover:border-slate-300 disabled:opacity-40'}`}
        >
          <span className="opacity-60 text-[10px]">3</span>
          <span>Verse</span>
        </button>
      </div>

      {/* Step Content */}
      <div className="flex-1 overflow-y-auto bg-slate-50">
        {/* STEP 1: BOOKS */}
        {step === 'book' && (
          <div className="p-4 space-y-4">
            {/* Search & Testament Filter */}
            <div className="space-y-2.5 sticky top-0 bg-slate-50/95 backdrop-blur-xs pt-0.5 pb-2 z-10">
              <div className="relative">
                <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search book (e.g. Psalms, Juan, Jean)..."
                  className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-9 py-2.5 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all shadow-2xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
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
                        ? 'bg-slate-800 text-white shadow-xs'
                        : 'bg-white text-slate-500 border border-slate-200/80 hover:text-slate-800'}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {!books ? (
              <div className="flex items-center justify-center py-16 text-slate-400 text-sm gap-2">
                <i className="fa-solid fa-spinner fa-spin"></i> Loading books...
              </div>
            ) : totalFiltered === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                No books found for “{searchQuery}”.
              </div>
            ) : (
              <div className="space-y-5 pb-4">
                {filteredBooks.ot.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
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
                                ? 'bg-blue-50 border-blue-300 text-blue-800 font-bold shadow-2xs'
                                : 'bg-white border-slate-200/80 text-slate-700 hover:border-slate-400 hover:bg-white font-medium'}`}
                          >
                            <span className="text-sm truncate pr-2">{b.name}</span>
                            <span className={`text-[10px] shrink-0 font-semibold ${isActive ? 'text-blue-500' : 'text-slate-400'}`}>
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
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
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
                                ? 'bg-blue-50 border-blue-300 text-blue-800 font-bold shadow-2xs'
                                : 'bg-white border-slate-200/80 text-slate-700 hover:border-slate-400 hover:bg-white font-medium'}`}
                          >
                            <span className="text-sm truncate pr-2">{b.name}</span>
                            <span className={`text-[10px] shrink-0 font-semibold ${isActive ? 'text-blue-500' : 'text-slate-400'}`}>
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
                <h2 className="text-lg font-bold text-slate-800">{pickedBook.name}</h2>
                <p className="text-xs text-slate-400">Select a chapter ({pickedBook.chapters} total)</p>
              </div>
              <button
                type="button"
                onClick={() => setStep('book')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg"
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
                        ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                        : 'bg-white border-slate-200/80 text-slate-700 hover:border-slate-400 hover:bg-slate-50'}`}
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
                <h2 className="text-lg font-bold text-slate-800">
                  {pickedBook.name} {safePickedChapter}
                </h2>
                <p className="text-xs text-slate-400">
                  Jump to a specific verse or start from the beginning
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleVerseClick(1)}
                className="shrink-0 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all active:scale-95 flex items-center gap-1.5 shadow-sm"
              >
                <i className="fa-solid fa-book-open text-[11px]"></i>
                Read Chapter
              </button>
            </div>

            {loadingVerses ? (
              <div className="flex items-center justify-center py-16 text-slate-400 text-sm gap-2">
                <i className="fa-solid fa-spinner fa-spin"></i> Loading verses...
              </div>
            ) : verseError ? (
              <div className="bg-red-50 text-red-600 p-4 rounded-xl text-xs font-medium flex items-center gap-2">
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
                          ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                          : 'bg-white border-slate-200/80 text-slate-700 hover:border-slate-400 hover:bg-slate-50'}`}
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
