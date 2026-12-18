import { useState } from 'react';
import {
  ChefHat,
  Clock,
  Download,
  MapPin,
  Plus,
  TableProperties,
  Truck,
} from 'lucide-react';
import type {
  DiningTable,
  Order,
  OrderStatus,
  Reservation,
} from '../../../shared/types.ts';
import { apiRequest } from '../../lib/api.ts';
import { formatDateTime, formatMoney, statusDisplay } from '../../lib/constants.ts';
import { AdmCard } from './AdminAnalyticsCenter.tsx';

function elapsedMinutes(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
}

export function AdminKitchenKDS({
  orders,
  onStatusChange,
}: {
  orders: Order[];
  onStatusChange: (id: string, status: OrderStatus) => Promise<void>;
}) {
  const queue = orders.filter((o) =>
    ['pending', 'confirmed', 'preparing', 'ready'].includes(o.status),
  );

  const nextStatus = (s: OrderStatus): OrderStatus | null => {
    if (s === 'pending') return 'confirmed';
    if (s === 'confirmed') return 'preparing';
    if (s === 'preparing') return 'ready';
    if (s === 'ready') return 'completed';
    return null;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <ChefHat className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
            Kitchen Display System (KDS)
          </h2>
          <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
            {queue.length} active ticket{queue.length === 1 ? '' : 's'} sorted by arrival time
          </p>
        </div>
        <div className="flex gap-2 text-[11px] font-medium">
          <span className="rounded-full px-3 py-1" style={{ backgroundColor: 'rgba(217,119,6,0.12)', color: 'var(--adm-warn)' }}>
            Pending: {queue.filter((o) => o.status === 'pending').length}
          </span>
          <span className="rounded-full px-3 py-1" style={{ backgroundColor: 'rgba(37,99,235,0.12)', color: 'var(--adm-info)' }}>
            Preparing: {queue.filter((o) => o.status === 'preparing').length}
          </span>
          <span className="rounded-full px-3 py-1" style={{ backgroundColor: 'rgba(5,150,105,0.12)', color: 'var(--adm-success)' }}>
            Ready: {queue.filter((o) => o.status === 'ready').length}
          </span>
        </div>
      </div>

      {queue.length === 0 ? (
        <AdmCard className="py-16 text-center text-xs">
          All kitchen tickets are cleared. New customer orders appear here live.
        </AdmCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {queue.map((ord) => {
            const mins = elapsedMinutes(ord.createdAt);
            const urgent = mins > 20;
            const next = nextStatus(ord.status);
            return (
              <AdmCard key={ord.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--adm-border)' }}>
                    <div>
                      <div className="font-mono text-sm font-semibold">{ord.orderNumber}</div>
                      <div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                        {ord.customerName} · {ord.fulfillmentType === 'delivery' ? 'Delivery' : 'Pickup'}
                      </div>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-mono font-medium"
                      style={{
                        backgroundColor: urgent ? 'rgba(225,29,72,0.12)' : 'var(--adm-surface-alt)',
                        color: urgent ? 'var(--adm-danger)' : 'var(--adm-text-secondary)',
                      }}
                    >
                      <Clock className="h-3 w-3" />
                      {mins}m
                    </span>
                  </div>
                  <ul className="py-3 space-y-2 text-xs">
                    {ord.items.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono font-bold px-1.5 py-0.5 rounded-md" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>
                          {item.quantity}×
                        </span>
                        <div>
                          <div className="font-medium">{item.name}</div>
                          {item.selectedOptions.length > 0 && (
                            <div className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                              {item.selectedOptions.map((opt) => opt.choiceLabel).join(', ')}
                            </div>
                          )}
                          {item.specialInstructions && (
                            <div className="text-[11px] italic" style={{ color: 'var(--adm-warn)' }}>
                              Note: {item.specialInstructions}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {ord.notes && (
                    <div className="rounded-xl p-2.5 text-[11px]" style={{ backgroundColor: 'var(--adm-surface-alt)', color: 'var(--adm-text-secondary)' }}>
                      Order note: {ord.notes}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--adm-border)' }}>
                  <span className="text-[11px] font-medium uppercase tracking-wide" style={{ color: 'var(--adm-text-muted)' }}>
                    {statusDisplay(ord.status)}
                  </span>
                  {next && (
                    <button
                      type="button"
                      onClick={() => onStatusChange(ord.id, next)}
                      className="rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                      style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}
                    >
                      Mark {statusDisplay(next)}
                    </button>
                  )}
                </div>
              </AdmCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminDeliveryQueue({
  orders,
  symbol,
  onStatusChange,
}: {
  orders: Order[];
  symbol: string;
  onStatusChange: (id: string, status: OrderStatus) => Promise<void>;
}) {
  const deliveries = orders.filter((o) => o.fulfillmentType === 'delivery');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Truck className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
            Delivery Dispatch Queue
          </h2>
          <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
            {deliveries.filter((d) => d.status === 'out_for_delivery').length} out for delivery · {deliveries.length} total delivery orders
          </p>
        </div>
      </div>

      <AdmCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
                <th className="py-3 px-4 font-medium">Order</th>
                <th className="py-3 px-4 font-medium">Recipient</th>
                <th className="py-3 px-4 font-medium">Address</th>
                <th className="py-3 px-4 font-medium text-right">Fee / Total</th>
                <th className="py-3 px-4 font-medium">Dispatch Action</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
              {deliveries.map((ord) => (
                <tr key={ord.id}>
                  <td className="py-3 px-4 font-mono font-medium">{ord.orderNumber}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium">{ord.customerName}</div>
                    <div style={{ color: 'var(--adm-text-muted)' }}>{ord.customerPhone}</div>
                  </td>
                  <td className="py-3 px-4 max-w-xs">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 opacity-60" />
                      <span className="truncate">{ord.deliveryAddress || 'Address pending'}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    <div>{formatMoney(ord.totalAmount, symbol)}</div>
                    <div className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>Fee {formatMoney(ord.deliveryFee, symbol)}</div>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={ord.status}
                      onChange={(e) => onStatusChange(ord.id, e.target.value as OrderStatus)}
                      className="rounded-lg border px-2.5 py-1 text-xs cursor-pointer"
                      style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}
                    >
                      {(['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled'] as OrderStatus[]).map((st) => (
                        <option key={st} value={st}>{statusDisplay(st)}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {deliveries.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center" style={{ color: 'var(--adm-text-muted)' }}>
                    No delivery orders recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdmCard>
    </div>
  );
}

export function AdminTableManagement({
  tables,
  reservations,
  adminToken,
  onRefresh,
}: {
  tables: DiningTable[];
  reservations: Reservation[];
  adminToken: string;
  onRefresh: () => Promise<void>;
}) {
  const [label, setLabel] = useState('');
  const [zone, setZone] = useState<DiningTable['zone']>('Main Hall');
  const [capacity, setCapacity] = useState('4');
  const [busy, setBusy] = useState(false);

  const addTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/admin/tables', {
        method: 'POST',
        token: adminToken,
        body: { label, zone, capacity: Number(capacity), minGuests: 1, isActive: true },
      });
      setLabel('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const toggleTable = async (t: DiningTable) => {
    await apiRequest(`/api/admin/tables/${t.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: !t.isActive },
    });
    await onRefresh();
  };

  const zones: DiningTable['zone'][] = ['Courtyard', 'Main Hall', 'Counter', 'Private Room'];

  return (
    <div className="space-y-6">
      <AdmCard>
        <form onSubmit={addTable} className="flex flex-wrap items-end gap-3 text-xs">
          <div className="min-w-[140px]">
            <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Table Label</label>
            <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. C-05" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          </div>
          <div>
            <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Zone</label>
            <select value={zone} onChange={(e) => setZone(e.target.value as DiningTable['zone'])} className="rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
              {zones.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </div>
          <div className="w-24">
            <label className="block mb-1" style={{ color: 'var(--adm-text-muted)' }}>Seats</label>
            <input required type="number" min="1" max="24" value={capacity} onChange={(e) => setCapacity(e.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
          </div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
            <Plus className="h-3.5 w-3.5" />
            Add Table
          </button>
        </form>
      </AdmCard>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {tables.map((t) => {
          const activeBooking = reservations.find(
            (r) => r.tableId === t.id && (r.status === 'seated' || r.status === 'confirmed'),
          );
          return (
            <AdmCard key={t.id} className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: activeBooking ? 'rgba(217,119,6,0.12)' : 'var(--adm-accent-soft)', color: activeBooking ? 'var(--adm-warn)' : 'var(--adm-accent)' }}>
                    <TableProperties className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-semibold text-sm">{t.label}</div>
                    <div className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>{t.zone} · {t.capacity} seats</div>
                  </div>
                </div>
                <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ backgroundColor: t.isActive ? 'rgba(5,150,105,0.12)' : 'rgba(100,116,139,0.15)', color: t.isActive ? 'var(--adm-success)' : 'var(--adm-text-muted)' }}>
                  {t.isActive ? (activeBooking ? statusDisplay(activeBooking.status) : 'Available') : 'Inactive'}
                </span>
              </div>
              {activeBooking && (
                <div className="rounded-xl p-2.5 text-[11px]" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                  <div className="font-medium">{activeBooking.guestName} ({activeBooking.guests} guests)</div>
                  <div style={{ color: 'var(--adm-text-muted)' }}>{activeBooking.date} · {activeBooking.time}</div>
                </div>
              )}
              <button
                type="button"
                onClick={() => toggleTable(t)}
                className="w-full rounded-xl border py-1.5 text-xs font-medium cursor-pointer"
                style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-secondary)' }}
              >
                {t.isActive ? 'Deactivate Table' : 'Activate Table'}
              </button>
            </AdmCard>
          );
        })}
      </div>
    </div>
  );
}

export function AdminOrderHistoryPanel({
  orders,
  symbol,
  onExportCsv,
}: {
  orders: Order[];
  symbol: string;
  onExportCsv: () => void;
}) {
  const archived = orders.filter((o) => o.status === 'completed' || o.status === 'cancelled');
  return (
    <AdmCard className="p-0 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
        <div>
          <h2 className="text-sm font-semibold">Completed &amp; Cancelled Order History</h2>
          <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>{archived.length} archived transactions</p>
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer"
          style={{ borderColor: 'var(--adm-border)' }}
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
              <th className="py-2.5 px-5 font-medium">Order</th>
              <th className="py-2.5 px-4 font-medium">Guest</th>
              <th className="py-2.5 px-4 font-medium">Items</th>
              <th className="py-2.5 px-4 font-medium">Status</th>
              <th className="py-2.5 px-4 font-medium text-right">Total</th>
              <th className="py-2.5 px-5 font-medium text-right">Closed At</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
            {archived.map((o) => (
              <tr key={o.id}>
                <td className="py-2.5 px-5 font-mono font-medium">{o.orderNumber}</td>
                <td className="py-2.5 px-4">{o.customerName}</td>
                <td className="py-2.5 px-4" style={{ color: 'var(--adm-text-muted)' }}>
                  {o.items.reduce((s, i) => s + i.quantity, 0)} items
                </td>
                <td className="py-2.5 px-4">{statusDisplay(o.status)}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">{formatMoney(o.totalAmount, symbol)}</td>
                <td className="py-2.5 px-5 text-right font-mono tabular-nums" style={{ color: 'var(--adm-text-muted)' }}>{formatDateTime(o.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdmCard>
  );
}
