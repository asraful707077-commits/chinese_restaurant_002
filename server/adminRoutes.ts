import crypto from 'crypto';
import type { NextFunction, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';
import {
  hashPassword,
  isSafeMediaUrl,
  requireAdmin,
  type AuthedRequest,
} from './auth.ts';
import { DEFAULT_ROLE_PERMISSIONS, ROLE_LABELS, createDefaultDesign } from './defaults.ts';
import { getStore, saveStore, type StoreSchema } from './store.ts';
import type {
  AdminNotification,
  AdminPermission,
  AdminRoleId,
  AuditLogEntry,
  CmsContentPayload,
  DashboardAnalytics,
  OrderStatus,
} from '../shared/types.ts';

export function getActorRole(req: AuthedRequest): AdminRoleId {
  const r = req.auth?.roleId as AdminRoleId | undefined;
  if (r && r in ROLE_LABELS) return r;
  return 'super_admin';
}

export function hasPermission(store: StoreSchema, roleId: AdminRoleId, perm: AdminPermission): boolean {
  if (roleId === 'super_admin') return true;
  const perms = store.rolePermissions[roleId] || [];
  return perms.includes(perm);
}

export function requirePermission(perm: AdminPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    requireAdmin(req, res, () => {
      const store = getStore();
      const roleId = getActorRole(req);
      if (!hasPermission(store, roleId, perm)) {
        res.status(403).json({ error: `Permission denied: requires ${perm}.` });
        return;
      }
      next();
    });
  };
}

export function pushAudit(
  store: StoreSchema,
  actorName: string,
  actorRole: AdminRoleId | 'system',
  action: string,
  resource: string,
  detail: string,
): void {
  const entry: AuditLogEntry = {
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    actorName,
    actorRole,
    action,
    resource,
    detail,
    createdAt: new Date().toISOString(),
  };
  store.auditLogs.unshift(entry);
  if (store.auditLogs.length > 250) {
    store.auditLogs = store.auditLogs.slice(0, 250);
  }
}

