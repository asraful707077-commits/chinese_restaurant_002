import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ResolvedTimeTheme, TimeThemePreference } from '../../shared/types.ts';

export interface ThemeMeta {
  id: ResolvedTimeTheme;
  label: string;
  chapter: string;
  hours: string;
  atmosphere: string;
  heroCaption: string;
  teaPairing: string;
  swatchPrimary: string;
  swatchBg: string;
  isDark: boolean;
}

export const THEME_META: Record<ResolvedTimeTheme, ThemeMeta> = {
  morning: {
    id: 'morning',
    label: 'Morning',
    chapter: 'Celadon Mist',
    hours: '05:00 – 11:59',
    atmosphere: 'Porcelain daylight, pale jade serenity, and fresh bamboo steam.',
    heroCaption: 'Morning Tea & Dim Sum Service · Soft Courtyard Light',
    teaPairing: 'Spring Harvest Longjing Green Tea',
    swatchPrimary: '#275b4c',
    swatchBg: '#f4f3ec',
    isDark: false,
  },
  afternoon: {
    id: 'afternoon',
    label: 'Afternoon',
    chapter: 'Kiln & Courtyard',
    hours: '12:00 – 16:59',
    atmosphere: 'Sunlit stone, warm terracotta warmth, and vibrant wok aromatics.',
    heroCaption: 'Afternoon Salon · Cast-Iron Flame & Heirloom Noodles',
    teaPairing: 'Amber Roasted Dong Ding Oolong',
    swatchPrimary: '#ae4e28',
    swatchBg: '#f7f2e9',
    isDark: false,
  },
  evening: {
    id: 'evening',
    label: 'Evening',
    chapter: 'Plum Dusk',
    hours: '17:00 – 19:59',
    atmosphere: 'Lantern twilight, burnished copper glow, and intimate tasting courses.',
    heroCaption: 'Twilight Tasting · Smoked Cedar & Heritage Duck',
    teaPairing: 'Aged Tieguanyin with Dried Osmanthus',
    swatchPrimary: '#d48655',
    swatchBg: '#201720',
    isDark: true,
  },
  night: {
    id: 'night',
    label: 'Night',
    chapter: 'Midnight Jade',
    hours: '20:00 – 04:59',
    atmosphere: 'Deep mineral stillness, champagne brass highlights, and late-night cellar service.',
    heroCaption: 'Night Dining & Spirits · Quiet Pine Shadows',
    teaPairing: '1998 Ripened Yunnan Pu-erh Reserve',
    swatchPrimary: '#c9a96e',
    swatchBg: '#0c1412',
    isDark: true,
  },
};

export function detectThemeForDate(date = new Date()): ResolvedTimeTheme {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

const STORAGE_KEY = 'qingci_time_theme_pref';

interface ThemeContextValue {
  preference: TimeThemePreference;
  resolved: ResolvedTimeTheme;
  meta: ThemeMeta;
  localClock: string;
  setPreference: (pref: TimeThemePreference) => void;
  setRemoteDesign: (design: import('../../shared/types.ts').DesignConfig | null) => void;
  prefersReducedMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<TimeThemePreference>(() => {
    if (typeof window === 'undefined') return 'auto';
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'auto' || saved === 'morning' || saved === 'afternoon' || saved === 'evening' || saved === 'night') {
      return saved;
    }
    return 'auto';
  });

  const [remoteDesign, setRemoteDesign] = useState<import('../../shared/types.ts').DesignConfig | null>(null);
  const [autoTheme, setAutoTheme] = useState<ResolvedTimeTheme>(() => detectThemeForDate());
  const [localClock, setLocalClock] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  const effectivePref: TimeThemePreference =
    remoteDesign && !remoteDesign.autoSchedule && remoteDesign.defaultMode !== 'auto'
      ? remoteDesign.defaultMode
      : preference;

  const resolved: ResolvedTimeTheme = effectivePref === 'auto' ? autoTheme : effectivePref;
  const remoteTokens = remoteDesign?.themes?.[resolved];
  const baseMeta = THEME_META[resolved];
  const meta: ThemeMeta = remoteTokens
    ? {
        ...baseMeta,
        label: remoteTokens.label || baseMeta.label,
        chapter: remoteTokens.chapter || baseMeta.chapter,
        hours: remoteTokens.hours || baseMeta.hours,
        swatchPrimary: remoteTokens.primary || baseMeta.swatchPrimary,
        swatchBg: remoteTokens.bg || baseMeta.swatchBg,
        isDark: remoteTokens.isDark,
      }
    : baseMeta;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    if (meta.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // Apply live database-backed custom theme tokens when configured in Admin Design Center
    if (remoteTokens) {
      root.style.setProperty('--bg', remoteTokens.bg);
      root.style.setProperty('--bg-alt', remoteTokens.bgAlt);
      root.style.setProperty('--surface', remoteTokens.surface);
      root.style.setProperty('--surface-elevated', remoteTokens.surfaceElevated);
      root.style.setProperty('--text', remoteTokens.text);
      root.style.setProperty('--text-secondary', remoteTokens.textSecondary);
      root.style.setProperty('--text-muted', remoteTokens.textMuted);
      root.style.setProperty('--primary', remoteTokens.primary);
      root.style.setProperty('--primary-hover', remoteTokens.primaryHover);
      root.style.setProperty('--primary-ink', remoteTokens.primaryInk);
      root.style.setProperty('--secondary', remoteTokens.secondary);
      root.style.setProperty('--accent', remoteTokens.accent);
      root.style.setProperty('--cta-bg', remoteTokens.ctaBg);
      root.style.setProperty('--cta-ink', remoteTokens.ctaInk);
      root.style.setProperty('--border', remoteTokens.border);
    }
  }, [resolved, meta.isDark, remoteTokens]);

  useEffect(() => {
    const syncClock = () => {
      const now = new Date();
      setAutoTheme(detectThemeForDate(now));
      setLocalClock(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    const interval = window.setInterval(syncClock, 60_000);
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, []);

  const setPreference = (pref: TimeThemePreference) => {
    setPreferenceState(pref);
    try {
      window.localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // Ignore storage quota issues
    }
    if (pref === 'auto') {
      setAutoTheme(detectThemeForDate());
    }
  };

  const value = useMemo(
    () => ({ preference, resolved, meta, localClock, setPreference, setRemoteDesign, prefersReducedMotion }),
    [preference, resolved, meta, localClock, prefersReducedMotion],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTimeTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTimeTheme must be used inside ThemeProvider');
  }
  return ctx;
}
