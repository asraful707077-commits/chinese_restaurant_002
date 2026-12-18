import type { Dish, PromotionBanner, Testimonial } from '../../shared/types.ts';
import { ASSETS } from './constants.ts';

export interface EnrichedDish extends Dish {
  rating: number;
  reviewCount: number;
  technique: string;
  flavorProfile: string[];
  chefNote: string;
}

export interface EnrichedTestimonial extends Testimonial {
  rating: number;
  orderedDish: string;
  verified: boolean;
}

export interface EnrichedPromotion extends PromotionBanner {
  discountLabel: string;
  validUntil: string;
  applicableCategories: string[];
  terms: string;
}

export interface ExperienceItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  meta: string;
  detailLine: string;
  imageUrl: string;
  ctaLabel: string;
  targetView: 'reservations' | 'menu' | 'story' | 'gallery';
  scrollSection?: string;
  shape: 'circle' | 'oval' | 'organic';
}

export interface ChefProfile {
  id: string;
  name: string;
  chineseName: string;
  title: string;
  experience: string;
  specialization: string;
  shortBio: string;
  fullBio: string;
  signatureDishId?: string;
  signatureDishName: string;
  imageUrl?: string;
  monogram: string;
  accent: string;
  philosophy: string;
  training: string[];
}

export interface RadialPhilosophyNode {
  id: string;
  title: string;
  chinese: string;
  summary: string;
  metric: string;
  metricLabel: string;
  imageUrl: string;
  angleDeg: number;
}

const HASH_SEEDS: Record<string, { rating: number; reviews: number; technique: string; flavor: string[]; note: string }> = {
  'dish-peking-duck': {
    rating: 4.9,
    reviews: 418,
    technique: '48-Hour Cedar Air-Dry & Fruitwood Roast',
    flavor: ['Crisp', 'Aromatic', 'Savory', 'Subtle Smoke'],
    note: 'Carved tableside into amber lacquer slices with warm lotus pancakes and aged sweet bean glaze.',
  },
  'dish-xiaolongbao': {
    rating: 4.9,
    reviews: 356,
    technique: '18-Fold Hand Pleat & Bamboo Vapor Steam',
    flavor: ['Delicate', 'Rich Broth', 'Silky', 'Sweet Brine'],
    note: 'Each wrapper is rolled to 0.8mm at the edge so golden crab-roe consommé blooms cleanly on the spoon.',
  },
  'dish-mapo-wagyu': {
    rating: 4.8,
    reviews: 289,
    technique: 'Clay-Pot Braise & Double-Infused Chili Oil',
    flavor: ['Numbing', 'Velvety', 'Umami', 'Warming'],
    note: 'Three-year fermented Pixian doubanjiang tempered with seared A5 brisket and green Sichuan peppercorn.',
  },
  'dish-scallion-noodles': {
    rating: 4.8,
    reviews: 312,
    technique: 'High-Flame Wok Sear & Slow Charred Scallion Oil',
    flavor: ['Toasty', 'Springy', 'Savory', 'Clean'],
    note: 'Winter-wheat noodles tossed over live flame for unmistakable wok-hei and fragrant caramelised oil.',
  },
};

const TECHNIQUE_POOL = [
  'Live-Flame Wok Sear',
  'Bamboo Vapor Steam',
  '12-Hour Double-Boil Broth',
  'Clay-Pot Slow Braise',
  'Aged Stoneware Fermentation',
  'Cold Tea-Smoke Infusion',
];

