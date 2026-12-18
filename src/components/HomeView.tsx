import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import type { BootstrapPayload, Dish } from '../../shared/types.ts';
import { useTimeTheme } from '../context/ThemeContext.tsx';
import { ASSETS } from '../lib/constants.ts';
import {
  CHEF_PROFILES,
  enrichPromo,
  enrichTestimonial,
  RESTAURANT_EXPERIENCES,
  type ChefProfile,
} from '../lib/editorialData.ts';
import {
  ChefProfileCard,
  CircularFoodCard,
  EditorialFoodCard,
  ExperienceCard,
  PromotionalCard,
  ReservationFeatureCard,
  SignatureDishCard,
  TestimonialCard,
} from './cards/CardSystem.tsx';
import { ChefProfileModal } from './ChefProfileModal.tsx';
import type { AppView, DisplayLanguage } from './Header.tsx';
import { RadialPhilosophyHub } from './RadialPhilosophyHub.tsx';
import { ResilientImage } from './ResilientImage.tsx';
import { ThemePalettePreview, TimeAtmosphereStrip } from './ThemeSwitcherPanel.tsx';

interface HomeViewProps {
  data: BootstrapPayload;
  language: DisplayLanguage;
  favoriteDishIds: string[];
  onToggleFavorite: (dishId: string) => void;
  onNavigate: (view: AppView, categoryId?: string, scrollSection?: string) => void;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
}

