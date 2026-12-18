import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  Flame,
  Heart,
  Leaf,
  Plus,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import type { Dish } from '../../../shared/types.ts';
import { formatMoney, spiceLabel } from '../../lib/constants.ts';
import {
  enrichDish,
  getDietaryIndicator,
  type ChefProfile,
  type EnrichedPromotion,
  type EnrichedTestimonial,
  type ExperienceItem,
} from '../../lib/editorialData.ts';
import type { AppView } from '../Header.tsx';
import { ResilientImage } from '../ResilientImage.tsx';

/* =========================================================================
   1. SIGNATURE DISH CARD
   Large circular/sculpted photo, overlapping discount % badge, rating +
   reviews, prep time, spice level, dietary tags, favorite, quick-view,
   floating price capsule, circular quick-add, expandable flavor notes.
   ========================================================================= */

interface SignatureDishCardProps {
  dish: Dish;
  currencySymbol: string;
  isFavorite: boolean;
  onToggleFavorite: (dishId: string) => void;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  featuredScale?: boolean;
}

export function SignatureDishCard({
  dish: rawDish,
  currencySymbol,
  isFavorite,
  onToggleFavorite,
  onSelectDish,
  onQuickAdd,
  featuredScale = false,
}: SignatureDishCardProps) {
  const [expanded, setExpanded] = useState(false);
  const dish = enrichDish(rawDish);
  const hasDiscount = dish.discountPrice != null && dish.discountPrice < dish.price;
  const discountPct = hasDiscount
    ? Math.round(((dish.price - (dish.discountPrice ?? dish.price)) / dish.price) * 100)
    : 0;
  const dietary = getDietaryIndicator(dish.dietaryTags);

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      className="group relative flex flex-col border p-5 transition-all duration-300 hover:-translate-y-1.5 organic-card"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface)',
        boxShadow: 'var(--shadow-soft)',
      }}
    >
      {/* Subtle full circle ring behind photo */}
      <div
        className="pointer-events-none absolute -top-3 -right-3 h-28 w-28 rounded-full border border-dashed opacity-35"
        style={{ borderColor: 'var(--primary)' }}
        aria-hidden="true"
      />

      {/* Image stage */}
      <div className="relative mb-5">
        <div
          onClick={() => onSelectDish(rawDish)}
          className={`relative overflow-hidden cursor-pointer ${
            featuredScale ? 'aspect-[4/3.4] rounded-[42px]' : 'aspect-square rounded-full mx-auto max-w-[290px] ring-halo'
          }`}
          style={{ backgroundColor: 'var(--surface-muted)' }}
        >
          <ResilientImage
            src={dish.imageUrl}
            alt={dish.name}
            accent={dish.galleryAccent}
            className="h-full w-full object-cover theme-photo group-hover:scale-[1.06]"
          />
          {!dish.available && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center text-white text-xs font-medium tracking-wide">
              Currently Unavailable
            </div>
          )}
        </div>

        {/* Overlapping Circular Discount / Popularity Stamp */}
        {(hasDiscount || dish.popular) && (
          <div
            className="absolute -top-2 left-1 sm:left-3 flex h-14 w-14 flex-col items-center justify-center rounded-full text-center shadow-lg"
            style={{
              backgroundColor: hasDiscount ? 'var(--secondary)' : 'var(--primary)',
              color: 'var(--primary-ink)',
            }}
          >
            {hasDiscount ? (
              <>
                <span className="font-mono text-xs font-semibold leading-none tabular-nums">-{discountPct}%</span>
                <span className="text-[9px] uppercase tracking-wider opacity-90 mt-0.5">Save</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 mb-0.5" strokeWidth={1.8} />
                <span className="text-[9px] font-medium leading-tight">Top</span>
              </>
            )}
          </div>
        )}

        {/* Floating Price Capsule */}
        <div
          className="absolute top-2 right-1 sm:right-2 rounded-full glass-panel px-3.5 py-1.5 font-mono text-xs font-medium tabular-nums flex items-center gap-1.5 border"
          style={{ color: 'var(--text)', borderColor: 'var(--border)' }}
        >
          {hasDiscount && (
            <span className="line-through opacity-50 text-[10px]">
              {formatMoney(dish.price, currencySymbol)}
            </span>
          )}
          <span>{formatMoney(dish.discountPrice ?? dish.price, currencySymbol)}</span>
        </div>

        {/* Overlapping Circular Action Cluster */}
        <div className="absolute bottom-1 right-1 sm:right-3 flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(dish.id);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full glass-panel border cursor-pointer transition-transform hover:scale-110"
            style={{
              borderColor: 'var(--border)',
              color: isFavorite ? 'var(--secondary)' : 'var(--text-secondary)',
            }}
            aria-label={isFavorite ? `Remove ${dish.name} from favorites` : `Save ${dish.name} to favorites`}
          >
            <Heart className="h-4 w-4" fill={isFavorite ? 'currentColor' : 'none'} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectDish(rawDish);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full glass-panel border cursor-pointer transition-transform hover:scale-110"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            aria-label={`Quick view ${dish.name}`}
          >
            <Eye className="h-4 w-4" strokeWidth={1.7} />
          </button>
          {dish.available && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickAdd(rawDish);
              }}
              className="flex h-11 w-11 items-center justify-center rounded-full shadow-lg cursor-pointer transition-transform hover:scale-110"
              style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
              aria-label={`Add ${dish.name} to bag`}
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
          <span className="truncate">{dish.chineseName} · {dietary.label}</span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0" style={{ color: 'var(--text)' }}>
            <Star className="h-3.5 w-3.5" fill="var(--secondary)" stroke="var(--secondary)" />
            {dish.rating.toFixed(1)}
            <span style={{ color: 'var(--text-muted)' }}>({dish.reviewCount})</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelectDish(rawDish)}
          className="text-left font-display text-2xl sm:text-[27px] font-normal leading-tight cursor-pointer hover:underline underline-offset-4"
          style={{ color: 'var(--text)' }}
        >
          {dish.name}
        </button>

        <p className="mt-2 text-xs leading-relaxed flex-1" style={{ color: 'var(--text-secondary)' }}>
          {dish.description}
        </p>

        {/* Secondary Metadata Strip */}
        <div className="mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
              {dish.prepMinutes}m
            </span>
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5" style={{ color: dish.spiceLevel > 0 ? 'var(--secondary)' : 'var(--text-muted)' }} />
              {spiceLabel(dish.spiceLevel)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 font-medium cursor-pointer"
            style={{ color: 'var(--primary)' }}
          >
            {expanded ? 'Less' : 'Flavor notes'}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {expanded && (
          <div className="mt-3 pt-3 border-t text-xs space-y-2" style={{ borderColor: 'var(--border)' }}>
            <div>
              <span className="font-medium" style={{ color: 'var(--text)' }}>Technique: </span>
              <span style={{ color: 'var(--text-secondary)' }}>{dish.technique}</span>
            </div>
            <div>
              <span className="font-medium" style={{ color: 'var(--text)' }}>Profile: </span>
              <span style={{ color: 'var(--text-secondary)' }}>{dish.flavorProfile.join(' · ')}</span>
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {dish.ingredients.slice(0, 5).join(', ')}
            </div>
          </div>
        )}
      </div>
    </motion.article>
  );
}

