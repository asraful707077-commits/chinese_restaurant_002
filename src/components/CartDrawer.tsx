import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Minus, Plus, Tag, Trash2, X } from 'lucide-react';
import type {
  CartItem,
  FulfillmentType,
  Order,
  RestaurantSettings,
  UserProfile,
} from '../../shared/types.ts';
import { apiRequest } from '../lib/api.ts';
import { formatMoney } from '../lib/constants.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: RestaurantSettings;
  user: UserProfile | null;
  authToken: string | null;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onOrderComplete: (order: Order) => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  settings,
  user,
  authToken,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderComplete,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [fulfillment, setFulfillment] = useState<FulfillmentType>('delivery');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number; title: string } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'apple_pay' | 'pay_at_pickup'>('card');
  const [cardLastFour, setCardLastFour] = useState('4242');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const symbol = settings.currencySymbol;
  const subtotal = Number(items.reduce((s, i) => s + i.unitPrice * i.quantity, 0).toFixed(2));
  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const taxAmount = Number((discountedSubtotal * settings.taxRate).toFixed(2));
  const deliveryFee =
    fulfillment === 'delivery' && discountedSubtotal > 0 && discountedSubtotal < settings.freeDeliveryThreshold
      ? settings.deliveryFee
      : 0;
  const totalAmount = Number((discountedSubtotal + taxAmount + deliveryFee).toFixed(2));

  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(user.name);
      if (!customerEmail) setCustomerEmail(user.email);
      if (!customerPhone) setCustomerPhone(user.phone);
      if (!deliveryAddress && user.savedAddresses.length > 0) {
        const a = user.savedAddresses[0];
        setDeliveryAddress(`${a.street}, ${a.city} ${a.postalCode}`);
      }
    }
  }, [user, customerName, customerEmail, customerPhone, deliveryAddress]);

  useEffect(() => {
    if (fulfillment === 'delivery' && paymentMethod === 'pay_at_pickup') {
      setPaymentMethod('card');
    }
  }, [fulfillment, paymentMethod]);

  useEffect(() => {
    if (!open) return;
    if (step === 'confirmed') return;
    if (items.length === 0) setStep('bag');
  }, [open, items.length, step]);

  const handleApplyCoupon = async () => {
    setCouponError(null);
    if (!couponInput.trim()) return;
    try {
      const res = await apiRequest<{
        valid: boolean;
        coupon: { code: string; title: string; discountAmount: number };
      }>('/api/coupons/validate', {
        method: 'POST',
        body: { code: couponInput.trim(), subtotal },
      });
      setAppliedCoupon({
        code: res.coupon.code,
        title: res.coupon.title,
        discountAmount: res.coupon.discountAmount,
      });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Unable to apply coupon.');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ order: Order }>('/api/orders', {
        method: 'POST',
        token: authToken,
        body: {
          customerName,
          customerEmail,
          customerPhone,
          fulfillmentType: fulfillment,
          deliveryAddress: fulfillment === 'delivery' ? deliveryAddress : null,
          notes: notes || null,
          couponCode: appliedCoupon?.code || null,
          paymentMethod,
          cardLastFour: paymentMethod === 'card' ? cardLastFour.replace(/\D/g, '').slice(-4).padStart(4, '0') : undefined,
          items: items.map((i) => ({
            dishId: i.dishId,
            quantity: i.quantity,
            selectedChoiceIds: i.selectedOptions.map((o) => o.choiceId),
            specialInstructions: i.specialInstructions || null,
          })),
        },
      });
      setConfirmedOrder(res.order);
      setStep('confirmed');
      onClearCart();
      setAppliedCoupon(null);
      setCouponInput('');
      onOrderComplete(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order could not be placed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    onClose();
    if (step === 'confirmed') {
      window.setTimeout(() => {
        setStep('bag');
        setConfirmedOrder(null);
      }, 280);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l sm:rounded-l-[36px] overflow-hidden"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b px-6 py-5" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h2 className="font-display text-2xl font-normal">
                  {step === 'bag' ? 'Your Order Bag' : step === 'checkout' ? 'Checkout' : 'Order Confirmed'}
                </h2>
                {step === 'bag' && items.length > 0 && (
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Free delivery over {formatMoney(settings.freeDeliveryThreshold, symbol)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Close bag"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {step === 'confirmed' && confirmedOrder ? (
                <div className="py-6 space-y-6">
                  <div className="flex items-center gap-3" style={{ color: 'var(--primary)' }}>
                    <CheckCircle2 className="h-8 w-8 shrink-0" strokeWidth={1.6} />
                    <div>
                      <div className="font-display text-3xl leading-tight" style={{ color: 'var(--text)' }}>
                        Thank you, {confirmedOrder.customerName.split(' ')[0]}
                      </div>
                      <div className="font-mono text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Order {confirmedOrder.orderNumber} · Ref {confirmedOrder.payment.reference}
                      </div>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    Your {confirmedOrder.fulfillmentType} order has been received by the kitchen.
                    {confirmedOrder.fulfillmentType === 'delivery'
                      ? ` Delivering to ${confirmedOrder.deliveryAddress}.`
                      : ` Prepare for pickup at ${settings.address}.`}
                  </p>

                  <div className="border-t border-b py-4 space-y-2.5" style={{ borderColor: 'var(--border)' }}>
                    {confirmedOrder.items.map((item, idx) => (
                      <div key={`${item.dishId}-${idx}`} className="flex items-baseline justify-between text-sm">
                        <span>
                          {item.quantity}× {item.name}
                        </span>
                        <span className="font-mono text-xs tabular-nums">
                          {formatMoney(item.lineTotal, symbol)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 text-sm font-mono tabular-nums">
                    <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                      <span>Subtotal</span>
                      <span>{formatMoney(confirmedOrder.subtotal, symbol)}</span>
                    </div>
                    {confirmedOrder.discountAmount > 0 && (
                      <div className="flex justify-between" style={{ color: 'var(--primary)' }}>
                        <span>Discount ({confirmedOrder.couponCode})</span>
                        <span>-{formatMoney(confirmedOrder.discountAmount, symbol)}</span>
                      </div>
                    )}
                    <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                      <span>Tax</span>
                      <span>{formatMoney(confirmedOrder.taxAmount, symbol)}</span>
                    </div>
                    {confirmedOrder.deliveryFee > 0 && (
                      <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                        <span>Delivery</span>
                        <span>{formatMoney(confirmedOrder.deliveryFee, symbol)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-3 border-t text-base font-medium" style={{ borderColor: 'var(--border)', color: 'var(--text)' }}>
                      <span>Total</span>
                      <span>{formatMoney(confirmedOrder.totalAmount, symbol)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClose}
                    className="w-full rounded-md py-3 text-sm font-medium cursor-pointer"
                    style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                  >
                    Return to Qingci
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <div className="font-display text-3xl mb-2">Your bag is empty</div>
                  <p className="text-sm max-w-[26ch]" style={{ color: 'var(--text-muted)' }}>
                    Explore our twelve culinary chapters to compose your meal.
                  </p>
                </div>
              ) : step === 'bag' ? (
                <div className="space-y-6">
                  {/* Fulfillment Toggle */}
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-md border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}>
                    {(['delivery', 'pickup'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setFulfillment(type)}
                        className="rounded py-2 text-xs font-medium capitalize cursor-pointer transition-colors"
                        style={{
                          backgroundColor: fulfillment === type ? 'var(--surface-elevated)' : 'transparent',
                          color: fulfillment === type ? 'var(--text)' : 'var(--text-muted)',
                        }}
                      >
                        {type}
                      </button>
                    ))}
                  </div>

                  {/* Line Items */}
                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {items.map((item) => (
                      <div key={item.cartKey} className="flex gap-4 py-4">
                        <div className="h-16 w-20 shrink-0 overflow-hidden" style={{ backgroundColor: 'var(--surface-muted)' }}>
                          <ResilientImage src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-display text-lg leading-tight truncate">{item.name}</div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.cartKey)}
                              className="p-1 cursor-pointer opacity-50 hover:opacity-100"
                              aria-label={`Remove ${item.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {item.selectedOptions.length > 0 && (
                            <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                              {item.selectedOptions.map((o) => o.choiceLabel).join(' · ')}
                            </div>
                          )}
                          {item.specialInstructions && (
                            <div className="text-[11px] italic mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                              Note: {item.specialInstructions}
                            </div>
                          )}
                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="flex items-center border rounded" style={{ borderColor: 'var(--border-strong)' }}>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.cartKey, -1)}
                                className="flex h-7 w-7 items-center justify-center cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-6 text-center font-mono text-xs tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.cartKey, 1)}
                                className="flex h-7 w-7 items-center justify-center cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <span className="font-mono text-xs tabular-nums font-medium">
                              {formatMoney(item.unitPrice * item.quantity, symbol)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Coupon Box */}
                  <div className="pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                    <label className="text-xs font-medium mb-2 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                      <Tag className="h-3.5 w-3.5" />
                      Promotion Code (try CELADON15 or HARVEST10)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Enter code"
                        className="flex-1 rounded-md border bg-transparent px-3 py-2 text-xs font-mono uppercase"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="rounded-md border px-4 py-2 text-xs font-medium cursor-pointer"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                      >
                        Apply
                      </button>
                    </div>
                    {couponError && <p className="text-xs mt-1.5 text-red-600 dark:text-red-400">{couponError}</p>}
                    {appliedCoupon && (
                      <div className="flex items-center justify-between text-xs mt-2" style={{ color: 'var(--primary)' }}>
                        <span>{appliedCoupon.code} applied · {appliedCoupon.title}</span>
                        <button
                          type="button"
                          onClick={() => setAppliedCoupon(null)}
                          className="underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setStep('bag')}
                    className="text-xs underline underline-offset-4 cursor-pointer mb-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    ← Back to bag
                  </button>

                  {error && (
                    <div className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                      {error}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Full Name</label>
                      <input
                        required
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Email</label>
                        <input
                          required
                          type="email"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                        />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Phone</label>
                        <input
                          required
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                        />
                      </div>
                    </div>

                    {fulfillment === 'delivery' && (
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Delivery Address</label>
                        <input
                          required
                          type="text"
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Street address, apt, city, ZIP"
                          className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                        />
                        {user && user.savedAddresses.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-1.5">
                            {user.savedAddresses.map((addr) => (
                              <button
                                key={addr.id}
                                type="button"
                                onClick={() => setDeliveryAddress(`${addr.street}, ${addr.city} ${addr.postalCode}`)}
                                className="text-[11px] underline cursor-pointer"
                                style={{ color: 'var(--primary)' }}
                              >
                                Use {addr.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Payment Method</label>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          fulfillment === 'pickup'
                            ? ([
                                { id: 'card', label: 'Card' },
                                { id: 'apple_pay', label: 'Apple Pay' },
                                { id: 'pay_at_pickup', label: 'At Pickup' },
                              ] as const)
                            : ([
                                { id: 'card', label: 'Card' },
                                { id: 'apple_pay', label: 'Apple Pay' },
                              ] as const)
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPaymentMethod(m.id)}
                            className="rounded-md border py-2 text-xs font-medium cursor-pointer"
                            style={{
                              borderColor: paymentMethod === m.id ? 'var(--primary)' : 'var(--border)',
                              backgroundColor: paymentMethod === m.id ? 'var(--accent-soft)' : 'transparent',
                              color: 'var(--text)',
                            }}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {paymentMethod === 'card' && (
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                          Card Ending Digits (Demo Authorization)
                        </label>
                        <input
                          type="text"
                          maxLength={4}
                          value={cardLastFour}
                          onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          className="w-32 rounded-md border bg-transparent px-3 py-2 text-sm font-mono tabular-nums"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Delivery / Kitchen Notes</label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Gate code, utensils, extra chili oil..."
                        className="w-full rounded-md border bg-transparent px-3 py-2 text-sm resize-none"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                      />
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Footer Totals & CTA */}
            {step !== 'confirmed' && items.length > 0 && (
              <div className="border-t px-6 py-5 space-y-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
                <div className="space-y-1.5 text-xs font-mono tabular-nums">
                  <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                    <span>Subtotal</span>
                    <span>{formatMoney(subtotal, symbol)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between" style={{ color: 'var(--primary)' }}>
                      <span>Discount</span>
                      <span>-{formatMoney(discountAmount, symbol)}</span>
                    </div>
                  )}
                  <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                    <span>Estimated Tax ({(settings.taxRate * 100).toFixed(2)}%)</span>
                    <span>{formatMoney(taxAmount, symbol)}</span>
                  </div>
                  <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                    <span>{fulfillment === 'delivery' ? 'Courier Delivery' : 'Pickup'}</span>
                    <span>{deliveryFee === 0 ? 'Complimentary' : formatMoney(deliveryFee, symbol)}</span>
                  </div>
                  <div className="flex justify-between pt-2.5 border-t text-sm font-medium" style={{ borderColor: 'var(--border)', color: 'var(--text)' }}>
                    <span>Total</span>
                    <span>{formatMoney(totalAmount, symbol)}</span>
                  </div>
                </div>

                {step === 'bag' ? (
                  <button
                    type="button"
                    onClick={() => setStep('checkout')}
                    className="w-full rounded-md py-3.5 text-sm font-medium cursor-pointer transition-colors"
                    style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                  >
                    Proceed to Checkout · {formatMoney(totalAmount, symbol)}
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={submitting}
                    className="w-full rounded-md py-3.5 text-sm font-medium cursor-pointer disabled:opacity-50 transition-colors"
                    style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                  >
                    {submitting ? 'Confirming Order...' : `Place Order · ${formatMoney(totalAmount, symbol)}`}
                  </button>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
