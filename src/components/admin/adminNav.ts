import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  CalendarDays,
  ChefHat,
  CreditCard,
  Database,
  DollarSign,
  FileBarChart,
  FileText,
  FolderKanban,
  Gauge,
  Globe,
  Heart,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  ListChecks,
  Lock,
  Mail,
  Megaphone,
  MessageSquare,
  Palette,
  PanelBottom,
  PanelTop,
  Percent,
  PlusCircle,
  Receipt,
  RefreshCcw,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Sun,
  TableProperties,
  Tag,
  Ticket,
  TrendingUp,
  Truck,
  Type,
  Users,
  UtensilsCrossed,
  Clock,
  type LucideIcon,
} from 'lucide-react';
import type { AdminPermission } from '../../../shared/types.ts';

export type AdminRouteId =
  // 1. Overview
  | 'overview-dashboard'
  | 'overview-analytics'
  | 'overview-reports'
  | 'overview-logs'
  // 2. Restaurant Operations
  | 'ops-live-orders'
  | 'ops-all-orders'
  | 'ops-order-history'
  | 'ops-kitchen'
  | 'ops-delivery'
  | 'ops-tables'
  | 'ops-reservations'
  // 3. Menu & Products
  | 'menu-all'
  | 'menu-add'
  | 'menu-categories'
  | 'menu-ingredients'
  | 'menu-variations'
  | 'menu-addons'
  | 'menu-inventory'
  | 'menu-availability'
  // 4. Customers
  | 'cust-directory'
  | 'cust-profiles'
  | 'cust-segmentation'
  | 'cust-feedback'
  | 'cust-reviews'
  // 5. Marketing
  | 'mkt-promotions'
  | 'mkt-coupons'
  | 'mkt-campaigns'
  | 'mkt-loyalty'
  | 'mkt-featured'
  | 'mkt-newsletter'
  // 6. Website CMS
  | 'cms-homepage'
  | 'cms-header'
  | 'cms-hero'
  | 'cms-pages'
  | 'cms-sections'
  | 'cms-showcase'
  | 'cms-gallery'
  | 'cms-testimonials'
  | 'cms-footer'
  | 'cms-popup'
  | 'cms-seo'
  | 'cms-media'
  // 7. Design & Appearance
  | 'des-palette'
  | 'des-typography'
  | 'des-themes'
  | 'des-time-themes'
  | 'des-shapes'
  | 'des-buttons'
  | 'des-cards'
  | 'des-animations'
  | 'des-layout'
  // 8. Financial Management
  | 'fin-revenue'
  | 'fin-expenses'
  | 'fin-payments'
  | 'fin-refunds'
  | 'fin-tax'
  | 'fin-discounts'
  | 'fin-reports'
  // 9. System Settings
  | 'sys-general'
  | 'sys-info'
  | 'sys-hours'
  | 'sys-delivery'
  | 'sys-payments'
  | 'sys-notifications'
  | 'sys-roles'
  | 'sys-permissions'
  | 'sys-security'
  | 'sys-backup';

export interface AdminNavItem {
  id: AdminRouteId;
  label: string;
  icon: LucideIcon;
  permission?: AdminPermission;
}

