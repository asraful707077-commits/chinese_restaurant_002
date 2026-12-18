import { Clock, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import type { TimeThemePreference } from '../../shared/types.ts';
import { THEME_META, useTimeTheme } from '../context/ThemeContext.tsx';

export function TimeAtmosphereStrip() {
  const { preference, resolved, meta, localClock, setPreference } = useTimeTheme();

  const options: { id: TimeThemePreference; label: string; sub: string; icon: typeof Sun }[] = [
    { id: 'auto', label: 'Auto', sub: localClock, icon: Clock },
    { id: 'morning', label: 'Morning', sub: '05–12', icon: Sunrise },
    { id: 'afternoon', label: 'Afternoon', sub: '12–17', icon: Sun },
    { id: 'evening', label: 'Evening', sub: '17–20', icon: Sunset },
    { id: 'night', label: 'Night', sub: '20–05', icon: Moon },
  ];

  return (
    <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10 py-4">
      <div
        className="flex flex-col gap-4 rounded-[32px] border px-6 py-4 lg:flex-row lg:items-center lg:justify-between"
        style={{
          borderColor: 'var(--border)',
          backgroundColor: 'var(--surface)',
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <div className="min-w-0">
          <div className="text-xs font-medium tracking-wide" style={{ color: 'var(--text-muted)' }}>
            Atmosphere · {meta.chapter} · {meta.hours}
          </div>
          <div className="font-display text-xl italic mt-0.5 truncate" style={{ color: 'var(--text)' }}>
            {meta.atmosphere}
          </div>
        </div>

        <div
          className="flex items-center gap-1 rounded-full p-1 border overflow-x-auto"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}
        >
          {options.map((opt) => {
            const isSelected = preference === opt.id;
            const isEffective = opt.id !== 'auto' && preference === 'auto' && resolved === opt.id;
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPreference(opt.id)}
                className="flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--cta-bg)'
                    : isEffective
                      ? 'var(--accent-soft)'
                      : 'transparent',
                  color: isSelected
                    ? 'var(--cta-ink)'
                    : isEffective
                      ? 'var(--primary)'
                      : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.65} />
                <span>{opt.label}</span>
                <span className="font-mono text-[10px] opacity-70 tabular-nums hidden sm:inline">
                  {opt.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ThemePalettePreview() {
  const { resolved, setPreference } = useTimeTheme();
  const periods = ['morning', 'afternoon', 'evening', 'night'] as const;

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {periods.map((key, idx) => {
        const item = THEME_META[key];
        const active = resolved === key;
        const shapeClass = idx % 2 === 0 ? 'organic-card' : 'organic-card-alt';
        return (
          <button
            key={key}
            type="button"
            onClick={() => setPreference(key)}
            className={`group text-left border p-6 transition-all hover:-translate-y-1 cursor-pointer ${shapeClass}`}
            style={{
              backgroundColor: item.swatchBg,
              borderColor: active ? item.swatchPrimary : 'var(--border)',
              color: item.isDark ? '#f0ece6' : '#1b1d1b',
              boxShadow: active ? `0 18px 40px -22px ${item.swatchPrimary}99` : undefined,
            }}
          >
            <div className="flex items-center justify-between mb-6">
              <span className="font-mono text-xs tabular-nums opacity-70">{item.hours}</span>
              <span
                className="h-7 w-7 rounded-full flex items-center justify-center border"
                style={{ borderColor: `${item.swatchPrimary}66`, backgroundColor: `${item.swatchPrimary}22` }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.swatchPrimary }}
                  aria-hidden="true"
                />
              </span>
            </div>
            <div className="font-display text-3xl font-normal mb-1">{item.chapter}</div>
            <div className="text-xs opacity-75 leading-relaxed mb-4">
              {item.label} · {item.teaPairing}
            </div>
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-medium border"
              style={{
                borderColor: `${item.swatchPrimary}66`,
                backgroundColor: active ? item.swatchPrimary : 'transparent',
                color: active ? (item.isDark ? '#121212' : '#ffffff') : 'inherit',
              }}
            >
              {active ? 'Active Mood' : `Preview ${item.label}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
