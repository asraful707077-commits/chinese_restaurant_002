import { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus } from 'lucide-react';
import type { DiningTable, Reservation, RestaurantSettings, UserProfile } from '../../shared/types.ts';
import { apiRequest } from '../lib/api.ts';
import { ASSETS, todayIsoDate } from '../lib/constants.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface ReservationsViewProps {
  settings: RestaurantSettings;
  user: UserProfile | null;
  authToken: string | null;
  onReservationCreated: (res: Reservation) => void;
}

const TIME_SLOTS = [
  '12:00', '12:30', '13:00', '13:30',
  '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00',
];

const ZONES: ('Any' | DiningTable['zone'])[] = [
  'Any', 'Courtyard', 'Main Hall', 'Counter', 'Private Room',
];

export function ReservationsView({
  settings,
  user,
  authToken,
  onReservationCreated,
}: ReservationsViewProps) {
  const [date, setDate] = useState(todayIsoDate());
  const [time, setTime] = useState('19:00');
  const [guests, setGuests] = useState(2);
  const [zone, setZone] = useState<'Any' | DiningTable['zone']>('Courtyard');

  const [availability, setAvailability] = useState<{
    checking: boolean;
    available: boolean;
    availableCount: number;
    alternateZonesAvailable: boolean;
  }>({ checking: false, available: true, availableCount: 0, alternateZonesAvailable: false });

  const [guestName, setGuestName] = useState(user?.name || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [occasion, setOccasion] = useState('Dinner');
  const [specialRequests, setSpecialRequests] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Reservation | null>(null);

  useEffect(() => {
    if (user) {
      if (!guestName) setGuestName(user.name);
      if (!guestEmail) setGuestEmail(user.email);
      if (!guestPhone) setGuestPhone(user.phone);
    }
  }, [user, guestName, guestEmail, guestPhone]);

  useEffect(() => {
    let active = true;
    const check = async () => {
      setAvailability((p) => ({ ...p, checking: true }));
      try {
        const res = await apiRequest<{
          available: boolean;
          availableCount: number;
          alternateZonesAvailable: boolean;
        }>(`/api/tables/availability?date=${encodeURIComponent(date)}&time=${encodeURIComponent(time)}&guests=${guests}&zone=${encodeURIComponent(zone)}`);
        if (active) {
          setAvailability({ checking: false, ...res });
        }
      } catch {
        if (active) setAvailability((p) => ({ ...p, checking: false }));
      }
    };
    check();
    return () => {
      active = false;
    };
  }, [date, time, guests, zone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ reservation: Reservation }>('/api/reservations', {
        method: 'POST',
        token: authToken,
        body: {
          guestName,
          guestEmail,
          guestPhone,
          date,
          time,
          guests,
          zonePreference: zone,
          occasion,
          specialRequests: specialRequests || null,
        },
      });
      setConfirmed(res.reservation);
      onReservationCreated(res.reservation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-28 pb-24">
      <div className="mx-auto max-w-[1380px] px-5 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          {/* Left Editorial Visual Column */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="text-xs tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
                Table Reservations · {settings.address}
              </div>
              <h1 className="font-display text-5xl font-normal leading-[1.05] text-balance mb-4">
                Reserve your place in the courtyard.
              </h1>
              <p className="text-sm leading-relaxed max-w-md mb-8" style={{ color: 'var(--text-secondary)' }}>
                From sunlit morning tea service to candlelit private rooms for ten, tables are assigned directly from our live floor schedule.
              </p>
            </div>

            <div className="relative aspect-[4/3] vessel-frame overflow-hidden" style={{ backgroundColor: 'var(--surface-muted)', boxShadow: 'var(--shadow-soft)' }}>
              <ResilientImage
                src={ASSETS.interiorCourtyard}
                alt="Qingci evening dining room with slatted cedar screens and pine courtyard"
                className="h-full w-full object-cover theme-photo"
              />
            </div>

            <div className="mt-6 pt-5 border-t grid grid-cols-2 gap-4 text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
              <div>
                <div className="font-medium" style={{ color: 'var(--text)' }}>Private Suites</div>
                <div className="mt-1">Celadon Suite (8) · Pine Pavilion (10)</div>
              </div>
              <div>
                <div className="font-medium" style={{ color: 'var(--text)' }}>Concierge Line</div>
                <div className="mt-1 font-mono tabular-nums">{settings.phone}</div>
              </div>
            </div>
          </div>

          {/* Right Live Reservation Form */}
          <div className="lg:col-span-7 rounded-[36px] border p-6 sm:p-10" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', boxShadow: 'var(--shadow-soft)' }}>
            {confirmed ? (
              <div className="py-10 space-y-6">
                <div className="flex items-center gap-3" style={{ color: 'var(--primary)' }}>
                  <CheckCircle2 className="h-9 w-9 shrink-0" strokeWidth={1.6} />
                  <div>
                    <h2 className="font-display text-4xl font-normal" style={{ color: 'var(--text)' }}>
                      Reservation Confirmed
                    </h2>
                    <div className="font-mono text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      Code {confirmed.confirmationCode}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-y" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Date</div>
                    <div className="font-mono text-sm mt-1 tabular-nums">{confirmed.date}</div>
                  </div>
                  <div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Time</div>
                    <div className="font-mono text-sm mt-1 tabular-nums">{confirmed.time}</div>
                  </div>
                  <div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Guests</div>
                    <div className="font-mono text-sm mt-1 tabular-nums">{confirmed.guests} Guests</div>
                  </div>
                  <div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Table</div>
                    <div className="text-sm font-medium mt-1">
                      {confirmed.tableLabel} · {confirmed.zonePreference}
                    </div>
                  </div>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  A confirmation has been recorded for {confirmed.guestName} ({confirmed.guestEmail}). Should you need to modify your seating, please contact {settings.phone}.
                </p>

                <button
                  type="button"
                  onClick={() => setConfirmed(null)}
                  className="rounded-md px-6 py-3 text-sm font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                >
                  Make Another Reservation
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="rounded-md border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300">
                    {error}
                  </div>
                )}

                {/* Date & Party Size */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      min={todayIsoDate()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-md border bg-transparent px-3.5 py-2.5 text-sm font-mono tabular-nums"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                      Party Size
                    </label>
                    <div className="flex items-center justify-between rounded-md border px-3 py-1.5" style={{ borderColor: 'var(--border-strong)' }}>
                      <button
                        type="button"
                        onClick={() => setGuests((g) => Math.max(1, g - 1))}
                        className="flex h-8 w-8 items-center justify-center cursor-pointer"
                        aria-label="Fewer guests"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="font-mono text-sm tabular-nums">
                        {guests} {guests === 1 ? 'Guest' : 'Guests'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setGuests((g) => Math.min(10, g + 1))}
                        className="flex h-8 w-8 items-center justify-center cursor-pointer"
                        aria-label="More guests"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Seating Zone */}
                <div>
                  <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                    Seating Area
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ZONES.map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setZone(z)}
                        className="rounded-md border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors"
                        style={{
                          borderColor: zone === z ? 'var(--primary)' : 'var(--border)',
                          backgroundColor: zone === z ? 'var(--accent-soft)' : 'transparent',
                          color: zone === z ? 'var(--primary)' : 'var(--text-secondary)',
                        }}
                      >
                        {z}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Time Slots */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      Select Time
                    </label>
                    <span className="text-xs font-mono tabular-nums" style={{ color: availability.available ? 'var(--primary)' : 'var(--secondary)' }}>
                      {availability.checking
                        ? 'Checking floor...'
                        : availability.available
                          ? `${availability.availableCount} table${availability.availableCount === 1 ? '' : 's'} available`
                          : availability.alternateZonesAvailable
                            ? 'Booked in area — try Any'
                            : 'Fully booked'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTime(slot)}
                        className="rounded-md border py-2 text-xs font-mono tabular-nums cursor-pointer transition-colors"
                        style={{
                          borderColor: time === slot ? 'var(--cta-bg)' : 'var(--border)',
                          backgroundColor: time === slot ? 'var(--cta-bg)' : 'transparent',
                          color: time === slot ? 'var(--cta-ink)' : 'var(--text)',
                        }}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Guest Details */}
                <div className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Full Name</label>
                    <input
                      required
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Phone</label>
                    <input
                      required
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Email</label>
                    <input
                      required
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Occasion</label>
                    <select
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--text)', backgroundColor: 'var(--surface)' }}
                    >
                      <option value="Dinner">Dinner</option>
                      <option value="Lunch Salon">Lunch Salon</option>
                      <option value="Anniversary">Anniversary</option>
                      <option value="Birthday Dinner">Birthday Dinner</option>
                      <option value="Business Hosting">Business Hosting</option>
                      <option value="Tea Tasting">Tea Tasting</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                    Special Requests or Pre-Orders
                  </label>
                  <textarea
                    rows={2}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Whole lacquered heritage duck, dietary needs, seating preference..."
                    className="w-full rounded-md border bg-transparent px-3 py-2 text-sm resize-none"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !availability.available}
                  className="w-full rounded-md py-3.5 text-sm font-medium cursor-pointer disabled:opacity-45 transition-colors"
                  style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                >
                  {submitting ? 'Reserving Table...' : 'Confirm Reservation'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
