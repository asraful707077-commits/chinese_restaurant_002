import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import type { Dish, FooterConfig, PromotionBanner, RestaurantSettings } from '../../shared/types.ts';
import { apiRequest } from '../lib/api.ts';
import { ASSETS } from '../lib/constants.ts';
import { CHEF_PROFILES, enrichPromo, GALLERY_COLLECTION, type ChefProfile } from '../lib/editorialData.ts';
import { BrandMark } from './BrandMark.tsx';
import { ChefProfileCard, GalleryCard, PromotionalCard } from './cards/CardSystem.tsx';
import { ChefProfileModal } from './ChefProfileModal.tsx';
import type { AppView } from './Header.tsx';
import { RadialPhilosophyHub } from './RadialPhilosophyHub.tsx';
import { ResilientImage } from './ResilientImage.tsx';
import { ThemePalettePreview } from './ThemeSwitcherPanel.tsx';

export function StoryView({
  settings,
  dishes,
  onNavigate,
  onSelectDish,
}: {
  settings: RestaurantSettings;
  dishes?: Dish[];
  onNavigate: (view: AppView) => void;
  onSelectDish?: (dish: Dish) => void;
}) {
  const [selectedChef, setSelectedChef] = useState<ChefProfile | null>(null);

  return (
    <div className="pt-28 pb-24 overflow-x-clip">
      <div className="mx-auto max-w-[1400px] px-5 lg:px-10">
        {/* Hero Statement with Concentric Circle Backdrop */}
        <div className="relative mb-20 pt-4">
          <div
            className="pointer-events-none hidden lg:block absolute right-4 top-0 h-56 w-56 rounded-full border border-dashed opacity-25 spin-slow"
            style={{ borderColor: 'var(--primary)' }}
            aria-hidden="true"
          />
          <div className="max-w-3xl relative">
            <div className="text-xs tracking-wide mb-3" style={{ color: 'var(--text-muted)' }}>
              Our Heritage · {settings.chineseName}
            </div>
            <h1 className="font-display text-5xl lg:text-6xl font-normal leading-[1.04] text-balance">
              Crafted in the rhythm of kiln, flame, and daylight.
            </h1>
            <p className="mt-6 text-[16px] leading-[1.82]" style={{ color: 'var(--text-secondary)' }}>
              Qingci takes its name from the luminous pale-green celadon glazes fired during China&apos;s Song Dynasty — objects prized for quiet proportion, tactile depth, and the way their surface color shifts subtly from dawn until dusk.
            </p>
          </div>
        </div>

        {/* Architecture Block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mb-24 items-stretch">
          <div className="lg:col-span-7 vessel-frame overflow-hidden min-h-[380px]" style={{ boxShadow: 'var(--shadow-soft)' }}>
            <ResilientImage
              src={ASSETS.interiorCourtyard}
              alt="Qingci main courtyard architectural space"
              className="h-full w-full object-cover theme-photo"
            />
          </div>
          <div className="lg:col-span-5 flex flex-col justify-between p-8 lg:p-10 organic-card-alt border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <div>
              <div className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
                The Architecture
              </div>
              <h2 className="font-display text-3xl font-normal leading-tight mb-4">
                Smoked cedar screens framing a living pine courtyard.
              </h2>
              <p className="text-sm leading-[1.8]" style={{ color: 'var(--text-secondary)' }}>
                Designed as a sanctuary from urban noise, every dining table sits along sightlines calibrated for morning natural diffusion and warm amber reflection after sunset. Guests dine from custom stoneware thrown exclusively for our broth, roast, and tea courses.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reservations')}
              className="mt-8 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-medium self-start cursor-pointer"
              style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
            >
              Reserve Your Seat
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Culinary Brigade (3 Distinct Chef Profile Cards) */}
        <div className="pb-20 mb-20 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="max-w-xl mb-12">
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              Leadership &amp; Lineage
            </div>
            <h2 className="font-display text-4xl lg:text-5xl font-normal">
              Meet the culinary directors
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {CHEF_PROFILES.map((chef) => (
              <ChefProfileCard key={chef.id} chef={chef} onViewProfile={setSelectedChef} />
            ))}
          </div>
        </div>

        {/* Radial Culinary Philosophy Layout */}
        <div className="pb-20 mb-16 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="text-center max-w-xl mx-auto mb-12">
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              Six Craft Disciplines
            </div>
            <h2 className="font-display text-4xl font-normal">
              How every service takes shape
            </h2>
          </div>
          <RadialPhilosophyHub onExploreStory={() => onNavigate('menu')} />
        </div>

        {/* Four Atmospheres Preview */}
        <div>
          <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
            Time-Reactive Experience
          </div>
          <h3 className="font-display text-3xl font-normal mb-8">Four Atmospheres of the Day</h3>
          <ThemePalettePreview />
        </div>
      </div>

      <ChefProfileModal
        chef={selectedChef}
        onClose={() => setSelectedChef(null)}
        onExploreSignature={(dishId) => {
          if (dishId && dishes && onSelectDish) {
            const found = dishes.find((d) => d.id === dishId);
            if (found) {
              onSelectDish(found);
              return;
            }
          }
          onNavigate('menu');
        }}
      />
    </div>
  );
}