export function pushNotification(
  store: StoreSchema,
  type: AdminNotification['type'],
  title: string,
  message: string,
  severity: AdminNotification['severity'] = 'info',
): void {
  const item: AdminNotification = {
    id: `ntf-${crypto.randomBytes(4).toString('hex')}`,
    type,
    title,
    message,
    severity,
    read: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(item);
  if (store.notifications.length > 80) {
    store.notifications = store.notifications.slice(0, 80);
  }
}

export function computeExtendedAnalytics(store: StoreSchema, rangeParam: string): DashboardAnalytics {
  const daysCount =
    rangeParam === '1d'
      ? 1
      : rangeParam === '7d'
        ? 7
        : rangeParam === '30d'
          ? 30
          : rangeParam === '90d'
            ? 90
            : rangeParam === '365d'
              ? 365
              : 14;

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysCount);
  cutoff.setHours(0, 0, 0, 0);

  const prevCutoff = new Date(cutoff);
  prevCutoff.setDate(prevCutoff.getDate() - daysCount);

  const allOrdersInRange = store.orders.filter((o) => new Date(o.createdAt) >= cutoff);
  const inRangeOrders = allOrdersInRange.filter((o) => o.status !== 'cancelled');
  const prevRangeOrders = store.orders.filter(
    (o) => new Date(o.createdAt) >= prevCutoff && new Date(o.createdAt) < cutoff && o.status !== 'cancelled',
  );
  const cancelledOrdersList = allOrdersInRange.filter((o) => o.status === 'cancelled');

  const grossRevenue = Number(inRangeOrders.reduce((s, o) => s + o.subtotal, 0).toFixed(2));
  const totalRevenue = Number(inRangeOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2));
  const totalDiscounts = Number(inRangeOrders.reduce((s, o) => s + o.discountAmount, 0).toFixed(2));
  const totalTax = Number(inRangeOrders.reduce((s, o) => s + o.taxAmount, 0).toFixed(2));
  const totalDeliveryRevenue = Number(inRangeOrders.reduce((s, o) => s + o.deliveryFee, 0).toFixed(2));
  const totalRefunds = Number(
    cancelledOrdersList
      .filter((o) => o.payment.status === 'refunded')
      .reduce((s, o) => s + o.totalAmount, 0)
      .toFixed(2),
  );
  const netRevenue = Number(Math.max(0, grossRevenue - totalDiscounts - totalRefunds).toFixed(2));

  const expensesInRange = store.expenses.filter((e) => new Date(e.date) >= cutoff);
  const totalExpenses = Number(expensesInRange.reduce((s, e) => s + e.amount, 0).toFixed(2));
  const estimatedCogs = Number(
    expensesInRange
      .filter((e) => e.category === 'ingredients')
      .reduce((s, e) => s + e.amount, 0)
      .toFixed(2),
  );
  const hasCostData = store.expenses.length > 0;
  const estimatedProfit = Number((netRevenue - totalExpenses).toFixed(2));

  const prevRevenue = Number(prevRangeOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2));
  const totalOrders = allOrdersInRange.length;
  const pendingOrders = store.orders.filter((o) =>
    ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(o.status),
  ).length;
  const completedOrders = inRangeOrders.filter((o) => o.status === 'completed').length;
  const cancelledOrders = cancelledOrdersList.length;
  const cancellationRatePct =
    totalOrders > 0 ? Number(((cancelledOrders / totalOrders) * 100).toFixed(1)) : 0;

  const averageOrderValue =
    inRangeOrders.length > 0 ? Number((totalRevenue / inRangeOrders.length).toFixed(2)) : 0;

  // Customer growth & retention
  const customerOrderMap = new Map<string, { name: string; email: string; count: number; spend: number }>();
  for (const o of store.orders.filter((x) => x.status !== 'cancelled')) {
    const key = o.customerEmail.toLowerCase();
    const rec = customerOrderMap.get(key) || { name: o.customerName, email: o.customerEmail, count: 0, spend: 0 };
    rec.count += 1;
    rec.spend += o.totalAmount;
    customerOrderMap.set(key, rec);
  }
  const returningCustomers = [...customerOrderMap.values()].filter((c) => c.count > 1).length;
  const uniqueCustomers = customerOrderMap.size;
  const newCustomers = store.users.filter((u) => new Date(u.createdAt) >= cutoff).length;
  const retentionRatePct =
    uniqueCustomers > 0 ? Number(((returningCustomers / uniqueCustomers) * 100).toFixed(1)) : 0;

  const topCustomers = [...customerOrderMap.entries()]
    .map(([email, c]) => ({
      id: email,
      name: c.name,
      email: c.email,
      orderCount: c.count,
      lifetimeSpend: Number(c.spend.toFixed(2)),
    }))
    .sort((a, b) => b.lifetimeSpend - a.lifetimeSpend)
    .slice(0, 6);

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcomingReservations = store.reservations.filter(
    (r) => r.date >= todayStr && r.status !== 'cancelled' && r.status !== 'completed',
  ).length;
  const activeTablesCount = store.tables.filter((t) => t.isActive).length || 1;
  const seatedCount = store.reservations.filter((r) => r.status === 'seated' || r.status === 'confirmed').length;
  const tableUtilizationPct = Math.min(100, Math.round((seatedCount / activeTablesCount) * 100));

  const prepDishes = store.dishes.filter((d) => d.prepMinutes > 0);
  const avgPrepMinutes =
    prepDishes.length > 0
      ? Math.round(prepDishes.reduce((s, d) => s + d.prepMinutes, 0) / prepDishes.length)
      : 16;

  const revenueDeltaPct =
    prevRevenue > 0 ? Number((((totalRevenue - prevRevenue) / prevRevenue) * 100).toFixed(1)) : 0;
  const ordersDeltaPct =
    prevRangeOrders.length > 0
      ? Number((((inRangeOrders.length - prevRangeOrders.length) / prevRangeOrders.length) * 100).toFixed(1))
      : 0;

  // Daily trend buckets (revenue vs expenses)
  const bucketDays = Math.min(daysCount, 14);
  const revenueTrend: DashboardAnalytics['revenueTrend'] = [];
  for (let i = bucketDays - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayOrders = store.orders.filter(
      (o) => o.createdAt.slice(0, 10) === key && o.status !== 'cancelled',
    );
    const dayExpenses = store.expenses.filter((e) => e.date === key);
    revenueTrend.push({
      date: key,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: Number(dayOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2)),
      expenses: Number(dayExpenses.reduce((s, e) => s + e.amount, 0).toFixed(2)),
      orders: dayOrders.length,
    });
  }

  // Category & Dish aggregations
  const catTotals = new Map<string, { revenue: number; units: number }>();
  const dishTotals = new Map<string, { revenue: number; units: number }>();
  for (const order of inRangeOrders) {
    for (const item of order.items) {
      const catRec = catTotals.get(item.categoryId) || { revenue: 0, units: 0 };
      catRec.revenue += item.lineTotal;
      catRec.units += item.quantity;
      catTotals.set(item.categoryId, catRec);

      const dishRec = dishTotals.get(item.dishId) || { revenue: 0, units: 0 };
      dishRec.revenue += item.lineTotal;
      dishRec.units += item.quantity;
      dishTotals.set(item.dishId, dishRec);
    }
  }

  const categoryPerformance = store.categories
    .map((cat) => {
      const rec = catTotals.get(cat.id) || { revenue: 0, units: 0 };
      return {
        categoryId: cat.id,
        name: cat.name,
        revenue: Number(rec.revenue.toFixed(2)),
        unitsSold: rec.units,
      };
    })
    .filter((c) => c.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const dishStatsAll = store.dishes.map((dish) => {
    const rec = dishTotals.get(dish.id) || { revenue: 0, units: 0 };
    const cat = store.categories.find((c) => c.id === dish.categoryId);
    return {
      dishId: dish.id,
      name: dish.name,
      categoryName: cat?.name || 'Menu',
      unitsSold: rec.units,
      revenue: Number(rec.revenue.toFixed(2)),
      imageUrl: dish.imageUrl,
    };
  });

  const bestSellingDishes = [...dishStatsAll]
    .filter((x) => x.unitsSold > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  const leastSellingDishes = [...dishStatsAll]
    .sort((a, b) => a.unitsSold - b.unitsSold || a.revenue - b.revenue)
    .slice(0, 5)
    .map(({ imageUrl: _img, ...rest }) => rest);

  const statusLabels: Record<OrderStatus, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    preparing: 'Preparing',
    ready: 'Ready',
    out_for_delivery: 'Out for Delivery',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };

  const orderStatusBreakdown = (Object.keys(statusLabels) as OrderStatus[])
    .map((status) => ({
      status,
      label: statusLabels[status],
      count: store.orders.filter((o) => o.status === status).length,
    }))
    .filter((entry) => entry.count > 0);

  // Payment method breakdown
  const payMap = new Map<string, { revenue: number; orders: number }>();
  for (const o of inRangeOrders) {
    const lbl =
      o.payment.method === 'apple_pay'
        ? 'Apple Pay'
        : o.payment.method === 'pay_at_pickup'
          ? 'Pay at Pickup'
          : 'Card';
    const rec = payMap.get(lbl) || { revenue: 0, orders: 0 };
    rec.revenue += o.totalAmount;
    rec.orders += 1;
    payMap.set(lbl, rec);
  }
  const paymentMethodBreakdown = [...payMap.entries()].map(([method, r]) => ({
    method,
    revenue: Number(r.revenue.toFixed(2)),
    orders: r.orders,
  }));

  // Fulfillment split
  const fulMap = new Map<string, { revenue: number; orders: number }>();
  for (const o of inRangeOrders) {
    const lbl = o.fulfillmentType === 'delivery' ? 'Delivery' : 'Pickup';
    const rec = fulMap.get(lbl) || { revenue: 0, orders: 0 };
    rec.revenue += o.totalAmount;
    rec.orders += 1;
    fulMap.set(lbl, rec);
  }
  const fulfillmentBreakdown = [...fulMap.entries()].map(([type, r]) => ({
    type,
    revenue: Number(r.revenue.toFixed(2)),
    orders: r.orders,
  }));

  // Weekday breakdown
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const wdMap = new Map<string, { orders: number; revenue: number }>(
    weekdays.map((d) => [d, { orders: 0, revenue: 0 }]),
  );
  for (const o of inRangeOrders) {
    const name = weekdays[new Date(o.createdAt).getDay()];
    const rec = wdMap.get(name)!;
    rec.orders += 1;
    rec.revenue += o.totalAmount;
  }
  const weekdayBreakdown = weekdays.map((day) => ({
    day,
    orders: wdMap.get(day)!.orders,
    revenue: Number(wdMap.get(day)!.revenue.toFixed(2)),
  }));

  const recentTransactions = [...store.orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10)
    .map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      totalAmount: o.totalAmount,
      paymentMethod: o.payment.method,
      paymentStatus: o.payment.status,
      status: o.status,
      createdAt: o.createdAt,
    }));

  const hours = ['12:00', '13:00', '14:00', '17:00', '18:00', '19:00', '20:00', '21:00'];
  const hourlyTraffic = hours.map((hour) => {
    const hPrefix = hour.slice(0, 2);
    return {
      hour,
      orders: store.orders.filter((o) => String(new Date(o.createdAt).getHours()).padStart(2, '0') === hPrefix).length,
      reservations: store.reservations.filter((r) => r.time.slice(0, 2) === hPrefix).length,
    };
  });

  return {
    range: rangeParam,
    kpis: {
      totalRevenue,
      grossRevenue,
      netRevenue,
      totalDiscounts,
      totalTax,
      totalDeliveryRevenue,
      totalRefunds,
      totalExpenses,
      estimatedCogs,
      estimatedProfit,
      hasCostData,
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      cancellationRatePct,
      activeCustomers: store.users.filter((u) => u.active).length,
      newCustomers,
      returningCustomers,
      retentionRatePct,
      totalReservations: store.reservations.length,
      upcomingReservations,
      tableUtilizationPct,
      avgPrepMinutes,
      averageOrderValue,
      revenueDeltaPct,
      ordersDeltaPct,
    },
    revenueTrend,
    categoryPerformance,
    bestSellingDishes,
    leastSellingDishes,
    orderStatusBreakdown,
    paymentMethodBreakdown,
    fulfillmentBreakdown,
    weekdayBreakdown,
    topCustomers,
    recentTransactions,
    hourlyTraffic,
  };
}

