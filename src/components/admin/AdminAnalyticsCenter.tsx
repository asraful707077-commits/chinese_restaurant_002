import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Eye,
  EyeOff,
  Printer,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import type {
  DashboardAnalytics,
  DashboardWidgetConfig,
  IngredientRecord,
  ReviewRecord,
} from '../../../shared/types.ts';
import { formatDateTime, formatMoney, statusDisplay } from '../../lib/constants.ts';
import type { AdminRouteId } from './adminNav.ts';

const CHART_PALETTE = ['#0f766e', '#2563eb', '#d97706', '#e11d48', '#7c3aed', '#0891b2', '#64748b'];
const RANGES = ['1d', '7d', '14d', '30d', '90d', '365d'] as const;

export function AdmCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${className}`}
      style={{
        backgroundColor: 'var(--adm-surface)',
        borderColor: 'var(--adm-border)',
      }}
    >
      {children}
    </div>
  );
}

function DeltaPill({ value }: { value: number }) {
  const up = value >= 0;
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium font-mono tabular-nums"
      style={{
        backgroundColor: up ? 'rgba(5,150,105,0.12)' : 'rgba(225,29,72,0.12)',
        color: up ? 'var(--adm-success)' : 'var(--adm-danger)',
      }}
    >
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {up ? '+' : ''}
      {value}%
    </span>
  );
}

export function AdminOverviewDashboard({
  analytics,
  symbol,
  range,
  onRangeChange,
  widgets,
  onSaveWidgets,
  lowStock,
  reviews,
  onNavigate,
}: {
  analytics: DashboardAnalytics;
  symbol: string;
  range: string;
  onRangeChange: (r: string) => void;
  widgets: DashboardWidgetConfig[];
  onSaveWidgets: (next: DashboardWidgetConfig[]) => Promise<void>;
  lowStock: IngredientRecord[];
  reviews: ReviewRecord[];
  onNavigate: (id: AdminRouteId) => void;
}) {
  const [customizing, setCustomizing] = useState(false);

  const isVisible = (id: DashboardWidgetConfig['id']) => {
    const found = widgets.find((w) => w.id === id);
    return found ? found.visible : true;
  };

  const toggleWidget = async (id: DashboardWidgetConfig['id']) => {
    const next = widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    await onSaveWidgets(next);
  };

  const k = analytics.kpis;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border p-1" style={{ backgroundColor: 'var(--adm-surface)', borderColor: 'var(--adm-border)' }}>
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRangeChange(r)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: range === r ? 'var(--adm-accent)' : 'transparent',
                color: range === r ? 'var(--adm-accent-ink)' : 'var(--adm-text-muted)',
              }}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setCustomizing((c) => !c)}
          className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: customizing ? 'var(--adm-accent-soft)' : 'var(--adm-surface)',
            borderColor: customizing ? 'var(--adm-accent)' : 'var(--adm-border)',
            color: customizing ? 'var(--adm-accent)' : 'var(--adm-text)',
          }}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Customize Widgets
        </button>
      </div>

      {customizing && (
        <AdmCard>
          <div className="text-xs font-semibold mb-3" style={{ color: 'var(--adm-text)' }}>
            Toggle Dashboard Modules
          </div>
          <div className="flex flex-wrap gap-2">
            {widgets.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => toggleWidget(w.id)}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs cursor-pointer"
                style={{
                  backgroundColor: w.visible ? 'var(--adm-accent-soft)' : 'transparent',
                  borderColor: w.visible ? 'var(--adm-accent)' : 'var(--adm-border)',
                  color: w.visible ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                }}
              >
                {w.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                {w.label}
              </button>
            ))}
          </div>
        </AdmCard>
      )}

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {isVisible('revenue_overview') && (
          <AdmCard>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--adm-text-muted)' }}>Total Revenue</span>
              <DeltaPill value={k.revenueDeltaPct} />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums">
              {formatMoney(k.totalRevenue, symbol)}
            </div>
            <div className="mt-1 text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
              Net {formatMoney(k.netRevenue, symbol)} · Discounts {formatMoney(k.totalDiscounts, symbol)}
            </div>
          </AdmCard>
        )}

        {isVisible('today_orders') && (
          <AdmCard>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--adm-text-muted)' }}>Orders ({range.toUpperCase()})</span>
              <DeltaPill value={k.ordersDeltaPct} />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums">{k.totalOrders}</div>
            <div className="mt-1 text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
              Avg order {formatMoney(k.averageOrderValue, symbol)} · {k.completedOrders} completed
            </div>
          </AdmCard>
        )}

        {isVisible('pending_orders') && (
          <AdmCard>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--adm-text-muted)' }}>Live Queue</span>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: k.pendingOrders > 0 ? 'var(--adm-warn)' : 'var(--adm-success)' }} />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums">{k.pendingOrders}</div>
            <button
              type="button"
              onClick={() => onNavigate('ops-kitchen')}
              className="mt-1 text-[11px] font-medium underline cursor-pointer"
              style={{ color: 'var(--adm-accent)' }}
            >
              Open Kitchen KDS ({k.avgPrepMinutes}m avg prep)
            </button>
          </AdmCard>
        )}

        {isVisible('active_reservations') && (
          <AdmCard>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--adm-text-muted)' }}>Upcoming Bookings</span>
              <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--adm-text-muted)' }}>
                {k.tableUtilizationPct}% util
              </span>
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums">{k.upcomingReservations}</div>
            <div className="mt-1 text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
              {k.totalReservations} total reservations recorded
            </div>
          </AdmCard>
        )}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {isVisible('sales_chart') && (
          <AdmCard className="xl:col-span-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold">Revenue vs Recorded Expenses</h2>
                <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                  Live daily totals across the selected {range.toUpperCase()} window
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('overview-analytics')}
                className="text-xs font-medium cursor-pointer hover:underline"
                style={{ color: 'var(--adm-accent)' }}
              >
                Deep Analytics
              </button>
            </div>
            <div className="h-68">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.revenueTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--adm-text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--adm-text-muted)' }} />
                  <Tooltip
                    formatter={(val: unknown, name: unknown) => [formatMoney(Number(val), symbol), String(name)]}
                    contentStyle={{
                      backgroundColor: 'var(--adm-surface)',
                      borderColor: 'var(--adm-border)',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#0f766e" fill="rgba(15,118,110,0.14)" strokeWidth={2} />
                  <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#e11d48" fill="rgba(225,29,72,0.08)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </AdmCard>
        )}

        {isVisible('order_status_donut') && (
          <AdmCard className="xl:col-span-4 flex flex-col">
            <h2 className="text-sm font-semibold mb-1">Order Status Distribution</h2>
            <p className="text-xs mb-3" style={{ color: 'var(--adm-text-muted)' }}>Full-circle breakdown of active &amp; completed orders</p>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.orderStatusBreakdown}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={74}
                    paddingAngle={3}
                  >
                    {analytics.orderStatusBreakdown.map((entry, idx) => (
                      <Cell key={entry.status} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-1.5 mt-auto pt-2 text-[11px]">
              {analytics.orderStatusBreakdown.map((entry, idx) => (
                <div key={entry.status} className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                  <span className="flex items-center gap-1.5 truncate">
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }} />
                    <span className="truncate">{entry.label}</span>
                  </span>
                  <span className="font-mono font-medium tabular-nums">{entry.count}</span>
                </div>
              ))}
            </div>
          </AdmCard>
        )}
      </div>

      {/* Popular Dishes + Low Stock + Reviews + P&L */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {isVisible('popular_dishes') && (
          <AdmCard className="lg:col-span-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold">Best-Selling Dishes</h2>
              <button type="button" onClick={() => onNavigate('menu-all')} className="text-xs cursor-pointer hover:underline" style={{ color: 'var(--adm-accent)' }}>
                Manage Menu
              </button>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
              {analytics.bestSellingDishes.map((d) => (
                <div key={d.dishId} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img src={d.imageUrl} alt={d.name} className="h-8 w-8 rounded-full object-cover shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{d.name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                        {d.unitsSold} sold · {d.categoryName}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-medium tabular-nums shrink-0">{formatMoney(d.revenue, symbol)}</span>
                </div>
              ))}
            </div>
          </AdmCard>
        )}

        {isVisible('business_performance') && (
          <AdmCard className="lg:col-span-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold">Financial Snapshot</h2>
              <TrendingUp className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Gross Sales', value: formatMoney(k.grossRevenue, symbol) },
                { label: 'Discounts', value: `−${formatMoney(k.totalDiscounts, symbol)}` },
                { label: 'Tax Collected', value: formatMoney(k.totalTax, symbol) },
                { label: 'Delivery Fees', value: formatMoney(k.totalDeliveryRevenue, symbol) },
                { label: 'Recorded Expenses', value: `−${formatMoney(k.totalExpenses, symbol)}` },
              ].map((row) => (
                <div key={row.label} className="flex justify-between py-1 border-b" style={{ borderColor: 'var(--adm-border)' }}>
                  <span style={{ color: 'var(--adm-text-muted)' }}>{row.label}</span>
                  <span className="font-mono tabular-nums font-medium">{row.value}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 text-sm font-semibold">
                <span>Estimated Profit</span>
                <span className="font-mono tabular-nums" style={{ color: k.estimatedProfit >= 0 ? 'var(--adm-success)' : 'var(--adm-danger)' }}>
                  {formatMoney(k.estimatedProfit, symbol)}
                </span>
              </div>
              {!k.hasCostData && (
                <p className="text-[11px] rounded-xl p-2.5" style={{ backgroundColor: 'var(--adm-surface-alt)', color: 'var(--adm-text-muted)' }}>
                  Record supplier invoices in Financial Management → Expenses for true net margin.
                </p>
              )}
            </div>
          </AdmCard>
        )}

        <div className="lg:col-span-3 space-y-5">
          {isVisible('low_stock_alerts') && (
            <AdmCard>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--adm-warn)' }} />
                  Stock Alerts
                </h2>
                <button type="button" onClick={() => onNavigate('menu-inventory')} className="text-[11px] cursor-pointer underline" style={{ color: 'var(--adm-accent)' }}>
                  Restock
                </button>
              </div>
              {lowStock.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>All ingredients above reorder threshold.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {lowStock.slice(0, 4).map((i) => (
                    <div key={i.id} className="flex items-center justify-between">
                      <span className="truncate pr-2">{i.name}</span>
                      <span className="font-mono font-medium shrink-0" style={{ color: i.quantity <= 0 ? 'var(--adm-danger)' : 'var(--adm-warn)' }}>
                        {i.quantity} {i.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </AdmCard>
          )}

          {isVisible('recent_reviews') && (
            <AdmCard>
              <h2 className="text-sm font-semibold mb-2">Recent Reviews</h2>
              <div className="space-y-2.5 text-xs">
                {reviews.slice(0, 3).map((r) => (
                  <div key={r.id} className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                    <div className="flex justify-between font-medium">
                      <span>{r.customerName}</span>
                      <span className="font-mono" style={{ color: 'var(--adm-warn)' }}>{r.rating}.0 ★</span>
                    </div>
                    <p className="text-[11px] line-clamp-2 mt-0.5" style={{ color: 'var(--adm-text-muted)' }}>{r.comment}</p>
                  </div>
                ))}
              </div>
            </AdmCard>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      {isVisible('recent_transactions') && (
        <AdmCard className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
            <h2 className="text-sm font-semibold">Recent Transactions</h2>
            <button type="button" onClick={() => onNavigate('ops-all-orders')} className="text-xs font-medium cursor-pointer hover:underline" style={{ color: 'var(--adm-accent)' }}>
              View All Orders
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
                  <th className="py-2.5 px-5 font-medium">Order</th>
                  <th className="py-2.5 px-4 font-medium">Guest</th>
                  <th className="py-2.5 px-4 font-medium">Payment</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-5 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                {analytics.recentTransactions.slice(0, 7).map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5 px-5 font-mono font-medium">{tx.orderNumber}</td>
                    <td className="py-2.5 px-4">{tx.customerName}</td>
                    <td className="py-2.5 px-4" style={{ color: 'var(--adm-text-muted)' }}>
                      {statusDisplay(tx.paymentMethod)} · {statusDisplay(tx.paymentStatus)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                        {statusDisplay(tx.status)}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">{formatMoney(tx.totalAmount, symbol)}</td>
                    <td className="py-2.5 px-5 text-right font-mono tabular-nums" style={{ color: 'var(--adm-text-muted)' }}>
                      {formatDateTime(tx.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdmCard>
      )}
    </div>
  );
}

export function AdminDeepAnalytics({
  analytics,
  symbol,
  range,
  onRangeChange,
  onExportCsv,
  mode = 'analytics',
}: {
  analytics: DashboardAnalytics;
  symbol: string;
  range: string;
  onRangeChange: (r: string) => void;
  onExportCsv: () => void;
  mode?: 'analytics' | 'reports';
}) {
  const k = analytics.kpis;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border p-1" style={{ backgroundColor: 'var(--adm-surface)', borderColor: 'var(--adm-border)' }}>
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRangeChange(r)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: range === r ? 'var(--adm-accent)' : 'transparent',
                color: range === r ? 'var(--adm-accent-ink)' : 'var(--adm-text-muted)',
              }}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--adm-surface)', borderColor: 'var(--adm-border)' }}
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}
          >
            <Download className="h-3.5 w-3.5" />
            Export Orders CSV
          </button>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Net Revenue', value: formatMoney(k.netRevenue, symbol), note: `Gross ${formatMoney(k.grossRevenue, symbol)}` },
          { label: 'Retention Rate', value: `${k.retentionRatePct}%`, note: `${k.returningCustomers} returning · ${k.newCustomers} new` },
          { label: 'Cancellation Rate', value: `${k.cancellationRatePct}%`, note: `${k.cancelledOrders} cancelled orders` },
          { label: 'Table Utilization', value: `${k.tableUtilizationPct}%`, note: `Avg prep ${k.avgPrepMinutes} min` },
        ].map((item) => (
          <AdmCard key={item.label}>
            <div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>{item.label}</div>
            <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{item.value}</div>
            <div className="text-[11px] mt-1" style={{ color: 'var(--adm-text-muted)' }}>{item.note}</div>
          </AdmCard>
        ))}
      </div>

      {mode === 'reports' && (
        <AdmCard>
          <h2 className="text-sm font-semibold mb-3">Executive Summary Ledger ({range.toUpperCase()})</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            {[
              ['Total Revenue', formatMoney(k.totalRevenue, symbol)],
              ['Gross Sales', formatMoney(k.grossRevenue, symbol)],
              ['Discounts Issued', formatMoney(k.totalDiscounts, symbol)],
              ['Taxes Collected', formatMoney(k.totalTax, symbol)],
              ['Delivery Fees', formatMoney(k.totalDeliveryRevenue, symbol)],
              ['Refunds Processed', formatMoney(k.totalRefunds, symbol)],
              ['Recorded Expenses', formatMoney(k.totalExpenses, symbol)],
              ['Estimated Profit', formatMoney(k.estimatedProfit, symbol)],
            ].map(([lbl, val]) => (
              <div key={lbl} className="rounded-xl p-3" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                <div style={{ color: 'var(--adm-text-muted)' }}>{lbl}</div>
                <div className="font-mono text-base font-semibold tabular-nums mt-1">{val}</div>
              </div>
            ))}
          </div>
        </AdmCard>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <AdmCard>
          <h3 className="text-sm font-semibold mb-3">Weekday Order &amp; Revenue Performance</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.weekdayBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: unknown, name: unknown) => [name === 'Revenue' ? formatMoney(Number(val), symbol) : String(val), String(name)]} />
                <Bar dataKey="revenue" name="Revenue" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </AdmCard>

        <AdmCard>
          <h3 className="text-sm font-semibold mb-3">Hourly Service Traffic</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.hourlyTraffic}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="orders" name="Orders" stroke="#0f766e" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="reservations" name="Reservations" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </AdmCard>

        <AdmCard>
          <h3 className="text-sm font-semibold mb-3">Category Revenue Split</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.categoryPerformance} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: unknown) => [formatMoney(Number(val), symbol), 'Revenue']} />
                <Bar dataKey="revenue" fill="#2563eb" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </AdmCard>

        <AdmCard>
          <h3 className="text-sm font-semibold mb-3">Payment Methods &amp; Fulfillment</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={analytics.paymentMethodBreakdown} dataKey="revenue" nameKey="method" cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={3}>
                    {analytics.paymentMethodBreakdown.map((p, i) => (
                      <Cell key={p.method} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: unknown) => [formatMoney(Number(val), symbol), 'Revenue']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2 text-xs">
              <div className="font-semibold" style={{ color: 'var(--adm-text-muted)' }}>Fulfillment Channels</div>
              {analytics.fulfillmentBreakdown.map((f) => (
                <div key={f.type} className="flex justify-between rounded-xl px-3 py-2" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                  <span>{f.type} ({f.orders})</span>
                  <span className="font-mono font-medium tabular-nums">{formatMoney(f.revenue, symbol)}</span>
                </div>
              ))}
            </div>
          </div>
        </AdmCard>
      </div>

      {/* Bottom Tables: Top Customers & Least-Selling Dishes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <AdmCard>
          <h3 className="text-sm font-semibold mb-3">Top Spending Guests</h3>
          <div className="divide-y text-xs" style={{ borderColor: 'var(--adm-border)' }}>
            {analytics.topCustomers.map((c) => (
              <div key={c.id} className="flex justify-between py-2.5">
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div style={{ color: 'var(--adm-text-muted)' }}>{c.email} · {c.orderCount} orders</div>
                </div>
                <span className="font-mono font-medium tabular-nums">{formatMoney(c.lifetimeSpend, symbol)}</span>
              </div>
            ))}
          </div>
        </AdmCard>

        <AdmCard>
          <h3 className="text-sm font-semibold mb-3">Lowest-Volume Dishes (Review Opportunities)</h3>
          <div className="divide-y text-xs" style={{ borderColor: 'var(--adm-border)' }}>
            {analytics.leastSellingDishes.map((d) => (
              <div key={d.dishId} className="flex justify-between py-2.5">
                <div>
                  <div className="font-medium">{d.name}</div>
                  <div style={{ color: 'var(--adm-text-muted)' }}>{d.categoryName}</div>
                </div>
                <span className="font-mono tabular-nums" style={{ color: 'var(--adm-text-muted)' }}>
                  {d.unitsSold} sold · {formatMoney(d.revenue, symbol)}
                </span>
              </div>
            ))}
          </div>
        </AdmCard>
      </div>
    </div>
  );
}