const FLAVOR_POOLS = [
  ['Savory', 'Aromatic', 'Balanced'],
  ['Delicate', 'Bright', 'Silky'],
  ['Smoky', 'Umami', 'Toasty'],
  ['Warming', 'Complex', 'Clean Finish'],
  ['Refreshing', 'Herbal', 'Crisp'],
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function enrichDish(dish: Dish): EnrichedDish {
  const preset = HASH_SEEDS[dish.id];
  const h = stableHash(dish.id || dish.name);

  const defaultRating = Number((4.6 + (h % 4) * 0.1).toFixed(1));
  const defaultReviews = 48 + (h % 290);
  const technique =
    dish.technique ||
    preset?.technique ||
    (dish.spiceLevel >= 2
      ? 'High-Flame Wok Sear & Aromatic Spice Oil'
      : TECHNIQUE_POOL[h % TECHNIQUE_POOL.length]);
  const flavorProfile =
    dish.flavorProfile && dish.flavorProfile.length > 0
      ? dish.flavorProfile
      : preset?.flavor || FLAVOR_POOLS[h % FLAVOR_POOLS.length];
  const chefNote =
    dish.chefNote ||
    preset?.note ||
    dish.longDescription.slice(0, 140) + (dish.longDescription.length > 140 ? '…' : '');

  return {
    ...dish,
    rating: dish.rating ?? preset?.rating ?? defaultRating,
    reviewCount: dish.reviewCount ?? preset?.reviews ?? defaultReviews,
    technique,
    flavorProfile,
    chefNote,
  };
}

export function enrichTestimonial(item: Testimonial, index: number): EnrichedTestimonial {
  const defaults = [
    { rating: 5, orderedDish: 'Lacquered Heritage Duck' },
    { rating: 5, orderedDish: 'Crab Roe Xiao Long Bao' },
    { rating: 4.9, orderedDish: 'A5 Wagyu Mapo Tofu' },
  ];
  const fallback = defaults[index % defaults.length];
  return {
    ...item,
    rating: item.rating ?? fallback.rating,
    orderedDish: item.orderedDish ?? fallback.orderedDish,
    verified: item.verified ?? true,
  };
}

export function enrichPromo(promo: PromotionBanner, index: number): EnrichedPromotion {
  const defaults = [
    {
      discountLabel: '15% OFF',
      validUntil: 'Valid through March 31',
      applicableCategories: ['Signatures', 'Dim Sum', 'Tea Flights'],
      terms: 'Valid on orders over $60 for dine-in pickup or delivery. Cannot be combined with tasting menus.',
    },
    {
      discountLabel: '$12 OFF',
      validUntil: 'Weekdays · 11:30–15:00',
      applicableCategories: ['Noodles', 'Clay Pots', 'Roasts'],
      terms: 'Single use per order on weekday lunch collections. Minimum subtotal $45.',
    },
    {
      discountLabel: 'FREE TEA',
      validUntil: 'Evening Service · Daily',
      applicableCategories: ['Tasting Flights', 'Seasonal Specials'],
      terms: 'Complimentary pot of high-mountain oolong with any reservation or dinner order above $90.',
    },
  ];
  const fallback = defaults[index % defaults.length];
  return {
    ...promo,
    discountLabel: promo.discountLabel ?? fallback.discountLabel,
    validUntil: promo.validUntil ?? fallback.validUntil,
    applicableCategories: promo.applicableCategories ?? fallback.applicableCategories,
    terms: promo.terms ?? fallback.terms,
  };
}

export function getDietaryIndicator(tags: string[]): { isVeg: boolean; label: string } {
  if (tags.includes('Vegan')) return { isVeg: true, label: 'Vegan' };
  if (tags.includes('Vegetarian')) return { isVeg: true, label: 'Vegetarian' };
  return { isVeg: false, label: 'House Protein' };
}

export const RESTAURANT_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'exp-courtyard',
    title: 'Pine Courtyard Dining',
    subtitle: 'Main Sanctuary',
    description:
      'Floor-to-ceiling cedar screens framing our living sculpted pine. Natural daylight softens into amber lantern warmth across four daily moods.',
    meta: 'Parties of 2–6',
    detailLine: 'Daily · 11:30 – 22:30',
    imageUrl: ASSETS.interiorCourtyard,
    ctaLabel: 'Book Courtyard',
    targetView: 'reservations',
    shape: 'oval',
  },
  {
    id: 'exp-chefs-counter',
    title: "Chef's Hearth Counter",
    subtitle: '8-Seat Tasting Experience',
    description:
      'An intimate curved stoneware counter directly before the live cedar hearth and dim sum steamer. Ten seasonal courses narrated by the brigade.',
    meta: '8 Seats Only',
    detailLine: 'Two Seatings · 18:00 & 20:45',
    imageUrl: ASSETS.chefPortrait,
    ctaLabel: 'Reserve Counter',
    targetView: 'reservations',
    shape: 'circle',
  },
  {
    id: 'exp-private-suite',
    title: 'Celadon Private Suites',
    subtitle: 'Private Dining',
    description:
      'Two sound-quieted architectural rooms inspired by Song Dynasty studios, complete with a dedicated tea sommelier and bespoke porcelain menus.',
    meta: '8–14 Guests',
    detailLine: 'Minimum 48 hr notice',
    imageUrl: ASSETS.heroBanquet,
    ctaLabel: 'Inquire Suite',
    targetView: 'reservations',
    shape: 'organic',
  },
  {
    id: 'exp-family-feast',
    title: 'Family Reunion Banquet',
    subtitle: 'Family Dining',
    description:
      'Round lazy-Susan hospitality reimagined: whole carved heritage duck, double-boiled soup tureens, and three tiers of hand-pleated dumplings.',
    meta: '4–10 Guests',
    detailLine: 'Shareable 7-Course Format',
    imageUrl: ASSETS.xiaoLongBao,
    ctaLabel: 'Explore Feast',
    targetView: 'menu',
    shape: 'oval',
  },
  {
    id: 'exp-catering',
    title: 'Bespoke Event Catering',
    subtitle: 'Gallery & Corporate',
    description:
      'Ceramic serving trays, warm bamboo steamer stations, and live tea infusions curated for architectural launches, weddings, and private salons.',
    meta: '20–180 Guests',
    detailLine: 'Custom Menu Curation',
    imageUrl: ASSETS.mapoWagyu,
    ctaLabel: 'Contact Concierge',
    targetView: 'reservations',
    shape: 'circle',
  },
  {
    id: 'exp-takeaway',
    title: 'Celadon Express Takeaway',
    subtitle: 'Curbside & Counter Pickup',
    description:
      'Thermal stoneware-inspired packaging engineered to protect crisp duck skin and broth temperature for up to 35 minutes after pickup.',
    meta: 'Ready in 20–30 min',
    detailLine: 'No service fee on pickup',
    imageUrl: ASSETS.wokNoodles,
    ctaLabel: 'Order Pickup',
    targetView: 'menu',
    shape: 'organic',
  },
  {
    id: 'exp-delivery',
    title: 'White-Glove Home Delivery',
    subtitle: 'Courier Service',
    description:
      'Direct courier dispatch in humidity-controlled linen carriers so dumplings stay pleated and aromatics arrive bright at your dining table.',
    meta: '6-Mile Radius',
    detailLine: 'Complimentary over $85',
    imageUrl: ASSETS.heroBanquet,
    ctaLabel: 'Order Delivery',
    targetView: 'menu',
    shape: 'organic',
  },
];