/* =========================================================================
   2. EDITORIAL FOOD CARD (Premium Featured Chef Card)
   Large asymmetric composition with layered concentric rings, technique,
   main ingredients, flavor profile, chef recommendation, and view CTA.
   ========================================================================= */

interface EditorialFoodCardProps {
  dish: Dish;
  currencySymbol: string;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  reverse?: boolean;
}

export function EditorialFoodCard({
  dish: rawDish,
  currencySymbol,
  onSelectDish,
  onQuickAdd,
  reverse = false,
}: EditorialFoodCardProps) {
  const dish = enrichDish(rawDish);

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      className="relative overflow-hidden rounded-[44px] border p-7 lg:p-10"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--bg-alt)',
        boxShadow: 'var(--shadow-soft)',
      }}
    >
      {/* Complete ambient full circle rings (unclipped) */}
      <div
        className="pointer-events-none hidden lg:block absolute right-8 top-8 h-28 w-28 rounded-full border opacity-25"
        style={{ borderColor: 'var(--primary)' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none hidden lg:block absolute right-12 top-12 h-20 w-20 rounded-full concentric-ring opacity-35"
        aria-hidden="true"
      />

      <div className={`relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center`}>
        <div className={`lg:col-span-5 flex justify-center ${reverse ? 'lg:order-2' : ''}`}>
          <div className="relative w-full max-w-[360px]">
            <div className="pointer-events-none absolute -inset-3 rounded-full border border-dashed opacity-45" style={{ borderColor: 'var(--primary)' }} aria-hidden="true" />
            <div
              onClick={() => onSelectDish(rawDish)}
              className="aspect-square w-full rounded-full overflow-hidden border-2 p-1.5 cursor-pointer group"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)' }}
            >
              <ResilientImage
                src={dish.imageUrl}
                alt={dish.name}
                accent={dish.galleryAccent}
                className="h-full w-full rounded-full object-cover theme-photo group-hover:scale-105"
              />
            </div>

            {/* Circular Floating Rating & Chef Seal */}
            <div
              className="absolute -bottom-2 -left-2 flex h-20 w-20 flex-col items-center justify-center rounded-full glass-panel border text-center"
              style={{ borderColor: 'var(--border)' }}
            >
              <span className="font-display text-2xl leading-none" style={{ color: 'var(--primary)' }}>
                {dish.rating.toFixed(1)}
              </span>
              <span className="text-[9px] mt-0.5 uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Chef Pick
              </span>
            </div>
          </div>
        </div>

        <div className={`lg:col-span-7 space-y-5 ${reverse ? 'lg:order-1' : ''}`}>
          <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>{dish.chineseName}</span>
            <span aria-hidden="true">·</span>
            <span>Executive Chef Recommendation</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{dish.prepMinutes} min</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectDish(rawDish)}
            className="text-left font-display text-4xl lg:text-5xl font-normal leading-[1.06] cursor-pointer hover:underline underline-offset-4"
            style={{ color: 'var(--text)' }}
          >
            {dish.name}
          </button>

          <p className="text-[15px] leading-[1.78] max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            {dish.chefNote}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-[24px] border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
              <div className="text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>Preparation Technique</div>
              <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>{dish.technique}</div>
            </div>
            <div className="rounded-[24px] border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
              <div className="text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>Flavor Architecture</div>
              <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>{dish.flavorProfile.join(' · ')}</div>
            </div>
          </div>

          <div className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>Key ingredients: </span>
            {dish.ingredients.join(' · ')}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-3">
            <div className="font-mono text-2xl tabular-nums font-medium" style={{ color: 'var(--text)' }}>
              {formatMoney(dish.discountPrice ?? dish.price, currencySymbol)}
            </div>
            <button
              type="button"
              onClick={() => onSelectDish(rawDish)}
              className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-medium cursor-pointer transition-transform hover:scale-[1.02]"
              style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
            >
              View Details &amp; Customize
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
            {dish.available && (
              <button
                type="button"
                onClick={() => onQuickAdd(rawDish)}
                className="inline-flex items-center gap-1.5 rounded-full border px-5 py-3 text-xs font-medium cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                Quick Add
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}

/* =========================================================================
   3. CIRCULAR FOOD CARD
   Pure porcelain circular dish presentation with orbiting price badge and
   radial hover ring.
   ========================================================================= */

interface CircularFoodCardProps {
  dish: Dish;
  currencySymbol: string;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
}

export function CircularFoodCard({ dish: rawDish, currencySymbol, onSelectDish, onQuickAdd }: CircularFoodCardProps) {
  const dish = enrichDish(rawDish);

  return (
    <article className="group flex flex-col items-center text-center">
      <div className="relative mb-5">
        <div
          className="pointer-events-none absolute -inset-2.5 rounded-full border border-dashed opacity-0 group-hover:opacity-60 transition-all duration-500 group-hover:rotate-12"
          style={{ borderColor: 'var(--primary)' }}
          aria-hidden="true"
        />
        <div
          onClick={() => onSelectDish(rawDish)}
          className="relative h-56 w-56 sm:h-60 sm:w-60 rounded-full overflow-hidden border p-1.5 cursor-pointer transition-transform duration-500 group-hover:scale-[1.03]"
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)', boxShadow: 'var(--shadow-soft)' }}
        >
          <ResilientImage
            src={dish.imageUrl}
            alt={dish.name}
            accent={dish.galleryAccent}
            className="h-full w-full rounded-full object-cover theme-photo group-hover:scale-105"
          />
        </div>

        {/* Bottom Floating Price Capsule */}
        <span
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full glass-panel border px-4 py-1 font-mono text-xs font-medium tabular-nums whitespace-nowrap"
          style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          {formatMoney(dish.discountPrice ?? dish.price, currencySymbol)}
        </span>

        {dish.available && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd(rawDish);
            }}
            className="absolute top-3 right-2 flex h-10 w-10 items-center justify-center rounded-full shadow-lg cursor-pointer transition-transform hover:scale-110"
            style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
            aria-label={`Add ${dish.name}`}
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
        {dish.chineseName} · ★ {dish.rating.toFixed(1)}
      </div>
      <button
        type="button"
        onClick={() => onSelectDish(rawDish)}
        className="font-display text-2xl font-normal cursor-pointer hover:underline underline-offset-4"
        style={{ color: 'var(--text)' }}
      >
        {dish.name}
      </button>
      <p className="mt-1.5 text-xs leading-relaxed max-w-[240px]" style={{ color: 'var(--text-muted)' }}>
        {dish.description}
      </p>
    </article>
  );
}

