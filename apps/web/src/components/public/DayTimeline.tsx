import React from 'react';

interface TimelineEntry {
  time?: string;
  timeLabel?: string;
  title: string;
  description: string;
}

export function DayTimeline({
  eyebrow = 'A Day at Hanthana',
  headlinePrimary = 'From first mist',
  headlineMuted = 'to starlight',
  backgroundImage = '/images/seed/outside-ridge.webp',
  entries,
}: {
  eyebrow?: string;
  headlinePrimary?: string;
  headlineMuted?: string;
  backgroundImage?: string;
  entries: TimelineEntry[];
}) {
  return (
    <section
      className="relative py-20 sm:py-28"
      style={{
        backgroundImage: `linear-gradient(rgba(27,43,34,0.65), rgba(27,43,34,0.65)), url(${backgroundImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="container-narrow">
        <div className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-8 shadow-2xl sm:p-12 lg:p-16">
          <div className="han-blur-stagger mx-auto max-w-xl text-center">
            <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">{eyebrow}</p>
            <h2 className="han-word-reveal text-display-h2 mt-3">
              {headlinePrimary}{' '}
              <span className="text-[var(--ink-muted)]">{headlineMuted}</span>
            </h2>
          </div>

          <div className="han-timeline-list relative mt-12">
            {/* Central spine track + GSAP scroll-drawn fill (Atheria atheria-timeline.js) */}
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-3 w-px bg-[var(--border-subtle)]/50 md:left-1/2"
            >
              <div className="han-timeline-spine-fill h-full w-full bg-[var(--accent-primary)]" />
            </div>

            <div className="space-y-8">
              {entries.map((item, idx) => {
                const label = item.time || item.timeLabel || '';
                const isEven = idx % 2 === 0;
                return (
                <div
                  key={`${label}-${item.title}`}
                  className={`relative grid gap-4 pl-10 md:grid-cols-2 md:gap-12 md:pl-0 ${
                    isEven ? '' : 'md:[&>*:first-child]:order-2'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="han-scale-pop absolute top-2 left-[7px] h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)] ring-4 ring-[var(--surface-canvas)] md:left-1/2 md:-translate-x-1/2"
                  />
                  <div
                    className={`${isEven ? 'han-slide-left md:text-right' : 'han-slide-right md:text-left'}`}
                  >
                    <p className="text-eyebrow text-[var(--accent-primary)]">{label}</p>
                    <h3 className="font-display mt-1 text-2xl font-normal">{item.title}</h3>
                  </div>
                  <div
                    className={`${isEven ? 'han-slide-right' : 'han-slide-left'} border-b border-[var(--border-subtle)] pb-6 md:border-b-0 md:pb-0`}
                  >
                    <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                      {item.description}
                    </p>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
