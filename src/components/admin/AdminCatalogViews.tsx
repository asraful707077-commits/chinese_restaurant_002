import { useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  FolderKanban,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import type {
  Category,
  Dish,
  IngredientRecord,
  SupplierRecord,
} from '../../../shared/types.ts';
import { apiRequest } from '../../lib/api.ts';
import { ASSETS, formatMoney } from '../../lib/constants.ts';
import { AdmCard } from './AdminAnalyticsCenter.tsx';

export function AdminCategoriesManager({
  categories,
  dishes,
  adminToken,
  onRefresh,
}: {
  categories: Category[];
  dishes: Dish[];
  adminToken: string;
  onRefresh: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [chineseName, setChineseName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(ASSETS.xiaoLongBao);
  const [busy, setBusy] = useState(false);

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        token: adminToken,
        body: { name, chineseName, description, imageUrl, visualTone: '#0f766e' },
      });
      setName('');
      setChineseName('');
      setDescription('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const removeCategory = async (id: string) => {
    await apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE', token: adminToken });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <AdmCard>
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <FolderKanban className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
          Add Culinary Category
        </h3>
        <form onSubmit={createCategory} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Category Name" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <input value={chineseName} onChange={(e) => setChineseName(e.target.value)} placeholder="Chinese Name" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Image URL" className="rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <button type="submit" disabled={busy} className="rounded-xl px-4 py-2 font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
            Create Category
          </button>
        </form>
      </AdmCard>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const count = dishes.filter((d) => d.categoryId === cat.id).length;
          return (
            <AdmCard key={cat.id} className="flex items-center gap-4">
              <img src={cat.imageUrl} alt={cat.name} className="h-14 w-14 rounded-full object-cover shrink-0 border" style={{ borderColor: 'var(--adm-border)' }} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm truncate">{cat.name}</div>
                <div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>{cat.chineseName} · {count} dishes</div>
                <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--adm-text-muted)' }}>{cat.description}</div>
              </div>
              <button type="button" onClick={() => removeCategory(cat.id)} className="p-2 rounded-lg cursor-pointer opacity-60 hover:opacity-100" style={{ color: 'var(--adm-danger)' }} aria-label={`Delete ${cat.name}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </AdmCard>
          );
        })}
      </div>
    </div>
  );
}

export function AdminInventoryManager({
  ingredients,
  suppliers,
  dishes,
  symbol,
  adminToken,
  onRefresh,
  mode = 'inventory',
}: {
  ingredients: IngredientRecord[];
  suppliers: SupplierRecord[];
  dishes: Dish[];
  symbol: string;
  adminToken: string;
  onRefresh: () => Promise<void>;
  mode?: 'inventory' | 'ingredients';
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Produce');
  const [unit, setUnit] = useState('kg');
  const [quantity, setQuantity] = useState('10');
  const [reorderLevel, setReorderLevel] = useState('4');
  const [unitCost, setUnitCost] = useState('18');
  const [autoDisable, setAutoDisable] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supSpec, setSupSpec] = useState('');

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const adjustStock = async (ing: IngredientRecord, delta: number) => {
    const nextQty = Math.max(0, Number((ing.quantity + delta).toFixed(2)));
    const res = await apiRequest<{ affectedDishes: number }>(`/api/admin/ingredients/${ing.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { quantity: nextQty },
    });
    if (res.affectedDishes > 0) {
      flash(`Stock updated — auto-updated ${res.affectedDishes} linked dish availability.`);
    }
    await onRefresh();
  };

  const toggleAutoRule = async (ing: IngredientRecord) => {
    await apiRequest(`/api/admin/ingredients/${ing.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { autoDisableDishes: !ing.autoDisableDishes },
    });
    await onRefresh();
  };

  const addIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/ingredients', {
      method: 'POST',
      token: adminToken,
      body: {
        name,
        category,
        unit,
        quantity: Number(quantity),
        reorderLevel: Number(reorderLevel),
        unitCost: Number(unitCost),
        linkedDishIds: [],
        autoDisableDishes: autoDisable,
      },
    });
    setName('');
    flash('Ingredient added to inventory ledger.');
    await onRefresh();
  };

  const addSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/suppliers', {
      method: 'POST',
      token: adminToken,
      body: { name: supName, contactName: supContact, email: supEmail, specialty: supSpec, leadTimeDays: 3 },
    });
    setSupName('');
    setSupContact('');
    setSupEmail('');
    setSupSpec('');
    flash('Supplier record saved.');
    await onRefresh();
  };

  const lowCount = ingredients.filter((i) => i.quantity <= i.reorderLevel).length;

  return (
    <div className="space-y-6">
      {toast && (
        <div className="rounded-xl px-4 py-2.5 text-xs font-medium" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdmCard>
          <div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Tracked Ingredients</div>
          <div className="font-mono text-2xl font-semibold mt-1">{ingredients.length}</div>
        </AdmCard>
        <AdmCard>
          <div className="text-xs flex items-center gap-1.5" style={{ color: 'var(--adm-text-muted)' }}>
            <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--adm-warn)' }} />
            Low / Out of Stock
          </div>
          <div className="font-mono text-2xl font-semibold mt-1" style={{ color: lowCount > 0 ? 'var(--adm-warn)' : 'var(--adm-success)' }}>{lowCount}</div>
        </AdmCard>
        <AdmCard>
          <div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Active Suppliers</div>
          <div className="font-mono text-2xl font-semibold mt-1">{suppliers.length}</div>
        </AdmCard>
      </div>

      <AdmCard className="p-0 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Boxes className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
            {mode === 'ingredients' ? 'Ingredient Master & Linked Dishes' : 'Live Inventory & Auto-Disable Rules'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
                <th className="py-3 px-5 font-medium">Ingredient</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Stock</th>
                <th className="py-3 px-4 font-medium text-right">Reorder At</th>
                <th className="py-3 px-4 font-medium text-right">Unit Cost</th>
                <th className="py-3 px-4 font-medium">Auto-Disable Dish</th>
                <th className="py-3 px-5 font-medium text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
              {ingredients.map((ing) => {
                const isLow = ing.quantity <= ing.reorderLevel;
                const linkedNames = ing.linkedDishIds
                  .map((id) => dishes.find((d) => d.id === id)?.name)
                  .filter(Boolean)
                  .join(', ');
                return (
                  <tr key={ing.id}>
                    <td className="py-3 px-5">
                      <div className="font-medium">{ing.name}</div>
                      {linkedNames && <div className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>Links: {linkedNames}</div>}
                    </td>
                    <td className="py-3 px-4">{ing.category}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums" style={{ color: ing.quantity <= 0 ? 'var(--adm-danger)' : isLow ? 'var(--adm-warn)' : 'var(--adm-text)' }}>
                      {ing.quantity} {ing.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums" style={{ color: 'var(--adm-text-muted)' }}>
                      {ing.reorderLevel} {ing.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatMoney(ing.unitCost, symbol)}</td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleAutoRule(ing)}
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: ing.autoDisableDishes ? 'var(--adm-accent-soft)' : 'var(--adm-surface-alt)',
                          color: ing.autoDisableDishes ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                        }}
                      >
                        {ing.autoDisableDishes ? 'Enabled' : 'Manual'}
                      </button>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap space-x-1">
                      <button type="button" onClick={() => adjustStock(ing, -1)} className="rounded-lg border px-2 py-1 font-mono cursor-pointer" style={{ borderColor: 'var(--adm-border)' }}>−1</button>
                      <button type="button" onClick={() => adjustStock(ing, 1)} className="rounded-lg border px-2 py-1 font-mono cursor-pointer" style={{ borderColor: 'var(--adm-border)' }}>+1</button>
                      <button type="button" onClick={() => adjustStock(ing, 5)} className="rounded-lg px-2 py-1 font-mono cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>+5</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AdmCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <AdmCard>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Plus className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
            Add Ingredient SKU
          </h3>
          <form onSubmit={addIngredient} className="grid grid-cols-2 gap-3 text-xs">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ingredient name" className="col-span-2 rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit (kg, L, ea)" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input type="number" step="0.1" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Qty" className="rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input type="number" step="0.1" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} placeholder="Reorder level" className="rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input type="number" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="Unit cost" className="rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={autoDisable} onChange={(e) => setAutoDisable(e.target.checked)} />
              Auto-disable dish at 0
            </label>
            <button type="submit" className="col-span-2 rounded-xl py-2.5 font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
              Add to Inventory
            </button>
          </form>
        </AdmCard>

        <AdmCard>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Truck className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
            Suppliers Directory
          </h3>
          <div className="space-y-2 mb-4 max-h-40 overflow-y-auto text-xs">
            {suppliers.map((s) => (
              <div key={s.id} className="rounded-xl p-2.5 flex justify-between" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div style={{ color: 'var(--adm-text-muted)' }}>{s.contactName} · {s.specialty}</div>
                </div>
                <span className="font-mono text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>{s.leadTimeDays}d lead</span>
              </div>
            ))}
          </div>
          <form onSubmit={addSupplier} className="grid grid-cols-2 gap-2 text-xs">
            <input required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Supplier name" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input required value={supContact} onChange={(e) => setSupContact(e.target.value)} placeholder="Contact person" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input required type="email" value={supEmail} onChange={(e) => setSupEmail(e.target.value)} placeholder="Email" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input value={supSpec} onChange={(e) => setSupSpec(e.target.value)} placeholder="Specialty" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <button type="submit" className="col-span-2 rounded-xl py-2 font-medium border cursor-pointer" style={{ borderColor: 'var(--adm-border-strong)' }}>
              Register Supplier
            </button>
          </form>
        </AdmCard>
      </div>
    </div>
  );
}

export function AdminAvailabilityMatrix({
  dishes,
  categories,
  adminToken,
  onRefresh,
  mode = 'availability',
}: {
  dishes: Dish[];
  categories: Category[];
  adminToken: string;
  onRefresh: () => Promise<void>;
  mode?: 'availability' | 'variations' | 'addons';
}) {
  const toggleFlag = async (d: Dish, field: 'available' | 'chefSpecial' | 'seasonal' | 'popular') => {
    await apiRequest(`/api/admin/dishes/${d.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { [field]: !d[field] },
    });
    await onRefresh();
  };

  if (mode === 'variations' || mode === 'addons') {
    const withCustom = dishes.filter((d) => d.customizations.length > 0);
    return (
      <div className="space-y-4">
        <AdmCard>
          <h3 className="text-sm font-semibold mb-1">
            {mode === 'variations' ? 'Dish Variations & Portion Options' : 'Add-ons & Extra Modifiers'}
          </h3>
          <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
            {withCustom.length} dishes currently expose customizable groups on the storefront modal.
          </p>
        </AdmCard>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {withCustom.map((d) => (
            <AdmCard key={d.id}>
              <div className="flex items-center gap-3 mb-3">
                <img src={d.imageUrl} alt={d.name} className="h-10 w-10 rounded-full object-cover" />
                <div>
                  <div className="text-sm font-semibold">{d.name}</div>
                  <div className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>{d.customizations.length} customization group(s)</div>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                {d.customizations.map((g) => (
                  <div key={g.id} className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                    <div className="font-medium flex justify-between">
                      <span>{g.name}</span>
                      <span className="text-[10px]" style={{ color: 'var(--adm-text-muted)' }}>{g.required ? 'Required' : 'Optional'}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {g.choices.map((c) => (
                        <span key={c.id} className="rounded-full border px-2 py-0.5 text-[11px]" style={{ borderColor: 'var(--adm-border)' }}>
                          {c.label} {c.priceDelta > 0 ? `(+$${c.priceDelta})` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </AdmCard>
          ))}
        </div>
      </div>
    );
  }

  return (
    <AdmCard className="p-0 overflow-hidden">
      <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
        <h3 className="text-sm font-semibold">Live Availability &amp; Showcase Matrix</h3>
        <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Toggle storefront visibility flags immediately across all {dishes.length} menu items</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
              <th className="py-3 px-5 font-medium">Dish</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium text-center">In Stock</th>
              <th className="py-3 px-4 font-medium text-center">Chef Special</th>
              <th className="py-3 px-4 font-medium text-center">Popular</th>
              <th className="py-3 px-5 font-medium text-center">Seasonal</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
            {dishes.map((d) => {
              const cat = categories.find((c) => c.id === d.categoryId)?.name || '—';
              return (
                <tr key={d.id}>
                  <td className="py-2.5 px-5 font-medium flex items-center gap-2.5">
                    <img src={d.imageUrl} alt={d.name} className="h-8 w-8 rounded-full object-cover shrink-0" />
                    <span>{d.name}</span>
                  </td>
                  <td className="py-2.5 px-4" style={{ color: 'var(--adm-text-muted)' }}>{cat}</td>
                  {(['available', 'chefSpecial', 'popular', 'seasonal'] as const).map((flag) => (
                    <td key={flag} className="py-2.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleFlag(d, flag)}
                        className="rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: d[flag] ? 'var(--adm-accent-soft)' : 'var(--adm-surface-alt)',
                          color: d[flag] ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                        }}
                      >
                        {d[flag] ? (flag === 'available' ? 'Live' : 'Yes') : (flag === 'available' ? 'Sold Out' : 'No')}
                      </button>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdmCard>
  );
}
