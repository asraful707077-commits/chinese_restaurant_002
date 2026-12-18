export type TimeThemePreference = 'auto' | 'morning' | 'afternoon' | 'evening' | 'night';
export type ResolvedTimeTheme = 'morning' | 'afternoon' | 'evening' | 'night';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export type FulfillmentType = 'delivery' | 'pickup';
export type ReservationStatus = 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled';

export type DietaryTag =
  | 'Vegetarian'
  | 'Vegan'
  | 'Gluten-Free'
  | 'Dairy-Free'
  | 'Contains Nuts'
  | 'Contains Shellfish';

export interface CustomizationChoice {
  id: string;
  label: string;
  priceDelta: number;
}

export interface CustomizationGroup {
  id: string;
  name: string;
  required: boolean;
  choices: CustomizationChoice[];
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  chineseName: string;
  description: string;
  sortOrder: number;
  imageUrl: string;
  visualTone: string;
}

export interface Dish {
  id: string;
  slug: string;
  categoryId: string;
  name: string;
  chineseName: string;
  description: string;
  longDescription: string;
  price: number;
  discountPrice?: number | null;
  imageUrl: string;
  galleryAccent: string;
  ingredients: string[];
  dietaryTags: DietaryTag[];
  spiceLevel: 0 | 1 | 2 | 3;
  customizations: CustomizationGroup[];
  available: boolean;
  popular: boolean;
  chefSpecial: boolean;
  seasonal: boolean;
  prepMinutes: number;
  calories?: number;
  servingNote: string;
  rating?: number;
  reviewCount?: number;
  technique?: string;
  flavorProfile?: string[];
  chefNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  cartKey: string;
  dishId: string;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  selectedOptions: {
    groupName: string;
    choiceId: string;
    choiceLabel: string;
    priceDelta: number;
  }[];
  specialInstructions?: string;
}

export interface OrderItem {
  dishId: string;
  name: string;
  categoryId: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  selectedOptions: {
    groupName: string;
    choiceLabel: string;
    priceDelta: number;
  }[];
  specialInstructions?: string;
}

export interface PaymentInfo {
  method: 'card' | 'apple_pay' | 'pay_at_pickup';
  status: 'paid' | 'authorized' | 'pending_collection' | 'refunded';
  reference: string;
  lastFour?: string;
  paidAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress?: string | null;
  notes?: string | null;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  taxAmount: number;
  deliveryFee: number;
  totalAmount: number;
  status: OrderStatus;
  payment: PaymentInfo;
  createdAt: string;
  updatedAt: string;
}

export interface DiningTable {
  id: string;
  label: string;
  zone: 'Courtyard' | 'Main Hall' | 'Private Room' | 'Counter';
  capacity: number;
  minGuests: number;
  isActive: boolean;
}

export interface Reservation {
  id: string;
  confirmationCode: string;
  userId?: string | null;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  guests: number;
  tableId?: string | null;
  tableLabel?: string | null;
  zonePreference: DiningTable['zone'] | 'Any';
  occasion?: string | null;
  specialRequests?: string | null;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string;
  createdAt: string;
}

export interface PromotionBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  couponCode?: string | null;
  targetView: 'menu' | 'reservations' | 'story';
  active: boolean;
  accentTone: 'jade' | 'terracotta' | 'copper' | 'brass';
  discountLabel?: string;
  validUntil?: string;
  applicableCategories?: string[];
  terms?: string;
  createdAt: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  street: string;
  city: string;
  postalCode: string;
  instructions?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  favoriteDishIds: string[];
  savedAddresses: SavedAddress[];
  createdAt: string;
  lastOrderAt?: string | null;
  active: boolean;
}

export interface RestaurantSettings {
  name: string;
  chineseName: string;
  tagline: string;
  description: string;
  address: string;
  cityLine: string;
  phone: string;
  email: string;
  currency: string;
  currencySymbol: string;
  taxRate: number; // e.g., 0.08875
  deliveryFee: number;
  freeDeliveryThreshold: number;
  openingHours: {
    days: string;
    morning: string;
    lunch: string;
    dinner: string;
  }[];
  socialInstagram: string;
  socialWechat: string;
  reservationLeadHours: number;
  acceptingOrders: boolean;
}

export interface Testimonial {
  id: string;
  author: string;
  role: string;
  publication: string;
  quote: string;
  date: string;
  rating?: number;
  orderedDish?: string;
  verified?: boolean;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: 'Dining' | 'Ordering' | 'Private Events' | 'Dietary';
}

