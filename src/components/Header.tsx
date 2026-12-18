import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Clock,
  Globe,
  Home,
  Menu,
  Moon,
  Plus,
  Search,
  ShoppingBag,
  Sun,
  Sunrise,
  Sunset,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  Category,
  Dish,
  HeaderConfig,
  PromotionBanner,
  ResolvedTimeTheme,
  TimeThemePreference,
} from '../../shared/types.ts';
import { THEME_META, useTimeTheme } from '../context/ThemeContext.tsx';
import { formatMoney } from '../lib/constants.ts';
import { BrandMark } from './BrandMark.tsx';
import { ResilientImage } from './ResilientImage.tsx';

export type AppView = 'home' | 'menu' | 'story' | 'gallery' | 'reservations' | 'account' | 'admin';
export type DisplayLanguage = 'en' | 'zh';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView, categoryId?: string, scrollSection?: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  isSignedIn: boolean;
  restaurantName: string;
  categories: Category[];
  dishes: Dish[];
  promotions: PromotionBanner[];
  currencySymbol: string;
  language: DisplayLanguage;
  onToggleLanguage: () => void;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  cmsHeader?: HeaderConfig;
}

const THEME_ICONS: Record<ResolvedTimeTheme, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Sunset,
  night: Moon,
};

export function Header({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  onOpenSearch,
  isSignedIn,
  restaurantName,
  categories,
  dishes,
  promotions,
  currencySymbol,
  language,
  onToggleLanguage,
  onSelectDish,
  onQuickAdd,
  cmsHeader,
}: HeaderProps) {
  const { preference, resolved, meta, localClock, setPreference } = useTimeTheme();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const themeRef = useRef<HTMLDivElement>(null);
  const megaRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 32);
      if (y > 260 && y > lastScrollY.current + 12 && !megaOpen && !themeOpen) {
        setHidden(true);
      } else if (y < lastScrollY.current - 6 || y < 120) {
        setHidden(false);
      }
      lastScrollY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [megaOpen, themeOpen]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const ActiveThemeIcon = THEME_ICONS[resolved];
  const featuredDishes = dishes.filter((d) => d.chefSpecial).slice(0, 3);
  const activePromo = promotions[0];

  const labels =
    language === 'zh'
      ? {
          home: '首页',
          menu: '菜单',
          story: '品牌',
          gallery: '画廊',
          offers: '礼遇',
          reserve: '预约',
          contact: '联系',
          admin: '管理',
          tagline: '青瓷灶 · 当代中餐',
        }
      : {
          home: 'Home',
          menu: 'Menu',
          story: 'Story',
          gallery: 'Gallery',
          offers: 'Offers',
          reserve: 'Reserve',
          contact: 'Contact',
          admin: 'Admin',
          tagline: '青瓷灶 · Tea & Fire',
        };

  const displayBrand = cmsHeader?.brandName || restaurantName;
  const displayTagline = cmsHeader?.tagline || labels.tagline;
  const displayReserveCta = cmsHeader?.ctaLabel || labels.reserve;
  const showSearch = cmsHeader ? cmsHeader.showSearch : true;
  const showLanguageToggle = cmsHeader ? cmsHeader.showLanguageToggle : true;
  const showThemeSelector = cmsHeader ? cmsHeader.showThemeSelector : true;
  const showMegaMenu = cmsHeader ? cmsHeader.showMegaMenu : true;
  const isSticky = cmsHeader ? cmsHeader.sticky : true;

  const navItems: { id: string; view: AppView; label: string; hasMega?: boolean; section?: string }[] =
    cmsHeader && cmsHeader.navItems.length > 0
      ? [...cmsHeader.navItems]
          .filter((item) => item.visible)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item) => ({
            id: item.id,
            view: item.target as AppView,
            label: language === 'zh' && item.zhLabel ? item.zhLabel : item.label,
            hasMega: item.target === 'menu' && showMegaMenu,
            section: item.scrollSection,
          }))
      : [
          { id: 'home', view: 'home', label: labels.home },
          { id: 'menu', view: 'menu', label: labels.menu, hasMega: showMegaMenu },
          { id: 'story', view: 'story', label: labels.story },
          { id: 'gallery', view: 'gallery', label: labels.gallery },
          { id: 'offers', view: 'gallery', label: labels.offers, section: 'offers' },
          { id: 'contact', view: 'home', label: labels.contact, section: 'visit' },
        ];

  const handleNav = (view: AppView, categoryId?: string, section?: string) => {
    onNavigate(view, categoryId, section);
    setMegaOpen(false);
    setThemeOpen(false);
    setMobileMenuOpen(false);
  };

  if (cmsHeader && !cmsHeader.visible) {
    return null;
  }

  return (
    <>
      {/* =================================================================
          FLOATING CAPSULE GLASSMORPHIC HEADER
         ================================================================= */}
      <motion.header
        animate={{ y: isSticky && hidden ? -110 : 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className={`${isSticky ? 'fixed' : 'absolute'} top-0 left-0 right-0 z-40 pointer-events-none px-3 sm:px-6 pt-3 sm:pt-4`}
      >
        <div
          ref={megaRef}
          className="pointer-events-auto relative mx-auto max-w-[1400px]"
        >
          <div
            className={`flex h-16 items-center justify-between gap-3 sm:gap-5 px-3 sm:px-4 rounded-full transition-all duration-300 ${
              scrolled || activeView !== 'home' || megaOpen ? 'glass-capsule' : ''
            }`}
            style={{
              backgroundColor:
                scrolled || activeView !== 'home' || megaOpen ? undefined : 'transparent',
            }}
          >
            {/* LEFT: Animated Brand Seal + Wordmark */}
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="flex items-center gap-2.5 pl-1.5 pr-2 whitespace-nowrap shrink-0 cursor-pointer group"
              style={{ color: 'var(--text)' }}
              aria-label={`${restaurantName} home`}
            >
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 group-hover:rotate-12 group-hover:scale-105"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                <BrandMark className="h-5 w-5" />
              </span>
              <span className="flex flex-col text-left leading-none">
                <span className="font-display text-2xl font-medium tracking-tight">
                  {displayBrand}
                </span>
                <span
                  className="hidden xl:block text-[10px] tracking-[0.14em] mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {displayTagline}
                </span>
              </span>
            </button>

            {/* CENTER: Floating Capsule Navigation Track */}
            <nav
              className="hidden lg:flex items-center gap-0.5 rounded-full p-1 border"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
              aria-label="Primary navigation"
            >
              {navItems.map((item) => {
                const isActive =
                  item.id === 'offers'
                    ? false
                    : item.id === 'contact'
                      ? false
                      : activeView === item.view;
                if (item.hasMega) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMegaOpen((prev) => !prev)}
                      onMouseEnter={() => setMegaOpen(true)}
                      className="relative flex items-center gap-1 rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      style={{
                        color: isActive || megaOpen ? 'var(--primary-ink)' : 'var(--text-secondary)',
                      }}
                    >
                      {(isActive || megaOpen) && (
                        <motion.span
                          layoutId="header-capsule-active"
                          className="absolute inset-0 rounded-full -z-0"
                          style={{ backgroundColor: 'var(--primary)' }}
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                      <ChevronDown
                        className={`relative z-10 h-3 w-3 transition-transform duration-200 ${megaOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.view, undefined, item.section)}
                    className="relative rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    style={{
                      color: isActive ? 'var(--primary-ink)' : 'var(--text-secondary)',
                    }}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="header-capsule-active"
                        className="absolute inset-0 rounded-full -z-0"
                        style={{ backgroundColor: 'var(--primary)' }}
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* RIGHT: Circular Utility Medallions + Capsule Reserve CTA */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Search Overlay Trigger */}
              {showSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setMegaOpen(false);
                    onOpenSearch();
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer transition-all hover:scale-105"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--text)',
                  }}
                  aria-label="Search menu"
                  title="Search dishes"
                >
                  <Search className="h-[17px] w-[17px]" strokeWidth={1.65} />
                </button>
              )}

              {/* Language Switch */}
              {showLanguageToggle && (
                <button
                  type="button"
                  onClick={onToggleLanguage}
                  className="hidden sm:flex h-10 items-center gap-1 rounded-full border px-3 text-[11px] font-medium cursor-pointer transition-all hover:scale-105 whitespace-nowrap shrink-0"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--text)',
                  }}
                  aria-label="Switch language"
                  title="Toggle English / Chinese labels"
                >
                  <Globe className="h-3.5 w-3.5 opacity-70" strokeWidth={1.6} />
                  <span>{language === 'en' ? '中文' : 'EN'}</span>
                </button>
              )}

              {/* Time Atmosphere Popover */}
              {showThemeSelector && <div className="relative hidden sm:block" ref={themeRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMegaOpen(false);
                    setThemeOpen((prev) => !prev);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer transition-all hover:scale-105"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--text)',
                  }}
                  aria-label={`Time atmosphere: ${meta.label}`}
                  title={`${meta.chapter} (${meta.label})`}
                >
                  <ActiveThemeIcon className="h-[17px] w-[17px]" strokeWidth={1.65} />
                </button>

                <AnimatePresence>
                  {themeOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 mt-3 w-76 rounded-[28px] glass-panel border p-4 z-50"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                        <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                          Light · {localClock}
                        </span>
                        <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--primary)' }}>
                          {preference === 'auto' ? 'Auto' : meta.label}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {(['auto', 'morning', 'afternoon', 'evening', 'night'] as TimeThemePreference[]).map((opt) => {
                          const isActive = preference === opt;
                          const label = opt === 'auto' ? 'Auto (Local Clock)' : THEME_META[opt].label;
                          const subtitle =
                            opt === 'auto'
                              ? `Now: ${meta.chapter}`
                              : `${THEME_META[opt].chapter} · ${THEME_META[opt].hours}`;
                          const Icon = opt === 'auto' ? Clock : THEME_ICONS[opt];
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setPreference(opt);
                                setThemeOpen(false);
                              }}
                              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors cursor-pointer"
                              style={{
                                backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                                color: isActive ? 'var(--text)' : 'var(--text-secondary)',
                              }}
                            >
                              <span
                                className="flex h-8 w-8 items-center justify-center rounded-full shrink-0"
                                style={{ backgroundColor: isActive ? 'var(--primary)' : 'var(--surface-muted)', color: isActive ? 'var(--primary-ink)' : 'var(--text-muted)' }}
                              >
                                <Icon className="h-3.5 w-3.5" strokeWidth={1.65} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium">{label}</div>
                                <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                                  {subtitle}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>}

              {/* Account Medallion */}
              <button
                type="button"
                onClick={() => handleNav('account')}
                className="hidden md:flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer transition-all hover:scale-105"
                style={{
                  borderColor: isSignedIn ? 'var(--primary)' : 'var(--border)',
                  backgroundColor: isSignedIn ? 'var(--accent-soft)' : 'var(--surface)',
                  color: isSignedIn ? 'var(--primary)' : 'var(--text)',
                }}
                aria-label="Customer account"
                title="Customer Account"
              >
                <User className="h-[17px] w-[17px]" strokeWidth={1.65} />
              </button>

              {/* Shopping Bag Capsule */}
              <button
                type="button"
                onClick={onOpenCart}
                className="flex h-10 items-center gap-2 rounded-full border px-3.5 cursor-pointer transition-all hover:scale-105 whitespace-nowrap shrink-0"
                style={{
                  borderColor: cartCount > 0 ? 'var(--primary)' : 'var(--border)',
                  backgroundColor: cartCount > 0 ? 'var(--accent-soft)' : 'var(--surface)',
                  color: cartCount > 0 ? 'var(--primary)' : 'var(--text)',
                }}
                aria-label={`Shopping bag, ${cartCount} items`}
              >
                <ShoppingBag className="h-[17px] w-[17px]" strokeWidth={1.65} />
                <span className="font-mono text-xs font-medium tabular-nums">{cartCount}</span>
              </button>

              {/* Primary Reserve Capsule CTA */}
              <button
                type="button"
                onClick={() => handleNav('reservations')}
                className="hidden sm:inline-flex items-center gap-2 rounded-full px-5 h-10 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--cta-bg)',
                  color: 'var(--cta-ink)',
                }}
              >
                <span>{displayReserveCta}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.8} />
              </button>

              {/* Mobile Menu Trigger */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="flex lg:hidden h-10 w-10 items-center justify-center rounded-full border cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--text)',
                }}
                aria-label="Open navigation menu"
              >
                <Menu className="h-[18px] w-[18px]" strokeWidth={1.7} />
              </button>
            </div>
          </div>

          {/* ===============================================================
              CULINARY MEGA MENU PANEL
             =============================================================== */}
          <AnimatePresence>
            {megaOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.99 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                onMouseLeave={() => setMegaOpen(false)}
                className="hidden lg:block mt-3 rounded-[36px] glass-panel border p-7"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="grid grid-cols-12 gap-8">
                  {/* Left: 12 Categories with Circular Medallions */}
                  <div className="col-span-5">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                        Twelve Culinary Chapters
                      </span>
                      <button
                        type="button"
                        onClick={() => handleNav('menu', 'all')}
                        className="text-xs font-medium underline underline-offset-4 cursor-pointer"
                        style={{ color: 'var(--primary)' }}
                      >
                        View Full Menu
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleNav('menu', cat.id)}
                          className="group flex items-center gap-2.5 rounded-full p-1.5 pr-3 text-left transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          <span className="h-9 w-9 rounded-full overflow-hidden shrink-0 border" style={{ borderColor: 'var(--border)' }}>
                            <ResilientImage
                              src={cat.imageUrl}
                              alt={cat.name}
                              accent={cat.visualTone}
                              className="h-full w-full object-cover theme-photo group-hover:scale-110"
                            />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-medium truncate" style={{ color: 'var(--text)' }}>
                              {cat.name}
                            </span>
                            <span className="block text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                              {cat.chineseName}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Center: 3 Circular Featured Signature Dishes */}
                  <div className="col-span-5 border-x px-6" style={{ borderColor: 'var(--border)' }}>
                    <div className="text-xs font-medium mb-4" style={{ color: 'var(--text-muted)' }}>
                      Chef&apos;s Signature Picks
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      {featuredDishes.map((dish) => (
                        <div key={dish.id} className="group flex flex-col items-center text-center">
                          <div
                            onClick={() => {
                              onSelectDish(dish);
                              setMegaOpen(false);
                            }}
                            className="relative aspect-square w-full rounded-full overflow-hidden border p-1 cursor-pointer mb-2.5"
                            style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border-strong)' }}
                          >
                            <ResilientImage
                              src={dish.imageUrl}
                              alt={dish.name}
                              accent={dish.galleryAccent}
                              className="h-full w-full rounded-full object-cover theme-photo group-hover:scale-105"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickAdd(dish);
                              }}
                              className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full shadow-md cursor-pointer transition-transform hover:scale-110"
                              style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                              aria-label={`Quick add ${dish.name}`}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectDish(dish);
                              setMegaOpen(false);
                            }}
                            className="text-left font-display text-base leading-tight line-clamp-2 cursor-pointer hover:underline"
                          >
                            {dish.name}
                          </button>
                          <span className="font-mono text-[11px] tabular-nums mt-1" style={{ color: 'var(--text-muted)' }}>
                            {formatMoney(dish.discountPrice ?? dish.price, currencySymbol)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: Seasonal Offer + Quick Staff Link */}
                  <div className="col-span-2 flex flex-col justify-between">
                    <div
                      className="organic-card p-4 border"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--accent-soft)',
                      }}
                    >
                      <div className="text-[11px] font-medium mb-1.5" style={{ color: 'var(--primary)' }}>
                        Seasonal Feature
                      </div>
                      <div className="font-display text-xl leading-snug mb-2">
                        {activePromo?.title || 'Autumn Tasting Menu'}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleNav('reservations')}
                        className="inline-flex items-center gap-1 text-[11px] font-medium underline underline-offset-4 cursor-pointer"
                        style={{ color: 'var(--text)' }}
                      >
                        Book Table
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleNav('admin')}
                      className="mt-4 flex items-center justify-between rounded-full border px-4 py-2 text-[11px] font-medium cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                    >
                      <span>{labels.admin} Console</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.header>

      {/* =================================================================
          MOBILE FLOATING BOTTOM CAPSULE NAVIGATION
         ================================================================= */}
      <nav
        className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 flex lg:hidden items-center gap-1 rounded-full glass-capsule p-1.5 border"
        style={{ borderColor: 'var(--border)' }}
        aria-label="Mobile quick navigation"
      >
        {(
          [
            { id: 'home', label: labels.home, icon: Home, action: () => handleNav('home') },
            { id: 'menu', label: labels.menu, icon: UtensilsCrossed, action: () => handleNav('menu') },
            { id: 'search', label: 'Search', icon: Search, action: onOpenSearch },
            { id: 'reservations', label: labels.reserve, icon: CalendarDays, action: () => handleNav('reservations') },
            { id: 'account', label: 'Profile', icon: User, action: () => handleNav('account') },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.action}
              className="flex h-11 min-w-[56px] flex-col items-center justify-center rounded-full px-2.5 text-[10px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--primary)' : 'transparent',
                color: active ? 'var(--primary-ink)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="h-4 w-4 mb-0.5" strokeWidth={1.7} />
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* =================================================================
          FULL-SCREEN ANIMATED MOBILE MENU OVERLAY
         ================================================================= */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 flex flex-col justify-between p-6 lg:hidden overflow-y-auto"
            style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleNav('home')}
                className="flex items-center gap-2.5 cursor-pointer"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full border" style={{ borderColor: 'var(--border-strong)' }}>
                  <BrandMark className="h-5 w-5" />
                </span>
                <span className="font-display text-2xl">{restaurantName}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full border cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <nav className="flex flex-col gap-3 py-8" aria-label="Full mobile menu">
              {[
                { label: labels.home, view: 'home' as AppView },
                { label: labels.menu, view: 'menu' as AppView },
                { label: labels.story, view: 'story' as AppView },
                { label: labels.gallery, view: 'gallery' as AppView },
                { label: labels.offers, view: 'gallery' as AppView, section: 'offers' },
                { label: labels.reserve, view: 'reservations' as AppView },
                { label: labels.contact, view: 'home' as AppView, section: 'visit' },
                { label: 'Account', view: 'account' as AppView },
                { label: `${labels.admin} Console`, view: 'admin' as AppView },
              ].map((item, idx) => (
                <motion.button
                  key={item.label}
                  type="button"
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.03, duration: 0.25 }}
                  onClick={() => handleNav(item.view, undefined, item.section)}
                  className="text-left font-display text-4xl font-normal tracking-tight cursor-pointer flex items-baseline gap-4 py-1"
                  style={{ color: activeView === item.view && !item.section ? 'var(--primary)' : 'var(--text)' }}
                >
                  <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  {item.label}
                </motion.button>
              ))}
            </nav>

            <div className="rounded-[28px] border p-5 space-y-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--text-muted)' }}>
                  {meta.chapter} · {localClock}
                </span>
                <button
                  type="button"
                  onClick={onToggleLanguage}
                  className="rounded-full border px-3 py-1 text-[11px] font-medium cursor-pointer"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  {language === 'en' ? 'Switch to 中文' : 'Switch to EN'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['auto', 'morning', 'afternoon', 'evening', 'night'] as TimeThemePreference[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPreference(opt)}
                    className="rounded-full px-3.5 py-2 text-xs font-medium cursor-pointer border"
                    style={{
                      backgroundColor: preference === opt ? 'var(--cta-bg)' : 'transparent',
                      color: preference === opt ? 'var(--cta-ink)' : 'var(--text-secondary)',
                      borderColor: preference === opt ? 'var(--cta-bg)' : 'var(--border)',
                    }}
                  >
                    {opt === 'auto' ? 'Auto' : THEME_META[opt].label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
