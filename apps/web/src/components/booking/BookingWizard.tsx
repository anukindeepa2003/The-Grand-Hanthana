'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES, addDays, diffNights, getTodayInTimezone } from '@hanthana/shared';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { getClientApiBase, getRoomImageSrc } from '@/lib/api';
import type {
  BookingQuote,
  CalendarAvailabilityResponse,
  ExtraServiceDto,
  MealPlanDto,
  PublicRoomCategory,
  PublicSiteSettings,
} from '@/lib/types';
import { PortalModal } from '@/components/ui/PortalModal';
import { OtaToggleCard } from '@/components/public/OtaToggleCard';
import { countContinuouslyFreeUnitsByCategory } from './availability-math';
import { DualMonthCalendar } from './DualMonthCalendar';
import { StickyQuoteSummary } from './StickyQuoteSummary';
import { FallbackBookingCard } from './FallbackBookingCard';
import { BookingConfirmation, type BookingConfirmationData } from './BookingConfirmation';

interface InitialBookingParams {
  room?: string;
  checkIn?: string;
  checkOut?: string;
  adults?: number;
  children?: number;
  infants?: number;
}

interface SelectedExtraState {
  quantity: number;
  isReturnTrip: boolean;
  scheduledDate: string;
  notes: string;
}

const STEPS = [
  '1. Dates & guests',
  '2. Rooms & meals',
  '3. Extras',
  '4. Your details',
];

