'use client';

import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { getClientApiBase } from '@/lib/api';

export function ContactForm() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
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
          subject: subject || undefined,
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
      <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--status-available)]" />
        <h3 className="font-display mt-4 text-2xl">Thank you for writing to us</h3>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Our team in Hanthana has received your message and will respond shortly.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 shadow-lg sm:p-8"
    >
      {/* Hidden anti-spam honeypot */}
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
            Email *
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
            Phone / WhatsApp
          </span>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+94 71 000 0000"
            className="w-full rounded-[10px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            Subject
          </span>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Airport transfer, dining, group stay..."
            className="w-full rounded-[10px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
          />
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          Message *
        </span>
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-[10px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
        />
      </label>

      {error && (
        <p className="rounded-[10px] bg-[var(--status-unavailable)]/10 px-4 py-2.5 text-sm text-[var(--status-unavailable)]">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
      >
        <Send className="h-4 w-4" />
        {submitting ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  );
}
