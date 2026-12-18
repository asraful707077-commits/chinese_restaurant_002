import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import type {
  Category,
  Coupon,
  DashboardAnalytics,
  DiningTable,
  Dish,
  Order,
  OrderStatus,
  PromotionBanner,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  UserProfile,
} from '../../shared/types.ts';
import { apiRequest } from '../lib/api.ts';
import { ASSETS, formatDateTime, formatMoney, statusDisplay } from '../lib/constants.ts';
import { ResilientImage } from './ResilientImage.tsx';

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled',
];

const RES_STATUSES: ReservationStatus[] = [
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
];

export type AdminCustomer = UserProfile & { orderCount: number; lifetimeSpend: number };

export function AdminOrdersView({
  orders,
  currencySymbol,
  onStatusChange,
  onExportCsv,
  searchQuery,
}: {
  orders: Order[];
  currencySymbol: string;
  onStatusChange: (id: string, status: OrderStatus) => Promise<void>;
  onExportCsv: () => void;
  searchQuery: string;
}) {
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const filtered = orders.filter((o) => {
    if (filter !== 'all' && o.status !== filter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1">
          {(['all', 'pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className="rounded px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: filter === s ? 'var(--primary)' : 'transparent',
                color: filter === s ? 'var(--primary-ink)' : 'var(--text-muted)',
              }}
            >
              {s === 'all' ? 'All Orders' : statusDisplay(s)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium cursor-pointer"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      <div className="overflow-x-auto border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
              <th className="py-3 px-4 font-medium">Order</th>
              <th className="py-3 px-4 font-medium">Customer</th>
              <th className="py-3 px-4 font-medium">Fulfillment</th>
              <th className="py-3 px-4 font-medium text-right">Total</th>
              <th className="py-3 px-4 font-medium">Payment</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {filtered.map((ord) => (
              <tr key={ord.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                <td className="py-3 px-4 font-mono font-medium">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(ord)}
                    className="underline underline-offset-2 cursor-pointer"
                    style={{ color: 'var(--primary)' }}
                  >
                    {ord.orderNumber}
                  </button>
                </td>
                <td className="py-3 px-4">
                  <div className="font-medium">{ord.customerName}</div>
                  <div className="opacity-65">{ord.customerEmail}</div>
                </td>
                <td className="py-3 px-4 capitalize">{ord.fulfillmentType}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                  {formatMoney(ord.totalAmount, currencySymbol)}
                </td>
                <td className="py-3 px-4">
                  {statusDisplay(ord.payment.method)} · {statusDisplay(ord.payment.status)}
                </td>
                <td className="py-3 px-4">
                  <select
                    value={ord.status}
                    onChange={(e) => onStatusChange(ord.id, e.target.value as OrderStatus)}
                    className="rounded border bg-transparent px-2 py-1 text-xs cursor-pointer"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)', backgroundColor: 'var(--surface)' }}
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {statusDisplay(st)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums opacity-70 whitespace-nowrap">
                  {formatDateTime(ord.createdAt)}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-12 text-center opacity-65">
                  No orders match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={() => setSelectedOrder(null)}>
          <div
            className="w-full max-w-lg border p-6 space-y-4"
            style={{ backgroundColor: 'var(--surface-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                  {selectedOrder.orderNumber} · {formatDateTime(selectedOrder.createdAt)}
                </div>
                <h3 className="font-display text-3xl mt-1">{selectedOrder.customerName}</h3>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)} className="cursor-pointer p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <div>Email: {selectedOrder.customerEmail}</div>
              <div>Phone: {selectedOrder.customerPhone}</div>
              {selectedOrder.deliveryAddress && <div>Address: {selectedOrder.deliveryAddress}</div>}
              {selectedOrder.notes && <div>Notes: {selectedOrder.notes}</div>}
            </div>
            <div className="border-y py-3 space-y-2 text-xs" style={{ borderColor: 'var(--border)' }}>
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{item.quantity}× {item.name}</span>
                  <span className="font-mono tabular-nums">{formatMoney(item.lineTotal, currencySymbol)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-mono text-sm font-medium tabular-nums">
              <span>Total ({statusDisplay(selectedOrder.payment.status)})</span>
              <span>{formatMoney(selectedOrder.totalAmount, currencySymbol)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminMenuView({
  dishes,
  categories,
  currencySymbol,
  adminToken,
  onRefresh,
  searchQuery,
}: {
  dishes: Dish[];
  categories: Category[];
  currencySymbol: string;
  adminToken: string;
  onRefresh: () => Promise<void>;
  searchQuery: string;
}) {
  const [editing, setEditing] = useState<Dish | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    chineseName: '',
    categoryId: categories[0]?.id || '',
    description: '',
    price: '24',
    discountPrice: '',
    imageUrl: ASSETS.xiaoLongBao as string,
    ingredients: '',
    spiceLevel: 0 as 0 | 1 | 2 | 3,
    available: true,
    popular: false,
    chefSpecial: false,
    seasonal: false,
    prepMinutes: '15',
  });

  const openCreate = () => {
    setError(null);
    setForm({
      name: '',
      chineseName: '',
      categoryId: categories[0]?.id || '',
      description: '',
      price: '24',
      discountPrice: '',
      imageUrl: ASSETS.xiaoLongBao,
      ingredients: '',
      spiceLevel: 0,
      available: true,
      popular: false,
      chefSpecial: false,
      seasonal: false,
      prepMinutes: '15',
    });
    setEditing('new');
  };

  const openEdit = (d: Dish) => {
    setError(null);
    setForm({
      name: d.name,
      chineseName: d.chineseName,
      categoryId: d.categoryId,
      description: d.description,
      price: String(d.price),
      discountPrice: d.discountPrice ? String(d.discountPrice) : '',
      imageUrl: d.imageUrl,
      ingredients: d.ingredients.join(', '),
      spiceLevel: d.spiceLevel,
      available: d.available,
      popular: d.popular,
      chefSpecial: d.chefSpecial,
      seasonal: d.seasonal,
      prepMinutes: String(d.prepMinutes),
    });
    setEditing(d);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest<{ url: string }>('/api/admin/upload', {
          method: 'POST',
          token: adminToken,
          body: { dataUrl: reader.result },
        });
        setForm((p) => ({ ...p, imageUrl: res.url }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        chineseName: form.chineseName,
        categoryId: form.categoryId,
        description: form.description,
        price: Number(form.price),
        discountPrice: form.discountPrice ? Number(form.discountPrice) : null,
        imageUrl: form.imageUrl,
        ingredients: form.ingredients
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        spiceLevel: form.spiceLevel,
        available: form.available,
        popular: form.popular,
        chefSpecial: form.chefSpecial,
        seasonal: form.seasonal,
        prepMinutes: Number(form.prepMinutes) || 15,
      };
      if (editing === 'new') {
        await apiRequest('/api/admin/dishes', { method: 'POST', token: adminToken, body: payload });
      } else if (editing) {
        await apiRequest(`/api/admin/dishes/${editing.id}`, { method: 'PATCH', token: adminToken, body: payload });
      }
      setEditing(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiRequest(`/api/admin/dishes/${id}`, { method: 'DELETE', token: adminToken });
    await onRefresh();
  };

  const toggleAvailability = async (d: Dish) => {
    await apiRequest(`/api/admin/dishes/${d.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { available: !d.available },
    });
    await onRefresh();
  };

  const filtered = dishes.filter((d) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return d.name.toLowerCase().includes(q) || d.chineseName.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {filtered.length} dishes across {categories.length} chapters
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium cursor-pointer"
          style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Dish
        </button>
      </div>

      <div className="overflow-x-auto border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
              <th className="py-3 px-4 font-medium">Dish</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium text-right">Price</th>
              <th className="py-3 px-4 font-medium">Highlights</th>
              <th className="py-3 px-4 font-medium">Availability</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {filtered.map((dish) => {
              const cat = categories.find((c) => c.id === dish.categoryId);
              return (
                <tr key={dish.id} className="hover:bg-black/5 dark:hover:bg-white/5">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-12 shrink-0 overflow-hidden">
                        <ResilientImage src={dish.imageUrl} alt={dish.name} className="h-full w-full object-cover" />
                      </div>
                      <div>
                        <div className="font-medium">{dish.name}</div>
                        <div className="opacity-65">{dish.chineseName}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-4">{cat?.name || 'Menu'}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {dish.discountPrice ? (
                      <span>
                        <span className="line-through opacity-50 mr-1.5">{formatMoney(dish.price, currencySymbol)}</span>
                        {formatMoney(dish.discountPrice, currencySymbol)}
                      </span>
                    ) : (
                      formatMoney(dish.price, currencySymbol)
                    )}
                  </td>
                  <td className="py-2.5 px-4 opacity-75">
                    {[
                      dish.chefSpecial ? 'Chef' : null,
                      dish.seasonal ? 'Seasonal' : null,
                      dish.popular ? 'Popular' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </td>
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => toggleAvailability(dish)}
                      className="text-xs font-medium underline underline-offset-2 cursor-pointer"
                      style={{ color: dish.available ? 'var(--primary)' : 'var(--secondary)' }}
                    >
                      {dish.available ? 'Available' : 'Sold Out'}
                    </button>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button type="button" onClick={() => openEdit(dish)} className="p-1.5 cursor-pointer opacity-70 hover:opacity-100" aria-label={`Edit ${dish.name}`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => handleDelete(dish.id)} className="p-1.5 cursor-pointer opacity-70 hover:opacity-100 text-red-600 dark:text-red-400" aria-label={`Delete ${dish.name}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto border p-6 space-y-4"
            style={{ backgroundColor: 'var(--surface-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-3xl">{editing === 'new' ? 'Create Dish' : 'Edit Dish'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="text-xs text-red-600 dark:text-red-400">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs mb-1 opacity-75">Dish Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
              </div>
              <div>
                <label className="block text-xs mb-1 opacity-75">Chinese Name</label>
                <input value={form.chineseName} onChange={(e) => setForm({ ...form, chineseName: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
              </div>
              <div>
                <label className="block text-xs mb-1 opacity-75">Category</label>
                <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)' }}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs mb-1 opacity-75">Price</label>
                  <input required type="number" step="0.01" min="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm font-mono tabular-nums" style={{ borderColor: 'var(--border-strong)' }} />
                </div>
                <div>
                  <label className="block text-xs mb-1 opacity-75">Discount</label>
                  <input type="number" step="0.01" min="1" value={form.discountPrice} onChange={(e) => setForm({ ...form, discountPrice: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm font-mono tabular-nums" style={{ borderColor: 'var(--border-strong)' }} />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs mb-1 opacity-75">Description</label>
              <textarea required rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
            </div>
            <div>
              <label className="block text-xs mb-1 opacity-75">Ingredients (comma separated)</label>
              <input value={form.ingredients} onChange={(e) => setForm({ ...form, ingredients: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
            </div>
            <div>
              <label className="block text-xs mb-1 opacity-75">Image URL or Upload (PNG/JPEG/WebP)</label>
              <div className="flex gap-2">
                <input required value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="flex-1 rounded border bg-transparent px-3 py-2 text-xs font-mono" style={{ borderColor: 'var(--border-strong)' }} />
                <label className="inline-flex items-center gap-1.5 rounded border px-3 py-2 text-xs cursor-pointer shrink-0" style={{ borderColor: 'var(--border-strong)' }}>
                  <Upload className="h-3.5 w-3.5" />
                  Upload
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUploadImage} className="hidden" />
                </label>
              </div>
            </div>
            <div className="flex flex-wrap gap-5 pt-2 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} />
                Available
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.popular} onChange={(e) => setForm({ ...form, popular: e.target.checked })} />
                Popular
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.chefSpecial} onChange={(e) => setForm({ ...form, chefSpecial: e.target.checked })} />
                Chef Special
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.seasonal} onChange={(e) => setForm({ ...form, seasonal: e.target.checked })} />
                Seasonal
              </label>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
              <button type="button" onClick={() => setEditing(null)} className="rounded-md border px-4 py-2 text-xs cursor-pointer" style={{ borderColor: 'var(--border-strong)' }}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className="rounded-md px-5 py-2 text-xs font-medium cursor-pointer" style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}>
                {saving ? 'Saving...' : 'Save Dish'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminReservationsView({
  reservations,
  tables,
  adminToken,
  onRefresh,
  searchQuery,
}: {
  reservations: Reservation[];
  tables: DiningTable[];
  adminToken: string;
  onRefresh: () => Promise<void>;
  searchQuery: string;
}) {
  const [dateFilter, setDateFilter] = useState('');

  const filtered = reservations.filter((r) => {
    if (dateFilter && r.date !== dateFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.guestName.toLowerCase().includes(q) ||
        r.confirmationCode.toLowerCase().includes(q) ||
        r.guestEmail.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const updateRes = async (id: string, patch: { status?: ReservationStatus; tableId?: string | null }) => {
    await apiRequest(`/api/admin/reservations/${id}`, { method: 'PATCH', token: adminToken, body: patch });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded border bg-transparent px-3 py-1.5 text-xs font-mono"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
        />
        {dateFilter && (
          <button type="button" onClick={() => setDateFilter('')} className="text-xs underline cursor-pointer" style={{ color: 'var(--text-muted)' }}>
            Clear Date
          </button>
        )}
        <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>
          {filtered.length} bookings
        </span>
      </div>

      <div className="overflow-x-auto border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
              <th className="py-3 px-4 font-medium">Code</th>
              <th className="py-3 px-4 font-medium">Guest</th>
              <th className="py-3 px-4 font-medium">Schedule</th>
              <th className="py-3 px-4 font-medium">Party</th>
              <th className="py-3 px-4 font-medium">Assigned Table</th>
              <th className="py-3 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {filtered.map((res) => (
              <tr key={res.id} className="hover:bg-black/5 dark:hover:bg-white/5">
                <td className="py-3 px-4 font-mono">{res.confirmationCode}</td>
                <td className="py-3 px-4">
                  <div className="font-medium">{res.guestName}</div>
                  <div className="opacity-65">{res.occasion || 'Dinner'} · {res.guestPhone}</div>
                </td>
                <td className="py-3 px-4 font-mono tabular-nums">{res.date} · {res.time}</td>
                <td className="py-3 px-4 font-mono tabular-nums">{res.guests} Guests</td>
                <td className="py-3 px-4">
                  <select
                    value={res.tableId || ''}
                    onChange={(e) => updateRes(res.id, { tableId: e.target.value || null })}
                    className="rounded border bg-transparent px-2 py-1 text-xs"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)', backgroundColor: 'var(--surface)' }}
                  >
                    <option value="">Unassigned</option>
                    {tables.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} ({t.zone}, {t.capacity})
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-4">
                  <select
                    value={res.status}
                    onChange={(e) => updateRes(res.id, { status: e.target.value as ReservationStatus })}
                    className="rounded border bg-transparent px-2 py-1 text-xs"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)', backgroundColor: 'var(--surface)' }}
                  >
                    {RES_STATUSES.map((st) => (
                      <option key={st} value={st}>{statusDisplay(st)}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminCustomersView({
  customers,
  currencySymbol,
  adminToken,
  onRefresh,
  searchQuery,
}: {
  customers: AdminCustomer[];
  currencySymbol: string;
  adminToken: string;
  onRefresh: () => Promise<void>;
  searchQuery: string;
}) {
  const filtered = customers.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
  });

  const toggleActive = async (c: AdminCustomer) => {
    await apiRequest(`/api/admin/customers/${c.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { active: !c.active },
    });
    await onRefresh();
  };

  return (
    <div className="overflow-x-auto border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
            <th className="py-3 px-4 font-medium">Customer</th>
            <th className="py-3 px-4 font-medium">Phone</th>
            <th className="py-3 px-4 font-medium text-right">Orders</th>
            <th className="py-3 px-4 font-medium text-right">Lifetime Spend</th>
            <th className="py-3 px-4 font-medium">Account Status</th>
          </tr>
        </thead>
        <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {filtered.map((c) => (
            <tr key={c.id} className="hover:bg-black/5 dark:hover:bg-white/5">
              <td className="py-3 px-4">
                <div className="font-medium">{c.name}</div>
                <div className="opacity-65">{c.email}</div>
              </td>
              <td className="py-3 px-4 font-mono tabular-nums">{c.phone || '—'}</td>
              <td className="py-3 px-4 text-right font-mono tabular-nums">{c.orderCount}</td>
              <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                {formatMoney(c.lifetimeSpend, currencySymbol)}
              </td>
              <td className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => toggleActive(c)}
                  className="underline underline-offset-2 cursor-pointer font-medium"
                  style={{ color: c.active ? 'var(--primary)' : 'var(--secondary)' }}
                >
                  {c.active ? 'Active' : 'Paused'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminMarketingView({
  coupons,
  promotions,
  adminToken,
  onRefresh,
}: {
  coupons: Coupon[];
  promotions: PromotionBanner[];
  adminToken: string;
  onRefresh: () => Promise<void>;
}) {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('15');
  const [minOrderAmount, setMinOrderAmount] = useState('50');
  const [expiresAt, setExpiresAt] = useState('2027-06-30');
  const [error, setError] = useState<string | null>(null);

  const [promoTitle, setPromoTitle] = useState('');
  const [promoSubtitle, setPromoSubtitle] = useState('');
  const [promoCta, setPromoCta] = useState('Explore Menu');

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/admin/coupons', {
        method: 'POST',
        token: adminToken,
        body: {
          code: code.toUpperCase(),
          title,
          description: `${discountValue}${discountType === 'percentage' ? '%' : '$'} savings over $${minOrderAmount}`,
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount),
          maxUses: 200,
          active: true,
          expiresAt,
        },
      });
      setCode('');
      setTitle('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create coupon.');
    }
  };

  const toggleCoupon = async (c: Coupon) => {
    await apiRequest(`/api/admin/coupons/${c.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { active: !c.active },
    });
    await onRefresh();
  };

  const deleteCoupon = async (id: string) => {
    await apiRequest(`/api/admin/coupons/${id}`, { method: 'DELETE', token: adminToken });
    await onRefresh();
  };

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/promotions', {
      method: 'POST',
      token: adminToken,
      body: {
        title: promoTitle,
        subtitle: promoSubtitle,
        ctaLabel: promoCta,
        targetView: 'menu',
        active: true,
        accentTone: 'jade',
      },
    });
    setPromoTitle('');
    setPromoSubtitle('');
    await onRefresh();
  };

  const togglePromo = async (p: PromotionBanner) => {
    await apiRequest(`/api/admin/promotions/${p.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { active: !p.active },
    });
    await onRefresh();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-7 space-y-6">
        <div className="border p-5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
          <h3 className="font-display text-2xl mb-4">Active Coupons</h3>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {coupons.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-mono font-medium">{c.code} · {c.title}</div>
                  <div className="opacity-70 mt-0.5">
                    {c.discountType === 'percentage' ? `${c.discountValue}% off` : `$${c.discountValue} off`} · Min ${c.minOrderAmount} · Used {c.usedCount}/{c.maxUses}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => toggleCoupon(c)} className="underline cursor-pointer" style={{ color: c.active ? 'var(--primary)' : 'var(--text-muted)' }}>
                    {c.active ? 'Active' : 'Paused'}
                  </button>
                  <button type="button" onClick={() => deleteCoupon(c.id)} className="cursor-pointer opacity-60 hover:opacity-100 text-red-600 dark:text-red-400">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border p-5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
          <h3 className="font-display text-2xl mb-4">Promotional Campaigns</h3>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {promotions.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-medium">{p.title}</div>
                  <div className="opacity-70 mt-0.5">{p.subtitle}</div>
                </div>
                <button type="button" onClick={() => togglePromo(p)} className="underline cursor-pointer shrink-0" style={{ color: p.active ? 'var(--primary)' : 'var(--text-muted)' }}>
                  {p.active ? 'Live' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-6">
        <form onSubmit={createCoupon} className="border p-5 space-y-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
          <h3 className="font-display text-2xl mb-1">Create Coupon</h3>
          {error && <div className="text-xs text-red-600 dark:text-red-400">{error}</div>}
          <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CODE (e.g. SPRING20)" className="w-full rounded border bg-transparent px-3 py-2 text-xs font-mono uppercase" style={{ borderColor: 'var(--border-strong)' }} />
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Campaign Title" className="w-full rounded border bg-transparent px-3 py-2 text-xs" style={{ borderColor: 'var(--border-strong)' }} />
          <div className="grid grid-cols-2 gap-2">
            <select value={discountType} onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')} className="rounded border bg-transparent px-2 py-2 text-xs" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)' }}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount ($)</option>
            </select>
            <input required type="number" min="1" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className="rounded border bg-transparent px-3 py-2 text-xs font-mono tabular-nums" style={{ borderColor: 'var(--border-strong)' }} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input required type="number" min="0" value={minOrderAmount} onChange={(e) => setMinOrderAmount(e.target.value)} placeholder="Min Order $" className="rounded border bg-transparent px-3 py-2 text-xs font-mono tabular-nums" style={{ borderColor: 'var(--border-strong)' }} />
            <input required type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="rounded border bg-transparent px-3 py-2 text-xs font-mono" style={{ borderColor: 'var(--border-strong)' }} />
          </div>
          <button type="submit" className="w-full rounded-md py-2.5 text-xs font-medium cursor-pointer" style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}>
            Publish Coupon
          </button>
        </form>

        <form onSubmit={createPromo} className="border p-5 space-y-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
          <h3 className="font-display text-2xl mb-1">New Storefront Banner</h3>
          <input required value={promoTitle} onChange={(e) => setPromoTitle(e.target.value)} placeholder="Headline" className="w-full rounded border bg-transparent px-3 py-2 text-xs" style={{ borderColor: 'var(--border-strong)' }} />
          <input required value={promoSubtitle} onChange={(e) => setPromoSubtitle(e.target.value)} placeholder="Short supporting description" className="w-full rounded border bg-transparent px-3 py-2 text-xs" style={{ borderColor: 'var(--border-strong)' }} />
          <input required value={promoCta} onChange={(e) => setPromoCta(e.target.value)} placeholder="Button label" className="w-full rounded border bg-transparent px-3 py-2 text-xs" style={{ borderColor: 'var(--border-strong)' }} />
          <button type="submit" className="w-full rounded-md py-2.5 text-xs font-medium cursor-pointer" style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}>
            Add Campaign
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminAnalyticsView({
  analytics,
  range,
  onRangeChange,
  onExportCsv,
}: {
  analytics: DashboardAnalytics;
  range: string;
  onRangeChange: (r: string) => void;
  onExportCsv: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          {(['7d', '14d', '30d', 'all'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRangeChange(r)}
              className="rounded px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: range === r ? 'var(--primary)' : 'transparent',
                color: range === r ? 'var(--primary-ink)' : 'var(--text-muted)',
              }}
            >
              {r === 'all' ? 'All Time' : `Last ${r}`}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium cursor-pointer"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
        >
          <Download className="h-3.5 w-3.5" />
          Export Orders Report
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border p-5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
          <h3 className="font-display text-2xl mb-4">Hourly Service Demand</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.hourlyTraffic}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="orders" name="Orders" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="reservations" name="Reservations" fill="var(--secondary)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border p-5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
          <h3 className="font-display text-2xl mb-4">Order Status Breakdown</h3>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {analytics.orderStatusBreakdown.map((item) => (
              <div key={item.status} className="flex items-center justify-between py-3 text-xs">
                <span>{item.label}</span>
                <span className="font-mono tabular-nums font-medium">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsView({
  settings,
  adminToken,
  onSaved,
}: {
  settings: RestaurantSettings;
  adminToken: string;
  onSaved: (next: RestaurantSettings) => void;
}) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ settings: RestaurantSettings }>('/api/admin/settings', {
        method: 'PATCH',
        token: adminToken,
        body: {
          name: form.name,
          chineseName: form.chineseName,
          tagline: form.tagline,
          address: form.address,
          cityLine: form.cityLine,
          phone: form.phone,
          email: form.email,
          taxRate: Number(form.taxRate),
          deliveryFee: Number(form.deliveryFee),
          freeDeliveryThreshold: Number(form.freeDeliveryThreshold),
          acceptingOrders: form.acceptingOrders,
        },
      });
      onSaved(res.settings);
      setSavedMsg(true);
      window.setTimeout(() => setSavedMsg(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl border p-6 space-y-5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
      <h3 className="font-display text-3xl">Restaurant Configuration</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block mb-1 opacity-75">Brand Name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div>
          <label className="block mb-1 opacity-75">Chinese Mark</label>
          <input value={form.chineseName} onChange={(e) => setForm({ ...form, chineseName: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div className="sm:col-span-2">
          <label className="block mb-1 opacity-75">Tagline</label>
          <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div>
          <label className="block mb-1 opacity-75">Street Address</label>
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div>
          <label className="block mb-1 opacity-75">City / State / Postal</label>
          <input value={form.cityLine} onChange={(e) => setForm({ ...form, cityLine: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div>
          <label className="block mb-1 opacity-75">Phone</label>
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm font-mono" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div>
          <label className="block mb-1 opacity-75">Concierge Email</label>
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div>
          <label className="block mb-1 opacity-75">Tax Rate (decimal, e.g. 0.08875)</label>
          <input type="number" step="0.0001" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })} className="w-full rounded border bg-transparent px-3 py-2 text-sm font-mono tabular-nums" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div>
          <label className="block mb-1 opacity-75">Delivery Fee ($)</label>
          <input type="number" step="0.5" value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) })} className="w-full rounded border bg-transparent px-3 py-2 text-sm font-mono tabular-nums" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div>
          <label className="block mb-1 opacity-75">Free Delivery Threshold ($)</label>
          <input type="number" step="1" value={form.freeDeliveryThreshold} onChange={(e) => setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) })} className="w-full rounded border bg-transparent px-3 py-2 text-sm font-mono tabular-nums" style={{ borderColor: 'var(--border-strong)' }} />
        </div>
        <div className="flex items-center pt-5">
          <label className="inline-flex items-center gap-2 cursor-pointer text-sm">
            <input type="checkbox" checked={form.acceptingOrders} onChange={(e) => setForm({ ...form, acceptingOrders: e.target.checked })} />
            Accepting Online Orders
          </label>
        </div>
      </div>

      <div className="flex items-center gap-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <button type="submit" disabled={saving} className="rounded-md px-6 py-2.5 text-sm font-medium cursor-pointer" style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}>
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
        {savedMsg && <span className="text-xs font-medium" style={{ color: 'var(--primary)' }}>Configuration saved</span>}
      </div>
    </form>
  );
}
