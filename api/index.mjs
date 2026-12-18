// server.ts
import crypto3 from "crypto";
import fs2 from "fs";
import path2 from "path";
import express from "express";
import { z as z2 } from "zod";

// server/auth.ts
import crypto from "crypto";
var SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16 ? process.env.SESSION_SECRET.trim() : crypto.randomBytes(32).toString("hex");
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}
function verifyPassword(password, salt, storedHash) {
  if (!salt || !storedHash || !password) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}
function timingSafeEqualString(a, b) {
  const aHash = crypto.createHash("sha256").update(a).digest();
  const bHash = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}
function base64UrlEncode(input) {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function base64UrlDecode(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  return Buffer.from(full, "base64").toString("utf-8");
}
function signToken(payload, ttlSeconds) {
  const fullPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1e3) + ttlSeconds
  };
  const body = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest();
  return `${body}.${base64UrlEncode(sig)}`;
}
function verifyToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = base64UrlEncode(
    crypto.createHmac("sha256", SESSION_SECRET).update(body).digest()
  );
  if (!timingSafeEqualString(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (!parsed || typeof parsed.sub !== "string" || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1e3)) return null;
    if (parsed.role !== "customer" && parsed.role !== "admin") return null;
    return parsed;
  } catch {
    return null;
  }
}
function extractBearer(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;
  return verifyToken(token);
}
function requireAuth(req, res, next) {
  const payload = extractBearer(req);
  if (!payload) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  req.auth = payload;
  next();
}
function requireAdmin(req, res, next) {
  const payload = extractBearer(req);
  if (!payload) {
    res.status(401).json({ error: "Administrator sign-in required." });
    return;
  }
  if (payload.role !== "admin") {
    res.status(403).json({ error: "Administrator privileges required." });
    return;
  }
  req.auth = payload;
  next();
}
function isSafeMediaUrl(value) {
  if (!value) return false;
  if (value.startsWith("/src/assets/") || value.startsWith("/api/uploads/")) {
    return !value.includes("..");
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function csvCell(value) {
  const str = String(value ?? "");
  const trimmed = str.replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

// server/store.ts
import fs from "fs";
import os from "os";
import path from "path";

// server/defaults.ts
var IMG_HERO = "/src/assets/images/hero_celadon_banquet_1797610722983.jpg";
var IMG_XLB = "/src/assets/images/dish_xiaolongbao_steam_1797610722618.jpg";
var IMG_MAPO = "/src/assets/images/dish_mapo_wagyu_1797610722951.jpg";
var IMG_NOODLES = "/src/assets/images/dish_wok_noodles_1797610723227.jpg";
var IMG_INTERIOR = "/src/assets/images/interior_dining_courtyard_1797610724659.jpg";
var IMG_CHEF = "/src/assets/images/chef_artisan_portrait_1797610725495.jpg";
var ROLE_LABELS = {
  super_admin: "Super Admin",
  restaurant_manager: "Restaurant Manager",
  order_manager: "Order Manager",
  kitchen_staff: "Kitchen Staff",
  marketing_manager: "Marketing Manager",
  content_editor: "Content Editor",
  financial_manager: "Financial Manager"
};
var ALL_PERMISSIONS = [
  "dashboard:view",
  "analytics:view",
  "orders:manage",
  "kitchen:manage",
  "reservations:manage",
  "menu:manage",
  "inventory:manage",
  "customers:manage",
  "marketing:manage",
  "cms:edit",
  "cms:publish",
  "design:manage",
  "finance:manage",
  "settings:manage",
  "roles:manage"
];
var DEFAULT_ROLE_PERMISSIONS = {
  super_admin: [...ALL_PERMISSIONS],
  restaurant_manager: [
    "dashboard:view",
    "analytics:view",
    "orders:manage",
    "kitchen:manage",
    "reservations:manage",
    "menu:manage",
    "inventory:manage",
    "customers:manage",
    "marketing:manage",
    "cms:edit",
    "finance:manage"
  ],
  order_manager: ["dashboard:view", "orders:manage", "kitchen:manage", "reservations:manage", "customers:manage"],
  kitchen_staff: ["dashboard:view", "kitchen:manage", "inventory:manage"],
  marketing_manager: ["dashboard:view", "analytics:view", "customers:manage", "marketing:manage", "cms:edit"],
  content_editor: ["dashboard:view", "cms:edit", "cms:publish", "design:manage", "menu:manage"],
  financial_manager: ["dashboard:view", "analytics:view", "finance:manage", "orders:manage"]
};
function createDefaultCms() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return {
    homepageSections: [
      {
        id: "sec-hero",
        type: "hero",
        title: "Morning steam, glazed porcelain, and quiet light.",
        subtitle: "Contemporary Chinese Gastronomy & Tea Salon",
        description: "Guided by Song Dynasty celadon restraint and the four daily shifts of courtyard light, Qingci pairs heritage Chinese flame cooking with single-origin tea service.",
        ctaLabel: "Reserve a Table",
        ctaTarget: "reservations",
        imageUrl: IMG_HERO,
        layout: "split",
        backgroundStyle: "default",
        visible: true,
        sortOrder: 1
      },
      {
        id: "sec-categories",
        type: "food_categories",
        title: "Explore by circular medallion",
        subtitle: "01. Twelve Culinary Chapters",
        description: "Browse twenty-four handcrafted dishes grouped across regional Chinese techniques.",
        ctaLabel: "Open Full Menu",
        ctaTarget: "menu",
        layout: "radial",
        backgroundStyle: "default",
        visible: true,
        sortOrder: 2
      },
      {
        id: "sec-signature",
        type: "signature_collection",
        title: "Dishes sculpted by smoke, silence, and patience.",
        subtitle: "02. Chef's Signature Collection",
        description: "Expand flavor notes or tap any plate for custom options.",
        ctaLabel: "View Signature Menu",
        ctaTarget: "menu",
        imageUrl: IMG_HERO,
        layout: "grid",
        backgroundStyle: "default",
        visible: true,
        sortOrder: 3
      },
      {
        id: "sec-story",
        type: "restaurant_story",
        title: "Everything orbits around heat, time, and vessel.",
        subtitle: "03. Six Pillars of Craft",
        description: "Select any orbital medallion to inspect the technique anchoring our kitchen.",
        ctaLabel: "Read Our Story",
        ctaTarget: "story",
        layout: "radial",
        backgroundStyle: "alt",
        visible: true,
        sortOrder: 4
      },
      {
        id: "sec-featured",
        type: "featured_dishes",
        title: "Seven ways to experience Qingci",
        subtitle: "04. Dining & Hospitality Modes",
        description: "From our 8-seat live hearth counter to linen-wrapped courier delivery.",
        ctaLabel: "Book Experience",
        ctaTarget: "reservations",
        layout: "grid",
        backgroundStyle: "default",
        visible: true,
        sortOrder: 5
      },
      {
        id: "sec-promo",
        type: "promo_banner",
        title: "Curated offers for the season",
        subtitle: "05. Seasonal Privileges",
        description: "Use seasonal privileges on dinner pickups, lunch collections, and tasting flights.",
        ctaLabel: "View All Privileges",
        ctaTarget: "gallery",
        layout: "grid",
        backgroundStyle: "default",
        visible: true,
        sortOrder: 6
      },
      {
        id: "sec-gallery",
        type: "gallery",
        title: "Light is our quietest ingredient.",
        subtitle: "Architectural Sanctuary",
        description: "Experience how our courtyard shifts from bright celadon morning tea to deep midnight jade dining.",
        ctaLabel: "Book the Courtyard",
        ctaTarget: "reservations",
        imageUrl: IMG_INTERIOR,
        layout: "centered",
        backgroundStyle: "surface",
        visible: true,
        sortOrder: 7
      },
      {
        id: "sec-chef",
        type: "chef_intro",
        title: "Hands behind the flame and glaze",
        subtitle: "07. The Culinary Brigade",
        description: "Executive Chef Lin Wei, Dim Sum Master Zhao Ming, and Tea Director Mei Chen.",
        ctaLabel: "Full Story & Lineage",
        ctaTarget: "story",
        imageUrl: IMG_CHEF,
        layout: "grid",
        backgroundStyle: "alt",
        visible: true,
        sortOrder: 8
      },
      {
        id: "sec-testimonials",
        type: "testimonials",
        title: "Reflections from the table",
        subtitle: "08. Critical Notes & Verified Diners",
        description: "Voices from critics, historians, and returning courtyard guests.",
        ctaLabel: "Reserve Tonight",
        ctaTarget: "reservations",
        layout: "grid",
        backgroundStyle: "alt",
        visible: true,
        sortOrder: 9
      },
      {
        id: "sec-reservations",
        type: "reservations",
        title: "Reserve beneath the cedar lanterns.",
        subtitle: "Evening Table Allocation \xB7 Instant Confirmation",
        description: "Tables release 30 days ahead across our Pine Courtyard, Hearth Counter, and private suites.",
        ctaLabel: "Book a Table Now",
        ctaTarget: "reservations",
        layout: "split",
        backgroundStyle: "surface",
        visible: true,
        sortOrder: 10
      },
      {
        id: "sec-newsletter",
        type: "newsletter",
        title: "Seasonal menu dispatches",
        subtitle: "The Celadon Letter",
        description: "Receive early seating invitations, new mountain tea harvests, and seasonal tasting menus.",
        ctaLabel: "Subscribe",
        ctaTarget: "account",
        layout: "centered",
        backgroundStyle: "alt",
        visible: true,
        sortOrder: 11
      },
      {
        id: "sec-contact",
        type: "contact",
        title: "Guidance before your visit",
        subtitle: "09. Visit Qingci",
        description: "Location details, service hours, and answers to common dining questions.",
        ctaLabel: "Reserve a Table",
        ctaTarget: "reservations",
        layout: "split",
        backgroundStyle: "default",
        visible: true,
        sortOrder: 12
      }
    ],
    pages: [
      {
        id: "pg-home",
        slug: "home",
        title: "Home",
        metaDescription: "Qingci contemporary Chinese dining and single-origin tea salon in San Francisco.",
        seoKeywords: "chinese restaurant, fine dining, dim sum, tea salon, san francisco",
        heading: "Morning steam, glazed porcelain, and quiet light.",
        body: "Guided by Song Dynasty celadon restraint and the four daily shifts of courtyard light.",
        heroImageUrl: IMG_HERO,
        layout: "circular",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      },
      {
        id: "pg-about",
        slug: "story",
        title: "Our Story",
        metaDescription: "Meet Executive Chef Lin Wei and explore the Song celadon heritage behind Qingci.",
        seoKeywords: "chef lin wei, chinese culinary philosophy, tea program",
        heading: "Crafted in the rhythm of kiln, flame, and daylight.",
        body: "Qingci takes its name from luminous pale-green celadon glazes prized for quiet proportion and warmth.",
        heroImageUrl: IMG_INTERIOR,
        layout: "editorial",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      },
      {
        id: "pg-menu",
        slug: "menu",
        title: "Dining Menu",
        metaDescription: "Explore twelve chapters of regional Chinese dishes, dumplings, roasts, and tea.",
        seoKeywords: "menu, xiao long bao, mapo tofu, peking duck, oolong tea",
        heading: "The Dining Menu",
        body: "Twenty-four dishes crafted to order across twelve regional chapters.",
        heroImageUrl: IMG_XLB,
        layout: "circular",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      },
      {
        id: "pg-food-details",
        slug: "food-details",
        title: "Dish Details",
        metaDescription: "Ingredients, customization choices, spice guidance, and chef notes.",
        seoKeywords: "dish details, allergens, dietary options",
        heading: "Culinary Provenance & Customization",
        body: "Every dish displays preparation technique, flavor architecture, dietary tags, and spice balance.",
        layout: "editorial",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      },
      {
        id: "pg-gallery",
        slug: "gallery",
        title: "Gallery & Offers",
        metaDescription: "Photography monograph of Qingci plates, architecture, and seasonal offers.",
        seoKeywords: "restaurant gallery, interior design, dining offers",
        heading: "Atmosphere & Plates",
        body: "Visual monograph responding live to our four daily time-based lighting palettes.",
        heroImageUrl: IMG_INTERIOR,
        layout: "circular",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      },
      {
        id: "pg-reservations",
        slug: "reservations",
        title: "Reservations",
        metaDescription: "Book your table in the Pine Courtyard, Hearth Counter, or Celadon Private Suites.",
        seoKeywords: "reservations, private dining, book table san francisco",
        heading: "Reserve a Table",
        body: "Instant table allocation across courtyard, counter, main hall, and private dining rooms.",
        layout: "editorial",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      },
      {
        id: "pg-offers",
        slug: "offers",
        title: "Special Offers",
        metaDescription: "Seasonal privileges, lunch sets, and complimentary mountain tea flights.",
        seoKeywords: "coupons, discounts, restaurant promotions",
        heading: "Seasonal Privileges",
        body: "Curated seasonal codes redeemable across pickup, delivery, and courtyard bookings.",
        layout: "circular",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      },
      {
        id: "pg-contact",
        slug: "contact",
        title: "Contact & Visit",
        metaDescription: "Address, opening hours, private event inquiries, and concierge line.",
        seoKeywords: "location, hours, contact qingci",
        heading: "Visit Qingci",
        body: "818 Jackson Courtyard, San Francisco, CA 94133.",
        layout: "compact",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      },
      {
        id: "pg-faq",
        slug: "faq",
        title: "FAQ",
        metaDescription: "Answers on duck pre-orders, dietary options, delivery radius, and private suites.",
        seoKeywords: "faq, dietary, delivery, private events",
        heading: "Frequently Asked Questions",
        body: "Guidance before your dine-in visit or courier order.",
        layout: "compact",
        visible: true,
        published: true,
        isSystem: true,
        updatedAt: now
      }
    ],
    header: {
      brandName: "Qingci",
      tagline: "\u9752\u74F7\u7076 \xB7 Tea & Hearth",
      ctaLabel: "Reserve",
      sticky: true,
      showLanguageToggle: true,
      showThemeSelector: true,
      showSearch: true,
      showMegaMenu: true,
      visible: true,
      navItems: [
        { id: "nav-home", label: "Home", zhLabel: "\u9996\u9875", target: "home", visible: true, sortOrder: 1 },
        { id: "nav-story", label: "Our Story", zhLabel: "\u6545\u4E8B", target: "story", visible: true, sortOrder: 2 },
        { id: "nav-menu", label: "Menu", zhLabel: "\u83DC\u5355", target: "menu", visible: true, sortOrder: 3 },
        { id: "nav-gallery", label: "Gallery", zhLabel: "\u753B\u5ECA", target: "gallery", visible: true, sortOrder: 4 },
        { id: "nav-offers", label: "Offers", zhLabel: "\u793C\u9047", target: "gallery", scrollSection: "offers", visible: true, sortOrder: 5 },
        { id: "nav-contact", label: "Contact", zhLabel: "\u8054\u7CFB", target: "home", scrollSection: "visit", visible: true, sortOrder: 6 }
      ]
    },
    footer: {
      logoName: "Qingci",
      description: "Contemporary Chinese Gastronomy & Tea Salon in San Francisco.",
      copyright: "\xA9 2026 Qingci Dining. All rights reserved.",
      showNewsletter: true,
      showPaymentIcons: true,
      socialInstagram: "@qingci.dining",
      socialWechat: "QingciSF",
      columns: [
        {
          id: "col-explore",
          heading: "Explore",
          links: [
            { label: "Dining Menu", target: "menu" },
            { label: "Table Reservations", target: "reservations" },
            { label: "Our Story & Brigade", target: "story" },
            { label: "Gallery & Offers", target: "gallery" }
          ]
        },
        {
          id: "col-guest",
          heading: "Guest Services",
          links: [
            { label: "Customer Account", target: "account" },
            { label: "Private Dining", target: "reservations" },
            { label: "Seasonal Privileges", target: "gallery" }
          ]
        }
      ]
    },
    popup: {
      enabled: false,
      title: "Welcome to the Autumn Tea Salon",
      message: "Enjoy 15% off your first online pickup or courier order with code CELADON15.",
      couponCode: "CELADON15",
      ctaLabel: "Explore Menu",
      ctaTarget: "menu",
      delaySeconds: 4
    },
    seo: {
      siteTitle: "Qingci \u2014 Contemporary Chinese Gastronomy & Tea Salon",
      metaDescription: "A Song-celadon inspired contemporary Chinese restaurant with dynamic four-period lighting, online ordering, and courtyard reservations.",
      ogImage: IMG_HERO,
      keywords: "Qingci, Chinese restaurant, fine dining, dim sum, xiao long bao, tea salon, San Francisco",
      robotsIndex: true
    },
    mediaLibrary: [
      { id: "med-1", name: "Celadon Heritage Duck", url: IMG_HERO, category: "dishes", uploadedAt: now },
      { id: "med-2", name: "Xiao Long Bao Steam", url: IMG_XLB, category: "dishes", uploadedAt: now },
      { id: "med-3", name: "Wagyu Mapo Tofu", url: IMG_MAPO, category: "dishes", uploadedAt: now },
      { id: "med-4", name: "Wok Scallion Noodles", url: IMG_NOODLES, category: "dishes", uploadedAt: now },
      { id: "med-5", name: "Pine Courtyard Interior", url: IMG_INTERIOR, category: "interior", uploadedAt: now },
      { id: "med-6", name: "Chef Lin Wei Portrait", url: IMG_CHEF, category: "team", uploadedAt: now }
    ]
  };
}
function createDefaultDesign() {
  return {
    activeGlobalPalette: "celadon",
    autoSchedule: true,
    defaultMode: "auto",
    themes: {
      morning: {
        label: "Morning",
        chapter: "Celadon Mist",
        hours: "05:00 \u2013 11:59",
        startHour: 5,
        endHour: 12,
        bg: "#f4f3ec",
        bgAlt: "#eceee5",
        surface: "#fbfbf7",
        surfaceElevated: "#ffffff",
        text: "#162620",
        textSecondary: "#344a42",
        textMuted: "#586c64",
        primary: "#275b4c",
        primaryHover: "#1e473b",
        primaryInk: "#f7f8f4",
        secondary: "#b36b43",
        accent: "#3d7a66",
        ctaBg: "#162620",
        ctaInk: "#f7f8f4",
        border: "rgba(22, 38, 32, 0.11)",
        shadowStrength: "soft",
        isDark: false
      },
      afternoon: {
        label: "Afternoon",
        chapter: "Kiln & Courtyard",
        hours: "12:00 \u2013 16:59",
        startHour: 12,
        endHour: 17,
        bg: "#f7f2e9",
        bgAlt: "#eee6d8",
        surface: "#fcf9f3",
        surfaceElevated: "#fffdf9",
        text: "#231a14",
        textSecondary: "#48382e",
        textMuted: "#6e5a4d",
        primary: "#ae4e28",
        primaryHover: "#8f3e1e",
        primaryInk: "#fdf9f4",
        secondary: "#535f3c",
        accent: "#bd7f24",
        ctaBg: "#ae4e28",
        ctaInk: "#fdf9f4",
        border: "rgba(35, 26, 20, 0.12)",
        shadowStrength: "medium",
        isDark: false
      },
      evening: {
        label: "Evening",
        chapter: "Plum Dusk",
        hours: "17:00 \u2013 19:59",
        startHour: 17,
        endHour: 20,
        bg: "#201720",
        bgAlt: "#281d28",
        surface: "#2c202c",
        surfaceElevated: "#362835",
        text: "#f4eae0",
        textSecondary: "#dfd0c4",
        textMuted: "#bda4aa",
        primary: "#d48655",
        primaryHover: "#e2996a",
        primaryInk: "#1e151d",
        secondary: "#8c4459",
        accent: "#dfb07f",
        ctaBg: "#d48655",
        ctaInk: "#1c131b",
        border: "rgba(244, 234, 224, 0.13)",
        shadowStrength: "deep",
        isDark: true
      },
      night: {
        label: "Night",
        chapter: "Midnight Jade",
        hours: "20:00 \u2013 04:59",
        startHour: 20,
        endHour: 5,
        bg: "#0c1412",
        bgAlt: "#101b18",
        surface: "#14201d",
        surfaceElevated: "#1b2a26",
        text: "#edf0ea",
        textSecondary: "#cfd7d2",
        textMuted: "#93a39c",
        primary: "#c9a96e",
        primaryHover: "#d8bc86",
        primaryInk: "#0d1513",
        secondary: "#2e6f5e",
        accent: "#c9a96e",
        ctaBg: "#c9a96e",
        ctaInk: "#0d1513",
        border: "rgba(237, 240, 234, 0.11)",
        shadowStrength: "deep",
        isDark: true
      }
    },
    components: {
      cardVariant: "signature",
      buttonShape: "pill",
      cardRadiusPx: 32,
      circularImageScale: 100,
      showDecorativeRings: true,
      hoverLift: true,
      motionSpeed: "calm",
      sectionSpacing: "balanced",
      displayFont: "Cormorant Garamond",
      bodyFont: "Plus Jakarta Sans"
    }
  };
}
function createDefaultSuppliers() {
  return [
    {
      id: "sup-heritage",
      name: "Sonoma Heritage Poultry",
      contactName: "David Park",
      email: "orders@sonomaheritage.example",
      phone: "+1 (707) 555-0192",
      specialty: "Pasture-raised Pekin ducks & poultry",
      leadTimeDays: 2,
      active: true
    },
    {
      id: "sup-spice",
      name: "Chengdu Ferment Co.",
      contactName: "Hui Zhang",
      email: "trade@chengduferment.example",
      phone: "+1 (415) 555-0174",
      specialty: "Aged Pixian doubanjiang, Sichuan peppercorn, black vinegar",
      leadTimeDays: 5,
      active: true
    },
    {
      id: "sup-tea",
      name: "High-Mountain Leaf Collective",
      contactName: "Lin Chen",
      email: "harvest@mountainleaf.example",
      phone: "+1 (415) 555-0148",
      specialty: "Alishan oolong, Longjing, vintage Yunnan pu-erh",
      leadTimeDays: 7,
      active: true
    },
    {
      id: "sup-produce",
      name: "Half Moon Bay Heirloom Farms",
      contactName: "Elena Morales",
      email: "farm@hmbheirloom.example",
      phone: "+1 (650) 555-0163",
      specialty: "Seasonal wild mushrooms, winter scallions, greens",
      leadTimeDays: 1,
      active: true
    }
  ];
}
function createDefaultIngredients() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    {
      id: "ing-duck",
      name: "Heritage Whole Duck",
      category: "Poultry",
      unit: "birds",
      quantity: 14,
      reorderLevel: 8,
      unitCost: 28,
      supplierId: "sup-heritage",
      linkedDishIds: ["dish-peking-duck"],
      autoDisableDishes: true,
      updatedAt: now
    },
    {
      id: "ing-wagyu",
      name: "A5 Wagyu Brisket",
      category: "Beef",
      unit: "kg",
      quantity: 3.2,
      reorderLevel: 4,
      unitCost: 118,
      supplierId: "sup-heritage",
      linkedDishIds: ["dish-wagyu-mapo", "dish-short-rib"],
      autoDisableDishes: true,
      updatedAt: now
    },
    {
      id: "ing-douban",
      name: "3-Year Pixian Doubanjiang",
      category: "Ferments",
      unit: "jars",
      quantity: 6,
      reorderLevel: 5,
      unitCost: 22,
      supplierId: "sup-spice",
      linkedDishIds: ["dish-wagyu-mapo"],
      autoDisableDishes: false,
      updatedAt: now
    },
    {
      id: "ing-crab-roe",
      name: "Golden Crab Roe",
      category: "Seafood",
      unit: "kg",
      quantity: 1.8,
      reorderLevel: 2.5,
      unitCost: 92,
      supplierId: "sup-heritage",
      linkedDishIds: ["dish-xlb-crab"],
      autoDisableDishes: true,
      updatedAt: now
    },
    {
      id: "ing-flour",
      name: "Stone-Milled Winter Wheat Flour",
      category: "Pantry",
      unit: "kg",
      quantity: 26,
      reorderLevel: 10,
      unitCost: 3.5,
      supplierId: "sup-produce",
      linkedDishIds: ["dish-scallion-noodles", "dish-xlb-crab"],
      autoDisableDishes: false,
      updatedAt: now
    },
    {
      id: "ing-oolong",
      name: "Alishan High-Mountain Oolong",
      category: "Tea",
      unit: "kg",
      quantity: 2.4,
      reorderLevel: 1.2,
      unitCost: 140,
      supplierId: "sup-tea",
      linkedDishIds: ["dish-alishan-oolong"],
      autoDisableDishes: true,
      updatedAt: now
    },
    {
      id: "ing-matsutake",
      name: "Foraged Matsutake Mushrooms",
      category: "Produce",
      unit: "kg",
      quantity: 0.9,
      reorderLevel: 1.5,
      unitCost: 165,
      supplierId: "sup-produce",
      linkedDishIds: ["dish-matsutake-broth"],
      autoDisableDishes: false,
      updatedAt: now
    }
  ];
}
function dateOffset(daysAgo) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}
function createDefaultExpenses() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    {
      id: "exp-1",
      date: dateOffset(2),
      category: "ingredients",
      description: "Weekly heritage duck & poultry delivery",
      vendor: "Sonoma Heritage Poultry",
      amount: 640,
      status: "paid",
      createdAt: now
    },
    {
      id: "exp-2",
      date: dateOffset(4),
      category: "ingredients",
      description: "Wild mushrooms & heirloom greens restock",
      vendor: "Half Moon Bay Heirloom Farms",
      amount: 410,
      status: "paid",
      createdAt: now
    },
    {
      id: "exp-3",
      date: dateOffset(6),
      category: "labor",
      description: "Kitchen & dim sum brigade payroll cycle",
      vendor: "Internal Payroll",
      amount: 2450,
      status: "paid",
      createdAt: now
    },
    {
      id: "exp-4",
      date: dateOffset(8),
      category: "utilities",
      description: "Gas hearth, steam line & electricity",
      vendor: "Bay Civic Energy",
      amount: 520,
      status: "paid",
      createdAt: now
    },
    {
      id: "exp-5",
      date: dateOffset(10),
      category: "marketing",
      description: "Autumn tea salon print invitation cards",
      vendor: "Presswork SF",
      amount: 280,
      status: "paid",
      createdAt: now
    },
    {
      id: "exp-6",
      date: dateOffset(12),
      category: "ingredients",
      description: "Alishan oolong harvest reserve lot",
      vendor: "High-Mountain Leaf Collective",
      amount: 390,
      status: "pending",
      createdAt: now
    }
  ];
}
function createDefaultReviews() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    {
      id: "rev-1",
      customerName: "Adrian Mercer",
      email: "adrian@pacifictable.example",
      dishName: "Lacquered Heritage Duck",
      rating: 5,
      comment: "Whispering ceramic calm paired with unmistakable wok-hei and amber crisp duck skin.",
      verified: true,
      status: "published",
      createdAt: now
    },
    {
      id: "rev-2",
      customerName: "Dr. Grace Okafor",
      dishName: "Crab Roe Xiao Long Bao",
      rating: 5,
      comment: "Every fold held golden broth cleanly while dusk shifted the courtyard light.",
      verified: true,
      status: "published",
      createdAt: now
    },
    {
      id: "rev-3",
      customerName: "Kenji Watanabe",
      dishName: "Alishan High-Mountain Oolong",
      rating: 4.9,
      comment: "Remarkable tea temperature discipline and effortless harmony alongside roast courses.",
      verified: true,
      status: "published",
      createdAt: now
    },
    {
      id: "rev-4",
      customerName: "Hannah Brooks",
      dishName: "A5 Wagyu Mapo Tofu",
      rating: 4.6,
      comment: "Bold numbing perfume without overpowering the silky tofu. Fast pickup packaging.",
      verified: true,
      status: "pending",
      createdAt: now
    }
  ];
}
function createDefaultSubscribers() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    { id: "sub-1", email: "meiling.zhou@example.com", name: "Mei-Ling Zhou", source: "checkout", subscribedAt: now, active: true },
    { id: "sub-2", email: "julian.vance@example.com", name: "Julian Vance", source: "footer", subscribedAt: now, active: true },
    { id: "sub-3", email: "claire.dupont@example.com", name: "Claire Dupont", source: "popup", subscribedAt: now, active: true }
  ];
}
function createDefaultCampaigns() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    {
      id: "cmp-1",
      name: "Autumn Tea Salon Launch",
      channel: "email",
      status: "active",
      subject: "Complimentary high-mountain oolong with evening seating",
      audience: "All Subscribers",
      startDate: dateOffset(7),
      endDate: dateOffset(-30),
      couponCode: "FIRSTTEA",
      createdAt: now
    },
    {
      id: "cmp-2",
      name: "Midweek Pickup Privilege",
      channel: "banner",
      status: "active",
      subject: "15% off handcrafted dumplings & wok favorites",
      audience: "Repeat Pickup Guests",
      startDate: dateOffset(14),
      endDate: dateOffset(-21),
      couponCode: "CELADON15",
      createdAt: now
    },
    {
      id: "cmp-3",
      name: "Lunar Harvest Private Tasting",
      channel: "email",
      status: "scheduled",
      subject: "Early access for Celadon Suite tables",
      audience: "VIP Tier",
      startDate: dateOffset(-10),
      endDate: dateOffset(-45),
      couponCode: "AUTUMN20",
      createdAt: now
    }
  ];
}
function createDefaultLoyaltyTiers() {
  return [
    { id: "tier-mist", name: "Celadon Mist", minPoints: 0, multiplier: 1, perks: "Birthday tea carafe & early seasonal notes" },
    { id: "tier-kiln", name: "Kiln Member", minPoints: 500, multiplier: 1.25, perks: "Priority courtyard bookings & complimentary delivery" },
    { id: "tier-jade", name: "Midnight Jade", minPoints: 1500, multiplier: 1.5, perks: "Chef Counter invitations & private tea cellar access" }
  ];
}
function createDefaultDashboardWidgets() {
  return [
    { id: "revenue_overview", label: "Revenue Overview", visible: true, size: "compact", sortOrder: 1 },
    { id: "today_orders", label: "Active & Total Orders", visible: true, size: "compact", sortOrder: 2 },
    { id: "pending_orders", label: "Average Order Value", visible: true, size: "compact", sortOrder: 3 },
    { id: "active_reservations", label: "Active Reservations", visible: true, size: "compact", sortOrder: 4 },
    { id: "sales_chart", label: "Revenue vs Expenses Chart", visible: true, size: "wide", sortOrder: 5 },
    { id: "order_status_donut", label: "Order Status Distribution", visible: true, size: "compact", sortOrder: 6 },
    { id: "popular_dishes", label: "Popular Dishes", visible: true, size: "compact", sortOrder: 7 },
    { id: "recent_transactions", label: "Recent Transactions", visible: true, size: "wide", sortOrder: 8 },
    { id: "low_stock_alerts", label: "Low-Stock Alerts", visible: true, size: "compact", sortOrder: 9 },
    { id: "recent_reviews", label: "Recent Guest Reviews", visible: true, size: "compact", sortOrder: 10 },
    { id: "customer_activity", label: "Customer Activity", visible: true, size: "compact", sortOrder: 11 },
    { id: "business_performance", label: "Business Health Snapshot", visible: true, size: "wide", sortOrder: 12 }
  ];
}
function createDefaultNotifications() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    {
      id: "ntf-1",
      type: "inventory",
      title: "Low stock: A5 Wagyu Brisket",
      message: "Current inventory (3.2 kg) is below reorder threshold (4.0 kg).",
      severity: "warning",
      read: false,
      createdAt: now
    },
    {
      id: "ntf-2",
      type: "inventory",
      title: "Low stock: Golden Crab Roe",
      message: "1.8 kg remaining \u2014 linked to Crab Roe Xiao Long Bao auto-availability.",
      severity: "warning",
      read: false,
      createdAt: now
    },
    {
      id: "ntf-3",
      type: "review",
      title: "New guest review awaiting moderation",
      message: "Hannah Brooks rated A5 Wagyu Mapo Tofu 4.6 / 5.",
      severity: "info",
      read: false,
      createdAt: now
    }
  ];
}
function createDefaultAuditLogs() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    {
      id: "aud-1",
      actorName: "System",
      actorRole: "system",
      action: "INITIALIZE",
      resource: "cms_config",
      detail: "Initialized dynamic homepage builder, 9 editable pages, and four time-based themes.",
      createdAt: now
    }
  ];
}

