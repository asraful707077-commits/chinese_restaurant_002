import { useState } from 'react';
import { Palette, RotateCcw, Save, Sun } from 'lucide-react';
import type {
  ComponentAppearanceConfig,
  DesignConfig,
  ResolvedTimeTheme,
  TimeThemeTokens,
} from '../../../shared/types.ts';
import { apiRequest } from '../../lib/api.ts';
import { AdmCard } from './AdminAnalyticsCenter.tsx';

export type DesignSubTab =
  | 'palette'
  | 'typography'
  | 'themes'
  | 'time-themes'
  | 'shapes'
  | 'buttons'
  | 'cards'
  | 'animations'
  | 'layout';

const PRESETS: {
  id: DesignConfig['activeGlobalPalette'];
  label: string;
  swatch: string;
  primary: string;
  secondary: string;
  accent: string;
}[] = [
  { id: 'celadon', label: 'Celadon Sanctuary', swatch: '#275b4c', primary: '#275b4c', secondary: '#b36b43', accent: '#3d7a66' },
  { id: 'terracotta', label: 'Kiln Terracotta', swatch: '#ae4e28', primary: '#ae4e28', secondary: '#535f3c', accent: '#bd7f24' },
  { id: 'plum', label: 'Plum Dusk', swatch: '#8c4459', primary: '#8c4459', secondary: '#d48655', accent: '#dfb07f' },
  { id: 'midnight', label: 'Midnight Jade', swatch: '#c9a96e', primary: '#c9a96e', secondary: '#2e6f5e', accent: '#d8bc86' },
];

const COLOR_FIELDS: { key: keyof TimeThemeTokens; label: string }[] = [
  { key: 'bg', label: 'Canvas Background' },
  { key: 'bgAlt', label: 'Alternate Band' },
  { key: 'surface', label: 'Card Surface' },
  { key: 'text', label: 'Primary Text' },
  { key: 'textMuted', label: 'Muted Text' },
  { key: 'primary', label: 'Primary Brand' },
  { key: 'secondary', label: 'Secondary Accent' },
  { key: 'ctaBg', label: 'CTA Fill' },
  { key: 'ctaInk', label: 'CTA Ink' },
];