/* =========================================================================
   4. COMPACT MENU CARD
   Space-efficient horizontal row with circular dish photo, veg/non-veg
   indicator, prep time, spice level, availability, and circular add button.
   ========================================================================= */

interface CompactMenuCardProps {
  dish: Dish;
  currencySymbol: string;
  isFavorite: boolean;
  onToggleFavorite: (dishId: string) => void;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
}

export function CompactMenuCard({
  dish: rawDish,
  currencySymbol,
  isFavorite,
  onToggleFavorite,
  onSelectDish,
  onQuickAdd,
}: CompactMenuCardProps) {
  const dish = enrichDish(rawDish);
  const dietary = getDietaryIndicator(dish.dietaryTags);

  return (
    <article
      className="group flex items-center gap-4 rounded-[28px] border p-3.5 transition-all hover:-translate-y-0.5"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface)',
      }}
    >
      <button
        type="button"
        onClick={() => onSelectDish(rawDish)}
        className="h-20 w-20 sm:h-22 sm:w-22 shrink-0 rounded-full overflow-hidden border p-0.5 cursor-pointer"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <ResilientImage
          src={dish.imageUrl}
          alt={dish.name}
          accent={dish.galleryAccent}
          className="h-full w-full rounded-full object-cover theme-photo group-hover:scale-105"
        />
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-[10px] mb-0.5" style={{ color: 'var(--text-muted)' }}>
          <span
            className="inline-flex items-center gap-1 font-medium"
            style={{ color: dietary.isVeg ? 'var(--primary)' : 'var(--secondary)' }}
          >
            <Leaf className="h-3 w-3" />
            {dietary.label}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{dish.prepMinutes}m</span>
          {dish.spiceLevel > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{spiceLabel(dish.spiceLevel)}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelectDish(rawDish)}
          className="block w-full text-left font-display text-xl leading-snug truncate cursor-pointer hover:underline underline-offset-4"
          style={{ color: 'var(--text)' }}
        >
          {dish.name}
        </button>

        <p className="text-xs line-clamp-1 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          {dish.description}
        </p>

        <div className="mt-2 flex items-center gap-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span className="font-mono text-xs font-medium tabular-nums" style={{ color: 'var(--text)' }}>
            {formatMoney(dish.discountPrice ?? dish.price, currencySymbol)}
          </span>
          <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
            <Star className="h-3 w-3" fill="var(--secondary)" stroke="var(--secondary)" />
            {dish.rating.toFixed(1)}
          </span>
          {!dish.available && (
            <span className="font-medium" style={{ color: 'var(--secondary)' }}>Sold out</span>
          )}
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onToggleFavorite(dish.id)}
          className="flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer"
          style={{
            borderColor: 'var(--border)',
            color: isFavorite ? 'var(--secondary)' : 'var(--text-muted)',
          }}
          aria-label={`Favorite ${dish.name}`}
        >
          <Heart className="h-3.5 w-3.5" fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          disabled={!dish.available}
          onClick={() => onQuickAdd(rawDish)}
          className="flex h-9 w-9 items-center justify-center rounded-full cursor-pointer disabled:opacity-35 transition-transform hover:scale-105"
          style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
          aria-label={`Add ${dish.name}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}

/* =========================================================================
   5. PROMOTIONAL CARD
   Bold circular promo stamp, validity period, applicable categories,
   copyable coupon code, expandable terms & conditions, action CTA.
   ========================================================================= */

interface PromotionalCardProps {
  promo: EnrichedPromotion;
  onNavigate: (view: AppView) => void;
}

export function PromotionalCard({ promo, onNavigate }: PromotionalCardProps) {
  const [copied, setCopied] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  const handleCopy = () => {
    if (!promo.couponCode) return;
    navigator.clipboard?.writeText(promo.couponCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article
      className="relative overflow-hidden rounded-[36px] border p-7 flex flex-col justify-between transition-transform hover:-translate-y-1"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface)',
        boxShadow: 'var(--shadow-soft)',
      }}
    >
      {/* Complete concentric corner accent circles (unclipped) */}
      <div
        className="pointer-events-none absolute top-5 right-5 h-16 w-16 rounded-full border opacity-20"
        style={{ borderColor: 'var(--primary)' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-7 right-7 h-12 w-12 rounded-full concentric-ring opacity-30"
        aria-hidden="true"
      />

      <div>
        <div className="flex items-start justify-between gap-4 mb-5">
          {/* Circular Promo Seal */}
          <div
            className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full text-center shadow-md"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-ink)' }}
          >
            <span className="font-display text-lg font-medium leading-none">{promo.discountLabel}</span>
            <span className="text-[9px] uppercase tracking-wider opacity-85 mt-1">Offer</span>
          </div>

          <div className="text-right text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <div className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {promo.validUntil}
            </div>
            <div className="mt-1 opacity-80">{promo.applicableCategories.slice(0, 2).join(' · ')}</div>
          </div>
        </div>

        <h3 className="font-display text-2xl sm:text-3xl font-normal leading-tight mb-2" style={{ color: 'var(--text)' }}>
          {promo.title}
        </h3>
        <p className="text-sm leading-relaxed mb-5" style={{ color: 'var(--text-secondary)' }}>
          {promo.subtitle}
        </p>

        {promo.couponCode && (
          <button
            type="button"
            onClick={handleCopy}
            className="mb-5 flex w-full items-center justify-between rounded-full border border-dashed px-4 py-2.5 text-xs cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          >
            <span className="font-mono font-semibold tracking-wider">{promo.couponCode}</span>
            <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--primary)' }}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy code'}
            </span>
          </button>
        )}
      </div>

      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate(promo.targetView)}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium cursor-pointer transition-transform hover:scale-[1.03]"
            style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
          >
            {promo.ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowTerms((v) => !v)}
            className="text-[11px] underline underline-offset-4 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            {showTerms ? 'Hide terms' : 'Terms'}
          </button>
        </div>

        {showTerms && (
          <p className="text-[11px] leading-relaxed pt-2 border-t" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
            {promo.terms}
          </p>
        )}
      </div>
    </article>
  );
}

/* =========================================================================
   6. CHEF PROFILE CARD
   Large circular/organic portrait or typographic monogram circle, experience,
   specialization, bio, signature dish, View Profile trigger.
   ========================================================================= */

interface ChefProfileCardProps {
  chef: ChefProfile;
  onViewProfile: (chef: ChefProfile) => void;
}

export function ChefProfileCard({ chef, onViewProfile }: ChefProfileCardProps) {
  return (
    <article
      className="group relative flex flex-col items-center text-center rounded-[40px] border p-7 transition-all hover:-translate-y-1"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface)',
        boxShadow: 'var(--shadow-soft)',
      }}
    >
      <div className="relative mb-6">
        <div
          className="pointer-events-none absolute -inset-2.5 rounded-full border border-dashed opacity-40 group-hover:rotate-12 transition-transform duration-700"
          style={{ borderColor: 'var(--primary)' }}
          aria-hidden="true"
        />
        {chef.imageUrl ? (
          <div
            className="h-44 w-44 rounded-full overflow-hidden border-2 p-1"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-alt)' }}
          >
            <ResilientImage
              src={chef.imageUrl}
              alt={chef.name}
              className="h-full w-full rounded-full object-cover object-top theme-photo group-hover:scale-105"
            />
          </div>
        ) : (
          <div
            className="h-44 w-44 rounded-full flex flex-col items-center justify-center border-2"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: chef.accent,
              color: '#f8f5ef',
            }}
          >
            <span className="font-display text-5xl tracking-wide leading-none">{chef.chineseName}</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] mt-2 opacity-80">{chef.monogram}</span>
          </div>
        )}

        <span
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full glass-panel border px-3.5 py-1 text-[10px] font-mono whitespace-nowrap"
          style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          {chef.experience}
        </span>
      </div>

      <div className="text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
        {chef.chineseName} · {chef.title}
      </div>
      <h3 className="font-display text-3xl font-normal" style={{ color: 'var(--text)' }}>
        {chef.name}
      </h3>
      <p className="mt-2 text-xs font-medium" style={{ color: 'var(--primary)' }}>
        {chef.specialization}
      </p>
      <p className="mt-3 text-xs leading-relaxed flex-1 max-w-xs" style={{ color: 'var(--text-secondary)' }}>
        {chef.shortBio}
      </p>

      <div className="mt-5 pt-4 w-full border-t flex items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border)' }}>
        <span className="truncate text-left" style={{ color: 'var(--text-muted)' }}>
          Sig: <strong className="font-medium" style={{ color: 'var(--text)' }}>{chef.signatureDishName}</strong>
        </span>
        <button
          type="button"
          onClick={() => onViewProfile(chef)}
          className="inline-flex items-center gap-1 font-medium shrink-0 cursor-pointer hover:underline underline-offset-4"
          style={{ color: 'var(--primary)' }}
        >
          Profile
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}

/* =========================================================================
   7. EXPERIENCE CARD
   Varied circular, elliptical, and organic framing for Dining, Private Suites,
   Family Banquet, Chef's Counter, Catering, Takeaway, and Delivery.
   ========================================================================= */

interface ExperienceCardProps {
  experience: ExperienceItem;
  onNavigate: (view: AppView, categoryId?: string, scrollSection?: string) => void;
}

export function ExperienceCard({ experience, onNavigate }: ExperienceCardProps) {
  const frameClass =
    experience.shape === 'circle'
      ? 'aspect-square rounded-full max-w-[230px] mx-auto'
      : experience.shape === 'oval'
        ? 'aspect-[4/4.5] oval-frame'
        : 'aspect-[4/3.6] organic-card';

  return (
    <article
      className="group flex flex-col justify-between rounded-[36px] border p-5 transition-all hover:-translate-y-1"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface)',
      }}
    >
      <div>
        <div
          className={`relative overflow-hidden mb-5 border p-1 ${frameClass}`}
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface-muted)' }}
        >
          <ResilientImage
            src={experience.imageUrl}
            alt={experience.title}
            className={`h-full w-full object-cover theme-photo group-hover:scale-105 ${
              experience.shape === 'circle'
                ? 'rounded-full'
                : experience.shape === 'oval'
                  ? 'oval-frame'
                  : 'organic-card'
            }`}
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
          <span>{experience.subtitle}</span>
          <span className="inline-flex items-center gap-1 font-mono">
            <Users className="h-3 w-3" />
            {experience.meta}
          </span>
        </div>

        <h3 className="font-display text-2xl font-normal leading-tight" style={{ color: 'var(--text)' }}>
          {experience.title}
        </h3>
        <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {experience.description}
        </p>
      </div>

      <div className="mt-5 pt-3 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{experience.detailLine}</span>
        <button
          type="button"
          onClick={() => onNavigate(experience.targetView, undefined, experience.scrollSection)}
          className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer shrink-0 transition-transform hover:scale-105"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--primary)' }}
        >
          {experience.ctaLabel}
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    </article>
  );
}

/* =========================================================================
   8. TESTIMONIAL CARD (Customer Review Card)
   Circular monogram avatar, star rating, verified indicator, review date,
   quote, ordered dish tag.
   ========================================================================= */

interface TestimonialCardProps {
  item: EnrichedTestimonial;
  altShape?: boolean;
}

export function TestimonialCard({ item, altShape = false }: TestimonialCardProps) {
  const initials = item.author
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();

  return (
    <blockquote
      className={`relative p-7 border flex flex-col justify-between transition-transform hover:-translate-y-1 ${
        altShape ? 'organic-card-alt' : 'organic-card'
      }`}
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface)',
        boxShadow: 'var(--shadow-soft)',
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-0.5" aria-label={`Rated ${item.rating} out of 5`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className="h-3.5 w-3.5"
                fill={i < Math.round(item.rating) ? 'var(--secondary)' : 'none'}
                stroke="var(--secondary)"
              />
            ))}
            <span className="ml-1.5 font-mono text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {item.rating.toFixed(1)}
            </span>
          </div>
          <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
            {item.date}
          </span>
        </div>

        <p className="font-display text-xl italic leading-relaxed" style={{ color: 'var(--text)' }}>
          &ldquo;{item.quote}&rdquo;
        </p>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px]" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--primary)' }}>
          <span>Ordered:</span>
          <strong className="font-medium">{item.orderedDish}</strong>
        </div>
      </div>

      <footer className="mt-6 pt-4 border-t flex items-center gap-3.5" style={{ borderColor: 'var(--border)' }}>
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border font-display text-lg font-medium"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-alt)',
            color: 'var(--primary)',
          }}
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-medium">
            <span className="truncate">{item.author}</span>
            {item.verified && (
              <BadgeCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--primary)' }} aria-label="Verified diner" />
            )}
          </div>
          <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
            {item.role} · {item.publication}
          </div>
        </div>
      </footer>
    </blockquote>
  );
}

/* =========================================================================
   9. GALLERY CARD
   Mixed circular, elliptical, organic, and wide editorial feature proportions
   with smooth hover zoom and caption overlay reveal.
   ========================================================================= */

interface GalleryCardProps {
  src: string;
  caption: string;
  meta: string;
  note: string;
  frame: string;
  span: string;
  onClick: () => void;
}

export function GalleryCard({ src, caption, meta, note, frame, span, onClick }: GalleryCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group text-left flex flex-col cursor-pointer ${span}`}
    >
      <div
        className={`relative w-full overflow-hidden ${frame}`}
        style={{ backgroundColor: 'var(--surface-muted)', boxShadow: 'var(--shadow-soft)' }}
      >
        <ResilientImage
          src={src}
          alt={caption}
          className="h-full w-full object-cover theme-photo group-hover:scale-[1.06]"
        />
        <div
          className="pointer-events-none absolute inset-0 flex items-end p-6 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background: 'linear-gradient(to top, rgba(12,18,16,0.78) 0%, rgba(12,18,16,0.18) 55%, transparent 100%)',
          }}
        >
          <p className="text-xs leading-relaxed text-white/95 max-w-xs">{note}</p>
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-4 pt-4 pb-2 px-1 border-b" style={{ borderColor: 'var(--border)' }}>
        <span className="font-display text-xl" style={{ color: 'var(--text)' }}>{caption}</span>
        <span className="text-xs shrink-0" style={{ color: 'var(--text-muted)' }}>{meta}</span>
      </div>
    </button>
  );
}

