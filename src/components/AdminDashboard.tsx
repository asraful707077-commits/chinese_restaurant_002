import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type {
  AdminNotification,
  AdminPermission,
  AdminRoleId,
  AdminStaffUser,
  AuditLogEntry,
  Category,
  CmsContentPayload,
  CmsVersionEntry,
  Coupon,
  DashboardAnalytics,
  DashboardWidgetConfig,
  DesignConfig,
  DiningTable,
  Dish,
  ExpenseRecord,
  IngredientRecord,
  LoyaltyTier,
  MarketingCampaign,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  PromotionBanner,
  Reservation,
  RestaurantSettings,
  ReviewRecord,
  SupplierRecord,
} from '../../shared/types.ts';
import { apiRequest } from '../lib/api.ts';
import { formatDateTime } from '../lib/constants.ts';
import {
  AdminCustomersView,
  AdminMarketingView,
  AdminMenuView,
  AdminOrdersView,
  AdminReservationsView,
  AdminSettingsView,
  type AdminCustomer,
} from './AdminSubViews.tsx';
import { BrandMark } from './BrandMark.tsx';
import { ADMIN_NAV_GROUPS, findNavMeta, type AdminRouteId } from './admin/adminNav.ts';
import { AdminDeepAnalytics, AdminOverviewDashboard, AdmCard } from './admin/AdminAnalyticsCenter.tsx';
import { AdminAvailabilityMatrix, AdminCategoriesManager, AdminInventoryManager } from './admin/AdminCatalogViews.tsx';
import { AdminCmsStudio, type CmsSubTab } from './admin/AdminCmsViews.tsx';
import { AdminDesignCenter, type DesignSubTab } from './admin/AdminDesignCenter.tsx';
import { AdminFinanceCenter, AdminMarketingHubPanels, type FinanceSubTab } from './admin/AdminFinanceMarketingViews.tsx';
import { AdminDeliveryQueue, AdminKitchenKDS, AdminOrderHistoryPanel, AdminTableManagement } from './admin/AdminOpsViews.tsx';
import { AdminAuditLogsTable, AdminRbacPanel, AdminReviewsModeration, AdminSecurityAndBackup } from './admin/AdminSystemViews.tsx';

interface AdminDashboardProps {
  adminToken: string | null;
  onAdminAuth: (token: string | null) => void;
  onBackToSite: () => void;
  onStoreDataChanged: () => Promise<void>;
}

