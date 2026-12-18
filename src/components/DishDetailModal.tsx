import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Flame, Heart, Minus, Plus, Star, X } from 'lucide-react';
import type { CartItem, Dish } from '../../shared/types.ts';
import { formatMoney, spiceLabel } from '../lib/constants.ts';
import { enrichDish } from '../lib/editorialData.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface DishDetailModalProps {
  dish: Dish | null;
  currencySymbol: string;
  isFavorite: boolean;
  onToggleFavorite: (dishId: string) => void;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
}

export function DishDetailModal({
  dish,
  currencySymbol,
  isFavorite,
  onToggleFavorite,
  onClose,
  onAddToCart,
}: DishDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedChoices, setSelectedChoices] = useState<Record<string, string>>({});
  const [instructions, setInstructions] = useState('');

  useEffect(() => {
    if (!dish) return;
    setQuantity(1);
    setInstructions('');
    const defaults: Record<string, string> = {};
    for (const group of dish.customizations) {
      if (group.choices.length > 0) {
        defaults[group.id] = group.choices[0].id;
      }
    }
    setSelectedChoices(defaults);
  }, [dish]);

  useEffect(() => {
    if (!dish) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dish, onClose]);

  const enriched = dish ? enrichDish(dish) : null;
  const basePrice = dish ? dish.discountPrice ?? dish.price : 0;
  const optionEntries = dish
    ? dish.customizations
        .map((group) => {
          const choice = group.choices.find((c) => c.id === selectedChoices[group.id]);
          if (!choice) return null;
          return {
            groupName: group.name,
            choiceId: choice.id,
            choiceLabel: choice.label,
            priceDelta: choice.priceDelta,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : [];

  const unitPrice = Number((basePrice + optionEntries.reduce((s, o) => s + o.priceDelta, 0)).toFixed(2));
  const lineTotal = Number((unitPrice * quantity).toFixed(2));

  const handleAdd = () => {
    if (!dish || !dish.available) return;
    const sig = optionEntries.map((o) => o.choiceId).sort().join(',');
    const cartKey = `${dish.id}::${sig}::${instructions.trim()}`;
    onAddToCart({
      cartKey,
      dishId: dish.id,
      name: dish.name,
      imageUrl: dish.imageUrl,
      unitPrice,
      quantity,
      selectedOptions: optionEntries,
      specialInstructions: instructions.trim() || undefined,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {dish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 grid w-full max-w-4xl max-h-[94vh] grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-[32px] sm:rounded-[36px] border"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            {/* Image Column */}
            <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full" style={{ backgroundColor: 'var(--surface-muted)' }}>
              <ResilientImage
                src={dish.imageUrl}
                alt={dish.name}
                accent={dish.galleryAccent}
                className="h-full w-full object-cover theme-photo"
              />
              <button
                type="button"
                onClick={onClose}
                className="absolute top-4 left-4 lg:hidden flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white cursor-pointer"
                aria-label="Close dish details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content & Customization Column */}
            <div className="lg:col-span-7 flex flex-col max-h-[65vh] lg:max-h-[90vh]">
              <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs tracking-wide mb-1" style={{ color: 'var(--text-muted)' }}>
                      {dish.chineseName} · {dish.servingNote}
                    </div>
                    <h2 className="font-display text-3xl lg:text-4xl font-normal leading-tight">
                      {dish.name}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(dish.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                      style={{ color: isFavorite ? 'var(--primary)' : 'var(--text-muted)' }}
                      aria-label="Save to favorites"
                    >
                      <Heart className="h-[18px] w-[18px]" fill={isFavorite ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="hidden lg:flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label="Close modal"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {dish.longDescription}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-xs pb-5 border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                  {enriched && (
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums" style={{ color: 'var(--text)' }}>
                      <Star className="h-3.5 w-3.5" fill="var(--secondary)" stroke="var(--secondary)" />
                      {enriched.rating.toFixed(1)}
                      <span style={{ color: 'var(--text-muted)' }}>({enriched.reviewCount})</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    {dish.prepMinutes} min prep
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5" />
                    {spiceLabel(dish.spiceLevel)}
                  </span>
                  {dish.calories !== undefined && dish.calories > 0 && (
                    <span className="font-mono tabular-nums">{dish.calories} kcal</span>
                  )}
                  {dish.dietaryTags.map((tag) => (
                    <span key={tag}>· {tag}</span>
                  ))}
                </div>

                {enriched && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl border p-3.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}>
                      <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                        Technique
                      </div>
                      <div className="text-xs font-medium" style={{ color: 'var(--text)' }}>{enriched.technique}</div>
                    </div>
                    <div className="rounded-2xl border p-3.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}>
                      <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                        Flavor Profile
                      </div>
                      <div className="text-xs font-medium" style={{ color: 'var(--text)' }}>{enriched.flavorProfile.join(' · ')}</div>
                    </div>
                  </div>
                )}

                <div>
                  <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                    Key Ingredients
                  </div>
                  <div className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {dish.ingredients.join(' · ')}
                  </div>
                </div>

                {dish.customizations.map((group) => (
                  <div key={group.id} className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{group.name}</span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {group.required ? 'Required' : 'Optional'}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {group.choices.map((choice) => {
                        const selected = selectedChoices[group.id] === choice.id;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() =>
                              setSelectedChoices((prev) => ({ ...prev, [group.id]: choice.id }))
                            }
                            className="flex w-full items-center justify-between rounded-md border px-3.5 py-2.5 text-sm cursor-pointer transition-colors"
                            style={{
                              borderColor: selected ? 'var(--primary)' : 'var(--border)',
                              backgroundColor: selected ? 'var(--accent-soft)' : 'transparent',
                              color: 'var(--text)',
                            }}
                          >
                            <span>{choice.label}</span>
                            <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                              {choice.priceDelta > 0 ? `+${formatMoney(choice.priceDelta, currencySymbol)}` : 'Included'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="pt-2">
                  <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                    Kitchen Notes (Optional)
                  </label>
                  <textarea
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    maxLength={240}
                    rows={2}
                    placeholder="Allergies, sauce on the side, or plating preference..."
                    className="w-full rounded-md border bg-transparent px-3 py-2 text-sm resize-none"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                  />
                </div>
              </div>

              {/* Sticky Footer Action Bar */}
              <div
                className="flex items-center justify-between gap-4 border-t p-5 lg:px-8"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
              >
                <div className="flex items-center border rounded-md" style={{ borderColor: 'var(--border-strong)' }}>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-10 w-10 items-center justify-center cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center font-mono text-sm tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="flex h-10 w-10 items-center justify-center cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!dish.available}
                  onClick={handleAdd}
                  className="flex-1 rounded-md py-3 px-6 text-sm font-medium cursor-pointer disabled:opacity-40 transition-colors font-mono tabular-nums"
                  style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                >
                  {dish.available
                    ? `Add to Bag · ${formatMoney(lineTotal, currencySymbol)}`
                    : 'Currently Unavailable'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