export function GalleryView({
  promotions,
  onNavigate,
}: {
  promotions: PromotionBanner[];
  onNavigate: (view: AppView) => void;
}) {
  const [lightbox, setLightbox] = useState<{ src: string; caption: string; meta: string; note: string } | null>(null);
  const enrichedPromos = promotions.map((p, i) => enrichPromo(p, i));

  return (
    <div className="pt-28 pb-28">
      <div className="mx-auto max-w-[1400px] px-5 lg:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              Visual Monograph
            </div>
            <h1 className="font-display text-5xl lg:text-6xl font-normal tracking-tight">
              Atmosphere &amp; Plates
            </h1>
          </div>
          <p className="text-sm max-w-sm" style={{ color: 'var(--text-muted)' }}>
            Select any circular, elliptical, or editorial photograph to inspect detail. Grading responds live to the active time mood.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {GALLERY_COLLECTION.map((item) => (
            <GalleryCard
              key={item.id}
              src={item.src}
              caption={item.caption}
              meta={item.meta}
              note={item.note}
              frame={item.frame}
              span={item.span}
              onClick={() => setLightbox(item)}
            />
          ))}
        </div>

        {enrichedPromos.length > 0 && (
          <div id="offers" className="mt-20 pt-14 border-t scroll-mt-24" style={{ borderColor: 'var(--border)' }}>
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              Current Offers &amp; Seasonal Events
            </div>
            <h2 className="font-display text-4xl lg:text-5xl font-normal mb-10">Seasonal Privileges</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {enrichedPromos.map((promo) => (
                <PromotionalCard key={promo.id} promo={promo} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {lightbox && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-6"
            onClick={() => setLightbox(null)}
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="absolute top-6 right-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 text-white/80 hover:text-white cursor-pointer"
              aria-label="Close lightbox"
            >
              <X className="h-5 w-5" />
            </button>
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="max-w-5xl w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={lightbox.src}
                alt={lightbox.caption}
                className="w-full max-h-[75vh] object-contain mx-auto rounded-[28px]"
              />
              <div className="mt-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-white/90 px-2">
                <span className="font-display text-2xl">{lightbox.caption}</span>
                <span className="text-xs opacity-75">{lightbox.meta}</span>
              </div>
              <p className="mt-1 px-2 text-xs text-white/70 max-w-xl">{lightbox.note}</p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Footer({
  settings,
  onNavigate,
  cmsFooter,
}: {
  settings: RestaurantSettings;
  onNavigate: (view: AppView) => void;
  cmsFooter?: FooterConfig;
}) {
  const [nlEmail, setNlEmail] = useState('');
  const [nlStatus, setNlStatus] = useState<'idle' | 'busy' | 'ok' | 'err'>('idle');
  const [nlMsg, setNlMsg] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlEmail.trim()) return;
    setNlStatus('busy');
    setNlMsg('');
    try {
      const res = await apiRequest<{ subscribed: boolean; duplicate?: boolean }>('/api/newsletter/subscribe', {
        method: 'POST',
        body: { email: nlEmail.trim(), source: 'footer' },
      });
      setNlStatus('ok');
      setNlMsg(res.duplicate ? 'You are already subscribed to seasonal notes.' : 'Subscribed. Welcome to the Qingci ledger.');
      setNlEmail('');
    } catch (err) {
      setNlStatus('err');
      setNlMsg(err instanceof Error ? err.message : 'Unable to subscribe.');
    }
  };

  const brandName = cmsFooter?.logoName || settings.name;
  const description = cmsFooter?.description || `${settings.tagline}. ${settings.address}, ${settings.cityLine}.`;
  const copyright = cmsFooter?.copyright || `© ${new Date().getFullYear()} ${settings.name} Dining. All rights reserved.`;
  const columns = cmsFooter?.columns && cmsFooter.columns.length > 0 ? cmsFooter.columns : null;
  const showNewsletter = cmsFooter ? cmsFooter.showNewsletter : true;
  const showPaymentIcons = cmsFooter ? cmsFooter.showPaymentIcons : true;

  return (
    <footer className="border-t" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}>
      <div className="mx-auto max-w-[1400px] px-5 lg:px-10 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="md:col-span-4 space-y-5">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <BrandMark className="h-6 w-6" />
                <span className="font-display text-3xl">{brandName}</span>
                <span className="text-sm ml-1" style={{ color: 'var(--text-muted)' }}>
                  {settings.chineseName}
                </span>
              </div>
              <p className="text-sm leading-relaxed max-w-sm" style={{ color: 'var(--text-secondary)' }}>
                {description}
              </p>
            </div>

            {showNewsletter && (
              <form onSubmit={handleSubscribe} className="space-y-2 max-w-sm">
                <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Seasonal Dispatch
                </div>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={nlEmail}
                    onChange={(e) => setNlEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="flex-1 min-w-0 rounded-full border bg-transparent px-4 py-2 text-xs"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                  />
                  <button
                    type="submit"
                    disabled={nlStatus === 'busy'}
                    className="rounded-full px-4 py-2 text-xs font-medium cursor-pointer shrink-0 disabled:opacity-60"
                    style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                  >
                    {nlStatus === 'busy' ? 'Saving...' : 'Join'}
                  </button>
                </div>
                {nlMsg && (
                  <p className="text-[11px]" style={{ color: nlStatus === 'err' ? '#dc2626' : 'var(--primary)' }}>
                    {nlMsg}
                  </p>
                )}
              </form>
            )}
          </div>

          {columns ? (
            columns.slice(0, 2).map((col) => (
              <div key={col.id} className="md:col-span-2 space-y-2.5 text-sm">
                <div className="text-xs font-medium mb-3" style={{ color: 'var(--text-muted)' }}>
                  {col.heading}
                </div>
                {col.links.map((link, idx) => (
                  <div key={`${col.id}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => onNavigate(link.target)}
                      className="hover:underline underline-offset-4 cursor-pointer"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {link.label}
                    </button>
                  </div>
                ))}
              </div>
            ))
          ) : (
            <div className="md:col-span-4 space-y-2.5 text-sm">
              <div className="text-xs font-medium mb-3" style={{ color: 'var(--text-muted)' }}>
                Explore
              </div>
              {(
                [
                  { id: 'menu', label: 'Dining Menu' },
                  { id: 'reservations', label: 'Table Reservations' },
                  { id: 'story', label: 'Our Story & Brigade' },
                  { id: 'gallery', label: 'Gallery & Offers' },
                ] as { id: AppView; label: string }[]
              ).map((link) => (
                <div key={link.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.id)}
                    className="hover:underline underline-offset-4 cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {link.label}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="md:col-span-4 space-y-2.5 text-sm">
            <div className="text-xs font-medium mb-3" style={{ color: 'var(--text-muted)' }}>
              Concierge &amp; Management
            </div>
            <div className="font-mono text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <div>{settings.phone}</div>
              <div>{settings.email}</div>
              <div>Instagram: {cmsFooter?.socialInstagram || settings.socialInstagram}</div>
              <div>WeChat: {cmsFooter?.socialWechat || settings.socialWechat}</div>
            </div>
            <div className="pt-3 flex items-center gap-5 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--text)' }}
              >
                Customer Account
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Staff Console
              </button>
            </div>
            {showPaymentIcons && (
              <div className="pt-3 flex flex-wrap gap-1.5 text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                {['VISA', 'MASTERCARD', 'AMEX', 'APPLE PAY'].map((pm) => (
                  <span key={pm} className="rounded-full border px-2.5 py-0.5" style={{ borderColor: 'var(--border)' }}>
                    {pm}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>{copyright}</span>
          <span>Dynamic Four-Period Lighting · Auto Sync Enabled</span>
        </div>
      </div>
    </footer>
  );
}
