(() => {
  const root = document.documentElement;
  const themeButton = document.querySelector('.theme-toggle');
  const themeIcon = document.querySelector('.theme-icon');
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.main-nav');
  const year = document.querySelector('#year');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setTheme = (theme) => {
    const dark = theme === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    if (themeIcon) themeIcon.textContent = dark ? '☀' : '☾';
    if (themeButton) {
      themeButton.setAttribute('aria-label', dark ? 'Activar modo día' : 'Activar modo noche');
      themeButton.setAttribute('aria-pressed', String(dark));
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111111' : '#f5f3ea');
  };

  let initialTheme = 'light';
  try {
    initialTheme = localStorage.getItem('efectomanu-theme') || 'light';
  } catch (_) {}
  setTheme(initialTheme);

  themeButton?.addEventListener('click', () => {
    const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    try { localStorage.setItem('efectomanu-theme', nextTheme); } catch (_) {}
  });

  const closeMenu = () => {
    if (!menuButton || !nav) return;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Abrir menú');
    nav.classList.remove('is-open');
  };

  menuButton?.addEventListener('click', () => {
    if (!nav) return;
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    nav.classList.toggle('is-open', open);
  });

  nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });

  document.addEventListener('click', (event) => {
    if (!nav || !menuButton || !nav.classList.contains('is-open')) return;
    if (!nav.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
  });

  // Resalta la página actual, incluidas las páginas de detalle y las rutas servidas desde /.
  if (nav) {
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    const isHome = currentPath === '/' || currentPath.endsWith('/index.html');
    const parentRoutes = [
      ['/proyectos/', 'proyectos.html'],
      ['/producciones/', 'producciones.html']
    ];
    let activeHref = null;

    for (const [prefix, href] of parentRoutes) {
      if (currentPath.includes(prefix)) activeHref = href;
    }
    if (!activeHref && !isHome) {
      const page = currentPath.split('/').pop();
      if (page && page.endsWith('.html')) activeHref = page;
    }

    nav.querySelectorAll('.nav-link').forEach((link) => {
      const href = link.getAttribute('href') || '';
      const isActive = isHome
        ? href === '#inicio' || href.endsWith('/index.html')
        : activeHref
          ? href === activeHref || href.endsWith('/' + activeHref)
          : link.getAttribute('aria-current') === 'page';
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  if (year) year.textContent = new Date().getFullYear();

  // Formulario de contacto: validación y envío a la función serverless de Vercel.
  const contactForm = document.querySelector('#contact-form');
  if (contactForm) {
    const fileInput = contactForm.querySelector('#contact-archivos');
    const fileList = contactForm.querySelector('#contact-file-list');
    const submitButton = contactForm.querySelector('#contact-submit');
    const statusBox = contactForm.querySelector('#contact-status');
    const maxFiles = 5;
    const maxBytes = 3 * 1024 * 1024;
    const allowed = {
      '.pdf': 'application/pdf',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp'
    };

    const showContactStatus = (message, type) => {
      if (!statusBox) return;
      statusBox.textContent = message;
      statusBox.className = 'contact-status is-visible is-' + type;
      statusBox.setAttribute('role', type === 'error' ? 'alert' : 'status');
      statusBox.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    };

    const validateContactFiles = (files) => {
      if (files.length > maxFiles) return 'Puedes adjuntar máximo 5 archivos.';
      let total = 0;
      for (const file of files) {
        const dot = file.name.lastIndexOf('.');
        const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
        if (!allowed[ext] || (file.type && file.type !== allowed[ext])) {
          return 'Formato no permitido: ' + file.name;
        }
        total += file.size;
      }
      if (total > maxBytes) return 'Los archivos superan el límite total de 3 MB.';
      return '';
    };

    fileInput?.addEventListener('change', () => {
      const files = Array.from(fileInput.files || []);
      fileList?.replaceChildren();
      const error = validateContactFiles(files);
      if (error) {
        fileInput.value = '';
        showContactStatus(error, 'error');
        return;
      }
      if (statusBox) statusBox.className = 'contact-status';
      files.forEach((file) => {
        if (!fileList) return;
        const item = document.createElement('div');
        item.className = 'contact-file-item';
        const name = document.createElement('span');
        name.textContent = file.name;
        const size = document.createElement('strong');
        size.textContent = (file.size / 1024).toFixed(1) + ' KB';
        item.append(name, size);
        fileList.append(item);
      });
    });

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!contactForm.reportValidity()) return;
      const files = Array.from(fileInput?.files || []);
      const fileError = validateContactFiles(files);
      if (fileError) {
        showContactStatus(fileError, 'error');
        return;
      }

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Enviando...';
      }
      showContactStatus('Estamos enviando tu mensaje. Espera un momento.', 'info');

      try {
        const response = await fetch('/api/enviar', {
          method: 'POST',
          body: new FormData(contactForm)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) {
          throw new Error(result.message || 'No se pudo enviar el mensaje. Inténtalo nuevamente.');
        }
        showContactStatus(result.message || 'Tu mensaje fue enviado correctamente.', 'success');
        contactForm.reset();
        fileList?.replaceChildren();
      } catch (error) {
        showContactStatus(error.message || 'Ocurrió un error al enviar el mensaje. Inténtalo nuevamente.', 'error');
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.innerHTML = 'Enviar mensaje <span aria-hidden="true">↗</span>';
        }
      }
    });
  }

  // Controles de carrusel; respetan la preferencia de movimiento reducido del sistema.
  document.querySelectorAll('[data-carousel-prev], [data-carousel-next]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.carouselPrev || button.dataset.carouselNext;
      const carousel = document.getElementById(id);
      if (!carousel) return;
      const direction = button.hasAttribute('data-carousel-next') ? 1 : -1;
      const slide = carousel.querySelector('.home-slide');
      const gap = parseFloat(getComputedStyle(carousel).columnGap) || 0;
      const distance = slide ? slide.getBoundingClientRect().width + gap : carousel.clientWidth * 0.8;
      carousel.scrollBy({ left: direction * distance, behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  });

  // Accesos sociales persistentes: rail lateral en escritorio y dock compacto en móvil.
  if (!document.querySelector('.social-rail')) {
    const socialRail = document.createElement('nav');
    socialRail.className = 'social-rail';
    socialRail.setAttribute('aria-label', 'Redes sociales de EfectoManu');
    socialRail.innerHTML = `
      
      <a href="https://www.instagram.com/efectomanu/" target="_blank" rel="noopener noreferrer" aria-label="Instagram de EfectoManu" title="Instagram">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle class="social-dot" cx="17.5" cy="6.7" r="1"/></svg><span>Instagram</span>
      </a>
      <a href="https://www.tiktok.com/@efectomanu" target="_blank" rel="noopener noreferrer" aria-label="TikTok de EfectoManu" title="TikTok">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path class="social-fill" d="M14 3h3c.2 2 1.3 3.6 3.5 4.2v3.1a9 9 0 0 1-3.5-1.2v6.3a6.4 6.4 0 1 1-6.4-6.4c.4 0 .8 0 1.2.1v3.3a3.2 3.2 0 1 0 2.2 3V3Z"/></svg><span>TikTok</span>
      </a>
      <a href="https://www.youtube.com/@efectomanu" target="_blank" rel="noopener noreferrer" aria-label="YouTube de EfectoManu" title="YouTube">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path class="social-fill" d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.5 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-3.8 31 31 0 0 0-.5-3.8ZM10 15.2V8.8l5.5 3.2-5.5 3.2Z"/></svg><span>YouTube</span>
      </a>`;
    document.body.append(socialRail);
  }


  // Navegación flotante: escritorio tradicional y carrusel infinito centrado en móvil.
  const header = document.querySelector('.site-header');
  const primaryNav = document.querySelector('.main-nav');
  if (header && primaryNav && !document.querySelector('.floating-nav')) {
    const floating = document.createElement('nav');
    floating.className = 'floating-nav';
    floating.setAttribute('aria-label', 'Explorar EfectoManu');
    const track = document.createElement('div');
    track.className = 'floating-nav-track';
    const originals = Array.from(primaryNav.querySelectorAll('a.nav-link'));
    const current = window.location.pathname.split('/').pop() || 'index.html';
    const currentIndex = Math.max(0, originals.findIndex((link) => {
      const href = link.getAttribute('href') || '';
      return href.split('/').pop().split('#')[0] === current ||
        (current === 'index.html' && href.includes('#inicio'));
    }));
    const mobileQuery = window.matchMedia('(max-width: 760px)');
    let loopReady = false;
    let recentering = false;
    let scrollTimer = 0;

    const appendItem = (original, index, copy) => {
      const item = original.cloneNode(true);
      item.classList.remove('active');
      item.removeAttribute('aria-current');
      item.dataset.navIndex = String(index);
      item.dataset.navCopy = copy;
      item.addEventListener('click', () => {
        const href = item.getAttribute('href') || '';
        if (href.split('/').pop().split('#')[0] === current ||
            (current === 'index.html' && href.includes('#inicio'))) {
          floating.classList.remove('is-visible');
        }
      });
      track.append(item);
    };

    const buildMobileLoop = () => {
      if (!mobileQuery.matches || loopReady) return;
      track.replaceChildren();
      for (let copy = 0; copy < 5; copy++) {
        originals.forEach((link, index) => appendItem(link, index, String(copy)));
      }
      loopReady = true;
      requestAnimationFrame(() => {
        const currentItem = track.querySelector('[data-nav-copy="2"][data-nav-index="' + currentIndex + '"]');
        if (currentItem) track.scrollLeft = currentItem.offsetLeft + currentItem.offsetWidth / 2 - track.clientWidth / 2;
        updateCenteredItem();
      });
    };

    const updateCenteredItem = () => {
      if (!mobileQuery.matches || !loopReady) return;
      const center = track.scrollLeft + track.clientWidth / 2;
      let nearest = null, distance = Infinity;
      track.querySelectorAll('.nav-link').forEach((item) => {
        const itemCenter = item.offsetLeft + item.offsetWidth / 2;
        const delta = Math.abs(itemCenter - center);
        if (delta < distance) { distance = delta; nearest = item; }
      });
      track.querySelectorAll('.nav-link').forEach((item) => {
        const selected = item === nearest;
        item.classList.toggle('is-centered', selected);
        if (selected) item.setAttribute('aria-current', 'page');
        else item.removeAttribute('aria-current');
      });
      if (nearest && !recentering) {
        const copy = Number(nearest.dataset.navCopy);
        if (copy <= 1 || copy >= 3) {
          recentering = true;
          const index = Number(nearest.dataset.navIndex);
          const middle = track.querySelector('[data-nav-copy="2"][data-nav-index="' + index + '"]');
          if (middle) track.scrollLeft += middle.offsetLeft - nearest.offsetLeft;
          requestAnimationFrame(() => { recentering = false; });
        }
      }
    };

    if (mobileQuery.matches) buildMobileLoop();
    else originals.forEach((link, index) => appendItem(link, index, '0'));

    floating.append(track);
    document.body.append(floating);
    track.addEventListener('scroll', () => {
      if (!mobileQuery.matches) return;
      updateCenteredItem();
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(updateCenteredItem, 90);
    }, { passive: true });

    mobileQuery.addEventListener?.('change', () => {
      loopReady = false;
      track.replaceChildren();
      if (mobileQuery.matches) buildMobileLoop();
      else originals.forEach((link, index) => appendItem(link, index, '0'));
    });

    const updateFloating = () => {
      floating.classList.toggle('is-visible', window.scrollY > Math.max(110, header.offsetHeight * .65));
      if (!mobileQuery.matches) {
        track.querySelectorAll('.nav-link').forEach((link) => {
          const active = Number(link.dataset.navIndex) === currentIndex;
          if (active) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        });
      }
    };
    window.addEventListener('scroll', updateFloating, { passive: true });
    updateFloating();
  }

  // Indicador de progreso del recorrido.
  if (!document.querySelector('.scroll-progress')) {
    const progress = document.createElement('div');
    progress.className = 'scroll-progress';
    progress.setAttribute('aria-hidden', 'true');
    progress.innerHTML = '<span></span>';
    document.body.append(progress);
    const fill = progress.firstElementChild;
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      fill.style.transform = 'scaleX(' + (max > 0 ? window.scrollY / max : 0) + ')';
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { window.requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();
  }

  // Revelado con profundidad y parallax sutil en la portada móvil.
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const targets = document.querySelectorAll('main section, .work-card, .lab-card, .contact-inner, .site-footer');
    targets.forEach((node) => node.classList.add('em-reveal'));
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add('is-in-view'); obs.unobserve(entry.target); }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
    targets.forEach((node) => observer.observe(node));

    // Foco dinámico: el módulo más cercano al centro de la pantalla destaca
    // al desplazarse en ambas direcciones, sin bloquear el scroll.
    if (window.matchMedia('(max-width: 760px)').matches) {
      const focusTargets = document.querySelectorAll(
        '.work-card, .lab-card, .home-slide, .u30-season-card, .u30-episode, ' +
        '.service-tile, .services-work-card, .selected-card, .portfolio-card, ' +
        '.editorial-item, .editorial-youtube, .project-card, .production-card, ' +
        '.store-card, .product-card, .service-card, .services-card, .feature-card, ' +
        '.content-card, .info-card, .lab-project, .u30-episode, .u30-season-card, ' +
        'main [class*="-card"], main [class*="-tile"], main [class*="-item"], ' +
        'main .card-grid > *, main [class*="-grid"] > article'
      );
      const focusObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('em-center-near', entry.isIntersecting);
          if (entry.isIntersecting) {
            entry.target.classList.toggle('em-center-focus', entry.intersectionRatio >= 0.34);
          } else {
            entry.target.classList.remove('em-center-focus');
          }
        });
      }, {
        root: null,
        rootMargin: '-34% 0px -34% 0px',
        threshold: [0, 0.18, 0.34, 0.55, 0.75]
      });
      focusTargets.forEach((node) => focusObserver.observe(node));
    }

    const heroMedia = document.querySelector('.hero-media');
    if (heroMedia && window.matchMedia('(max-width: 760px)').matches) {
      let ticking = false;
      window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(() => {
          heroMedia.style.transform = 'translate3d(0,' + Math.min(window.scrollY, window.innerHeight) * .12 + 'px,0) scale(1.035)';
          ticking = false;
        });
      }, { passive: true });
    }
  }

})();
