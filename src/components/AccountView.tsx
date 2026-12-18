import { useEffect, useState } from 'react';
import { Heart, LogOut, MapPin, Plus, Trash2 } from 'lucide-react';
import type { Dish, Order, Reservation, UserProfile } from '../../shared/types.ts';
import { apiRequest } from '../lib/api.ts';
import { formatDateTime, formatMoney, statusDisplay } from '../lib/constants.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface AccountViewProps {
  user: UserProfile | null;
  authToken: string | null;
  dishes: Dish[];
  currencySymbol: string;
  onAuthSuccess: (token: string, user: UserProfile) => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onToggleFavorite: (dishId: string) => void;
  onQuickAdd: (dish: Dish) => void;
}

export function AccountView({
  user,
  authToken,
  dishes,
  currencySymbol,
  onAuthSuccess,
  onUserUpdated,
  onLogout,
  onToggleFavorite,
  onQuickAdd,
}: AccountViewProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [section, setSection] = useState<'orders' | 'reservations' | 'favorites' | 'addresses' | 'profile'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('San Francisco, CA');
  const [addrZip, setAddrZip] = useState('');
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (!user || !authToken) return;
    setProfileName(user.name);
    setProfilePhone(user.phone);
    setLoadingData(true);
    Promise.all([
      apiRequest<{ orders: Order[] }>('/api/auth/orders', { token: authToken }),
      apiRequest<{ reservations: Reservation[] }>('/api/auth/reservations', { token: authToken }),
    ])
      .then(([ordRes, resRes]) => {
        setOrders(ordRes.orders);
        setReservations(resRes.reservations);
      })
      .catch(() => {})
      .finally(() => setLoadingData(false));
  }, [user, authToken]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (authTab === 'login') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: { email, password },
        });
        onAuthSuccess(res.token, res.user);
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: { name, email, phone, password },
        });
        onAuthSuccess(res.token, res.user);
      }
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/addresses', {
        method: 'POST',
        token: authToken,
        body: { label: addrLabel, street: addrStreet, city: addrCity, postalCode: addrZip },
      });
      onUserUpdated(res.user);
      setAddrStreet('');
      setAddrZip('');
    } catch {
      // handled silently
    }
  };

  const handleRemoveAddress = async (addressId: string) => {
    if (!authToken) return;
    const res = await apiRequest<{ user: UserProfile }>(`/api/auth/addresses/${addressId}`, {
      method: 'DELETE',
      token: authToken,
    });
    onUserUpdated(res.user);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    const res = await apiRequest<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      token: authToken,
      body: { name: profileName, phone: profilePhone },
    });
    onUserUpdated(res.user);
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2500);
  };

  if (!user) {
    return (
      <div className="pt-28 pb-24">
        <div className="mx-auto max-w-md px-5">
          <div className="text-center mb-8">
            <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
              Guest Profile
            </div>
            <h1 className="font-display text-4xl font-normal">
              {authTab === 'login' ? 'Welcome Back' : 'Create Your Account'}
            </h1>
            <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
              Save favorite dishes, delivery addresses, order receipts, and table bookings.
            </p>
          </div>

          <div className="rounded-[32px] border p-6 sm:p-8" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', boxShadow: 'var(--shadow-soft)' }}>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-md border mb-6" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-alt)' }}>
              {(['login', 'register'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setAuthTab(tab);
                    setAuthError(null);
                  }}
                  className="rounded py-2 text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: authTab === tab ? 'var(--surface-elevated)' : 'transparent',
                    color: authTab === tab ? 'var(--text)' : 'var(--text-muted)',
                  }}
                >
                  {tab === 'login' ? 'Sign In' : 'Register'}
                </button>
              ))}
            </div>

            {authError && (
              <div className="mb-4 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authTab === 'register' && (
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Full Name</label>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-md border bg-transparent px-3 py-2.5 text-sm"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                  />
                </div>
              )}
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Email Address</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border bg-transparent px-3 py-2.5 text-sm"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                />
              </div>
              {authTab === 'register' && (
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Phone (Optional)</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-md border bg-transparent px-3 py-2.5 text-sm"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                  />
                </div>
              )}
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Password</label>
                <input
                  required
                  type="password"
                  minLength={authTab === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authTab === 'register' ? 'Minimum 8 characters' : ''}
                  className="w-full rounded-md border bg-transparent px-3 py-2.5 text-sm"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-md py-3 text-sm font-medium cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
              >
                {authBusy ? 'Please wait...' : authTab === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const favoriteDishes = dishes.filter((d) => user.favoriteDishIds.includes(d.id));

  return (
    <div className="pt-28 pb-24">
      <div className="mx-auto max-w-[1200px] px-5 lg:px-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b" style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="text-xs tracking-wide mb-1" style={{ color: 'var(--text-muted)' }}>
              Member Profile
            </div>
            <h1 className="font-display text-4xl lg:text-5xl font-normal">{user.name}</h1>
            <p className="text-xs font-mono mt-1" style={{ color: 'var(--text-muted)' }}>{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-md border px-4 py-2 text-xs font-medium cursor-pointer self-start sm:self-auto"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        {/* Account Section Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          {(
            [
              { id: 'orders', label: `Orders (${orders.length})` },
              { id: 'reservations', label: `Reservations (${reservations.length})` },
              { id: 'favorites', label: `Favorites (${favoriteDishes.length})` },
              { id: 'addresses', label: `Addresses (${user.savedAddresses.length})` },
              { id: 'profile', label: 'Profile Settings' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className="rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: section === tab.id ? 'var(--cta-bg)' : 'transparent',
                color: section === tab.id ? 'var(--cta-ink)' : 'var(--text-secondary)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="pt-8">
          {loadingData && (section === 'orders' || section === 'reservations') ? (
            <div className="py-16 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              Loading records...
            </div>
          ) : section === 'orders' ? (
            orders.length === 0 ? (
              <div className="py-16 text-center border" style={{ borderColor: 'var(--border)' }}>
                <div className="font-display text-2xl mb-1">No orders yet</div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Your past and active dining orders will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y border-y" style={{ borderColor: 'var(--border)' }}>
                {orders.map((ord) => (
                  <div key={ord.id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                        <span>{ord.orderNumber}</span>
                        <span>·</span>
                        <span>{formatDateTime(ord.createdAt)}</span>
                        <span>·</span>
                        <span>{statusDisplay(ord.fulfillmentType)}</span>
                      </div>
                      <div className="font-display text-xl mt-1">
                        {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                      <span className="font-mono text-sm font-medium tabular-nums">
                        {formatMoney(ord.totalAmount, currencySymbol)}
                      </span>
                      <span className="text-xs font-medium" style={{ color: 'var(--primary)' }}>
                        {statusDisplay(ord.status)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : section === 'reservations' ? (
            reservations.length === 0 ? (
              <div className="py-16 text-center border" style={{ borderColor: 'var(--border)' }}>
                <div className="font-display text-2xl mb-1">No reservations recorded</div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Book a courtyard table to manage your visits here.
                </p>
              </div>
            ) : (
              <div className="divide-y border-y" style={{ borderColor: 'var(--border)' }}>
                {reservations.map((res) => (
                  <div key={res.id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                        {res.confirmationCode} · {res.date} at {res.time}
                      </div>
                      <div className="font-display text-2xl mt-1">
                        {res.guests} Guests · {res.zonePreference}
                        {res.tableLabel ? ` (Table ${res.tableLabel})` : ''}
                      </div>
                    </div>
                    <span className="text-xs font-medium" style={{ color: 'var(--primary)' }}>
                      {statusDisplay(res.status)}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : section === 'favorites' ? (
            favoriteDishes.length === 0 ? (
              <div className="py-16 text-center border" style={{ borderColor: 'var(--border)' }}>
                <div className="font-display text-2xl mb-1">No saved favorites</div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Tap the heart icon on any menu dish to build your personal list.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {favoriteDishes.map((dish) => (
                  <div key={dish.id} className="border overflow-hidden flex flex-col" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
                    <div className="aspect-[4/3] overflow-hidden">
                      <ResilientImage src={dish.imageUrl} alt={dish.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="p-4 flex flex-col gap-3 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-display text-xl">{dish.name}</div>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(dish.id)}
                          className="cursor-pointer"
                          style={{ color: 'var(--primary)' }}
                          aria-label="Remove favorite"
                        >
                          <Heart className="h-4 w-4" fill="currentColor" />
                        </button>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                        <span className="font-mono text-xs tabular-nums">
                          {formatMoney(dish.discountPrice ?? dish.price, currencySymbol)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onQuickAdd(dish)}
                          className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                          style={{ color: 'var(--primary)' }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add to Bag
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : section === 'addresses' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                {user.savedAddresses.length === 0 ? (
                  <div className="py-12 text-center border text-sm" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                    No saved addresses yet.
                  </div>
                ) : (
                  user.savedAddresses.map((addr) => (
                    <div key={addr.id} className="flex items-start justify-between p-5 border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
                      <div className="flex items-start gap-3">
                        <MapPin className="h-4 w-4 mt-0.5 shrink-0" style={{ color: 'var(--primary)' }} />
                        <div>
                          <div className="text-sm font-medium">{addr.label}</div>
                          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                            {addr.street}, {addr.city} {addr.postalCode}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveAddress(addr.id)}
                        className="p-1.5 opacity-60 hover:opacity-100 cursor-pointer"
                        aria-label="Remove address"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddAddress} className="lg:col-span-5 border p-6 space-y-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
                <h3 className="font-display text-2xl mb-2">Add Delivery Address</h3>
                <input
                  required
                  type="text"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (Home, Office)"
                  className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                />
                <input
                  required
                  type="text"
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  placeholder="Street address"
                  className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="text"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    placeholder="City, State"
                    className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                  />
                  <input
                    required
                    type="text"
                    value={addrZip}
                    onChange={(e) => setAddrZip(e.target.value)}
                    placeholder="Postal code"
                    className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-md py-2.5 text-xs font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                >
                  Save Address
                </button>
              </form>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="max-w-md space-y-4">
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Full Name</label>
                <input
                  required
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-md border bg-transparent px-3 py-2.5 text-sm"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Phone Number</label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="w-full rounded-md border bg-transparent px-3 py-2.5 text-sm"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                />
              </div>
              <div className="flex items-center gap-4">
                <button
                  type="submit"
                  className="rounded-md px-6 py-2.5 text-sm font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                >
                  Save Changes
                </button>
                {profileSaved && (
                  <span className="text-xs font-medium" style={{ color: 'var(--primary)' }}>
                    Profile updated
                  </span>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