export interface HomepageSection {
  id: string;
  type:
    | 'hero'
    | 'featured_dishes'
    | 'food_categories'
    | 'signature_collection'
    | 'chef_intro'
    | 'restaurant_story'
    | 'promo_banner'
    | 'testimonials'
    | 'gallery'
    | 'reservations'
    | 'newsletter'
    | 'contact';
  title: string;
  subtitle: string;
  description: string;
  ctaLabel: string;
  ctaTarget: 'menu' | 'reservations' | 'story' | 'gallery' | 'account';
  imageUrl?: string;
  layout: 'centered' | 'split' | 'radial' | 'grid';
  backgroundStyle: 'default' | 'alt' | 'surface' | 'accent';
  visible: boolean;
  sortOrder: number;
}

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  metaDescription: string;
  seoKeywords: string;
  heading: string;
  body: string;
  heroImageUrl?: string;
  layout: 'editorial' | 'circular' | 'compact';
  visible: boolean;
  published: boolean;
  isSystem: boolean;
  updatedAt: string;
}

export interface HeaderNavItem {
  id: string;
  label: string;
  zhLabel?: string;
  target: 'home' | 'story' | 'menu' | 'gallery' | 'reservations' | 'account';
  scrollSection?: string;
  visible: boolean;
  sortOrder: number;
}

export interface HeaderConfig {
  brandName: string;
  tagline: string;
  logoUrl?: string;
  ctaLabel: string;
  sticky: boolean;
  showLanguageToggle: boolean;
  showThemeSelector: boolean;
  showSearch: boolean;
  showMegaMenu: boolean;
  visible: boolean;
  navItems: HeaderNavItem[];
}

export interface FooterColumnLink {
  label: string;
  target: 'home' | 'story' | 'menu' | 'gallery' | 'reservations' | 'account';
}

export interface FooterConfig {
  logoName: string;
  description: string;
  copyright: string;
  showNewsletter: boolean;
  showPaymentIcons: boolean;
  socialInstagram: string;
  socialWechat: string;
  columns: {
    id: string;
    heading: string;
    links: FooterColumnLink[];
  }[];
}

export interface PopupConfig {
  enabled: boolean;
  title: string;
  message: string;
  couponCode?: string;
  ctaLabel: string;
  ctaTarget: 'menu' | 'reservations' | 'gallery';
  delaySeconds: number;
}

export interface SeoConfig {
  siteTitle: string;
  metaDescription: string;
  ogImage: string;
  keywords: string;
  robotsIndex: boolean;
}

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  category: 'dishes' | 'interior' | 'team' | 'uploads';
  uploadedAt: string;
}

export interface CmsContentPayload {
  homepageSections: HomepageSection[];
  pages: CmsPage[];
  header: HeaderConfig;
  footer: FooterConfig;
  popup: PopupConfig;
  seo: SeoConfig;
  mediaLibrary: MediaAsset[];
}

export interface CmsVersionEntry {
  id: string;
  label: string;
  author: string;
  createdAt: string;
  snapshot: CmsContentPayload;
}

export interface TimeThemeTokens {
  label: string;
  chapter: string;
  hours: string;
  startHour: number;
  endHour: number;
  bg: string;
  bgAlt: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryHover: string;
  primaryInk: string;
  secondary: string;
  accent: string;
  ctaBg: string;
  ctaInk: string;
  border: string;
  shadowStrength: 'soft' | 'medium' | 'deep';
  isDark: boolean;
}

export interface ComponentAppearanceConfig {
  cardVariant: 'signature' | 'circular' | 'compact';
  buttonShape: 'pill' | 'soft' | 'leaf';
  cardRadiusPx: number;
  circularImageScale: number;
  showDecorativeRings: boolean;
  hoverLift: boolean;
  motionSpeed: 'calm' | 'crisp' | 'reduced';
  sectionSpacing: 'airy' | 'balanced' | 'compact';
  displayFont: string;
  bodyFont: string;
}

export interface DesignConfig {
  activeGlobalPalette: 'celadon' | 'terracotta' | 'plum' | 'midnight' | 'custom';
  autoSchedule: boolean;
  defaultMode: TimeThemePreference;
  themes: Record<ResolvedTimeTheme, TimeThemeTokens>;
  components: ComponentAppearanceConfig;
}

export interface IngredientRecord {
  id: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  reorderLevel: number;
  unitCost: number;
  supplierId?: string | null;
  linkedDishIds: string[];
  autoDisableDishes: boolean;
  updatedAt: string;
}

export interface SupplierRecord {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  specialty: string;
  leadTimeDays: number;
  active: boolean;
}

