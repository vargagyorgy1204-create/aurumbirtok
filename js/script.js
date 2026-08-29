/* ==========================================================================
   Aurum Birtok Ingatlan — vanilla JS
   Hamburger menu, scroll-reveal, FAQ accordion, property carousel.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {

  /* One flag read everywhere motion is scripted (count-up, parallax,
     testimonial crossfade) — the CSS reveal/carousel/accordion system
     already disables itself under this preference on its own. */
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Hamburger menu ---------- */
  const burgerBtn = document.getElementById('burgerBtn');
  const navLinks = document.getElementById('navLinks');

  if (burgerBtn && navLinks) {
    burgerBtn.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('is-open');
      burgerBtn.classList.toggle('is-active', isOpen);
      burgerBtn.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('is-open');
        burgerBtn.classList.remove('is-active');
        burgerBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- Hero stat count-up (15+, 250+) ----------
     Defined ahead of the reveal observer below, which triggers it at the
     same moment a badge starts revealing — so the number counts up while
     the badge is actually fading into view, instead of racing ahead of it. */
  const countData = new Map();

  document.querySelectorAll('.hero__badge-num').forEach(el => {
    const match = el.textContent.match(/^(\d+)(.*)$/);
    if (!match) return;
    const target = parseInt(match[1], 10);
    const suffix = match[2] || '';
    countData.set(el, { target, suffix, done: false });
    if (!prefersReducedMotion) {
      // Start from 0 so the very first paint (before it scrolls into view /
      // before the tween starts) doesn't flash the final number.
      el.textContent = '0' + suffix;
    }
  });

  // Strong ease-out-quart: starts fast, decelerates hard into the landing —
  // more dramatic than the previous expo curve, so the last few numbers
  // visibly "settle" instead of ticking past at a steady clip.
  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  function runCountUp(el) {
    const data = countData.get(el);
    if (!data || data.done) return;
    data.done = true;

    if (prefersReducedMotion) {
      el.textContent = data.target + data.suffix;
      return;
    }

    const duration = 2000; // slow, deliberate — was 1200ms
    const start = performance.now();

    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const value = Math.round(data.target * easeOutQuart(t));
      el.textContent = value + data.suffix;
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Signature heading reveal: word-by-word mask wipe ----------
     Wraps every word of every .reveal--heading element in
     <span class="word-mask"><span class="word">word</span></span> — the
     outer span clips (overflow:hidden), the inner one is what CSS actually
     animates (translateY(110%) -> 0) once the heading's .is-visible class
     lands, via the *same* reveal observer below (the heading keeps its
     plain .reveal/.reveal--heading classes; only the CSS effect differs).
     Skipped entirely under reduced motion, so screen readers only ever see
     the plain, unfragmented heading text — never fall through to the JS
     word-wrap that would fragment it into <span>s for no visual gain. */
  function wrapHeadingWords() {
    const WORD_STEP = 50; // ms between each word — reads like a left-to-right unveil

    document.querySelectorAll('.reveal--heading').forEach(heading => {
      // Guard against ever wrapping the same heading twice — a second pass
      // would nest <span class="word"> inside an already-wrapped word,
      // corrupting both the layout and the animation. wrapHeadingWords()
      // only runs once today, but this makes that a guarantee, not an
      // assumption, if it's ever called again (e.g. from a future resize
      // handler).
      if (heading.dataset.split === 'true') return;
      heading.dataset.split = 'true';

      // The heading's own section-level --delay (e.g. "200ms", set inline in
      // HTML) still applies — it becomes the starting point each word's own
      // stagger counts up from, so headings still land in the same
      // section-wide sequence as before.
      const baseDelay = parseFloat(heading.style.getPropertyValue('--delay')) || 0;

      const frag = document.createDocumentFragment();
      let wordIndex = 0;

      Array.from(heading.childNodes).forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) {
          // Split on whitespace but keep the separators, so normal breakable
          // spaces remain between word-masks (preserves natural reflow).
          node.textContent.split(/(\s+)/).forEach(part => {
            if (part === '') return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
              return;
            }
            const mask = document.createElement('span');
            mask.className = 'word-mask';
            const word = document.createElement('span');
            word.className = 'word';
            word.textContent = part;
            word.style.transitionDelay = (baseDelay + wordIndex * WORD_STEP) + 'ms';
            wordIndex++;
            mask.appendChild(word);
            frag.appendChild(mask);
          });
        } else {
          // <br> (manual line breaks) or anything else — keep as-is.
          frag.appendChild(node.cloneNode(true));
        }
      });

      heading.replaceChildren(frag);
    });
  }

  if (!prefersReducedMotion) {
    wrapHeadingWords();
  }

  /* ---------- Scroll reveal (IntersectionObserver) ---------- */
  const revealEls = document.querySelectorAll('.reveal');

  // Shared by the observer below and by the safety-net fallback further
  // down, so "reveal this element" is defined in exactly one place.
  function revealElement(el) {
    if (el.classList.contains('is-visible')) return;
    el.classList.add('is-visible');
    const numEl = el.querySelector('.hero__badge-num');
    if (numEl) runCountUp(numEl);
  }

  // Per-element safety-net timers: keyed by element, so each one can be
  // cancelled the moment the real observer reveals that element normally.
  // (A single global "reveal everything N seconds after load" timer was
  // tried here before and was a bug, not a safety net — 2s after *load* is
  // nowhere near enough time for a user to actually scroll down a full
  // page, so it fired for every below-the-fold element almost immediately,
  // silently replacing every scroll-triggered reveal with "everything pops
  // in right after load". A fallback must be scoped per element and long
  // enough that it only ever fires for something genuinely stuck — not as
  // a blanket timer racing the user's own scrolling.)
  const FALLBACK_MS = 12000;
  const fallbackTimers = new Map();

  function revealElementAndClearFallback(el) {
    revealElement(el);
    const timer = fallbackTimers.get(el);
    if (timer) {
      clearTimeout(timer);
      fallbackTimers.delete(el);
    }
  }

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        // isIntersecting only ever goes true -> (unobserved). Reveal is
        // strictly one-way: nothing here ever removes is-visible, so once
        // an element has revealed it can never flicker back out on a
        // re-scroll, and unobserving immediately means it can't be
        // re-evaluated (and re-transitioned) by a later layout shift either.
        if (entry.isIntersecting) {
          revealElementAndClearFallback(entry.target);
          observer.unobserve(entry.target);
        }
      });
      // A plain, un-shifted root — triggers only once an element is
      // actually inside the viewport. (Previously used a negative bottom
      // rootMargin to let a section's internal stagger "get a head start"
      // before it was fully in view; reverted for predictability while
      // debugging a reveal that could get stuck — simple and correct beats
      // clever and fragile.)
    }, { threshold: 0.15, rootMargin: '0px 0px 0px 0px' });

    revealEls.forEach(el => {
      revealObserver.observe(el);
      // Last-resort backstop for THIS element only — e.g. an observer edge
      // case, or a container whose overflow/height was unusual at
      // observe-time. 12s gives a real user plenty of time to actually
      // scroll to it first; the timer is cancelled the instant the
      // observer reveals the element for real, so this never fires for
      // the vast majority of elements on an ordinary page visit.
      const timer = setTimeout(() => revealElementAndClearFallback(el), FALLBACK_MS);
      fallbackTimers.set(el, timer);
    });
  } else {
    // Fallback: no IntersectionObserver support
    revealEls.forEach(revealElement);
  }

  /* ---------- Hero background parallax ----------
     Background photo should net out to drifting at ~35% of scroll speed —
     slower than the overlay content (nav/wordmark/badges/CTA), which scrolls
     normally at 100%. Since the image is a normal-flow element to begin with,
     it already moves at 100% on its own; countering 65% of the scroll (i.e.
     translating it back down by 0.65 * scrollY) leaves a net apparent speed
     of 0.35 — the "slower than scroll" depth effect. The offset is capped so
     it can never exceed the image's scale(1.25) buffer (no edge/gap shows),
     and scroll-linked, so it's driven directly (rAF-throttled), never
     CSS-transitioned. */
  const heroBgImg = document.querySelector('.hero__bg-img');
  const heroEl = document.querySelector('.hero');

  if (heroBgImg && heroEl && !prefersReducedMotion) {
    let parallaxTicking = false;
    const PARALLAX_NET_SPEED = 0.35;
    const MAX_OFFSET = 60; // px — safely under scale(1.25)'s ~0.125*heroHeight buffer even at the smallest hero (min-height:640px -> 80px buffer)

    function updateParallax() {
      const scrollY = window.scrollY || window.pageYOffset;
      const offset = Math.min(scrollY * (1 - PARALLAX_NET_SPEED), MAX_OFFSET);
      heroBgImg.style.transform = `scale(1.25) translateY(${offset}px)`;
      parallaxTicking = false;
    }

    window.addEventListener('scroll', () => {
      if (!parallaxTicking) {
        requestAnimationFrame(updateParallax);
        parallaxTicking = true;
      }
    }, { passive: true });

    updateParallax();
  }

  /* ---------- FAQ accordion ---------- */
  const accordionItems = document.querySelectorAll('.accordion-item');

  accordionItems.forEach(item => {
    const question = item.querySelector('.accordion-item__question');
    const answer = item.querySelector('.accordion-item__answer');

    question.addEventListener('click', () => {
      const isOpen = item.classList.contains('is-open');

      // Close every other open item (one open at a time)
      accordionItems.forEach(other => {
        if (other !== item) {
          other.classList.remove('is-open');
          other.querySelector('.accordion-item__answer').style.maxHeight = null;
        }
      });

      if (isOpen) {
        item.classList.remove('is-open');
        answer.style.maxHeight = null;
      } else {
        item.classList.add('is-open');
        answer.style.maxHeight = answer.scrollHeight + 'px';
      }
    });
  });

  /* ---------- Property carousel (center-mode "peek" carousel, loops) ---------- */
  const viewport = document.querySelector('.carousel-viewport');
  const track = document.getElementById('carouselTrack');
  const prevBtn = document.getElementById('carPrev');
  const nextBtn = document.getElementById('carNext');
  const dotsWrap = document.getElementById('carouselDots');

  if (viewport && track && prevBtn && nextBtn && dotsWrap) {
    const realCards = Array.from(track.querySelectorAll('.property-card'));
    const total = realCards.length;

    // Loop trick: clone the last card and prepend it, clone the first card and
    // append it. That way there's always a real-looking neighbor to slide onto
    // at both ends — going prev from card 0 or next from the last card lands on
    // a clone, and we silently snap back to the matching real card right after
    // (same picture, so the jump is invisible), instead of ever running out of
    // cards or stopping at the edges.
    const headClone = realCards[total - 1].cloneNode(true);
    const tailClone = realCards[0].cloneNode(true);
    headClone.setAttribute('aria-hidden', 'true');
    tailClone.setAttribute('aria-hidden', 'true');
    // Clones are inserted after the main reveal observer has already taken
    // its one-time snapshot of `.reveal` elements (see below), so they'd
    // never get observed and their image's clip-path curtain would stay
    // permanently shut. They're decorative loop-illusion duplicates anyway
    // (same photo as the real card), so just force them straight to their
    // settled, fully-revealed state instead.
    [headClone, tailClone].forEach(clone => {
      clone.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
    });
    track.insertBefore(headClone, realCards[0]);
    track.appendChild(tailClone);

    const cards = Array.from(track.querySelectorAll('.property-card'));
    // Slot 0 = headClone, slots 1..total = the real cards, slot total+1 = tailClone.
    let currentSlot = 1;
    let isAnimating = false;
    let isFirstUpdate = true;

    // One dot per REAL card (not per slot/clone).
    for (let i = 0; i < total; i++) {
      const dot = document.createElement('button');
      dot.className = 'carousel-dot';
      dot.setAttribute('aria-label', `Ugrás a(z) ${i + 1}. ingatlanra`);
      dot.addEventListener('click', () => stepTo(i + 1));
      dotsWrap.appendChild(dot);
    }
    const dots = Array.from(dotsWrap.children);

    function applyTransform(instant) {
      // Live measurement (offsetLeft/offsetWidth) instead of guessed viewport-unit
      // constants — stays accurate at any window size, incl. resizes mid-session.
      const activeCard = cards[currentSlot];
      const cardCenter = activeCard.offsetLeft + activeCard.offsetWidth / 2;
      const viewportCenter = viewport.offsetWidth / 2;
      const offset = `translateX(${viewportCenter - cardCenter}px)`;

      if (instant) {
        // Disabling the transition avoids both the "stuck on first paint" bug
        // and a visible flash when we snap back from a clone to its real card.
        track.style.transition = 'none';
        track.style.transform = offset;
        void track.offsetWidth;
        track.style.transition = '';
      } else {
        track.style.transform = offset;
      }
    }

    function render() {
      cards.forEach((card, i) => card.classList.toggle('is-active', i === currentSlot));
      const logicalIndex = ((currentSlot - 1) % total + total) % total;
      dots.forEach((dot, i) => dot.classList.toggle('is-active', i === logicalIndex));
    }

    function update() {
      applyTransform(isFirstUpdate);
      isFirstUpdate = false;
      render();
    }

    function stepTo(slot) {
      if (isAnimating) return;
      currentSlot = slot;
      update();

      // Lock input for the transition's duration either way — this also stops
      // rapid double-clicks from racing the clone-to-real snap-back below.
      isAnimating = true;
      setTimeout(() => {
        if (currentSlot === 0) {
          currentSlot = total; // headClone -> real last card
          applyTransform(true);
          render();
        } else if (currentSlot === cards.length - 1) {
          currentSlot = 1; // tailClone -> real first card
          applyTransform(true);
          render();
        }
        isAnimating = false;
      }, 520);
    }

    prevBtn.addEventListener('click', () => stepTo(currentSlot - 1));
    nextBtn.addEventListener('click', () => stepTo(currentSlot + 1));

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => applyTransform(true), 150);
    });

    update();
  }

  /* ---------- Testimonial showcase (photo + card change together) ---------- */
  const testimonials = [
    {
      image: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1400&q=80',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=100&q=80',
      name: 'Horváth Katalin',
      role: 'Vásárló ügyfél',
      property: 'Megvásárolt ingatlan: Panorámás villa a Rózsadombon',
      quote: '„Az Aurum Birtok csapata rendkívül profin, mégis emberi hozzáállással segített megtalálni álmaink otthonát. Minden lépésnél számíthattunk rájuk.”',
      score: '4.9'
    },
    {
      image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=80',
      avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=100&q=80',
      name: 'Balogh Gábor',
      role: 'Eladó ügyfél',
      property: 'Eladott ingatlan: Tóparti design villa',
      quote: '„Ingatlanunk értékesítése gördülékenyen és a vártnál magasabb áron zárult. Köszönjük a szakértő tanácsadást és a diszkrét ügyintézést!”',
      score: '5.0'
    },
    {
      image: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1400&q=80',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=100&q=80',
      name: 'Farkas Nóra',
      role: 'Befektető ügyfél',
      property: 'Befektetés: Duna-parti penthouse magánmedencével',
      quote: '„Kifogástalan kommunikáció, mély piaci ismeret és valódi figyelem az ügyfél igényeire. Csak ajánlani tudom mindenkinek.”',
      score: '4.8'
    },
    {
      image: 'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1400&q=80',
      avatar: 'https://images.unsplash.com/photo-1500917293891-ef795e70e1f6?auto=format&fit=crop&w=100&q=80',
      name: 'Kovács Bence',
      role: 'Első lakásvásárló',
      property: 'Megvásárolt ingatlan: Letisztult családi otthon a hegyoldalban',
      quote: '„Elsőlakás-vásárlóként sok kérdésem volt, de az Aurum Birtok csapata minden lépésnél türelmesen elmagyarázott mindent. Ma már otthon érzem magam a saját falaim között.”',
      score: '4.9'
    }
  ];

  const testImg = document.getElementById('testimonialImg');
  const testCard = document.getElementById('testimonialCard');
  const testAvatar = document.getElementById('testimonialAvatar');
  const testName = document.getElementById('testimonialName');
  const testRole = document.getElementById('testimonialRole');
  const testProperty = document.getElementById('testimonialProperty');
  const testQuote = document.getElementById('testimonialQuote');
  const testScore = document.getElementById('testimonialScore');
  const testDotsWrap = document.getElementById('testimonialDots');
  const testPrev = document.getElementById('testPrev');
  const testNext = document.getElementById('testNext');

  if (testImg && testCard && testPrev && testNext && testDotsWrap) {
    let testIndex = 0;

    // One dot per testimonial — same active-dash pattern as the Ingatlanok carousel.
    for (let i = 0; i < testimonials.length; i++) {
      const dot = document.createElement('button');
      dot.className = 'testimonial-dot';
      dot.setAttribute('aria-label', `Ugrás a(z) ${i + 1}. véleményre`);
      dot.addEventListener('click', () => goToTestimonial(i));
      testDotsWrap.appendChild(dot);
    }
    const testDots = Array.from(testDotsWrap.children);

    function fillTestimonial(i) {
      const t = testimonials[i];
      testImg.src = t.image;
      testImg.alt = `${t.property} — ${t.name} véleménye`;
      testAvatar.src = t.avatar;
      testAvatar.alt = `${t.name} portréja`;
      testName.textContent = t.name;
      testRole.textContent = t.role;
      testProperty.textContent = t.property;
      testQuote.textContent = t.quote;
      testScore.textContent = t.score;
      testDots.forEach((dot, idx) => dot.classList.toggle('is-active', idx === i));
    }

    let testAnimating = false;

    function goToTestimonial(index) {
      const total = testimonials.length;
      const nextIndex = (index + total) % total;
      if (nextIndex === testIndex || testAnimating) return;

      if (prefersReducedMotion) {
        testIndex = nextIndex;
        fillTestimonial(testIndex);
        return;
      }

      // Crossfade (matching the site's shared easing curve, set in CSS) —
      // fade both the photo and the card out together, swap the content
      // while invisible, then fade back in, so they never show mismatched.
      testAnimating = true;
      testImg.style.opacity = '0';
      testCard.style.opacity = '0';
      setTimeout(() => {
        testIndex = nextIndex;
        fillTestimonial(testIndex);
        testImg.style.opacity = '1';
        testCard.style.opacity = '1';
        setTimeout(() => { testAnimating = false; }, 400);
      }, 400);
    }

    testPrev.addEventListener('click', () => goToTestimonial(testIndex - 1));
    testNext.addEventListener('click', () => goToTestimonial(testIndex + 1));

    fillTestimonial(testIndex);
  }

});
