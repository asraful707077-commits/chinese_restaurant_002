import fs from 'fs';
import os from 'os';
import path from 'path';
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
  DashboardWidgetConfig,
  DesignConfig,
  DiningTable,
  Dish,
  ExpenseRecord,
  FAQItem,
  IngredientRecord,
  LoyaltyTier,
  MarketingCampaign,
  NewsletterSubscriber,
  Order,
  PromotionBanner,
  Reservation,
  RestaurantSettings,
  ReviewRecord,
  SupplierRecord,
  Testimonial,
  UserProfile,
} from '../shared/types.ts';
import {
  DEFAULT_ROLE_PERMISSIONS,
  createDefaultAuditLogs,
  createDefaultCampaigns,
  createDefaultCms,
  createDefaultDashboardWidgets,
  createDefaultDesign,
  createDefaultExpenses,
  createDefaultIngredients,
  createDefaultLoyaltyTiers,
  createDefaultNotifications,
  createDefaultReviews,
  createDefaultSubscribers,
  createDefaultSuppliers,
} from './defaults.ts';

export const IMG_HERO = '/src/assets/images/hero_celadon_banquet_1797610722983.jpg';
export const IMG_XLB = '/src/assets/images/dish_xiaolongbao_steam_1797610722618.jpg';
export const IMG_MAPO = '/src/assets/images/dish_mapo_wagyu_1797610722951.jpg';
export const IMG_NOODLES = '/src/assets/images/dish_wok_noodles_1797610723227.jpg';
export const IMG_INTERIOR = '/src/assets/images/interior_dining_courtyard_1797610724659.jpg';
export const IMG_CHEF = '/src/assets/images/chef_artisan_portrait_1797610725495.jpg';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

export interface StoredAdminCredential {
  username: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  claimedAt: string;
}

export interface StoredAdminStaffUser extends AdminStaffUser {
  passwordHash: string;
  passwordSalt: string;
}