export interface ExpenseRecord {
  id: string;
  date: string;
  category: 'ingredients' | 'labor' | 'rent' | 'utilities' | 'marketing' | 'equipment' | 'other';
  description: string;
  vendor: string;
  amount: number;
  status: 'paid' | 'pending';
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  customerName: string;
  email?: string;
  dishName: string;
  rating: number;
  comment: string;
  verified: boolean;
  status: 'published' | 'pending' | 'hidden';
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name?: string;
  source: 'footer' | 'popup' | 'checkout' | 'admin';
  subscribedAt: string;
  active: boolean;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  channel: 'email' | 'sms' | 'banner' | 'social';
  status: 'draft' | 'scheduled' | 'active' | 'ended';
  subject: string;
  audience: string;
  startDate: string;
  endDate: string;
  couponCode?: string | null;
  createdAt: string;
}

export interface LoyaltyTier {
  id: string;
  name: string;
  minPoints: number;
  multiplier: number;
  perks: string;
}

export type AdminRoleId =
  | 'super_admin'
  | 'restaurant_manager'
  | 'order_manager'
  | 'kitchen_staff'
  | 'marketing_manager'
  | 'content_editor'
  | 'financial_manager';

export type AdminPermission =
  | 'dashboard:view'
  | 'analytics:view'
  | 'orders:manage'
  | 'kitchen:manage'
  | 'reservations:manage'
  | 'menu:manage'
  | 'inventory:manage'
  | 'customers:manage'
  | 'marketing:manage'
  | 'cms:edit'
  | 'cms:publish'
  | 'design:manage'
  | 'finance:manage'
  | 'settings:manage'
  | 'roles:manage';

export interface AdminStaffUser {
  id: string;
  name: string;
  email: string;
  roleId: AdminRoleId;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface AdminNotification {
  id: string;
  type: 'order' | 'reservation' | 'inventory' | 'review' | 'payment' | 'system';
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  read: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: AdminRoleId | 'system';
  action: string;
  resource: string;
  detail: string;
  createdAt: string;
}

export interface DashboardWidgetConfig {
  id:
    | 'revenue_overview'
    | 'today_orders'
    | 'pending_orders'
    | 'active_reservations'
    | 'sales_chart'
    | 'popular_dishes'
    | 'recent_transactions'
    | 'customer_activity'
    | 'order_status_donut'
    | 'low_stock_alerts'
    | 'recent_reviews'
    | 'business_performance';
  label: string;
  visible: boolean;
  size: 'compact' | 'wide' | 'full';
  sortOrder: number;
}

export interface BootstrapPayload {
  settings: RestaurantSettings;
  categories: Category[];
  dishes: Dish[];
  tables: DiningTable[];
  promotions: PromotionBanner[];
  testimonials: Testimonial[];
  faqs: FAQItem[];
  cms?: CmsContentPayload;
  design?: DesignConfig;
  reviews?: ReviewRecord[];
  version?: number;
}

export interface DashboardAnalytics {
  range: string;
  kpis: {
    totalRevenue: number;
    grossRevenue: number;
    netRevenue: number;
    totalDiscounts: number;
    totalTax: number;
    totalDeliveryRevenue: number;
    totalRefunds: number;
    totalExpenses: number;
    estimatedCogs: number;
    estimatedProfit: number;
    hasCostData: boolean;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    cancellationRatePct: number;
    activeCustomers: number;
    newCustomers: number;
    returningCustomers: number;
    retentionRatePct: number;
    totalReservations: number;
    upcomingReservations: number;
    tableUtilizationPct: number;
    avgPrepMinutes: number;
    averageOrderValue: number;
    revenueDeltaPct: number;
    ordersDeltaPct: number;
  };
  revenueTrend: {
    date: string;
    label: string;
    revenue: number;
    expenses: number;
    orders: number;
  }[];
  categoryPerformance: {
    categoryId: string;
    name: string;
    revenue: number;
    unitsSold: number;
  }[];
  bestSellingDishes: {
    dishId: string;
    name: string;
    categoryName: string;
    unitsSold: number;
    revenue: number;
    imageUrl: string;
  }[];
  leastSellingDishes: {
    dishId: string;
    name: string;
    categoryName: string;
    unitsSold: number;
    revenue: number;
  }[];
  orderStatusBreakdown: {
    status: OrderStatus;
    label: string;
    count: number;
  }[];
  paymentMethodBreakdown: {
    method: string;
    revenue: number;
    orders: number;
  }[];
  fulfillmentBreakdown: {
    type: string;
    revenue: number;
    orders: number;
  }[];
  weekdayBreakdown: {
    day: string;
    orders: number;
    revenue: number;
  }[];
  topCustomers: {
    id: string;
    name: string;
    email: string;
    orderCount: number;
    lifetimeSpend: number;
  }[];
  recentTransactions: {
    id: string;
    orderNumber: string;
    customerName: string;
    totalAmount: number;
    paymentMethod: PaymentInfo['method'];
    paymentStatus: PaymentInfo['status'];
    status: OrderStatus;
    createdAt: string;
  }[];
  hourlyTraffic: {
    hour: string;
    orders: number;
    reservations: number;
  }[];
}