export const adminExtendedRouter = Router();

// -------------------------------------------------------------------------
// PUBLIC NEWSLETTER ENDPOINT (mounted separately or on app)
// -------------------------------------------------------------------------
export function handleNewsletterSubscribe(req: { body?: { email?: string; name?: string; source?: string } }, res: Response): void {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  const store = getStore();
  const existing = store.subscribers.find((s) => s.email.toLowerCase() === email);
  if (existing) {
    existing.active = true;
    saveStore(store);
    res.json({ subscribed: true, duplicate: true });
    return;
  }
  store.subscribers.unshift({
    id: `sub-${crypto.randomBytes(4).toString('hex')}`,
    email,
    name: typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : undefined,
    source: req.body?.source === 'popup' ? 'popup' : req.body?.source === 'checkout' ? 'checkout' : 'footer',
    subscribedAt: new Date().toISOString(),
    active: true,
  });
  saveStore(store);
  res.status(201).json({ subscribed: true });
}

// -------------------------------------------------------------------------
// WEBSITE CMS (Draft / Publish / Versions / Schedule / Media)
// -------------------------------------------------------------------------
adminExtendedRouter.get('/cms', requirePermission('cms:edit'), (_req, res) => {
  const store = getStore();
  res.json({
    published: store.cmsPublished,
    draft: store.cmsDraft,
    versions: store.cmsVersions,
    scheduledAt: store.cmsScheduledAt,
  });
});