export interface StoreSchema {
  version: number;
  settings: RestaurantSettings;
  adminCredential: StoredAdminCredential | null;
  staffUsers: StoredAdminStaffUser[];
  rolePermissions: Record<AdminRoleId, AdminPermission[]>;
  categories: Category[];
  dishes: Dish[];
  tables: DiningTable[];
  users: StoredUser[];
  orders: Order[];
  reservations: Reservation[];
  coupons: Coupon[];
  promotions: PromotionBanner[];
  testimonials: Testimonial[];
  faqs: FAQItem[];
  cmsPublished: CmsContentPayload;
  cmsDraft: CmsContentPayload;
  cmsVersions: CmsVersionEntry[];
  cmsScheduledAt: string | null;
  designConfig: DesignConfig;
  ingredients: IngredientRecord[];
  suppliers: SupplierRecord[];
  expenses: ExpenseRecord[];
  reviews: ReviewRecord[];
  subscribers: NewsletterSubscriber[];
  campaigns: MarketingCampaign[];
  loyaltyTiers: LoyaltyTier[];
  dashboardWidgets: DashboardWidgetConfig[];
  notifications: AdminNotification[];
  auditLogs: AuditLogEntry[];
  securitySettings: {
    sessionHours: number;
    requireStrongPasswords: boolean;
    notifyOnNewOrder: boolean;
    notifyOnLowStock: boolean;
    notifyOnReview: boolean;
  };
  counters: {
    orderNumber: number;
    reservationCode: number;
  };
}

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const SEED_STORE_PATH = path.resolve(process.cwd(), 'data', 'store.json');
const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'qingci-data')
  : path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function isoDaysAgo(daysAgo: number, hour = 19, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dateDaysFromNow(daysDelta: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysDelta);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createInitialStore(): StoreSchema {
  const now = new Date().toISOString();

  const categories: Category[] = [
    {
      id: 'cat-starters',
      slug: 'signature-starters',
      name: 'Signature Starters',
      chineseName: '凉品前菜',
      description: 'Cold-cured botanicals, delicate pickles, and crisp architectural small plates.',
      sortOrder: 1,
      imageUrl: IMG_HERO,
      visualTone: '#2C5E4F',
    },
    {
      id: 'cat-soups',
      slug: 'traditional-soups',
      name: 'Traditional Soups',
      chineseName: '古法炖汤',
      description: 'Double-boiled mineral broths infused slowly in hand-thrown clay vessels.',
      sortOrder: 2,
      imageUrl: IMG_XLB,
      visualTone: '#55603E',
    },
    {
      id: 'cat-dumplings',
      slug: 'handmade-dumplings',
      name: 'Handmade Dumplings',
      chineseName: '手工点心',
      description: 'Eighteen-fold soup dumplings and pleated silk-skin parcels steamed to order.',
      sortOrder: 3,
      imageUrl: IMG_XLB,
      visualTone: '#6E5B49',
    },
    {
      id: 'cat-noodles',
      slug: 'wok-fried-noodles',
      name: 'Wok-Fried Noodles',
      chineseName: '锅气面点',
      description: 'Hand-pulled ribbons kissed by cast-iron flame and aged dark soy emulsions.',
      sortOrder: 4,
      imageUrl: IMG_NOODLES,
      visualTone: '#B4532A',
    },
    {
      id: 'cat-fried-rice',
      slug: 'signature-fried-rice',
      name: 'Signature Fried Rice',
      chineseName: '金粒炒饭',
      description: 'Dry-aged Wuchang jasmine rice tossed over roaring heat until every grain sings.',
      sortOrder: 5,
      imageUrl: IMG_NOODLES,
      visualTone: '#C28426',
    },
    {
      id: 'cat-chicken',
      slug: 'chinese-chicken',
      name: 'Chinese Chicken',
      chineseName: '珍禽美馔',
      description: 'Free-range poultry lacquered with mountain honey, Shaoxing wine, and white tea.',
      sortOrder: 6,
      imageUrl: IMG_HERO,
      visualTone: '#8C4D33',
    },
    {
      id: 'cat-beef',
      slug: 'premium-beef',
      name: 'Premium Beef',
      chineseName: '御品和牛',
      description: 'Marbled cuts married with fermented black beans, green Sichuan peppercorn, and smoke.',
      sortOrder: 7,
      imageUrl: IMG_MAPO,
      visualTone: '#7E3F52',
    },
    {
      id: 'cat-seafood',
      slug: 'seafood-selection',
      name: 'Seafood Selection',
      chineseName: '江海鲜肴',
      description: 'Line-caught coastal delicacies steamed gently with ginger oil and vintage rice wine.',
      sortOrder: 8,
      imageUrl: IMG_HERO,
      visualTone: '#2E6F5E',
    },
    {
      id: 'cat-vegetarian',
      slug: 'vegetarian-collection',
      name: 'Vegetarian Collection',
      chineseName: '山野素韵',
      description: 'Foraged mountain fungi, stone-ground silken tofu, and seasonal heirloom greens.',
      sortOrder: 9,
      imageUrl: IMG_NOODLES,
      visualTone: '#4F635B',
    },
    {
      id: 'cat-chef',
      slug: 'chefs-signature',
      name: "Chef's Signature",
      chineseName: '主厨典藏',
      description: 'Limited-service heirloom compositions led by Executive Chef Lin Wei.',
      sortOrder: 10,
      imageUrl: IMG_CHEF,
      visualTone: '#A37B46',
    },
    {
      id: 'cat-desserts',
      slug: 'desserts',
      name: 'Desserts',
      chineseName: '雅韵甜品',
      description: 'Low-sugar botanical finales with osmanthus jelly, roasted oolong, and black sesame.',
      sortOrder: 11,
      imageUrl: IMG_INTERIOR,
      visualTone: '#8D6E63',
    },
    {
      id: 'cat-beverages',
      slug: 'beverages',
      name: 'Beverages',
      chineseName: '茗茶佳酿',
      description: 'Single-origin high-mountain oolongs, cold-brewed infusions, and house zero-proof elixirs.',
      sortOrder: 12,
      imageUrl: IMG_INTERIOR,
      visualTone: '#3B5249',
    },
  ];

  const dishes: Dish[] = [
    {
      id: 'dish-peking-duck',
      slug: 'lacquered-peking-duck',
      categoryId: 'cat-chef',
      name: 'Lacquered Heritage Duck',
      chineseName: '青瓷果木烤鸭',
      description: '48-hour air-dried duck glazed with jujube honey and sliced tableside over charred cedar.',
      longDescription:
        'Hung in our cedar drying vault for two full days, basted with aged maltose and red jujube reduction, then roasted slowly over orchard applewood until the skin shatters like glazed porcelain. Served with warm lotus pancakes, young scallions, and house-fermented sweet bean.',
      price: 68,
      discountPrice: null,
      imageUrl: IMG_HERO,
      galleryAccent: '#2C5E4F',
      ingredients: ['Heritage duck', 'Jujube honey', 'Chinkiang vinegar', 'Lotus pancakes', 'Pickled plum', 'Heirloom scallion'],
      dietaryTags: ['Dairy-Free'],
      spiceLevel: 0,
      customizations: [
        {
          id: 'size',
          name: 'Portion',
          required: true,
          choices: [
            { id: 'half', label: 'Half Bird (2 guests)', priceDelta: 0 },
            { id: 'whole', label: 'Whole Bird (4 guests)', priceDelta: 56 },
          ],
        },
        {
          id: 'accompaniment',
          name: 'Extra Service',
          required: false,
          choices: [
            { id: 'none', label: 'Classic Service', priceDelta: 0 },
            { id: 'caviar', label: 'Osetra Caviar Supplement', priceDelta: 34 },
            { id: 'pancakes', label: 'Additional Pancake Basket', priceDelta: 8 },
          ],
        },
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 28,
      calories: 780,
      servingNote: 'Carved in two courses upon request',
      createdAt: isoDaysAgo(45),
      updatedAt: now,
    },
    {
      id: 'dish-xlb-crab',
      slug: 'crab-roe-xiao-long-bao',
      categoryId: 'cat-dumplings',
      name: 'Crab Roe Xiao Long Bao',
      chineseName: '蟹粉小笼包',
      description: 'Six 18-fold translucent soup dumplings brimming with golden hairy crab broth.',
      longDescription:
        'Each parcel is hand-rolled to a paper-thin 4.5-gram wrapper and folded eighteen times around Berkshire pork, sweet blue crab roe, and twelve-hour ginger consommé. Served steaming in woven bamboo with aged Chinkiang vinegar and slivered young ginger.',
      price: 24,
      discountPrice: 21,
      imageUrl: IMG_XLB,
      galleryAccent: '#6E5B49',
      ingredients: ['Berkshire pork', 'Sweet crab roe', 'Ginger thread', 'Chinkiang vinegar', 'Unbleached pastry flour'],
      dietaryTags: ['Contains Shellfish', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [
        {
          id: 'count',
          name: 'Steamer Size',
          required: true,
          choices: [
            { id: 'six', label: '6 Pieces', priceDelta: 0 },
            { id: 'nine', label: '9 Pieces', priceDelta: 10 },
          ],
        },
        {
          id: 'dip',
          name: 'Vinegar Pairing',
          required: false,
          choices: [
            { id: 'classic', label: 'Aged Black Vinegar & Ginger', priceDelta: 0 },
            { id: 'chili', label: 'Smoked Chili Oil Supplement', priceDelta: 2 },
          ],
        },
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 14,
      calories: 410,
      servingNote: 'Allow 45 seconds before first bite',
      createdAt: isoDaysAgo(40),
      updatedAt: now,
    },
    {
      id: 'dish-wagyu-mapo',
      slug: 'wagyu-mapo-tofu',
      categoryId: 'cat-beef',
      name: 'A5 Wagyu Mapo Tofu',
      chineseName: '和牛麻婆豆腐',
      description: 'Hand-set silken tofu braised with dry-aged Wagyu, three-year Pixian bean paste, and numbing red peppercorn.',
      longDescription:
        'Our signature homage to Chengdu balances velvety custardy tofu against finely diced seared A5 Wagyu, fermented Pixian doubanjiang aged in earthenware crocks, and cold-pressed Hanyuan red Sichuan peppercorn oil for a lingering citrus-floral warmth.',
      price: 38,
      discountPrice: null,
      imageUrl: IMG_MAPO,
      galleryAccent: '#7E3F52',
      ingredients: ['A5 Wagyu beef', 'House silken tofu', 'Aged Pixian doubanjiang', 'Sichuan peppercorn', 'Leek greens'],
      dietaryTags: ['Dairy-Free'],
      spiceLevel: 2,
      customizations: [
        {
          id: 'spice',
          name: 'Heat Level',
          required: true,
          choices: [
            { id: 'mild', label: 'Gentle Warmth', priceDelta: 0 },
            { id: 'medium', label: 'Classic Chengdu', priceDelta: 0 },
            { id: 'fiery', label: 'Extra Mala Numbing', priceDelta: 1 },
          ],
        },
        {
          id: 'rice',
          name: 'Add Rice',
          required: false,
          choices: [
            { id: 'none', label: 'No Rice', priceDelta: 0 },
            { id: 'wuchang', label: 'Steamed Wuchang Rice', priceDelta: 5 },
          ],
        },
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 16,
      calories: 620,
      servingNote: 'Served bubbling in fired stoneware',
      createdAt: isoDaysAgo(40),
      updatedAt: now,
    },
    {
      id: 'dish-sesame-noodles',
      slug: 'wok-seared-dan-dan-noodles',
      categoryId: 'cat-noodles',
      name: 'Charred Scallion Sesame Noodles',
      chineseName: '焦葱黑麻手擀面',
      description: 'Hand-pulled alkaline noodles tossed in toasted sesame chili emulsion with blistered baby bok choy.',
      longDescription:
        'Pulled daily from stone-milled winter wheat and dropped over a roaring carbon-steel wok for subtle smoke. Dressed in roasted white sesame paste, crispy golden garlic chips, sweet soy reduction, and blistered heirloom baby bok choy.',
      price: 22,
      discountPrice: null,
      imageUrl: IMG_NOODLES,
      galleryAccent: '#B4532A',
      ingredients: ['Hand-pulled wheat noodles', 'Roasted sesame paste', 'Baby bok choy', 'Garlic crisps', 'Black soy glaze'],
      dietaryTags: ['Vegetarian', 'Vegan', 'Dairy-Free', 'Contains Nuts'],
      spiceLevel: 1,
      customizations: [
        {
          id: 'protein',
          name: 'Add Topping',
          required: false,
          choices: [
            { id: 'veg', label: 'Keep Botanical (Vegan)', priceDelta: 0 },
            { id: 'pork', label: 'Crisp Heritage Pork', priceDelta: 6 },
            { id: 'egg', label: 'Soy-Cured Ajitama Egg', priceDelta: 4 },
          ],
        },
        {
          id: 'spice',
          name: 'Chili Crisp',
          required: true,
          choices: [
            { id: 'mild', label: 'Lightly Dressed', priceDelta: 0 },
            { id: 'medium', label: 'House Chili Oil', priceDelta: 0 },
          ],
        },
      ],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 12,
      calories: 540,
      servingNote: 'Toss immediately while glossy',
      createdAt: isoDaysAgo(38),
      updatedAt: now,
    },
    {
      id: 'dish-emerald-cucumber',
      slug: 'smashed-emerald-cucumber',
      categoryId: 'cat-starters',
      name: 'Emerald Persian Cucumber',
      chineseName: '青玉拍黄瓜',
      description: 'Crisp ribboned cucumbers dressed in white soy, toasted perilla oil, and aged rice vinegar.',
      longDescription:
        'Chilled Persian cucumbers lightly smashed for bright crunch, marinated in white balsamic rice vinegar, green garlic confit, and aromatic cold-pressed perilla seed oil.',
      price: 14,
      discountPrice: null,
      imageUrl: IMG_HERO,
      galleryAccent: '#2C5E4F',
      ingredients: ['Persian cucumber', 'Perilla oil', 'White soy', 'Aged rice vinegar', 'Sesame'],
      dietaryTags: ['Vegetarian', 'Vegan', 'Dairy-Free'],
      spiceLevel: 1,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: true,
      prepMinutes: 6,
      calories: 140,
      servingNote: 'Served chilled',
      createdAt: isoDaysAgo(35),
      updatedAt: now,
    },
    {
      id: 'dish-drunken-abalone',
      slug: 'shaoxing-drunken-abalone',
      categoryId: 'cat-starters',
      name: 'Aged Shaoxing Abalone',
      chineseName: '花雕冰镇鲍鱼',
      description: 'Tender steamed abalone steeped overnight in 12-year yellow rice wine and white lotus petals.',
      longDescription:
        'Poached gently to retain oceanic sweetness, then rested in an aromatic cold infusion of vintage Shaoxing wine, rock sugar, tangerine peel, and chrysanthemum.',
      price: 29,
      discountPrice: null,
      imageUrl: IMG_XLB,
      galleryAccent: '#2E6F5E',
      ingredients: ['Pacific abalone', '12-year Shaoxing wine', 'Aged tangerine peel', 'Chrysanthemum'],
      dietaryTags: ['Contains Shellfish', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 8,
      calories: 210,
      servingNote: 'Chilled porcelain presentation',
      createdAt: isoDaysAgo(35),
      updatedAt: now,
    },
    {
      id: 'dish-matsutake-broth',
      slug: 'double-boiled-matsutake-soup',
      categoryId: 'cat-soups',
      name: 'Double-Boiled Matsutake Consommé',
      chineseName: '松茸清炖竹荪汤',
      description: 'Crystal-clear eight-hour capon broth poured tableside over wild pine mushrooms and bamboo pith.',
      longDescription:
        'Slow-steamed in sealed celadon teapots to trap every fragrant volatile oil of wild Yunnan matsutake, delicate bamboo pith, and sweet wolfberry.',
      price: 26,
      discountPrice: null,
      imageUrl: IMG_XLB,
      galleryAccent: '#55603E',
      ingredients: ['Wild matsutake', 'Bamboo pith', 'Heritage capon broth', 'Goji berry', 'Young ginger'],
      dietaryTags: ['Gluten-Free', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [
        {
          id: 'style',
          name: 'Broth Base',
          required: true,
          choices: [
            { id: 'capon', label: 'Golden Capon Consommé', priceDelta: 0 },
            { id: 'veg', label: 'Roasted Kelp & Mushroom (Vegan)', priceDelta: 0 },
          ],
        },
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 10,
      calories: 180,
      servingNote: 'Poured from individual clay teapot',
      createdAt: isoDaysAgo(32),
      updatedAt: now,
    },
    {
      id: 'dish-hot-sour',
      slug: 'black-vinegar-wild-mushroom-soup',
      categoryId: 'cat-soups',
      name: 'Smoked Black Vinegar Soup',
      chineseName: '陈醋野菌酸辣羹',
      description: 'A silkier, balanced take on classic hot-and-sour with wood ear, lily buds, and white pepper.',
      longDescription:
        'Crafted with ten-year aged Shanxi vinegar, freshly cracked Sarawak white pepper, heirloom silken tofu ribbons, and golden shiitake julienne.',
      price: 18,
      discountPrice: null,
      imageUrl: IMG_MAPO,
      galleryAccent: '#8C4D33',
      ingredients: ['Shanxi aged vinegar', 'Wood ear mushroom', 'Silken tofu', 'Sarawak white pepper', 'Lily buds'],
      dietaryTags: ['Vegetarian', 'Dairy-Free'],
      spiceLevel: 2,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 10,
      calories: 220,
      servingNote: 'Serves 1–2',
      createdAt: isoDaysAgo(32),
      updatedAt: now,
    },
    {
      id: 'dish-truffle-har-gow',
      slug: 'black-truffle-har-gow',
      categoryId: 'cat-dumplings',
      name: 'Black Truffle Crystal Har Gow',
      chineseName: '黑松露水晶虾饺',
      description: 'Four pleated crystal-skin dumplings folded with sweet wild tiger prawn and winter truffle.',
      longDescription:
        'Steamed in translucent wheat-starch pastry until pearlescent, filled with hand-chopped wild shrimp, crisp winter bamboo shoot, and aromatic black truffle butter.',
      price: 22,
      discountPrice: null,
      imageUrl: IMG_XLB,
      galleryAccent: '#6E5B49',
      ingredients: ['Wild tiger prawn', 'Winter black truffle', 'Bamboo shoot', 'Wheat starch wrapper'],
      dietaryTags: ['Contains Shellfish'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 12,
      calories: 290,
      servingNote: 'Steamed to order',
      createdAt: isoDaysAgo(30),
      updatedAt: now,
    },
    {
      id: 'dish-scallion-wonton',
      slug: 'chili-oil-prawn-wontons',
      categoryId: 'cat-dumplings',
      name: 'Red Oil Heritage Wontons',
      chineseName: '红油鲜虾抄手',
      description: 'Silky folded wontons resting in fragrant sweet soy, toasted peanut, and aromatic chili oil.',
      longDescription:
        'Thin handmade wrappers embrace Berkshire pork and sweet shrimp, glossed with house-steeped star anise chili oil and aged black vinegar.',
      price: 19,
      discountPrice: null,
      imageUrl: IMG_MAPO,
      galleryAccent: '#B4532A',
      ingredients: ['Heritage pork', 'Wild shrimp', 'House chili oil', 'Sweet dark soy', 'Cilantro'],
      dietaryTags: ['Contains Shellfish', 'Contains Nuts', 'Dairy-Free'],
      spiceLevel: 2,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 11,
      calories: 380,
      servingNote: '6 pieces per bowl',
      createdAt: isoDaysAgo(30),
      updatedAt: now,
    },
    {
      id: 'dish-lobster-efu',
      slug: 'ginger-scallion-lobster-noodles',
      categoryId: 'cat-noodles',
      name: 'Ginger-Scallion Lobster Yi Mein',
      chineseName: '姜葱龙虾伊面',
      description: 'Braised golden egg noodles cradling sweet butter-poached lobster tail and charred ginger.',
      longDescription:
        'Bouncy braised yi mein noodles soak up rich crustacean jus perfumed with young yellow chives, ginger oil, and Shaoxing reduction.',
      price: 46,
      discountPrice: null,
      imageUrl: IMG_NOODLES,
      galleryAccent: '#B4532A',
      ingredients: ['Maine lobster tail', 'Yi mein egg noodles', 'Yellow chives', 'Ginger', 'Shaoxing wine'],
      dietaryTags: ['Contains Shellfish'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 20,
      calories: 690,
      servingNote: 'Ideal for sharing',
      createdAt: isoDaysAgo(28),
      updatedAt: now,
    },
    {
      id: 'dish-golden-fried-rice',
      slug: 'golden-egg-wuchang-fried-rice',
      categoryId: 'cat-fried-rice',
      name: 'Imperial Golden Wuchang Rice',
      chineseName: '翡翠金粒炒饭',
      description: 'Each jasmine grain lacquered in pasture-raised egg yolk with sweet jade scallop and crisp ginger.',
      longDescription:
        'Using single-harvest Wuchang rice lightly dried overnight, stir-fried at peak wok-hei heat with golden yolk emulsion, seared Hokkaido scallop, and fragrant scallion ash.',
      price: 28,
      discountPrice: 25,
      imageUrl: IMG_NOODLES,
      galleryAccent: '#C28426',
      ingredients: ['Wuchang jasmine rice', 'Pasture egg yolk', 'Hokkaido scallop', 'Crisp ginger', 'Chive'],
      dietaryTags: ['Contains Shellfish', 'Gluten-Free', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [
        {
          id: 'addon',
          name: 'Enhancement',
          required: false,
          choices: [
            { id: 'classic', label: 'Classic Scallop', priceDelta: 0 },
            { id: 'crab', label: 'Extra Blue Crab Meat', priceDelta: 12 },
          ],
        },
      ],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 14,
      calories: 560,
      servingNote: 'High-flame cast-iron finish',
      createdAt: isoDaysAgo(26),
      updatedAt: now,
    },
    {
      id: 'dish-black-garlic-rice',
      slug: 'black-garlic-mushroom-fried-rice',
      categoryId: 'cat-fried-rice',
      name: 'Aged Black Garlic Fried Rice',
      chineseName: '黑蒜野菌炒饭',
      description: 'Smoky wok-tossed rice with fermented black garlic, maitake mushrooms, and crisp pine nuts.',
      longDescription:
        'Deeply savory and completely plant-based, combining slow-fermented sweet black garlic paste with crispy roasted maitake clusters and toasted pine nuts.',
      price: 22,
      discountPrice: null,
      imageUrl: IMG_NOODLES,
      galleryAccent: '#55603E',
      ingredients: ['Wuchang rice', 'Black garlic', 'Maitake mushroom', 'Pine nuts', 'Tamari'],
      dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Contains Nuts'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 12,
      calories: 480,
      servingNote: 'Gluten-free certified tamari',
      createdAt: isoDaysAgo(25),
      updatedAt: now,
    },
    {
      id: 'dish-tea-chicken',
      slug: 'longjing-tea-smoked-chicken',
      categoryId: 'cat-chicken',
      name: 'Longjing Tea-Smoked Chicken',
      chineseName: '龙井烟熏童子鸡',
      description: 'Half heritage chicken cold-smoked over West Lake green tea leaves and camphor wood.',
      longDescription:
        'Brined for twenty-four hours in star anise and white peppercorn, gently steamed, then smoked under a glass cloche with roasted Dragon Well tea and toasted brown rice.',
      price: 34,
      discountPrice: null,
      imageUrl: IMG_HERO,
      galleryAccent: '#8C4D33',
      ingredients: ['Free-range chicken', 'Longjing green tea', 'Sichuan salt', 'Star anise', 'Ginger scallion sauce'],
      dietaryTags: ['Gluten-Free', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 18,
      calories: 610,
      servingNote: 'Accompanied by smoked sea salt',
      createdAt: isoDaysAgo(24),
      updatedAt: now,
    },
    {
      id: 'dish-chongqing-chicken',
      slug: 'crispy-chongqing-mala-chicken',
      categoryId: 'cat-chicken',
      name: 'Chongqing Aromatic Chili Chicken',
      chineseName: '歌乐山辣子鸡',
      description: 'Crisp organic chicken thighs tossed in heirloom dried chilies, toasted sesame, and sweet basil.',
      longDescription:
        'A refined expression of the beloved Sichuan classic — crackling boneless chicken buried in mild-to-hot toasted Erjingtiao chilies and fragrant green peppercorns.',
      price: 27,
      discountPrice: null,
      imageUrl: IMG_MAPO,
      galleryAccent: '#B4532A',
      ingredients: ['Organic chicken thigh', 'Erjingtiao dried chili', 'Green Sichuan peppercorn', 'Thai basil', 'Sesame'],
      dietaryTags: ['Dairy-Free'],
      spiceLevel: 3,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 15,
      calories: 640,
      servingNote: 'Aromatic bold spice profile',
      createdAt: isoDaysAgo(24),
      updatedAt: now,
    },
    {
      id: 'dish-short-rib',
      slug: 'black-vinegar-glazed-short-rib',
      categoryId: 'cat-beef',
      name: 'Aged Vinegar Charred Short Rib',
      chineseName: '陈醋焦香牛小排',
      description: 'Twelve-hour braised prime short rib caramelized in pomegranate molasses and Chinkiang glaze.',
      longDescription:
        'Fork-tender bone-in short rib glazed repeatedly over open charcoal until deep mahogany, resting atop charred pearl onions and pickled lotus root.',
      price: 54,
      discountPrice: null,
      imageUrl: IMG_MAPO,
      galleryAccent: '#7E3F52',
      ingredients: ['Prime beef short rib', 'Chinkiang black vinegar', 'Lotus root', 'Pearl onion', 'Star anise'],
      dietaryTags: ['Dairy-Free'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 22,
      calories: 820,
      servingNote: 'Recommended with Wuchang rice',
      createdAt: isoDaysAgo(22),
      updatedAt: now,
    },
    {
      id: 'dish-sea-bass',
      slug: 'steamed-wild-sea-bass',
      categoryId: 'cat-seafood',
      name: 'Steamed Wild Sea Bass',
      chineseName: '清蒸野生海鲈',
      description: 'Delicate white fillet dressed in sizzling scallion oil, sweet soy, and golden julienned ginger.',
      longDescription:
        'Line-caught sea bass gently steamed to silky flake, finished tableside with smoking peanut oil poured over tender scallion curls and aged house fish soy.',
      price: 42,
      discountPrice: null,
      imageUrl: IMG_HERO,
      galleryAccent: '#2E6F5E',
      ingredients: ['Wild sea bass', 'Aged sweet soy', 'Young ginger', 'Spring scallion', 'Coriander'],
      dietaryTags: ['Gluten-Free', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 18,
      calories: 430,
      servingNote: 'Table-finished aromatic oil',
      createdAt: isoDaysAgo(20),
      updatedAt: now,
    },
    {
      id: 'dish-typhoon-prawns',
      slug: 'typhoon-shelter-tiger-prawns',
      categoryId: 'cat-seafood',
      name: 'Typhoon Shelter Tiger Prawns',
      chineseName: '避风塘黑虎虾',
      description: 'Crisp jumbo prawns buried in golden fried garlic crumbs, fermented black beans, and sea salt.',
      longDescription:
        'Inspired by Hong Kong harbor kitchens, featuring flaky golden garlic crisp, delicate red chili curls, and springy sweet wild prawns.',
      price: 36,
      discountPrice: null,
      imageUrl: IMG_NOODLES,
      galleryAccent: '#C28426',
      ingredients: ['Wild black tiger prawns', 'Crispy garlic', 'Fermented black bean', 'Red chili', 'Scallion'],
      dietaryTags: ['Contains Shellfish', 'Dairy-Free'],
      spiceLevel: 1,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 15,
      calories: 510,
      servingNote: 'Served shell-on for flavor',
      createdAt: isoDaysAgo(20),
      updatedAt: now,
    },
    {
      id: 'dish-braised-eggplant',
      slug: 'miso-yu-xiang-eggplant',
      categoryId: 'cat-vegetarian',
      name: 'Claypot Yu-Xiang Eggplant',
      chineseName: '鱼香砂锅茄子',
      description: 'Velvety Japanese eggplant lacquered with pickled chili garlic sauce, wood ear, and crisp basil.',
      longDescription:
        'Flash-seared until tender inside and caramelized outside, braised briefly in tangy-sweet pickled chili emulsion and finished with fresh purple basil.',
      price: 20,
      discountPrice: null,
      imageUrl: IMG_MAPO,
      galleryAccent: '#4F635B',
      ingredients: ['Japanese eggplant', 'Pickled red chili', 'Wood ear mushroom', 'Garlic', 'Purple basil'],
      dietaryTags: ['Vegetarian', 'Vegan', 'Dairy-Free'],
      spiceLevel: 2,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 13,
      calories: 320,
      servingNote: 'Served in heated clay vessel',
      createdAt: isoDaysAgo(18),
      updatedAt: now,
    },
    {
      id: 'dish-charred-gai-lan',
      slug: 'charred-gai-lan-mushroom-jus',
      categoryId: 'cat-vegetarian',
      name: 'Charred Gai Lan & Shiitake Jus',
      chineseName: '炭烤芥兰素蚝油',
      description: 'Crisp Chinese broccoli kissed by high flame with roasted shiitake velvet reduction.',
      longDescription:
        'Blanched briefly and blistered over hot iron to preserve jade snap, finished with slow-reduced mushroom oyster sauce and golden shallots.',
      price: 16,
      discountPrice: null,
      imageUrl: IMG_NOODLES,
      galleryAccent: '#2C5E4F',
      ingredients: ['Organic gai lan', 'Shiitake mushroom reduction', 'Crispy shallot', 'Garlic oil'],
      dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: true,
      prepMinutes: 9,
      calories: 165,
      servingNote: 'Seasonal local farm harvest',
      createdAt: isoDaysAgo(18),
      updatedAt: now,
    },
    {
      id: 'dish-osmanthus-jelly',
      slug: 'osmanthus-pear-panna-cotta',
      categoryId: 'cat-desserts',
      name: 'Osmanthus & Poached Pear Silk',
      chineseName: '桂花雪梨凝露',
      description: 'Delicate almond milk curd crowned with translucent honey-osmanthus jelly and crisp pear.',
      longDescription:
        'Stone-ground apricot kernel custard with barely-there sweetness, layered with golden autumn osmanthus blossoms suspended in chilled spring water gel.',
      price: 15,
      discountPrice: null,
      imageUrl: IMG_INTERIOR,
      galleryAccent: '#A37B46',
      ingredients: ['Apricot kernel milk', 'Golden osmanthus blossom', 'Asian pear', 'Raw mountain honey'],
      dietaryTags: ['Vegetarian', 'Gluten-Free', 'Contains Nuts'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 5,
      calories: 240,
      servingNote: 'Chilled porcelain coupe',
      createdAt: isoDaysAgo(15),
      updatedAt: now,
    },
    {
      id: 'dish-sesame-mille',
      slug: 'roasted-black-sesame-tart',
      categoryId: 'cat-desserts',
      name: 'Roasted Black Sesame & Oolong Tart',
      chineseName: '黑芝麻乌龙茶塔',
      description: 'Dark stone-milled sesame ganache folded with smoked Da Hong Pao cream and sea salt.',
      longDescription:
        'Intensely nutty roasted black sesame custard inside a crisp buckwheat cocoa shell, paired with lightly whipped charcoal-roasted oolong cream.',
      price: 16,
      discountPrice: null,
      imageUrl: IMG_INTERIOR,
      galleryAccent: '#3B5249',
      ingredients: ['Black sesame paste', 'Da Hong Pao oolong', 'Buckwheat shell', 'Sea salt'],
      dietaryTags: ['Vegetarian'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 5,
      calories: 310,
      servingNote: 'Served with roasted barley crisp',
      createdAt: isoDaysAgo(15),
      updatedAt: now,
    },
    {
      id: 'dish-alishan-oolong',
      slug: 'alishan-high-mountain-oolong',
      categoryId: 'cat-beverages',
      name: 'Alishan High-Mountain Oolong',
      chineseName: '阿里山清香乌龙',
      description: 'Whole-leaf spring harvest brewed gongfu style with orchid aromatics and creamy finish.',
      longDescription:
        'Sourced from 1,400-meter mist-shrouded gardens, steeped in handmade Yixing-inspired celadon vessels for three fragrant infusions.',
      price: 12,
      discountPrice: null,
      imageUrl: IMG_INTERIOR,
      galleryAccent: '#2C5E4F',
      ingredients: ['Single-origin Alishan tea leaves', 'Filtered spring water'],
      dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [
        {
          id: 'temp',
          name: 'Service',
          required: true,
          choices: [
            { id: 'hot', label: 'Hot Gongfu Pot', priceDelta: 0 },
            { id: 'cold', label: '24-Hour Cold Brew Carafe', priceDelta: 2 },
          ],
        },
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 5,
      calories: 0,
      servingNote: 'Includes three complimentary steeps',
      createdAt: isoDaysAgo(12),
      updatedAt: now,
    },
    {
      id: 'dish-plum-elixir',
      slug: 'smoked-plum-yuzu-elixir',
      categoryId: 'cat-beverages',
      name: 'Smoked Plum & Yuzu Tonic',
      chineseName: '乌梅柚子气泡饮',
      description: 'Zero-proof botanical spritz of house-brewed smoked plum tea, fresh yuzu, and tonic.',
      longDescription:
        'A modern interpretation of traditional Beijing suanmeitang crafted with dried dark plum, hawthorn berry, pressed yuzu juice, and fine mineral bubbles.',
      price: 11,
      discountPrice: null,
      imageUrl: IMG_HERO,
      galleryAccent: '#7E3F52',
      ingredients: ['Smoked dark plum', 'Hawthorn berry', 'Fresh yuzu', 'Osmanthus', 'Mineral soda'],
      dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free'],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: true,
      prepMinutes: 4,
      calories: 95,
      servingNote: 'Zero-proof house elixir',
      createdAt: isoDaysAgo(12),
      updatedAt: now,
    },
  ];

  const tables: DiningTable[] = [
    { id: 'tbl-c1', label: 'C1', zone: 'Courtyard', capacity: 2, minGuests: 1, isActive: true },
    { id: 'tbl-c2', label: 'C2', zone: 'Courtyard', capacity: 4, minGuests: 2, isActive: true },
    { id: 'tbl-c3', label: 'C3', zone: 'Courtyard', capacity: 4, minGuests: 2, isActive: true },
    { id: 'tbl-m1', label: 'M1', zone: 'Main Hall', capacity: 2, minGuests: 1, isActive: true },
    { id: 'tbl-m2', label: 'M2', zone: 'Main Hall', capacity: 4, minGuests: 2, isActive: true },
    { id: 'tbl-m3', label: 'M3', zone: 'Main Hall', capacity: 6, minGuests: 3, isActive: true },
    { id: 'tbl-m4', label: 'M4', zone: 'Main Hall', capacity: 6, minGuests: 3, isActive: true },
    { id: 'tbl-k1', label: 'K1', zone: 'Counter', capacity: 2, minGuests: 1, isActive: true },
    { id: 'tbl-p1', label: 'Celadon Suite', zone: 'Private Room', capacity: 8, minGuests: 4, isActive: true },
    { id: 'tbl-p2', label: 'Pine Pavilion', zone: 'Private Room', capacity: 10, minGuests: 6, isActive: true },
  ];

  const users: StoredUser[] = [
    {
      id: 'usr-demo-1',
      name: 'Mei-Ling Zhou',
      email: 'meiling.zhou@example.com',
      phone: '+1 (415) 555-0142',
      role: 'customer',
      favoriteDishIds: ['dish-peking-duck', 'dish-xlb-crab'],
      savedAddresses: [
        {
          id: 'addr-1',
          label: 'Home',
          street: '820 Jackson St, Apt 6B',
          city: 'San Francisco, CA',
          postalCode: '94133',
          instructions: 'Leave with concierge',
        },
      ],
      createdAt: isoDaysAgo(62),
      lastOrderAt: isoDaysAgo(1, 19, 15),
      active: true,
      passwordHash: '',
      passwordSalt: '',
    },
    {
      id: 'usr-demo-2',
      name: 'Julian Vance',
      email: 'julian.vance@example.com',
      phone: '+1 (415) 555-0188',
      role: 'customer',
      favoriteDishIds: ['dish-wagyu-mapo', 'dish-short-rib'],
      savedAddresses: [
        {
          id: 'addr-2',
          label: 'Studio',
          street: '410 Pacific Ave, Floor 3',
          city: 'San Francisco, CA',
          postalCode: '94133',
        },
      ],
      createdAt: isoDaysAgo(48),
      lastOrderAt: isoDaysAgo(2, 20, 10),
      active: true,
      passwordHash: '',
      passwordSalt: '',
    },
    {
      id: 'usr-demo-3',
      name: 'Sora Takahashi',
      email: 'sora.t@example.com',
      phone: '+1 (415) 555-0129',
      role: 'customer',
      favoriteDishIds: ['dish-matsutake-broth', 'dish-alishan-oolong'],
      savedAddresses: [],
      createdAt: isoDaysAgo(30),
      lastOrderAt: isoDaysAgo(4, 13, 25),
      active: true,
      passwordHash: '',
      passwordSalt: '',
    },
  ];

  const sampleOrdersSeed: {
    daysAgo: number;
    hour: number;
    minute: number;
    customerName: string;
    email: string;
    phone: string;
    userId: string | null;
    fulfillment: 'delivery' | 'pickup';
    status: Order['status'];
    dishIds: { id: string; qty: number }[];
    method: Order['payment']['method'];
  }[] = [
    { daysAgo: 0, hour: 12, minute: 15, customerName: 'Mei-Ling Zhou', email: 'meiling.zhou@example.com', phone: '+1 (415) 555-0142', userId: 'usr-demo-1', fulfillment: 'delivery', status: 'preparing', dishIds: [{ id: 'dish-xlb-crab', qty: 2 }, { id: 'dish-sesame-noodles', qty: 1 }, { id: 'dish-plum-elixir', qty: 2 }], method: 'card' },
    { daysAgo: 0, hour: 13, minute: 40, customerName: 'Daniel Park', email: 'd.park@example.com', phone: '+1 (415) 555-0191', userId: null, fulfillment: 'pickup', status: 'pending', dishIds: [{ id: 'dish-wagyu-mapo', qty: 1 }, { id: 'dish-golden-fried-rice', qty: 1 }], method: 'apple_pay' },
    { daysAgo: 1, hour: 19, minute: 20, customerName: 'Clara Sterling', email: 'clara@example.com', phone: '+1 (415) 555-0166', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-peking-duck', qty: 1 }, { id: 'dish-matsutake-broth', qty: 2 }, { id: 'dish-osmanthus-jelly', qty: 2 }], method: 'card' },
    { daysAgo: 1, hour: 20, minute: 15, customerName: 'Julian Vance', email: 'julian.vance@example.com', phone: '+1 (415) 555-0188', userId: 'usr-demo-2', fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-short-rib', qty: 1 }, { id: 'dish-chongqing-chicken', qty: 1 }, { id: 'dish-charred-gai-lan', qty: 1 }], method: 'card' },
    { daysAgo: 2, hour: 18, minute: 50, customerName: 'Hannah Chen', email: 'hannah.c@example.com', phone: '+1 (415) 555-0174', userId: null, fulfillment: 'pickup', status: 'completed', dishIds: [{ id: 'dish-sea-bass', qty: 1 }, { id: 'dish-truffle-har-gow', qty: 2 }, { id: 'dish-alishan-oolong', qty: 2 }], method: 'card' },
    { daysAgo: 2, hour: 21, minute: 5, customerName: 'Marcus Wright', email: 'marcus.w@example.com', phone: '+1 (415) 555-0133', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-typhoon-prawns', qty: 1 }, { id: 'dish-scallion-wonton', qty: 2 }, { id: 'dish-sesame-mille', qty: 1 }], method: 'apple_pay' },
    { daysAgo: 3, hour: 19, minute: 10, customerName: 'Sora Takahashi', email: 'sora.t@example.com', phone: '+1 (415) 555-0129', userId: 'usr-demo-3', fulfillment: 'pickup', status: 'completed', dishIds: [{ id: 'dish-peking-duck', qty: 1 }, { id: 'dish-emerald-cucumber', qty: 1 }, { id: 'dish-alishan-oolong', qty: 1 }], method: 'card' },
    { daysAgo: 4, hour: 13, minute: 25, customerName: 'Arthur Lim', email: 'arthur.lim@example.com', phone: '+1 (415) 555-0118', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-lobster-efu', qty: 1 }, { id: 'dish-xlb-crab', qty: 2 }], method: 'card' },
    { daysAgo: 5, hour: 19, minute: 45, customerName: 'Nadia Patel', email: 'nadia.p@example.com', phone: '+1 (415) 555-0155', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-braised-eggplant', qty: 2 }, { id: 'dish-black-garlic-rice', qty: 2 }, { id: 'dish-sesame-noodles', qty: 1 }], method: 'card' },
    { daysAgo: 6, hour: 20, minute: 30, customerName: 'Victor Moreau', email: 'victor.m@example.com', phone: '+1 (415) 555-0122', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-peking-duck', qty: 1 }, { id: 'dish-wagyu-mapo', qty: 1 }, { id: 'dish-short-rib', qty: 1 }], method: 'card' },
    { daysAgo: 7, hour: 18, minute: 10, customerName: 'Elena Rostova', email: 'elena.r@example.com', phone: '+1 (415) 555-0181', userId: null, fulfillment: 'pickup', status: 'completed', dishIds: [{ id: 'dish-tea-chicken', qty: 1 }, { id: 'dish-golden-fried-rice', qty: 1 }], method: 'apple_pay' },
    { daysAgo: 8, hour: 12, minute: 50, customerName: 'Owen Gallagher', email: 'owen.g@example.com', phone: '+1 (415) 555-0109', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-xlb-crab', qty: 3 }, { id: 'dish-hot-sour', qty: 2 }], method: 'card' },
    { daysAgo: 9, hour: 19, minute: 35, customerName: 'Wei-Jun Wu', email: 'weijun@example.com', phone: '+1 (415) 555-0148', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-sea-bass', qty: 1 }, { id: 'dish-drunken-abalone', qty: 1 }, { id: 'dish-matsutake-broth', qty: 2 }], method: 'card' },
    { daysAgo: 10, hour: 20, minute: 5, customerName: 'Camille Laurent', email: 'camille.l@example.com', phone: '+1 (415) 555-0177', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-peking-duck', qty: 1 }, { id: 'dish-typhoon-prawns', qty: 1 }], method: 'card' },
    { daysAgo: 11, hour: 13, minute: 15, customerName: 'Tariq Hassan', email: 'tariq.h@example.com', phone: '+1 (415) 555-0162', userId: null, fulfillment: 'pickup', status: 'completed', dishIds: [{ id: 'dish-wagyu-mapo', qty: 1 }, { id: 'dish-scallion-wonton', qty: 1 }], method: 'pay_at_pickup' },
    { daysAgo: 12, hour: 19, minute: 0, customerName: 'Sophia Lin', email: 'sophia.lin@example.com', phone: '+1 (415) 555-0197', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-lobster-efu', qty: 1 }, { id: 'dish-osmanthus-jelly', qty: 2 }], method: 'card' },
    { daysAgo: 13, hour: 18, minute: 40, customerName: 'Lucas Meyer', email: 'lucas.m@example.com', phone: '+1 (415) 555-0151', userId: null, fulfillment: 'delivery', status: 'completed', dishIds: [{ id: 'dish-short-rib', qty: 1 }, { id: 'dish-sesame-noodles', qty: 2 }], method: 'card' },
    { daysAgo: 13, hour: 21, minute: 15, customerName: 'Fiona Grant', email: 'fiona.g@example.com', phone: '+1 (415) 555-0185', userId: null, fulfillment: 'pickup', status: 'cancelled', dishIds: [{ id: 'dish-chongqing-chicken', qty: 1 }], method: 'card' },
  ];

  let orderCounter = 1041;
  const orders: Order[] = sampleOrdersSeed.map((seed) => {
    const items = seed.dishIds.map((entry) => {
      const dish = dishes.find((d) => d.id === entry.id)!;
      const unitPrice = dish.discountPrice ?? dish.price;
      return {
        dishId: dish.id,
        name: dish.name,
        categoryId: dish.categoryId,
        unitPrice,
        quantity: entry.qty,
        lineTotal: Number((unitPrice * entry.qty).toFixed(2)),
        selectedOptions: [],
      };
    });
    const subtotal = Number(items.reduce((acc, item) => acc + item.lineTotal, 0).toFixed(2));
    const taxAmount = Number((subtotal * 0.08875).toFixed(2));
    const deliveryFee = seed.fulfillment === 'delivery' && subtotal < 85 ? 6 : 0;
    const totalAmount = Number((subtotal + taxAmount + deliveryFee).toFixed(2));
    const createdAt = isoDaysAgo(seed.daysAgo, seed.hour, seed.minute);
    const num = orderCounter++;
    return {
      id: `ord-${num}`,
      orderNumber: `QC-${num}`,
      userId: seed.userId,
      customerName: seed.customerName,
      customerEmail: seed.email,
      customerPhone: seed.phone,
      fulfillmentType: seed.fulfillment,
      deliveryAddress: seed.fulfillment === 'delivery' ? '540 Clay St, San Francisco, CA 94111' : null,
      notes: null,
      items,
      subtotal,
      discountAmount: 0,
      couponCode: null,
      taxAmount,
      deliveryFee,
      totalAmount,
      status: seed.status,
      payment: {
        method: seed.method,
        status: seed.status === 'cancelled' ? 'refunded' : seed.method === 'pay_at_pickup' && seed.status === 'pending' ? 'pending_collection' : 'paid',
        reference: `PAY-${num}A`,
        lastFour: seed.method === 'card' ? String(4100 + (num % 800)) : undefined,
        paidAt: createdAt,
      },
      createdAt,
      updatedAt: createdAt,
    };
  });

  const reservations: Reservation[] = [
    {
      id: 'res-2001',
      confirmationCode: 'QCR-2001',
      userId: 'usr-demo-1',
      guestName: 'Mei-Ling Zhou',
      guestEmail: 'meiling.zhou@example.com',
      guestPhone: '+1 (415) 555-0142',
      date: dateDaysFromNow(0),
      time: '19:00',
      guests: 4,
      tableId: 'tbl-c2',
      tableLabel: 'C2',
      zonePreference: 'Courtyard',
      occasion: 'Anniversary',
      specialRequests: 'Window seat near the sculpted pine if possible.',
      status: 'confirmed',
      createdAt: isoDaysAgo(2, 11, 20),
      updatedAt: isoDaysAgo(2, 11, 20),
    },
    {
      id: 'res-2002',
      confirmationCode: 'QCR-2002',
      userId: null,
      guestName: 'Evelyn Sato',
      guestEmail: 'evelyn.sato@example.com',
      guestPhone: '+1 (415) 555-0161',
      date: dateDaysFromNow(0),
      time: '18:30',
      guests: 2,
      tableId: 'tbl-c1',
      tableLabel: 'C1',
      zonePreference: 'Courtyard',
      occasion: 'Dinner',
      specialRequests: 'Gluten-free soy sauce preferred.',
      status: 'confirmed',
      createdAt: isoDaysAgo(1, 14, 10),
      updatedAt: isoDaysAgo(1, 14, 10),
    },
    {
      id: 'res-2003',
      confirmationCode: 'QCR-2003',
      userId: null,
      guestName: 'Richard Thorne',
      guestEmail: 'r.thorne@example.com',
      guestPhone: '+1 (415) 555-0194',
      date: dateDaysFromNow(0),
      time: '20:00',
      guests: 6,
      tableId: 'tbl-p1',
      tableLabel: 'Celadon Suite',
      zonePreference: 'Private Room',
      occasion: 'Business Hosting',
      specialRequests: 'Pre-ordering whole lacquered heritage duck.',
      status: 'pending',
      createdAt: isoDaysAgo(1, 16, 45),
      updatedAt: isoDaysAgo(1, 16, 45),
    },
    {
      id: 'res-2004',
      confirmationCode: 'QCR-2004',
      userId: 'usr-demo-2',
      guestName: 'Julian Vance',
      guestEmail: 'julian.vance@example.com',
      guestPhone: '+1 (415) 555-0188',
      date: dateDaysFromNow(1),
      time: '19:30',
      guests: 2,
      tableId: 'tbl-k1',
      tableLabel: 'K1',
      zonePreference: 'Counter',
      occasion: 'Chef Counter',
      specialRequests: 'Interested in the seasonal tea pairing.',
      status: 'confirmed',
      createdAt: isoDaysAgo(0, 9, 15),
      updatedAt: isoDaysAgo(0, 9, 15),
    },
    {
      id: 'res-2005',
      confirmationCode: 'QCR-2005',
      userId: null,
      guestName: 'Isabella Cruz',
      guestEmail: 'i.cruz@example.com',
      guestPhone: '+1 (415) 555-0136',
      date: dateDaysFromNow(1),
      time: '12:30',
      guests: 4,
      tableId: 'tbl-m2',
      tableLabel: 'M2',
      zonePreference: 'Main Hall',
      occasion: 'Lunch Salon',
      specialRequests: null,
      status: 'confirmed',
      createdAt: isoDaysAgo(0, 10, 5),
      updatedAt: isoDaysAgo(0, 10, 5),
    },
    {
      id: 'res-2006',
      confirmationCode: 'QCR-2006',
      userId: null,
      guestName: 'Benjamin Kuo',
      guestEmail: 'b.kuo@example.com',
      guestPhone: '+1 (415) 555-0124',
      date: dateDaysFromNow(2),
      time: '19:00',
      guests: 8,
      tableId: 'tbl-p2',
      tableLabel: 'Pine Pavilion',
      zonePreference: 'Private Room',
      occasion: 'Birthday Dinner',
      specialRequests: 'Osmanthus dessert presentation for the table.',
      status: 'confirmed',
      createdAt: isoDaysAgo(3, 18, 0),
      updatedAt: isoDaysAgo(3, 18, 0),
    },
    {
      id: 'res-2007',
      confirmationCode: 'QCR-2007',
      userId: null,
      guestName: 'Olivia Park',
      guestEmail: 'olivia.p@example.com',
      guestPhone: '+1 (415) 555-0170',
      date: dateDaysFromNow(-1),
      time: '19:30',
      guests: 2,
      tableId: 'tbl-m1',
      tableLabel: 'M1',
      zonePreference: 'Main Hall',
      occasion: 'Dinner',
      specialRequests: null,
      status: 'completed',
      createdAt: isoDaysAgo(4, 10, 30),
      updatedAt: isoDaysAgo(1, 21, 10),
    },
    {
      id: 'res-2008',
      confirmationCode: 'QCR-2008',
      userId: null,
      guestName: 'Nathaniel Brooks',
      guestEmail: 'n.brooks@example.com',
      guestPhone: '+1 (415) 555-0149',
      date: dateDaysFromNow(3),
      time: '18:00',
      guests: 4,
      tableId: 'tbl-c3',
      tableLabel: 'C3',
      zonePreference: 'Courtyard',
      occasion: 'Twilight Tasting',
      specialRequests: null,
      status: 'pending',
      createdAt: isoDaysAgo(0, 8, 25),
      updatedAt: isoDaysAgo(0, 8, 25),
    },
  ];

  const coupons: Coupon[] = [
    {
      id: 'cpn-1',
      code: 'CELADON15',
      title: 'Welcome Privilege',
      description: '15% off your online order above $60.',
      discountType: 'percentage',
      discountValue: 15,
      minOrderAmount: 60,
      maxUses: 200,
      usedCount: 28,
      active: true,
      expiresAt: dateDaysFromNow(120),
      createdAt: isoDaysAgo(30),
    },
    {
      id: 'cpn-2',
      code: 'HARVEST10',
      title: 'Seasonal Table Credit',
      description: '$10 off orders over $45 celebrating autumn matsutake.',
      discountType: 'fixed',
      discountValue: 10,
      minOrderAmount: 45,
      maxUses: 150,
      usedCount: 41,
      active: true,
      expiresAt: dateDaysFromNow(60),
      createdAt: isoDaysAgo(25),
    },
    {
      id: 'cpn-3',
      code: 'FIRSTTEA',
      title: 'Complimentary Tea Pairing',
      description: '$12 credit toward any order with high-mountain oolong.',
      discountType: 'fixed',
      discountValue: 12,
      minOrderAmount: 55,
      maxUses: 100,
      usedCount: 19,
      active: true,
      expiresAt: dateDaysFromNow(90),
      createdAt: isoDaysAgo(20),
    },
    {
      id: 'cpn-4',
      code: 'AUTUMN20',
      title: 'Private Banquet Savings',
      description: '20% off family-style feast orders over $140.',
      discountType: 'percentage',
      discountValue: 20,
      minOrderAmount: 140,
      maxUses: 80,
      usedCount: 11,
      active: true,
      expiresAt: dateDaysFromNow(45),
      createdAt: isoDaysAgo(14),
    },
  ];

  const promotions: PromotionBanner[] = [
    {
      id: 'promo-1',
      title: 'Autumn Matsutake & Hairy Crab Season',
      subtitle: 'Limited daily service sourced from Yunnan highlands and coastal fishermen.',
      ctaLabel: 'Explore Seasonal Menu',
      couponCode: 'HARVEST10',
      targetView: 'menu',
      active: true,
      accentTone: 'jade',
      createdAt: isoDaysAgo(15),
    },
    {
      id: 'promo-2',
      title: 'Twilight Courtyard Tasting',
      subtitle: 'Seven-course pairing served nightly between 5:00 PM and 7:30 PM.',
      ctaLabel: 'Reserve a Table',
      couponCode: null,
      targetView: 'reservations',
      active: true,
      accentTone: 'copper',
      createdAt: isoDaysAgo(10),
    },
    {
      id: 'promo-3',
      title: 'First Online Order — 15% Off',
      subtitle: 'Use code CELADON15 on orders over $60 for delivery or pickup.',
      ctaLabel: 'Order Online',
      couponCode: 'CELADON15',
      targetView: 'menu',
      active: true,
      accentTone: 'brass',
      createdAt: isoDaysAgo(7),
    },
  ];

  const settings: RestaurantSettings = {
    name: 'Qingci',
    chineseName: '青瓷灶',
    tagline: 'Contemporary Chinese Gastronomy & Tea Salon',
    description:
      'Guided by Song Dynasty celadon restraint and the four daily shifts of courtyard light, Qingci pairs heritage Chinese flame cooking with seasonal Californian produce.',
    address: '742 Commercial Street',
    cityLine: 'San Francisco, CA 94108',
    phone: '+1 (415) 555-0190',
    email: 'concierge@qingcidining.com',
    currency: 'USD',
    currencySymbol: '$',
    taxRate: 0.08875,
    deliveryFee: 6,
    freeDeliveryThreshold: 85,
    openingHours: [
      { days: 'Tuesday – Friday', morning: 'Tea & Dim Sum · 10:30 – 14:30', lunch: 'Lunch Salon · 12:00 – 15:00', dinner: 'Dinner · 17:30 – 22:30' },
      { days: 'Saturday – Sunday', morning: 'Morning Dim Sum · 09:30 – 14:30', lunch: 'Afternoon Tea · 14:30 – 17:00', dinner: 'Dinner · 17:30 – 23:00' },
      { days: 'Monday', morning: 'Closed for kiln prep & broth ageing', lunch: 'Closed', dinner: 'Private Events by Inquiry' },
    ],
    socialInstagram: '@qingci.dining',
    socialWechat: 'QingciSF',
    reservationLeadHours: 2,
    acceptingOrders: true,
  };

  const testimonials: Testimonial[] = [
    {
      id: 'test-1',
      author: 'Adrian Mercer',
      role: 'Senior Dining Critic',
      publication: 'Pacific Table Quarterly',
      quote: 'Qingci achieves what few contemporary kitchens dare: whispering elegance in every ceramic detail while delivering ferocious, unmistakable wok-hei depth.',
      date: 'November 2026',
    },
    {
      id: 'test-2',
      author: 'Dr. Grace Okafor',
      role: 'Architectural Historian',
      publication: 'Monograph Review',
      quote: 'Dining in the courtyard as daylight transitions from celadon mist into warm plum dusk feels like sitting inside a living ink painting.',
      date: 'October 2026',
    },
    {
      id: 'test-3',
      author: 'Kenji Watanabe',
      role: 'Master Tea Sommelier',
      publication: 'Leaf & Kiln Journal',
      quote: 'The pairing of smoked Alishan oolong with 48-hour lacquered duck is one of the finest beverage harmonies I have encountered on the West Coast.',
      date: 'September 2026',
    },
  ];

  const faqs: FAQItem[] = [
    {
      id: 'faq-1',
      question: 'How should I reserve the Lacquered Heritage Duck?',
      answer: 'A limited number of whole and half ducks are roasted each service. You may note your duck request in your reservation, and we also offer it for scheduled pickup and delivery.',
      category: 'Dining',
    },
    {
      id: 'faq-2',
      question: 'Do you accommodate vegetarian, vegan, and gluten-free guests?',
      answer: 'Yes. We maintain dedicated gluten-free tamari broths, plant-based mushroom consommé, and an entire Vegetarian Collection clearly marked across our digital menu.',
      category: 'Dietary',
    },
    {
      id: 'faq-3',
      question: 'How do your time-based dining moods work?',
      answer: 'In the physical courtyard and across this digital experience, light, tea selections, and plating evolve across Morning, Afternoon, Evening, and Night. You may let the site sync automatically or preview any time of day manually.',
      category: 'Dining',
    },
    {
      id: 'faq-4',
      question: 'What is the minimum order for complimentary delivery?',
      answer: 'Orders of $85 or more before tax qualify for complimentary white-glove courier delivery within our San Francisco service zone. Pickup orders carry no service fee.',
      category: 'Ordering',
    },
    {
      id: 'faq-5',
      question: 'Can we book the Celadon Suite or Pine Pavilion privately?',
      answer: 'Our two private rooms seat 8 and 10 guests respectively. Select Private Room when making a reservation online or contact our concierge for custom multi-course menus.',
      category: 'Private Events',
    },
  ];

  const defaultCms = createDefaultCms();
  return {
    version: 2,
    settings,
    adminCredential: null,
    staffUsers: [],
    rolePermissions: structuredClone(DEFAULT_ROLE_PERMISSIONS),
    categories,
    dishes,
    tables,
    users,
    orders,
    reservations,
    coupons,
    promotions,
    testimonials,
    faqs,
    cmsPublished: structuredClone(defaultCms),
    cmsDraft: structuredClone(defaultCms),
    cmsVersions: [
      {
        id: 'ver-initial',
        label: 'Initial Published Release',
        author: 'System',
        createdAt: new Date().toISOString(),
        snapshot: structuredClone(defaultCms),
      },
    ],
    cmsScheduledAt: null,
    designConfig: createDefaultDesign(),
    ingredients: createDefaultIngredients(),
    suppliers: createDefaultSuppliers(),
    expenses: createDefaultExpenses(),
    reviews: createDefaultReviews(),
    subscribers: createDefaultSubscribers(),
    campaigns: createDefaultCampaigns(),
    loyaltyTiers: createDefaultLoyaltyTiers(),
    dashboardWidgets: createDefaultDashboardWidgets(),
    notifications: createDefaultNotifications(),
    auditLogs: createDefaultAuditLogs(),
    securitySettings: {
      sessionHours: 12,
      requireStrongPasswords: true,
      notifyOnNewOrder: true,
      notifyOnLowStock: true,
      notifyOnReview: true,
    },
    counters: {
      orderNumber: orderCounter,
      reservationCode: 2009,
    },
  };
}

function hydrateStore(parsed: Partial<StoreSchema> & StoreSchema): boolean {
  let dirty = false;
  if (!parsed.staffUsers) {
    parsed.staffUsers = [];
    dirty = true;
  }
  if (!parsed.rolePermissions) {
    parsed.rolePermissions = structuredClone(DEFAULT_ROLE_PERMISSIONS);
    dirty = true;
  }
  if (!parsed.cmsPublished) {
    const def = createDefaultCms();
    parsed.cmsPublished = structuredClone(def);
    parsed.cmsDraft = structuredClone(def);
    parsed.cmsVersions = [
      {
        id: 'ver-initial',
        label: 'Initial Published Release',
        author: 'System',
        createdAt: new Date().toISOString(),
        snapshot: structuredClone(def),
      },
    ];
    dirty = true;
  }
  if (!parsed.cmsDraft) {
    parsed.cmsDraft = structuredClone(parsed.cmsPublished);
    dirty = true;
  }
  if (!Array.isArray(parsed.cmsVersions)) {
    parsed.cmsVersions = [];
    dirty = true;
  }
  if (parsed.cmsScheduledAt === undefined) {
    parsed.cmsScheduledAt = null;
    dirty = true;
  }
  if (!parsed.designConfig) {
    parsed.designConfig = createDefaultDesign();
    dirty = true;
  }
  if (!Array.isArray(parsed.ingredients)) {
    parsed.ingredients = createDefaultIngredients();
    dirty = true;
  }
  if (!Array.isArray(parsed.suppliers)) {
    parsed.suppliers = createDefaultSuppliers();
    dirty = true;
  }
  if (!Array.isArray(parsed.expenses)) {
    parsed.expenses = createDefaultExpenses();
    dirty = true;
  }
  if (!Array.isArray(parsed.reviews)) {
    parsed.reviews = createDefaultReviews();
    dirty = true;
  }
  if (!Array.isArray(parsed.subscribers)) {
    parsed.subscribers = createDefaultSubscribers();
    dirty = true;
  }
  if (!Array.isArray(parsed.campaigns)) {
    parsed.campaigns = createDefaultCampaigns();
    dirty = true;
  }
  if (!Array.isArray(parsed.loyaltyTiers)) {
    parsed.loyaltyTiers = createDefaultLoyaltyTiers();
    dirty = true;
  }
  if (!Array.isArray(parsed.dashboardWidgets)) {
    parsed.dashboardWidgets = createDefaultDashboardWidgets();
    dirty = true;
  }
  if (!Array.isArray(parsed.notifications)) {
    parsed.notifications = createDefaultNotifications();
    dirty = true;
  }
  if (!Array.isArray(parsed.auditLogs)) {
    parsed.auditLogs = createDefaultAuditLogs();
    dirty = true;
  }
  if (!parsed.securitySettings) {
    parsed.securitySettings = {
      sessionHours: 12,
      requireStrongPasswords: true,
      notifyOnNewOrder: true,
      notifyOnLowStock: true,
      notifyOnReview: true,
    };
    dirty = true;
  }
  if ((parsed.version || 1) < 2) {
    parsed.version = 2;
    dirty = true;
  }
  return dirty;
}

let cachedStore: StoreSchema | null = null;

export function getStore(): StoreSchema {
  if (cachedStore) return cachedStore;
  const sourcePath = fs.existsSync(STORE_PATH)
    ? STORE_PATH
    : IS_VERCEL && fs.existsSync(SEED_STORE_PATH)
      ? SEED_STORE_PATH
      : null;

  if (sourcePath) {
    try {
      const raw = fs.readFileSync(sourcePath, 'utf-8');
      const parsed = JSON.parse(raw) as StoreSchema;
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.dishes) && Array.isArray(parsed.categories)) {
        const migrated = hydrateStore(parsed);
        cachedStore = parsed;
        if (migrated || sourcePath !== STORE_PATH) saveStore(cachedStore);
        return cachedStore;
      }
    } catch {
      // Corrupt store file fallback: re-initialize cleanly
    }
  }
  cachedStore = createInitialStore();
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: StoreSchema): void {
  cachedStore = store;
  try {
    ensureDirs();
    const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist store.json:', err);
  }
}

export function toPublicUser(user: StoredUser): UserProfile {
  const { passwordHash: _ph, passwordSalt: _ps, ...rest } = user;
  return rest;
}
