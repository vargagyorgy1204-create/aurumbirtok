/* ==========================================================================
   Aurum Birtok Ingatlan — vanilla JS
   Preloader, hamburger menu, FAQ accordion, property carousel.
   ========================================================================== */

/* ---------- Preloader ----------
   Self-contained: runs immediately (not gated behind DOMContentLoaded) since
   the overlay markup is the first thing in <body> and needs no other init to
   show — only to hide. Hides once window 'load' fires (all assets, incl.
   images, in) and a minimum display time has passed, so it never just
   flashes on a fast connection. A single safety timeout caps how long it can
   ever stay up, in case 'load' is unexpectedly slow — this targets the one
   preloader element only, unlike a blanket "reveal everything" timer. */
(function preloader() {
  const el = document.getElementById('preloader');
  if (!el) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) {
    el.remove();
    return;
  }

  document.documentElement.classList.add('preloader-active');

  const MIN_MS = 2000;
  const MAX_MS = 6000;
  const shownAt = performance.now();
  let hidden = false;

  function hide() {
    if (hidden) return;
    hidden = true;
    const elapsed = performance.now() - shownAt;
    const wait = Math.max(0, MIN_MS - elapsed);
    setTimeout(() => {
      el.classList.add('is-hidden');
      document.documentElement.classList.remove('preloader-active');
      el.addEventListener('transitionend', () => el.remove(), { once: true });
    }, wait);
  }

  window.addEventListener('load', hide);
  setTimeout(hide, MAX_MS);
})();