export function AdminDashboard({
  adminToken,
  onAdminAuth,
  onBackToSite,
  onStoreDataChanged,
}: AdminDashboardProps) {
  // Completely independent Admin SaaS Light/Dark preference
  const [adminDark, setAdminDark] = useState<boolean>(false);

  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    mode: 'env' | 'claimed' | 'unclaimed';
    emailHint?: string;
  }>({ loading: true, mode: 'unclaimed' });

  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [activeRoute, setActiveRoute] = useState<AdminRouteId>('overview-dashboard');
  const [expandedGroups, setExpandedGroups] = useState<string[]>(['overview', 'operations', 'cms', 'design']);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [range, setRange] = useState('14d');

  // Core data stores
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [promotions, setPromotions] = useState<PromotionBanner[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);

  // Extended enterprise stores
  const [cmsDraft, setCmsDraft] = useState<CmsContentPayload | null>(null);
  const [cmsVersions, setCmsVersions] = useState<CmsVersionEntry[]>([]);
  const [cmsScheduledAt, setCmsScheduledAt] = useState<string | null>(null);
  const [designConfig, setDesignConfig] = useState<DesignConfig | null>(null);
  const [ingredients, setIngredients] = useState<IngredientRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [loyaltyTiers, setLoyaltyTiers] = useState<LoyaltyTier[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [widgets, setWidgets] = useState<DashboardWidgetConfig[]>([]);
  const [securitySettings, setSecuritySettings] = useState<Record<string, unknown>>({});
  const [rolePermissions, setRolePermissions] = useState<Record<AdminRoleId, AdminPermission[]> | null>(null);
  const [roleLabels, setRoleLabels] = useState<Record<AdminRoleId, string> | null>(null);
  const [staffUsers, setStaffUsers] = useState<AdminStaffUser[]>([]);

  const [loadingDash, setLoadingDash] = useState(false);

  useEffect(() => {
    apiRequest<{ configured: boolean; mode: 'env' | 'claimed' | 'unclaimed'; emailHint?: string }>(
      '/api/admin/status',
    )
      .then((res) => setAuthStatus({ loading: false, mode: res.mode, emailHint: res.emailHint }))
      .catch(() => setAuthStatus({ loading: false, mode: 'unclaimed' }));
  }, []);

  const safeFetch = useCallback(
    async <T,>(path: string, token: string): Promise<T | null> => {
      try {
        return await apiRequest<T>(path, { token });
      } catch {
        return null;
      }
    },
    [],
  );

  const loadAll = useCallback(async () => {
    if (!adminToken) return;
    setLoadingDash(true);
    try {
      const [
        an,
        ord,
        menu,
        resv,
        cust,
        cpn,
        promo,
        cfg,
        cms,
        des,
        inv,
        exp,
        rev,
        mkt,
        ops,
        roles,
      ] = await Promise.all([
        apiRequest<DashboardAnalytics>(`/api/admin/analytics?range=${range}`, { token: adminToken }),
        safeFetch<{ orders: Order[] }>('/api/admin/orders', adminToken),
        safeFetch<{ dishes: Dish[]; categories: Category[] }>('/api/admin/dishes', adminToken),
        safeFetch<{ reservations: Reservation[]; tables: DiningTable[] }>('/api/admin/reservations', adminToken),
        safeFetch<{ customers: AdminCustomer[] }>('/api/admin/customers', adminToken),
        safeFetch<{ coupons: Coupon[] }>('/api/admin/coupons', adminToken),
        safeFetch<{ promotions: PromotionBanner[] }>('/api/admin/promotions', adminToken),
        safeFetch<{ settings: RestaurantSettings }>('/api/admin/settings', adminToken),
        safeFetch<{ draft: CmsContentPayload; versions: CmsVersionEntry[]; scheduledAt: string | null }>('/api/admin/cms', adminToken),
        safeFetch<{ design: DesignConfig }>('/api/admin/design', adminToken),
        safeFetch<{ ingredients: IngredientRecord[]; suppliers: SupplierRecord[] }>('/api/admin/inventory', adminToken),
        safeFetch<{ expenses: ExpenseRecord[] }>('/api/admin/expenses', adminToken),
        safeFetch<{ reviews: ReviewRecord[] }>('/api/admin/reviews', adminToken),
        safeFetch<{ subscribers: NewsletterSubscriber[]; campaigns: MarketingCampaign[]; loyaltyTiers: LoyaltyTier[] }>('/api/admin/marketing/hub', adminToken),
        safeFetch<{ notifications: AdminNotification[]; auditLogs: AuditLogEntry[]; dashboardWidgets: DashboardWidgetConfig[]; securitySettings: Record<string, unknown> }>('/api/admin/ops/feed', adminToken),
        safeFetch<{ rolePermissions: Record<AdminRoleId, AdminPermission[]>; roleLabels: Record<AdminRoleId, string>; staffUsers: AdminStaffUser[] }>('/api/admin/roles', adminToken),
      ]);

      setAnalytics(an);
      if (ord) setOrders(ord.orders);
      if (menu) {
        setDishes(menu.dishes);
        setCategories(menu.categories);
      }
      if (resv) {
        setReservations(resv.reservations);
        setTables(resv.tables);
      }
      if (cust) setCustomers(cust.customers);
      if (cpn) setCoupons(cpn.coupons);
      if (promo) setPromotions(promo.promotions);
      if (cfg) setSettings(cfg.settings);
      if (cms) {
        setCmsDraft(cms.draft);
        setCmsVersions(cms.versions);
        setCmsScheduledAt(cms.scheduledAt);
      }
      if (des) setDesignConfig(des.design);
      if (inv) {
        setIngredients(inv.ingredients);
        setSuppliers(inv.suppliers);
      }
      if (exp) setExpenses(exp.expenses);
      if (rev) setReviews(rev.reviews);
      if (mkt) {
        setSubscribers(mkt.subscribers);
        setCampaigns(mkt.campaigns);
        setLoyaltyTiers(mkt.loyaltyTiers);
      }
      if (ops) {
        setNotifications(ops.notifications);
        setAuditLogs(ops.auditLogs);
        setWidgets(ops.dashboardWidgets);
        setSecuritySettings(ops.securitySettings);
      }
      if (roles) {
        setRolePermissions(roles.rolePermissions);
        setRoleLabels(roles.roleLabels);
        setStaffUsers(roles.staffUsers);
      }
    } catch {
      onAdminAuth(null);
    } finally {
      setLoadingDash(false);
    }
  }, [adminToken, range, onAdminAuth, safeFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const reloadCms = async () => {
    if (!adminToken) return;
    const cms = await safeFetch<{ draft: CmsContentPayload; versions: CmsVersionEntry[]; scheduledAt: string | null }>('/api/admin/cms', adminToken);
    if (cms) {
      setCmsDraft(cms.draft);
      setCmsVersions(cms.versions);
      setCmsScheduledAt(cms.scheduledAt);
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ token: string }>('/api/admin/claim', {
        method: 'POST',
        body: { username: claimName, email: claimEmail, password: claimPassword },
      });
      setAuthStatus({ loading: false, mode: 'claimed', emailHint: claimEmail });
      onAdminAuth(res.token);
      setClaimPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ token: string }>('/api/admin/login', {
        method: 'POST',
        body: { identifier: loginIdentifier, password: loginPassword },
      });
      onAdminAuth(res.token);
      setLoginPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/orders/${id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status },
    });
    await loadAll();
  };

  const handleExportCsv = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/export/orders.csv', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'qingci-orders.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const markAllRead = async () => {
    if (!adminToken) return;
    await apiRequest('/api/admin/notifications/read-all', { method: 'POST', token: adminToken });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleSaveWidgets = async (next: DashboardWidgetConfig[]) => {
    if (!adminToken) return;
    setWidgets(next);
    await apiRequest('/api/admin/widgets', { method: 'PUT', token: adminToken, body: { widgets: next } });
  };

  const refreshAndSync = async () => {
    await loadAll();
    await onStoreDataChanged();
  };

  const toggleGroup = (gid: string) => {
    setExpandedGroups((prev) => (prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid]));
  };

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const lowStock = useMemo(() => ingredients.filter((i) => i.quantity <= i.reorderLevel), [ingredients]);
  const navMeta = useMemo(() => findNavMeta(activeRoute), [activeRoute]);

  const navigate = (route: AdminRouteId) => {
    setActiveRoute(route);
    setMobileNavOpen(false);
    const meta = findNavMeta(route);
    setExpandedGroups((prev) => (prev.includes(meta.group.id) ? prev : [...prev, meta.group.id]));
  };

  // Auth Gate (in clean independent SaaS surface)
  if (!adminToken) {
    return (
      <div className="admin-shell min-h-screen flex items-center justify-center p-6" data-admin-dark={String(adminDark)}>
        <div
          className="w-full max-w-md rounded-3xl border p-8 shadow-sm"
          style={{ backgroundColor: 'var(--adm-surface)', borderColor: 'var(--adm-border)' }}
        >
          <div className="flex items-center justify-between mb-8">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              style={{ color: 'var(--adm-text-muted)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Storefront
            </button>
            <button
              type="button"
              onClick={() => setAdminDark((d) => !d)}
              className="flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer"
              style={{ borderColor: 'var(--adm-border)' }}
              aria-label="Toggle admin theme"
            >
              {adminDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>

          <div className="flex items-center gap-3 mb-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>
              <BrandMark className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-semibold leading-tight">Qingci Enterprise Console</h1>
              <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Operations · Analytics · Website CMS</p>
            </div>
          </div>

          {authStatus.loading ? (
            <p className="text-sm py-8" style={{ color: 'var(--adm-text-muted)' }}>Checking access...</p>
          ) : authStatus.mode === 'unclaimed' ? (
            <form onSubmit={handleClaim} className="space-y-4 mt-6 text-xs">
              <p style={{ color: 'var(--adm-text-secondary)' }}>
                First-run setup: create your Super Admin credentials to unlock the restaurant operations suite and live CMS.
              </p>
              {authError && (
                <div className="rounded-xl p-3 text-xs" style={{ backgroundColor: 'rgba(225,29,72,0.1)', color: 'var(--adm-danger)' }}>
                  {authError}
                </div>
              )}
              <div>
                <label className="block mb-1 font-medium">Administrator Name</label>
                <input required value={claimName} onChange={(e) => setClaimName(e.target.value)} placeholder="e.g. Lin Wei" className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm" style={{ borderColor: 'var(--adm-border-strong)' }} />
              </div>
              <div>
                <label className="block mb-1 font-medium">Email</label>
                <input required type="email" value={claimEmail} onChange={(e) => setClaimEmail(e.target.value)} placeholder="admin@qingcidining.com" className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm" style={{ borderColor: 'var(--adm-border-strong)' }} />
              </div>
              <div>
                <label className="block mb-1 font-medium">Password (min 8 characters)</label>
                <input required type="password" minLength={8} value={claimPassword} onChange={(e) => setClaimPassword(e.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm" style={{ borderColor: 'var(--adm-border-strong)' }} />
              </div>
              <button type="submit" disabled={authBusy} className="w-full rounded-xl py-3 text-sm font-semibold cursor-pointer disabled:opacity-50" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
                {authBusy ? 'Initializing Console...' : 'Claim & Open Platform'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4 mt-6 text-xs">
              <p style={{ color: 'var(--adm-text-secondary)' }}>
                Sign in with your administrator or staff credentials{authStatus.emailHint ? ` (${authStatus.emailHint})` : ''}.
              </p>
              {authError && (
                <div className="rounded-xl p-3 text-xs" style={{ backgroundColor: 'rgba(225,29,72,0.1)', color: 'var(--adm-danger)' }}>
                  {authError}
                </div>
              )}
              {authStatus.mode === 'claimed' && (
                <div>
                  <label className="block mb-1 font-medium">Email or Username</label>
                  <input value={loginIdentifier} onChange={(e) => setLoginIdentifier(e.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm" style={{ borderColor: 'var(--adm-border-strong)' }} />
                </div>
              )}
              <div>
                <label className="block mb-1 font-medium">{authStatus.mode === 'env' ? 'Passcode' : 'Password'}</label>
                <input required type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm" style={{ borderColor: 'var(--adm-border-strong)' }} />
              </div>
              <button type="submit" disabled={authBusy} className="w-full rounded-xl py-3 text-sm font-semibold cursor-pointer disabled:opacity-50" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
                {authBusy ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const symbol = settings?.currencySymbol || '$';

  const renderSidebarNav = () => (
    <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1.5">
      {ADMIN_NAV_GROUPS.map((group) => {
        const GroupIcon = group.icon;
        const expanded = expandedGroups.includes(group.id) || sidebarCollapsed;
        const hasActive = group.items.some((i) => i.id === activeRoute);

        return (
          <div key={group.id} className="space-y-0.5">
            {!sidebarCollapsed ? (
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors"
                style={{ color: hasActive ? 'var(--adm-accent)' : 'var(--adm-text-muted)' }}
              >
                <span className="flex items-center gap-2 truncate">
                  <GroupIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{group.label}</span>
                </span>
                <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? '' : '-rotate-90'}`} />
              </button>
            ) : (
              <div className="h-px my-2 mx-2" style={{ backgroundColor: 'var(--adm-border)' }} />
            )}

            {expanded && (
              <div className={sidebarCollapsed ? 'space-y-0.5' : 'pl-2 space-y-0.5'}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeRoute === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      title={sidebarCollapsed ? `${group.label} · ${item.label}` : undefined}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--adm-accent-soft)' : 'transparent',
                        color: active ? 'var(--adm-accent)' : 'var(--adm-text-secondary)',
                      }}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const renderContent = () => {
    if (loadingDash && !analytics) {
      return (
        <div className="py-24 text-center text-sm" style={{ color: 'var(--adm-text-muted)' }}>
          Loading enterprise workspace...
        </div>
      );
    }

    // 1. Overview
    if (activeRoute === 'overview-dashboard' && analytics) {
      return (
        <AdminOverviewDashboard
          analytics={analytics}
          symbol={symbol}
          range={range}
          onRangeChange={setRange}
          widgets={widgets}
          onSaveWidgets={handleSaveWidgets}
          lowStock={lowStock}
          reviews={reviews}
          onNavigate={navigate}
        />
      );
    }
    if ((activeRoute === 'overview-analytics' || activeRoute === 'overview-reports') && analytics) {
      return (
        <AdminDeepAnalytics
          analytics={analytics}
          symbol={symbol}
          range={range}
          onRangeChange={setRange}
          onExportCsv={handleExportCsv}
          mode={activeRoute === 'overview-reports' ? 'reports' : 'analytics'}
        />
      );
    }
    if (activeRoute === 'overview-logs') return <AdminAuditLogsTable logs={auditLogs} />;

    // 2. Restaurant Operations
    if (activeRoute === 'ops-kitchen') return <AdminKitchenKDS orders={orders} onStatusChange={handleOrderStatus} />;
    if (activeRoute === 'ops-delivery') return <AdminDeliveryQueue orders={orders} symbol={symbol} onStatusChange={handleOrderStatus} />;
    if (activeRoute === 'ops-tables') return <AdminTableManagement tables={tables} reservations={reservations} adminToken={adminToken} onRefresh={loadAll} />;
    if (activeRoute === 'ops-order-history') return <AdminOrderHistoryPanel orders={orders} symbol={symbol} onExportCsv={handleExportCsv} />;
    if (activeRoute === 'ops-live-orders' || activeRoute === 'ops-all-orders') {
      const displayOrders = activeRoute === 'ops-live-orders'
        ? orders.filter((o) => ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(o.status))
        : orders;
      return (
        <AdminOrdersView
          orders={displayOrders}
          currencySymbol={symbol}
          onStatusChange={handleOrderStatus}
          onExportCsv={handleExportCsv}
          searchQuery={searchQuery}
        />
      );
    }
    if (activeRoute === 'ops-reservations') {
      return (
        <AdminReservationsView
          reservations={reservations}
          tables={tables}
          adminToken={adminToken}
          onRefresh={loadAll}
          searchQuery={searchQuery}
        />
      );
    }

    // 3. Menu & Products
    if (activeRoute === 'menu-all' || activeRoute === 'menu-add') {
      return (
        <AdminMenuView
          dishes={dishes}
          categories={categories}
          currencySymbol={symbol}
          adminToken={adminToken}
          onRefresh={refreshAndSync}
          searchQuery={searchQuery}
        />
      );
    }
    if (activeRoute === 'menu-categories') return <AdminCategoriesManager categories={categories} dishes={dishes} adminToken={adminToken} onRefresh={refreshAndSync} />;
    if (activeRoute === 'menu-inventory' || activeRoute === 'menu-ingredients') {
      return (
        <AdminInventoryManager
          ingredients={ingredients}
          suppliers={suppliers}
          dishes={dishes}
          symbol={symbol}
          adminToken={adminToken}
          onRefresh={refreshAndSync}
          mode={activeRoute === 'menu-ingredients' ? 'ingredients' : 'inventory'}
        />
      );
    }
    if (activeRoute === 'menu-variations' || activeRoute === 'menu-addons' || activeRoute === 'menu-availability') {
      return (
        <AdminAvailabilityMatrix
          dishes={dishes}
          categories={categories}
          adminToken={adminToken}
          onRefresh={refreshAndSync}
          mode={activeRoute === 'menu-variations' ? 'variations' : activeRoute === 'menu-addons' ? 'addons' : 'availability'}
        />
      );
    }

    // 4. Customers
    if (activeRoute === 'cust-reviews' || activeRoute === 'cust-feedback') {
      return <AdminReviewsModeration reviews={reviews} adminToken={adminToken} onRefresh={loadAll} />;
    }
    if (activeRoute === 'cust-segmentation') {
      const vip = customers.filter((c) => c.lifetimeSpend >= 200);
      const returning = customers.filter((c) => c.orderCount > 1);
      const dormant = customers.filter((c) => c.orderCount === 0);
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <AdmCard><div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>VIP Guests ($200+)</div><div className="font-mono text-2xl font-semibold mt-1">{vip.length}</div></AdmCard>
            <AdmCard><div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Repeat Diners (2+ orders)</div><div className="font-mono text-2xl font-semibold mt-1">{returning.length}</div></AdmCard>
            <AdmCard><div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>New / No Orders Yet</div><div className="font-mono text-2xl font-semibold mt-1">{dormant.length}</div></AdmCard>
          </div>
          <AdminCustomersView customers={customers} currencySymbol={symbol} adminToken={adminToken} onRefresh={loadAll} searchQuery={searchQuery} />
        </div>
      );
    }
    if (activeRoute === 'cust-directory' || activeRoute === 'cust-profiles') {
      return <AdminCustomersView customers={customers} currencySymbol={symbol} adminToken={adminToken} onRefresh={loadAll} searchQuery={searchQuery} />;
    }

    // 5. Marketing
    if (activeRoute === 'mkt-promotions' || activeRoute === 'mkt-coupons') {
      return <AdminMarketingView coupons={coupons} promotions={promotions} adminToken={adminToken} onRefresh={refreshAndSync} />;
    }
    if (activeRoute === 'mkt-campaigns' || activeRoute === 'mkt-newsletter' || activeRoute === 'mkt-loyalty' || activeRoute === 'mkt-featured') {
      const mode = activeRoute.replace('mkt-', '') as 'campaigns' | 'newsletter' | 'loyalty' | 'featured';
      return (
        <AdminMarketingHubPanels
          mode={mode}
          campaigns={campaigns}
          subscribers={subscribers}
          loyaltyTiers={loyaltyTiers}
          dishes={dishes}
          adminToken={adminToken}
          onRefresh={refreshAndSync}
        />
      );
    }

    // 6. Website CMS
    if (activeRoute.startsWith('cms-') && cmsDraft) {
      const sub = activeRoute.replace('cms-', '') as CmsSubTab;
      return (
        <AdminCmsStudio
          subTab={sub}
          draft={cmsDraft}
          versions={cmsVersions}
          scheduledAt={cmsScheduledAt}
          adminToken={adminToken}
          onDraftChange={setCmsDraft}
          onReloadCms={reloadCms}
          onSyncStorefront={onStoreDataChanged}
        />
      );
    }

    // 7. Design & Appearance
    if (activeRoute.startsWith('des-') && designConfig) {
      const sub = activeRoute.replace('des-', '') as DesignSubTab;
      return (
        <AdminDesignCenter
          subTab={sub}
          design={designConfig}
          adminToken={adminToken}
          onDesignChange={setDesignConfig}
          onSyncStorefront={onStoreDataChanged}
        />
      );
    }

    // 8. Financial Management
    if (activeRoute.startsWith('fin-') && analytics) {
      const sub = activeRoute.replace('fin-', '') as FinanceSubTab;
      return (
        <AdminFinanceCenter
          subTab={sub}
          analytics={analytics}
          orders={orders}
          expenses={expenses}
          symbol={symbol}
          adminToken={adminToken}
          onRefresh={loadAll}
        />
      );
    }

    // 9. System Settings
    if ((activeRoute === 'sys-roles' || activeRoute === 'sys-permissions') && rolePermissions && roleLabels) {
      return (
        <AdminRbacPanel
          mode={activeRoute === 'sys-permissions' ? 'permissions' : 'roles'}
          rolePermissions={rolePermissions}
          roleLabels={roleLabels}
          staffUsers={staffUsers}
          adminToken={adminToken}
          onRefresh={loadAll}
        />
      );
    }
    if (activeRoute === 'sys-security' || activeRoute === 'sys-notifications' || activeRoute === 'sys-backup') {
      const mode = activeRoute.replace('sys-', '') as 'security' | 'notifications' | 'backup';
      return (
        <AdminSecurityAndBackup
          mode={mode}
          securitySettings={securitySettings}
          adminToken={adminToken}
          onRefresh={loadAll}
        />
      );
    }
    if (settings) {
      return (
        <AdminSettingsView
          settings={settings}
          adminToken={adminToken}
          onSaved={(next) => {
            setSettings(next);
            onStoreDataChanged();
          }}
        />
      );
    }

    return null;
  };

  return (
    <div className="admin-shell min-h-screen flex" data-admin-dark={String(adminDark)}>
      {/* Desktop Expandable 9-Group Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r shrink-0 transition-all duration-200 no-print ${sidebarCollapsed ? 'w-[70px]' : 'w-64'}`}
        style={{ backgroundColor: 'var(--adm-sidebar)', borderColor: 'var(--adm-border)' }}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
          <button type="button" onClick={() => navigate('overview-dashboard')} className="flex items-center gap-2.5 min-w-0 cursor-pointer">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl shrink-0" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>
              <BrandMark className="h-4 w-4" />
            </span>
            {!sidebarCollapsed && (
              <div className="text-left leading-none min-w-0">
                <div className="text-sm font-semibold truncate">Qingci OS</div>
                <div className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--adm-text-muted)' }}>Enterprise Console</div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="p-1.5 rounded-lg cursor-pointer opacity-60 hover:opacity-100"
            aria-label="Toggle sidebar width"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {renderSidebarNav()}

        <div className="p-3 border-t space-y-1" style={{ borderColor: 'var(--adm-border)' }}>
          <button
            type="button"
            onClick={onBackToSite}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--adm-text-secondary)' }}
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Live Storefront</span>}
          </button>
          <button
            type="button"
            onClick={() => onAdminAuth(null)}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs cursor-pointer"
            style={{ color: 'var(--adm-text-muted)' }}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-black/50" onClick={() => setMobileNavOpen(false)}>
          <aside
            className="w-72 max-w-[85vw] h-full flex flex-col border-r"
            style={{ backgroundColor: 'var(--adm-sidebar)', borderColor: 'var(--adm-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between px-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
              <span className="text-sm font-semibold">Qingci OS Navigation</span>
              <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1.5 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Enterprise Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b px-4 sm:px-6 no-print"
          style={{ backgroundColor: 'var(--adm-surface)', borderColor: 'var(--adm-border)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setMobileNavOpen(true)} className="lg:hidden p-2 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--adm-border)' }}>
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-medium truncate" style={{ color: 'var(--adm-text-muted)' }}>
                {navMeta.group.label}
              </div>
              <h1 className="text-base font-semibold truncate">{navMeta.item.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative hidden md:block w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 opacity-50" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search orders, dishes..."
                className="w-full rounded-full border bg-transparent pl-8 pr-3 py-1.5 text-xs"
                style={{ borderColor: 'var(--adm-border-strong)' }}
              />
            </div>

            <span className="hidden sm:inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>
              Super Admin
            </span>

            {/* Notification Bell Drawer */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border cursor-pointer"
                style={{ borderColor: 'var(--adm-border)' }}
                aria-label="Admin notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white" style={{ backgroundColor: 'var(--adm-danger)' }}>
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border p-4 shadow-xl z-50"
                  style={{ backgroundColor: 'var(--adm-surface)', borderColor: 'var(--adm-border)' }}
                >
                  <div className="flex items-center justify-between pb-2.5 mb-2 border-b" style={{ borderColor: 'var(--adm-border)' }}>
                    <span className="text-xs font-semibold">Alerts ({unreadCount} unread)</span>
                    <button type="button" onClick={markAllRead} className="text-[11px] font-medium cursor-pointer" style={{ color: 'var(--adm-accent)' }}>
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center" style={{ color: 'var(--adm-text-muted)' }}>No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <div key={n.id} className="rounded-xl p-2.5" style={{ backgroundColor: n.read ? 'transparent' : 'var(--adm-surface-alt)' }}>
                          <div className="font-medium">{n.title}</div>
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--adm-text-muted)' }}>{n.message}</div>
                          <div className="text-[10px] font-mono mt-1 opacity-60">{formatDateTime(n.createdAt)}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Independent Admin Light / Dark Toggle */}
            <button
              type="button"
              onClick={() => setAdminDark((d) => !d)}
              className="flex h-9 w-9 items-center justify-center rounded-full border cursor-pointer"
              style={{ borderColor: 'var(--adm-border)' }}
              aria-label="Toggle admin light or dark mode"
              title={adminDark ? 'Switch Admin to Light Mode' : 'Switch Admin to Dark Mode'}
            >
              {adminDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1480px] w-full mx-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