export function AdminDesignCenter({
  subTab,
  design,
  adminToken,
  onDesignChange,
  onSyncStorefront,
}: {
  subTab: DesignSubTab;
  design: DesignConfig;
  adminToken: string;
  onDesignChange: (next: DesignConfig) => void;
  onSyncStorefront: () => Promise<void>;
}) {
  const [period, setPeriod] = useState<ResolvedTimeTheme>('morning');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const notify = (t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg(null), 3000);
  };

  const saveDesign = async (next = design) => {
    setBusy(true);
    try {
      await apiRequest('/api/admin/design', { method: 'PUT', token: adminToken, body: next });
      notify('Theme published live to customer storefront!');
      await onSyncStorefront();
    } finally {
      setBusy(false);
    }
  };

  const resetAll = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ design: DesignConfig }>('/api/admin/design/reset', { method: 'POST', token: adminToken });
      onDesignChange(res.design);
      notify('All four time-based themes restored to defaults.');
      await onSyncStorefront();
    } finally {
      setBusy(false);
    }
  };

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    const active = design.themes[period];
    onDesignChange({
      ...design,
      activeGlobalPalette: p.id,
      themes: {
        ...design.themes,
        [period]: { ...active, primary: p.primary, primaryHover: p.primary, secondary: p.secondary, accent: p.accent, ctaBg: p.primary },
      },
    });
  };

  const updateToken = (key: keyof TimeThemeTokens, value: string | boolean | number) => {
    onDesignChange({
      ...design,
      activeGlobalPalette: 'custom',
      themes: {
        ...design.themes,
        [period]: { ...design.themes[period], [key]: value },
      },
    });
  };

  const updateComp = <K extends keyof ComponentAppearanceConfig>(key: K, val: ComponentAppearanceConfig[K]) => {
    onDesignChange({
      ...design,
      components: { ...design.components, [key]: val },
    });
  };

  const activeTokens = design.themes[period];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <AdmCard className="flex flex-wrap items-center justify-between gap-3 py-3.5">
        <div className="flex items-center gap-2 text-xs">
          <Palette className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
          <span className="font-semibold">Design &amp; Dynamic Time-Theme Engine</span>
          {msg && (
            <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>
              {msg}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={resetAll} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer" style={{ borderColor: 'var(--adm-border)' }}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button type="button" onClick={() => saveDesign()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
            <Save className="h-3.5 w-3.5" />
            Save &amp; Publish Live
          </button>
        </div>
      </AdmCard>

      {/* Auto Schedule Toggle + Period Picker */}
      <AdmCard className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['morning', 'afternoon', 'evening', 'night'] as ResolvedTimeTheme[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium capitalize cursor-pointer border"
              style={{
                backgroundColor: period === p ? 'var(--adm-accent)' : 'transparent',
                borderColor: period === p ? 'var(--adm-accent)' : 'var(--adm-border)',
                color: period === p ? 'var(--adm-accent-ink)' : 'var(--adm-text-secondary)',
              }}
            >
              <span className="h-2.5 w-2.5 rounded-full border border-white/40" style={{ backgroundColor: design.themes[p].primary }} />
              {p} ({design.themes[p].chapter})
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
          <input
            type="checkbox"
            checked={design.autoSchedule}
            onChange={(e) => onDesignChange({ ...design, autoSchedule: e.target.checked })}
          />
          <Sun className="h-3.5 w-3.5" />
          Auto-Switch by Local Clock
        </label>
      </AdmCard>

      {/* COLOR & TIME THEME EDITOR */}
      {(subTab === 'palette' || subTab === 'themes' || subTab === 'time-themes') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <AdmCard className="lg:col-span-7 space-y-5">
            <div>
              <h3 className="text-sm font-semibold mb-2">Quick Palette Presets</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className="rounded-xl border p-2.5 text-left text-xs cursor-pointer transition-colors"
                    style={{
                      borderColor: design.activeGlobalPalette === p.id ? 'var(--adm-accent)' : 'var(--adm-border)',
                      backgroundColor: 'var(--adm-surface-alt)',
                    }}
                  >
                    <div className="flex gap-1 mb-1.5">
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: p.primary }} />
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: p.secondary }} />
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: p.accent }} />
                    </div>
                    <div className="font-medium truncate">{p.label}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold mb-3 capitalize">{period} Theme Tokens (HEX + Picker)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {COLOR_FIELDS.map(({ key, label }) => {
                  const val = String(activeTokens[key] || '#000000');
                  return (
                    <div key={key} className="rounded-xl border p-2.5 space-y-1.5" style={{ borderColor: 'var(--adm-border)', backgroundColor: 'var(--adm-surface-alt)' }}>
                      <div className="font-medium text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>{label}</div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={/^#[0-9a-fA-F]{6}$/.test(val) ? val : '#275b4c'}
                          onChange={(e) => updateToken(key, e.target.value)}
                          className="h-7 w-7 rounded-full border-0 cursor-pointer bg-transparent shrink-0"
                        />
                        <input
                          value={val}
                          onChange={(e) => updateToken(key, e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border bg-transparent px-2 py-1 font-mono text-[11px]"
                          style={{ borderColor: 'var(--adm-border-strong)' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </AdmCard>

          {/* LIVE THEME PREVIEW CARD */}
          <AdmCard className="lg:col-span-5 flex flex-col justify-between gap-4">
            <h3 className="text-sm font-semibold">Live Storefront Preview ({period})</h3>
            <div
              className="rounded-3xl p-6 border space-y-4 transition-colors"
              style={{
                backgroundColor: activeTokens.bg,
                color: activeTokens.text,
                borderColor: activeTokens.border,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-widest" style={{ color: activeTokens.textMuted }}>
                  {activeTokens.chapter} · {activeTokens.hours}
                </span>
                <span className="h-7 w-7 rounded-full" style={{ backgroundColor: activeTokens.primary }} />
              </div>
              <div className="font-display text-3xl leading-tight">
                Qingci Contemporary Dining
              </div>
              <div className="rounded-2xl p-4" style={{ backgroundColor: activeTokens.surface }}>
                <div className="text-xs font-medium">Lacquered Heritage Duck</div>
                <div className="text-[11px] mt-1" style={{ color: activeTokens.textMuted }}>
                  Smoked over jujube wood &amp; plated on celadon stoneware.
                </div>
              </div>
              <div className="flex gap-2.5">
                <span className="rounded-full px-5 py-2 text-xs font-medium" style={{ backgroundColor: activeTokens.ctaBg, color: activeTokens.ctaInk }}>
                  Reserve Table
                </span>
                <span className="rounded-full px-4 py-2 text-xs font-medium border" style={{ borderColor: activeTokens.secondary, color: activeTokens.secondary }}>
                  Seasonal Offer
                </span>
              </div>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
              The admin console stays independently styled so editing Night or Dusk themes never impacts staff readability.
            </p>
          </AdmCard>
        </div>
      )}

      {/* TYPOGRAPHY, SHAPES, BUTTONS, CARDS, ANIMATIONS & LAYOUT */}
      {(subTab === 'typography' || subTab === 'shapes' || subTab === 'buttons' || subTab === 'cards' || subTab === 'animations' || subTab === 'layout') && (
        <AdmCard className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">Circular-First Shape &amp; Component Rules</h3>
            <p className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
              Permitted shapes strictly exclude arches, domes, and semicircular masks. Full circles, ellipses, capsules, and soft rounded cards only.
            </p>
            <div>
              <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Card Radius ({design.components.cardRadiusPx}px)</label>
              <input
                type="range"
                min={8}
                max={48}
                value={design.components.cardRadiusPx}
                onChange={(e) => updateComp('cardRadiusPx', Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Button Shape</label>
              <div className="flex gap-2">
                {(['pill', 'soft', 'leaf'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => updateComp('buttonShape', b)}
                    className="rounded-xl border px-3.5 py-2 capitalize cursor-pointer"
                    style={{
                      backgroundColor: design.components.buttonShape === b ? 'var(--adm-accent-soft)' : 'transparent',
                      borderColor: design.components.buttonShape === b ? 'var(--adm-accent)' : 'var(--adm-border)',
                    }}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Default Card Variant</label>
              <div className="flex gap-2">
                {(['signature', 'circular', 'compact'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => updateComp('cardVariant', v)}
                    className="rounded-xl border px-3.5 py-2 capitalize cursor-pointer"
                    style={{
                      backgroundColor: design.components.cardVariant === v ? 'var(--adm-accent-soft)' : 'transparent',
                      borderColor: design.components.cardVariant === v ? 'var(--adm-accent)' : 'var(--adm-border)',
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-semibold">Typography, Motion &amp; Spacing</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Display Font</label>
                <select value={design.components.displayFont} onChange={(e) => updateComp('displayFont', e.target.value)} className="w-full rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
                  <option value="Cormorant Garamond">Cormorant Garamond</option>
                  <option value="Playfair Display">Playfair Display</option>
                  <option value="Fraunces">Fraunces</option>
                </select>
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Body Font</label>
                <select value={design.components.bodyFont} onChange={(e) => updateComp('bodyFont', e.target.value)} className="w-full rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Inter">Inter</option>
                  <option value="DM Sans">DM Sans</option>
                </select>
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Motion Speed</label>
                <select value={design.components.motionSpeed} onChange={(e) => updateComp('motionSpeed', e.target.value as ComponentAppearanceConfig['motionSpeed'])} className="w-full rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
                  <option value="calm">Calm Editorial</option>
                  <option value="crisp">Crisp SaaS</option>
                  <option value="reduced">Reduced Motion</option>
                </select>
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Section Spacing</label>
                <select value={design.components.sectionSpacing} onChange={(e) => updateComp('sectionSpacing', e.target.value as ComponentAppearanceConfig['sectionSpacing'])} className="w-full rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
                  <option value="airy">Airy Luxury</option>
                  <option value="balanced">Balanced</option>
                  <option value="compact">Compact</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-5 pt-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={design.components.showDecorativeRings} onChange={(e) => updateComp('showDecorativeRings', e.target.checked)} />
                Show Concentric Rings
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={design.components.hoverLift} onChange={(e) => updateComp('hoverLift', e.target.checked)} />
                Card Hover Lift
              </label>
            </div>
          </div>
        </AdmCard>
      )}
    </div>
  );
}
