export const ASSETS = {
  heroBanquet: '/src/assets/images/hero_celadon_banquet_1797610722983.jpg',
  xiaoLongBao: '/src/assets/images/dish_xiaolongbao_steam_1797610722618.jpg',
  mapoWagyu: '/src/assets/images/dish_mapo_wagyu_1797610722951.jpg',
  wokNoodles: '/src/assets/images/dish_wok_noodles_1797610723227.jpg',
  interiorCourtyard: '/src/assets/images/interior_dining_courtyard_1797610724659.jpg',
  chefPortrait: '/src/assets/images/chef_artisan_portrait_1797610725495.jpg',
} as const;

export function formatMoney(amount: number, symbol = '$'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toFixed(2)}`;
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function spiceLabel(level: 0 | 1 | 2 | 3): string {
  switch (level) {
    case 1:
      return 'Gentle Heat';
    case 2:
      return 'Medium Spice';
    case 3:
      return 'Bold Mala';
    default:
      return 'No Spice';
  }
}

export function statusDisplay(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function todayIsoDate(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
