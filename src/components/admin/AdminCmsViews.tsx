import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  History,
  Plus,
  Rocket,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CmsContentPayload,
  CmsPage,
  CmsVersionEntry,
  HomepageSection,
} from '../../../shared/types.ts';
import { apiRequest } from '../../lib/api.ts';
import { ASSETS, formatDateTime } from '../../lib/constants.ts';
import { AdmCard } from './AdminAnalyticsCenter.tsx';

export type CmsSubTab =
  | 'homepage'
  | 'header'
  | 'hero'
  | 'pages'
  | 'sections'
  | 'showcase'
  | 'gallery'
  | 'testimonials'
  | 'footer'
  | 'popup'
  | 'seo'
  | 'media';

export function AdminCmsStudio({
  subTab,
  draft,
  versions,
  scheduledAt,
  adminToken,
  onDraftChange,
  onReloadCms,
  onSyncStorefront,
}: {
  subTab: CmsSubTab;
  draft: CmsContentPayload;
  versions: CmsVersionEntry[];
  scheduledAt: string | null;
  adminToken: string;
  onDraftChange: (next: CmsContentPayload) => void;
  onReloadCms: () => Promise<void>;
  onSyncStorefront: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [publishLabel, setPublishLabel] = useState('');
  const [scheduleInput, setScheduleInput] = useState(scheduledAt || '');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(draft.homepageSections[0]?.id || null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');
  const [editingPageId, setEditingPageId] = useState<string | null>(draft.pages[0]?.id || null);

  const notify = (text: string) => {
    setMsg(text);
    window.setTimeout(() => setMsg(null), 3200);
  };

  const saveDraft = async (payload = draft) => {
    setBusy(true);
    try {
      await apiRequest('/api/admin/cms/draft', { method: 'PUT', token: adminToken, body: payload });
      notify('Draft saved safely.');
      await onReloadCms();
    } finally {
      setBusy(false);
    }
  };

  const publishLive = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/admin/cms/draft', { method: 'PUT', token: adminToken, body: draft });
      await apiRequest('/api/admin/cms/publish', {
        method: 'POST',
        token: adminToken,
        body: { label: publishLabel || undefined },
      });
      setPublishLabel('');
      notify('Published live to storefront!');
      await onReloadCms();
      await onSyncStorefront();
    } finally {
      setBusy(false);
    }
  };

  const schedulePublish = async () => {
    await apiRequest('/api/admin/cms/schedule', {
      method: 'POST',
      token: adminToken,
      body: { scheduledAt: scheduleInput || null },
    });
    notify(scheduleInput ? `Scheduled publish for ${scheduleInput}` : 'Schedule cleared.');
    await onReloadCms();
  };

  const restoreVersion = async (verId: string) => {
    setBusy(true);
    try {
      await apiRequest(`/api/admin/cms/restore/${verId}`, { method: 'POST', token: adminToken });
      notify('Restored selected version live.');
      await onReloadCms();
      await onSyncStorefront();
    } finally {
      setBusy(false);
    }
  };

  const moveSection = (from: number, to: number) => {
    const list = [...draft.homepageSections].sort((a, b) => a.sortOrder - b.sortOrder);
    if (to < 0 || to >= list.length) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    const reindexed = list.map((s, idx) => ({ ...s, sortOrder: idx + 1 }));
    onDraftChange({ ...draft, homepageSections: reindexed });
  };

  const updateSection = (id: string, patch: Partial<HomepageSection>) => {
    onDraftChange({
      ...draft,
      homepageSections: draft.homepageSections.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const duplicateSection = (sec: HomepageSection) => {
    const copy: HomepageSection = {
      ...sec,
      id: `sec-${Date.now()}`,
      title: `${sec.title} (Copy)`,
      sortOrder: draft.homepageSections.length + 1,
    };
    onDraftChange({ ...draft, homepageSections: [...draft.homepageSections, copy] });
    setSelectedSectionId(copy.id);
  };

  const addSection = () => {
    const item: HomepageSection = {
      id: `sec-${Date.now()}`,
      type: 'promo_banner',
      title: 'Seasonal Highlight',
      subtitle: 'Limited Edition',
      description: 'Introduce a seasonal menu, event, or story chapter.',
      ctaLabel: 'Explore',
      ctaTarget: 'menu',
      layout: 'split',
      backgroundStyle: 'alt',
      visible: true,
      sortOrder: draft.homepageSections.length + 1,
    };
    onDraftChange({ ...draft, homepageSections: [...draft.homepageSections, item] });
    setSelectedSectionId(item.id);
  };

  const deleteSection = (id: string) => {
    onDraftChange({
      ...draft,
      homepageSections: draft.homepageSections.filter((s) => s.id !== id),
    });
  };

  const uploadMediaFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const uploaded = await apiRequest<{ url: string }>('/api/admin/upload', {
          method: 'POST',
          token: adminToken,
          body: { dataUrl: reader.result },
        });
        await apiRequest('/api/admin/cms/media', {
          method: 'POST',
          token: adminToken,
          body: { name: file.name.replace(/\.[^/.]+$/, ''), url: uploaded.url },
        });
        notify('Image uploaded to Media Library.');
        await onReloadCms();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Upload failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const sortedSections = [...draft.homepageSections].sort((a, b) => a.sortOrder - b.sortOrder);
  const selectedSection = sortedSections.find((s) => s.id === selectedSectionId) || sortedSections[0];
  const heroSec = sortedSections.find((s) => s.type === 'hero');
  const editingPage = draft.pages.find((p) => p.id === editingPageId) || draft.pages[0];

  const createCustomPage = () => {
    if (!newPageTitle.trim()) return;
    const slug = (newPageSlug || newPageTitle).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const page: CmsPage = {
      id: `pg-${Date.now()}`,
      slug: `/${slug}`,
      title: newPageTitle.trim(),
      metaDescription: '',
      seoKeywords: '',
      heading: newPageTitle.trim(),
      body: 'Write custom editorial content here.',
      heroImageUrl: ASSETS.interiorCourtyard,
      layout: 'editorial',
      visible: true,
      published: true,
      isSystem: false,
      updatedAt: new Date().toISOString(),
    };
    onDraftChange({ ...draft, pages: [...draft.pages, page] });
    setEditingPageId(page.id);
    setNewPageTitle('');
    setNewPageSlug('');
  };

  return (
    <div className="space-y-5">
      {/* Persistent CMS Draft / Publish Toolbar */}
      <AdmCard className="flex flex-wrap items-center justify-between gap-3 py-3.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--adm-success)' }} />
          <span className="font-semibold">Live CMS Studio</span>
          {scheduledAt && (
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px]" style={{ backgroundColor: 'rgba(217,119,6,0.12)', color: 'var(--adm-warn)' }}>
              <Clock className="h-3 w-3" />
              Scheduled: {scheduledAt}
            </span>
          )}
          {msg && (
            <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>
              {msg}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowVersions((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--adm-border)' }}
          >
            <History className="h-3.5 w-3.5" />
            Versions ({versions.length})
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => saveDraft()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--adm-border-strong)' }}
          >
            <Save className="h-3.5 w-3.5" />
            Save Draft
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={publishLive}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}
          >
            <Rocket className="h-3.5 w-3.5" />
            Publish Live
          </button>
        </div>
      </AdmCard>

      {showVersions && (
        <AdmCard>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="text-sm font-semibold">Version History &amp; Scheduled Publish</h3>
            <div className="flex items-center gap-2 text-xs">
              <input
                type="datetime-local"
                value={scheduleInput}
                onChange={(e) => setScheduleInput(e.target.value)}
                className="rounded-lg border bg-transparent px-2.5 py-1 font-mono"
                style={{ borderColor: 'var(--adm-border-strong)' }}
              />
              <button type="button" onClick={schedulePublish} className="rounded-lg border px-2.5 py-1 cursor-pointer" style={{ borderColor: 'var(--adm-border)' }}>
                Schedule
              </button>
              <input
                value={publishLabel}
                onChange={(e) => setPublishLabel(e.target.value)}
                placeholder="Release label..."
                className="rounded-lg border bg-transparent px-2.5 py-1"
                style={{ borderColor: 'var(--adm-border-strong)' }}
              />
            </div>
          </div>
          <div className="divide-y text-xs max-h-48 overflow-y-auto" style={{ borderColor: 'var(--adm-border)' }}>
            {versions.length === 0 ? (
              <p className="py-3" style={{ color: 'var(--adm-text-muted)' }}>Publish a version to start building rollback history.</p>
            ) : (
              versions.map((v) => (
                <div key={v.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-medium">{v.label}</div>
                    <div style={{ color: 'var(--adm-text-muted)' }}>{v.author} · {formatDateTime(v.createdAt)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => restoreVersion(v.id)}
                    className="rounded-lg border px-3 py-1 font-medium cursor-pointer"
                    style={{ borderColor: 'var(--adm-border-strong)', color: 'var(--adm-accent)' }}
                  >
                    Restore
                  </button>
                </div>
              ))
            )}
          </div>
        </AdmCard>
      )}

      {/* HOMEPAGE / SECTION BUILDER */}
      {(subTab === 'homepage' || subTab === 'sections' || subTab === 'showcase' || subTab === 'gallery' || subTab === 'testimonials') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <AdmCard className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Homepage Sections ({sortedSections.length})</h3>
              <button
                type="button"
                onClick={addSection}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}
              >
                <Plus className="h-3 w-3" />
                Add Section
              </button>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
              Drag rows or use arrows to reorder. Click any section to edit copy, media, or visibility.
            </p>
            <div className="space-y-2">
              {sortedSections.map((sec, idx) => (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) moveSection(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  onClick={() => setSelectedSectionId(sec.id)}
                  className="flex items-center gap-2 rounded-xl border p-2.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: selectedSection?.id === sec.id ? 'var(--adm-accent-soft)' : 'var(--adm-surface-alt)',
                    borderColor: selectedSection?.id === sec.id ? 'var(--adm-accent)' : 'var(--adm-border)',
                    opacity: sec.visible ? 1 : 0.55,
                  }}
                >
                  <GripVertical className="h-4 w-4 shrink-0 opacity-40" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{sec.title}</div>
                    <div className="text-[10px] font-mono uppercase" style={{ color: 'var(--adm-text-muted)' }}>
                      {sec.type.replace(/_/g, ' ')} · {sec.layout}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => moveSection(idx, idx - 1)} className="p-1 cursor-pointer opacity-65 hover:opacity-100"><ArrowUp className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => moveSection(idx, idx + 1)} className="p-1 cursor-pointer opacity-65 hover:opacity-100"><ArrowDown className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => updateSection(sec.id, { visible: !sec.visible })} className="p-1 cursor-pointer">
                      {sec.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </AdmCard>

          <AdmCard className="lg:col-span-7">
            {selectedSection ? (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--adm-border)' }}>
                  <div>
                    <h3 className="text-sm font-semibold">Edit Section: {selectedSection.type.replace(/_/g, ' ')}</h3>
                    <p className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>Changes apply live once you click Publish Live.</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => duplicateSection(selectedSection)} className="p-1.5 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--adm-border)' }} title="Duplicate">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => deleteSection(selectedSection.id)} className="p-1.5 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-danger)' }} title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Heading / Title</label>
                    <input value={selectedSection.title} onChange={(e) => updateSection(selectedSection.id, { title: e.target.value })} className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--adm-border-strong)' }} />
                  </div>
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Subtitle / Eyebrow</label>
                    <input value={selectedSection.subtitle} onChange={(e) => updateSection(selectedSection.id, { subtitle: e.target.value })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
                  </div>
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>CTA Button Label</label>
                    <input value={selectedSection.ctaLabel} onChange={(e) => updateSection(selectedSection.id, { ctaLabel: e.target.value })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Body Description</label>
                    <textarea rows={3} value={selectedSection.description} onChange={(e) => updateSection(selectedSection.id, { description: e.target.value })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
                  </div>
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Layout Style</label>
                    <select value={selectedSection.layout} onChange={(e) => updateSection(selectedSection.id, { layout: e.target.value as HomepageSection['layout'] })} className="w-full rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
                      <option value="centered">Centered</option>
                      <option value="split">Split Editorial</option>
                      <option value="radial">Radial Circular</option>
                      <option value="grid">Grid</option>
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Background Band</label>
                    <select value={selectedSection.backgroundStyle} onChange={(e) => updateSection(selectedSection.id, { backgroundStyle: e.target.value as HomepageSection['backgroundStyle'] })} className="w-full rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
                      <option value="default">Default Canvas</option>
                      <option value="alt">Alternate Tint</option>
                      <option value="surface">Elevated Surface</option>
                      <option value="accent">Accent Wash</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Section Image URL</label>
                    <input value={selectedSection.imageUrl || ''} onChange={(e) => updateSection(selectedSection.id, { imageUrl: e.target.value })} placeholder="/generated/..." className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
                  </div>
                </div>
              </div>
            ) : null}
          </AdmCard>
        </div>
      )}

      {/* HERO MANAGER */}
      {subTab === 'hero' && heroSec && (
        <AdmCard className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4 text-xs">
            <h3 className="text-sm font-semibold">Hero Section Manager</h3>
            <div>
              <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Morning / Default Hero Headline</label>
              <input value={heroSec.title} onChange={(e) => updateSection(heroSec.id, { title: e.target.value })} className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm" style={{ borderColor: 'var(--adm-border-strong)' }} />
            </div>
            <div>
              <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Supporting Copy</label>
              <textarea rows={3} value={heroSec.description} onChange={(e) => updateSection(heroSec.id, { description: e.target.value })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Primary CTA Label</label>
                <input value={heroSec.ctaLabel} onChange={(e) => updateSection(heroSec.id, { ctaLabel: e.target.value })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Circular Focal Image URL</label>
                <input value={heroSec.imageUrl || ''} onChange={(e) => updateSection(heroSec.id, { imageUrl: e.target.value })} className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="h-56 w-56 rounded-full overflow-hidden border-2 p-1.5" style={{ borderColor: 'var(--adm-accent)' }}>
              <img src={heroSec.imageUrl || ASSETS.heroBanquet} alt="Hero preview" className="h-full w-full rounded-full object-cover" />
            </div>
            <span className="text-[11px] mt-3" style={{ color: 'var(--adm-text-muted)' }}>Live Circular Hero Medallion Preview</span>
          </div>
        </AdmCard>
      )}

      {/* HEADER & NAVIGATION */}
      {subTab === 'header' && (
        <AdmCard className="space-y-5 text-xs">
          <h3 className="text-sm font-semibold">Header &amp; Navigation Configuration</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Brand Name</label>
              <input value={draft.header.brandName} onChange={(e) => onDraftChange({ ...draft, header: { ...draft.header, brandName: e.target.value } })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            </div>
            <div>
              <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Tagline</label>
              <input value={draft.header.tagline} onChange={(e) => onDraftChange({ ...draft, header: { ...draft.header, tagline: e.target.value } })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            </div>
            <div>
              <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>CTA Button Label</label>
              <input value={draft.header.ctaLabel} onChange={(e) => onDraftChange({ ...draft, header: { ...draft.header, ctaLabel: e.target.value } })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 py-2">
            {([
              ['sticky', 'Sticky Header'],
              ['showSearch', 'Search Trigger'],
              ['showLanguageToggle', 'Language Switch'],
              ['showThemeSelector', 'Theme Selector'],
              ['showMegaMenu', 'Menu Mega Dropdown'],
              ['visible', 'Header Visible'],
            ] as const).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.header[key]}
                  onChange={(e) => onDraftChange({ ...draft, header: { ...draft.header, [key]: e.target.checked } })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--adm-border)' }}>
            <div className="font-semibold mb-2">Navigation Links</div>
            {draft.header.navItems.map((nav, idx) => (
              <div key={nav.id} className="flex flex-wrap items-center gap-2 rounded-xl p-2.5" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                <input
                  value={nav.label}
                  onChange={(e) => {
                    const next = [...draft.header.navItems];
                    next[idx] = { ...nav, label: e.target.value };
                    onDraftChange({ ...draft, header: { ...draft.header, navItems: next } });
                  }}
                  className="rounded-lg border bg-transparent px-2.5 py-1 flex-1 min-w-[120px]"
                  style={{ borderColor: 'var(--adm-border-strong)' }}
                />
                <input
                  value={nav.zhLabel || ''}
                  placeholder="中文"
                  onChange={(e) => {
                    const next = [...draft.header.navItems];
                    next[idx] = { ...nav, zhLabel: e.target.value };
                    onDraftChange({ ...draft, header: { ...draft.header, navItems: next } });
                  }}
                  className="rounded-lg border bg-transparent px-2.5 py-1 w-24"
                  style={{ borderColor: 'var(--adm-border-strong)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = [...draft.header.navItems];
                    next[idx] = { ...nav, visible: !nav.visible };
                    onDraftChange({ ...draft, header: { ...draft.header, navItems: next } });
                  }}
                  className="rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer"
                  style={{
                    backgroundColor: nav.visible ? 'var(--adm-accent-soft)' : 'transparent',
                    color: nav.visible ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                  }}
                >
                  {nav.visible ? 'Visible' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>
        </AdmCard>
      )}

      {/* PAGE MANAGER */}
      {subTab === 'pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <AdmCard className="lg:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold">Pages ({draft.pages.length})</h3>
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {draft.pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setEditingPageId(p.id)}
                  className="w-full text-left rounded-xl px-3 py-2 cursor-pointer"
                  style={{
                    backgroundColor: editingPage?.id === p.id ? 'var(--adm-accent-soft)' : 'var(--adm-surface-alt)',
                    color: editingPage?.id === p.id ? 'var(--adm-accent)' : 'var(--adm-text)',
                  }}
                >
                  <div className="font-medium">{p.title}</div>
                  <div className="text-[10px] font-mono opacity-70">{p.slug} {p.isSystem ? '· System' : '· Custom'}</div>
                </button>
              ))}
            </div>
            <div className="border-t pt-3 space-y-2" style={{ borderColor: 'var(--adm-border)' }}>
              <input value={newPageTitle} onChange={(e) => setNewPageTitle(e.target.value)} placeholder="New custom page title" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
              <input value={newPageSlug} onChange={(e) => setNewPageSlug(e.target.value)} placeholder="Slug (e.g. private-dining)" className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
              <button type="button" onClick={createCustomPage} className="w-full rounded-xl py-2 font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
                Create Custom Page
              </button>
            </div>
          </AdmCard>
          <AdmCard className="lg:col-span-8 space-y-3">
            {editingPage && (
              <>
                <h3 className="text-sm font-semibold">Editing: {editingPage.title}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <input value={editingPage.title} onChange={(e) => onDraftChange({ ...draft, pages: draft.pages.map((x) => (x.id === editingPage.id ? { ...x, title: e.target.value } : x)) })} className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
                  <input value={editingPage.slug} onChange={(e) => onDraftChange({ ...draft, pages: draft.pages.map((x) => (x.id === editingPage.id ? { ...x, slug: e.target.value } : x)) })} className="rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
                </div>
                <input value={editingPage.heading} onChange={(e) => onDraftChange({ ...draft, pages: draft.pages.map((x) => (x.id === editingPage.id ? { ...x, heading: e.target.value } : x)) })} placeholder="Page Heading" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
                <textarea rows={4} value={editingPage.body} onChange={(e) => onDraftChange({ ...draft, pages: draft.pages.map((x) => (x.id === editingPage.id ? { ...x, body: e.target.value } : x)) })} className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
                <input value={editingPage.metaDescription} onChange={(e) => onDraftChange({ ...draft, pages: draft.pages.map((x) => (x.id === editingPage.id ? { ...x, metaDescription: e.target.value } : x)) })} placeholder="SEO Meta Description" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
              </>
            )}
          </AdmCard>
        </div>
      )}

      {/* FOOTER MANAGER */}
      {subTab === 'footer' && (
        <AdmCard className="space-y-4 text-xs">
          <h3 className="text-sm font-semibold">Footer Manager</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input value={draft.footer.logoName} onChange={(e) => onDraftChange({ ...draft, footer: { ...draft.footer, logoName: e.target.value } })} placeholder="Logo Wordmark" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input value={draft.footer.copyright} onChange={(e) => onDraftChange({ ...draft, footer: { ...draft.footer, copyright: e.target.value } })} placeholder="Copyright notice" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <textarea rows={2} value={draft.footer.description} onChange={(e) => onDraftChange({ ...draft, footer: { ...draft.footer, description: e.target.value } })} className="sm:col-span-2 rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input value={draft.footer.socialInstagram} onChange={(e) => onDraftChange({ ...draft, footer: { ...draft.footer, socialInstagram: e.target.value } })} placeholder="Instagram handle" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input value={draft.footer.socialWechat} onChange={(e) => onDraftChange({ ...draft, footer: { ...draft.footer, socialWechat: e.target.value } })} placeholder="WeChat handle" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          </div>
          <div className="flex gap-5">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={draft.footer.showNewsletter} onChange={(e) => onDraftChange({ ...draft, footer: { ...draft.footer, showNewsletter: e.target.checked } })} />
              Show Newsletter Signup
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={draft.footer.showPaymentIcons} onChange={(e) => onDraftChange({ ...draft, footer: { ...draft.footer, showPaymentIcons: e.target.checked } })} />
              Show Payment Badges
            </label>
          </div>
        </AdmCard>
      )}

      {/* POPUP MANAGER */}
      {subTab === 'popup' && (
        <AdmCard className="max-w-xl space-y-4 text-xs">
          <h3 className="text-sm font-semibold">Promotional Popup Manager</h3>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input type="checkbox" checked={draft.popup.enabled} onChange={(e) => onDraftChange({ ...draft, popup: { ...draft.popup, enabled: e.target.checked } })} />
            Enable Live Announcement Card on Subpages
          </label>
          <input value={draft.popup.title} onChange={(e) => onDraftChange({ ...draft, popup: { ...draft.popup, title: e.target.value } })} placeholder="Popup Title" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <textarea rows={3} value={draft.popup.message} onChange={(e) => onDraftChange({ ...draft, popup: { ...draft.popup, message: e.target.value } })} placeholder="Popup Message" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <div className="grid grid-cols-2 gap-3">
            <input value={draft.popup.couponCode || ''} onChange={(e) => onDraftChange({ ...draft, popup: { ...draft.popup, couponCode: e.target.value.toUpperCase() } })} placeholder="Coupon Code" className="rounded-xl border bg-transparent px-3 py-2 font-mono uppercase" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input value={draft.popup.ctaLabel} onChange={(e) => onDraftChange({ ...draft, popup: { ...draft.popup, ctaLabel: e.target.value } })} placeholder="CTA Label" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          </div>
        </AdmCard>
      )}

      {/* SEO MANAGER */}
      {subTab === 'seo' && (
        <AdmCard className="max-w-2xl space-y-4 text-xs">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Globe className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
            Global SEO &amp; OpenGraph Metadata
          </h3>
          <input value={draft.seo.siteTitle} onChange={(e) => onDraftChange({ ...draft, seo: { ...draft.seo, siteTitle: e.target.value } })} placeholder="Site Title" className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <textarea rows={3} value={draft.seo.metaDescription} onChange={(e) => onDraftChange({ ...draft, seo: { ...draft.seo, metaDescription: e.target.value } })} placeholder="Meta Description" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <input value={draft.seo.keywords} onChange={(e) => onDraftChange({ ...draft, seo: { ...draft.seo, keywords: e.target.value } })} placeholder="Keywords (comma separated)" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <input value={draft.seo.ogImage} onChange={(e) => onDraftChange({ ...draft, seo: { ...draft.seo, ogImage: e.target.value } })} placeholder="OpenGraph Image URL" className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={draft.seo.robotsIndex} onChange={(e) => onDraftChange({ ...draft, seo: { ...draft.seo, robotsIndex: e.target.checked } })} />
            Allow search engines to index this site
          </label>
        </AdmCard>
      )}

      {/* MEDIA LIBRARY */}
      {subTab === 'media' && (
        <AdmCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Media Library ({draft.mediaLibrary.length} assets)</h3>
              <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Upload PNG, JPEG, or WebP photography to reuse across dishes, hero, and pages.</p>
            </div>
            <label className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
              <Upload className="h-3.5 w-3.5" />
              Upload Image
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadMediaFile} className="hidden" />
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {draft.mediaLibrary.map((asset) => (
              <div key={asset.id} className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--adm-border)', backgroundColor: 'var(--adm-surface-alt)' }}>
                <img src={asset.url} alt={asset.name} className="h-32 w-full object-cover" />
                <div className="p-2.5 text-xs">
                  <div className="font-medium truncate">{asset.name}</div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-[10px] uppercase" style={{ color: 'var(--adm-text-muted)' }}>{asset.category}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(asset.url);
                        notify(`Copied URL for ${asset.name}`);
                      }}
                      className="text-[10px] underline cursor-pointer"
                      style={{ color: 'var(--adm-accent)' }}
                    >
                      Copy URL
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </AdmCard>
      )}
    </div>
  );
}
