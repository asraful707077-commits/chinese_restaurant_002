import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { z } from 'zod';
import {
  csvCell,
  extractBearer,
  hashPassword,
  isSafeMediaUrl,
  requireAdmin,
  requireAuth,
  signToken,
  timingSafeEqualString,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import {
  UPLOADS_DIR,
  getStore,
  saveStore,
  toPublicUser,
  type StoreSchema,
} from './server/store.ts';
import {
  adminExtendedRouter,
  computeExtendedAnalytics,
  handleNewsletterSubscribe,
  pushAudit,
  pushNotification,
} from './server/adminRoutes.ts';
import type {
  BootstrapPayload,
  DashboardAnalytics,
  Order,
  OrderStatus,
  Reservation,
  ReservationStatus,
} from './shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

// Security headers without interfering with AI Studio iframe embedding
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const safeText = (max = 200) => z.string().trim().min(1).max(max);
const optionalText = (max = 500) => z.string().trim().max(max).optional().nullable();

const registerSchema = z.object({
  name: safeText(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().max(40).optional().default(''),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

const addressSchema = z.object({
  label: safeText(40),
  street: safeText(160),
  city: safeText(80),
  postalCode: safeText(20),
  instructions: optionalText(200),
});

const orderCreateSchema = z.object({
  customerName: safeText(80),
  customerEmail: z.string().trim().email().max(120),
  customerPhone: safeText(40),
  fulfillmentType: z.enum(['delivery', 'pickup']),
  deliveryAddress: optionalText(240),
  notes: optionalText(400),
  couponCode: optionalText(40),
  paymentMethod: z.enum(['card', 'apple_pay', 'pay_at_pickup']),
  cardLastFour: z
    .string()
    .trim()
    .regex(/^\d{4}$/)
    .optional(),
  items: z
    .array(
      z.object({
        dishId: safeText(80),
        quantity: z.number().int().min(1).max(25),
        selectedChoiceIds: z.array(safeText(80)).max(12).optional().default([]),
        specialInstructions: optionalText(240),
      }),
    )
    .min(1)
    .max(40),
});

const reservationCreateSchema = z.object({
  guestName: safeText(80),
  guestEmail: z.string().trim().email().max(120),
  guestPhone: safeText(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  guests: z.number().int().min(1).max(10),
  zonePreference: z.enum(['Any', 'Courtyard', 'Main Hall', 'Private Room', 'Counter']).default('Any'),
  occasion: optionalText(80),
  specialRequests: optionalText(400),
});

const adminClaimSchema = z.object({
  username: safeText(60),
  email: z.string().trim().email().max(120),
  password: z.string().min(8, 'Admin password must be at least 8 characters.').max(128),
});

const adminLoginSchema = z.object({
  identifier: z.string().trim().max(120).optional().default(''),
  password: z.string().min(1).max(128),
});

const dishInputSchema = z.object({
  name: safeText(100),
  chineseName: z.string().trim().max(40).optional().default(''),
  categoryId: safeText(80),
  description: safeText(260),
  longDescription: z.string().trim().max(1200).optional().default(''),
  price: z.number().positive().max(2000),
  discountPrice: z.number().positive().max(2000).optional().nullable(),
  imageUrl: z.string().trim().max(500).refine(isSafeMediaUrl, 'Invalid image URL.'),
  ingredients: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  dietaryTags: z
    .array(
      z.enum([
        'Vegetarian',
        'Vegan',
        'Gluten-Free',
        'Dairy-Free',
        'Contains Nuts',
        'Contains Shellfish',
      ]),
    )
    .max(6)
    .default([]),
  spiceLevel: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).default(0),
  available: z.boolean().default(true),
  popular: z.boolean().default(false),
  chefSpecial: z.boolean().default(false),
  seasonal: z.boolean().default(false),
  prepMinutes: z.number().int().min(1).max(180).default(15),
  servingNote: z.string().trim().max(120).optional().default('Prepared fresh to order'),
});

const couponInputSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,24}$/),
  title: safeText(80),
  description: safeText(200),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().positive().max(500),
  minOrderAmount: z.number().min(0).max(2000).default(0),
  maxUses: z.number().int().min(1).max(100000).default(100),
  active: z.boolean().default(true),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const promoInputSchema = z.object({
  title: safeText(100),
  subtitle: safeText(220),
  ctaLabel: safeText(40),
  couponCode: optionalText(30),
  targetView: z.enum(['menu', 'reservations', 'story']).default('menu'),
  active: z.boolean().default(true),
  accentTone: z.enum(['jade', 'terracotta', 'copper', 'brass']).default('jade'),
});

const settingsPatchSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  chineseName: z.string().trim().max(30).optional(),
  tagline: z.string().trim().max(140).optional(),
  description: z.string().trim().max(500).optional(),
  address: z.string().trim().max(160).optional(),
  cityLine: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email().max(120).optional(),
  currency: z.string().trim().min(3).max(5).optional(),
  currencySymbol: z.string().trim().min(1).max(4).optional(),
  taxRate: z.number().min(0).max(0.35).optional(),
  deliveryFee: z.number().min(0).max(100).optional(),
  freeDeliveryThreshold: z.number().min(0).max(1000).optional(),
  acceptingOrders: z.boolean().optional(),
  reservationLeadHours: z.number().int().min(0).max(48).optional(),
  socialInstagram: z.string().trim().max(80).optional(),
  socialWechat: z.string().trim().max(80).optional(),
  openingHours: z
    .array(
      z.object({
        days: safeText(80),
        morning: safeText(100),
        lunch: safeText(100),
        dinner: safeText(100),
      }),
    )
    .max(7)
    .optional(),
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function computeDiscount(
  subtotal: number,
  coupon: StoreSchema['coupons'][number],
): number {
  if (!coupon.active) return 0;
  if (coupon.usedCount >= coupon.maxUses) return 0;
  const today = new Date().toISOString().slice(0, 10);
  if (coupon.expiresAt < today) return 0;
  if (subtotal < coupon.minOrderAmount) return 0;
  if (coupon.discountType === 'percentage') {
    const pct = Math.min(coupon.discountValue, 90);
    return Number(((subtotal * pct) / 100).toFixed(2));
  }
  return Number(Math.min(coupon.discountValue, subtotal).toFixed(2));
}

function getAvailableTables(
  store: StoreSchema,
  date: string,
  time: string,
  guests: number,
  zonePreference: string,
) {
  const activeReservations = store.reservations.filter(
    (r) =>
      r.date === date &&
      r.status !== 'cancelled' &&
      r.status !== 'completed',
  );
  const [reqH, reqM] = time.split(':').map(Number);
  const reqMins = reqH * 60 + reqM;

  const occupiedTableIds = new Set<string>();
  for (const r of activeReservations) {
    if (!r.tableId) continue;
    const [rH, rM] = r.time.split(':').map(Number);
    const rMins = rH * 60 + rM;
    if (Math.abs(reqMins - rMins) < 105) {
      occupiedTableIds.add(r.tableId);
    }
  }

  return store.tables
    .filter((tbl) => {
      if (!tbl.isActive) return false;
      if (tbl.capacity < guests) return false;
      if (occupiedTableIds.has(tbl.id)) return false;
      if (zonePreference && zonePreference !== 'Any' && tbl.zone !== zonePreference) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.capacity - b.capacity);
}

// =========================================================================
// PUBLIC API
// =========================================================================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/bootstrap', (_req, res) => {
  const store = getStore();
  res.setHeader('Cache-Control', 'no-cache');
  const payload: BootstrapPayload = {
    settings: store.settings,
    categories: [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    dishes: store.dishes,
    tables: store.tables.filter((t) => t.isActive),
    promotions: store.promotions.filter((p) => p.active),
    testimonials: store.testimonials,
    faqs: store.faqs,
    cms: store.cmsPublished,
    design: store.designConfig,
    reviews: store.reviews.filter((r) => r.status === 'published'),
    version: store.version,
  };
  res.json(payload);
});

app.post('/api/newsletter/subscribe', handleNewsletterSubscribe);
app.use('/api/admin', adminExtendedRouter);

app.get('/api/dishes', (req, res) => {
  const store = getStore();
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const dietary = typeof req.query.dietary === 'string' ? req.query.dietary : '';
  const onlyAvailable = req.query.available === 'true';

  const results = store.dishes.filter((d) => {
    if (onlyAvailable && !d.available) return false;
    if (category && category !== 'all' && d.categoryId !== category) return false;
    if (dietary && dietary !== 'all' && !d.dietaryTags.includes(dietary as never)) return false;
    if (search) {
      const hay = `${d.name} ${d.chineseName} ${d.description} ${d.ingredients.join(' ')}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  res.json({ dishes: results });
});

app.get('/api/dishes/:id', (req, res) => {
  const store = getStore();
  const dish = store.dishes.find((d) => d.id === req.params.id || d.slug === req.params.id);
  if (!dish) {
    res.status(404).json({ error: 'Dish not found.' });
    return;
  }
  res.json({ dish });
});

app.get('/api/tables/availability', (req, res) => {
  const date = typeof req.query.date === 'string' ? req.query.date : '';
  const time = typeof req.query.time === 'string' ? req.query.time : '19:00';
  const guests = Math.max(1, Math.min(10, Number(req.query.guests) || 2));
  const zone = typeof req.query.zone === 'string' ? req.query.zone : 'Any';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    res.status(400).json({ error: 'Provide valid date (YYYY-MM-DD) and time (HH:mm).' });
    return;
  }

  const store = getStore();
  const exact = getAvailableTables(store, date, time, guests, zone);
  const anyZone = zone !== 'Any' ? getAvailableTables(store, date, time, guests, 'Any') : exact;
  res.json({
    available: exact.length > 0,
    availableCount: exact.length,
    tables: exact,
    alternateZonesAvailable: exact.length === 0 && anyZone.length > 0,
  });
});

app.post('/api/coupons/validate', (req, res) => {
  const codeRaw = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const subtotal = Number(req.body?.subtotal || 0);
  if (!codeRaw || !Number.isFinite(subtotal) || subtotal < 0) {
    res.status(400).json({ error: 'Enter a valid coupon code.' });
    return;
  }
  const store = getStore();
  const coupon = store.coupons.find((c) => c.code.toUpperCase() === codeRaw);
  if (!coupon || !coupon.active) {
    res.status(404).json({ error: 'Coupon code is not valid or inactive.' });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  if (coupon.expiresAt < today) {
    res.status(400).json({ error: 'This coupon has expired.' });
    return;
  }
  if (coupon.usedCount >= coupon.maxUses) {
    res.status(400).json({ error: 'This coupon has reached its usage limit.' });
    return;
  }
  if (subtotal < coupon.minOrderAmount) {
    res.status(400).json({
      error: `Minimum order of ${store.settings.currencySymbol}${coupon.minOrderAmount.toFixed(2)} required for ${coupon.code}.`,
    });
    return;
  }
  const discountAmount = computeDiscount(subtotal, coupon);
  res.json({
    valid: true,
    coupon: {
      code: coupon.code,
      title: coupon.title,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount,
    },
  });
});

// =========================================================================
// CUSTOMER AUTH & ACCOUNT
// =========================================================================

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    return;
  }
  const store = getStore();
  const emailLower = parsed.data.email.toLowerCase();
  if (store.users.some((u) => u.email.toLowerCase() === emailLower)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const { salt, hash } = hashPassword(parsed.data.password);
  const userId = `usr-${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const newUser = {
    id: userId,
    name: parsed.data.name,
    email: emailLower,
    phone: parsed.data.phone || '',
    role: 'customer' as const,
    favoriteDishIds: [],
    savedAddresses: [],
    createdAt: now,
    lastOrderAt: null,
    active: true,
    passwordHash: hash,
    passwordSalt: salt,
  };
  store.users.push(newUser);
  saveStore(store);

  const token = signToken(
    { sub: newUser.id, role: 'customer', email: newUser.email, name: newUser.name },
    60 * 60 * 24 * 7,
  );
  res.status(201).json({ token, user: toPublicUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email and password.' });
    return;
  }
  const store = getStore();
  const emailLower = parsed.data.email.toLowerCase();
  const user = store.users.find((u) => u.email.toLowerCase() === emailLower);
  if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }
  if (!user.active) {
    res.status(403).json({ error: 'This account is currently paused. Contact the restaurant concierge.' });
    return;
  }
  const token = signToken(
    { sub: user.id, role: 'customer', email: user.email, name: user.name },
    60 * 60 * 24 * 7,
  );
  res.json({ token, user: toPublicUser(user) });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  if (req.auth?.role !== 'customer') {
    res.status(403).json({ error: 'Customer session required.' });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth!.sub);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: toPublicUser(user) });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  if (req.auth?.role !== 'customer') {
    res.status(403).json({ error: 'Customer session required.' });
    return;
  }
  const schema = z.object({
    name: safeText(80).optional(),
    phone: z.string().trim().max(40).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update.' });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth!.sub);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (parsed.data.name) user.name = parsed.data.name;
  if (parsed.data.phone !== undefined) user.phone = parsed.data.phone;
  saveStore(store);
  res.json({ user: toPublicUser(user) });
});

app.post('/api/auth/favorites/:dishId', requireAuth, (req: AuthedRequest, res) => {
  if (req.auth?.role !== 'customer') {
    res.status(403).json({ error: 'Customer session required.' });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth!.sub);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const dishId = req.params.dishId;
  if (!store.dishes.some((d) => d.id === dishId)) {
    res.status(404).json({ error: 'Dish not found.' });
    return;
  }
  const idx = user.favoriteDishIds.indexOf(dishId);
  if (idx >= 0) {
    user.favoriteDishIds.splice(idx, 1);
  } else {
    user.favoriteDishIds.push(dishId);
  }
  saveStore(store);
  res.json({ favoriteDishIds: user.favoriteDishIds, user: toPublicUser(user) });
});

app.post('/api/auth/addresses', requireAuth, (req: AuthedRequest, res) => {
  if (req.auth?.role !== 'customer') {
    res.status(403).json({ error: 'Customer session required.' });
    return;
  }
  const parsed = addressSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid address.' });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth!.sub);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const newAddress = {
    id: `addr-${crypto.randomBytes(5).toString('hex')}`,
    label: parsed.data.label,
    street: parsed.data.street,
    city: parsed.data.city,
    postalCode: parsed.data.postalCode,
    instructions: parsed.data.instructions || undefined,
  };
  user.savedAddresses.push(newAddress);
  saveStore(store);
  res.status(201).json({ address: newAddress, user: toPublicUser(user) });
});

app.delete('/api/auth/addresses/:addressId', requireAuth, (req: AuthedRequest, res) => {
  if (req.auth?.role !== 'customer') {
    res.status(403).json({ error: 'Customer session required.' });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth!.sub);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  user.savedAddresses = user.savedAddresses.filter((a) => a.id !== req.params.addressId);
  saveStore(store);
  res.json({ user: toPublicUser(user) });
});

app.get('/api/auth/orders', requireAuth, (req: AuthedRequest, res) => {
  if (req.auth?.role !== 'customer') {
    res.status(403).json({ error: 'Customer session required.' });
    return;
  }
  const store = getStore();
  const orders = store.orders
    .filter((o) => o.userId === req.auth!.sub || o.customerEmail.toLowerCase() === req.auth!.email.toLowerCase())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders });
});

app.get('/api/auth/reservations', requireAuth, (req: AuthedRequest, res) => {
  if (req.auth?.role !== 'customer') {
    res.status(403).json({ error: 'Customer session required.' });
    return;
  }
  const store = getStore();
  const reservations = store.reservations
    .filter((r) => r.userId === req.auth!.sub || r.guestEmail.toLowerCase() === req.auth!.email.toLowerCase())
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  res.json({ reservations });
});

// =========================================================================
// ORDERS & RESERVATIONS
// =========================================================================

app.post('/api/orders', (req, res) => {
  const parsed = orderCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order details.' });
    return;
  }
  const store = getStore();
  if (!store.settings.acceptingOrders) {
    res.status(503).json({ error: 'Online ordering is temporarily paused. Please call the restaurant.' });
    return;
  }
  if (parsed.data.fulfillmentType === 'delivery' && !parsed.data.deliveryAddress?.trim()) {
    res.status(400).json({ error: 'Delivery address is required for delivery orders.' });
    return;
  }
  if (parsed.data.paymentMethod === 'pay_at_pickup' && parsed.data.fulfillmentType !== 'pickup') {
    res.status(400).json({ error: 'Pay at pickup is only available for pickup orders.' });
    return;
  }

  // Recompute authoritative line items and totals strictly on the server
  const orderItems: Order['items'] = [];
  for (const reqItem of parsed.data.items) {
    const dish = store.dishes.find((d) => d.id === reqItem.dishId);
    if (!dish || !dish.available) {
      res.status(400).json({ error: 'One or more selected dishes are currently unavailable.' });
      return;
    }
    const basePrice = dish.discountPrice ?? dish.price;
    const selectedOptions: Order['items'][number]['selectedOptions'] = [];
    let deltaSum = 0;

    for (const group of dish.customizations) {
      const matched = group.choices.find((c) => reqItem.selectedChoiceIds.includes(c.id));
      if (matched) {
        selectedOptions.push({
          groupName: group.name,
          choiceLabel: matched.label,
          priceDelta: matched.priceDelta,
        });
        deltaSum += matched.priceDelta;
      }
    }

    const unitPrice = Number((basePrice + deltaSum).toFixed(2));
    const lineTotal = Number((unitPrice * reqItem.quantity).toFixed(2));
    orderItems.push({
      dishId: dish.id,
      name: dish.name,
      categoryId: dish.categoryId,
      unitPrice,
      quantity: reqItem.quantity,
      lineTotal,
      selectedOptions,
      specialInstructions: reqItem.specialInstructions || undefined,
    });
  }

  const subtotal = Number(orderItems.reduce((sum, i) => sum + i.lineTotal, 0).toFixed(2));
  let discountAmount = 0;
  let appliedCouponCode: string | null = null;

  if (parsed.data.couponCode?.trim()) {
    const codeUpper = parsed.data.couponCode.trim().toUpperCase();
    const coupon = store.coupons.find((c) => c.code.toUpperCase() === codeUpper);
    if (coupon) {
      const computed = computeDiscount(subtotal, coupon);
      if (computed > 0) {
        discountAmount = computed;
        appliedCouponCode = coupon.code;
        coupon.usedCount += 1;
      }
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const taxAmount = Number((discountedSubtotal * store.settings.taxRate).toFixed(2));
  const deliveryFee =
    parsed.data.fulfillmentType === 'delivery' && discountedSubtotal < store.settings.freeDeliveryThreshold
      ? store.settings.deliveryFee
      : 0;
  const totalAmount = Number((discountedSubtotal + taxAmount + deliveryFee).toFixed(2));

  const auth = extractBearer(req);
  const orderNum = store.counters.orderNumber++;
  const now = new Date().toISOString();

  const newOrder: Order = {
    id: `ord-${orderNum}`,
    orderNumber: `QC-${orderNum}`,
    userId: auth?.role === 'customer' ? auth.sub : null,
    customerName: parsed.data.customerName,
    customerEmail: parsed.data.customerEmail.toLowerCase(),
    customerPhone: parsed.data.customerPhone,
    fulfillmentType: parsed.data.fulfillmentType,
    deliveryAddress: parsed.data.fulfillmentType === 'delivery' ? parsed.data.deliveryAddress || null : null,
    notes: parsed.data.notes || null,
    items: orderItems,
    subtotal,
    discountAmount,
    couponCode: appliedCouponCode,
    taxAmount,
    deliveryFee,
    totalAmount,
    status: parsed.data.paymentMethod === 'pay_at_pickup' ? 'pending' : 'confirmed',
    payment: {
      method: parsed.data.paymentMethod,
      status: parsed.data.paymentMethod === 'pay_at_pickup' ? 'pending_collection' : 'paid',
      reference: `PAY-${orderNum}${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      lastFour: parsed.data.paymentMethod === 'card' ? parsed.data.cardLastFour || '4242' : undefined,
      paidAt: now,
    },
    createdAt: now,
    updatedAt: now,
  };

  store.orders.unshift(newOrder);
  if (auth?.role === 'customer') {
    const user = store.users.find((u) => u.id === auth.sub);
    if (user) user.lastOrderAt = now;
  }
  pushNotification(
    store,
    'order',
    `New Order ${newOrder.orderNumber}`,
    `${newOrder.customerName} placed a ${newOrder.fulfillmentType} order (${store.settings.currencySymbol}${newOrder.totalAmount.toFixed(2)}).`,
    'success',
  );
  saveStore(store);

  res.status(201).json({ order: newOrder });
});

app.post('/api/reservations', (req, res) => {
  const parsed = reservationCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reservation details.' });
    return;
  }
  const store = getStore();
  let availableTables = getAvailableTables(
    store,
    parsed.data.date,
    parsed.data.time,
    parsed.data.guests,
    parsed.data.zonePreference,
  );
  if (availableTables.length === 0 && parsed.data.zonePreference !== 'Any') {
    res.status(409).json({
      error: `No tables available in ${parsed.data.zonePreference} for ${parsed.data.guests} guests at ${parsed.data.time}. Try selecting Any seating area or another time.`,
    });
    return;
  }
  if (availableTables.length === 0) {
    res.status(409).json({
      error: `We are fully booked for ${parsed.data.guests} guests at ${parsed.data.time} on ${parsed.data.date}. Please choose another time.`,
    });
    return;
  }

  const assigned = availableTables[0];
  const auth = extractBearer(req);
  const codeNum = store.counters.reservationCode++;
  const now = new Date().toISOString();

  const newReservation: Reservation = {
    id: `res-${codeNum}`,
    confirmationCode: `QCR-${codeNum}`,
    userId: auth?.role === 'customer' ? auth.sub : null,
    guestName: parsed.data.guestName,
    guestEmail: parsed.data.guestEmail.toLowerCase(),
    guestPhone: parsed.data.guestPhone,
    date: parsed.data.date,
    time: parsed.data.time,
    guests: parsed.data.guests,
    tableId: assigned.id,
    tableLabel: assigned.label,
    zonePreference: parsed.data.zonePreference === 'Any' ? assigned.zone : parsed.data.zonePreference,
    occasion: parsed.data.occasion || null,
    specialRequests: parsed.data.specialRequests || null,
    status: 'confirmed',
    createdAt: now,
    updatedAt: now,
  };

  store.reservations.unshift(newReservation);
  pushNotification(
    store,
    'reservation',
    `New Reservation ${newReservation.confirmationCode}`,
    `${newReservation.guestName} · ${newReservation.guests} guests on ${newReservation.date} at ${newReservation.time}.`,
    'info',
  );
  saveStore(store);

  res.status(201).json({ reservation: newReservation });
});

// =========================================================================
// ADMIN AUTH (env ADMIN_PASSCODE override OR one-time first-run claim)
// =========================================================================

app.get('/api/admin/status', (_req, res) => {
  const store = getStore();
  const envPass = getEnvAdminPasscode();
  if (envPass) {
    res.json({ configured: true, mode: 'env' });
    return;
  }
  if (store.adminCredential) {
    res.json({ configured: true, mode: 'claimed', emailHint: store.adminCredential.email });
    return;
  }
  res.json({ configured: false, mode: 'unclaimed' });
});

app.post('/api/admin/claim', (req, res) => {
  const envPass = getEnvAdminPasscode();
  if (envPass) {
    res.status(409).json({ error: 'Administrator passcode is managed by environment configuration.' });
    return;
  }
  const store = getStore();
  if (store.adminCredential) {
    res.status(409).json({ error: 'Administrator account has already been claimed.' });
    return;
  }
  const parsed = adminClaimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup fields.' });
    return;
  }

  const { salt, hash } = hashPassword(parsed.data.password);
  store.adminCredential = {
    username: parsed.data.username,
    email: parsed.data.email.toLowerCase(),
    passwordHash: hash,
    passwordSalt: salt,
    claimedAt: new Date().toISOString(),
  };
  saveStore(store);

  const token = signToken(
    {
      sub: 'admin-owner',
      role: 'admin',
      email: store.adminCredential.email,
      name: store.adminCredential.username,
    },
    60 * 60 * 12,
  );
  res.status(201).json({
    token,
    admin: {
      name: store.adminCredential.username,
      email: store.adminCredential.email,
      role: 'admin',
    },
  });
});

app.post('/api/admin/login', (req, res) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter your administrator password.' });
    return;
  }

  const envPass = getEnvAdminPasscode();
  const store = getStore();

  // Configured env passcode always overrides any claimed fallback hash
  if (envPass) {
    if (!timingSafeEqualString(parsed.data.password, envPass)) {
      res.status(401).json({ error: 'Incorrect administrator passcode.' });
      return;
    }
    const token = signToken(
      { sub: 'admin-env', role: 'admin', email: store.settings.email, name: 'Administrator' },
      60 * 60 * 12,
    );
    res.json({
      token,
      admin: { name: 'Administrator', email: store.settings.email, role: 'admin' },
    });
    return;
  }

  if (!store.adminCredential) {
    res.status(409).json({ error: 'No administrator password configured yet. Please complete first-run setup.' });
    return;
  }

  const identifier = parsed.data.identifier.trim().toLowerCase();

  // Check RBAC staff users first if identifier matches one
  const matchedStaff = store.staffUsers.find(
    (s) => s.active && (s.email.toLowerCase() === identifier || s.name.toLowerCase() === identifier),
  );
  if (matchedStaff && verifyPassword(parsed.data.password, matchedStaff.passwordSalt, matchedStaff.passwordHash)) {
    matchedStaff.lastLoginAt = new Date().toISOString();
    pushAudit(store, matchedStaff.name, matchedStaff.roleId, 'LOGIN', 'auth', 'Signed in to management console.');
    saveStore(store);
    const token = signToken(
      {
        sub: matchedStaff.id,
        role: 'admin',
        roleId: matchedStaff.roleId,
        email: matchedStaff.email,
        name: matchedStaff.name,
      },
      60 * 60 * (store.securitySettings.sessionHours || 12),
    );
    res.json({
      token,
      admin: {
        name: matchedStaff.name,
        email: matchedStaff.email,
        role: 'admin',
        roleId: matchedStaff.roleId,
      },
    });
    return;
  }

  const validPwd = verifyPassword(
    parsed.data.password,
    store.adminCredential.passwordSalt,
    store.adminCredential.passwordHash,
  );
  const identifierMatches =
    !identifier ||
    identifier === store.adminCredential.email.toLowerCase() ||
    identifier === store.adminCredential.username.toLowerCase();

  if (!validPwd || !identifierMatches) {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  const token = signToken(
    {
      sub: 'admin-owner',
      role: 'admin',
      roleId: 'super_admin',
      email: store.adminCredential.email,
      name: store.adminCredential.username,
    },
    60 * 60 * (store.securitySettings.sessionHours || 12),
  );
  pushAudit(store, store.adminCredential.username, 'super_admin', 'LOGIN', 'auth', 'Owner signed in to management console.');
  saveStore(store);
  res.json({
    token,
    admin: {
      name: store.adminCredential.username,
      email: store.adminCredential.email,
      role: 'admin',
      roleId: 'super_admin',
    },
  });
});

// Safe image upload endpoint (Admin only)
app.post('/api/admin/upload', requireAdmin, (req, res) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({ error: 'Upload a valid PNG, JPEG, or WebP image.' });
    return;
  }
  const extRaw = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    res.status(413).json({ error: 'Image must be smaller than 4 MB.' });
    return;
  }

  // Basic magic byte verification
  const isPng = buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp = buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (!isPng && !isJpg && !isWebp) {
    res.status(400).json({ error: 'Uploaded file signature does not match a valid image.' });
    return;
  }

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const filename = `${crypto.randomBytes(12).toString('hex')}.${extRaw}`;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }
  fs.writeFileSync(resolved, buffer);
  res.status(201).json({ url: `/api/uploads/${filename}` });
});

app.get('/api/uploads/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-f0-9]{24}\.(png|jpg|webp)$/.test(filename)) {
    res.status(404).end();
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).end();
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(resolved);
});

// =========================================================================
// PROTECTED ADMIN MANAGEMENT API
// =========================================================================

app.get('/api/admin/analytics', requireAdmin, (req, res) => {
  const store = getStore();
  const rangeParam = typeof req.query.range === 'string' ? req.query.range : '14d';
  res.json(computeExtendedAnalytics(store, rangeParam));
});

app.get('/api/admin/dishes', requireAdmin, (_req, res) => {
  const store = getStore();
  res.json({ dishes: store.dishes, categories: store.categories });
});

app.post('/api/admin/dishes', requireAdmin, (req, res) => {
  const parsed = dishInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid dish data.' });
    return;
  }
  const store = getStore();
  if (!store.categories.some((c) => c.id === parsed.data.categoryId)) {
    res.status(400).json({ error: 'Selected category does not exist.' });
    return;
  }
  const now = new Date().toISOString();
  const id = `dish-${crypto.randomBytes(5).toString('hex')}`;
  const dish = {
    id,
    slug: `${slugify(parsed.data.name)}-${id.slice(-4)}`,
    categoryId: parsed.data.categoryId,
    name: parsed.data.name,
    chineseName: parsed.data.chineseName,
    description: parsed.data.description,
    longDescription: parsed.data.longDescription || parsed.data.description,
    price: Number(parsed.data.price.toFixed(2)),
    discountPrice:
      parsed.data.discountPrice && parsed.data.discountPrice < parsed.data.price
        ? Number(parsed.data.discountPrice.toFixed(2))
        : null,
    imageUrl: parsed.data.imageUrl,
    galleryAccent: store.categories.find((c) => c.id === parsed.data.categoryId)?.visualTone || '#2C5E4F',
    ingredients: parsed.data.ingredients,
    dietaryTags: parsed.data.dietaryTags,
    spiceLevel: parsed.data.spiceLevel,
    customizations: [],
    available: parsed.data.available,
    popular: parsed.data.popular,
    chefSpecial: parsed.data.chefSpecial,
    seasonal: parsed.data.seasonal,
    prepMinutes: parsed.data.prepMinutes,
    servingNote: parsed.data.servingNote || 'Prepared fresh to order',
    createdAt: now,
    updatedAt: now,
  };
  store.dishes.unshift(dish);
  saveStore(store);
  res.status(201).json({ dish });
});

app.patch('/api/admin/dishes/:id', requireAdmin, (req, res) => {
  const parsed = dishInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid dish update.' });
    return;
  }
  const store = getStore();
  const dish = store.dishes.find((d) => d.id === req.params.id);
  if (!dish) {
    res.status(404).json({ error: 'Dish not found.' });
    return;
  }
  Object.assign(dish, {
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  });
  saveStore(store);
  res.json({ dish });
});

app.delete('/api/admin/dishes/:id', requireAdmin, (req, res) => {
  const store = getStore();
  const initialLen = store.dishes.length;
  store.dishes = store.dishes.filter((d) => d.id !== req.params.id);
  if (store.dishes.length === initialLen) {
    res.status(404).json({ error: 'Dish not found.' });
    return;
  }
  saveStore(store);
  res.json({ deleted: true });
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const store = getStore();
  const orders = [...store.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders });
});

app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const schema = z.object({
    status: z.enum([
      'pending',
      'confirmed',
      'preparing',
      'ready',
      'out_for_delivery',
      'completed',
      'cancelled',
    ]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  order.status = parsed.data.status;
  order.updatedAt = new Date().toISOString();
  if (parsed.data.status === 'cancelled' && order.payment.status === 'paid') {
    order.payment.status = 'refunded';
  }
  if (parsed.data.status === 'completed' && order.payment.status === 'pending_collection') {
    order.payment.status = 'paid';
  }
  saveStore(store);
  res.json({ order });
});

app.get('/api/admin/customers', requireAdmin, (_req, res) => {
  const store = getStore();
  const customers = store.users.map((u) => {
    const userOrders = store.orders.filter(
      (o) =>
        (o.userId === u.id || o.customerEmail.toLowerCase() === u.email.toLowerCase()) &&
        o.status !== 'cancelled',
    );
    const lifetimeSpend = Number(userOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2));
    return {
      ...toPublicUser(u),
      orderCount: userOrders.length,
      lifetimeSpend,
    };
  });
  res.json({ customers });
});

app.patch('/api/admin/customers/:id', requireAdmin, (req, res) => {
  const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid customer update.' });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  user.active = parsed.data.active;
  saveStore(store);
  res.json({ customer: toPublicUser(user) });
});

app.get('/api/admin/reservations', requireAdmin, (_req, res) => {
  const store = getStore();
  const reservations = [...store.reservations].sort((a, b) =>
    `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`),
  );
  res.json({ reservations, tables: store.tables });
});

app.patch('/api/admin/reservations/:id', requireAdmin, (req, res) => {
  const schema = z.object({
    status: z.enum(['pending', 'confirmed', 'seated', 'completed', 'cancelled']).optional(),
    tableId: z.string().trim().max(40).optional().nullable(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reservation update.' });
    return;
  }
  const store = getStore();
  const reservation = store.reservations.find((r) => r.id === req.params.id);
  if (!reservation) {
    res.status(404).json({ error: 'Reservation not found.' });
    return;
  }
  if (parsed.data.status) {
    reservation.status = parsed.data.status as ReservationStatus;
  }
  if (parsed.data.tableId !== undefined) {
    if (parsed.data.tableId) {
      const table = store.tables.find((t) => t.id === parsed.data.tableId);
      if (!table) {
        res.status(400).json({ error: 'Selected table does not exist.' });
        return;
      }
      reservation.tableId = table.id;
      reservation.tableLabel = table.label;
    } else {
      reservation.tableId = null;
      reservation.tableLabel = null;
    }
  }
  reservation.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ reservation });
});

app.get('/api/admin/coupons', requireAdmin, (_req, res) => {
  res.json({ coupons: getStore().coupons });
});

app.post('/api/admin/coupons', requireAdmin, (req, res) => {
  const parsed = couponInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid coupon data.' });
    return;
  }
  const store = getStore();
  if (store.coupons.some((c) => c.code.toUpperCase() === parsed.data.code)) {
    res.status(409).json({ error: 'A coupon with that code already exists.' });
    return;
  }
  const coupon = {
    id: `cpn-${crypto.randomBytes(5).toString('hex')}`,
    ...parsed.data,
    usedCount: 0,
    createdAt: new Date().toISOString(),
  };
  store.coupons.unshift(coupon);
  saveStore(store);
  res.status(201).json({ coupon });
});

app.patch('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const parsed = couponInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coupon update.' });
    return;
  }
  const store = getStore();
  const coupon = store.coupons.find((c) => c.id === req.params.id);
  if (!coupon) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  Object.assign(coupon, parsed.data);
  saveStore(store);
  res.json({ coupon });
});

app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const store = getStore();
  store.coupons = store.coupons.filter((c) => c.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

app.get('/api/admin/promotions', requireAdmin, (_req, res) => {
  res.json({ promotions: getStore().promotions });
});

app.post('/api/admin/promotions', requireAdmin, (req, res) => {
  const parsed = promoInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid campaign details.' });
    return;
  }
  const store = getStore();
  const promo = {
    id: `promo-${crypto.randomBytes(5).toString('hex')}`,
    ...parsed.data,
    couponCode: parsed.data.couponCode ? parsed.data.couponCode.toUpperCase() : null,
    createdAt: new Date().toISOString(),
  };
  store.promotions.unshift(promo);
  saveStore(store);
  res.status(201).json({ promotion: promo });
});

app.patch('/api/admin/promotions/:id', requireAdmin, (req, res) => {
  const parsed = promoInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid campaign update.' });
    return;
  }
  const store = getStore();
  const promo = store.promotions.find((p) => p.id === req.params.id);
  if (!promo) {
    res.status(404).json({ error: 'Campaign not found.' });
    return;
  }
  Object.assign(promo, parsed.data);
  saveStore(store);
  res.json({ promotion: promo });
});

app.delete('/api/admin/promotions/:id', requireAdmin, (req, res) => {
  const store = getStore();
  store.promotions = store.promotions.filter((p) => p.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.json({ settings: getStore().settings });
});

app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const parsed = settingsPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings update.' });
    return;
  }
  const store = getStore();
  Object.assign(store.settings, parsed.data);
  saveStore(store);
  res.json({ settings: store.settings });
});

app.get('/api/admin/export/orders.csv', requireAdmin, (_req, res) => {
  const store = getStore();
  const header = [
    'Order Number',
    'Date',
    'Customer',
    'Email',
    'Fulfillment',
    'Items',
    'Subtotal',
    'Discount',
    'Tax',
    'Delivery Fee',
    'Total',
    'Payment Method',
    'Payment Status',
    'Order Status',
  ]
    .map(csvCell)
    .join(',');

  const rows = store.orders.map((o) =>
    [
      o.orderNumber,
      o.createdAt,
      o.customerName,
      o.customerEmail,
      o.fulfillmentType,
      o.items.map((i) => `${i.quantity}x ${i.name}`).join('; '),
      o.subtotal.toFixed(2),
      o.discountAmount.toFixed(2),
      o.taxAmount.toFixed(2),
      o.deliveryFee.toFixed(2),
      o.totalAmount.toFixed(2),
      o.payment.method,
      o.payment.status,
      o.status,
    ]
      .map(csvCell)
      .join(','),
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="qingci-orders.csv"');
  res.send([header, ...rows].join('\n'));
});

// =========================================================================
// VITE DEV MIDDLEWARE / STATIC PRODUCTION SERVING
// =========================================================================

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Qingci server running on http://0.0.0.0:${PORT}`);
  });
}

const isMainModule =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (!process.env.VERCEL && !process.env.VERCEL_ENV && isMainModule) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export { app, startServer };
export default app;
