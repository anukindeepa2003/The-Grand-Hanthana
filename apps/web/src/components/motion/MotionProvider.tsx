'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function splitWordsInPlace(root: HTMLElement): HTMLElement[] {
  if (root.dataset.hanSplitDone === 'true') {
    return Array.from(root.querySelectorAll<HTMLElement>('.han-word'));
  }

  const textNodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (
      node.nodeValue &&
      /\S/.test(node.nodeValue) &&
      !(node.parentElement && node.parentElement.closest('svg, .han-word'))
    ) {
      textNodes.push(node as Text);
    }
  }

  const spans: HTMLElement[] = [];
  for (const textNode of textNodes) {
    const frag = document.createDocumentFragment();
    const parts = (textNode.nodeValue || '').split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        frag.appendChild(document.createTextNode(part));
        continue;
      }
      const span = document.createElement('span');
      span.className = 'han-word';
      span.textContent = part;
      frag.appendChild(span);
      spans.push(span);
    }
    textNode.parentNode?.replaceChild(frag, textNode);
  }

  root.dataset.hanSplitDone = 'true';
  return spans;
}

function isNearTopViewport(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.top < window.innerHeight * 0.88;
}

export function MotionProvider() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    ScrollTrigger.config({ ignoreMobileResize: true });

    let ctx: gsap.Context | null = null;
    const raf = requestAnimationFrame(() => {
      ctx = gsap.context(() => {
        // 1. Word-by-word blur + lift reveal (Atheria ath-text-reveal / ath-line-reveal)
        document.querySelectorAll<HTMLElement>('.han-word-reveal').forEach((el) => {
          const words = splitWordsInPlace(el);
          if (!words.length) return;
          const aboveFold = isNearTopViewport(el);
          gsap.fromTo(
            words,
            { opacity: 0, y: 24, filter: 'blur(10px)' },
            {
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              duration: 0.9,
              stagger: 0.042,
              ease: 'power3.out',
              clearProps: 'filter,transform,willChange',
              ...(aboveFold
                ? { delay: 0.08 }
                : {
                    scrollTrigger: {
                      trigger: el,
                      start: 'top 88%',
                      once: true,
                    },
                  }),
            },
          );
        });

        // 2. Single-block Blur-In (Atheria ath-blur-in)
        document.querySelectorAll<HTMLElement>('.han-blur-in').forEach((el) => {
          const aboveFold = isNearTopViewport(el);
          gsap.fromTo(
            el,
            { opacity: 0, y: 26, filter: 'blur(16px)' },
            {
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              duration: 1.05,
              ease: 'power2.out',
              clearProps: 'filter,transform,willChange',
              ...(aboveFold
                ? { delay: 0.14 }
                : {
                    scrollTrigger: {
                      trigger: el,
                      start: 'top 86%',
                      once: true,
                    },
                  }),
            },
          );
        });

        // 3. Staggered Blur-In Groups (Atheria ath-blur-stagger)
        document.querySelectorAll<HTMLElement>('.han-blur-stagger').forEach((group) => {
          const explicit = group.querySelectorAll<HTMLElement>('.han-blur-item');
          const targets =
            explicit.length > 0
              ? Array.from(explicit)
              : Array.from(group.children).filter(
                  (n): n is HTMLElement => n.nodeType === 1,
                );
          if (!targets.length) return;
          const aboveFold = isNearTopViewport(group);
          gsap.fromTo(
            targets,
            { opacity: 0, y: 26, filter: 'blur(16px)' },
            {
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              duration: 1.0,
              stagger: 0.1,
              ease: 'power2.out',
              clearProps: 'filter,transform,willChange',
              ...(aboveFold
                ? { delay: 0.12 }
                : {
                    scrollTrigger: {
                      trigger: group,
                      start: 'top 86%',
                      once: true,
                    },
                  }),
            },
          );
        });

        // 4. Image Scale-Down Editorial Reveal (Atheria ath-image-reveal)
        document.querySelectorAll<HTMLElement>('.han-image-reveal').forEach((wrap) => {
          const img = wrap.querySelector<HTMLElement>('img');
          if (!img) return;
          const aboveFold = isNearTopViewport(wrap);
          gsap.fromTo(
            img,
            { scale: 1.09, opacity: 0.25 },
            {
              scale: 1,
              opacity: 1,
              duration: 1.25,
              ease: 'power3.out',
              clearProps: 'transform,opacity,willChange',
              ...(aboveFold
                ? { delay: 0.1 }
                : {
                    scrollTrigger: {
                      trigger: wrap,
                      start: 'top 88%',
                      once: true,
                    },
                  }),
            },
          );
        });

        // 5. Card / Row Stagger Reveal (Atheria ath-stagger)
        document.querySelectorAll<HTMLElement>('.han-stagger').forEach((group) => {
          const targets = Array.from(group.children).filter(
            (n): n is HTMLElement => n.nodeType === 1,
          );
          if (!targets.length) return;
          gsap.fromTo(
            targets,
            { opacity: 0, y: 28 },
            {
              opacity: 1,
              y: 0,
              duration: 0.85,
              stagger: 0.085,
              ease: 'power3.out',
              clearProps: 'transform,opacity,willChange',
              scrollTrigger: {
                trigger: group,
                start: 'top 88%',
                once: true,
              },
            },
          );
        });

        // 6. Alternating Slide Reveals + Dot Scale-Pop (Timeline)
        document.querySelectorAll<HTMLElement>('.han-slide-left').forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, x: -30 },
            {
              opacity: 1,
              x: 0,
              duration: 0.85,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: el, start: 'top 88%', once: true },
            },
          );
        });

        document.querySelectorAll<HTMLElement>('.han-slide-right').forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, x: 30 },
            {
              opacity: 1,
              x: 0,
              duration: 0.85,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: el, start: 'top 88%', once: true },
            },
          );
        });

        document.querySelectorAll<HTMLElement>('.han-scale-pop').forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, scale: 0 },
            {
              opacity: 1,
              scale: 1,
              duration: 0.55,
              ease: 'back.out(2.2)',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: el, start: 'top 86%', once: true },
            },
          );
        });

        // 7. Scrubbed Timeline Spine Fill (Atheria atheria-timeline.js)
        document.querySelectorAll<HTMLElement>('.han-timeline-list').forEach((list) => {
          const fill = list.querySelector<HTMLElement>('.han-timeline-spine-fill');
          if (!fill) return;
          gsap.fromTo(
            fill,
            { scaleY: 0, transformOrigin: 'top center' },
            {
              scaleY: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: list,
                start: 'top 76%',
                end: 'bottom 76%',
                scrub: 0.5,
              },
            },
          );
        });

        // 8. Dark Footer Staggered Reveal + Scroll-Scrubbed Brand Wordmark
        document.querySelectorAll<HTMLElement>('.han-footer-reveal').forEach((footer) => {
          const items = footer.querySelectorAll<HTMLElement>('.han-footer-item');
          if (items.length) {
            gsap.fromTo(
              items,
              { opacity: 0, y: 26 },
              {
                opacity: 1,
                y: 0,
                duration: 0.85,
                stagger: 0.08,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                  trigger: footer,
                  start: 'top 92%',
                  once: true,
                },
              },
            );
          }

          const wordmarkWrap = footer.querySelector<HTMLElement>('.han-footer-wordmark-wrap');
          const words = footer.querySelectorAll<HTMLElement>('.han-footer-word');
          if (wordmarkWrap && words.length) {
            gsap.fromTo(
              words,
              { yPercent: 95, opacity: 0.05, filter: 'blur(8px)' },
              {
                yPercent: 0,
                opacity: 1,
                filter: 'blur(0px)',
                stagger: 0.09,
                ease: 'power3.out',
                scrollTrigger: {
                  trigger: wordmarkWrap,
                  start: 'top 98%',
                  end: 'bottom 92%',
                  scrub: 0.65,
                },
              },
            );
          }
        });
      });

      ScrollTrigger.refresh();
    });

    const onLayoutSettled = () => ScrollTrigger.refresh();
    const onIntroComplete = () => {
      const heroWords = Array.from(
        document.querySelectorAll<HTMLElement>('.han-word-reveal .han-word'),
      ).filter((el) => isNearTopViewport(el));
      if (heroWords.length) {
        gsap.fromTo(
          heroWords,
          { opacity: 0, y: 20, filter: 'blur(8px)' },
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.8,
            stagger: 0.036,
            ease: 'power3.out',
            clearProps: 'filter,transform,willChange',
          },
        );
      }
      ScrollTrigger.refresh();
    };
    window.addEventListener('hanthana:layout-settled', onLayoutSettled);
    window.addEventListener('hanthana:intro-complete', onIntroComplete);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('hanthana:layout-settled', onLayoutSettled);
      window.removeEventListener('hanthana:intro-complete', onIntroComplete);
      ctx?.revert();
    };
  }, [pathname]);

  return null;
}