export function HomeView({
  data,
  language,
  favoriteDishIds,
  onToggleFavorite,
  onNavigate,
  onSelectDish,
  onQuickAdd,
}: HomeViewProps) {
  const { meta, resolved } = useTimeTheme();
  const [openFaq, setOpenFaq] = useState<string | null>(data.faqs[0]?.id || null);
  const [activeCategoryId, setActiveCategoryId] = useState<string>(data.categories[0]?.id || '');
  const [selectedChef, setSelectedChef] = useState<ChefProfile | null>(null);

  const symbol = data.settings.currencySymbol;
  const signatures = data.dishes.filter((d) => d.chefSpecial);
  const leadSignature = signatures[0] || data.dishes[0];
  const signatureRow = data.dishes
    .filter((d) => d.id !== leadSignature?.id && (d.chefSpecial || d.popular))
    .slice(0, 3);

  const activeCategory = data.categories.find((c) => c.id === activeCategoryId) || data.categories[0];
  const categoryPreviewDishes = activeCategory
    ? data.dishes.filter((d) => d.categoryId === activeCategory.id).slice(0, 3)
    : [];

  const enrichedPromos = data.promotions.map((p, i) => enrichPromo(p, i));
  const enrichedTestimonials = data.testimonials.map((t, i) => enrichTestimonial(t, i));

  const cmsSections = data.cms?.homepageSections || [];
  const findSec = (type: string) => cmsSections.find((s) => s.type === type);
  const isSecVisible = (type: string) => {
    const sec = findSec(type);
    return sec ? sec.visible : true;
  };
  const heroSec = findSec('hero');
  const catSec = findSec('food_categories');
  const sigSec = findSec('signature_collection');
  const promoSec = findSec('promo_banner');
  const chefSec = findSec('chef_intro');
  const testSec = findSec('testimonials');

  const heroTitle: Record<typeof resolved, string> = {
    morning: language === 'zh' ? '晨光茶烟，青瓷映席。' : heroSec?.title || 'Morning steam, glazed porcelain, and quiet light.',
    afternoon: language === 'zh' ? '午间炉火，手擀风味。' : 'Cast-iron flame and heirloom bowls at noon.',
    evening: language === 'zh' ? '暮色初起，果木生香。' : 'As dusk settles, the cedar hearth awakens.',
    night: language === 'zh' ? '夜色温玉，陈茶微醺。' : 'Late-hour jade, vintage tea, and lingering smoke.',
  };

  return (
    <div className="w-full overflow-x-clip">
      {/* =================================================================
          1. CIRCULAR-FIRST ART-DIRECTED HERO
         ================================================================= */}
      <section className="relative pt-28 pb-12 lg:pt-34 lg:pb-16 ambient-backdrop overflow-hidden">
        {/* Oversized Translucent Decorative Background Circle */}
        <div
          className="pointer-events-none absolute -right-40 -top-24 h-[680px] w-[680px] rounded-full opacity-[0.14]"
          style={{ background: 'radial-gradient(circle, var(--primary) 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-6 bottom-6 hidden lg:block h-44 w-44 rounded-full border border-dashed opacity-20"
          style={{ borderColor: 'var(--primary)' }}
          aria-hidden="true"
        />

        <div className="relative mx-auto grid w-full max-w-[1400px] grid-cols-1 lg:grid-cols-12 items-center gap-12 lg:gap-10 px-5 lg:px-10">
          {/* Left Editorial Typography */}
          <div className="lg:col-span-5 flex flex-col justify-center z-10">
            <div className="flex items-center gap-2.5 text-xs tracking-wide mb-6" style={{ color: 'var(--text-muted)' }}>
              <span>{data.settings.chineseName}</span>
              <span aria-hidden="true">·</span>
              <span>{meta.chapter}</span>
              <span aria-hidden="true">·</span>
              <span>San Francisco</span>
            </div>

            <motion.h1
              key={`${resolved}-${language}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="font-display font-normal leading-[1.02] tracking-tight text-balance"
              style={{
                fontSize: 'clamp(2.8rem, 4.7vw, 4.65rem)',
                color: 'var(--text)',
              }}
            >
              {heroTitle[resolved]}
            </motion.h1>

            <p className="mt-6 max-w-md text-[15px] leading-[1.78]" style={{ color: 'var(--text-secondary)' }}>
              {heroSec?.description || data.settings.description}
            </p>

            {/* Capsule CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('reservations')}
                className="group inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all hover:scale-[1.02]"
                style={{
                  backgroundColor: 'var(--cta-bg)',
                  color: 'var(--cta-ink)',
                  boxShadow: 'var(--shadow-soft)',
                }}
              >
                <span>{language === 'zh' ? '立即预约' : heroSec?.ctaLabel || 'Reserve a Table'}</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="inline-flex items-center gap-2 rounded-full border px-6 py-3.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'var(--text)', borderColor: 'var(--border-strong)' }}
              >
                <span>{language === 'zh' ? '探索菜单' : 'Explore Menu'}</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            {/* Paired Circular Tea Medallion & Scroll Cue */}
            <div className="mt-10 flex items-center justify-between gap-4 max-w-md pt-6 border-t" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-14 w-14 rounded-full overflow-hidden shrink-0 border p-0.5" style={{ borderColor: 'var(--border-strong)' }}>
                  <ResilientImage
                    src={ASSETS.xiaoLongBao}
                    alt="Artisan tea pairing dim sum"
                    className="h-full w-full rounded-full object-cover theme-photo"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Current Pour · {meta.label}
                  </div>
                  <div className="font-display text-lg leading-snug truncate" style={{ color: 'var(--text)' }}>
                    {meta.teaPairing}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('categories-explorer');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                aria-label="Scroll to culinary chapters"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border cursor-pointer transition-transform hover:translate-y-0.5"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
              >
                <ArrowDown className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>

          {/* Right Layered Circular Hero Composition */}
          <div className="lg:col-span-7 relative flex items-center justify-center py-6 lg:py-4">
            <div className="relative h-[360px] w-[360px] sm:h-[500px] sm:w-[500px] lg:h-[560px] lg:w-[560px] flex items-center justify-center">
              {/* Outer Concentric Static Ring */}
              <div
                className="pointer-events-none absolute inset-0 rounded-full border opacity-35"
                style={{ borderColor: 'var(--primary)' }}
                aria-hidden="true"
              />

              {/* Rotating Circular SVG Brand Typography */}
              <svg
                viewBox="0 0 400 400"
                className="pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] spin-slow opacity-60"
                aria-hidden="true"
              >
                <defs>
                  <path
                    id="heroCircleText"
                    d="M 200, 200 m -172, 0 a 172,172 0 1,1 344,0 a 172,172 0 1,1 -344,0"
                  />
                </defs>
                <text
                  fill="currentColor"
                  style={{ color: 'var(--primary)', fontSize: '10.5px', letterSpacing: '0.24em' }}
                  className="font-mono uppercase"
                >
                  <textPath href="#heroCircleText">
                    QINGCI · CONTEMPORARY CHINESE GASTRONOMY · 青瓷灶 · SAN FRANCISCO ·
                  </textPath>
                </text>
              </svg>

              {/* Secondary Inner Dashed Concentric Ring */}
              <div
                className="pointer-events-none absolute inset-11 sm:inset-14 rounded-full concentric-ring opacity-50 spin-reverse-slow"
                aria-hidden="true"
              />

              {/* Primary Large Circular Food Photography */}
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => {
                  const duck = data.dishes.find((d) => d.id === 'dish-peking-duck') || data.dishes[0];
                  if (duck) onSelectDish(duck);
                }}
                className="group relative h-[260px] w-[260px] sm:h-[365px] sm:w-[365px] lg:h-[405px] lg:w-[405px] rounded-full overflow-hidden border-2 p-2 cursor-pointer"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface)',
                  boxShadow: 'var(--shadow-soft)',
                }}
                aria-label="Inspect Lacquered Heritage Duck"
              >
                <ResilientImage
                  src={heroSec?.imageUrl || ASSETS.heroBanquet}
                  alt="Lacquered heritage duck plated on Song celadon porcelain"
                  className="h-full w-full rounded-full object-cover theme-photo group-hover:scale-[1.06]"
                  loading="eager"
                />
                <div
                  className="pointer-events-none absolute inset-2 rounded-full"
                  style={{
                    background: 'radial-gradient(circle at 50% 80%, rgba(16,24,20,0.68) 0%, transparent 56%)',
                  }}
                />
                <div className="absolute bottom-7 left-0 right-0 text-center text-white px-6">
                  <div className="text-[10px] uppercase tracking-[0.2em] opacity-80">Signature Roast</div>
                  <div className="font-display text-xl sm:text-2xl font-normal mt-0.5">
                    Lacquered Heritage Duck
                  </div>
                </div>
              </motion.button>

              {/* Floating Overlapping Circular Dish Thumbnail #1 (Top Right) */}
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.55 }}
                onClick={() => {
                  const xlb = data.dishes.find((d) => d.id === 'dish-xiaolongbao') || data.dishes[1];
                  if (xlb) onSelectDish(xlb);
                }}
                className="absolute top-3 right-0 sm:top-6 sm:right-2 h-24 w-24 sm:h-30 sm:w-30 rounded-full overflow-hidden border-2 p-1 glass-panel cursor-pointer transition-transform hover:scale-110"
                style={{ borderColor: 'var(--surface-elevated)' }}
                aria-label="Inspect Crab Roe Xiao Long Bao"
              >
                <ResilientImage
                  src={ASSETS.xiaoLongBao}
                  alt="Crab Roe Xiao Long Bao"
                  className="h-full w-full rounded-full object-cover theme-photo"
                />
              </motion.button>

              {/* Floating Overlapping Circular Dish Thumbnail #2 (Bottom Left) */}
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35, duration: 0.55 }}
                onClick={() => {
                  const mapo = data.dishes.find((d) => d.id === 'dish-mapo-wagyu') || data.dishes[2];
                  if (mapo) onSelectDish(mapo);
                }}
                className="absolute bottom-2 left-0 sm:bottom-8 sm:left-1 h-22 w-22 sm:h-28 sm:w-28 rounded-full overflow-hidden border-2 p-1 glass-panel cursor-pointer transition-transform hover:scale-110"
                style={{ borderColor: 'var(--surface-elevated)' }}
                aria-label="Inspect A5 Wagyu Mapo Tofu"
              >
                <ResilientImage
                  src={ASSETS.mapoWagyu}
                  alt="A5 Wagyu Mapo Tofu"
                  className="h-full w-full rounded-full object-cover theme-photo"
                />
              </motion.button>

              {/* Floating Circular Promotional Badge (Top Left) */}
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.42, duration: 0.5 }}
                onClick={() => onNavigate('gallery', undefined, 'offers')}
                className="hidden sm:flex absolute left-4 top-12 h-24 w-24 flex-col items-center justify-center rounded-full text-center shadow-lg cursor-pointer transition-transform hover:scale-105"
                style={{
                  backgroundColor: 'var(--secondary)',
                  color: '#fdf9f3',
                }}
              >
                <span className="font-mono text-sm font-semibold leading-none">
                  {enrichedPromos[0]?.discountLabel || '15% OFF'}
                </span>
                <span className="text-[10px] mt-1 leading-tight opacity-90 px-2">
                  Seasonal Offer
                </span>
              </motion.button>

              {/* Floating Circular Stat Badge (Bottom Right) */}
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.48, duration: 0.5 }}
                onClick={() => onNavigate('menu', 'cat-dumplings')}
                className="hidden sm:flex absolute right-4 bottom-8 h-24 w-24 flex-col items-center justify-center rounded-full glass-panel border text-center cursor-pointer transition-transform hover:scale-105"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="font-display text-2xl leading-none" style={{ color: 'var(--primary)' }}>
                  18
                </span>
                <span className="text-[9px] mt-1 leading-tight px-2" style={{ color: 'var(--text-secondary)' }}>
                  Hand-Pleated Folds
                </span>
              </motion.button>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Rounded Time Atmosphere Selector */}
      <TimeAtmosphereStrip />

      {/* =================================================================
          2. INTERACTIVE CIRCULAR FOOD CATEGORY EXPLORER
         ================================================================= */}
      {isSecVisible('food_categories') && <section id="categories-explorer" className="mx-auto max-w-[1400px] px-5 lg:px-10 py-20 lg:py-24 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              {catSec?.subtitle || '01. Twelve Culinary Chapters'}
            </div>
            <h2 className="font-display text-4xl lg:text-5xl font-normal tracking-tight">
              {catSec?.title || 'Explore by circular medallion'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            style={{ color: 'var(--text)', borderColor: 'var(--border-strong)' }}
          >
            Open Full Menu
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Varied-Size Horizontal Circular Explorer */}
        <div className="flex items-center gap-5 overflow-x-auto pb-5 pt-2 px-1">
          {data.categories.map((cat, idx) => {
            const active = cat.id === activeCategory?.id;
            const count = data.dishes.filter((d) => d.categoryId === cat.id).length;
            const sizeClass =
              idx % 3 === 0 ? 'h-28 w-28 sm:h-32 sm:w-32' : idx % 3 === 1 ? 'h-24 w-24 sm:h-26 sm:w-26' : 'h-26 w-26 sm:h-28 sm:w-28';

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                className="group flex flex-col items-center text-center shrink-0 cursor-pointer focus:outline-none"
              >
                <div className="relative mb-3">
                  {active && (
                    <div
                      className="pointer-events-none absolute -inset-2 rounded-full border border-dashed spin-slow"
                      style={{ borderColor: 'var(--primary)' }}
                      aria-hidden="true"
                    />
                  )}
                  <div
                    className={`${sizeClass} rounded-full overflow-hidden border-2 p-1 transition-all duration-300 ${
                      active ? 'scale-105' : 'group-hover:scale-105 opacity-85 group-hover:opacity-100'
                    }`}
                    style={{
                      borderColor: active ? 'var(--primary)' : 'var(--border-strong)',
                      backgroundColor: 'var(--surface)',
                      boxShadow: active ? 'var(--shadow-soft)' : 'none',
                    }}
                  >
                    <ResilientImage
                      src={cat.imageUrl}
                      alt={cat.name}
                      accent={cat.visualTone}
                      className="h-full w-full rounded-full object-cover theme-photo"
                    />
                  </div>
                  <span
                    className="absolute -bottom-1 right-0 flex h-7 w-7 items-center justify-center rounded-full font-mono text-[10px] font-medium tabular-nums border"
                    style={{
                      backgroundColor: active ? 'var(--cta-bg)' : 'var(--surface-elevated)',
                      color: active ? 'var(--cta-ink)' : 'var(--text)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    {count}
                  </span>
                </div>
                <span className="font-display text-lg leading-tight" style={{ color: active ? 'var(--primary)' : 'var(--text)' }}>
                  {cat.name}
                </span>
                <span className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {cat.chineseName}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Category Live Dish Preview */}
        {activeCategory && (
          <div className="mt-8 rounded-[42px] border p-7 lg:p-10" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-5 border-b" style={{ borderColor: 'var(--border)' }}>
              <div>
                <div className="text-xs tracking-wide mb-1" style={{ color: 'var(--text-muted)' }}>
                  Chapter {String(activeCategory.sortOrder).padStart(2, '0')} · {activeCategory.chineseName}
                </div>
                <h3 className="font-display text-3xl lg:text-4xl font-normal">{activeCategory.name}</h3>
                <p className="text-sm mt-1.5 max-w-xl" style={{ color: 'var(--text-secondary)' }}>
                  {activeCategory.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('menu', activeCategory.id)}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium cursor-pointer shrink-0 self-start md:self-auto"
                style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
              >
                Explore All in {activeCategory.name}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 justify-items-center">
              {categoryPreviewDishes.map((dish) => (
                <CircularFoodCard
                  key={dish.id}
                  dish={dish}
                  currencySymbol={symbol}
                  onSelectDish={onSelectDish}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          </div>
        )}
      </section>}

      {/* =================================================================
          3. FEATURED EDITORIAL CHEF DISH & SIGNATURE COLLECTION
         ================================================================= */}
      {isSecVisible('signature_collection') && <section className="mx-auto max-w-[1400px] px-5 lg:px-10 py-14 lg:py-20 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-xl">
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              {sigSec?.subtitle || "02. Chef's Signature Collection"}
            </div>
            <h2 className="font-display text-4xl lg:text-5xl font-normal tracking-tight text-balance">
              {sigSec?.title || 'Dishes sculpted by smoke, silence, and patience.'}
            </h2>
          </div>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Expand flavor notes or tap any plate for custom options
          </span>
        </div>

        {leadSignature && (
          <EditorialFoodCard
            dish={leadSignature}
            currencySymbol={symbol}
            onSelectDish={onSelectDish}
            onQuickAdd={onQuickAdd}
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {signatureRow.map((dish) => (
            <SignatureDishCard
              key={dish.id}
              dish={dish}
              currencySymbol={symbol}
              isFavorite={favoriteDishIds.includes(dish.id)}
              onToggleFavorite={onToggleFavorite}
              onSelectDish={onSelectDish}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      </section>}

      {/* Clean Full-Circle Hairline Section Divider */}
      <div className="mx-auto max-w-[1400px] px-5 lg:px-10 flex items-center gap-4" aria-hidden="true">
        <div className="h-px flex-1" style={{ backgroundColor: 'var(--border)' }} />
        <span className="h-2.5 w-2.5 rounded-full border" style={{ borderColor: 'var(--primary)', backgroundColor: 'var(--accent-soft)' }} />
        <div className="h-px flex-1" style={{ backgroundColor: 'var(--border)' }} />
      </div>

      {/* =================================================================
          4. RADIAL CULINARY PHILOSOPHY LAYOUT
         ================================================================= */}
      <section style={{ backgroundColor: 'var(--bg-alt)' }} className="py-20 lg:py-26">
        <div className="mx-auto max-w-[1400px] px-5 lg:px-10">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              03. Six Pillars of Craft
            </div>
            <h2 className="font-display text-4xl lg:text-5xl font-normal tracking-tight text-balance">
              Everything orbits around heat, time, and vessel.
            </h2>
            <p className="mt-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Select any orbital medallion to inspect the technique anchoring our kitchen.
            </p>
          </div>

          <RadialPhilosophyHub onExploreStory={() => onNavigate('story')} />
        </div>
      </section>

      {/* Clean Full-Circle Hairline Section Divider */}
      <div className="mx-auto max-w-[1400px] px-5 lg:px-10 flex items-center gap-4" aria-hidden="true">
        <div className="h-px flex-1" style={{ backgroundColor: 'var(--border)' }} />
        <span className="h-2.5 w-2.5 rounded-full border" style={{ borderColor: 'var(--primary)', backgroundColor: 'var(--accent-soft)' }} />
        <div className="h-px flex-1" style={{ backgroundColor: 'var(--border)' }} />
      </div>

      {/* =================================================================
          5. RESTAURANT EXPERIENCES (7 DISTINCT WAYS TO DINE)
         ================================================================= */}
      <section className="mx-auto max-w-[1400px] px-5 lg:px-10 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              04. Dining &amp; Hospitality Modes
            </div>
            <h2 className="font-display text-4xl lg:text-5xl font-normal tracking-tight">
              Seven ways to experience Qingci
            </h2>
          </div>
          <span className="text-xs max-w-xs md:text-right" style={{ color: 'var(--text-muted)' }}>
            From our 8-seat live hearth counter to linen-wrapped courier delivery
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {RESTAURANT_EXPERIENCES.slice(0, 6).map((exp) => (
            <ExperienceCard key={exp.id} experience={exp} onNavigate={onNavigate} />
          ))}
        </div>

        {/* Dedicated Delivery Callout Strip */}
        {RESTAURANT_EXPERIENCES[6] && (
          <div className="mt-8">
            <div
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[40px] border p-7 lg:p-9"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            >
              <div className="lg:col-span-3 flex justify-center">
                <div className="h-36 w-36 rounded-full overflow-hidden border-2 p-1 ring-halo" style={{ borderColor: 'var(--border-strong)' }}>
                  <ResilientImage
                    src={RESTAURANT_EXPERIENCES[6].imageUrl}
                    alt={RESTAURANT_EXPERIENCES[6].title}
                    className="h-full w-full rounded-full object-cover theme-photo"
                  />
                </div>
              </div>
              <div className="lg:col-span-6 space-y-2 text-center lg:text-left">
                <div className="text-xs" style={{ color: 'var(--primary)' }}>
                  {RESTAURANT_EXPERIENCES[6].subtitle} · {RESTAURANT_EXPERIENCES[6].meta}
                </div>
                <h3 className="font-display text-3xl font-normal">{RESTAURANT_EXPERIENCES[6].title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {RESTAURANT_EXPERIENCES[6].description}
                </p>
              </div>
              <div className="lg:col-span-3 flex justify-center lg:justify-end">
                <button
                  type="button"
                  onClick={() => onNavigate('menu')}
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                >
                  {RESTAURANT_EXPERIENCES[6].ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =================================================================
          6. PROMOTIONAL CAMPAIGNS WITH COPYABLE CODES
         ================================================================= */}
      {enrichedPromos.length > 0 && isSecVisible('promo_banner') && (
        <section className="mx-auto max-w-[1400px] px-5 lg:px-10 pb-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
                {promoSec?.subtitle || '05. Seasonal Privileges'}
              </div>
              <h2 className="font-display text-4xl lg:text-5xl font-normal tracking-tight">
                {promoSec?.title || 'Curated offers for the season'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('gallery', undefined, 'offers')}
              className="text-xs underline underline-offset-4 cursor-pointer self-start md:self-auto"
              style={{ color: 'var(--primary)' }}
            >
              View all privileges
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {enrichedPromos.slice(0, 3).map((promo) => (
              <PromotionalCard key={promo.id} promo={promo} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      )}

      {/* =================================================================
          7. SCULPTED COURTYARD SANCTUARY & FOUR-PERIOD PALETTE
         ================================================================= */}
      <section className="mx-auto max-w-[1400px] px-5 lg:px-10 pb-20">
        <div className="relative h-[440px] lg:h-[520px] rounded-[48px] overflow-hidden" style={{ boxShadow: 'var(--shadow-soft)' }}>
          <ResilientImage
            src={ASSETS.interiorCourtyard}
            alt="Qingci restaurant architectural interior with cedar screens, lanterns, and sculpted pine tree"
            className="h-full w-full object-cover theme-photo"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: 'linear-gradient(to top, var(--scrim-start) 0%, var(--scrim-mid) 52%, transparent 100%)',
            }}
          />
          <div className="absolute inset-0 flex flex-col justify-end p-8 lg:p-14 text-white">
            <div className="max-w-2xl">
              <div className="text-xs tracking-wide opacity-80 mb-2">Architectural Sanctuary</div>
              <h2 className="font-display text-4xl lg:text-6xl font-normal leading-tight text-balance">
                Light is our quietest ingredient.
              </h2>
              <p className="mt-3 text-sm lg:text-[15px] opacity-85 max-w-xl leading-relaxed">
                Experience how our courtyard shifts from bright celadon morning tea to deep midnight jade dining — mirrored live in the palette below.
              </p>
              <div className="mt-7 flex flex-wrap gap-3 items-center">
                <button
                  type="button"
                  onClick={() => onNavigate('reservations')}
                  className="rounded-full bg-white text-[#141d1a] px-7 py-3 text-sm font-medium cursor-pointer hover:scale-[1.03] transition-transform"
                >
                  Book the Courtyard
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('gallery')}
                  className="rounded-full border border-white/55 px-6 py-3 text-sm font-medium cursor-pointer hover:bg-white/10 transition-colors"
                >
                  View Monograph Gallery
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
                06. Four Periods of Light
              </div>
              <h3 className="font-display text-3xl lg:text-4xl font-normal">
                Preview the atmosphere at any hour
              </h3>
            </div>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Auto mode follows your local clock continuously
            </span>
          </div>
          <ThemePalettePreview />
        </div>
      </section>

      {/* =================================================================
          8. CULINARY ARTISANS & VERIFIED CUSTOMER REVIEWS
         ================================================================= */}
      <section className="py-20 lg:py-24" style={{ backgroundColor: 'var(--bg-alt)' }}>
        <div className="mx-auto max-w-[1400px] px-5 lg:px-10 space-y-20">
          {isSecVisible('chef_intro') && <div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
              <div>
                <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
                  {chefSec?.subtitle || '07. The Culinary Brigade'}
                </div>
                <h2 className="font-display text-4xl lg:text-5xl font-normal">
                  {chefSec?.title || 'Hands behind the flame and glaze'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('story')}
                className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium cursor-pointer self-start md:self-auto"
                style={{ color: 'var(--text)', borderColor: 'var(--border-strong)' }}
              >
                Full Story &amp; Lineage
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {CHEF_PROFILES.map((chef) => (
                <ChefProfileCard key={chef.id} chef={chef} onViewProfile={setSelectedChef} />
              ))}
            </div>
          </div>}

          {isSecVisible('testimonials') && <div>
            <div className="text-center max-w-xl mx-auto mb-12">
              <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
                {testSec?.subtitle || '08. Critical Notes & Verified Diners'}
              </div>
              <h2 className="font-display text-4xl lg:text-5xl font-normal">
                {testSec?.title || 'Reflections from the table'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {enrichedTestimonials.map((item, idx) => (
                <TestimonialCard key={item.id} item={item} altShape={idx === 1} />
              ))}
            </div>
          </div>}
        </div>
      </section>

      {/* =================================================================
          9. RESERVATION FEATURE DIAL + LOCATION, HOURS & FAQ
         ================================================================= */}
      <section id="visit" className="mx-auto max-w-[1400px] px-5 lg:px-10 py-20 lg:py-26 space-y-16 scroll-mt-24">
        {isSecVisible('reservations') && (
          <ReservationFeatureCard
            address={data.settings.address}
            cityLine={data.settings.cityLine}
            onReserve={() => onNavigate('reservations')}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 rounded-[36px] border p-8 lg:p-10 space-y-6" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <div>
              <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
                09. Visit Qingci
              </div>
              <h2 className="font-display text-4xl font-normal">{data.settings.address}</h2>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{data.settings.cityLine}</p>
              <div className="mt-4 text-xs space-y-1 font-mono" style={{ color: 'var(--text-muted)' }}>
                <div>{data.settings.phone}</div>
                <div>{data.settings.email}</div>
              </div>
            </div>

            <div className="border-t pt-5 space-y-4" style={{ borderColor: 'var(--border)' }}>
              {data.settings.openingHours.map((row) => (
                <div key={row.days} className="pb-3 border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                  <div className="text-sm font-medium">{row.days}</div>
                  <div className="text-xs mt-1 space-y-0.5" style={{ color: 'var(--text-muted)' }}>
                    <div>{row.morning}</div>
                    <div>{row.dinner}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              Frequently Asked
            </div>
            <h3 className="font-display text-3xl lg:text-4xl font-normal mb-6">
              Guidance before your visit
            </h3>
            <div className="space-y-3">
              {data.faqs.map((faq) => {
                const isOpen = openFaq === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-[26px] border px-6 transition-colors"
                    style={{
                      borderColor: isOpen ? 'var(--primary)' : 'var(--border)',
                      backgroundColor: isOpen ? 'var(--surface)' : 'transparent',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : faq.id)}
                      className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer"
                    >
                      <span className="font-display text-xl lg:text-2xl font-normal">{faq.question}</span>
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-full shrink-0 border transition-transform duration-200"
                        style={{
                          borderColor: 'var(--border-strong)',
                          transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        }}
                      >
                        <ChevronDown className="h-4 w-4" />
                      </span>
                    </button>
                    {isOpen && (
                      <p className="pb-5 pr-8 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <ChefProfileModal
        chef={selectedChef}
        onClose={() => setSelectedChef(null)}
        onExploreSignature={(dishId) => {
          if (dishId) {
            const match = data.dishes.find((d) => d.id === dishId);
            if (match) {
              onSelectDish(match);
              return;
            }
          }
          onNavigate('menu');
        }}
      />
    </div>
  );
}
