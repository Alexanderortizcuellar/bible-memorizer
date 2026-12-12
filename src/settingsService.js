const SETTINGS_CACHE_KEY = 'bible_memorizer_settings_v1';

export const THEMES = [
  {
    id: 'light',
    label: 'Light',
    description: 'Clean white paper',
    previewBg: '#f8fafc',
    previewSurface: '#ffffff',
    previewInk: '#1e293b',
    previewAccent: '#2563eb',
    previewBorder: '#e2e8f0'
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Night reading',
    previewBg: '#0c1220',
    previewSurface: '#111827',
    previewInk: '#e2e8f0',
    previewAccent: '#60a5fa',
    previewBorder: '#334155'
  },
  {
    id: 'scroll',
    label: 'Ancient Scroll',
    description: 'Warm parchment',
    previewBg: '#f1e3c6',
    previewSurface: '#f5ead4',
    previewInk: '#3b2614',
    previewAccent: '#8f2d22',
    previewBorder: '#cdb78e'
  }
];

export const FONT_SIZES = [
  {
    id: 'sm',
    label: 'S',
    readerClass: 'text-base sm:text-lg leading-[1.75]',
    memorizeClass: 'text-lg md:text-xl leading-relaxed'
  },
  {
    id: 'md',
    label: 'M',
    readerClass: 'text-lg sm:text-[21px] leading-[1.8]',
    memorizeClass: 'text-xl md:text-2xl leading-relaxed md:leading-loose'
  },
  {
    id: 'lg',
    label: 'L',
    readerClass: 'text-xl sm:text-2xl leading-[1.85]',
    memorizeClass: 'text-2xl md:text-[28px] leading-relaxed md:leading-loose'
  },
  {
    id: 'xl',
    label: 'XL',
    readerClass: 'text-2xl sm:text-[27px] leading-[1.85]',
    memorizeClass: 'text-[26px] md:text-[32px] leading-relaxed'
  }
];

export const DEFAULT_SETTINGS = {
  theme: 'light',
  fontSize: 'md',
  showHeadings: true
};

export function getFontSizeClasses(fontSizeId) {
  return FONT_SIZES.find(f => f.id === fontSizeId) || FONT_SIZES[1];
}

export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);

    const theme = THEMES.some(t => t.id === parsed.theme)
      ? parsed.theme
      : DEFAULT_SETTINGS.theme;
    const fontSize = FONT_SIZES.some(f => f.id === parsed.fontSize)
      ? parsed.fontSize
      : DEFAULT_SETTINGS.fontSize;
    const showHeadings = typeof parsed.showHeadings === 'boolean'
      ? parsed.showHeadings
      : DEFAULT_SETTINGS.showHeadings;

    return { theme, fontSize, showHeadings };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function applyThemeToDocument(theme) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}