export const CHEF_PROFILES: ChefProfile[] = [
  {
    id: 'chef-lin-wei',
    name: 'Lin Wei',
    chineseName: '林巍',
    title: 'Executive Chef & Culinary Director',
    experience: '19 Years',
    specialization: 'Regional Chinese Hearth & Modern Celadon Plating',
    shortBio:
      'Trained across Hangzhou tea houses, Chengdu fermentation cellars, and Tokyo kaiseki kitchens before founding Qingci.',
    fullBio:
      'Chef Lin Wei treats Chinese cuisine as a conversation between fire speed and cellar patience. His menus balance the clear mineral restraint of Song Dynasty aesthetics with the unmistakable warmth of live fruitwood smoke and aged Pixian ferments.',
    signatureDishId: 'dish-peking-duck',
    signatureDishName: 'Lacquered Heritage Duck',
    imageUrl: ASSETS.chefPortrait,
    monogram: 'LW',
    accent: '#275b4c',
    philosophy: 'Restraint is not absence — it is leaving room for heat, broth, and aroma to speak first.',
    training: ['Hangzhou Lakeside Pavilion', 'Chengdu Spice Atelier', 'Tokyo Ginza Kaiseki Studio'],
  },
  {
    id: 'chef-zhao-ming',
    name: 'Zhao Ming',
    chineseName: '赵明',
    title: 'Master of Dim Sum & Dough',
    experience: '16 Years',
    specialization: '18-Fold Xiao Long Bao & Heirloom Wheat Noodles',
    shortBio:
      'Oversees our dawn pastry atelier, rolling micro-thin soup dumpling skins and hand-pulling winter wheat ribbons to order.',
    fullBio:
      'Before sunrise each morning, Chef Zhao inspects flour hydration against courtyard humidity. Every dumpling leaves his bamboo station pleated to eighteen precise folds so broth bursts clean without tearing.',
    signatureDishId: 'dish-xiaolongbao',
    signatureDishName: 'Crab Roe Xiao Long Bao',
    monogram: 'ZM',
    accent: '#ae4e28',
    philosophy: 'A great dough remembers the temperature of the maker’s hands and the weather outside.',
    training: ['Suzhou Pastry Guild', 'Guangzhou Morning Tea House', 'Qingci Founding Atelier'],
  },
  {
    id: 'chef-mei-chen',
    name: 'Mei Chen',
    chineseName: '陈美',
    title: 'Tea Director & Beverage Curator',
    experience: '12 Years',
    specialization: 'High-Mountain Oolong, Aged Pu-erh & Zero-Proof Pairings',
    shortBio:
      'Curates 18 single-origin mountain lots synchronized with Qingci’s four daily lighting and aroma moods.',
    fullBio:
      'Mei partners directly with family tea gardens in Wuyi, Alishan, and Yunnan. From mineral-bright green teas at morning service to roasted rock oolongs at midnight, her pairings frame every course cleanly on the palate.',
    signatureDishName: 'Four-Period Single-Origin Tea Flight',
    monogram: 'MC',
    accent: '#8c4459',
    philosophy: 'Tea slows the tempo of a meal so each flavor finishes gracefully before the next begins.',
    training: ['Wuyi Mountain Harvest Fellow', 'Taipei Gongfu Tea Academy', 'San Francisco Sommelier Guild'],
  },
];

