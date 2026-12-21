'use client';

import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { getClientApiBase } from '@/lib/api';

export function RoomEnquiryForm({ roomName }: { roomName: string }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${getClientApiBase()}/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone: phone || undefined,
          subject: `Room Enquiry: ${roomName}`,
          message,
          honeypot,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message || 'Could not send enquiry. Please try again.');
      }
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-[16px] bg-[var(--surface-tint)]/65 p-6 text-center">
        <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--status-available)]" />
        <p className="font-display mt-3 text-xl">Enquiry sent for {roomName}</p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Our Hanthana front desk will reply shortly by email or WhatsApp.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input
        type="text"
        name="website"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <input
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your name *"
          aria-label="Your name"
          className="rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
        />
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address *"
          aria-label="Email address"
          className="rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="WhatsApp / Phone"
          aria-label="WhatsApp or Phone"
          className="rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
        />
      </div>

      <textarea
        required
        rows={3}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={`Ask about dates, views, extra beds, or family setup for ${roomName}...`}
        aria-label="Your question"
        className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
      />

      {error && (
        <p className="text-xs font-medium text-[var(--status-unavailable)]">{error}</p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--surface-inverse)] px-5 py-2.5 text-xs font-semibold tracking-wider text-[var(--surface-canvas)] uppercase transition hover:bg-[var(--accent-primary)] disabled:opacity-55"
        >
          <Send className="h-3.5 w-3.5" />
          {submitting ? 'Sending...' : 'Send Question'}
        </button>
      </div>
    </form>
  );
}