// server/store.ts
var IMG_HERO2 = "/src/assets/images/hero_celadon_banquet_1797610722983.jpg";
var IMG_XLB2 = "/src/assets/images/dish_xiaolongbao_steam_1797610722618.jpg";
var IMG_MAPO2 = "/src/assets/images/dish_mapo_wagyu_1797610722951.jpg";
var IMG_NOODLES2 = "/src/assets/images/dish_wok_noodles_1797610723227.jpg";
var IMG_INTERIOR2 = "/src/assets/images/interior_dining_courtyard_1797610724659.jpg";
var IMG_CHEF2 = "/src/assets/images/chef_artisan_portrait_1797610725495.jpg";
var IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
var SEED_STORE_PATH = path.resolve(process.cwd(), "data", "store.json");
var DATA_DIR = IS_VERCEL ? path.join(os.tmpdir(), "qingci-data") : path.resolve(process.cwd(), "data");
var UPLOADS_DIR = path.resolve(DATA_DIR, "uploads");
var STORE_PATH = path.resolve(DATA_DIR, "store.json");
function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}
function isoDaysAgo(daysAgo, hour = 19, minute = 0) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}
function dateDaysFromNow(daysDelta) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() + daysDelta);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function createInitialStore() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const categories = [
    {
      id: "cat-starters",
      slug: "signature-starters",
      name: "Signature Starters",
      chineseName: "\u51C9\u54C1\u524D\u83DC",
      description: "Cold-cured botanicals, delicate pickles, and crisp architectural small plates.",
      sortOrder: 1,
      imageUrl: IMG_HERO2,
      visualTone: "#2C5E4F"
    },
    {
      id: "cat-soups",
      slug: "traditional-soups",
      name: "Traditional Soups",
      chineseName: "\u53E4\u6CD5\u7096\u6C64",
      description: "Double-boiled mineral broths infused slowly in hand-thrown clay vessels.",
      sortOrder: 2,
      imageUrl: IMG_XLB2,
      visualTone: "#55603E"
    },
    {
      id: "cat-dumplings",
      slug: "handmade-dumplings",
      name: "Handmade Dumplings",
      chineseName: "\u624B\u5DE5\u70B9\u5FC3",
      description: "Eighteen-fold soup dumplings and pleated silk-skin parcels steamed to order.",
      sortOrder: 3,
      imageUrl: IMG_XLB2,
      visualTone: "#6E5B49"
    },
    {
      id: "cat-noodles",
      slug: "wok-fried-noodles",
      name: "Wok-Fried Noodles",
      chineseName: "\u9505\u6C14\u9762\u70B9",
      description: "Hand-pulled ribbons kissed by cast-iron flame and aged dark soy emulsions.",
      sortOrder: 4,
      imageUrl: IMG_NOODLES2,
      visualTone: "#B4532A"
    },
    {
      id: "cat-fried-rice",
      slug: "signature-fried-rice",
      name: "Signature Fried Rice",
      chineseName: "\u91D1\u7C92\u7092\u996D",
      description: "Dry-aged Wuchang jasmine rice tossed over roaring heat until every grain sings.",
      sortOrder: 5,
      imageUrl: IMG_NOODLES2,
      visualTone: "#C28426"
    },
    {
      id: "cat-chicken",
      slug: "chinese-chicken",
      name: "Chinese Chicken",
      chineseName: "\u73CD\u79BD\u7F8E\u9994",
      description: "Free-range poultry lacquered with mountain honey, Shaoxing wine, and white tea.",
      sortOrder: 6,
      imageUrl: IMG_HERO2,
      visualTone: "#8C4D33"
    },
    {
      id: "cat-beef",
      slug: "premium-beef",
      name: "Premium Beef",
      chineseName: "\u5FA1\u54C1\u548C\u725B",
      description: "Marbled cuts married with fermented black beans, green Sichuan peppercorn, and smoke.",
      sortOrder: 7,
      imageUrl: IMG_MAPO2,
      visualTone: "#7E3F52"
    },
    {
      id: "cat-seafood",
      slug: "seafood-selection",
      name: "Seafood Selection",
      chineseName: "\u6C5F\u6D77\u9C9C\u80B4",
      description: "Line-caught coastal delicacies steamed gently with ginger oil and vintage rice wine.",
      sortOrder: 8,
      imageUrl: IMG_HERO2,
      visualTone: "#2E6F5E"
    },
    {
      id: "cat-vegetarian",
      slug: "vegetarian-collection",
      name: "Vegetarian Collection",
      chineseName: "\u5C71\u91CE\u7D20\u97F5",
      description: "Foraged mountain fungi, stone-ground silken tofu, and seasonal heirloom greens.",
      sortOrder: 9,
      imageUrl: IMG_NOODLES2,
      visualTone: "#4F635B"
    },
    {
      id: "cat-chef",
      slug: "chefs-signature",
      name: "Chef's Signature",
      chineseName: "\u4E3B\u53A8\u5178\u85CF",
      description: "Limited-service heirloom compositions led by Executive Chef Lin Wei.",
      sortOrder: 10,
      imageUrl: IMG_CHEF2,
      visualTone: "#A37B46"
    },
    {
      id: "cat-desserts",
      slug: "desserts",
      name: "Desserts",
      chineseName: "\u96C5\u97F5\u751C\u54C1",
      description: "Low-sugar botanical finales with osmanthus jelly, roasted oolong, and black sesame.",
      sortOrder: 11,
      imageUrl: IMG_INTERIOR2,
      visualTone: "#8D6E63"
    },
    {
      id: "cat-beverages",
      slug: "beverages",
      name: "Beverages",
      chineseName: "\u8317\u8336\u4F73\u917F",
      description: "Single-origin high-mountain oolongs, cold-brewed infusions, and house zero-proof elixirs.",
      sortOrder: 12,
      imageUrl: IMG_INTERIOR2,
      visualTone: "#3B5249"
    }
  ];
  const dishes = [
    {
      id: "dish-peking-duck",
      slug: "lacquered-peking-duck",
      categoryId: "cat-chef",
      name: "Lacquered Heritage Duck",
      chineseName: "\u9752\u74F7\u679C\u6728\u70E4\u9E2D",
      description: "48-hour air-dried duck glazed with jujube honey and sliced tableside over charred cedar.",
      longDescription: "Hung in our cedar drying vault for two full days, basted with aged maltose and red jujube reduction, then roasted slowly over orchard applewood until the skin shatters like glazed porcelain. Served with warm lotus pancakes, young scallions, and house-fermented sweet bean.",
      price: 68,
      discountPrice: null,
      imageUrl: IMG_HERO2,
      galleryAccent: "#2C5E4F",
      ingredients: ["Heritage duck", "Jujube honey", "Chinkiang vinegar", "Lotus pancakes", "Pickled plum", "Heirloom scallion"],
      dietaryTags: ["Dairy-Free"],
      spiceLevel: 0,
      customizations: [
        {
          id: "size",
          name: "Portion",
          required: true,
          choices: [
            { id: "half", label: "Half Bird (2 guests)", priceDelta: 0 },
            { id: "whole", label: "Whole Bird (4 guests)", priceDelta: 56 }
          ]
        },
        {
          id: "accompaniment",
          name: "Extra Service",
          required: false,
          choices: [
            { id: "none", label: "Classic Service", priceDelta: 0 },
            { id: "caviar", label: "Osetra Caviar Supplement", priceDelta: 34 },
            { id: "pancakes", label: "Additional Pancake Basket", priceDelta: 8 }
          ]
        }
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 28,
      calories: 780,
      servingNote: "Carved in two courses upon request",
      createdAt: isoDaysAgo(45),
      updatedAt: now
    },
    {
      id: "dish-xlb-crab",
      slug: "crab-roe-xiao-long-bao",
      categoryId: "cat-dumplings",
      name: "Crab Roe Xiao Long Bao",
      chineseName: "\u87F9\u7C89\u5C0F\u7B3C\u5305",
      description: "Six 18-fold translucent soup dumplings brimming with golden hairy crab broth.",
      longDescription: "Each parcel is hand-rolled to a paper-thin 4.5-gram wrapper and folded eighteen times around Berkshire pork, sweet blue crab roe, and twelve-hour ginger consomm\xE9. Served steaming in woven bamboo with aged Chinkiang vinegar and slivered young ginger.",
      price: 24,
      discountPrice: 21,
      imageUrl: IMG_XLB2,
      galleryAccent: "#6E5B49",
      ingredients: ["Berkshire pork", "Sweet crab roe", "Ginger thread", "Chinkiang vinegar", "Unbleached pastry flour"],
      dietaryTags: ["Contains Shellfish", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [
        {
          id: "count",
          name: "Steamer Size",
          required: true,
          choices: [
            { id: "six", label: "6 Pieces", priceDelta: 0 },
            { id: "nine", label: "9 Pieces", priceDelta: 10 }
          ]
        },
        {
          id: "dip",
          name: "Vinegar Pairing",
          required: false,
          choices: [
            { id: "classic", label: "Aged Black Vinegar & Ginger", priceDelta: 0 },
            { id: "chili", label: "Smoked Chili Oil Supplement", priceDelta: 2 }
          ]
        }
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 14,
      calories: 410,
      servingNote: "Allow 45 seconds before first bite",
      createdAt: isoDaysAgo(40),
      updatedAt: now
    },
    {
      id: "dish-wagyu-mapo",
      slug: "wagyu-mapo-tofu",
      categoryId: "cat-beef",
      name: "A5 Wagyu Mapo Tofu",
      chineseName: "\u548C\u725B\u9EBB\u5A46\u8C46\u8150",
      description: "Hand-set silken tofu braised with dry-aged Wagyu, three-year Pixian bean paste, and numbing red peppercorn.",
      longDescription: "Our signature homage to Chengdu balances velvety custardy tofu against finely diced seared A5 Wagyu, fermented Pixian doubanjiang aged in earthenware crocks, and cold-pressed Hanyuan red Sichuan peppercorn oil for a lingering citrus-floral warmth.",
      price: 38,
      discountPrice: null,
      imageUrl: IMG_MAPO2,
      galleryAccent: "#7E3F52",
      ingredients: ["A5 Wagyu beef", "House silken tofu", "Aged Pixian doubanjiang", "Sichuan peppercorn", "Leek greens"],
      dietaryTags: ["Dairy-Free"],
      spiceLevel: 2,
      customizations: [
        {
          id: "spice",
          name: "Heat Level",
          required: true,
          choices: [
            { id: "mild", label: "Gentle Warmth", priceDelta: 0 },
            { id: "medium", label: "Classic Chengdu", priceDelta: 0 },
            { id: "fiery", label: "Extra Mala Numbing", priceDelta: 1 }
          ]
        },
        {
          id: "rice",
          name: "Add Rice",
          required: false,
          choices: [
            { id: "none", label: "No Rice", priceDelta: 0 },
            { id: "wuchang", label: "Steamed Wuchang Rice", priceDelta: 5 }
          ]
        }
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 16,
      calories: 620,
      servingNote: "Served bubbling in fired stoneware",
      createdAt: isoDaysAgo(40),
      updatedAt: now
    },
    {
      id: "dish-sesame-noodles",
      slug: "wok-seared-dan-dan-noodles",
      categoryId: "cat-noodles",
      name: "Charred Scallion Sesame Noodles",
      chineseName: "\u7126\u8471\u9ED1\u9EBB\u624B\u64C0\u9762",
      description: "Hand-pulled alkaline noodles tossed in toasted sesame chili emulsion with blistered baby bok choy.",
      longDescription: "Pulled daily from stone-milled winter wheat and dropped over a roaring carbon-steel wok for subtle smoke. Dressed in roasted white sesame paste, crispy golden garlic chips, sweet soy reduction, and blistered heirloom baby bok choy.",
      price: 22,
      discountPrice: null,
      imageUrl: IMG_NOODLES2,
      galleryAccent: "#B4532A",
      ingredients: ["Hand-pulled wheat noodles", "Roasted sesame paste", "Baby bok choy", "Garlic crisps", "Black soy glaze"],
      dietaryTags: ["Vegetarian", "Vegan", "Dairy-Free", "Contains Nuts"],
      spiceLevel: 1,
      customizations: [
        {
          id: "protein",
          name: "Add Topping",
          required: false,
          choices: [
            { id: "veg", label: "Keep Botanical (Vegan)", priceDelta: 0 },
            { id: "pork", label: "Crisp Heritage Pork", priceDelta: 6 },
            { id: "egg", label: "Soy-Cured Ajitama Egg", priceDelta: 4 }
          ]
        },
        {
          id: "spice",
          name: "Chili Crisp",
          required: true,
          choices: [
            { id: "mild", label: "Lightly Dressed", priceDelta: 0 },
            { id: "medium", label: "House Chili Oil", priceDelta: 0 }
          ]
        }
      ],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 12,
      calories: 540,
      servingNote: "Toss immediately while glossy",
      createdAt: isoDaysAgo(38),
      updatedAt: now
    },
    {
      id: "dish-emerald-cucumber",
      slug: "smashed-emerald-cucumber",
      categoryId: "cat-starters",
      name: "Emerald Persian Cucumber",
      chineseName: "\u9752\u7389\u62CD\u9EC4\u74DC",
      description: "Crisp ribboned cucumbers dressed in white soy, toasted perilla oil, and aged rice vinegar.",
      longDescription: "Chilled Persian cucumbers lightly smashed for bright crunch, marinated in white balsamic rice vinegar, green garlic confit, and aromatic cold-pressed perilla seed oil.",
      price: 14,
      discountPrice: null,
      imageUrl: IMG_HERO2,
      galleryAccent: "#2C5E4F",
      ingredients: ["Persian cucumber", "Perilla oil", "White soy", "Aged rice vinegar", "Sesame"],
      dietaryTags: ["Vegetarian", "Vegan", "Dairy-Free"],
      spiceLevel: 1,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: true,
      prepMinutes: 6,
      calories: 140,
      servingNote: "Served chilled",
      createdAt: isoDaysAgo(35),
      updatedAt: now
    },
    {
      id: "dish-drunken-abalone",
      slug: "shaoxing-drunken-abalone",
      categoryId: "cat-starters",
      name: "Aged Shaoxing Abalone",
      chineseName: "\u82B1\u96D5\u51B0\u9547\u9C8D\u9C7C",
      description: "Tender steamed abalone steeped overnight in 12-year yellow rice wine and white lotus petals.",
      longDescription: "Poached gently to retain oceanic sweetness, then rested in an aromatic cold infusion of vintage Shaoxing wine, rock sugar, tangerine peel, and chrysanthemum.",
      price: 29,
      discountPrice: null,
      imageUrl: IMG_XLB2,
      galleryAccent: "#2E6F5E",
      ingredients: ["Pacific abalone", "12-year Shaoxing wine", "Aged tangerine peel", "Chrysanthemum"],
      dietaryTags: ["Contains Shellfish", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 8,
      calories: 210,
      servingNote: "Chilled porcelain presentation",
      createdAt: isoDaysAgo(35),
      updatedAt: now
    },
    {
      id: "dish-matsutake-broth",
      slug: "double-boiled-matsutake-soup",
      categoryId: "cat-soups",
      name: "Double-Boiled Matsutake Consomm\xE9",
      chineseName: "\u677E\u8338\u6E05\u7096\u7AF9\u836A\u6C64",
      description: "Crystal-clear eight-hour capon broth poured tableside over wild pine mushrooms and bamboo pith.",
      longDescription: "Slow-steamed in sealed celadon teapots to trap every fragrant volatile oil of wild Yunnan matsutake, delicate bamboo pith, and sweet wolfberry.",
      price: 26,
      discountPrice: null,
      imageUrl: IMG_XLB2,
      galleryAccent: "#55603E",
      ingredients: ["Wild matsutake", "Bamboo pith", "Heritage capon broth", "Goji berry", "Young ginger"],
      dietaryTags: ["Gluten-Free", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [
        {
          id: "style",
          name: "Broth Base",
          required: true,
          choices: [
            { id: "capon", label: "Golden Capon Consomm\xE9", priceDelta: 0 },
            { id: "veg", label: "Roasted Kelp & Mushroom (Vegan)", priceDelta: 0 }
          ]
        }
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 10,
      calories: 180,
      servingNote: "Poured from individual clay teapot",
      createdAt: isoDaysAgo(32),
      updatedAt: now
    },
    {
      id: "dish-hot-sour",
      slug: "black-vinegar-wild-mushroom-soup",
      categoryId: "cat-soups",
      name: "Smoked Black Vinegar Soup",
      chineseName: "\u9648\u918B\u91CE\u83CC\u9178\u8FA3\u7FB9",
      description: "A silkier, balanced take on classic hot-and-sour with wood ear, lily buds, and white pepper.",
      longDescription: "Crafted with ten-year aged Shanxi vinegar, freshly cracked Sarawak white pepper, heirloom silken tofu ribbons, and golden shiitake julienne.",
      price: 18,
      discountPrice: null,
      imageUrl: IMG_MAPO2,
      galleryAccent: "#8C4D33",
      ingredients: ["Shanxi aged vinegar", "Wood ear mushroom", "Silken tofu", "Sarawak white pepper", "Lily buds"],
      dietaryTags: ["Vegetarian", "Dairy-Free"],
      spiceLevel: 2,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 10,
      calories: 220,
      servingNote: "Serves 1\u20132",
      createdAt: isoDaysAgo(32),
      updatedAt: now
    },
    {
      id: "dish-truffle-har-gow",
      slug: "black-truffle-har-gow",
      categoryId: "cat-dumplings",
      name: "Black Truffle Crystal Har Gow",
      chineseName: "\u9ED1\u677E\u9732\u6C34\u6676\u867E\u997A",
      description: "Four pleated crystal-skin dumplings folded with sweet wild tiger prawn and winter truffle.",
      longDescription: "Steamed in translucent wheat-starch pastry until pearlescent, filled with hand-chopped wild shrimp, crisp winter bamboo shoot, and aromatic black truffle butter.",
      price: 22,
      discountPrice: null,
      imageUrl: IMG_XLB2,
      galleryAccent: "#6E5B49",
      ingredients: ["Wild tiger prawn", "Winter black truffle", "Bamboo shoot", "Wheat starch wrapper"],
      dietaryTags: ["Contains Shellfish"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 12,
      calories: 290,
      servingNote: "Steamed to order",
      createdAt: isoDaysAgo(30),
      updatedAt: now
    },
    {
      id: "dish-scallion-wonton",
      slug: "chili-oil-prawn-wontons",
      categoryId: "cat-dumplings",
      name: "Red Oil Heritage Wontons",
      chineseName: "\u7EA2\u6CB9\u9C9C\u867E\u6284\u624B",
      description: "Silky folded wontons resting in fragrant sweet soy, toasted peanut, and aromatic chili oil.",
      longDescription: "Thin handmade wrappers embrace Berkshire pork and sweet shrimp, glossed with house-steeped star anise chili oil and aged black vinegar.",
      price: 19,
      discountPrice: null,
      imageUrl: IMG_MAPO2,
      galleryAccent: "#B4532A",
      ingredients: ["Heritage pork", "Wild shrimp", "House chili oil", "Sweet dark soy", "Cilantro"],
      dietaryTags: ["Contains Shellfish", "Contains Nuts", "Dairy-Free"],
      spiceLevel: 2,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 11,
      calories: 380,
      servingNote: "6 pieces per bowl",
      createdAt: isoDaysAgo(30),
      updatedAt: now
    },
    {
      id: "dish-lobster-efu",
      slug: "ginger-scallion-lobster-noodles",
      categoryId: "cat-noodles",
      name: "Ginger-Scallion Lobster Yi Mein",
      chineseName: "\u59DC\u8471\u9F99\u867E\u4F0A\u9762",
      description: "Braised golden egg noodles cradling sweet butter-poached lobster tail and charred ginger.",
      longDescription: "Bouncy braised yi mein noodles soak up rich crustacean jus perfumed with young yellow chives, ginger oil, and Shaoxing reduction.",
      price: 46,
      discountPrice: null,
      imageUrl: IMG_NOODLES2,
      galleryAccent: "#B4532A",
      ingredients: ["Maine lobster tail", "Yi mein egg noodles", "Yellow chives", "Ginger", "Shaoxing wine"],
      dietaryTags: ["Contains Shellfish"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 20,
      calories: 690,
      servingNote: "Ideal for sharing",
      createdAt: isoDaysAgo(28),
      updatedAt: now
    },
    {
      id: "dish-golden-fried-rice",
      slug: "golden-egg-wuchang-fried-rice",
      categoryId: "cat-fried-rice",
      name: "Imperial Golden Wuchang Rice",
      chineseName: "\u7FE1\u7FE0\u91D1\u7C92\u7092\u996D",
      description: "Each jasmine grain lacquered in pasture-raised egg yolk with sweet jade scallop and crisp ginger.",
      longDescription: "Using single-harvest Wuchang rice lightly dried overnight, stir-fried at peak wok-hei heat with golden yolk emulsion, seared Hokkaido scallop, and fragrant scallion ash.",
      price: 28,
      discountPrice: 25,
      imageUrl: IMG_NOODLES2,
      galleryAccent: "#C28426",
      ingredients: ["Wuchang jasmine rice", "Pasture egg yolk", "Hokkaido scallop", "Crisp ginger", "Chive"],
      dietaryTags: ["Contains Shellfish", "Gluten-Free", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [
        {
          id: "addon",
          name: "Enhancement",
          required: false,
          choices: [
            { id: "classic", label: "Classic Scallop", priceDelta: 0 },
            { id: "crab", label: "Extra Blue Crab Meat", priceDelta: 12 }
          ]
        }
      ],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 14,
      calories: 560,
      servingNote: "High-flame cast-iron finish",
      createdAt: isoDaysAgo(26),
      updatedAt: now
    },
    {
      id: "dish-black-garlic-rice",
      slug: "black-garlic-mushroom-fried-rice",
      categoryId: "cat-fried-rice",
      name: "Aged Black Garlic Fried Rice",
      chineseName: "\u9ED1\u849C\u91CE\u83CC\u7092\u996D",
      description: "Smoky wok-tossed rice with fermented black garlic, maitake mushrooms, and crisp pine nuts.",
      longDescription: "Deeply savory and completely plant-based, combining slow-fermented sweet black garlic paste with crispy roasted maitake clusters and toasted pine nuts.",
      price: 22,
      discountPrice: null,
      imageUrl: IMG_NOODLES2,
      galleryAccent: "#55603E",
      ingredients: ["Wuchang rice", "Black garlic", "Maitake mushroom", "Pine nuts", "Tamari"],
      dietaryTags: ["Vegetarian", "Vegan", "Gluten-Free", "Dairy-Free", "Contains Nuts"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 12,
      calories: 480,
      servingNote: "Gluten-free certified tamari",
      createdAt: isoDaysAgo(25),
      updatedAt: now
    },
    {
      id: "dish-tea-chicken",
      slug: "longjing-tea-smoked-chicken",
      categoryId: "cat-chicken",
      name: "Longjing Tea-Smoked Chicken",
      chineseName: "\u9F99\u4E95\u70DF\u718F\u7AE5\u5B50\u9E21",
      description: "Half heritage chicken cold-smoked over West Lake green tea leaves and camphor wood.",
      longDescription: "Brined for twenty-four hours in star anise and white peppercorn, gently steamed, then smoked under a glass cloche with roasted Dragon Well tea and toasted brown rice.",
      price: 34,
      discountPrice: null,
      imageUrl: IMG_HERO2,
      galleryAccent: "#8C4D33",
      ingredients: ["Free-range chicken", "Longjing green tea", "Sichuan salt", "Star anise", "Ginger scallion sauce"],
      dietaryTags: ["Gluten-Free", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 18,
      calories: 610,
      servingNote: "Accompanied by smoked sea salt",
      createdAt: isoDaysAgo(24),
      updatedAt: now
    },
    {
      id: "dish-chongqing-chicken",
      slug: "crispy-chongqing-mala-chicken",
      categoryId: "cat-chicken",
      name: "Chongqing Aromatic Chili Chicken",
      chineseName: "\u6B4C\u4E50\u5C71\u8FA3\u5B50\u9E21",
      description: "Crisp organic chicken thighs tossed in heirloom dried chilies, toasted sesame, and sweet basil.",
      longDescription: "A refined expression of the beloved Sichuan classic \u2014 crackling boneless chicken buried in mild-to-hot toasted Erjingtiao chilies and fragrant green peppercorns.",
      price: 27,
      discountPrice: null,
      imageUrl: IMG_MAPO2,
      galleryAccent: "#B4532A",
      ingredients: ["Organic chicken thigh", "Erjingtiao dried chili", "Green Sichuan peppercorn", "Thai basil", "Sesame"],
      dietaryTags: ["Dairy-Free"],
      spiceLevel: 3,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 15,
      calories: 640,
      servingNote: "Aromatic bold spice profile",
      createdAt: isoDaysAgo(24),
      updatedAt: now
    },
    {
      id: "dish-short-rib",
      slug: "black-vinegar-glazed-short-rib",
      categoryId: "cat-beef",
      name: "Aged Vinegar Charred Short Rib",
      chineseName: "\u9648\u918B\u7126\u9999\u725B\u5C0F\u6392",
      description: "Twelve-hour braised prime short rib caramelized in pomegranate molasses and Chinkiang glaze.",
      longDescription: "Fork-tender bone-in short rib glazed repeatedly over open charcoal until deep mahogany, resting atop charred pearl onions and pickled lotus root.",
      price: 54,
      discountPrice: null,
      imageUrl: IMG_MAPO2,
      galleryAccent: "#7E3F52",
      ingredients: ["Prime beef short rib", "Chinkiang black vinegar", "Lotus root", "Pearl onion", "Star anise"],
      dietaryTags: ["Dairy-Free"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 22,
      calories: 820,
      servingNote: "Recommended with Wuchang rice",
      createdAt: isoDaysAgo(22),
      updatedAt: now
    },
    {
      id: "dish-sea-bass",
      slug: "steamed-wild-sea-bass",
      categoryId: "cat-seafood",
      name: "Steamed Wild Sea Bass",
      chineseName: "\u6E05\u84B8\u91CE\u751F\u6D77\u9C88",
      description: "Delicate white fillet dressed in sizzling scallion oil, sweet soy, and golden julienned ginger.",
      longDescription: "Line-caught sea bass gently steamed to silky flake, finished tableside with smoking peanut oil poured over tender scallion curls and aged house fish soy.",
      price: 42,
      discountPrice: null,
      imageUrl: IMG_HERO2,
      galleryAccent: "#2E6F5E",
      ingredients: ["Wild sea bass", "Aged sweet soy", "Young ginger", "Spring scallion", "Coriander"],
      dietaryTags: ["Gluten-Free", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 18,
      calories: 430,
      servingNote: "Table-finished aromatic oil",
      createdAt: isoDaysAgo(20),
      updatedAt: now
    },
    {
      id: "dish-typhoon-prawns",
      slug: "typhoon-shelter-tiger-prawns",
      categoryId: "cat-seafood",
      name: "Typhoon Shelter Tiger Prawns",
      chineseName: "\u907F\u98CE\u5858\u9ED1\u864E\u867E",
      description: "Crisp jumbo prawns buried in golden fried garlic crumbs, fermented black beans, and sea salt.",
      longDescription: "Inspired by Hong Kong harbor kitchens, featuring flaky golden garlic crisp, delicate red chili curls, and springy sweet wild prawns.",
      price: 36,
      discountPrice: null,
      imageUrl: IMG_NOODLES2,
      galleryAccent: "#C28426",
      ingredients: ["Wild black tiger prawns", "Crispy garlic", "Fermented black bean", "Red chili", "Scallion"],
      dietaryTags: ["Contains Shellfish", "Dairy-Free"],
      spiceLevel: 1,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 15,
      calories: 510,
      servingNote: "Served shell-on for flavor",
      createdAt: isoDaysAgo(20),
      updatedAt: now
    },
    {
      id: "dish-braised-eggplant",
      slug: "miso-yu-xiang-eggplant",
      categoryId: "cat-vegetarian",
      name: "Claypot Yu-Xiang Eggplant",
      chineseName: "\u9C7C\u9999\u7802\u9505\u8304\u5B50",
      description: "Velvety Japanese eggplant lacquered with pickled chili garlic sauce, wood ear, and crisp basil.",
      longDescription: "Flash-seared until tender inside and caramelized outside, braised briefly in tangy-sweet pickled chili emulsion and finished with fresh purple basil.",
      price: 20,
      discountPrice: null,
      imageUrl: IMG_MAPO2,
      galleryAccent: "#4F635B",
      ingredients: ["Japanese eggplant", "Pickled red chili", "Wood ear mushroom", "Garlic", "Purple basil"],
      dietaryTags: ["Vegetarian", "Vegan", "Dairy-Free"],
      spiceLevel: 2,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 13,
      calories: 320,
      servingNote: "Served in heated clay vessel",
      createdAt: isoDaysAgo(18),
      updatedAt: now
    },
    {
      id: "dish-charred-gai-lan",
      slug: "charred-gai-lan-mushroom-jus",
      categoryId: "cat-vegetarian",
      name: "Charred Gai Lan & Shiitake Jus",
      chineseName: "\u70AD\u70E4\u82A5\u5170\u7D20\u869D\u6CB9",
      description: "Crisp Chinese broccoli kissed by high flame with roasted shiitake velvet reduction.",
      longDescription: "Blanched briefly and blistered over hot iron to preserve jade snap, finished with slow-reduced mushroom oyster sauce and golden shallots.",
      price: 16,
      discountPrice: null,
      imageUrl: IMG_NOODLES2,
      galleryAccent: "#2C5E4F",
      ingredients: ["Organic gai lan", "Shiitake mushroom reduction", "Crispy shallot", "Garlic oil"],
      dietaryTags: ["Vegetarian", "Vegan", "Gluten-Free", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: true,
      prepMinutes: 9,
      calories: 165,
      servingNote: "Seasonal local farm harvest",
      createdAt: isoDaysAgo(18),
      updatedAt: now
    },
    {
      id: "dish-osmanthus-jelly",
      slug: "osmanthus-pear-panna-cotta",
      categoryId: "cat-desserts",
      name: "Osmanthus & Poached Pear Silk",
      chineseName: "\u6842\u82B1\u96EA\u68A8\u51DD\u9732",
      description: "Delicate almond milk curd crowned with translucent honey-osmanthus jelly and crisp pear.",
      longDescription: "Stone-ground apricot kernel custard with barely-there sweetness, layered with golden autumn osmanthus blossoms suspended in chilled spring water gel.",
      price: 15,
      discountPrice: null,
      imageUrl: IMG_INTERIOR2,
      galleryAccent: "#A37B46",
      ingredients: ["Apricot kernel milk", "Golden osmanthus blossom", "Asian pear", "Raw mountain honey"],
      dietaryTags: ["Vegetarian", "Gluten-Free", "Contains Nuts"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: true,
      prepMinutes: 5,
      calories: 240,
      servingNote: "Chilled porcelain coupe",
      createdAt: isoDaysAgo(15),
      updatedAt: now
    },
    {
      id: "dish-sesame-mille",
      slug: "roasted-black-sesame-tart",
      categoryId: "cat-desserts",
      name: "Roasted Black Sesame & Oolong Tart",
      chineseName: "\u9ED1\u829D\u9EBB\u4E4C\u9F99\u8336\u5854",
      description: "Dark stone-milled sesame ganache folded with smoked Da Hong Pao cream and sea salt.",
      longDescription: "Intensely nutty roasted black sesame custard inside a crisp buckwheat cocoa shell, paired with lightly whipped charcoal-roasted oolong cream.",
      price: 16,
      discountPrice: null,
      imageUrl: IMG_INTERIOR2,
      galleryAccent: "#3B5249",
      ingredients: ["Black sesame paste", "Da Hong Pao oolong", "Buckwheat shell", "Sea salt"],
      dietaryTags: ["Vegetarian"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: 5,
      calories: 310,
      servingNote: "Served with roasted barley crisp",
      createdAt: isoDaysAgo(15),
      updatedAt: now
    },
    {
      id: "dish-alishan-oolong",
      slug: "alishan-high-mountain-oolong",
      categoryId: "cat-beverages",
      name: "Alishan High-Mountain Oolong",
      chineseName: "\u963F\u91CC\u5C71\u6E05\u9999\u4E4C\u9F99",
      description: "Whole-leaf spring harvest brewed gongfu style with orchid aromatics and creamy finish.",
      longDescription: "Sourced from 1,400-meter mist-shrouded gardens, steeped in handmade Yixing-inspired celadon vessels for three fragrant infusions.",
      price: 12,
      discountPrice: null,
      imageUrl: IMG_INTERIOR2,
      galleryAccent: "#2C5E4F",
      ingredients: ["Single-origin Alishan tea leaves", "Filtered spring water"],
      dietaryTags: ["Vegetarian", "Vegan", "Gluten-Free", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [
        {
          id: "temp",
          name: "Service",
          required: true,
          choices: [
            { id: "hot", label: "Hot Gongfu Pot", priceDelta: 0 },
            { id: "cold", label: "24-Hour Cold Brew Carafe", priceDelta: 2 }
          ]
        }
      ],
      available: true,
      popular: true,
      chefSpecial: true,
      seasonal: false,
      prepMinutes: 5,
      calories: 0,
      servingNote: "Includes three complimentary steeps",
      createdAt: isoDaysAgo(12),
      updatedAt: now
    },
    {
      id: "dish-plum-elixir",
      slug: "smoked-plum-yuzu-elixir",
      categoryId: "cat-beverages",
      name: "Smoked Plum & Yuzu Tonic",
      chineseName: "\u4E4C\u6885\u67DA\u5B50\u6C14\u6CE1\u996E",
      description: "Zero-proof botanical spritz of house-brewed smoked plum tea, fresh yuzu, and tonic.",
      longDescription: "A modern interpretation of traditional Beijing suanmeitang crafted with dried dark plum, hawthorn berry, pressed yuzu juice, and fine mineral bubbles.",
      price: 11,
      discountPrice: null,
      imageUrl: IMG_HERO2,
      galleryAccent: "#7E3F52",
      ingredients: ["Smoked dark plum", "Hawthorn berry", "Fresh yuzu", "Osmanthus", "Mineral soda"],
      dietaryTags: ["Vegetarian", "Vegan", "Gluten-Free", "Dairy-Free"],
      spiceLevel: 0,
      customizations: [],
      available: true,
      popular: true,
      chefSpecial: false,
      seasonal: true,
      prepMinutes: 4,
      calories: 95,
      servingNote: "Zero-proof house elixir",
      createdAt: isoDaysAgo(12),
      updatedAt: now
    }
  ];
  const tables = [
    { id: "tbl-c1", label: "C1", zone: "Courtyard", capacity: 2, minGuests: 1, isActive: true },
    { id: "tbl-c2", label: "C2", zone: "Courtyard", capacity: 4, minGuests: 2, isActive: true },
    { id: "tbl-c3", label: "C3", zone: "Courtyard", capacity: 4, minGuests: 2, isActive: true },
    { id: "tbl-m1", label: "M1", zone: "Main Hall", capacity: 2, minGuests: 1, isActive: true },
    { id: "tbl-m2", label: "M2", zone: "Main Hall", capacity: 4, minGuests: 2, isActive: true },
    { id: "tbl-m3", label: "M3", zone: "Main Hall", capacity: 6, minGuests: 3, isActive: true },
    { id: "tbl-m4", label: "M4", zone: "Main Hall", capacity: 6, minGuests: 3, isActive: true },
    { id: "tbl-k1", label: "K1", zone: "Counter", capacity: 2, minGuests: 1, isActive: true },
    { id: "tbl-p1", label: "Celadon Suite", zone: "Private Room", capacity: 8, minGuests: 4, isActive: true },
    { id: "tbl-p2", label: "Pine Pavilion", zone: "Private Room", capacity: 10, minGuests: 6, isActive: true }
  ];
  const users = [
    {
      id: "usr-demo-1",
      name: "Mei-Ling Zhou",
      email: "meiling.zhou@example.com",
      phone: "+1 (415) 555-0142",
      role: "customer",
      favoriteDishIds: ["dish-peking-duck", "dish-xlb-crab"],
      savedAddresses: [
        {
          id: "addr-1",
          label: "Home",
          street: "820 Jackson St, Apt 6B",
          city: "San Francisco, CA",
          postalCode: "94133",
          instructions: "Leave with concierge"
        }
      ],
      createdAt: isoDaysAgo(62),
      lastOrderAt: isoDaysAgo(1, 19, 15),
      active: true,
      passwordHash: "",
      passwordSalt: ""
    },
    {
      id: "usr-demo-2",
      name: "Julian Vance",
      email: "julian.vance@example.com",
      phone: "+1 (415) 555-0188",
      role: "customer",
      favoriteDishIds: ["dish-wagyu-mapo", "dish-short-rib"],
      savedAddresses: [
        {
          id: "addr-2",
          label: "Studio",
          street: "410 Pacific Ave, Floor 3",
          city: "San Francisco, CA",
          postalCode: "94133"
        }
      ],
      createdAt: isoDaysAgo(48),
      lastOrderAt: isoDaysAgo(2, 20, 10),
      active: true,
      passwordHash: "",
      passwordSalt: ""
    },
    {
      id: "usr-demo-3",
      name: "Sora Takahashi",
      email: "sora.t@example.com",
      phone: "+1 (415) 555-0129",
      role: "customer",
      favoriteDishIds: ["dish-matsutake-broth", "dish-alishan-oolong"],
      savedAddresses: [],
      createdAt: isoDaysAgo(30),
      lastOrderAt: isoDaysAgo(4, 13, 25),
      active: true,
      passwordHash: "",
      passwordSalt: ""
    }
  ];
  const sampleOrdersSeed = [
    { daysAgo: 0, hour: 12, minute: 15, customerName: "Mei-Ling Zhou", email: "meiling.zhou@example.com", phone: "+1 (415) 555-0142", userId: "usr-demo-1", fulfillment: "delivery", status: "preparing", dishIds: [{ id: "dish-xlb-crab", qty: 2 }, { id: "dish-sesame-noodles", qty: 1 }, { id: "dish-plum-elixir", qty: 2 }], method: "card" },
    { daysAgo: 0, hour: 13, minute: 40, customerName: "Daniel Park", email: "d.park@example.com", phone: "+1 (415) 555-0191", userId: null, fulfillment: "pickup", status: "pending", dishIds: [{ id: "dish-wagyu-mapo", qty: 1 }, { id: "dish-golden-fried-rice", qty: 1 }], method: "apple_pay" },
    { daysAgo: 1, hour: 19, minute: 20, customerName: "Clara Sterling", email: "clara@example.com", phone: "+1 (415) 555-0166", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-peking-duck", qty: 1 }, { id: "dish-matsutake-broth", qty: 2 }, { id: "dish-osmanthus-jelly", qty: 2 }], method: "card" },
    { daysAgo: 1, hour: 20, minute: 15, customerName: "Julian Vance", email: "julian.vance@example.com", phone: "+1 (415) 555-0188", userId: "usr-demo-2", fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-short-rib", qty: 1 }, { id: "dish-chongqing-chicken", qty: 1 }, { id: "dish-charred-gai-lan", qty: 1 }], method: "card" },
    { daysAgo: 2, hour: 18, minute: 50, customerName: "Hannah Chen", email: "hannah.c@example.com", phone: "+1 (415) 555-0174", userId: null, fulfillment: "pickup", status: "completed", dishIds: [{ id: "dish-sea-bass", qty: 1 }, { id: "dish-truffle-har-gow", qty: 2 }, { id: "dish-alishan-oolong", qty: 2 }], method: "card" },
    { daysAgo: 2, hour: 21, minute: 5, customerName: "Marcus Wright", email: "marcus.w@example.com", phone: "+1 (415) 555-0133", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-typhoon-prawns", qty: 1 }, { id: "dish-scallion-wonton", qty: 2 }, { id: "dish-sesame-mille", qty: 1 }], method: "apple_pay" },
    { daysAgo: 3, hour: 19, minute: 10, customerName: "Sora Takahashi", email: "sora.t@example.com", phone: "+1 (415) 555-0129", userId: "usr-demo-3", fulfillment: "pickup", status: "completed", dishIds: [{ id: "dish-peking-duck", qty: 1 }, { id: "dish-emerald-cucumber", qty: 1 }, { id: "dish-alishan-oolong", qty: 1 }], method: "card" },
    { daysAgo: 4, hour: 13, minute: 25, customerName: "Arthur Lim", email: "arthur.lim@example.com", phone: "+1 (415) 555-0118", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-lobster-efu", qty: 1 }, { id: "dish-xlb-crab", qty: 2 }], method: "card" },
    { daysAgo: 5, hour: 19, minute: 45, customerName: "Nadia Patel", email: "nadia.p@example.com", phone: "+1 (415) 555-0155", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-braised-eggplant", qty: 2 }, { id: "dish-black-garlic-rice", qty: 2 }, { id: "dish-sesame-noodles", qty: 1 }], method: "card" },
    { daysAgo: 6, hour: 20, minute: 30, customerName: "Victor Moreau", email: "victor.m@example.com", phone: "+1 (415) 555-0122", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-peking-duck", qty: 1 }, { id: "dish-wagyu-mapo", qty: 1 }, { id: "dish-short-rib", qty: 1 }], method: "card" },
    { daysAgo: 7, hour: 18, minute: 10, customerName: "Elena Rostova", email: "elena.r@example.com", phone: "+1 (415) 555-0181", userId: null, fulfillment: "pickup", status: "completed", dishIds: [{ id: "dish-tea-chicken", qty: 1 }, { id: "dish-golden-fried-rice", qty: 1 }], method: "apple_pay" },
    { daysAgo: 8, hour: 12, minute: 50, customerName: "Owen Gallagher", email: "owen.g@example.com", phone: "+1 (415) 555-0109", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-xlb-crab", qty: 3 }, { id: "dish-hot-sour", qty: 2 }], method: "card" },
    { daysAgo: 9, hour: 19, minute: 35, customerName: "Wei-Jun Wu", email: "weijun@example.com", phone: "+1 (415) 555-0148", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-sea-bass", qty: 1 }, { id: "dish-drunken-abalone", qty: 1 }, { id: "dish-matsutake-broth", qty: 2 }], method: "card" },
    { daysAgo: 10, hour: 20, minute: 5, customerName: "Camille Laurent", email: "camille.l@example.com", phone: "+1 (415) 555-0177", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-peking-duck", qty: 1 }, { id: "dish-typhoon-prawns", qty: 1 }], method: "card" },
    { daysAgo: 11, hour: 13, minute: 15, customerName: "Tariq Hassan", email: "tariq.h@example.com", phone: "+1 (415) 555-0162", userId: null, fulfillment: "pickup", status: "completed", dishIds: [{ id: "dish-wagyu-mapo", qty: 1 }, { id: "dish-scallion-wonton", qty: 1 }], method: "pay_at_pickup" },
    { daysAgo: 12, hour: 19, minute: 0, customerName: "Sophia Lin", email: "sophia.lin@example.com", phone: "+1 (415) 555-0197", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-lobster-efu", qty: 1 }, { id: "dish-osmanthus-jelly", qty: 2 }], method: "card" },
    { daysAgo: 13, hour: 18, minute: 40, customerName: "Lucas Meyer", email: "lucas.m@example.com", phone: "+1 (415) 555-0151", userId: null, fulfillment: "delivery", status: "completed", dishIds: [{ id: "dish-short-rib", qty: 1 }, { id: "dish-sesame-noodles", qty: 2 }], method: "card" },
    { daysAgo: 13, hour: 21, minute: 15, customerName: "Fiona Grant", email: "fiona.g@example.com", phone: "+1 (415) 555-0185", userId: null, fulfillment: "pickup", status: "cancelled", dishIds: [{ id: "dish-chongqing-chicken", qty: 1 }], method: "card" }
  ];
  let orderCounter = 1041;
  const orders = sampleOrdersSeed.map((seed) => {
    const items = seed.dishIds.map((entry) => {
      const dish = dishes.find((d) => d.id === entry.id);
      const unitPrice = dish.discountPrice ?? dish.price;
      return {
        dishId: dish.id,
        name: dish.name,
        categoryId: dish.categoryId,
        unitPrice,
        quantity: entry.qty,
        lineTotal: Number((unitPrice * entry.qty).toFixed(2)),
        selectedOptions: []
      };
    });
    const subtotal = Number(items.reduce((acc, item) => acc + item.lineTotal, 0).toFixed(2));
    const taxAmount = Number((subtotal * 0.08875).toFixed(2));
    const deliveryFee = seed.fulfillment === "delivery" && subtotal < 85 ? 6 : 0;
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
      deliveryAddress: seed.fulfillment === "delivery" ? "540 Clay St, San Francisco, CA 94111" : null,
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
        status: seed.status === "cancelled" ? "refunded" : seed.method === "pay_at_pickup" && seed.status === "pending" ? "pending_collection" : "paid",
        reference: `PAY-${num}A`,
        lastFour: seed.method === "card" ? String(4100 + num % 800) : void 0,
        paidAt: createdAt
      },
      createdAt,
      updatedAt: createdAt
    };
  });
  const reservations = [
    {
      id: "res-2001",
      confirmationCode: "QCR-2001",
      userId: "usr-demo-1",
      guestName: "Mei-Ling Zhou",
      guestEmail: "meiling.zhou@example.com",
      guestPhone: "+1 (415) 555-0142",
      date: dateDaysFromNow(0),
      time: "19:00",
      guests: 4,
      tableId: "tbl-c2",
      tableLabel: "C2",
      zonePreference: "Courtyard",
      occasion: "Anniversary",
      specialRequests: "Window seat near the sculpted pine if possible.",
      status: "confirmed",
      createdAt: isoDaysAgo(2, 11, 20),
      updatedAt: isoDaysAgo(2, 11, 20)
    },
    {
      id: "res-2002",
      confirmationCode: "QCR-2002",
      userId: null,
      guestName: "Evelyn Sato",
      guestEmail: "evelyn.sato@example.com",
      guestPhone: "+1 (415) 555-0161",
      date: dateDaysFromNow(0),
      time: "18:30",
      guests: 2,
      tableId: "tbl-c1",
      tableLabel: "C1",
      zonePreference: "Courtyard",
      occasion: "Dinner",
      specialRequests: "Gluten-free soy sauce preferred.",
      status: "confirmed",
      createdAt: isoDaysAgo(1, 14, 10),
      updatedAt: isoDaysAgo(1, 14, 10)
    },
    {
      id: "res-2003",
      confirmationCode: "QCR-2003",
      userId: null,
      guestName: "Richard Thorne",
      guestEmail: "r.thorne@example.com",
      guestPhone: "+1 (415) 555-0194",
      date: dateDaysFromNow(0),
      time: "20:00",
      guests: 6,
      tableId: "tbl-p1",
      tableLabel: "Celadon Suite",
      zonePreference: "Private Room",
      occasion: "Business Hosting",
      specialRequests: "Pre-ordering whole lacquered heritage duck.",
      status: "pending",
      createdAt: isoDaysAgo(1, 16, 45),
      updatedAt: isoDaysAgo(1, 16, 45)
    },
    {
      id: "res-2004",
      confirmationCode: "QCR-2004",
      userId: "usr-demo-2",
      guestName: "Julian Vance",
      guestEmail: "julian.vance@example.com",
      guestPhone: "+1 (415) 555-0188",
      date: dateDaysFromNow(1),
      time: "19:30",
      guests: 2,
      tableId: "tbl-k1",
      tableLabel: "K1",
      zonePreference: "Counter",
      occasion: "Chef Counter",
      specialRequests: "Interested in the seasonal tea pairing.",
      status: "confirmed",
      createdAt: isoDaysAgo(0, 9, 15),
      updatedAt: isoDaysAgo(0, 9, 15)
    },
    {
      id: "res-2005",
      confirmationCode: "QCR-2005",
      userId: null,
      guestName: "Isabella Cruz",
      guestEmail: "i.cruz@example.com",
      guestPhone: "+1 (415) 555-0136",
      date: dateDaysFromNow(1),
      time: "12:30",
      guests: 4,
      tableId: "tbl-m2",
      tableLabel: "M2",
      zonePreference: "Main Hall",
      occasion: "Lunch Salon",
      specialRequests: null,
      status: "confirmed",
      createdAt: isoDaysAgo(0, 10, 5),
      updatedAt: isoDaysAgo(0, 10, 5)
    },
    {
      id: "res-2006",
      confirmationCode: "QCR-2006",
      userId: null,
      guestName: "Benjamin Kuo",
      guestEmail: "b.kuo@example.com",
      guestPhone: "+1 (415) 555-0124",
      date: dateDaysFromNow(2),
      time: "19:00",
      guests: 8,
      tableId: "tbl-p2",
      tableLabel: "Pine Pavilion",
      zonePreference: "Private Room",
      occasion: "Birthday Dinner",
      specialRequests: "Osmanthus dessert presentation for the table.",
      status: "confirmed",
      createdAt: isoDaysAgo(3, 18, 0),
      updatedAt: isoDaysAgo(3, 18, 0)
    },
    {
      id: "res-2007",
      confirmationCode: "QCR-2007",
      userId: null,
      guestName: "Olivia Park",
      guestEmail: "olivia.p@example.com",
      guestPhone: "+1 (415) 555-0170",
      date: dateDaysFromNow(-1),
      time: "19:30",
      guests: 2,
      tableId: "tbl-m1",
      tableLabel: "M1",
      zonePreference: "Main Hall",
      occasion: "Dinner",
      specialRequests: null,
      status: "completed",
      createdAt: isoDaysAgo(4, 10, 30),
      updatedAt: isoDaysAgo(1, 21, 10)
    },
    {
      id: "res-2008",
      confirmationCode: "QCR-2008",
      userId: null,
      guestName: "Nathaniel Brooks",
      guestEmail: "n.brooks@example.com",
      guestPhone: "+1 (415) 555-0149",
      date: dateDaysFromNow(3),
      time: "18:00",
      guests: 4,
      tableId: "tbl-c3",
      tableLabel: "C3",
      zonePreference: "Courtyard",
      occasion: "Twilight Tasting",
      specialRequests: null,
      status: "pending",
      createdAt: isoDaysAgo(0, 8, 25),
      updatedAt: isoDaysAgo(0, 8, 25)
    }
  ];
  const coupons = [
    {
      id: "cpn-1",
      code: "CELADON15",
      title: "Welcome Privilege",
      description: "15% off your online order above $60.",
      discountType: "percentage",
      discountValue: 15,
      minOrderAmount: 60,
      maxUses: 200,
      usedCount: 28,
      active: true,
      expiresAt: dateDaysFromNow(120),
      createdAt: isoDaysAgo(30)
    },
    {
      id: "cpn-2",
      code: "HARVEST10",
      title: "Seasonal Table Credit",
      description: "$10 off orders over $45 celebrating autumn matsutake.",
      discountType: "fixed",
      discountValue: 10,
      minOrderAmount: 45,
      maxUses: 150,
      usedCount: 41,
      active: true,
      expiresAt: dateDaysFromNow(60),
      createdAt: isoDaysAgo(25)
    },
    {
      id: "cpn-3",
      code: "FIRSTTEA",
      title: "Complimentary Tea Pairing",
      description: "$12 credit toward any order with high-mountain oolong.",
      discountType: "fixed",
      discountValue: 12,
      minOrderAmount: 55,
      maxUses: 100,
      usedCount: 19,
      active: true,
      expiresAt: dateDaysFromNow(90),
      createdAt: isoDaysAgo(20)
    },
    {
      id: "cpn-4",
      code: "AUTUMN20",
      title: "Private Banquet Savings",
      description: "20% off family-style feast orders over $140.",
      discountType: "percentage",
      discountValue: 20,
      minOrderAmount: 140,
      maxUses: 80,
      usedCount: 11,
      active: true,
      expiresAt: dateDaysFromNow(45),
      createdAt: isoDaysAgo(14)
    }
  ];
  const promotions = [
    {
      id: "promo-1",
      title: "Autumn Matsutake & Hairy Crab Season",
      subtitle: "Limited daily service sourced from Yunnan highlands and coastal fishermen.",
      ctaLabel: "Explore Seasonal Menu",
      couponCode: "HARVEST10",
      targetView: "menu",
      active: true,
      accentTone: "jade",
      createdAt: isoDaysAgo(15)
    },
    {
      id: "promo-2",
      title: "Twilight Courtyard Tasting",
      subtitle: "Seven-course pairing served nightly between 5:00 PM and 7:30 PM.",
      ctaLabel: "Reserve a Table",
      couponCode: null,
      targetView: "reservations",
      active: true,
      accentTone: "copper",
      createdAt: isoDaysAgo(10)
    },
    {
      id: "promo-3",
      title: "First Online Order \u2014 15% Off",
      subtitle: "Use code CELADON15 on orders over $60 for delivery or pickup.",
      ctaLabel: "Order Online",
      couponCode: "CELADON15",
      targetView: "menu",
      active: true,
      accentTone: "brass",
      createdAt: isoDaysAgo(7)
    }
  ];
  const settings = {
    name: "Qingci",
    chineseName: "\u9752\u74F7\u7076",
    tagline: "Contemporary Chinese Gastronomy & Tea Salon",
    description: "Guided by Song Dynasty celadon restraint and the four daily shifts of courtyard light, Qingci pairs heritage Chinese flame cooking with seasonal Californian produce.",
    address: "742 Commercial Street",
    cityLine: "San Francisco, CA 94108",
    phone: "+1 (415) 555-0190",
    email: "concierge@qingcidining.com",
    currency: "USD",
    currencySymbol: "$",
    taxRate: 0.08875,
    deliveryFee: 6,
    freeDeliveryThreshold: 85,
    openingHours: [
      { days: "Tuesday \u2013 Friday", morning: "Tea & Dim Sum \xB7 10:30 \u2013 14:30", lunch: "Lunch Salon \xB7 12:00 \u2013 15:00", dinner: "Dinner \xB7 17:30 \u2013 22:30" },
      { days: "Saturday \u2013 Sunday", morning: "Morning Dim Sum \xB7 09:30 \u2013 14:30", lunch: "Afternoon Tea \xB7 14:30 \u2013 17:00", dinner: "Dinner \xB7 17:30 \u2013 23:00" },
      { days: "Monday", morning: "Closed for kiln prep & broth ageing", lunch: "Closed", dinner: "Private Events by Inquiry" }
    ],
    socialInstagram: "@qingci.dining",
    socialWechat: "QingciSF",
    reservationLeadHours: 2,
    acceptingOrders: true
  };
  const testimonials = [
    {
      id: "test-1",
      author: "Adrian Mercer",
      role: "Senior Dining Critic",
      publication: "Pacific Table Quarterly",
      quote: "Qingci achieves what few contemporary kitchens dare: whispering elegance in every ceramic detail while delivering ferocious, unmistakable wok-hei depth.",
      date: "November 2026"
    },
    {
      id: "test-2",
      author: "Dr. Grace Okafor",
      role: "Architectural Historian",
      publication: "Monograph Review",
      quote: "Dining in the courtyard as daylight transitions from celadon mist into warm plum dusk feels like sitting inside a living ink painting.",
      date: "October 2026"
    },
    {
      id: "test-3",
      author: "Kenji Watanabe",
      role: "Master Tea Sommelier",
      publication: "Leaf & Kiln Journal",
      quote: "The pairing of smoked Alishan oolong with 48-hour lacquered duck is one of the finest beverage harmonies I have encountered on the West Coast.",
      date: "September 2026"
    }
  ];
  const faqs = [
    {
      id: "faq-1",
      question: "How should I reserve the Lacquered Heritage Duck?",
      answer: "A limited number of whole and half ducks are roasted each service. You may note your duck request in your reservation, and we also offer it for scheduled pickup and delivery.",
      category: "Dining"
    },
    {
      id: "faq-2",
      question: "Do you accommodate vegetarian, vegan, and gluten-free guests?",
      answer: "Yes. We maintain dedicated gluten-free tamari broths, plant-based mushroom consomm\xE9, and an entire Vegetarian Collection clearly marked across our digital menu.",
      category: "Dietary"
    },
    {
      id: "faq-3",
      question: "How do your time-based dining moods work?",
      answer: "In the physical courtyard and across this digital experience, light, tea selections, and plating evolve across Morning, Afternoon, Evening, and Night. You may let the site sync automatically or preview any time of day manually.",
      category: "Dining"
    },
    {
      id: "faq-4",
      question: "What is the minimum order for complimentary delivery?",
      answer: "Orders of $85 or more before tax qualify for complimentary white-glove courier delivery within our San Francisco service zone. Pickup orders carry no service fee.",
      category: "Ordering"
    },
    {
      id: "faq-5",
      question: "Can we book the Celadon Suite or Pine Pavilion privately?",
      answer: "Our two private rooms seat 8 and 10 guests respectively. Select Private Room when making a reservation online or contact our concierge for custom multi-course menus.",
      category: "Private Events"
    }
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
        id: "ver-initial",
        label: "Initial Published Release",
        author: "System",
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        snapshot: structuredClone(defaultCms)
      }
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
      notifyOnReview: true
    },
    counters: {
      orderNumber: orderCounter,
      reservationCode: 2009
    }
  };
}
function hydrateStore(parsed) {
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
        id: "ver-initial",
        label: "Initial Published Release",
        author: "System",
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        snapshot: structuredClone(def)
      }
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
  if (parsed.cmsScheduledAt === void 0) {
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
      notifyOnReview: true
    };
    dirty = true;
  }
  if ((parsed.version || 1) < 2) {
    parsed.version = 2;
    dirty = true;
  }
  return dirty;
}
var cachedStore = null;
function getStore() {
  if (cachedStore) return cachedStore;
  const sourcePath = fs.existsSync(STORE_PATH) ? STORE_PATH : IS_VERCEL && fs.existsSync(SEED_STORE_PATH) ? SEED_STORE_PATH : null;
  if (sourcePath) {
    try {
      const raw = fs.readFileSync(sourcePath, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.dishes) && Array.isArray(parsed.categories)) {
        const migrated = hydrateStore(parsed);
        cachedStore = parsed;
        if (migrated || sourcePath !== STORE_PATH) saveStore(cachedStore);
        return cachedStore;
      }
    } catch {
    }
  }
  cachedStore = createInitialStore();
  saveStore(cachedStore);
  return cachedStore;
}
function saveStore(store) {
  cachedStore = store;
  try {
    ensureDirs();
    const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf-8");
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error("Failed to persist store.json:", err);
  }
}
function toPublicUser(user) {
  const { passwordHash: _ph, passwordSalt: _ps, ...rest } = user;
  return rest;
}

// server/adminRoutes.ts
import crypto2 from "crypto";
import { Router } from "express";
import { z } from "zod";
function getActorRole(req) {
  const r = req.auth?.roleId;
  if (r && r in ROLE_LABELS) return r;
  return "super_admin";
}
function hasPermission(store, roleId, perm) {
  if (roleId === "super_admin") return true;
  const perms = store.rolePermissions[roleId] || [];
  return perms.includes(perm);
}
function requirePermission(perm) {
  return (req, res, next) => {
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
function pushAudit(store, actorName, actorRole, action, resource, detail) {
  const entry = {
    id: `aud-${crypto2.randomBytes(4).toString("hex")}`,
    actorName,
    actorRole,
    action,
    resource,
    detail,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.auditLogs.unshift(entry);
  if (store.auditLogs.length > 250) {
    store.auditLogs = store.auditLogs.slice(0, 250);
  }
}
function pushNotification(store, type, title, message, severity = "info") {
  const item = {
    id: `ntf-${crypto2.randomBytes(4).toString("hex")}`,
    type,
    title,
    message,
    severity,
    read: false,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.notifications.unshift(item);
  if (store.notifications.length > 80) {
    store.notifications = store.notifications.slice(0, 80);
  }
}
function computeExtendedAnalytics(store, rangeParam) {
  const daysCount = rangeParam === "1d" ? 1 : rangeParam === "7d" ? 7 : rangeParam === "30d" ? 30 : rangeParam === "90d" ? 90 : rangeParam === "365d" ? 365 : 14;
  const cutoff = /* @__PURE__ */ new Date();
  cutoff.setDate(cutoff.getDate() - daysCount);
  cutoff.setHours(0, 0, 0, 0);
  const prevCutoff = new Date(cutoff);
  prevCutoff.setDate(prevCutoff.getDate() - daysCount);
  const allOrdersInRange = store.orders.filter((o) => new Date(o.createdAt) >= cutoff);
  const inRangeOrders = allOrdersInRange.filter((o) => o.status !== "cancelled");
  const prevRangeOrders = store.orders.filter(
    (o) => new Date(o.createdAt) >= prevCutoff && new Date(o.createdAt) < cutoff && o.status !== "cancelled"
  );
  const cancelledOrdersList = allOrdersInRange.filter((o) => o.status === "cancelled");
  const grossRevenue = Number(inRangeOrders.reduce((s, o) => s + o.subtotal, 0).toFixed(2));
  const totalRevenue = Number(inRangeOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2));
  const totalDiscounts = Number(inRangeOrders.reduce((s, o) => s + o.discountAmount, 0).toFixed(2));
  const totalTax = Number(inRangeOrders.reduce((s, o) => s + o.taxAmount, 0).toFixed(2));
  const totalDeliveryRevenue = Number(inRangeOrders.reduce((s, o) => s + o.deliveryFee, 0).toFixed(2));
  const totalRefunds = Number(
    cancelledOrdersList.filter((o) => o.payment.status === "refunded").reduce((s, o) => s + o.totalAmount, 0).toFixed(2)
  );
  const netRevenue = Number(Math.max(0, grossRevenue - totalDiscounts - totalRefunds).toFixed(2));
  const expensesInRange = store.expenses.filter((e) => new Date(e.date) >= cutoff);
  const totalExpenses = Number(expensesInRange.reduce((s, e) => s + e.amount, 0).toFixed(2));
  const estimatedCogs = Number(
    expensesInRange.filter((e) => e.category === "ingredients").reduce((s, e) => s + e.amount, 0).toFixed(2)
  );
  const hasCostData = store.expenses.length > 0;
  const estimatedProfit = Number((netRevenue - totalExpenses).toFixed(2));
  const prevRevenue = Number(prevRangeOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2));
  const totalOrders = allOrdersInRange.length;
  const pendingOrders = store.orders.filter(
    (o) => ["pending", "confirmed", "preparing", "ready", "out_for_delivery"].includes(o.status)
  ).length;
  const completedOrders = inRangeOrders.filter((o) => o.status === "completed").length;
  const cancelledOrders = cancelledOrdersList.length;
  const cancellationRatePct = totalOrders > 0 ? Number((cancelledOrders / totalOrders * 100).toFixed(1)) : 0;
  const averageOrderValue = inRangeOrders.length > 0 ? Number((totalRevenue / inRangeOrders.length).toFixed(2)) : 0;
  const customerOrderMap = /* @__PURE__ */ new Map();
  for (const o of store.orders.filter((x) => x.status !== "cancelled")) {
    const key = o.customerEmail.toLowerCase();
    const rec = customerOrderMap.get(key) || { name: o.customerName, email: o.customerEmail, count: 0, spend: 0 };
    rec.count += 1;
    rec.spend += o.totalAmount;
    customerOrderMap.set(key, rec);
  }
  const returningCustomers = [...customerOrderMap.values()].filter((c) => c.count > 1).length;
  const uniqueCustomers = customerOrderMap.size;
  const newCustomers = store.users.filter((u) => new Date(u.createdAt) >= cutoff).length;
  const retentionRatePct = uniqueCustomers > 0 ? Number((returningCustomers / uniqueCustomers * 100).toFixed(1)) : 0;
  const topCustomers = [...customerOrderMap.entries()].map(([email, c]) => ({
    id: email,
    name: c.name,
    email: c.email,
    orderCount: c.count,
    lifetimeSpend: Number(c.spend.toFixed(2))
  })).sort((a, b) => b.lifetimeSpend - a.lifetimeSpend).slice(0, 6);
  const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const upcomingReservations = store.reservations.filter(
    (r) => r.date >= todayStr && r.status !== "cancelled" && r.status !== "completed"
  ).length;
  const activeTablesCount = store.tables.filter((t) => t.isActive).length || 1;
  const seatedCount = store.reservations.filter((r) => r.status === "seated" || r.status === "confirmed").length;
  const tableUtilizationPct = Math.min(100, Math.round(seatedCount / activeTablesCount * 100));
  const prepDishes = store.dishes.filter((d) => d.prepMinutes > 0);
  const avgPrepMinutes = prepDishes.length > 0 ? Math.round(prepDishes.reduce((s, d) => s + d.prepMinutes, 0) / prepDishes.length) : 16;
  const revenueDeltaPct = prevRevenue > 0 ? Number(((totalRevenue - prevRevenue) / prevRevenue * 100).toFixed(1)) : 0;
  const ordersDeltaPct = prevRangeOrders.length > 0 ? Number(((inRangeOrders.length - prevRangeOrders.length) / prevRangeOrders.length * 100).toFixed(1)) : 0;
  const bucketDays = Math.min(daysCount, 14);
  const revenueTrend = [];
  for (let i = bucketDays - 1; i >= 0; i--) {
    const d = /* @__PURE__ */ new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayOrders = store.orders.filter(
      (o) => o.createdAt.slice(0, 10) === key && o.status !== "cancelled"
    );
    const dayExpenses = store.expenses.filter((e) => e.date === key);
    revenueTrend.push({
      date: key,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      revenue: Number(dayOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2)),
      expenses: Number(dayExpenses.reduce((s, e) => s + e.amount, 0).toFixed(2)),
      orders: dayOrders.length
    });
  }
  const catTotals = /* @__PURE__ */ new Map();
  const dishTotals = /* @__PURE__ */ new Map();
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
  const categoryPerformance = store.categories.map((cat) => {
    const rec = catTotals.get(cat.id) || { revenue: 0, units: 0 };
    return {
      categoryId: cat.id,
      name: cat.name,
      revenue: Number(rec.revenue.toFixed(2)),
      unitsSold: rec.units
    };
  }).filter((c) => c.revenue > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 8);
  const dishStatsAll = store.dishes.map((dish) => {
    const rec = dishTotals.get(dish.id) || { revenue: 0, units: 0 };
    const cat = store.categories.find((c) => c.id === dish.categoryId);
    return {
      dishId: dish.id,
      name: dish.name,
      categoryName: cat?.name || "Menu",
      unitsSold: rec.units,
      revenue: Number(rec.revenue.toFixed(2)),
      imageUrl: dish.imageUrl
    };
  });
  const bestSellingDishes = [...dishStatsAll].filter((x) => x.unitsSold > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
  const leastSellingDishes = [...dishStatsAll].sort((a, b) => a.unitsSold - b.unitsSold || a.revenue - b.revenue).slice(0, 5).map(({ imageUrl: _img, ...rest }) => rest);
  const statusLabels = {
    pending: "Pending",
    confirmed: "Confirmed",
    preparing: "Preparing",
    ready: "Ready",
    out_for_delivery: "Out for Delivery",
    completed: "Completed",
    cancelled: "Cancelled"
  };
  const orderStatusBreakdown = Object.keys(statusLabels).map((status) => ({
    status,
    label: statusLabels[status],
    count: store.orders.filter((o) => o.status === status).length
  })).filter((entry) => entry.count > 0);
  const payMap = /* @__PURE__ */ new Map();
  for (const o of inRangeOrders) {
    const lbl = o.payment.method === "apple_pay" ? "Apple Pay" : o.payment.method === "pay_at_pickup" ? "Pay at Pickup" : "Card";
    const rec = payMap.get(lbl) || { revenue: 0, orders: 0 };
    rec.revenue += o.totalAmount;
    rec.orders += 1;
    payMap.set(lbl, rec);
  }
  const paymentMethodBreakdown = [...payMap.entries()].map(([method, r]) => ({
    method,
    revenue: Number(r.revenue.toFixed(2)),
    orders: r.orders
  }));
  const fulMap = /* @__PURE__ */ new Map();
  for (const o of inRangeOrders) {
    const lbl = o.fulfillmentType === "delivery" ? "Delivery" : "Pickup";
    const rec = fulMap.get(lbl) || { revenue: 0, orders: 0 };
    rec.revenue += o.totalAmount;
    rec.orders += 1;
    fulMap.set(lbl, rec);
  }
  const fulfillmentBreakdown = [...fulMap.entries()].map(([type, r]) => ({
    type,
    revenue: Number(r.revenue.toFixed(2)),
    orders: r.orders
  }));
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const wdMap = new Map(
    weekdays.map((d) => [d, { orders: 0, revenue: 0 }])
  );
  for (const o of inRangeOrders) {
    const name = weekdays[new Date(o.createdAt).getDay()];
    const rec = wdMap.get(name);
    rec.orders += 1;
    rec.revenue += o.totalAmount;
  }
  const weekdayBreakdown = weekdays.map((day) => ({
    day,
    orders: wdMap.get(day).orders,
    revenue: Number(wdMap.get(day).revenue.toFixed(2))
  }));
  const recentTransactions = [...store.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10).map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    totalAmount: o.totalAmount,
    paymentMethod: o.payment.method,
    paymentStatus: o.payment.status,
    status: o.status,
    createdAt: o.createdAt
  }));
  const hours = ["12:00", "13:00", "14:00", "17:00", "18:00", "19:00", "20:00", "21:00"];
  const hourlyTraffic = hours.map((hour) => {
    const hPrefix = hour.slice(0, 2);
    return {
      hour,
      orders: store.orders.filter((o) => String(new Date(o.createdAt).getHours()).padStart(2, "0") === hPrefix).length,
      reservations: store.reservations.filter((r) => r.time.slice(0, 2) === hPrefix).length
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
      ordersDeltaPct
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
    hourlyTraffic
  };
}
var adminExtendedRouter = Router();
function handleNewsletterSubscribe(req, res) {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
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
    id: `sub-${crypto2.randomBytes(4).toString("hex")}`,
    email,
    name: typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 80) : void 0,
    source: req.body?.source === "popup" ? "popup" : req.body?.source === "checkout" ? "checkout" : "footer",
    subscribedAt: (/* @__PURE__ */ new Date()).toISOString(),
    active: true
  });
  saveStore(store);
  res.status(201).json({ subscribed: true });
}
adminExtendedRouter.get("/cms", requirePermission("cms:edit"), (_req, res) => {
  const store = getStore();
  res.json({
    published: store.cmsPublished,
    draft: store.cmsDraft,
    versions: store.cmsVersions,
    scheduledAt: store.cmsScheduledAt
  });
});
adminExtendedRouter.put("/cms/draft", requirePermission("cms:edit"), (req, res) => {
  const body = req.body;
  if (!body || typeof body !== "object") {
    res.status(400).json({ error: "Invalid CMS payload." });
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
    mediaLibrary: Array.isArray(body.mediaLibrary) ? body.mediaLibrary : store.cmsDraft.mediaLibrary
  };
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "SAVE_DRAFT", "cms", "Saved website CMS draft changes.");
  saveStore(store);
  res.json({ draft: store.cmsDraft });
});
adminExtendedRouter.post("/cms/publish", requirePermission("cms:publish"), (req, res) => {
  const store = getStore();
  const label = typeof req.body?.label === "string" && req.body.label.trim() ? req.body.label.trim().slice(0, 80) : `Published ${(/* @__PURE__ */ new Date()).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`;
  store.cmsPublished = structuredClone(store.cmsDraft);
  store.cmsScheduledAt = null;
  store.cmsVersions.unshift({
    id: `ver-${crypto2.randomBytes(4).toString("hex")}`,
    label,
    author: req.auth?.name || "Admin",
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    snapshot: structuredClone(store.cmsPublished)
  });
  if (store.cmsVersions.length > 25) {
    store.cmsVersions = store.cmsVersions.slice(0, 25);
  }
  store.version += 1;
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "PUBLISH", "cms", `Published website version: ${label}`);
  pushNotification(store, "system", "Website CMS Published", `Live storefront updated (${label}).`, "success");
  saveStore(store);
  res.json({ published: store.cmsPublished, versions: store.cmsVersions, version: store.version });
});
adminExtendedRouter.post("/cms/schedule", requirePermission("cms:publish"), (req, res) => {
  const scheduledAt = typeof req.body?.scheduledAt === "string" ? req.body.scheduledAt.trim() : null;
  const store = getStore();
  store.cmsScheduledAt = scheduledAt || null;
  pushAudit(
    store,
    req.auth?.name || "Admin",
    getActorRole(req),
    "SCHEDULE",
    "cms",
    scheduledAt ? `Scheduled CMS publish for ${scheduledAt}` : "Cleared scheduled CMS publish"
  );
  saveStore(store);
  res.json({ scheduledAt: store.cmsScheduledAt });
});
adminExtendedRouter.post("/cms/restore/:versionId", requirePermission("cms:publish"), (req, res) => {
  const store = getStore();
  const ver = store.cmsVersions.find((v) => v.id === req.params.versionId);
  if (!ver) {
    res.status(404).json({ error: "Version not found." });
    return;
  }
  store.cmsDraft = structuredClone(ver.snapshot);
  store.cmsPublished = structuredClone(ver.snapshot);
  store.version += 1;
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "RESTORE", "cms", `Restored version "${ver.label}"`);
  saveStore(store);
  res.json({ published: store.cmsPublished, draft: store.cmsDraft, version: store.version });
});
adminExtendedRouter.post("/cms/media", requirePermission("cms:edit"), (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 80) : "Uploaded Asset";
  const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (!isSafeMediaUrl(url)) {
    res.status(400).json({ error: "Invalid media URL." });
    return;
  }
  const store = getStore();
  const item = {
    id: `med-${crypto2.randomBytes(4).toString("hex")}`,
    name,
    url,
    category: "uploads",
    uploadedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.cmsDraft.mediaLibrary.unshift(item);
  store.cmsPublished.mediaLibrary.unshift(item);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "UPLOAD_MEDIA", "media", `Added media asset ${name}`);
  saveStore(store);
  res.status(201).json({ asset: item });
});
adminExtendedRouter.get("/design", requirePermission("design:manage"), (_req, res) => {
  res.json({ design: getStore().designConfig });
});
adminExtendedRouter.put("/design", requirePermission("design:manage"), (req, res) => {
  const store = getStore();
  const body = req.body;
  if (!body || typeof body !== "object") {
    res.status(400).json({ error: "Invalid design configuration." });
    return;
  }
  store.designConfig = {
    ...store.designConfig,
    ...body,
    themes: body.themes ? { ...store.designConfig.themes, ...body.themes } : store.designConfig.themes,
    components: body.components ? { ...store.designConfig.components, ...body.components } : store.designConfig.components
  };
  store.version += 1;
  pushAudit(
    store,
    req.auth?.name || "Admin",
    getActorRole(req),
    "UPDATE_DESIGN",
    "design_config",
    "Updated global color palettes, time-based themes, and component appearance."
  );
  saveStore(store);
  res.json({ design: store.designConfig, version: store.version });
});
adminExtendedRouter.post("/design/reset", requirePermission("design:manage"), (req, res) => {
  const store = getStore();
  store.designConfig = createDefaultDesign();
  store.version += 1;
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "RESET_DESIGN", "design_config", "Reset all 4 time-based themes to defaults.");
  saveStore(store);
  res.json({ design: store.designConfig });
});
adminExtendedRouter.post("/categories", requirePermission("menu:manage"), (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(60),
    chineseName: z.string().trim().max(30).default(""),
    description: z.string().trim().max(240).default(""),
    imageUrl: z.string().trim().refine(isSafeMediaUrl, "Invalid image URL."),
    visualTone: z.string().trim().max(20).default("#275b4c")
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid category." });
    return;
  }
  const store = getStore();
  const id = `cat-${crypto2.randomBytes(4).toString("hex")}`;
  const cat = {
    id,
    slug: parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    ...parsed.data,
    sortOrder: store.categories.length + 1
  };
  store.categories.push(cat);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "CREATE", "category", `Created category ${cat.name}`);
  saveStore(store);
  res.status(201).json({ category: cat });
});
adminExtendedRouter.delete("/categories/:id", requirePermission("menu:manage"), (req, res) => {
  const store = getStore();
  store.categories = store.categories.filter((c) => c.id !== req.params.id);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "DELETE", "category", `Removed category ${req.params.id}`);
  saveStore(store);
  res.json({ deleted: true });
});
adminExtendedRouter.post("/tables", requirePermission("reservations:manage"), (req, res) => {
  const schema = z.object({
    label: z.string().trim().min(1).max(30),
    zone: z.enum(["Courtyard", "Main Hall", "Private Room", "Counter"]),
    capacity: z.number().int().min(1).max(24),
    minGuests: z.number().int().min(1).max(12).default(1),
    isActive: z.boolean().default(true)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid table." });
    return;
  }
  const store = getStore();
  const table = { id: `tbl-${crypto2.randomBytes(4).toString("hex")}`, ...parsed.data };
  store.tables.push(table);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "CREATE", "table", `Added table ${table.label} (${table.zone})`);
  saveStore(store);
  res.status(201).json({ table });
});
adminExtendedRouter.patch("/tables/:id", requirePermission("reservations:manage"), (req, res) => {
  const store = getStore();
  const table = store.tables.find((t) => t.id === req.params.id);
  if (!table) {
    res.status(404).json({ error: "Table not found." });
    return;
  }
  if (typeof req.body?.isActive === "boolean") table.isActive = req.body.isActive;
  if (typeof req.body?.capacity === "number") table.capacity = Math.max(1, Math.min(24, Math.round(req.body.capacity)));
  saveStore(store);
  res.json({ table });
});
adminExtendedRouter.get("/inventory", requirePermission("inventory:manage"), (_req, res) => {
  const store = getStore();
  res.json({ ingredients: store.ingredients, suppliers: store.suppliers });
});
adminExtendedRouter.post("/ingredients", requirePermission("inventory:manage"), (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(80),
    category: z.string().trim().min(1).max(40),
    unit: z.string().trim().min(1).max(20),
    quantity: z.number().min(0).max(1e5),
    reorderLevel: z.number().min(0).max(1e4),
    unitCost: z.number().min(0).max(1e4),
    supplierId: z.string().optional().nullable(),
    linkedDishIds: z.array(z.string()).default([]),
    autoDisableDishes: z.boolean().default(false)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid ingredient." });
    return;
  }
  const store = getStore();
  const ing = {
    id: `ing-${crypto2.randomBytes(4).toString("hex")}`,
    ...parsed.data,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.ingredients.unshift(ing);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "CREATE", "ingredient", `Added ingredient ${ing.name}`);
  saveStore(store);
  res.status(201).json({ ingredient: ing });
});
adminExtendedRouter.patch("/ingredients/:id", requirePermission("inventory:manage"), (req, res) => {
  const store = getStore();
  const ing = store.ingredients.find((i) => i.id === req.params.id);
  if (!ing) {
    res.status(404).json({ error: "Ingredient not found." });
    return;
  }
  if (typeof req.body?.quantity === "number" && Number.isFinite(req.body.quantity)) {
    ing.quantity = Math.max(0, Number(req.body.quantity.toFixed(2)));
  }
  if (typeof req.body?.reorderLevel === "number") ing.reorderLevel = Math.max(0, req.body.reorderLevel);
  if (typeof req.body?.unitCost === "number") ing.unitCost = Math.max(0, req.body.unitCost);
  if (typeof req.body?.autoDisableDishes === "boolean") ing.autoDisableDishes = req.body.autoDisableDishes;
  ing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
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
      "inventory",
      `Low stock: ${ing.name}`,
      `${ing.quantity} ${ing.unit} remaining (threshold ${ing.reorderLevel} ${ing.unit}).`,
      ing.quantity <= 0 ? "critical" : "warning"
    );
  }
  pushAudit(
    store,
    req.auth?.name || "Admin",
    getActorRole(req),
    "STOCK_ADJUST",
    "ingredient",
    `Updated ${ing.name} to ${ing.quantity} ${ing.unit}${affectedDishes ? ` (auto-updated ${affectedDishes} dish)` : ""}`
  );
  saveStore(store);
  res.json({ ingredient: ing, affectedDishes });
});
adminExtendedRouter.post("/suppliers", requirePermission("inventory:manage"), (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(80),
    contactName: z.string().trim().min(1).max(60),
    email: z.string().trim().email(),
    phone: z.string().trim().max(40).default(""),
    specialty: z.string().trim().max(120).default(""),
    leadTimeDays: z.number().int().min(1).max(60).default(3)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid supplier." });
    return;
  }
  const store = getStore();
  const supplier = { id: `sup-${crypto2.randomBytes(4).toString("hex")}`, ...parsed.data, active: true };
  store.suppliers.unshift(supplier);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "CREATE", "supplier", `Added supplier ${supplier.name}`);
  saveStore(store);
  res.status(201).json({ supplier });
});
adminExtendedRouter.get("/expenses", requirePermission("finance:manage"), (_req, res) => {
  const expenses = [...getStore().expenses].sort((a, b) => b.date.localeCompare(a.date));
  res.json({ expenses });
});
adminExtendedRouter.post("/expenses", requirePermission("finance:manage"), (req, res) => {
  const schema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    category: z.enum(["ingredients", "labor", "rent", "utilities", "marketing", "equipment", "other"]),
    description: z.string().trim().min(1).max(160),
    vendor: z.string().trim().min(1).max(80),
    amount: z.number().positive().max(1e6),
    status: z.enum(["paid", "pending"]).default("paid")
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid expense." });
    return;
  }
  const store = getStore();
  const expense = {
    id: `exp-${crypto2.randomBytes(4).toString("hex")}`,
    ...parsed.data,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.expenses.unshift(expense);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "CREATE", "expense", `Recorded ${expense.category} expense $${expense.amount}`);
  saveStore(store);
  res.status(201).json({ expense });
});
adminExtendedRouter.delete("/expenses/:id", requirePermission("finance:manage"), (req, res) => {
  const store = getStore();
  store.expenses = store.expenses.filter((e) => e.id !== req.params.id);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "DELETE", "expense", `Removed expense ${req.params.id}`);
  saveStore(store);
  res.json({ deleted: true });
});
adminExtendedRouter.get("/reviews", requirePermission("customers:manage"), (_req, res) => {
  res.json({ reviews: getStore().reviews });
});
adminExtendedRouter.patch("/reviews/:id", requirePermission("customers:manage"), (req, res) => {
  const status = req.body?.status;
  if (!["published", "pending", "hidden"].includes(status)) {
    res.status(400).json({ error: "Invalid review status." });
    return;
  }
  const store = getStore();
  const rev = store.reviews.find((r) => r.id === req.params.id);
  if (!rev) {
    res.status(404).json({ error: "Review not found." });
    return;
  }
  rev.status = status;
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "MODERATE", "review", `Set review by ${rev.customerName} to ${status}`);
  saveStore(store);
  res.json({ review: rev });
});
adminExtendedRouter.get("/marketing/hub", requirePermission("marketing:manage"), (_req, res) => {
  const store = getStore();
  res.json({
    subscribers: store.subscribers,
    campaigns: store.campaigns,
    loyaltyTiers: store.loyaltyTiers
  });
});
adminExtendedRouter.post("/campaigns", requirePermission("marketing:manage"), (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(100),
    channel: z.enum(["email", "sms", "banner", "social"]),
    status: z.enum(["draft", "scheduled", "active", "ended"]).default("draft"),
    subject: z.string().trim().min(1).max(160),
    audience: z.string().trim().min(1).max(80),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    couponCode: z.string().trim().max(24).optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid campaign." });
    return;
  }
  const store = getStore();
  const campaign = {
    id: `cmp-${crypto2.randomBytes(4).toString("hex")}`,
    ...parsed.data,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.campaigns.unshift(campaign);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "CREATE", "campaign", `Created campaign ${campaign.name}`);
  saveStore(store);
  res.status(201).json({ campaign });
});
adminExtendedRouter.patch("/campaigns/:id", requirePermission("marketing:manage"), (req, res) => {
  const store = getStore();
  const cmp = store.campaigns.find((c) => c.id === req.params.id);
  if (!cmp) {
    res.status(404).json({ error: "Campaign not found." });
    return;
  }
  if (["draft", "scheduled", "active", "ended"].includes(req.body?.status)) {
    cmp.status = req.body.status;
  }
  saveStore(store);
  res.json({ campaign: cmp });
});
adminExtendedRouter.put("/loyalty", requirePermission("marketing:manage"), (req, res) => {
  if (!Array.isArray(req.body?.tiers)) {
    res.status(400).json({ error: "Provide loyalty tiers array." });
    return;
  }
  const store = getStore();
  store.loyaltyTiers = req.body.tiers;
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "UPDATE", "loyalty", "Updated loyalty tiers and point multipliers.");
  saveStore(store);
  res.json({ loyaltyTiers: store.loyaltyTiers });
});
adminExtendedRouter.get("/ops/feed", requireAdmin, (_req, res) => {
  const store = getStore();
  res.json({
    notifications: store.notifications,
    auditLogs: store.auditLogs,
    dashboardWidgets: store.dashboardWidgets,
    securitySettings: store.securitySettings
  });
});
adminExtendedRouter.post("/notifications/read-all", requireAdmin, (_req, res) => {
  const store = getStore();
  for (const n of store.notifications) n.read = true;
  saveStore(store);
  res.json({ ok: true });
});
adminExtendedRouter.put("/widgets", requireAdmin, (req, res) => {
  if (!Array.isArray(req.body?.widgets)) {
    res.status(400).json({ error: "Invalid widgets payload." });
    return;
  }
  const store = getStore();
  store.dashboardWidgets = req.body.widgets;
  saveStore(store);
  res.json({ dashboardWidgets: store.dashboardWidgets });
});
adminExtendedRouter.get("/roles", requirePermission("roles:manage"), (_req, res) => {
  const store = getStore();
  res.json({
    rolePermissions: store.rolePermissions,
    defaultRolePermissions: DEFAULT_ROLE_PERMISSIONS,
    roleLabels: ROLE_LABELS,
    staffUsers: store.staffUsers.map(({ passwordHash: _h, passwordSalt: _s, ...rest }) => rest)
  });
});
adminExtendedRouter.put("/roles", requirePermission("roles:manage"), (req, res) => {
  const store = getStore();
  if (req.body?.rolePermissions && typeof req.body.rolePermissions === "object") {
    store.rolePermissions = {
      ...store.rolePermissions,
      ...req.body.rolePermissions,
      super_admin: DEFAULT_ROLE_PERMISSIONS.super_admin
    };
    pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "UPDATE", "roles", "Updated granular RBAC permission matrix.");
    saveStore(store);
  }
  res.json({ rolePermissions: store.rolePermissions });
});
adminExtendedRouter.post("/staff", requirePermission("roles:manage"), (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(1).max(80),
    email: z.string().trim().email(),
    password: z.string().min(8).max(128),
    roleId: z.enum([
      "super_admin",
      "restaurant_manager",
      "order_manager",
      "kitchen_staff",
      "marketing_manager",
      "content_editor",
      "financial_manager"
    ])
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid staff user." });
    return;
  }
  const store = getStore();
  if (store.staffUsers.some((s) => s.email.toLowerCase() === parsed.data.email.toLowerCase())) {
    res.status(409).json({ error: "Staff email already exists." });
    return;
  }
  const { salt, hash } = hashPassword(parsed.data.password);
  const staff = {
    id: `stf-${crypto2.randomBytes(4).toString("hex")}`,
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    roleId: parsed.data.roleId,
    active: true,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    lastLoginAt: null,
    passwordHash: hash,
    passwordSalt: salt
  };
  store.staffUsers.push(staff);
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "CREATE", "staff", `Added ${staff.name} (${ROLE_LABELS[staff.roleId]})`);
  saveStore(store);
  const { passwordHash: _h, passwordSalt: _s, ...pub } = staff;
  res.status(201).json({ staff: pub });
});
adminExtendedRouter.put("/security", requirePermission("settings:manage"), (req, res) => {
  const store = getStore();
  store.securitySettings = {
    ...store.securitySettings,
    ...req.body
  };
  pushAudit(store, req.auth?.name || "Admin", getActorRole(req), "UPDATE", "security", "Updated notification & security policy settings.");
  saveStore(store);
  res.json({ securitySettings: store.securitySettings });
});
adminExtendedRouter.get("/backup.json", requirePermission("settings:manage"), (_req, res) => {
  const store = getStore();
  const safeExport = {
    ...store,
    adminCredential: store.adminCredential ? { email: store.adminCredential.email, claimedAt: store.adminCredential.claimedAt } : null,
    staffUsers: store.staffUsers.map(({ passwordHash: _h, passwordSalt: _s, ...rest }) => rest),
    users: store.users.map(({ passwordHash: _h, passwordSalt: _s, ...rest }) => rest)
  };
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Disposition", 'attachment; filename="qingci-backup.json"');
  res.send(JSON.stringify(safeExport, null, 2));
});