document.addEventListener('DOMContentLoaded', () => {

  /* ---------- Hamburger menu ---------- */
  const burgerBtn = document.getElementById('burgerBtn');
  const navLinks = document.getElementById('navLinks');

  if (burgerBtn && navLinks) {
    // .menu-open locks page scroll while the full-screen menu is showing.
    const setMenu = isOpen => {
      navLinks.classList.toggle('is-open', isOpen);
      burgerBtn.classList.toggle('is-active', isOpen);
      burgerBtn.setAttribute('aria-expanded', String(isOpen));
      burgerBtn.setAttribute('aria-label', isOpen ? 'Menü bezárása' : 'Menü megnyitása');
      document.documentElement.classList.toggle('menu-open', isOpen);
    };

    burgerBtn.addEventListener('click', () => setMenu(!navLinks.classList.contains('is-open')));
    navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
    // Widening past the mobile breakpoint hides the burger, so close first.
    window.matchMedia('(min-width: 769px)').addEventListener('change', e => { if (e.matches) setMenu(false); });
  }

  /* ---------- Scroll-reveal threshold ----------
     On phones and tablets some sections are more than twice the screen
     height, so 50% of them can never be visible at once and they would
     stay blank. Large desktop screens keep the original 50% timing. */
  const REVEAL_THRESHOLD = window.matchMedia('(max-width: 1024px), (max-height: 600px)').matches ? 0.1 : 0.5;

  /* ---------- Intro (Miért mi) entrance ----------
     Small, scoped IntersectionObserver (same proven pattern used across the
     site) on .intro, threshold 0.5, one-shot. Adds .is-in, which drives the
     eyebrow/title fade and the 3-column stagger in CSS. */
  const introSection = document.querySelector('.intro');
  const prefersReducedMotionIntro = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (introSection) {
    if (prefersReducedMotionIntro || !('IntersectionObserver' in window)) {
      introSection.classList.add('is-in');
    } else {
      const introObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: REVEAL_THRESHOLD });
      introObserver.observe(introSection);
    }
  }

  /* ---------- Team card drive-in (small, scoped IntersectionObserver) ----------
     Deliberately tiny and self-contained — one observer, exactly 4 elements,
     nothing shared with the rest of the site. Only opacity/transform (never
     clip-path, which is what broke the previous reveal system's observer),
     unobserve()'d immediately on trigger, no fallback timers. */
  const teamCards = document.querySelectorAll('.team-card');
  const prefersReducedMotionTeam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Once a card finishes driving in, briefly auto-plays its own hover
  // effect (grayscale -> color + zoom) as an unmissable one-time preview —
  // then lets go, so real :hover keeps working normally afterwards.
  function showcaseTeamCardHover(card) {
    function onLanded(e) {
      if (e.propertyName !== 'transform') return; // fires once per transitioned property — only act on one
      card.removeEventListener('transitionend', onLanded);
      card.classList.add('auto-hover');
      setTimeout(() => card.classList.remove('auto-hover'), 1300);
    }
    card.addEventListener('transitionend', onLanded);
  }

  if (teamCards.length) {
    if (prefersReducedMotionTeam || !('IntersectionObserver' in window)) {
      teamCards.forEach(card => card.classList.add('is-in'));
    } else {
      const teamObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            showcaseTeamCardHover(entry.target);
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.5 });
      teamCards.forEach(card => teamObserver.observe(card));
    }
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
      dot.addEventListener('click', () => { cancelAutoplay(); stepTo(i + 1); });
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

    prevBtn.addEventListener('click', () => { cancelAutoplay(); stepTo(currentSlot - 1); });
    nextBtn.addEventListener('click', () => { cancelAutoplay(); stepTo(currentSlot + 1); });
    viewport.addEventListener('mouseenter', cancelAutoplay);

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => applyTransform(true), 150);
    });

    update();

    /* ---------- Living showcase: auto-advance a few cards, once ----------
       The first time the section scrolls into view, steps through 5 more
       cards (2.5s apart) via the existing stepTo() above, then stops and
       hands control back to the user. Any manual interaction (arrows, a
       dot, or just hovering the carousel) cancels whatever's still
       pending — see cancelAutoplay() calls above. */
    let autoplayTimer = null;
    let autoplayStepsLeft = 5;

    function cancelAutoplay() {
      if (autoplayTimer) { clearTimeout(autoplayTimer); autoplayTimer = null; }
      autoplayStepsLeft = 0;
    }
    function scheduleAutoplayStep() {
      if (autoplayStepsLeft <= 0) return;
      autoplayTimer = setTimeout(() => {
        autoplayTimer = null;
        if (autoplayStepsLeft <= 0) return;
        autoplayStepsLeft--;
        stepTo(currentSlot + 1);
        scheduleAutoplayStep();
      }, 2500);
    }

    const carouselSection = document.querySelector('.carousel-section');
    const prefersReducedMotionCarousel = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (carouselSection && 'IntersectionObserver' in window) {
      const carouselSectionObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            if (!prefersReducedMotionCarousel) scheduleAutoplayStep();
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: REVEAL_THRESHOLD });
      carouselSectionObserver.observe(carouselSection);
    } else if (carouselSection) {
      carouselSection.classList.add('is-in');
    }
  }

  /* ---------- Featured grid "Bento Assemble" (small, scoped IntersectionObserver) ----------
     Same proven pattern as Csapatunk/Ingatlanok: one observer, one element,
     unobserve() immediately on trigger, opacity/transform only. */
  const featuredGrid = document.querySelector('.featured__grid');
  if (featuredGrid) {
    const prefersReducedMotionFeatured = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotionFeatured || !('IntersectionObserver' in window)) {
      featuredGrid.classList.add('is-in');
    } else {
      const featuredObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: REVEAL_THRESHOLD });
      featuredObserver.observe(featuredGrid);
    }
  }

  /* ---------- Testimonial showcase (photo + card change together) ---------- */
  const testimonials = [
    {
      image: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1400&q=80',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&crop=faces&w=100&h=100&q=80',
      name: 'Horváth Katalin',
      role: 'Vásárló ügyfél',
      property: 'Megvásárolt ingatlan: Panorámás villa a Rózsadombon',
      quote: '„Az Aurum Birtok csapata rendkívül profin, mégis emberi hozzáállással segített megtalálni álmaink otthonát. Minden lépésnél számíthattunk rájuk.”',
      score: '4.9'
    },
    {
      image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=80',
      avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&crop=faces&w=100&h=100&q=80',
      name: 'Balogh Gábor',
      role: 'Eladó ügyfél',
      property: 'Eladott ingatlan: Tóparti design villa',
      quote: '„Ingatlanunk értékesítése gördülékenyen és a vártnál magasabb áron zárult. Köszönjük a szakértő tanácsadást és a diszkrét ügyintézést!”',
      score: '5.0'
    },
    {
      image: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1400&q=80',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&crop=faces&w=100&h=100&q=80',
      name: 'Farkas Nóra',
      role: 'Befektető ügyfél',
      property: 'Befektetés: Duna-parti penthouse magánmedencével',
      quote: '„Kifogástalan kommunikáció, mély piaci ismeret és valódi figyelem az ügyfél igényeire. Csak ajánlani tudom mindenkinek.”',
      score: '4.8'
    },
    {
      image: 'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1400&q=80',
      avatar: 'https://images.unsplash.com/photo-1500917293891-ef795e70e1f6?auto=format&fit=crop&crop=faces&w=100&h=100&q=80',
      name: 'Kovács Petra',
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
      dot.addEventListener('click', () => { cancelTestAutoplay(); goToTestimonial(i); });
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

    const prefersReducedMotionTestimonial = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let testAnimating = false;

    function goToTestimonial(index) {
      const total = testimonials.length;
      const nextIndex = (index + total) % total;
      if (nextIndex === testIndex || testAnimating) return;

      if (prefersReducedMotionTestimonial) {
        testIndex = nextIndex;
        fillTestimonial(testIndex);
        return;
      }

      // Crossfade — the photo fades out, and only while it's invisible do
      // both the src AND the card content change together (fillTestimonial
      // already keeps them in lockstep), so it's never showing while the
      // text is a different review, same as the old instant-swap did — just
      // hidden behind a fade now instead of a hard cut.
      testAnimating = true;
      testImg.style.opacity = '0';
      setTimeout(() => {
        testIndex = nextIndex;
        fillTestimonial(testIndex);
        testImg.style.opacity = '1';
        setTimeout(() => { testAnimating = false; }, 450);
      }, 450);
    }

    testPrev.addEventListener('click', () => { cancelTestAutoplay(); goToTestimonial(testIndex - 1); });
    testNext.addEventListener('click', () => { cancelTestAutoplay(); goToTestimonial(testIndex + 1); });

    fillTestimonial(testIndex);

    /* ---------- Living showcase: auto-advance a few reviews, once ----------
       Same restrained pattern as the Ingatlanok carousel's autoplay: starts
       ~2.5s after the entrance scroll-animation triggers (comfortably past
       Glass Materialize settling — showcase 1000ms, card 600ms delay +
       1600ms), then advances every ~2.5s for a few steps before stopping
       and handing control back to the user. Any manual interaction (arrows,
       a dot, or hovering the showcase) cancels whatever's still pending. */
    let testAutoplayTimer = null;
    let testAutoplayStepsLeft = 3;

    function cancelTestAutoplay() {
      if (testAutoplayTimer) { clearTimeout(testAutoplayTimer); testAutoplayTimer = null; }
      testAutoplayStepsLeft = 0;
    }
    function scheduleTestAutoplayStep(delay) {
      if (testAutoplayStepsLeft <= 0) return;
      testAutoplayTimer = setTimeout(() => {
        testAutoplayTimer = null;
        if (testAutoplayStepsLeft <= 0) return;
        testAutoplayStepsLeft--;
        goToTestimonial(testIndex + 1);
        scheduleTestAutoplayStep(2500);
      }, delay);
    }

    /* ---------- Ken Burns breathing, starts once scrolled into view ----------
       Small, scoped IntersectionObserver (same proven pattern as Csapatunk/
       Ingatlanok/Featured) — this section is below the fold, so the loop
       shouldn't already be running before anyone's scrolled to it. */
    const testimonialShowcase = document.querySelector('.testimonial-showcase');
    if (testimonialShowcase) {
      testimonialShowcase.addEventListener('mouseenter', cancelTestAutoplay);
    }
    if (testimonialShowcase && !prefersReducedMotionTestimonial && 'IntersectionObserver' in window) {
      const testimonialObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            scheduleTestAutoplayStep(2500);
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: REVEAL_THRESHOLD });
      testimonialObserver.observe(testimonialShowcase);
    }

    /* ---------- Header fade-in ----------
       Separate small observer on the whole .testimonials section (not
       .testimonial-showcase — the header sits BEFORE it in the DOM, so a
       CSS sibling selector off that element can't reach backwards to it).
       Same proven pattern as Ingatlanok/Extra ajánlatok's header fade. */
    const testimonialsSection = document.querySelector('.testimonials');
    if (testimonialsSection) {
      if (prefersReducedMotionTestimonial || !('IntersectionObserver' in window)) {
        testimonialsSection.classList.add('head-in');
      } else {
        const testimonialsHeadObserver = new IntersectionObserver((entries, observer) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('head-in');
              observer.unobserve(entry.target);
            }
          });
        }, { threshold: REVEAL_THRESHOLD });
        testimonialsHeadObserver.observe(testimonialsSection);
      }
    }
  }

  /* ---------- GYIK (FAQ) cascade entrance ----------
     Small, scoped IntersectionObserver (same proven pattern used across the
     site) on the whole .faq section, threshold 0.5, one-shot. Adds .is-in,
     which drives both the left-column header fade and the accordion rows'
     staggered waterfall reveal in CSS. */
  const faqSection = document.querySelector('.faq');
  const prefersReducedMotionFaq = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (faqSection) {
    if (prefersReducedMotionFaq || !('IntersectionObserver' in window)) {
      faqSection.classList.add('is-in');
    } else {
      const faqObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: REVEAL_THRESHOLD });
      faqObserver.observe(faqSection);
    }
  }

  /* ---------- Kapcsolat (CTA panel) Panel Rise entrance ----------
     Small, scoped IntersectionObserver (same proven pattern used across the
     site) on .cta-panel-wrap, threshold 0.5, one-shot. Adds .is-in, which
     drives the panel's own fade+rise+shadow plus the staggered reveal of
     its text and cards in CSS. */
  const ctaPanelWrap = document.querySelector('.cta-panel-wrap');
  const prefersReducedMotionCta = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (ctaPanelWrap) {
    if (prefersReducedMotionCta || !('IntersectionObserver' in window)) {
      ctaPanelWrap.classList.add('is-in');
    } else {
      const ctaPanelObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: REVEAL_THRESHOLD });
      ctaPanelObserver.observe(ctaPanelWrap);
    }
  }

  /* ---------- Contact form (demo) ----------
     Nothing is sent. The browser's own validation runs first, so "submit"
     only fires for a well-formed email address. */
  const form = document.querySelector('.cta-panel__subscribe');
  const formStatus = document.querySelector('.cta-panel__status');
  if (form && formStatus) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      form.reset();
      formStatus.textContent = 'Köszönjük! Ez egy demó oldal, az űrlap nem küld adatot.';
    });
    form.addEventListener('input', () => { formStatus.textContent = ''; });
  }

});