export function BookingWizard({
  settings,
  rooms,
  mealPlans,
  extras,
  bookingTermsMarkdown,
  initialParams,
}: {
  settings: PublicSiteSettings;
  rooms: PublicRoomCategory[];
  mealPlans: MealPlanDto[];
  extras: ExtraServiceDto[];
  bookingTermsMarkdown: string;
  initialParams?: InitialBookingParams;
}) {
  const formLoadedAt = useRef(Date.now());
  const today = getTodayInTimezone(settings.timezone).date;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [checkIn, setCheckIn] = useState(initialParams?.checkIn || '');
  const [checkOut, setCheckOut] = useState(initialParams?.checkOut || '');
  const [adults, setAdults] = useState(Math.max(1, initialParams?.adults || 2));
  const [childrenCount, setChildrenCount] = useState(Math.max(0, initialParams?.children || 0));
  const [infants, setInfants] = useState(Math.max(0, initialParams?.infants || 0));
  const [countryCode, setCountryCode] = useState('GB');

  // Pre-selected room from ?room=<slug>
  const [roomQuantities, setRoomQuantities] = useState<Record<string, number>>(() => {
    if (!initialParams?.room) return {};
    const matched = rooms.find((r) => r.slug === initialParams.room);
    return matched ? { [matched.id]: 1 } : {};
  });

  const [mealPlanCode, setMealPlanCode] = useState<string>('');
  const [selectedExtras, setSelectedExtras] = useState<Record<string, SelectedExtraState>>({});
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);

  // Step 4 Guest Details
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('+44 ');
  const [arrivalTimeNote, setArrivalTimeNote] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  // Live API state
  const [availability, setAvailability] = useState<CalendarAvailabilityResponse | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [quote, setQuote] = useState<BookingQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingConfirmationData | null>(null);

  // Auto-prefill WhatsApp dial code when country changes
  const handleCountryChange = (nextCode: string) => {
    setCountryCode(nextCode);
    const country = COUNTRIES.find((c) => c.code === nextCode);
    if (country) {
      setWhatsappNumber((prev) => {
        const trimmed = prev.trim();
        if (!trimmed || /^\+\d{1,4}\s*$/.test(trimmed)) {
          return `${country.dialCode} `;
        }
        return prev;
      });
    }
  };

  // Fetch 120-day live availability calendar on mount
  useEffect(() => {
    if (!settings.directBookingEnabled) return;
    let cancelled = false;
    setAvailabilityLoading(true);
    const from = today;
    const to = addDays(today, 120);
    fetch(`${getClientApiBase()}/availability/calendar?from=${from}&to=${to}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CalendarAvailabilityResponse | null) => {
        if (!cancelled && data) setAvailability(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setAvailabilityLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [today, settings.directBookingEnabled]);

  const isResident = settings.enableResidentTier && countryCode === 'LK';
  const totalPayingGuests = adults + childrenCount;

  const selectedRoomEntries = useMemo(
    () =>
      Object.entries(roomQuantities)
        .filter(([, qty]) => qty > 0)
        .map(([roomCategoryId, quantity]) => ({ roomCategoryId, quantity })),
    [roomQuantities],
  );

  const selectedCapacity = useMemo(() => {
    return selectedRoomEntries.reduce((sum, entry) => {
      const cat = rooms.find((r) => r.id === entry.roomCategoryId);
      if (!cat) return sum;
      const cap = isResident ? cat.localMaxGuests : cat.intlMaxGuests;
      return sum + cap * entry.quantity;
    }, 0);
  }, [selectedRoomEntries, rooms, isResident]);

  const capacitySufficient =
    selectedRoomEntries.length > 0 && selectedCapacity >= totalPayingGuests;

  // Fetch live server-side quote whenever Step >= 2 and selection is valid
  useEffect(() => {
    if (!settings.directBookingEnabled) return;
    if (!checkIn || !checkOut || checkOut <= checkIn || !capacitySufficient) {
      setQuote(null);
      return;
    }

    let cancelled = false;
    setQuoteLoading(true);
    setPromoError(null);

    const extrasPayload = Object.entries(selectedExtras)
      .filter(([, st]) => st.quantity > 0)
      .map(([extraServiceId, st]) => ({
        extraServiceId,
        quantity: st.quantity,
        isReturnTrip: st.isReturnTrip,
        scheduledDate: st.scheduledDate || undefined,
        notes: st.notes || undefined,
      }));

    fetch(`${getClientApiBase()}/bookings/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        checkInDate: checkIn,
        checkOutDate: checkOut,
        adults,
        children: childrenCount,
        infants,
        countryCode,
        rooms: selectedRoomEntries,
        mealPlanCode: mealPlanCode || undefined,
        extras: extrasPayload,
        promoCode: appliedPromo || undefined,
      }),
    })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body.message || 'Unable to calculate quote');
        }
        return body as BookingQuote;
      })
      .then((q) => {
        if (!cancelled) setQuote(q);
      })
      .catch((err: Error) => {
        if (!cancelled) {
          if (appliedPromo) {
            setPromoError(err.message);
            setAppliedPromo('');
          }
          setQuote(null);
        }
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    settings.directBookingEnabled,
    checkIn,
    checkOut,
    adults,
    childrenCount,
    infants,
    countryCode,
    selectedRoomEntries,
    capacitySufficient,
    mealPlanCode,
    selectedExtras,
    appliedPromo,
  ]);

  if (!settings.directBookingEnabled) {
    const initialRoom = initialParams?.room
      ? rooms.find((r) => r.slug === initialParams.room)
      : undefined;
    return (
      <FallbackBookingCard
        settings={settings}
        checkIn={checkIn}
        checkOut={checkOut}
        adults={adults}
        childrenCount={childrenCount}
        roomBookingComUrl={initialRoom?.bookingComUrl}
      />
    );
  }

  if (confirmation) {
    return <BookingConfirmation data={confirmation} />;
  }

  const nights = checkIn && checkOut && checkOut > checkIn ? diffNights(checkIn, checkOut) : 0;

  const canAdvanceStep1 = Boolean(checkIn && checkOut && nights >= settings.minNights && countryCode);

  const handleNext = () => {
    setStepError(null);
    if (step === 1) {
      if (!checkIn || !checkOut) {
        setStepError('Choose your check-in and check-out dates to continue.');
        return;
      }
      if (nights < settings.minNights) {
        setStepError(`Minimum stay is ${settings.minNights} night(s).`);
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!capacitySufficient) {
        setStepError(`Select rooms covering at least ${totalPayingGuests} guest(s).`);
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      setStep(4);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setStepError(null);
    if (!acceptedTerms) {
      setStepError('Please read and accept the Booking Terms & Conditions.');
      return;
    }

    setSubmitting(true);
    try {
      const extrasPayload = Object.entries(selectedExtras)
        .filter(([, st]) => st.quantity > 0)
        .map(([extraServiceId, st]) => ({
          extraServiceId,
          quantity: st.quantity,
          isReturnTrip: st.isReturnTrip,
          scheduledDate: st.scheduledDate || undefined,
          notes: st.notes || undefined,
        }));

      const res = await fetch(`${getClientApiBase()}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkInDate: checkIn,
          checkOutDate: checkOut,
          adults,
          children: childrenCount,
          infants,
          countryCode,
          rooms: selectedRoomEntries,
          mealPlanCode: mealPlanCode || undefined,
          extras: extrasPayload,
          promoCode: appliedPromo || undefined,
          fullName,
          email,
          whatsappNumber,
          arrivalTimeNote: arrivalTimeNote || undefined,
          specialRequests: specialRequests || undefined,
          acceptedTerms: true,
          honeypot,
          formFillMs: Math.max(2500, Date.now() - formLoadedAt.current),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message || 'Could not create booking request. Please try again.');
      }
      const totalFormatted = quote
        ? quote.displayCurrency === 'LKR'
          ? `LKR ${Math.round(quote.totalAmount).toLocaleString('en-US')}`
          : `$${quote.totalAmount.toLocaleString('en-US')}`
        : '';
      setConfirmation({
        bookingRef: body.bookingRef,
        guestStatusToken: body.guestStatusToken,
        statusUrl: body.statusUrl,
        holdExpiresAt: body.holdExpiresAt,
        guestWhatsappLink: body.guestWhatsappLink ?? null,
        totalFormatted,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        nights,
      });
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Booking submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const frequentCountries = COUNTRIES.filter((c) => c.frequent);
  const otherCountries = COUNTRIES.filter((c) => !c.frequent);

  return (
    <div className="space-y-8 pb-24 lg:pb-0">
      {/* Stepper Header */}
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEPS.map((label, idx) => {
          const num = (idx + 1) as 1 | 2 | 3 | 4;
          const active = step === num;
          const completed = step > num;
          return (
            <li key={label}>
              <button
                type="button"
                disabled={num > step}
                onClick={() => num < step && setStep(num)}
                className={`w-full rounded-full px-4 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                    : completed
                      ? 'bg-[var(--surface-tint)] text-[var(--surface-inverse)]'
                      : 'border border-[var(--border-subtle)] text-[var(--ink-muted)] opacity-60'
                }`}
              >
                {label}
              </button>
            </li>
          );
        })}
      </ol>

      {stepError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[14px] border border-[var(--status-unavailable)]/30 bg-[var(--status-unavailable)]/10 px-4 py-3 text-sm text-[var(--status-unavailable)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{stepError}</span>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className={step === 1 ? 'lg:col-span-12' : 'lg:col-span-8'}>
          {/* STEP 1: DATES, GUESTS & COUNTRY */}
          {step === 1 && (
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="space-y-5 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 lg:col-span-5">
                <h2 className="font-display text-2xl">Guests &amp; Origin</h2>

                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    Country of residence *
                  </span>
                  <select
                    aria-label="Country of residence"
                    value={countryCode}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  >
                    <optgroup label="Frequent Origins">
                      {frequentCountries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.dialCode})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="All Countries">
                      {otherCountries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.dialCode})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  {settings.enableResidentTier && (
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {isResident
                        ? 'Sri Lankan Resident LKR rates active (Room Only base + flexible meal plans).'
                        : 'International USD rates active (Bed & Breakfast included where applicable).'}
                    </p>
                  )}
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      Adults *
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={adults}
                      onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 text-sm font-semibold"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      Children ({settings.freeChildMaxAge + 1}–{settings.childMealDiscountMaxAge})
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={childrenCount}
                      onChange={(e) => setChildrenCount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 text-sm font-semibold"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      Infants (0–{settings.freeChildMaxAge})
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={6}
                      value={infants}
                      onChange={(e) => setInfants(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 text-sm font-semibold"
                    />
                  </label>
                </div>

                <div className="rounded-[12px] bg-[var(--surface-canvas)] p-3.5 text-xs text-[var(--ink-muted)]">
                  <p>
                    <strong className="text-[var(--surface-inverse)]">Selected Stay:</strong>{' '}
                    {checkIn && checkOut
                      ? `${checkIn} → ${checkOut} (${nights} night${nights !== 1 ? 's' : ''})`
                      : 'Pick check-in & check-out on the calendar'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={!canAdvanceStep1}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-45"
                >
                  Choose Rooms <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="lg:col-span-7">
                <DualMonthCalendar
                  availability={availability}
                  loading={availabilityLoading}
                  checkIn={checkIn}
                  checkOut={checkOut}
                  maxNights={settings.maxNights}
                  onSelectRange={(ci, co) => {
                    setCheckIn(ci);
                    setCheckOut(co);
                    setStepError(null);
                  }}
                />
              </div>
            </div>
          )}

          {/* STEP 2: ROOMS & MEAL PLAN (+ OPTIONAL USER OTA TOGGLE) */}
          {step === 2 && (
            <div className="space-y-6">
              {!capacitySufficient && (
                <div className="rounded-[14px] border border-[var(--status-partial)]/40 bg-[var(--status-partial)]/10 px-4 py-3 text-sm text-[var(--surface-inverse)]">
                  You need room capacity for <strong>{totalPayingGuests}</strong> guest(s) (currently
                  selected capacity: <strong>{selectedCapacity}</strong>). Add a room or choose a
                  larger suite to continue.
                </div>
              )}

              <div className="space-y-4">
                {rooms.map((room, idx) => {
                  const freeUnits =
                    availability && checkIn && checkOut
                      ? countContinuouslyFreeUnitsByCategory(
                          availability.units,
                          room.id,
                          checkIn,
                          checkOut,
                        )
                      : room.activeUnitCount;
                  const qty = roomQuantities[room.id] || 0;
                  const maxGuests = isResident ? room.localMaxGuests : room.intlMaxGuests;
                  const rateLabel = isResident
                    ? `LKR ${room.localBaseRateLkr.toLocaleString('en-US')}`
                    : `$${room.intlBaseRateUsd.toLocaleString('en-US')}`;

                  return (
                    <div
                      key={room.id}
                      className={`space-y-3 rounded-[18px] border p-4 transition sm:p-5 ${
                        qty > 0
                          ? 'border-[var(--accent-primary)] bg-[var(--surface-raised)] shadow-sm'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-raised)]'
                      }`}
                    >
                      <div className="grid gap-4 sm:grid-cols-12 sm:items-center">
                        <img
                          src={getRoomImageSrc(room, idx)}
                          alt={room.name}
                          className="h-32 w-full rounded-[12px] object-cover sm:col-span-4"
                        />
                        <div className="space-y-1.5 sm:col-span-5">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-[10px] font-semibold uppercase">
                              {room.badgeLabel}
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                freeUnits > 0
                                  ? 'text-[var(--status-available)]'
                                  : 'text-[var(--status-unavailable)]'
                              }`}
                            >
                              {freeUnits > 0
                                ? `${freeUnits} unit${freeUnits !== 1 ? 's' : ''} free`
                                : 'Unavailable for dates'}
                            </span>
                          </div>
                          <h3 className="font-display text-2xl">{room.name}</h3>
                          <p className="text-xs text-[var(--ink-muted)]">
                            Up to {maxGuests} guests · {room.sizeSqm} m² · {room.bedConfig}
                          </p>
                          <p className="font-display text-xl text-[var(--surface-inverse)]">
                            {rateLabel}
                            <span className="font-body text-xs text-[var(--ink-muted)]">
                              {' '}
                              / night
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center justify-end gap-2 sm:col-span-3">
                          <button
                            type="button"
                            aria-label={`Remove ${room.name}`}
                            disabled={qty <= 0}
                            onClick={() =>
                              setRoomQuantities((prev) => ({
                                ...prev,
                                [room.id]: Math.max(0, (prev[room.id] || 0) - 1),
                              }))
                            }
                            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-35"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-8 text-center font-semibold">{qty}</span>
                          <button
                            type="button"
                            aria-label={`Add ${room.name}`}
                            disabled={qty >= freeUnits}
                            onClick={() =>
                              setRoomQuantities((prev) => ({
                                ...prev,
                                [room.id]: Math.min(freeUnits, (prev[room.id] || 0) + 1),
                              }))
                            }
                            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-inverse)] text-[var(--surface-canvas)] disabled:opacity-35"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <OtaToggleCard
                        adminEnabled={settings.otaLinksAdminEnabled}
                        roomEnabled={room.otaToggleEnabled}
                        bookingComUrl={room.bookingComUrl}
                        roomName={room.name}
                        checkIn={checkIn}
                        checkOut={checkOut}
                        adults={adults}
                        childrenCount={childrenCount}
                        rooms={Math.max(1, qty)}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Meal Plan Selector */}
              {mealPlans.length > 0 && (
                <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5">
                  <p className="text-eyebrow text-[var(--accent-primary)]">Meal Plan</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {mealPlans.map((mp) => {
                      const active = mealPlanCode === mp.code;
                      const price = isResident
                        ? `LKR ${mp.pricePerAdultPerNightLkr.toLocaleString('en-US')}`
                        : `$${mp.pricePerAdultPerNightUsd}`;
                      return (
                        <button
                          key={mp.id}
                          type="button"
                          onClick={() => setMealPlanCode(active ? '' : mp.code)}
                          className={`rounded-[12px] border p-3.5 text-left transition ${
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-canvas)]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold">{mp.name}</span>
                            <span className="text-xs font-medium text-[var(--ink-muted)]">
                              {price}/adult/night
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--ink-muted)]">{mp.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] px-5 py-3 text-sm font-semibold"
                >
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={!capacitySufficient}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--surface-canvas)] disabled:opacity-45"
                >
                  Optional extras <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: OPTIONAL EXTRAS */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-eyebrow text-[var(--accent-primary)]">Optional Add-ons</p>
                  <h2 className="font-display text-3xl">Enhance your stay</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="link-editorial text-xs"
                >
                  Skip extras &amp; continue
                </button>
              </div>

              <div className="space-y-3">
                {extras.length === 0 && (
                  <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 text-center text-sm text-[var(--ink-muted)]">
                    No optional add-ons are currently configured. You can continue straight to your
                    details.
                  </div>
                )}
                {extras.map((ex) => {
                  const state = selectedExtras[ex.id] || {
                    quantity: 0,
                    isReturnTrip: false,
                    scheduledDate: checkIn,
                    notes: '',
                  };
                  const price = isResident
                    ? `LKR ${ex.priceLkr.toLocaleString('en-US')}`
                    : `$${ex.priceUsd}`;

                  return (
                    <div
                      key={ex.id}
                      className={`rounded-[16px] border bg-[var(--surface-raised)] p-4 transition sm:p-5 ${
                        state.quantity > 0
                          ? 'border-[var(--accent-primary)] shadow-xs'
                          : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="flex items-start gap-4">
                          {ex.image?.storagePath && (
                            <img
                              src={ex.image.storagePath}
                              alt={ex.image.altText || ex.name}
                              className="h-20 w-24 shrink-0 rounded-[12px] object-cover"
                            />
                          )}
                          <div>
                            <span className="text-[10px] font-semibold tracking-wider text-[var(--accent-primary)] uppercase">
                              {ex.category.replace(/_/g, ' ')} · {ex.pricingMode.replace(/_/g, ' ')}
                            </span>
                            <h3 className="font-display text-xl">{ex.name}</h3>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                              {ex.description}
                            </p>
                            <p className="mt-2 text-sm font-semibold text-[var(--surface-inverse)]">
                              {price}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center justify-end gap-2">
                          <button
                            type="button"
                            aria-label={`Remove ${ex.name}`}
                            disabled={state.quantity <= 0}
                            onClick={() =>
                              setSelectedExtras((prev) => ({
                                ...prev,
                                [ex.id]: { ...state, quantity: Math.max(0, state.quantity - 1) },
                              }))
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-35"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-semibold">
                            {state.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Add ${ex.name}`}
                            onClick={() =>
                              setSelectedExtras((prev) => ({
                                ...prev,
                                [ex.id]: { ...state, quantity: state.quantity + 1 },
                              }))
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-inverse)] text-[var(--surface-canvas)]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {state.quantity > 0 && (
                        <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-3">
                          {ex.supportsReturnOption && (
                            <label className="flex items-center gap-2 text-xs font-medium">
                              <input
                                type="checkbox"
                                checked={state.isReturnTrip}
                                onChange={(e) =>
                                  setSelectedExtras((prev) => ({
                                    ...prev,
                                    [ex.id]: { ...state, isReturnTrip: e.target.checked },
                                  }))
                                }
                              />
                              Include return ride (2× one-way fare)
                            </label>
                          )}
                          {ex.requiresNotes && (
                            <input
                              value={state.notes}
                              onChange={(e) =>
                                setSelectedExtras((prev) => ({
                                  ...prev,
                                  [ex.id]: { ...state, notes: e.target.value },
                                }))
                              }
                              placeholder="Enter flight number, train, or pickup address *"
                              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-xs outline-none"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] px-5 py-3 text-sm font-semibold"
                >
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--surface-canvas)]"
                >
                  Your details <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: GUEST DETAILS & SUBMIT */}
          {step === 4 && (
            <form
              onSubmit={handleSubmitBooking}
              className="space-y-5 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 sm:p-8"
            >
              <input
                type="text"
                name="company_website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                className="hidden"
                aria-hidden="true"
              />

              <h2 className="font-display text-3xl">Your Details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    Full Name *
                  </span>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    Email Address *
                  </span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    WhatsApp Number *
                  </span>
                  <input
                    required
                    aria-label="WhatsApp number"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    Estimated Arrival Time
                  </span>
                  <input
                    value={arrivalTimeNote}
                    onChange={(e) => setArrivalTimeNote(e.target.value)}
                    placeholder="e.g., 3:30 PM from Kandy station"
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  Special Requests (Optional)
                </span>
                <textarea
                  rows={3}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Dietary preferences, baby cot, honeymoon setup..."
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none"
                />
              </label>

              <div className="flex items-start gap-3 rounded-[12px] bg-[var(--surface-canvas)] p-4 text-xs">
                <input
                  id="accept-terms"
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4"
                />
                <label htmlFor="accept-terms" className="text-[var(--ink-muted)]">
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => setTermsModalOpen(true)}
                    className="font-semibold text-[var(--surface-inverse)] underline"
                  >
                    Booking Terms &amp; Provisional Hold Policy
                  </button>{' '}
                  ({settings.pendingHoldHours}-hour free hold, $0 charged today).
                </label>
              </div>

              <div className="flex flex-col-reverse justify-between gap-3 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] px-5 py-3.5 text-sm font-semibold"
                >
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-7 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {submitting ? 'Placing hold...' : 'Send Booking Request · $0 today'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Sticky Live Summary Sidebar (Steps 2-4) — stays docked while scrolling rooms & meal plans */}
        {step > 1 && (
          <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
            <StickyQuoteSummary
              checkIn={checkIn}
              checkOut={checkOut}
              adults={adults}
              childrenCount={childrenCount}
              infants={infants}
              countryCode={countryCode}
              checkInTime={settings.checkInTime}
              checkOutTime={settings.checkOutTime}
              holdHours={settings.pendingHoldHours}
              quote={quote}
              quoteLoading={quoteLoading}
              promoInput={promoInput}
              promoError={promoError}
              onPromoInputChange={setPromoInput}
              onApplyPromo={() => setAppliedPromo(promoInput.trim())}
              onEditDates={() => setStep(1)}
            />
          </div>
        )}
      </div>

      {/* Mobile Fixed Sticky Bottom Action Bar */}
      <div className="fixed right-0 bottom-0 left-0 z-40 flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--surface-canvas)]/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="text-xs">
          <p className="font-semibold text-[var(--surface-inverse)]">
            Step {step} of 4 · $0 today
          </p>
          {quote && (
            <p className="text-[var(--ink-muted)]">
              Est.{' '}
              {quote.displayCurrency === 'LKR'
                ? `LKR ${Math.round(quote.totalAmount).toLocaleString('en-US')}`
                : `$${quote.totalAmount.toLocaleString('en-US')}`}
            </p>
          )}
        </div>
        {step < 4 && (
          <button
            type="button"
            onClick={handleNext}
            disabled={(step === 1 && !canAdvanceStep1) || (step === 2 && !capacitySufficient)}
            className="rounded-full bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--surface-canvas)] disabled:opacity-45"
          >
            Continue →
          </button>
        )}
      </div>

      <PortalModal
        open={termsModalOpen}
        onClose={() => setTermsModalOpen(false)}
        title="Booking Terms & Provisional Hold Policy"
      >
        <div className="space-y-4 text-sm leading-relaxed text-[var(--ink-muted)]">
          {bookingTermsMarkdown.split('\n\n').map((p, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {p}
            </p>
          ))}
          <div className="pt-4">
            <button
              type="button"
              onClick={() => {
                setAcceptedTerms(true);
                setTermsModalOpen(false);
              }}
              className="rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-xs font-semibold text-[var(--surface-canvas)]"
            >
              Accept &amp; Close
            </button>
          </div>
        </div>
      </PortalModal>
    </div>
  );
}