adminExtendedRouter.put('/cms/draft', requirePermission('cms:edit'), (req: AuthedRequest, res) => {
  const body = req.body as Partial<CmsContentPayload>;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'Invalid CMS payload.' });
    return;
  }
  const store = getStore();
  store.cmsDraft = {
    ...store.cmsDraft,
    ...body,
    homepageSections: Array.isArray(body.homepageSections) ? body.homepageSections : store.cmsDraft.homepageSections,
    pages: Array.isArray(body.pages) ? body.pages : store.cmsDraft.pages,
    header: body.header ? { ...store.cmsDraft.header, ...body.header } : store.cmsDraft.header,
    footer: body.footer ? { ...store.cmsDraft.footer, ...body.footer } : store.cmsDraft.footer,
    popup: body.popup ? { ...store.cmsDraft.popup, ...body.popup } : store.cmsDraft.popup,
    seo: body.seo ? { ...store.cmsDraft.seo, ...body.seo } : store.cmsDraft.seo,
    mediaLibrary: Array.isArray(body.mediaLibrary) ? body.mediaLibrary : store.cmsDraft.mediaLibrary,
  };
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'SAVE_DRAFT', 'cms', 'Saved website CMS draft changes.');
  saveStore(store);
  res.json({ draft: store.cmsDraft });
});

