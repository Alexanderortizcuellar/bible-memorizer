import { useRef, useState, useEffect, useCallback } from 'react';

export function ModeMenu({ modes, onSelect }) {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollIndicators = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const tolerance = 2;
    setCanScrollLeft(el.scrollLeft > tolerance);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - tolerance);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollIndicators();

    el.addEventListener('scroll', updateScrollIndicators, { passive: true });
    window.addEventListener('resize', updateScrollIndicators);

    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollIndicators);
      observer.observe(el);
    }

    return () => {
      el.removeEventListener('scroll', updateScrollIndicators);
      window.removeEventListener('resize', updateScrollIndicators);
      if (observer) observer.disconnect();
    };
  }, [updateScrollIndicators, modes.length]);

  const scrollByAmount = (direction) => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(160, el.clientWidth * 0.65);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <div className="relative w-full flex items-center">
      {/* Left fade & scroll button */}
      {canScrollLeft && (
        <div className="absolute left-0 top-0 bottom-0 z-10 flex items-center pr-4 bg-gradient-to-r from-surface via-surface/90 to-transparent pointer-events-none">
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label="Scroll modes left"
            className="pointer-events-auto w-7 h-7 rounded-full bg-surface/95 border border-line-strong shadow-sm text-ink-muted hover:text-ink flex items-center justify-center active:scale-95 transition-all"
          >
            <i className="fa-solid fa-chevron-left text-[11px]"></i>
          </button>
        </div>
      )}

      {/* Single-row horizontal scrollable dock */}
      <div
        ref={scrollRef}
        className="flex items-center sm:justify-around gap-1.5 w-full overflow-x-auto no-scrollbar snap-x snap-proximity py-0.5 px-1"
      >
        {modes.map(m => (
          <button
            key={m.id}
            onClick={() => onSelect(m.id)}
            disabled={m.disabled}
            title={m.disabled ? "Load multiple verses (e.g. 1-4) to play Verse Scramble" : m.label}
            className={`shrink-0 w-[72px] sm:w-auto sm:flex-1 snap-start flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-2 transition-all
              ${m.disabled
                ? 'text-ink-faint/45 cursor-not-allowed'
                : 'text-ink-muted hover:text-ink hover:bg-subtle active:scale-95'}`}
          >
            <i className={`fa-solid ${m.icon} text-lg mb-0.5`}></i>
            <span className="text-[10px] font-bold uppercase tracking-wider leading-none whitespace-nowrap">{m.label}</span>
            {m.disabled && (
              <span className="text-[9px] text-ink-faint/45 leading-none mt-0.5 whitespace-nowrap">2+ v.</span>
            )}
          </button>
        ))}
      </div>

      {/* Right fade & scroll button */}
      {canScrollRight && (
        <div className="absolute right-0 top-0 bottom-0 z-10 flex items-center pl-4 bg-gradient-to-l from-surface via-surface/90 to-transparent pointer-events-none">
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label="Scroll modes right"
            className="pointer-events-auto w-7 h-7 rounded-full bg-surface/95 border border-line-strong shadow-sm text-ink-muted hover:text-ink flex items-center justify-center active:scale-95 transition-all"
          >
            <i className="fa-solid fa-chevron-right text-[11px]"></i>
          </button>
        </div>
      )}
    </div>
  );
}
