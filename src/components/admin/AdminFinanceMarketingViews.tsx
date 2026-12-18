import { useState } from 'react';
import { Download, Plus, Star, Trash2 } from 'lucide-react';
import type {
  DashboardAnalytics,
  Dish,
  ExpenseRecord,
  LoyaltyTier,
  MarketingCampaign,
  NewsletterSubscriber,
  Order,
} from '../../../shared/types.ts';
import { apiRequest } from '../../lib/api.ts';
import { formatDateTime, formatMoney, statusDisplay } from '../../lib/constants.ts';
import { AdmCard } from './AdminAnalyticsCenter.tsx';

export type FinanceSubTab = 'revenue' | 'expenses' | 'payments' | 'refunds' | 'tax' | 'discounts' | 'reports';

export function AdminFinanceCenter({
  subTab,
  analytics,
  orders,
  expenses,
  symbol,
  adminToken,
  onRefresh,
}: {
  subTab: FinanceSubTab;
  analytics: DashboardAnalytics;
  orders: Order[];
  expenses: ExpenseRecord[];
  symbol: string;
  adminToken: string;
  onRefresh: () => Promise<void>;
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<ExpenseRecord['category']>('ingredients');
  const [description, setDescription] = useState('');
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/expenses', {
      method: 'POST',
      token: adminToken,
      body: { date, category, description, vendor, amount: Number(amount), status: 'paid' },
    });
    setDescription('');
    setVendor('');
    setAmount('');
    await onRefresh();
  };

  const deleteExpense = async (id: string) => {
    await apiRequest(`/api/admin/expenses/${id}`, { method: 'DELETE', token: adminToken });
    await onRefresh();
  };

  const k = analytics.kpis;
  const refundedOrders = orders.filter((o) => o.payment.status === 'refunded' || o.status === 'cancelled');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Gross Revenue', value: formatMoney(k.grossRevenue, symbol) },
          { label: 'Net Revenue', value: formatMoney(k.netRevenue, symbol) },
          { label: 'Total Expenses', value: formatMoney(k.totalExpenses, symbol) },
          { label: 'Estimated Profit', value: formatMoney(k.estimatedProfit, symbol), highlight: true },
        ].map((item) => (
          <AdmCard key={item.label}>
            <div className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>{item.label}</div>
            <div
              className="font-mono text-2xl font-semibold tabular-nums mt-1"
              style={{ color: item.highlight ? (k.estimatedProfit >= 0 ? 'var(--adm-success)' : 'var(--adm-danger)') : 'var(--adm-text)' }}
            >
              {item.value}
            </div>
          </AdmCard>
        ))}
      </div>

      {subTab === 'expenses' || subTab === 'reports' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <AdmCard className="lg:col-span-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-1.5">
              <Plus className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
              Record Expense
            </h3>
            <form onSubmit={addExpense} className="space-y-3 text-xs">
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
              <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseRecord['category'])} className="w-full rounded-xl border px-3 py-2 capitalize" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
                {(['ingredients', 'labor', 'rent', 'utilities', 'marketing', 'equipment', 'other'] as const).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input required value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Vendor / Payee" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
              <input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
              <input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
              <button type="submit" className="w-full rounded-xl py-2.5 font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
                Save Expense Entry
              </button>
            </form>
          </AdmCard>

          <AdmCard className="lg:col-span-8 p-0 overflow-hidden">
            <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
              <h3 className="text-sm font-semibold">Expense Ledger ({expenses.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
                    <th className="py-2.5 px-5 font-medium">Date</th>
                    <th className="py-2.5 px-4 font-medium">Category</th>
                    <th className="py-2.5 px-4 font-medium">Vendor / Memo</th>
                    <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                    <th className="py-2.5 px-5" />
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                  {expenses.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-2.5 px-5 font-mono">{ex.date}</td>
                      <td className="py-2.5 px-4 capitalize">{ex.category}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium">{ex.vendor}</div>
                        <div style={{ color: 'var(--adm-text-muted)' }}>{ex.description}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">{formatMoney(ex.amount, symbol)}</td>
                      <td className="py-2.5 px-5 text-right">
                        <button type="button" onClick={() => deleteExpense(ex.id)} className="p-1 cursor-pointer opacity-60 hover:opacity-100" style={{ color: 'var(--adm-danger)' }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdmCard>
        </div>
      ) : subTab === 'refunds' ? (
        <AdmCard className="p-0 overflow-hidden">
          <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
            <h3 className="text-sm font-semibold">Refunds &amp; Cancelled Orders</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
                  <th className="py-2.5 px-5">Order</th>
                  <th className="py-2.5 px-4">Guest</th>
                  <th className="py-2.5 px-4">Payment Status</th>
                  <th className="py-2.5 px-5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                {refundedOrders.length === 0 ? (
                  <tr><td colSpan={4} className="py-10 text-center" style={{ color: 'var(--adm-text-muted)' }}>No refunds or cancellations recorded.</td></tr>
                ) : (
                  refundedOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 px-5 font-mono">{o.orderNumber}</td>
                      <td className="py-2.5 px-4">{o.customerName}</td>
                      <td className="py-2.5 px-4">{statusDisplay(o.payment.status)}</td>
                      <td className="py-2.5 px-5 text-right font-mono">{formatMoney(o.totalAmount, symbol)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </AdmCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <AdmCard>
            <h3 className="text-sm font-semibold mb-3">Revenue &amp; Tax Breakdown</h3>
            <div className="space-y-2.5 text-xs">
              {[
                ['Gross Item Sales', formatMoney(k.grossRevenue, symbol)],
                ['Promotional Discounts', `−${formatMoney(k.totalDiscounts, symbol)}`],
                ['Sales Tax Collected', formatMoney(k.totalTax, symbol)],
                ['Delivery Fee Revenue', formatMoney(k.totalDeliveryRevenue, symbol)],
                ['Refunds Issued', `−${formatMoney(k.totalRefunds, symbol)}`],
                ['Ingredient COGS (Recorded)', formatMoney(k.estimatedCogs, symbol)],
              ].map(([lbl, val]) => (
                <div key={lbl} className="flex justify-between py-1.5 border-b" style={{ borderColor: 'var(--adm-border)' }}>
                  <span style={{ color: 'var(--adm-text-muted)' }}>{lbl}</span>
                  <span className="font-mono font-medium tabular-nums">{val}</span>
                </div>
              ))}
            </div>
          </AdmCard>

          <AdmCard>
            <h3 className="text-sm font-semibold mb-3">Payment Method Totals</h3>
            <div className="space-y-2.5 text-xs">
              {analytics.paymentMethodBreakdown.map((pm) => (
                <div key={pm.method} className="flex justify-between items-center rounded-xl p-3" style={{ backgroundColor: 'var(--adm-surface-alt)' }}>
                  <div>
                    <div className="font-medium">{pm.method}</div>
                    <div style={{ color: 'var(--adm-text-muted)' }}>{pm.orders} transaction(s)</div>
                  </div>
                  <span className="font-mono font-semibold tabular-nums">{formatMoney(pm.revenue, symbol)}</span>
                </div>
              ))}
            </div>
          </AdmCard>
        </div>
      )}
    </div>
  );
}

export function AdminMarketingHubPanels({
  mode,
  campaigns,
  subscribers,
  loyaltyTiers,
  dishes,
  adminToken,
  onRefresh,
}: {
  mode: 'campaigns' | 'newsletter' | 'loyalty' | 'featured';
  campaigns: MarketingCampaign[];
  subscribers: NewsletterSubscriber[];
  loyaltyTiers: LoyaltyTier[];
  dishes: Dish[];
  adminToken: string;
  onRefresh: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<MarketingCampaign['channel']>('email');
  const [subject, setSubject] = useState('');
  const [audience, setAudience] = useState('All Guests');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('2027-03-31');
  const [couponCode, setCouponCode] = useState('');
  const [tiersDraft, setTiersDraft] = useState<LoyaltyTier[]>(loyaltyTiers);

  const createCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/campaigns', {
      method: 'POST',
      token: adminToken,
      body: { name, channel, status: 'scheduled', subject, audience, startDate, endDate, couponCode: couponCode || null },
    });
    setName('');
    setSubject('');
    setCouponCode('');
    await onRefresh();
  };

  const setCampaignStatus = async (id: string, status: MarketingCampaign['status']) => {
    await apiRequest(`/api/admin/campaigns/${id}`, { method: 'PATCH', token: adminToken, body: { status } });
    await onRefresh();
  };

  const saveLoyalty = async () => {
    await apiRequest('/api/admin/loyalty', { method: 'PUT', token: adminToken, body: { tiers: tiersDraft } });
    await onRefresh();
  };

  const toggleFeatured = async (d: Dish) => {
    await apiRequest(`/api/admin/dishes/${d.id}`, { method: 'PATCH', token: adminToken, body: { chefSpecial: !d.chefSpecial } });
    await onRefresh();
  };

  const exportSubscribersCsv = () => {
    const csv = ['Email,Name,Source,SubscribedAt', ...subscribers.map((s) => `${s.email},${s.name || ''},${s.source},${s.subscribedAt}`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'qingci-subscribers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'newsletter') {
    return (
      <AdmCard className="p-0 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
          <div>
            <h3 className="text-sm font-semibold">Newsletter Subscribers ({subscribers.length})</h3>
            <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Captured live from the storefront footer &amp; promotional popups</p>
          </div>
          <button type="button" onClick={exportSubscribersCsv} className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs cursor-pointer" style={{ borderColor: 'var(--adm-border)' }}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
                <th className="py-2.5 px-5">Email</th>
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-5 text-right">Subscribed</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
              {subscribers.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 px-5 font-medium">{s.email}</td>
                  <td className="py-2.5 px-4 capitalize">{s.source}</td>
                  <td className="py-2.5 px-5 text-right font-mono" style={{ color: 'var(--adm-text-muted)' }}>{formatDateTime(s.subscribedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdmCard>
    );
  }

  if (mode === 'loyalty') {
    return (
      <AdmCard className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Loyalty Membership Tiers</h3>
            <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Configure point thresholds and multipliers</p>
          </div>
          <button type="button" onClick={saveLoyalty} className="rounded-xl px-4 py-2 text-xs font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
            Save Tiers
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {tiersDraft.map((t, idx) => (
            <div key={t.id} className="rounded-2xl border p-4 space-y-2.5" style={{ borderColor: 'var(--adm-border)', backgroundColor: 'var(--adm-surface-alt)' }}>
              <input value={t.name} onChange={(e) => setTiersDraft(tiersDraft.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} className="w-full rounded-lg border bg-transparent px-2.5 py-1.5 font-semibold" style={{ borderColor: 'var(--adm-border-strong)' }} />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={t.minPoints} onChange={(e) => setTiersDraft(tiersDraft.map((x, i) => (i === idx ? { ...x, minPoints: Number(e.target.value) } : x)))} className="rounded-lg border bg-transparent px-2.5 py-1 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
                <input type="number" step="0.1" value={t.multiplier} onChange={(e) => setTiersDraft(tiersDraft.map((x, i) => (i === idx ? { ...x, multiplier: Number(e.target.value) } : x)))} className="rounded-lg border bg-transparent px-2.5 py-1 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
              </div>
              <textarea rows={2} value={t.perks} onChange={(e) => setTiersDraft(tiersDraft.map((x, i) => (i === idx ? { ...x, perks: e.target.value } : x)))} className="w-full rounded-lg border bg-transparent px-2.5 py-1.5" style={{ borderColor: 'var(--adm-border-strong)' }} />
            </div>
          ))}
        </div>
      </AdmCard>
    );
  }

  if (mode === 'featured') {
    return (
      <AdmCard>
        <h3 className="text-sm font-semibold mb-3">Featured Chef Signature Dishes</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {dishes.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-2 rounded-xl border p-2.5" style={{ borderColor: 'var(--adm-border)', backgroundColor: 'var(--adm-surface-alt)' }}>
              <div className="flex items-center gap-2.5 min-w-0">
                <img src={d.imageUrl} alt={d.name} className="h-9 w-9 rounded-full object-cover shrink-0" />
                <span className="truncate font-medium">{d.name}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleFeatured(d)}
                className="p-1.5 rounded-full cursor-pointer"
                style={{ color: d.chefSpecial ? 'var(--adm-warn)' : 'var(--adm-text-muted)' }}
                aria-label={`Toggle featured ${d.name}`}
              >
                <Star className="h-4 w-4" fill={d.chefSpecial ? 'currentColor' : 'none'} />
              </button>
            </div>
          ))}
        </div>
      </AdmCard>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <AdmCard className="lg:col-span-5">
        <h3 className="text-sm font-semibold mb-3">Launch Marketing Campaign</h3>
        <form onSubmit={createCampaign} className="space-y-3 text-xs">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Campaign Name" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <div className="grid grid-cols-2 gap-2">
            <select value={channel} onChange={(e) => setChannel(e.target.value as MarketingCampaign['channel'])} className="rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
              <option value="email">Email</option>
              <option value="sms">SMS</option>
              <option value="banner">Banner</option>
              <option value="social">Social</option>
            </select>
            <input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Audience" className="rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          </div>
          <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject / Headline" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <div className="grid grid-cols-2 gap-2">
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-xl border bg-transparent px-3 py-2 font-mono" style={{ borderColor: 'var(--adm-border-strong)' }} />
          </div>
          <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="Optional Coupon Code" className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono uppercase" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <button type="submit" className="w-full rounded-xl py-2.5 font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
            Schedule Campaign
          </button>
        </form>
      </AdmCard>
      <AdmCard className="lg:col-span-7 space-y-3">
        <h3 className="text-sm font-semibold">Campaign Pipeline ({campaigns.length})</h3>
        <div className="space-y-2.5 text-xs">
          {campaigns.map((c) => (
            <div key={c.id} className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--adm-border)', backgroundColor: 'var(--adm-surface-alt)' }}>
              <div>
                <div className="font-semibold">{c.name} <span className="font-mono text-[10px] uppercase ml-1" style={{ color: 'var(--adm-accent)' }}>{c.channel}</span></div>
                <div style={{ color: 'var(--adm-text-muted)' }}>{c.subject} · {c.startDate} → {c.endDate}</div>
              </div>
              <select
                value={c.status}
                onChange={(e) => setCampaignStatus(c.id, e.target.value as MarketingCampaign['status'])}
                className="rounded-lg border px-2.5 py-1 cursor-pointer"
                style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="active">Active</option>
                <option value="ended">Ended</option>
              </select>
            </div>
          ))}
        </div>
      </AdmCard>
    </div>
  );
}