adminExtendedRouter.post('/cms/publish', requirePermission('cms:publish'), (req: AuthedRequest, res) => {
  const store = getStore();
  const label =
    typeof req.body?.label === 'string' && req.body.label.trim()
      ? req.body.label.trim().slice(0, 80)
      : `Published ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
  store.cmsPublished = structuredClone(store.cmsDraft);
  store.cmsScheduledAt = null;
  store.cmsVersions.unshift({
    id: `ver-${crypto.randomBytes(4).toString('hex')}`,
    label,
    author: req.auth?.name || 'Admin',
    createdAt: new Date().toISOString(),
    snapshot: structuredClone(store.cmsPublished),
  });
  if (store.cmsVersions.length > 25) {
    store.cmsVersions = store.cmsVersions.slice(0, 25);
  }
  store.version += 1;
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'PUBLISH', 'cms', `Published website version: ${label}`);
  pushNotification(store, 'system', 'Website CMS Published', `Live storefront updated (${label}).`, 'success');
  saveStore(store);
  res.json({ published: store.cmsPublished, versions: store.cmsVersions, version: store.version });
});

adminExtendedRouter.post('/cms/schedule', requirePermission('cms:publish'), (req: AuthedRequest, res) => {
  const scheduledAt = typeof req.body?.scheduledAt === 'string' ? req.body.scheduledAt.trim() : null;
  const store = getStore();
  store.cmsScheduledAt = scheduledAt || null;
  pushAudit(
    store,
    req.auth?.name || 'Admin',
    getActorRole(req),
    'SCHEDULE',
    'cms',
    scheduledAt ? `Scheduled CMS publish for ${scheduledAt}` : 'Cleared scheduled CMS publish',
  );
  saveStore(store);
  res.json({ scheduledAt: store.cmsScheduledAt });
});

adminExtendedRouter.post('/cms/restore/:versionId', requirePermission('cms:publish'), (req: AuthedRequest, res) => {
  const store = getStore();
  const ver = store.cmsVersions.find((v) => v.id === req.params.versionId);
  if (!ver) {
    res.status(404).json({ error: 'Version not found.' });
    return;
  }
  store.cmsDraft = structuredClone(ver.snapshot);
  store.cmsPublished = structuredClone(ver.snapshot);
  store.version += 1;
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'RESTORE', 'cms', `Restored version "${ver.label}"`);
  saveStore(store);
  res.json({ published: store.cmsPublished, draft: store.cmsDraft, version: store.version });
});

adminExtendedRouter.post('/cms/media', requirePermission('cms:edit'), (req: AuthedRequest, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : 'Uploaded Asset';
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!isSafeMediaUrl(url)) {
    res.status(400).json({ error: 'Invalid media URL.' });
    return;
  }
  const store = getStore();
  const item = {
    id: `med-${crypto.randomBytes(4).toString('hex')}`,
    name,
    url,
    category: 'uploads' as const,
    uploadedAt: new Date().toISOString(),
  };
  store.cmsDraft.mediaLibrary.unshift(item);
  store.cmsPublished.mediaLibrary.unshift(item);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'UPLOAD_MEDIA', 'media', `Added media asset ${name}`);
  saveStore(store);
  res.status(201).json({ asset: item });
});

// -------------------------------------------------------------------------
// DESIGN & TIME-BASED THEME CONTROL CENTER
// -------------------------------------------------------------------------
adminExtendedRouter.get('/design', requirePermission('design:manage'), (_req, res) => {
  res.json({ design: getStore().designConfig });
});

adminExtendedRouter.put('/design', requirePermission('design:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  const body = req.body;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'Invalid design configuration.' });
    return;
  }
  store.designConfig = {
    ...store.designConfig,
    ...body,
    themes: body.themes ? { ...store.designConfig.themes, ...body.themes } : store.designConfig.themes,
    components: body.components
      ? { ...store.designConfig.components, ...body.components }
      : store.designConfig.components,
  };
  store.version += 1;
  pushAudit(
    store,
    req.auth?.name || 'Admin',
    getActorRole(req),
    'UPDATE_DESIGN',
    'design_config',
    'Updated global color palettes, time-based themes, and component appearance.',
  );
  saveStore(store);
  res.json({ design: store.designConfig, version: store.version });
});

adminExtendedRouter.post('/design/reset', requirePermission('design:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  store.designConfig = createDefaultDesign();
  store.version += 1;
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'RESET_DESIGN', 'design_config', 'Reset all 4 time-based themes to defaults.');
  saveStore(store);
  res.json({ design: store.designConfig });
});

// -------------------------------------------------------------------------
// CATEGORIES & TABLES
// -------------------------------------------------------------------------
adminExtendedRouter.post('/categories', requirePermission('menu:manage'), (req: AuthedRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(60),
    chineseName: z.string().trim().max(30).default(''),
    description: z.string().trim().max(240).default(''),
    imageUrl: z.string().trim().refine(isSafeMediaUrl, 'Invalid image URL.'),
    visualTone: z.string().trim().max(20).default('#275b4c'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category.' });
    return;
  }
  const store = getStore();
  const id = `cat-${crypto.randomBytes(4).toString('hex')}`;
  const cat = {
    id,
    slug: parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    ...parsed.data,
    sortOrder: store.categories.length + 1,
  };
  store.categories.push(cat);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'CREATE', 'category', `Created category ${cat.name}`);
  saveStore(store);
  res.status(201).json({ category: cat });
});

adminExtendedRouter.delete('/categories/:id', requirePermission('menu:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  store.categories = store.categories.filter((c) => c.id !== req.params.id);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'DELETE', 'category', `Removed category ${req.params.id}`);
  saveStore(store);
  res.json({ deleted: true });
});

adminExtendedRouter.post('/tables', requirePermission('reservations:manage'), (req: AuthedRequest, res) => {
  const schema = z.object({
    label: z.string().trim().min(1).max(30),
    zone: z.enum(['Courtyard', 'Main Hall', 'Private Room', 'Counter']),
    capacity: z.number().int().min(1).max(24),
    minGuests: z.number().int().min(1).max(12).default(1),
    isActive: z.boolean().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid table.' });
    return;
  }
  const store = getStore();
  const table = { id: `tbl-${crypto.randomBytes(4).toString('hex')}`, ...parsed.data };
  store.tables.push(table);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'CREATE', 'table', `Added table ${table.label} (${table.zone})`);
  saveStore(store);
  res.status(201).json({ table });
});

adminExtendedRouter.patch('/tables/:id', requirePermission('reservations:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  const table = store.tables.find((t) => t.id === req.params.id);
  if (!table) {
    res.status(404).json({ error: 'Table not found.' });
    return;
  }
  if (typeof req.body?.isActive === 'boolean') table.isActive = req.body.isActive;
  if (typeof req.body?.capacity === 'number') table.capacity = Math.max(1, Math.min(24, Math.round(req.body.capacity)));
  saveStore(store);
  res.json({ table });
});

// -------------------------------------------------------------------------
// INVENTORY & SUPPLIERS (with automatic dish availability rules)
// -------------------------------------------------------------------------
adminExtendedRouter.get('/inventory', requirePermission('inventory:manage'), (_req, res) => {
  const store = getStore();
  res.json({ ingredients: store.ingredients, suppliers: store.suppliers });
});

adminExtendedRouter.post('/ingredients', requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(80),
    category: z.string().trim().min(1).max(40),
    unit: z.string().trim().min(1).max(20),
    quantity: z.number().min(0).max(100000),
    reorderLevel: z.number().min(0).max(10000),
    unitCost: z.number().min(0).max(10000),
    supplierId: z.string().optional().nullable(),
    linkedDishIds: z.array(z.string()).default([]),
    autoDisableDishes: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid ingredient.' });
    return;
  }
  const store = getStore();
  const ing = {
    id: `ing-${crypto.randomBytes(4).toString('hex')}`,
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  };
  store.ingredients.unshift(ing);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'CREATE', 'ingredient', `Added ingredient ${ing.name}`);
  saveStore(store);
  res.status(201).json({ ingredient: ing });
});

adminExtendedRouter.patch('/ingredients/:id', requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  const ing = store.ingredients.find((i) => i.id === req.params.id);
  if (!ing) {
    res.status(404).json({ error: 'Ingredient not found.' });
    return;
  }
  if (typeof req.body?.quantity === 'number' && Number.isFinite(req.body.quantity)) {
    ing.quantity = Math.max(0, Number(req.body.quantity.toFixed(2)));
  }
  if (typeof req.body?.reorderLevel === 'number') ing.reorderLevel = Math.max(0, req.body.reorderLevel);
  if (typeof req.body?.unitCost === 'number') ing.unitCost = Math.max(0, req.body.unitCost);
  if (typeof req.body?.autoDisableDishes === 'boolean') ing.autoDisableDishes = req.body.autoDisableDishes;
  ing.updatedAt = new Date().toISOString();

  // Auto-update dish availability based on configured rules
  let affectedDishes = 0;
  if (ing.autoDisableDishes && ing.linkedDishIds.length > 0) {
    const outOfStock = ing.quantity <= 0;
    for (const dishId of ing.linkedDishIds) {
      const dish = store.dishes.find((d) => d.id === dishId);
      if (dish) {
        if (outOfStock && dish.available) {
          dish.available = false;
          affectedDishes++;
        } else if (!outOfStock && !dish.available) {
          dish.available = true;
          affectedDishes++;
        }
      }
    }
  }
  if (ing.quantity <= ing.reorderLevel) {
    pushNotification(
      store,
      'inventory',
      `Low stock: ${ing.name}`,
      `${ing.quantity} ${ing.unit} remaining (threshold ${ing.reorderLevel} ${ing.unit}).`,
      ing.quantity <= 0 ? 'critical' : 'warning',
    );
  }
  pushAudit(
    store,
    req.auth?.name || 'Admin',
    getActorRole(req),
    'STOCK_ADJUST',
    'ingredient',
    `Updated ${ing.name} to ${ing.quantity} ${ing.unit}${affectedDishes ? ` (auto-updated ${affectedDishes} dish)` : ''}`,
  );
  saveStore(store);
  res.json({ ingredient: ing, affectedDishes });
});

adminExtendedRouter.post('/suppliers', requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(80),
    contactName: z.string().trim().min(1).max(60),
    email: z.string().trim().email(),
    phone: z.string().trim().max(40).default(''),
    specialty: z.string().trim().max(120).default(''),
    leadTimeDays: z.number().int().min(1).max(60).default(3),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid supplier.' });
    return;
  }
  const store = getStore();
  const supplier = { id: `sup-${crypto.randomBytes(4).toString('hex')}`, ...parsed.data, active: true };
  store.suppliers.unshift(supplier);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'CREATE', 'supplier', `Added supplier ${supplier.name}`);
  saveStore(store);
  res.status(201).json({ supplier });
});

// -------------------------------------------------------------------------
// FINANCIAL MANAGEMENT (Expenses & Ledger)
// -------------------------------------------------------------------------
adminExtendedRouter.get('/expenses', requirePermission('finance:manage'), (_req, res) => {
  const expenses = [...getStore().expenses].sort((a, b) => b.date.localeCompare(a.date));
  res.json({ expenses });
});

adminExtendedRouter.post('/expenses', requirePermission('finance:manage'), (req: AuthedRequest, res) => {
  const schema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    category: z.enum(['ingredients', 'labor', 'rent', 'utilities', 'marketing', 'equipment', 'other']),
    description: z.string().trim().min(1).max(160),
    vendor: z.string().trim().min(1).max(80),
    amount: z.number().positive().max(1000000),
    status: z.enum(['paid', 'pending']).default('paid'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid expense.' });
    return;
  }
  const store = getStore();
  const expense = {
    id: `exp-${crypto.randomBytes(4).toString('hex')}`,
    ...parsed.data,
    createdAt: new Date().toISOString(),
  };
  store.expenses.unshift(expense);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'CREATE', 'expense', `Recorded ${expense.category} expense $${expense.amount}`);
  saveStore(store);
  res.status(201).json({ expense });
});

adminExtendedRouter.delete('/expenses/:id', requirePermission('finance:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  store.expenses = store.expenses.filter((e) => e.id !== req.params.id);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'DELETE', 'expense', `Removed expense ${req.params.id}`);
  saveStore(store);
  res.json({ deleted: true });
});

// -------------------------------------------------------------------------
// REVIEWS, SUBSCRIBERS, CAMPAIGNS & LOYALTY
// -------------------------------------------------------------------------
adminExtendedRouter.get('/reviews', requirePermission('customers:manage'), (_req, res) => {
  res.json({ reviews: getStore().reviews });
});

adminExtendedRouter.patch('/reviews/:id', requirePermission('customers:manage'), (req: AuthedRequest, res) => {
  const status = req.body?.status;
  if (!['published', 'pending', 'hidden'].includes(status)) {
    res.status(400).json({ error: 'Invalid review status.' });
    return;
  }
  const store = getStore();
  const rev = store.reviews.find((r) => r.id === req.params.id);
  if (!rev) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  rev.status = status;
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'MODERATE', 'review', `Set review by ${rev.customerName} to ${status}`);
  saveStore(store);
  res.json({ review: rev });
});

adminExtendedRouter.get('/marketing/hub', requirePermission('marketing:manage'), (_req, res) => {
  const store = getStore();
  res.json({
    subscribers: store.subscribers,
    campaigns: store.campaigns,
    loyaltyTiers: store.loyaltyTiers,
  });
});

adminExtendedRouter.post('/campaigns', requirePermission('marketing:manage'), (req: AuthedRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(100),
    channel: z.enum(['email', 'sms', 'banner', 'social']),
    status: z.enum(['draft', 'scheduled', 'active', 'ended']).default('draft'),
    subject: z.string().trim().min(1).max(160),
    audience: z.string().trim().min(1).max(80),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    couponCode: z.string().trim().max(24).optional().nullable(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid campaign.' });
    return;
  }
  const store = getStore();
  const campaign = {
    id: `cmp-${crypto.randomBytes(4).toString('hex')}`,
    ...parsed.data,
    createdAt: new Date().toISOString(),
  };
  store.campaigns.unshift(campaign);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'CREATE', 'campaign', `Created campaign ${campaign.name}`);
  saveStore(store);
  res.status(201).json({ campaign });
});

adminExtendedRouter.patch('/campaigns/:id', requirePermission('marketing:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  const cmp = store.campaigns.find((c) => c.id === req.params.id);
  if (!cmp) {
    res.status(404).json({ error: 'Campaign not found.' });
    return;
  }
  if (['draft', 'scheduled', 'active', 'ended'].includes(req.body?.status)) {
    cmp.status = req.body.status;
  }
  saveStore(store);
  res.json({ campaign: cmp });
});

adminExtendedRouter.put('/loyalty', requirePermission('marketing:manage'), (req: AuthedRequest, res) => {
  if (!Array.isArray(req.body?.tiers)) {
    res.status(400).json({ error: 'Provide loyalty tiers array.' });
    return;
  }
  const store = getStore();
  store.loyaltyTiers = req.body.tiers;
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'UPDATE', 'loyalty', 'Updated loyalty tiers and point multipliers.');
  saveStore(store);
  res.json({ loyaltyTiers: store.loyaltyTiers });
});

// -------------------------------------------------------------------------
// NOTIFICATIONS, AUDIT LOGS, DASHBOARD WIDGETS, RBAC, SECURITY & BACKUP
// -------------------------------------------------------------------------
adminExtendedRouter.get('/ops/feed', requireAdmin, (_req, res) => {
  const store = getStore();
  res.json({
    notifications: store.notifications,
    auditLogs: store.auditLogs,
    dashboardWidgets: store.dashboardWidgets,
    securitySettings: store.securitySettings,
  });
});

adminExtendedRouter.post('/notifications/read-all', requireAdmin, (_req, res) => {
  const store = getStore();
  for (const n of store.notifications) n.read = true;
  saveStore(store);
  res.json({ ok: true });
});

adminExtendedRouter.put('/widgets', requireAdmin, (req, res) => {
  if (!Array.isArray(req.body?.widgets)) {
    res.status(400).json({ error: 'Invalid widgets payload.' });
    return;
  }
  const store = getStore();
  store.dashboardWidgets = req.body.widgets;
  saveStore(store);
  res.json({ dashboardWidgets: store.dashboardWidgets });
});

adminExtendedRouter.get('/roles', requirePermission('roles:manage'), (_req, res) => {
  const store = getStore();
  res.json({
    rolePermissions: store.rolePermissions,
    defaultRolePermissions: DEFAULT_ROLE_PERMISSIONS,
    roleLabels: ROLE_LABELS,
    staffUsers: store.staffUsers.map(({ passwordHash: _h, passwordSalt: _s, ...rest }) => rest),
  });
});

adminExtendedRouter.put('/roles', requirePermission('roles:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  if (req.body?.rolePermissions && typeof req.body.rolePermissions === 'object') {
    store.rolePermissions = {
      ...store.rolePermissions,
      ...req.body.rolePermissions,
      super_admin: DEFAULT_ROLE_PERMISSIONS.super_admin,
    };
    pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'UPDATE', 'roles', 'Updated granular RBAC permission matrix.');
    saveStore(store);
  }
  res.json({ rolePermissions: store.rolePermissions });
});

adminExtendedRouter.post('/staff', requirePermission('roles:manage'), (req: AuthedRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(80),
    email: z.string().trim().email(),
    password: z.string().min(8).max(128),
    roleId: z.enum([
      'super_admin',
      'restaurant_manager',
      'order_manager',
      'kitchen_staff',
      'marketing_manager',
      'content_editor',
      'financial_manager',
    ]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid staff user.' });
    return;
  }
  const store = getStore();
  if (store.staffUsers.some((s) => s.email.toLowerCase() === parsed.data.email.toLowerCase())) {
    res.status(409).json({ error: 'Staff email already exists.' });
    return;
  }
  const { salt, hash } = hashPassword(parsed.data.password);
  const staff = {
    id: `stf-${crypto.randomBytes(4).toString('hex')}`,
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    roleId: parsed.data.roleId,
    active: true,
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
    passwordHash: hash,
    passwordSalt: salt,
  };
  store.staffUsers.push(staff);
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'CREATE', 'staff', `Added ${staff.name} (${ROLE_LABELS[staff.roleId]})`);
  saveStore(store);
  const { passwordHash: _h, passwordSalt: _s, ...pub } = staff;
  res.status(201).json({ staff: pub });
});

adminExtendedRouter.put('/security', requirePermission('settings:manage'), (req: AuthedRequest, res) => {
  const store = getStore();
  store.securitySettings = {
    ...store.securitySettings,
    ...req.body,
  };
  pushAudit(store, req.auth?.name || 'Admin', getActorRole(req), 'UPDATE', 'security', 'Updated notification & security policy settings.');
  saveStore(store);
  res.json({ securitySettings: store.securitySettings });
});

adminExtendedRouter.get('/backup.json', requirePermission('settings:manage'), (_req, res) => {
  const store = getStore();
  const safeExport = {
    ...store,
    adminCredential: store.adminCredential ? { email: store.adminCredential.email, claimedAt: store.adminCredential.claimedAt } : null,
    staffUsers: store.staffUsers.map(({ passwordHash: _h, passwordSalt: _s, ...rest }) => rest),
    users: store.users.map(({ passwordHash: _h, passwordSalt: _s, ...rest }) => rest),
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="qingci-backup.json"');
  res.send(JSON.stringify(safeExport, null, 2));
});