/* =========================================================================
   10. RESERVATION FEATURE CARD
   Concentric circular seat dial, live seating rhythm, direct booking CTA.
   ========================================================================= */

interface ReservationFeatureCardProps {
  address: string;
  cityLine: string;
  onReserve: () => void;
}

export function ReservationFeatureCard({ address, cityLine, onReserve }: ReservationFeatureCardProps) {
  return (
    <div
      className="relative overflow-hidden rounded-[44px] border p-8 lg:p-12"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface)',
        boxShadow: 'var(--shadow-soft)',
      }}
    >
      {/* Complete ambient full concentric circles (unclipped) */}
      <div
        className="pointer-events-none hidden lg:block absolute right-10 bottom-10 h-28 w-28 rounded-full border opacity-20"
        style={{ borderColor: 'var(--primary)' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none hidden lg:block absolute right-14 bottom-14 h-20 w-20 rounded-full concentric-ring opacity-30"
        aria-hidden="true"
      />

      <div className="relative grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-4 flex justify-center">
          <div className="relative flex h-44 w-44 items-center justify-center rounded-full border" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-alt)' }}>
            <div className="pointer-events-none absolute inset-2.5 rounded-full border border-dashed spin-slow" style={{ borderColor: 'var(--primary)' }} aria-hidden="true" />
            <div className="text-center">
              <div className="font-display text-5xl font-normal leading-none" style={{ color: 'var(--primary)' }}>
                44
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] mt-1.5" style={{ color: 'var(--text-muted)' }}>
                Seats Nightly
              </div>
              <div className="text-[11px] mt-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
                2 Private Suites
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-8 space-y-4">
          <div className="text-xs tracking-wide" style={{ color: 'var(--text-muted)' }}>
            Evening Table Allocation · Instant Confirmation
          </div>
          <h3 className="font-display text-3xl lg:text-4xl font-normal leading-tight text-balance">
            Reserve beneath the cedar lanterns.
          </h3>
          <p className="text-sm leading-relaxed max-w-xl" style={{ color: 'var(--text-secondary)' }}>
            Tables release 30 days ahead across our Pine Courtyard, 8-seat Chef&apos;s Hearth Counter, Main Hall, and private Song-inspired suites. {address}, {cityLine}.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onReserve}
              className="inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-medium cursor-pointer transition-transform hover:scale-[1.03]"
              style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
            >
              Book a Table Now
              <ArrowRight className="h-4 w-4" />
            </button>
            <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              11:30 – 22:30 Daily
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