export const RADIAL_PHILOSOPHY_NODES: RadialPhilosophyNode[] = [
  {
    id: 'node-wok',
    title: 'Wok-Hei Flame',
    chinese: '锅气',
    summary: 'Seasoned carbon-steel woks fired at 900°F sear winter wheat and greens in seconds for luminous smoky fragrance.',
    metric: '900°F',
    metricLabel: 'Live flame breath',
    imageUrl: ASSETS.wokNoodles,
    angleDeg: -90,
  },
  {
    id: 'node-duck',
    title: 'Cedar Ageing',
    chinese: '松熏',
    summary: 'Heritage ducks brushed with maltose and five-spice rest for two full days in cedar-lined chambers before roasting.',
    metric: '48 hr',
    metricLabel: 'Quiet maturation',
    imageUrl: ASSETS.heroBanquet,
    angleDeg: -30,
  },
  {
    id: 'node-pleats',
    title: '18-Fold Craft',
    chinese: '十八褶',
    summary: 'Hand-rolled skins taper to paper-thin crowns around slow-chilled crab roe aspic that liquefies inside bamboo steam.',
    metric: '18',
    metricLabel: 'Precision pleats',
    imageUrl: ASSETS.xiaoLongBao,
    angleDeg: 30,
  },
  {
    id: 'node-ferment',
    title: 'Aged Ferments',
    chinese: '陈酿',
    summary: 'Three-year clay-jar Pixian doubanjiang, black vinegar reductions, and toasted Sichuan peppercorn infuse deep umami.',
    metric: '36 mo',
    metricLabel: 'Stoneware aging',
    imageUrl: ASSETS.mapoWagyu,
    angleDeg: 90,
  },
  {
    id: 'node-sanctuary',
    title: 'Courtyard Light',
    chinese: '四时',
    summary: 'Four ambient palettes evolve automatically with local daylight — Celadon Mist, Kiln Courtyard, Plum Dusk, Midnight Jade.',
    metric: '4',
    metricLabel: 'Light chapters',
    imageUrl: ASSETS.interiorCourtyard,
    angleDeg: 150,
  },
  {
    id: 'node-tea',
    title: 'Mountain Tea',
    chinese: '茶韵',
    summary: 'Eighteen single-estate lots steeped in custom Song celadon vessels bridge crisp openings and lingering evening finishes.',
    metric: '18',
    metricLabel: 'Single-origin lots',
    imageUrl: ASSETS.chefPortrait,
    angleDeg: 210,
  },
];