export interface AdminNavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    items: [
      { id: 'overview-dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard:view' },
      { id: 'overview-analytics', label: 'Analytics', icon: BarChart3, permission: 'analytics:view' },
      { id: 'overview-reports', label: 'Reports', icon: FileBarChart, permission: 'analytics:view' },
      { id: 'overview-logs', label: 'Activity Logs', icon: ScrollText, permission: 'dashboard:view' },
    ],
  },
  {
    id: 'operations',
    label: 'Restaurant Operations',
    icon: ShoppingBag,
    items: [
      { id: 'ops-live-orders', label: 'Live Orders', icon: Activity, permission: 'orders:manage' },
      { id: 'ops-all-orders', label: 'All Orders', icon: ShoppingBag, permission: 'orders:manage' },
      { id: 'ops-order-history', label: 'Order History', icon: Clock, permission: 'orders:manage' },
      { id: 'ops-kitchen', label: 'Kitchen Management', icon: ChefHat, permission: 'kitchen:manage' },
      { id: 'ops-delivery', label: 'Delivery Management', icon: Truck, permission: 'orders:manage' },
      { id: 'ops-tables', label: 'Table Management', icon: TableProperties, permission: 'reservations:manage' },
      { id: 'ops-reservations', label: 'Reservations', icon: CalendarDays, permission: 'reservations:manage' },
    ],
  },
  {
    id: 'menu',
    label: 'Menu & Products',
    icon: UtensilsCrossed,
    items: [
      { id: 'menu-all', label: 'All Food Items', icon: UtensilsCrossed, permission: 'menu:manage' },
      { id: 'menu-add', label: 'Add New Dish', icon: PlusCircle, permission: 'menu:manage' },
      { id: 'menu-categories', label: 'Categories', icon: FolderKanban, permission: 'menu:manage' },
      { id: 'menu-ingredients', label: 'Ingredients', icon: Boxes, permission: 'inventory:manage' },
      { id: 'menu-variations', label: 'Food Variations', icon: Layers, permission: 'menu:manage' },
      { id: 'menu-addons', label: 'Add-ons & Extras', icon: ListChecks, permission: 'menu:manage' },
      { id: 'menu-inventory', label: 'Inventory', icon: Boxes, permission: 'inventory:manage' },
      { id: 'menu-availability', label: 'Availability', icon: ShieldCheck, permission: 'menu:manage' },
    ],
  },
  {
    id: 'customers',
    label: 'Customers',
    icon: Users,
    items: [
      { id: 'cust-directory', label: 'Customer Directory', icon: Users, permission: 'customers:manage' },
      { id: 'cust-profiles', label: 'Customer Profiles', icon: Users, permission: 'customers:manage' },
      { id: 'cust-segmentation', label: 'Segmentation', icon: Layers, permission: 'customers:manage' },
      { id: 'cust-feedback', label: 'Customer Feedback', icon: MessageSquare, permission: 'customers:manage' },
      { id: 'cust-reviews', label: 'Reviews & Ratings', icon: Star, permission: 'customers:manage' },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    icon: Megaphone,
    items: [
      { id: 'mkt-promotions', label: 'Promotions', icon: Megaphone, permission: 'marketing:manage' },
      { id: 'mkt-coupons', label: 'Coupon Management', icon: Ticket, permission: 'marketing:manage' },
      { id: 'mkt-campaigns', label: 'Campaign Management', icon: Sparkles, permission: 'marketing:manage' },
      { id: 'mkt-loyalty', label: 'Loyalty Program', icon: Heart, permission: 'marketing:manage' },
      { id: 'mkt-featured', label: 'Featured Dishes', icon: Star, permission: 'marketing:manage' },
      { id: 'mkt-newsletter', label: 'Newsletter', icon: Mail, permission: 'marketing:manage' },
    ],
  },
  {
    id: 'cms',
    label: 'Website CMS',
    icon: LayoutTemplate,
    items: [
      { id: 'cms-homepage', label: 'Homepage Builder', icon: LayoutTemplate, permission: 'cms:edit' },
      { id: 'cms-header', label: 'Header & Navigation', icon: PanelTop, permission: 'cms:edit' },
      { id: 'cms-hero', label: 'Hero Manager', icon: Sparkles, permission: 'cms:edit' },
      { id: 'cms-pages', label: 'Page Manager', icon: FileText, permission: 'cms:edit' },
      { id: 'cms-sections', label: 'Section Manager', icon: Layers, permission: 'cms:edit' },
      { id: 'cms-showcase', label: 'Food Showcase', icon: UtensilsCrossed, permission: 'cms:edit' },
      { id: 'cms-gallery', label: 'Gallery Manager', icon: ImageIcon, permission: 'cms:edit' },
      { id: 'cms-testimonials', label: 'Testimonials', icon: MessageSquare, permission: 'cms:edit' },
      { id: 'cms-footer', label: 'Footer Manager', icon: PanelBottom, permission: 'cms:edit' },
      { id: 'cms-popup', label: 'Popup Manager', icon: Bell, permission: 'cms:edit' },
      { id: 'cms-seo', label: 'SEO Manager', icon: Globe, permission: 'cms:edit' },
      { id: 'cms-media', label: 'Media Library', icon: ImageIcon, permission: 'cms:edit' },
    ],
  },
  {
    id: 'design',
    label: 'Design & Appearance',
    icon: Palette,
    items: [
      { id: 'des-palette', label: 'Global Color Palette', icon: Palette, permission: 'design:manage' },
      { id: 'des-typography', label: 'Typography Settings', icon: Type, permission: 'design:manage' },
      { id: 'des-themes', label: 'Theme Manager', icon: LayoutGrid, permission: 'design:manage' },
      { id: 'des-time-themes', label: 'Day / Night Themes', icon: Sun, permission: 'design:manage' },
      { id: 'des-shapes', label: 'Shape & Radius', icon: SlidersHorizontal, permission: 'design:manage' },
      { id: 'des-buttons', label: 'Button Styles', icon: Tag, permission: 'design:manage' },
      { id: 'des-cards', label: 'Card Design', icon: LayoutGrid, permission: 'design:manage' },
      { id: 'des-animations', label: 'Animation Settings', icon: Sparkles, permission: 'design:manage' },
      { id: 'des-layout', label: 'Layout Config', icon: LayoutTemplate, permission: 'design:manage' },
    ],
  },
  {
    id: 'finance',
    label: 'Financial Management',
    icon: DollarSign,
    items: [
      { id: 'fin-revenue', label: 'Revenue', icon: TrendingUp, permission: 'finance:manage' },
      { id: 'fin-expenses', label: 'Expenses', icon: Receipt, permission: 'finance:manage' },
      { id: 'fin-payments', label: 'Payments', icon: CreditCard, permission: 'finance:manage' },
      { id: 'fin-refunds', label: 'Refunds', icon: RefreshCcw, permission: 'finance:manage' },
      { id: 'fin-tax', label: 'Tax Management', icon: Percent, permission: 'finance:manage' },
      { id: 'fin-discounts', label: 'Discounts', icon: Tag, permission: 'finance:manage' },
      { id: 'fin-reports', label: 'Financial Reports', icon: FileBarChart, permission: 'finance:manage' },
    ],
  },
  {
    id: 'system',
    label: 'System Settings',
    icon: Settings,
    items: [
      { id: 'sys-general', label: 'General Settings', icon: Settings, permission: 'settings:manage' },
      { id: 'sys-info', label: 'Restaurant Info', icon: Store, permission: 'settings:manage' },
      { id: 'sys-hours', label: 'Opening Hours', icon: Clock, permission: 'settings:manage' },
      { id: 'sys-delivery', label: 'Delivery Settings', icon: Truck, permission: 'settings:manage' },
      { id: 'sys-payments', label: 'Payment Settings', icon: CreditCard, permission: 'settings:manage' },
      { id: 'sys-notifications', label: 'Notifications', icon: Bell, permission: 'settings:manage' },
      { id: 'sys-roles', label: 'Users & Roles', icon: Users, permission: 'roles:manage' },
      { id: 'sys-permissions', label: 'Admin Permissions', icon: ShieldCheck, permission: 'roles:manage' },
      { id: 'sys-security', label: 'Security', icon: Lock, permission: 'settings:manage' },
      { id: 'sys-backup', label: 'Database & Backup', icon: Database, permission: 'settings:manage' },
    ],
  },
];

export function findNavMeta(id: AdminRouteId): { group: AdminNavGroup; item: AdminNavItem } {
  for (const group of ADMIN_NAV_GROUPS) {
    const found = group.items.find((i) => i.id === id);
    if (found) return { group, item: found };
  }
  return { group: ADMIN_NAV_GROUPS[0], item: ADMIN_NAV_GROUPS[0].items[0] };
}

export { Gauge };
