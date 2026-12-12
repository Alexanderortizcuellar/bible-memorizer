import { useEffect } from 'react';
import { THEMES, FONT_SIZES } from './settingsService';

export function SettingsModal({ settings, onChange, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function updateSetting(patch) {
    onChange({ ...settings, ...patch });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Appearance and Reading Settings"
    >
      <div
        className="w-full max-w-md bg-surface text-ink border-t sm:border border-line-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden pb-safe"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-sliders text-accent text-sm"></i>
            <h2 className="font-bold text-base tracking-tight text-ink">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-full bg-subtle hover:bg-subtle-hover text-ink-muted hover:text-ink flex items-center justify-center transition-colors"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-6">
          {/* Theme Selection */}
          <div className="space-y-2.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-ink-muted block">
              Theme
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {THEMES.map(theme => {
                const isSelected = settings.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => updateSetting({ theme: theme.id })}
                    className={`flex flex-col rounded-xl p-2 border-2 text-left transition-all active:scale-[0.98]
                      ${isSelected
                        ? 'border-accent ring-2 ring-accent-ring/40 bg-accent-soft/40'
                        : 'border-line-strong hover:border-ink-faint bg-surface'}`}
                  >
                    {/* Visual Mini Swatch */}
                    <div
                      className="w-full h-14 rounded-lg border flex flex-col justify-between p-2 mb-2 relative overflow-hidden"
                      style={{
                        backgroundColor: theme.previewBg,
                        borderColor: theme.previewBorder
                      }}
                    >
                      <div className="flex items-baseline gap-1 font-serif leading-none">
                        <span
                          className="text-[9px] font-sans font-bold"
                          style={{ color: theme.previewAccent }}
                        >
                          16
                        </span>
                        <span
                          className="text-base font-semibold"
                          style={{ color: theme.previewInk }}
                        >
                          Aa
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div
                          className="h-1 w-4/5 rounded-full opacity-35"
                          style={{ backgroundColor: theme.previewInk }}
                        />
                        <div
                          className="h-1 w-3/5 rounded-full opacity-20"
                          style={{ backgroundColor: theme.previewInk }}
                        />
                      </div>
                      {isSelected && (
                        <span
                          className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] text-white shadow-xs"
                          style={{ backgroundColor: theme.previewAccent }}
                        >
                          <i className="fa-solid fa-check"></i>
                        </span>
                      )}
                    </div>

                    <span className="text-xs font-bold text-ink leading-tight">
                      {theme.label}
                    </span>
                    <span className="text-[10px] text-ink-muted leading-tight mt-0.5">
                      {theme.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Size */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Text Size
              </label>
              <span className="text-[11px] font-semibold text-ink-faint">
                {FONT_SIZES.find(f => f.id === settings.fontSize)?.label}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 bg-subtle p-1 rounded-xl border border-line-strong/60">
              {FONT_SIZES.map((size, idx) => {
                const isSelected = settings.fontSize === size.id;
                const previewSizeClass = ['text-xs', 'text-sm', 'text-base', 'text-lg'][idx];
                return (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => updateSetting({ fontSize: size.id })}
                    className={`py-2 rounded-lg font-serif font-bold transition-all flex items-center justify-center gap-1
                      ${isSelected
                        ? 'bg-surface text-ink shadow-xs ring-1 ring-line-strong'
                        : 'text-ink-muted hover:text-ink'}`}
                  >
                    <span className={previewSizeClass}>Aa</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section Headings Toggle */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <div className="text-sm font-bold text-ink">Section Headings</div>
              <div className="text-xs text-ink-muted">
                Display chapter subheadings while reading
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showHeadings}
              onClick={() => updateSetting({ showHeadings: !settings.showHeadings })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200
                ${settings.showHeadings ? 'bg-accent' : 'bg-line-strong'}`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200
                  ${settings.showHeadings ? 'translate-x-5' : 'translate-x-0'}`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