// server.ts
var PORT = Number(process.env.PORT || 3e3);
var isProduction = process.env.NODE_ENV === "production";
var app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "6mb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
var safeText = (max = 200) => z2.string().trim().min(1).max(max);
var optionalText = (max = 500) => z2.string().trim().max(max).optional().nullable();
var registerSchema = z2.object({
  name: safeText(80),
  email: z2.string().trim().email().max(120),
  phone: z2.string().trim().max(40).optional().default(""),
  password: z2.string().min(8, "Password must be at least 8 characters.").max(128)
});
var loginSchema = z2.object({
  email: z2.string().trim().email().max(120),
  password: z2.string().min(1).max(128)
});
var addressSchema = z2.object({
  label: safeText(40),
  street: safeText(160),
  city: safeText(80),
  postalCode: safeText(20),
  instructions: optionalText(200)
});
var orderCreateSchema = z2.object({
  customerName: safeText(80),
  customerEmail: z2.string().trim().email().max(120),
  customerPhone: safeText(40),
  fulfillmentType: z2.enum(["delivery", "pickup"]),
  deliveryAddress: optionalText(240),
  notes: optionalText(400),
  couponCode: optionalText(40),
  paymentMethod: z2.enum(["card", "apple_pay", "pay_at_pickup"]),
  cardLastFour: z2.string().trim().regex(/^\d{4}$/).optional(),
  items: z2.array(
    z2.object({
      dishId: safeText(80),
      quantity: z2.number().int().min(1).max(25),
      selectedChoiceIds: z2.array(safeText(80)).max(12).optional().default([]),
      specialInstructions: optionalText(240)
    })
  ).min(1).max(40)
});
var reservationCreateSchema = z2.object({
  guestName: safeText(80),
  guestEmail: z2.string().trim().email().max(120),
  guestPhone: safeText(40),
  date: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z2.string().regex(/^\d{2}:\d{2}$/),
  guests: z2.number().int().min(1).max(10),
  zonePreference: z2.enum(["Any", "Courtyard", "Main Hall", "Private Room", "Counter"]).default("Any"),
  occasion: optionalText(80),
  specialRequests: optionalText(400)
});
var adminClaimSchema = z2.object({
  username: safeText(60),
  email: z2.string().trim().email().max(120),
  password: z2.string().min(8, "Admin password must be at least 8 characters.").max(128)
});
var adminLoginSchema = z2.object({
  identifier: z2.string().trim().max(120).optional().default(""),
  password: z2.string().min(1).max(128)
});
var dishInputSchema = z2.object({
  name: safeText(100),
  chineseName: z2.string().trim().max(40).optional().default(""),
  categoryId: safeText(80),
  description: safeText(260),
  longDescription: z2.string().trim().max(1200).optional().default(""),
  price: z2.number().positive().max(2e3),
  discountPrice: z2.number().positive().max(2e3).optional().nullable(),
  imageUrl: z2.string().trim().max(500).refine(isSafeMediaUrl, "Invalid image URL."),
  ingredients: z2.array(z2.string().trim().min(1).max(80)).max(30).default([]),
  dietaryTags: z2.array(
    z2.enum([
      "Vegetarian",
      "Vegan",
      "Gluten-Free",
      "Dairy-Free",
      "Contains Nuts",
      "Contains Shellfish"
    ])
  ).max(6).default([]),
  spiceLevel: z2.union([z2.literal(0), z2.literal(1), z2.literal(2), z2.literal(3)]).default(0),
  available: z2.boolean().default(true),
  popular: z2.boolean().default(false),
  chefSpecial: z2.boolean().default(false),
  seasonal: z2.boolean().default(false),
  prepMinutes: z2.number().int().min(1).max(180).default(15),
  servingNote: z2.string().trim().max(120).optional().default("Prepared fresh to order")
});
var couponInputSchema = z2.object({
  code: z2.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,24}$/),
  title: safeText(80),
  description: safeText(200),
  discountType: z2.enum(["percentage", "fixed"]),
  discountValue: z2.number().positive().max(500),
  minOrderAmount: z2.number().min(0).max(2e3).default(0),
  maxUses: z2.number().int().min(1).max(1e5).default(100),
  active: z2.boolean().default(true),
  expiresAt: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});
