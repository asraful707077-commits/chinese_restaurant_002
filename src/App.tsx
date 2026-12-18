import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import type { BootstrapPayload, CartItem, Dish, UserProfile } from '../shared/types.ts';
import { AccountView } from './components/AccountView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { DishDetailModal } from './components/DishDetailModal.tsx';
import { Header, type AppView, type DisplayLanguage } from './components/Header.tsx';
import { HomeView } from './components/HomeView.tsx';
import { MenuView } from './components/MenuView.tsx';
import { ReservationsView } from './components/ReservationsView.tsx';
import { ScrollProgressRing } from './components/ScrollProgressRing.tsx';
import { SearchOverlay } from './components/SearchOverlay.tsx';
import { Footer, GalleryView, StoryView } from './components/StoryGalleryViews.tsx';
import { X } from 'lucide-react';
import { ThemeProvider, useTimeTheme } from './context/ThemeContext.tsx';
import { apiRequest } from './lib/api.ts';

function QingciApp() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('home');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string>('all');
  const [language, setLanguage] = useState<DisplayLanguage>('en');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Tokens stay strictly in React memory (never persisted in localStorage/sessionStorage)
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<UserProfile | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const { setRemoteDesign } = useTimeTheme();
  const [popupDismissed, setPopupDismissed] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const fetchBootstrap = useCallback(async () => {
    try {
      const payload = await apiRequest<BootstrapPayload>('/api/bootstrap');
      setData(payload);
      if (payload.design) {
        setRemoteDesign(payload.design);
      }
      if (payload.cms?.seo?.siteTitle) {
        document.title = payload.cms.seo.siteTitle;
      }
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach restaurant server.');
    }
  }, [setRemoteDesign]);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  const handleNavigate = (nextView: AppView, categoryId?: string, scrollSection?: string) => {
    if (categoryId) setMenuCategoryFilter(categoryId);
    else if (nextView === 'menu' && !categoryId) setMenuCategoryFilter('all');
    setView(nextView);

    if (scrollSection) {
      window.setTimeout(() => {
        const el = document.getElementById(scrollSection);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 180);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddToCart = (item: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.cartKey === item.cartKey);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
        return next;
      }
      return [...prev, item];
    });
    showToast(`Added ${item.name} to bag`);
  };

  const handleQuickAdd = (dish: Dish) => {
    if (!dish.available) return;
    if (dish.customizations.length > 0) {
      setSelectedDish(dish);
      return;
    }
    const unitPrice = dish.discountPrice ?? dish.price;
    handleAddToCart({
      cartKey: `${dish.id}::::`,
      dishId: dish.id,
      name: dish.name,
      imageUrl: dish.imageUrl,
      unitPrice,
      quantity: 1,
      selectedOptions: [],
    });
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleToggleFavorite = async (dishId: string) => {
    if (!customerToken || !customerUser) {
      showToast('Sign in to save favorite dishes');
      handleNavigate('account');
      return;
    }
    try {
      const res = await apiRequest<{ user: UserProfile }>(`/api/auth/favorites/${dishId}`, {
        method: 'POST',
        token: customerToken,
      });
      setCustomerUser(res.user);
    } catch {
      showToast('Could not update favorites');
    }
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  if (view === 'admin') {
    return (
      <AdminDashboard
        adminToken={adminToken}
        onAdminAuth={setAdminToken}
        onBackToSite={() => handleNavigate('home')}
        onStoreDataChanged={fetchBootstrap}
      />
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
        <h1 className="font-display text-4xl mb-2">Qingci is momentarily unavailable</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>{loadError}</p>
        <button
          type="button"
          onClick={fetchBootstrap}
          className="rounded-full px-6 py-2.5 text-sm font-medium cursor-pointer"
          style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
        >
          Retry Connection
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
        <div className="font-display text-3xl tracking-tight">Qingci</div>
        <div className="text-xs tracking-wide" style={{ color: 'var(--text-muted)' }}>
          青瓷灶 · Preparing the courtyard
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      <Header
        activeView={view}
        onNavigate={handleNavigate}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        isSignedIn={Boolean(customerUser)}
        restaurantName={data.settings.name}
        categories={data.categories}
        dishes={data.dishes}
        promotions={data.promotions}
        currencySymbol={data.settings.currencySymbol}
        language={language}
        onToggleLanguage={() => setLanguage((l) => (l === 'en' ? 'zh' : 'en'))}
        onSelectDish={setSelectedDish}
        onQuickAdd={handleQuickAdd}
        cmsHeader={data.cms?.header}
      />

      <main className="flex-1 pb-20 lg:pb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={view === 'menu' ? `menu-${menuCategoryFilter}` : view}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            {view === 'home' && (
              <HomeView
                data={data}
                language={language}
                favoriteDishIds={customerUser?.favoriteDishIds || []}
                onToggleFavorite={handleToggleFavorite}
                onNavigate={handleNavigate}
                onSelectDish={setSelectedDish}
                onQuickAdd={handleQuickAdd}
              />
            )}
            {view === 'menu' && (
              <MenuView
                categories={data.categories}
                dishes={data.dishes}
                currencySymbol={data.settings.currencySymbol}
                initialCategoryId={menuCategoryFilter}
                favoriteDishIds={customerUser?.favoriteDishIds || []}
                onToggleFavorite={handleToggleFavorite}
                onSelectDish={setSelectedDish}
                onQuickAdd={handleQuickAdd}
              />
            )}
            {view === 'story' && (
              <StoryView
                settings={data.settings}
                dishes={data.dishes}
                onNavigate={handleNavigate}
                onSelectDish={setSelectedDish}
              />
            )}
            {view === 'gallery' && (
              <GalleryView promotions={data.promotions} onNavigate={handleNavigate} />
            )}
            {view === 'reservations' && (
              <ReservationsView
                settings={data.settings}
                user={customerUser}
                authToken={customerToken}
                onReservationCreated={(res) => showToast(`Table confirmed: ${res.confirmationCode}`)}
              />
            )}
            {view === 'account' && (
              <AccountView
                user={customerUser}
                authToken={customerToken}
                dishes={data.dishes}
                currencySymbol={data.settings.currencySymbol}
                onAuthSuccess={(token, user) => {
                  setCustomerToken(token);
                  setCustomerUser(user);
                  showToast(`Welcome, ${user.name}`);
                }}
                onUserUpdated={setCustomerUser}
                onLogout={() => {
                  setCustomerToken(null);
                  setCustomerUser(null);
                  showToast('Signed out');
                }}
                onToggleFavorite={handleToggleFavorite}
                onQuickAdd={handleQuickAdd}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer settings={data.settings} onNavigate={handleNavigate} cmsFooter={data.cms?.footer} />
      <ScrollProgressRing />

      <SearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        dishes={data.dishes}
        categories={data.categories}
        currencySymbol={data.settings.currencySymbol}
        onSelectDish={setSelectedDish}
        onQuickAdd={handleQuickAdd}
        onSelectCategory={(catId) => handleNavigate('menu', catId)}
      />

      <DishDetailModal
        dish={selectedDish}
        currencySymbol={data.settings.currencySymbol}
        isFavorite={selectedDish ? Boolean(customerUser?.favoriteDishIds.includes(selectedDish.id)) : false}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setSelectedDish(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        settings={data.settings}
        user={customerUser}
        authToken={customerToken}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={(key) => setCart((prev) => prev.filter((i) => i.cartKey !== key))}
        onClearCart={() => setCart([])}
        onOrderComplete={(ord) => showToast(`Order ${ord.orderNumber} confirmed`)}
      />

      {/* Live CMS Promotional Popup */}
      <AnimatePresence>
        {data.cms?.popup?.enabled && !popupDismissed && view !== 'home' && (
          <div className="fixed bottom-20 right-6 z-40 max-w-sm rounded-[28px] border p-6 glass-panel" style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}>
            <button
              type="button"
              onClick={() => setPopupDismissed(true)}
              aria-label="Dismiss announcement"
              className="absolute top-4 right-4 h-7 w-7 rounded-full border flex items-center justify-center cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="font-display text-2xl pr-6">{data.cms.popup.title}</div>
            <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {data.cms.popup.message}
            </p>
            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPopupDismissed(true);
                  handleNavigate(data.cms!.popup.ctaTarget);
                }}
                className="rounded-full px-4 py-2 text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
              >
                {data.cms.popup.ctaLabel}
              </button>
              {data.cms.popup.couponCode && (
                <span className="font-mono text-xs px-2.5 py-1 rounded-full" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--primary)' }}>
                  {data.cms.popup.couponCode}
                </span>
              )}
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Capsule Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-6 py-2.5 text-xs font-medium shadow-lg whitespace-nowrap"
            style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <QingciApp />
      </ThemeProvider>
    </MotionConfig>
  );
}
