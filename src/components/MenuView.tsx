import { useMemo, useState } from 'react';
import { LayoutGrid, List, Search } from 'lucide-react';
import type { Category, DietaryTag, Dish } from '../../shared/types.ts';
import {
  CircularFoodCard,
  CompactMenuCard,
  EditorialFoodCard,
  SignatureDishCard,
} from './cards/CardSystem.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface MenuViewProps {
  categories: Category[];
  dishes: Dish[];
  currencySymbol: string;
  initialCategoryId?: string;
  favoriteDishIds: string[];
  onToggleFavorite: (dishId: string) => void;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
}

const DIETARY_FILTERS: ('all' | DietaryTag)[] = [
  'all',
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
];

export function MenuView({
  categories,
  dishes,
  currencySymbol,
  initialCategoryId = 'all',
  favoriteDishIds,
  onToggleFavorite,
  onSelectDish,
  onQuickAdd,
}: MenuViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategoryId);
  const [search, setSearch] = useState('');
  const [dietary, setDietary] = useState<'all' | DietaryTag>('all');
  const [onlyCollection, setOnlyCollection] = useState<'all' | 'popular' | 'chef' | 'seasonal'>('all');
  const [viewMode, setViewMode] = useState<'editorial' | 'compact'>('editorial');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dishes.filter((d) => {
      if (selectedCategory !== 'all' && d.categoryId !== selectedCategory) return false;
      if (dietary !== 'all' && !d.dietaryTags.includes(dietary)) return false;
      if (onlyCollection === 'popular' && !d.popular) return false;
      if (onlyCollection === 'chef' && !d.chefSpecial) return false;
      if (onlyCollection === 'seasonal' && !d.seasonal) return false;
      if (q) {
        const hay = `${d.name} ${d.chineseName} ${d.description} ${d.ingredients.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dishes, selectedCategory, dietary, onlyCollection, search]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, Dish[]>();
    for (const dish of filtered) {
      const arr = map.get(dish.categoryId) || [];
      arr.push(dish);
      map.set(dish.categoryId, arr);
    }
    return categories
      .filter((c) => map.has(c.id))
      .map((category) => ({ category, items: map.get(category.id)! }));
  }, [filtered, categories]);

  const featuredLead = useMemo(() => {
    if (search.trim() || dietary !== 'all' || onlyCollection !== 'all' || selectedCategory !== 'all') {
      return null;
    }
    return dishes.find((d) => d.chefSpecial) || null;
  }, [dishes, search, dietary, onlyCollection, selectedCategory]);

  return (
    <div className="pt-28 pb-28">
      {/* Editorial Menu Header */}
      <div className="mx-auto max-w-[1400px] px-5 lg:px-10 pb-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              Twelve Culinary Chapters · {dishes.length} Dishes
            </div>
            <h1 className="font-display text-5xl lg:text-6xl font-normal tracking-tight">
              The Dining Menu
            </h1>
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto">
            {/* Capsule Search Input */}
            <div className="relative flex-1 lg:w-80">
              <Search
                className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none"
                style={{ color: 'var(--primary)' }}
                strokeWidth={1.7}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes, ingredients, tea..."
                className="w-full rounded-full border pl-11 pr-5 py-3 text-sm outline-none"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--text)',
                }}
              />
            </div>

            {/* Circular Layout Mode Switcher */}
            <div
              className="flex items-center gap-1 rounded-full border p-1 shrink-0"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            >
              <button
                type="button"
                onClick={() => setViewMode('editorial')}
                aria-label="Editorial showcase view"
                className="flex h-9 w-9 items-center justify-center rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: viewMode === 'editorial' ? 'var(--cta-bg)' : 'transparent',
                  color: viewMode === 'editorial' ? 'var(--cta-ink)' : 'var(--text-muted)',
                }}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compact')}
                aria-label="Compact menu list view"
                className="flex h-9 w-9 items-center justify-center rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: viewMode === 'compact' ? 'var(--cta-bg)' : 'transparent',
                  color: viewMode === 'compact' ? 'var(--cta-ink)' : 'var(--text-muted)',
                }}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Circular Chapter Quick-Jump Rail */}
        <div className="mt-8 flex items-center gap-2.5 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className="rounded-full px-4 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-all"
            style={{
              backgroundColor: selectedCategory === 'all' ? 'var(--cta-bg)' : 'var(--surface)',
              color: selectedCategory === 'all' ? 'var(--cta-ink)' : 'var(--text-secondary)',
              borderColor: selectedCategory === 'all' ? 'var(--cta-bg)' : 'var(--border)',
            }}
          >
            All Chapters
          </button>
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="flex items-center gap-2 rounded-full pl-1.5 pr-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-all"
                style={{
                  backgroundColor: active ? 'var(--cta-bg)' : 'var(--surface)',
                  color: active ? 'var(--cta-ink)' : 'var(--text-secondary)',
                  borderColor: active ? 'var(--cta-bg)' : 'var(--border)',
                }}
              >
                <span className="h-6 w-6 rounded-full overflow-hidden shrink-0">
                  <ResilientImage src={cat.imageUrl} alt={cat.name} className="h-full w-full object-cover" />
                </span>
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Capsule Collection & Dietary Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex flex-wrap items-center gap-1.5 rounded-full p-1 border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}>
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'popular', label: 'Popular' },
                { id: 'chef', label: "Chef's Selection" },
                { id: 'seasonal', label: 'Seasonal' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOnlyCollection(opt.id)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: onlyCollection === opt.id ? 'var(--surface-elevated)' : 'transparent',
                  color: onlyCollection === opt.id ? 'var(--primary)' : 'var(--text-muted)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DIETARY_FILTERS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setDietary(tag)}
                className="px-3.5 py-1.5 text-xs rounded-full border cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  borderColor: dietary === tag ? 'var(--primary)' : 'var(--border)',
                  color: dietary === tag ? 'var(--primary)' : 'var(--text-muted)',
                  backgroundColor: dietary === tag ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                {tag === 'all' ? 'All Diets' : tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Featured Chef Dish Banner (All View + Editorial Mode) */}
      {featuredLead && viewMode === 'editorial' && (
        <div className="mx-auto max-w-[1400px] px-5 lg:px-10 pt-4 pb-12">
          <EditorialFoodCard
            dish={featuredLead}
            currencySymbol={currencySymbol}
            onSelectDish={onSelectDish}
            onQuickAdd={onQuickAdd}
          />
        </div>
      )}

      {/* Visual Variety Chapter Presentation */}
      <div className="mx-auto max-w-[1400px] px-5 lg:px-10 pt-6 space-y-20">
        {groupedByCategory.length === 0 ? (
          <div className="py-24 text-center rounded-[40px] border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <h3 className="font-display text-3xl font-normal mb-2">No matching dishes</h3>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              Adjust your search query or dietary filter to explore all twelve chapters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearch('');
                setDietary('all');
                setOnlyCollection('all');
              }}
              className="rounded-full px-6 py-2.5 text-sm font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          groupedByCategory.map(({ category, items }, chapterIdx) => (
            <section key={category.id}>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 mb-10 border-b" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-full overflow-hidden border p-0.5 shrink-0" style={{ borderColor: 'var(--border-strong)' }}>
                    <ResilientImage src={category.imageUrl} alt={category.name} className="h-full w-full rounded-full object-cover theme-photo" />
                  </div>
                  <div>
                    <div className="text-xs tracking-wide mb-0.5" style={{ color: 'var(--text-muted)' }}>
                      Chapter {String(category.sortOrder).padStart(2, '0')} · {category.chineseName}
                    </div>
                    <h2 className="font-display text-3xl lg:text-4xl font-normal tracking-tight">
                      {category.name}
                    </h2>
                  </div>
                </div>
                <p className="text-xs max-w-sm sm:text-right" style={{ color: 'var(--text-muted)' }}>
                  {category.description}
                </p>
              </div>

              {viewMode === 'compact' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {items.map((dish) => (
                    <CompactMenuCard
                      key={dish.id}
                      dish={dish}
                      currencySymbol={currencySymbol}
                      isFavorite={favoriteDishIds.includes(dish.id)}
                      onToggleFavorite={onToggleFavorite}
                      onSelectDish={onSelectDish}
                      onQuickAdd={onQuickAdd}
                    />
                  ))}
                </div>
              ) : chapterIdx % 3 === 1 ? (
                /* Rotating Circular Porcelain Showcase for rhythm & visual variety */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10 justify-items-center py-2">
                  {items.map((dish) => (
                    <CircularFoodCard
                      key={dish.id}
                      dish={dish}
                      currencySymbol={currencySymbol}
                      onSelectDish={onSelectDish}
                      onQuickAdd={onQuickAdd}
                    />
                  ))}
                </div>
              ) : chapterIdx % 3 === 2 ? (
                /* Compact paired rows for dense editorial pacing */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {items.map((dish) => (
                    <CompactMenuCard
                      key={dish.id}
                      dish={dish}
                      currencySymbol={currencySymbol}
                      isFavorite={favoriteDishIds.includes(dish.id)}
                      onToggleFavorite={onToggleFavorite}
                      onSelectDish={onSelectDish}
                      onQuickAdd={onQuickAdd}
                    />
                  ))}
                </div>
              ) : (
                /* Full Signature Cards with ratings, discounts, and flavor notes */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {items.map((dish) => (
                    <SignatureDishCard
                      key={dish.id}
                      dish={dish}
                      currencySymbol={currencySymbol}
                      isFavorite={favoriteDishIds.includes(dish.id)}
                      onToggleFavorite={onToggleFavorite}
                      onSelectDish={onSelectDish}
                      onQuickAdd={onQuickAdd}
                    />
                  ))}
                </div>
              )}
            </section>
          ))
        )}
      </div>
    </div>
  );
}