var promoInputSchema = z2.object({
  title: safeText(100),
  subtitle: safeText(220),
  ctaLabel: safeText(40),
  couponCode: optionalText(30),
  targetView: z2.enum(["menu", "reservations", "story"]).default("menu"),
  active: z2.boolean().default(true),
  accentTone: z2.enum(["jade", "terracotta", "copper", "brass"]).default("jade")
});
var settingsPatchSchema = z2.object({
  name: z2.string().trim().min(1).max(60).optional(),
  chineseName: z2.string().trim().max(30).optional(),
  tagline: z2.string().trim().max(140).optional(),
  description: z2.string().trim().max(500).optional(),
  address: z2.string().trim().max(160).optional(),
  cityLine: z2.string().trim().max(120).optional(),
  phone: z2.string().trim().max(40).optional(),
  email: z2.string().trim().email().max(120).optional(),
  currency: z2.string().trim().min(3).max(5).optional(),
  currencySymbol: z2.string().trim().min(1).max(4).optional(),
  taxRate: z2.number().min(0).max(0.35).optional(),
  deliveryFee: z2.number().min(0).max(100).optional(),
  freeDeliveryThreshold: z2.number().min(0).max(1e3).optional(),
  acceptingOrders: z2.boolean().optional(),
  reservationLeadHours: z2.number().int().min(0).max(48).optional(),
  socialInstagram: z2.string().trim().max(80).optional(),
  socialWechat: z2.string().trim().max(80).optional(),
  openingHours: z2.array(
    z2.object({
      days: safeText(80),
      morning: safeText(100),
      lunch: safeText(100),
      dinner: safeText(100)
    })
  ).max(7).optional()
});
function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}
function getEnvAdminPasscode() {
  return (process.env.ADMIN_PASSCODE || "").trim();
}
function computeDiscount(subtotal, coupon) {
  if (!coupon.active) return 0;
  if (coupon.usedCount >= coupon.maxUses) return 0;
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  if (coupon.expiresAt < today) return 0;
  if (subtotal < coupon.minOrderAmount) return 0;
  if (coupon.discountType === "percentage") {
    const pct = Math.min(coupon.discountValue, 90);
    return Number((subtotal * pct / 100).toFixed(2));
  }
  return Number(Math.min(coupon.discountValue, subtotal).toFixed(2));
}
function getAvailableTables(store, date, time, guests, zonePreference) {
  const activeReservations = store.reservations.filter(
    (r) => r.date === date && r.status !== "cancelled" && r.status !== "completed"
  );
  const [reqH, reqM] = time.split(":").map(Number);
  const reqMins = reqH * 60 + reqM;
  const occupiedTableIds = /* @__PURE__ */ new Set();
  for (const r of activeReservations) {
    if (!r.tableId) continue;
    const [rH, rM] = r.time.split(":").map(Number);
    const rMins = rH * 60 + rM;
    if (Math.abs(reqMins - rMins) < 105) {
      occupiedTableIds.add(r.tableId);
    }
  }
  return store.tables.filter((tbl) => {
    if (!tbl.isActive) return false;
    if (tbl.capacity < guests) return false;
    if (occupiedTableIds.has(tbl.id)) return false;
    if (zonePreference && zonePreference !== "Any" && tbl.zone !== zonePreference) {
      return false;
    }
    return true;
  }).sort((a, b) => a.capacity - b.capacity);
}
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, time: (/* @__PURE__ */ new Date()).toISOString() });
});
app.get("/api/bootstrap", (_req, res) => {
  const store = getStore();
  res.setHeader("Cache-Control", "no-cache");
  const payload = {
    settings: store.settings,
    categories: [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    dishes: store.dishes,
    tables: store.tables.filter((t) => t.isActive),
    promotions: store.promotions.filter((p) => p.active),
    testimonials: store.testimonials,
    faqs: store.faqs,
    cms: store.cmsPublished,
    design: store.designConfig,
    reviews: store.reviews.filter((r) => r.status === "published"),
    version: store.version
  };
  res.json(payload);
});
app.post("/api/newsletter/subscribe", handleNewsletterSubscribe);
app.use("/api/admin", adminExtendedRouter);
app.get("/api/dishes", (req, res) => {
  const store = getStore();
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
  const dietary = typeof req.query.dietary === "string" ? req.query.dietary : "";
  const onlyAvailable = req.query.available === "true";
  const results = store.dishes.filter((d) => {
    if (onlyAvailable && !d.available) return false;
    if (category && category !== "all" && d.categoryId !== category) return false;
    if (dietary && dietary !== "all" && !d.dietaryTags.includes(dietary)) return false;
    if (search) {
      const hay = `${d.name} ${d.chineseName} ${d.description} ${d.ingredients.join(" ")}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
  res.json({ dishes: results });
});
app.get("/api/dishes/:id", (req, res) => {
  const store = getStore();
  const dish = store.dishes.find((d) => d.id === req.params.id || d.slug === req.params.id);
  if (!dish) {
    res.status(404).json({ error: "Dish not found." });
    return;
  }
  res.json({ dish });
});
app.get("/api/tables/availability", (req, res) => {
  const date = typeof req.query.date === "string" ? req.query.date : "";
  const time = typeof req.query.time === "string" ? req.query.time : "19:00";
  const guests = Math.max(1, Math.min(10, Number(req.query.guests) || 2));
  const zone = typeof req.query.zone === "string" ? req.query.zone : "Any";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    res.status(400).json({ error: "Provide valid date (YYYY-MM-DD) and time (HH:mm)." });
    return;
  }
  const store = getStore();
  const exact = getAvailableTables(store, date, time, guests, zone);
  const anyZone = zone !== "Any" ? getAvailableTables(store, date, time, guests, "Any") : exact;
  res.json({
    available: exact.length > 0,
    availableCount: exact.length,
    tables: exact,
    alternateZonesAvailable: exact.length === 0 && anyZone.length > 0
  });
});
app.post("/api/coupons/validate", (req, res) => {
  const codeRaw = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
  const subtotal = Number(req.body?.subtotal || 0);
  if (!codeRaw || !Number.isFinite(subtotal) || subtotal < 0) {
    res.status(400).json({ error: "Enter a valid coupon code." });
    return;
  }
  const store = getStore();
  const coupon = store.coupons.find((c) => c.code.toUpperCase() === codeRaw);
  if (!coupon || !coupon.active) {
    res.status(404).json({ error: "Coupon code is not valid or inactive." });
    return;
  }
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  if (coupon.expiresAt < today) {
    res.status(400).json({ error: "This coupon has expired." });
    return;
  }
  if (coupon.usedCount >= coupon.maxUses) {
    res.status(400).json({ error: "This coupon has reached its usage limit." });
    return;
  }
  if (subtotal < coupon.minOrderAmount) {
    res.status(400).json({
      error: `Minimum order of ${store.settings.currencySymbol}${coupon.minOrderAmount.toFixed(2)} required for ${coupon.code}.`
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
      discountAmount
    }
  });
});
app.post("/api/auth/register", (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid registration details." });
    return;
  }
  const store = getStore();
  const emailLower = parsed.data.email.toLowerCase();
  if (store.users.some((u) => u.email.toLowerCase() === emailLower)) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }
  const { salt, hash } = hashPassword(parsed.data.password);
  const userId = `usr-${crypto3.randomBytes(6).toString("hex")}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const newUser = {
    id: userId,
    name: parsed.data.name,
    email: emailLower,
    phone: parsed.data.phone || "",
    role: "customer",
    favoriteDishIds: [],
    savedAddresses: [],
    createdAt: now,
    lastOrderAt: null,
    active: true,
    passwordHash: hash,
    passwordSalt: salt
  };
  store.users.push(newUser);
  saveStore(store);
  const token = signToken(
    { sub: newUser.id, role: "customer", email: newUser.email, name: newUser.name },
    60 * 60 * 24 * 7
  );
  res.status(201).json({ token, user: toPublicUser(newUser) });
});
app.post("/api/auth/login", (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a valid email and password." });
    return;
  }
  const store = getStore();
  const emailLower = parsed.data.email.toLowerCase();
  const user = store.users.find((u) => u.email.toLowerCase() === emailLower);
  if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: "Incorrect email or password." });
    return;
  }
  if (!user.active) {
    res.status(403).json({ error: "This account is currently paused. Contact the restaurant concierge." });
    return;
  }
  const token = signToken(
    { sub: user.id, role: "customer", email: user.email, name: user.name },
    60 * 60 * 24 * 7
  );
  res.json({ token, user: toPublicUser(user) });
});
app.get("/api/auth/me", requireAuth, (req, res) => {
  if (req.auth?.role !== "customer") {
    res.status(403).json({ error: "Customer session required." });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth.sub);
  if (!user) {
    res.status(404).json({ error: "Account not found." });
    return;
  }
  res.json({ user: toPublicUser(user) });
});
app.patch("/api/auth/profile", requireAuth, (req, res) => {
  if (req.auth?.role !== "customer") {
    res.status(403).json({ error: "Customer session required." });
    return;
  }
  const schema = z2.object({
    name: safeText(80).optional(),
    phone: z2.string().trim().max(40).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid profile update." });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth.sub);
  if (!user) {
    res.status(404).json({ error: "Account not found." });
    return;
  }
  if (parsed.data.name) user.name = parsed.data.name;
  if (parsed.data.phone !== void 0) user.phone = parsed.data.phone;
  saveStore(store);
  res.json({ user: toPublicUser(user) });
});
app.post("/api/auth/favorites/:dishId", requireAuth, (req, res) => {
  if (req.auth?.role !== "customer") {
    res.status(403).json({ error: "Customer session required." });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth.sub);
  if (!user) {
    res.status(404).json({ error: "Account not found." });
    return;
  }
  const dishId = req.params.dishId;
  if (!store.dishes.some((d) => d.id === dishId)) {
    res.status(404).json({ error: "Dish not found." });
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
app.post("/api/auth/addresses", requireAuth, (req, res) => {
  if (req.auth?.role !== "customer") {
    res.status(403).json({ error: "Customer session required." });
    return;
  }
  const parsed = addressSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid address." });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth.sub);
  if (!user) {
    res.status(404).json({ error: "Account not found." });
    return;
  }
  const newAddress = {
    id: `addr-${crypto3.randomBytes(5).toString("hex")}`,
    label: parsed.data.label,
    street: parsed.data.street,
    city: parsed.data.city,
    postalCode: parsed.data.postalCode,
    instructions: parsed.data.instructions || void 0
  };
  user.savedAddresses.push(newAddress);
  saveStore(store);
  res.status(201).json({ address: newAddress, user: toPublicUser(user) });
});
app.delete("/api/auth/addresses/:addressId", requireAuth, (req, res) => {
  if (req.auth?.role !== "customer") {
    res.status(403).json({ error: "Customer session required." });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.auth.sub);
  if (!user) {
    res.status(404).json({ error: "Account not found." });
    return;
  }
  user.savedAddresses = user.savedAddresses.filter((a) => a.id !== req.params.addressId);
  saveStore(store);
  res.json({ user: toPublicUser(user) });
});
app.get("/api/auth/orders", requireAuth, (req, res) => {
  if (req.auth?.role !== "customer") {
    res.status(403).json({ error: "Customer session required." });
    return;
  }
  const store = getStore();
  const orders = store.orders.filter((o) => o.userId === req.auth.sub || o.customerEmail.toLowerCase() === req.auth.email.toLowerCase()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders });
});
app.get("/api/auth/reservations", requireAuth, (req, res) => {
  if (req.auth?.role !== "customer") {
    res.status(403).json({ error: "Customer session required." });
    return;
  }
  const store = getStore();
  const reservations = store.reservations.filter((r) => r.userId === req.auth.sub || r.guestEmail.toLowerCase() === req.auth.email.toLowerCase()).sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  res.json({ reservations });
});
app.post("/api/orders", (req, res) => {
  const parsed = orderCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid order details." });
    return;
  }
  const store = getStore();
  if (!store.settings.acceptingOrders) {
    res.status(503).json({ error: "Online ordering is temporarily paused. Please call the restaurant." });
    return;
  }
  if (parsed.data.fulfillmentType === "delivery" && !parsed.data.deliveryAddress?.trim()) {
    res.status(400).json({ error: "Delivery address is required for delivery orders." });
    return;
  }
  if (parsed.data.paymentMethod === "pay_at_pickup" && parsed.data.fulfillmentType !== "pickup") {
    res.status(400).json({ error: "Pay at pickup is only available for pickup orders." });
    return;
  }
  const orderItems = [];
  for (const reqItem of parsed.data.items) {
    const dish = store.dishes.find((d) => d.id === reqItem.dishId);
    if (!dish || !dish.available) {
      res.status(400).json({ error: "One or more selected dishes are currently unavailable." });
      return;
    }
    const basePrice = dish.discountPrice ?? dish.price;
    const selectedOptions = [];
    let deltaSum = 0;
    for (const group of dish.customizations) {
      const matched = group.choices.find((c) => reqItem.selectedChoiceIds.includes(c.id));
      if (matched) {
        selectedOptions.push({
          groupName: group.name,
          choiceLabel: matched.label,
          priceDelta: matched.priceDelta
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
      specialInstructions: reqItem.specialInstructions || void 0
    });
  }
  const subtotal = Number(orderItems.reduce((sum, i) => sum + i.lineTotal, 0).toFixed(2));
  let discountAmount = 0;
  let appliedCouponCode = null;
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
  const deliveryFee = parsed.data.fulfillmentType === "delivery" && discountedSubtotal < store.settings.freeDeliveryThreshold ? store.settings.deliveryFee : 0;
  const totalAmount = Number((discountedSubtotal + taxAmount + deliveryFee).toFixed(2));
  const auth = extractBearer(req);
  const orderNum = store.counters.orderNumber++;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const newOrder = {
    id: `ord-${orderNum}`,
    orderNumber: `QC-${orderNum}`,
    userId: auth?.role === "customer" ? auth.sub : null,
    customerName: parsed.data.customerName,
    customerEmail: parsed.data.customerEmail.toLowerCase(),
    customerPhone: parsed.data.customerPhone,
    fulfillmentType: parsed.data.fulfillmentType,
    deliveryAddress: parsed.data.fulfillmentType === "delivery" ? parsed.data.deliveryAddress || null : null,
    notes: parsed.data.notes || null,
    items: orderItems,
    subtotal,
    discountAmount,
    couponCode: appliedCouponCode,
    taxAmount,
    deliveryFee,
    totalAmount,
    status: parsed.data.paymentMethod === "pay_at_pickup" ? "pending" : "confirmed",
    payment: {
      method: parsed.data.paymentMethod,
      status: parsed.data.paymentMethod === "pay_at_pickup" ? "pending_collection" : "paid",
      reference: `PAY-${orderNum}${crypto3.randomBytes(2).toString("hex").toUpperCase()}`,
      lastFour: parsed.data.paymentMethod === "card" ? parsed.data.cardLastFour || "4242" : void 0,
      paidAt: now
    },
    createdAt: now,
    updatedAt: now
  };
  store.orders.unshift(newOrder);
  if (auth?.role === "customer") {
    const user = store.users.find((u) => u.id === auth.sub);
    if (user) user.lastOrderAt = now;
  }
  pushNotification(
    store,
    "order",
    `New Order ${newOrder.orderNumber}`,
    `${newOrder.customerName} placed a ${newOrder.fulfillmentType} order (${store.settings.currencySymbol}${newOrder.totalAmount.toFixed(2)}).`,
    "success"
  );
  saveStore(store);
  res.status(201).json({ order: newOrder });
});
app.post("/api/reservations", (req, res) => {
  const parsed = reservationCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid reservation details." });
    return;
  }
  const store = getStore();
  let availableTables = getAvailableTables(
    store,
    parsed.data.date,
    parsed.data.time,
    parsed.data.guests,
    parsed.data.zonePreference
  );
  if (availableTables.length === 0 && parsed.data.zonePreference !== "Any") {
    res.status(409).json({
      error: `No tables available in ${parsed.data.zonePreference} for ${parsed.data.guests} guests at ${parsed.data.time}. Try selecting Any seating area or another time.`
    });
    return;
  }
  if (availableTables.length === 0) {
    res.status(409).json({
      error: `We are fully booked for ${parsed.data.guests} guests at ${parsed.data.time} on ${parsed.data.date}. Please choose another time.`
    });
    return;
  }
  const assigned = availableTables[0];
  const auth = extractBearer(req);
  const codeNum = store.counters.reservationCode++;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const newReservation = {
    id: `res-${codeNum}`,
    confirmationCode: `QCR-${codeNum}`,
    userId: auth?.role === "customer" ? auth.sub : null,
    guestName: parsed.data.guestName,
    guestEmail: parsed.data.guestEmail.toLowerCase(),
    guestPhone: parsed.data.guestPhone,
    date: parsed.data.date,
    time: parsed.data.time,
    guests: parsed.data.guests,
    tableId: assigned.id,
    tableLabel: assigned.label,
    zonePreference: parsed.data.zonePreference === "Any" ? assigned.zone : parsed.data.zonePreference,
    occasion: parsed.data.occasion || null,
    specialRequests: parsed.data.specialRequests || null,
    status: "confirmed",
    createdAt: now,
    updatedAt: now
  };
  store.reservations.unshift(newReservation);
  pushNotification(
    store,
    "reservation",
    `New Reservation ${newReservation.confirmationCode}`,
    `${newReservation.guestName} \xB7 ${newReservation.guests} guests on ${newReservation.date} at ${newReservation.time}.`,
    "info"
  );
  saveStore(store);
  res.status(201).json({ reservation: newReservation });
});
app.get("/api/admin/status", (_req, res) => {
  const store = getStore();
  const envPass = getEnvAdminPasscode();
  if (envPass) {
    res.json({ configured: true, mode: "env" });
    return;
  }
  if (store.adminCredential) {
    res.json({ configured: true, mode: "claimed", emailHint: store.adminCredential.email });
    return;
  }
  res.json({ configured: false, mode: "unclaimed" });
});
app.post("/api/admin/claim", (req, res) => {
  const envPass = getEnvAdminPasscode();
  if (envPass) {
    res.status(409).json({ error: "Administrator passcode is managed by environment configuration." });
    return;
  }
  const store = getStore();
  if (store.adminCredential) {
    res.status(409).json({ error: "Administrator account has already been claimed." });
    return;
  }
  const parsed = adminClaimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid setup fields." });
    return;
  }
  const { salt, hash } = hashPassword(parsed.data.password);
  store.adminCredential = {
    username: parsed.data.username,
    email: parsed.data.email.toLowerCase(),
    passwordHash: hash,
    passwordSalt: salt,
    claimedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  saveStore(store);
  const token = signToken(
    {
      sub: "admin-owner",
      role: "admin",
      email: store.adminCredential.email,
      name: store.adminCredential.username
    },
    60 * 60 * 12
  );
  res.status(201).json({
    token,
    admin: {
      name: store.adminCredential.username,
      email: store.adminCredential.email,
      role: "admin"
    }
  });
});
app.post("/api/admin/login", (req, res) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please enter your administrator password." });
    return;
  }
  const envPass = getEnvAdminPasscode();
  const store = getStore();
  if (envPass) {
    if (!timingSafeEqualString(parsed.data.password, envPass)) {
      res.status(401).json({ error: "Incorrect administrator passcode." });
      return;
    }
    const token2 = signToken(
      { sub: "admin-env", role: "admin", email: store.settings.email, name: "Administrator" },
      60 * 60 * 12
    );
    res.json({
      token: token2,
      admin: { name: "Administrator", email: store.settings.email, role: "admin" }
    });
    return;
  }
  if (!store.adminCredential) {
    res.status(409).json({ error: "No administrator password configured yet. Please complete first-run setup." });
    return;
  }
  const identifier = parsed.data.identifier.trim().toLowerCase();
  const matchedStaff = store.staffUsers.find(
    (s) => s.active && (s.email.toLowerCase() === identifier || s.name.toLowerCase() === identifier)
  );
  if (matchedStaff && verifyPassword(parsed.data.password, matchedStaff.passwordSalt, matchedStaff.passwordHash)) {
    matchedStaff.lastLoginAt = (/* @__PURE__ */ new Date()).toISOString();
    pushAudit(store, matchedStaff.name, matchedStaff.roleId, "LOGIN", "auth", "Signed in to management console.");
    saveStore(store);
    const token2 = signToken(
      {
        sub: matchedStaff.id,
        role: "admin",
        roleId: matchedStaff.roleId,
        email: matchedStaff.email,
        name: matchedStaff.name
      },
      60 * 60 * (store.securitySettings.sessionHours || 12)
    );
    res.json({
      token: token2,
      admin: {
        name: matchedStaff.name,
        email: matchedStaff.email,
        role: "admin",
        roleId: matchedStaff.roleId
      }
    });
    return;
  }
  const validPwd = verifyPassword(
    parsed.data.password,
    store.adminCredential.passwordSalt,
    store.adminCredential.passwordHash
  );
  const identifierMatches = !identifier || identifier === store.adminCredential.email.toLowerCase() || identifier === store.adminCredential.username.toLowerCase();
  if (!validPwd || !identifierMatches) {
    res.status(401).json({ error: "Invalid administrator credentials." });
    return;
  }
  const token = signToken(
    {
      sub: "admin-owner",
      role: "admin",
      roleId: "super_admin",
      email: store.adminCredential.email,
      name: store.adminCredential.username
    },
    60 * 60 * (store.securitySettings.sessionHours || 12)
  );
  pushAudit(store, store.adminCredential.username, "super_admin", "LOGIN", "auth", "Owner signed in to management console.");
  saveStore(store);
  res.json({
    token,
    admin: {
      name: store.adminCredential.username,
      email: store.adminCredential.email,
      role: "admin",
      roleId: "super_admin"
    }
  });
});
app.post("/api/admin/upload", requireAdmin, (req, res) => {
  const dataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl : "";
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({ error: "Upload a valid PNG, JPEG, or WebP image." });
    return;
  }
  const extRaw = match[1] === "jpeg" ? "jpg" : match[1];
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 4 * 1024 * 1024) {
    res.status(413).json({ error: "Image must be smaller than 4 MB." });
    return;
  }
  const isPng = buffer.length >= 8 && buffer[0] === 137 && buffer[1] === 80 && buffer[2] === 78 && buffer[3] === 71;
  const isJpg = buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  const isWebp = buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (!isPng && !isJpg && !isWebp) {
    res.status(400).json({ error: "Uploaded file signature does not match a valid image." });
    return;
  }
  if (!fs2.existsSync(UPLOADS_DIR)) {
    fs2.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const filename = `${crypto3.randomBytes(12).toString("hex")}.${extRaw}`;
  const resolved = path2.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path2.sep)) {
    res.status(400).json({ error: "Invalid upload destination." });
    return;
  }
  fs2.writeFileSync(resolved, buffer);
  res.status(201).json({ url: `/api/uploads/${filename}` });
});
app.get("/api/uploads/:filename", (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-f0-9]{24}\.(png|jpg|webp)$/.test(filename)) {
    res.status(404).end();
    return;
  }
  const resolved = path2.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path2.sep) || !fs2.existsSync(resolved)) {
    res.status(404).end();
    return;
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.sendFile(resolved);
});
app.get("/api/admin/analytics", requireAdmin, (req, res) => {
  const store = getStore();
  const rangeParam = typeof req.query.range === "string" ? req.query.range : "14d";
  res.json(computeExtendedAnalytics(store, rangeParam));
});
app.get("/api/admin/dishes", requireAdmin, (_req, res) => {
  const store = getStore();
  res.json({ dishes: store.dishes, categories: store.categories });
});
app.post("/api/admin/dishes", requireAdmin, (req, res) => {
  const parsed = dishInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid dish data." });
    return;
  }
  const store = getStore();
  if (!store.categories.some((c) => c.id === parsed.data.categoryId)) {
    res.status(400).json({ error: "Selected category does not exist." });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const id = `dish-${crypto3.randomBytes(5).toString("hex")}`;
  const dish = {
    id,
    slug: `${slugify(parsed.data.name)}-${id.slice(-4)}`,
    categoryId: parsed.data.categoryId,
    name: parsed.data.name,
    chineseName: parsed.data.chineseName,
    description: parsed.data.description,
    longDescription: parsed.data.longDescription || parsed.data.description,
    price: Number(parsed.data.price.toFixed(2)),
    discountPrice: parsed.data.discountPrice && parsed.data.discountPrice < parsed.data.price ? Number(parsed.data.discountPrice.toFixed(2)) : null,
    imageUrl: parsed.data.imageUrl,
    galleryAccent: store.categories.find((c) => c.id === parsed.data.categoryId)?.visualTone || "#2C5E4F",
    ingredients: parsed.data.ingredients,
    dietaryTags: parsed.data.dietaryTags,
    spiceLevel: parsed.data.spiceLevel,
    customizations: [],
    available: parsed.data.available,
    popular: parsed.data.popular,
    chefSpecial: parsed.data.chefSpecial,
    seasonal: parsed.data.seasonal,
    prepMinutes: parsed.data.prepMinutes,
    servingNote: parsed.data.servingNote || "Prepared fresh to order",
    createdAt: now,
    updatedAt: now
  };
  store.dishes.unshift(dish);
  saveStore(store);
  res.status(201).json({ dish });
});
app.patch("/api/admin/dishes/:id", requireAdmin, (req, res) => {
  const parsed = dishInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid dish update." });
    return;
  }
  const store = getStore();
  const dish = store.dishes.find((d) => d.id === req.params.id);
  if (!dish) {
    res.status(404).json({ error: "Dish not found." });
    return;
  }
  Object.assign(dish, {
    ...parsed.data,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  saveStore(store);
  res.json({ dish });
});
app.delete("/api/admin/dishes/:id", requireAdmin, (req, res) => {
  const store = getStore();
  const initialLen = store.dishes.length;
  store.dishes = store.dishes.filter((d) => d.id !== req.params.id);
  if (store.dishes.length === initialLen) {
    res.status(404).json({ error: "Dish not found." });
    return;
  }
  saveStore(store);
  res.json({ deleted: true });
});
app.get("/api/admin/orders", requireAdmin, (_req, res) => {
  const store = getStore();
  const orders = [...store.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders });
});
app.patch("/api/admin/orders/:id/status", requireAdmin, (req, res) => {
  const schema = z2.object({
    status: z2.enum([
      "pending",
      "confirmed",
      "preparing",
      "ready",
      "out_for_delivery",
      "completed",
      "cancelled"
    ])
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid order status." });
    return;
  }
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: "Order not found." });
    return;
  }
  order.status = parsed.data.status;
  order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  if (parsed.data.status === "cancelled" && order.payment.status === "paid") {
    order.payment.status = "refunded";
  }
  if (parsed.data.status === "completed" && order.payment.status === "pending_collection") {
    order.payment.status = "paid";
  }
  saveStore(store);
  res.json({ order });
});
app.get("/api/admin/customers", requireAdmin, (_req, res) => {
  const store = getStore();
  const customers = store.users.map((u) => {
    const userOrders = store.orders.filter(
      (o) => (o.userId === u.id || o.customerEmail.toLowerCase() === u.email.toLowerCase()) && o.status !== "cancelled"
    );
    const lifetimeSpend = Number(userOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2));
    return {
      ...toPublicUser(u),
      orderCount: userOrders.length,
      lifetimeSpend
    };
  });
  res.json({ customers });
});
app.patch("/api/admin/customers/:id", requireAdmin, (req, res) => {
  const parsed = z2.object({ active: z2.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid customer update." });
    return;
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: "Customer not found." });
    return;
  }
  user.active = parsed.data.active;
  saveStore(store);
  res.json({ customer: toPublicUser(user) });
});
app.get("/api/admin/reservations", requireAdmin, (_req, res) => {
  const store = getStore();
  const reservations = [...store.reservations].sort(
    (a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
  );
  res.json({ reservations, tables: store.tables });
});
app.patch("/api/admin/reservations/:id", requireAdmin, (req, res) => {
  const schema = z2.object({
    status: z2.enum(["pending", "confirmed", "seated", "completed", "cancelled"]).optional(),
    tableId: z2.string().trim().max(40).optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid reservation update." });
    return;
  }
  const store = getStore();
  const reservation = store.reservations.find((r) => r.id === req.params.id);
  if (!reservation) {
    res.status(404).json({ error: "Reservation not found." });
    return;
  }
  if (parsed.data.status) {
    reservation.status = parsed.data.status;
  }
  if (parsed.data.tableId !== void 0) {
    if (parsed.data.tableId) {
      const table = store.tables.find((t) => t.id === parsed.data.tableId);
      if (!table) {
        res.status(400).json({ error: "Selected table does not exist." });
        return;
      }
      reservation.tableId = table.id;
      reservation.tableLabel = table.label;
    } else {
      reservation.tableId = null;
      reservation.tableLabel = null;
    }
  }
  reservation.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  saveStore(store);
  res.json({ reservation });
});
app.get("/api/admin/coupons", requireAdmin, (_req, res) => {
  res.json({ coupons: getStore().coupons });
});
app.post("/api/admin/coupons", requireAdmin, (req, res) => {
  const parsed = couponInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid coupon data." });
    return;
  }
  const store = getStore();
  if (store.coupons.some((c) => c.code.toUpperCase() === parsed.data.code)) {
    res.status(409).json({ error: "A coupon with that code already exists." });
    return;
  }
  const coupon = {
    id: `cpn-${crypto3.randomBytes(5).toString("hex")}`,
    ...parsed.data,
    usedCount: 0,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.coupons.unshift(coupon);
  saveStore(store);
  res.status(201).json({ coupon });
});
app.patch("/api/admin/coupons/:id", requireAdmin, (req, res) => {
  const parsed = couponInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid coupon update." });
    return;
  }
  const store = getStore();
  const coupon = store.coupons.find((c) => c.id === req.params.id);
  if (!coupon) {
    res.status(404).json({ error: "Coupon not found." });
    return;
  }
  Object.assign(coupon, parsed.data);
  saveStore(store);
  res.json({ coupon });
});
app.delete("/api/admin/coupons/:id", requireAdmin, (req, res) => {
  const store = getStore();
  store.coupons = store.coupons.filter((c) => c.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});
app.get("/api/admin/promotions", requireAdmin, (_req, res) => {
  res.json({ promotions: getStore().promotions });
});
app.post("/api/admin/promotions", requireAdmin, (req, res) => {
  const parsed = promoInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid campaign details." });
    return;
  }
  const store = getStore();
  const promo = {
    id: `promo-${crypto3.randomBytes(5).toString("hex")}`,
    ...parsed.data,
    couponCode: parsed.data.couponCode ? parsed.data.couponCode.toUpperCase() : null,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.promotions.unshift(promo);
  saveStore(store);
  res.status(201).json({ promotion: promo });
});
app.patch("/api/admin/promotions/:id", requireAdmin, (req, res) => {
  const parsed = promoInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid campaign update." });
    return;
  }
  const store = getStore();
  const promo = store.promotions.find((p) => p.id === req.params.id);
  if (!promo) {
    res.status(404).json({ error: "Campaign not found." });
    return;
  }
  Object.assign(promo, parsed.data);
  saveStore(store);
  res.json({ promotion: promo });
});
app.delete("/api/admin/promotions/:id", requireAdmin, (req, res) => {
  const store = getStore();
  store.promotions = store.promotions.filter((p) => p.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});
app.get("/api/admin/settings", requireAdmin, (_req, res) => {
  res.json({ settings: getStore().settings });
});
app.patch("/api/admin/settings", requireAdmin, (req, res) => {
  const parsed = settingsPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid settings update." });
    return;
  }
  const store = getStore();
  Object.assign(store.settings, parsed.data);
  saveStore(store);
  res.json({ settings: store.settings });
});
app.get("/api/admin/export/orders.csv", requireAdmin, (_req, res) => {
  const store = getStore();
  const header = [
    "Order Number",
    "Date",
    "Customer",
    "Email",
    "Fulfillment",
    "Items",
    "Subtotal",
    "Discount",
    "Tax",
    "Delivery Fee",
    "Total",
    "Payment Method",
    "Payment Status",
    "Order Status"
  ].map(csvCell).join(",");
  const rows = store.orders.map(
    (o) => [
      o.orderNumber,
      o.createdAt,
      o.customerName,
      o.customerEmail,
      o.fulfillmentType,
      o.items.map((i) => `${i.quantity}x ${i.name}`).join("; "),
      o.subtotal.toFixed(2),
      o.discountAmount.toFixed(2),
      o.taxAmount.toFixed(2),
      o.deliveryFee.toFixed(2),
      o.totalAmount.toFixed(2),
      o.payment.method,
      o.payment.status,
      o.status
    ].map(csvCell).join(",")
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="qingci-orders.csv"');
  res.send([header, ...rows].join("\n"));
});
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path2.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found." });
        return;
      }
      res.sendFile(path2.resolve(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Qingci server running on http://0.0.0.0:${PORT}`);
  });
}
var isMainModule = typeof process !== "undefined" && Array.isArray(process.argv) && Boolean(process.argv[1]) && (process.argv[1].endsWith("server.ts") || process.argv[1].endsWith("server.js"));
if (!process.env.VERCEL && !process.env.VERCEL_ENV && isMainModule) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
var server_default = app;
export {
  app,
  server_default as default,
  startServer
};
