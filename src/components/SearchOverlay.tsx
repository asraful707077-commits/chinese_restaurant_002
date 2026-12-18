import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Flame, Plus, Search, X } from 'lucide-react';
import type { Category, Dish } from '../../shared/types.ts';
import { formatMoney, spiceLabel } from '../lib/constants.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
  dishes: Dish[];
  categories: Category[];
  currencySymbol: string;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  onSelectCategory: (categoryId: string) => void;
}

const POPULAR_SEARCHES = [
  'Duck',
  'Xiao Long Bao',
  'Wagyu',
  'Truffle',
  'Noodles',
  'Oolong',
  'Vegetarian',
];

export function SearchOverlay({
  open,
  onClose,
  dishes,
  categories,
  currencySymbol,
  onSelectDish,
  onQuickAdd,
  onSelectCategory,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 80);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return dishes.filter((d) => d.popular || d.chefSpecial).slice(0, 6);
    }
    return dishes
      .filter((d) => {
        const catName = categories.find((c) => c.id === d.categoryId)?.name || '';
        const hay = `${d.name} ${d.chineseName} ${d.description} ${d.ingredients.join(' ')} ${d.dietaryTags.join(' ')} ${catName}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 8);
  }, [query, dishes, categories]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 mx-auto mt-4 sm:mt-8 w-[calc(100%-24px)] max-w-5xl rounded-[32px] glass-panel border overflow-hidden max-h-[88vh] flex flex-col"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {/* Capsule Search Input Bar */}
            <div className="flex items-center gap-3 p-4 sm:p-6 border-b" style={{ borderColor: 'var(--border)' }}>
              <div
                className="flex flex-1 items-center gap-3 rounded-full border px-5 py-3"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)' }}
              >
                <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--primary)' }} strokeWidth={1.8} />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search dishes, ingredients, spice, or tea..."
                  className="flex-1 bg-transparent text-sm sm:text-base outline-none"
                  style={{ color: 'var(--text)' }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="flex h-6 w-6 items-center justify-center rounded-full cursor-pointer"
                    style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--text-secondary)' }}
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-12 w-12 items-center justify-center rounded-full border cursor-pointer shrink-0 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                aria-label="Close search"
              >
                <X className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-8">
              {/* Popular Searches */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs mr-1" style={{ color: 'var(--text-muted)' }}>
                  Popular:
                </span>
                {POPULAR_SEARCHES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      borderColor: query.toLowerCase() === term.toLowerCase() ? 'var(--primary)' : 'var(--border)',
                      backgroundColor: query.toLowerCase() === term.toLowerCase() ? 'var(--accent-soft)' : 'transparent',
                      color: query.toLowerCase() === term.toLowerCase() ? 'var(--primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {term}
                  </button>
                ))}
              </div>

              {/* Circular Category Shortcuts */}
              <div>
                <div className="text-xs font-medium mb-3" style={{ color: 'var(--text-muted)' }}>
                  Explore by Chapter
                </div>
                <div className="flex items-start gap-4 overflow-x-auto pb-2">
                  {categories.slice(0, 8).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        onClose();
                      }}
                      className="group flex flex-col items-center gap-2 w-20 shrink-0 cursor-pointer"
                    >
                      <div className="h-16 w-16 rounded-full overflow-hidden border p-0.5 transition-transform duration-200 group-hover:scale-105" style={{ borderColor: 'var(--border-strong)' }}>
                        <ResilientImage
                          src={cat.imageUrl}
                          alt={cat.name}
                          accent={cat.visualTone}
                          className="h-full w-full object-cover rounded-full theme-photo"
                        />
                      </div>
                      <span className="text-[11px] text-center leading-tight line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                        {cat.name.replace('Signature ', '').replace('Traditional ', '').replace('Handmade ', '')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Visual Results */}
              <div>
                <div className="flex items-baseline justify-between mb-4">
                  <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    {query.trim() ? `${results.length} matching dishes` : 'Suggested Signatures'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory('all');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--primary)' }}
                  >
                    Browse all {dishes.length}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {results.length === 0 ? (
                  <div className="py-12 text-center rounded-[28px] border" style={{ borderColor: 'var(--border)' }}>
                    <div className="font-display text-2xl mb-1">No dishes found for &ldquo;{query}&rdquo;</div>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Try searching for duck, dumpling, oolong, spicy, or vegetarian.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {results.map((dish) => (
                      <div
                        key={dish.id}
                        className="group flex items-center gap-4 organic-card border p-3 transition-colors"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--surface)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDish(dish);
                            onClose();
                          }}
                          className="h-20 w-20 rounded-full overflow-hidden shrink-0 cursor-pointer"
                        >
                          <ResilientImage
                            src={dish.imageUrl}
                            alt={dish.name}
                            accent={dish.galleryAccent}
                            className="h-full w-full object-cover theme-photo group-hover:scale-105"
                          />
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectDish(dish);
                              onClose();
                            }}
                            className="text-left font-display text-xl leading-tight truncate block w-full cursor-pointer hover:underline"
                          >
                            {dish.name}
                          </button>
                          <div className="text-[11px] mt-0.5 flex items-center gap-1.5 truncate" style={{ color: 'var(--text-muted)' }}>
                            <span>{dish.chineseName}</span>
                            {dish.spiceLevel > 0 && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Flame className="h-3 w-3" style={{ color: 'var(--secondary)' }} />
                                  {spiceLabel(dish.spiceLevel)}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="font-mono text-xs font-medium tabular-nums">
                              {formatMoney(dish.discountPrice ?? dish.price, currencySymbol)}
                            </span>
                            <button
                              type="button"
                              disabled={!dish.available}
                              onClick={() => onQuickAdd(dish)}
                              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-40 transition-colors"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                color: 'var(--primary)',
                              }}
                            >
                              <Plus className="h-3 w-3" />
                              Add
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