export const GALLERY_COLLECTION = [
  {
    id: 'gal-1',
    src: ASSETS.heroBanquet,
    caption: 'Lacquered Heritage Duck',
    meta: 'Roast Service · Celadon Stoneware',
    note: 'Brushed with amber maltose glaze and carved beside warm lotus pancakes.',
    span: 'md:col-span-7',
    frame: 'aspect-[16/10] vessel-frame',
    kind: 'feature' as const,
  },
  {
    id: 'gal-2',
    src: ASSETS.chefPortrait,
    caption: 'Evening Plating at the Pass',
    meta: 'Executive Chef Lin Wei',
    note: 'Final garnish adjustments before dusk service begins in the pine courtyard.',
    span: 'md:col-span-5',
    frame: 'aspect-[3/4] oval-tall',
    kind: 'oval' as const,
  },
  {
    id: 'gal-3',
    src: ASSETS.xiaoLongBao,
    caption: 'Crab Roe Xiao Long Bao',
    meta: 'Eighteen-Fold Handmade Dumplings',
    note: 'Steamed to order in cedar-rimmed bamboo baskets for clear golden broth.',
    span: 'md:col-span-4',
    frame: 'aspect-square rounded-full',
    kind: 'circle' as const,
  },
  {
    id: 'gal-4',
    src: ASSETS.mapoWagyu,
    caption: 'A5 Wagyu Mapo Tofu',
    meta: 'Aged Pixian Doubanjiang',
    note: 'Silken mountain spring tofu folded into deeply spiced heirloom chili oil.',
    span: 'md:col-span-4',
    frame: 'aspect-[4/4.3] organic-card',
    kind: 'organic' as const,
  },
  {
    id: 'gal-5',
    src: ASSETS.wokNoodles,
    caption: 'Charred Scallion Noodles',
    meta: 'Hand-Pulled Winter Wheat',
    note: 'Glossy dark soy emulsion with slow-rendered scallion oil and toasted sesame.',
    span: 'md:col-span-4',
    frame: 'aspect-square rounded-full',
    kind: 'circle' as const,
  },
  {
    id: 'gal-6',
    src: ASSETS.interiorCourtyard,
    caption: 'The Pine Courtyard at Dusk',
    meta: 'Smoked Cedar & Lantern Light',
    note: 'Custom acoustic cedar screens soften every evening seating into calm warmth.',
    span: 'md:col-span-12',
    frame: 'aspect-[16/7.8] rounded-[52px]',
    kind: 'feature' as const,
  },
];
