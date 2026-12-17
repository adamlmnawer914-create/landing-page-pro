(() => {
  'use strict';

  const NICHE_LABELS = {
    electronics: 'الإلكترونيات',
    kitchenware: 'الأواني المنزلية',
    cars: 'السيارات',
    furniture: 'الأثاث',
    fashion: 'الأزياء والملابس',
    other: 'مجال آخر',
  };

  const NICHE_PRODUCT_ADAPTATIONS = {
    electronics: {
      namePlaceholder: 'مثال: سماعة رأس لاسلكية برو أو ساعة ذكية',
      descPlaceholder: 'اذكر المزايا التقنية الرئيسية، سعة البطارية، التوافق، وفترة الضمان...',
    },
    kitchenware: {
      namePlaceholder: 'مثال: طقم أواني طهي ستانلس ستيل 12 قطعة',
      descPlaceholder: 'اذكر عدد القطع، نوع الطلاء أو المعدن، المقاسات، ومميزات التنظيف والاستخدام...',
    },
    cars: {
      namePlaceholder: 'مثال: سيارة حديثة / باقة العناية بالسيارة / جهاز تشخيص',
      descPlaceholder: 'اذكر تفاصيل السيارة أو المنتج، الموديلات المتوافقة، الحالة، ومزايا الخدمة...',
    },
    furniture: {
      namePlaceholder: 'مثال: أريكة عصرية فاخرة / طاولة طعام خشب زان',
      descPlaceholder: 'اذكر الأبعاد، نوع الخشب والقماش، خيارات الألوان، وتفاصيل التوصيل والتركيب...',
    },
    fashion: {
      namePlaceholder: 'مثال: طقم بليزر كلاسيكي / فستان أو حذاء جلدي',
      descPlaceholder: 'اذكر نوع القماش، المقاسات المتوفرة، الألوان، ومزايا القصة والراحة...',
    },
    other: {
      namePlaceholder: 'مثال: اسم المنتج أو الخدمة التي تقدمها',
      descPlaceholder: 'اكتب وصفاً واضحاً للمنتج أو الخدمة، أبرز الفوائد للزبون، وما يميز عرضك...',
    },
  };

  const SMART_NICHE_FIELDS = {
    electronics: {
      title: 'حقول ذكية لمجال الإلكترونيات',
      fields: [
        { key: 'warranty', label: 'مدة الضمان', placeholder: 'مثال: ضمان سنة واحدة' },
        { key: 'specs', label: 'أهم المواصفات التقنية', placeholder: 'مثال: بطارية 40 ساعة، بلوتوث 5.3، شحن سريع' },
        { key: 'boxContents', label: 'محتويات العلبة / الملحقات', placeholder: 'مثال: كابل شحن + حافظة حماية' },
      ],
    },
    kitchenware: {
      title: 'حقول ذكية لمجال الأواني المنزلية',
      fields: [
        { key: 'material', label: 'المادة / الخامة', placeholder: 'مثال: ستانلس ستيل 304 / جرانيت صحي' },
        { key: 'piecesCount', label: 'عدد القطع في الطقم', placeholder: 'مثال: 12 قطعة مع أغطية زجاجية' },
        { key: 'compatibility', label: 'الاستخدام والعناية', placeholder: 'مثال: مناسب لجميع المواقد وغسالة الصحون' },
      ],
    },
    cars: {
      title: 'حقول ذكية لمجال السيارات',
      fields: [
        { key: 'carModelYear', label: 'الموديل / الفئة المتوافقة', placeholder: 'مثال: جميع السيارات 2018-2026 أو سيارة محددة' },
        { key: 'serviceType', label: 'نوع العرض (سيارة / إكسسوار / خدمة)', placeholder: 'مثال: بيع سيارة / منتج عناية / حجز معاينة' },
        { key: 'inspectionNote', label: 'حالة الفحص أو الضمان', placeholder: 'مثال: فحص شامل ومضمون' },
      ],
    },
    furniture: {
      title: 'حقول ذكية لمجال الأثاث',
      fields: [
        { key: 'dimensions', label: 'الأبعاد والمقاسات', placeholder: 'مثال: الطول 240 سم × العرض 95 سم' },
        { key: 'materials', label: 'نوع الخشب والقماش', placeholder: 'مثال: خشب زان + قماش بوكلية مقاوم للبقع' },
        { key: 'assembly', label: 'التركيب والتوصيل', placeholder: 'مثال: التركيب مشمول مجاناً في نفس اليوم' },
      ],
    },
    fashion: {
      title: 'حقول ذكية لمجال الأزياء والملابس',
      fields: [
        { key: 'sizes', label: 'المقاسات المتوفرة', placeholder: 'مثال: S, M, L, XL, XXL' },
        { key: 'colors', label: 'الألوان المتاحة', placeholder: 'مثال: أسود، بيج، كحلي' },
        { key: 'fabric', label: 'نوع القماش والخامة', placeholder: 'مثال: قطن مصري 100% / كتان فاخر' },
      ],
    },
    other: {
      title: 'تفاصيل إضافية لمنتجك أو خدمتك',
      fields: [
        { key: 'targetAudience', label: 'الفئة المستهدفة', placeholder: 'مثال: أصحاب المشاريع / العائلات / الشباب' },
        { key: 'uniqueSellingPoint', label: 'أقوى ميزة تميز عرضك عن المنافسين', placeholder: 'مثال: جودة أصلية + هدية مجانية مع كل طلب' },
      ],
    },
  };

  const STATUS_ARABIC = {
    NEW: 'طلب جديد — بانتظار الدفع',
    PAYMENT_REVIEW: 'قيد مراجعة إثبات التحويل البنكي',
    PAID: 'تم تأكيد الدفع',
    IN_PROGRESS: 'جاري تصميم وتطوير صفحتك',
    COMPLETED: 'تم الإنجاز والتسليم',
  };

  let siteData = null;
  let portfolioItems = [];
  let carouselIndex = 0;
  let selectedFiles = [];
  let selectedLogoFile = null;
  let currentOrderCode = null;
  let currentOrderWhatsapp = null;
  let idempotencyKey = createIdempotencyKey();

  function createIdempotencyKey() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'ord-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Smooth scrolling for all order CTAs
  document.querySelectorAll('.js-scroll-order').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileDrawer();
      const target = document.getElementById('order-form-container') || document.getElementById('order');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.querySelectorAll('.js-focus-form').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('order-form-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => document.getElementById('fullName')?.focus(), 450);
    });
  });

  // Mobile Menu
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');

  function closeMobileDrawer() {
    if (!mobileDrawer) return;
    mobileDrawer.hidden = true;
    mobileMenuBtn?.setAttribute('aria-expanded', 'false');
  }

  mobileMenuBtn?.addEventListener('click', () => {
    const isHidden = mobileDrawer.hidden;
    mobileDrawer.hidden = !isHidden;
    mobileMenuBtn.setAttribute('aria-expanded', String(isHidden));
  });

  document.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', closeMobileDrawer);
  });

  // Load initial site data
  async function loadSiteData() {
    try {
      const res = await fetch('/api/public/site-data');
      if (!res.ok) return;
      siteData = await res.json();
      hydrateSiteContent(siteData);
    } catch (err) {
      console.error('Failed loading site data:', err);
    }
  }

  function hydrateSiteContent(data) {
    const s = data.settings || {};
    setText('hero-brand', s.hero_brand);
    setHeroHeadline(s.hero_title);
    setText('hero-subtitle', s.hero_subtitle);
    setText('hero-cta-text', s.hero_cta);

    setText('video-title', s.video_title);
    setText('video-description', s.video_description);
    if (Array.isArray(s.video_bullets) && s.video_bullets.length) {
      const ul = document.getElementById('video-bullets');
      if (ul) {
        ul.innerHTML = s.video_bullets
          .map(
            (b) =>
              `<li><span class="check-circle">✓</span><span>${escapeHtml(b)}</span></li>`
          )
          .join('');
      }
    }

    const videoEl = document.getElementById('explainer-video');
    const sourceEl = document.getElementById('explainer-video-source');
    if (videoEl && s.video_poster_url) {
      videoEl.poster = s.video_poster_url;
    }
    if (videoEl && sourceEl && s.video_url) {
      if (sourceEl.getAttribute('src') !== s.video_url) {
        sourceEl.setAttribute('src', s.video_url);
        videoEl.load();
      }
    }

    setText('package-name', s.package_name);
    setText('package-price', s.package_price_mad);
    setText('package-badge', s.package_badge);
    setText('package-banner-text', s.package_banner_text);
    if (s.package_price_mad) {
      setText('offer-current-price', `${s.package_price_mad} درهماً`);
      setText('security-package-price', `${s.package_price_mad} درهماً مغربياً`);
      setText('bank-package-price', `${s.package_price_mad} درهماً مغربياً`);
      setText('modal-package-price', `${s.package_price_mad} درهم`);
    }

    setText('bank-name-display', s.bank_name);
    setText('bank-holder-display', s.bank_holder);
    setText('bank-rib-display', s.bank_rib);
    setText('bank-instructions-display', s.bank_instructions);
    if (s.package_price_mad) {
      setText('payment-fee-amount', `${s.package_price_mad} درهماً مغربياً`);
    }

    setText('footer-tagline', s.footer_tagline);
    setText('footer-hours', s.working_hours);
    setText('footer-whatsapp-num', s.agency_whatsapp);
    const headerWhatsappLinks = [
      'header-whatsapp-btn',
      'mobile-whatsapp-btn',
      'hero-whatsapp-btn',
    ];
    for (const id of headerWhatsappLinks) {
      const link = document.getElementById(id);
      if (link && s.agency_whatsapp) {
        link.href = `https://wa.me/${s.agency_whatsapp.replace(/\D/g, '')}`;
      }
    }
    const waLink = document.getElementById('footer-whatsapp-link');
    if (waLink && s.agency_whatsapp) {
      const digits = s.agency_whatsapp.replace(/\D/g, '');
      waLink.href = `https://wa.me/${digits}`;
    }
    const fbLink = document.getElementById('social-facebook');
    if (fbLink && s.facebook_url) fbLink.href = s.facebook_url;
    const igLink = document.getElementById('social-instagram');
    if (igLink && s.instagram_url) igLink.href = s.instagram_url;
    const ytLink = document.getElementById('social-youtube');
    if (ytLink && s.youtube_url) ytLink.href = s.youtube_url;

    portfolioItems = Array.isArray(data.portfolio) ? data.portfolio : [];
    renderPortfolio();

    renderTestimonials(Array.isArray(data.testimonials) ? data.testimonials : []);
    renderFaqs(Array.isArray(s.faqs) ? s.faqs : []);
  }

  function setText(id, val) {
    if (val === undefined || val === null || val === '') return;
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function setHeroHeadline(value) {
    const el = document.getElementById('hero-headline');
    if (!el || !value) return;

    const text = String(value);
    const highlight = 'لنشاطك التجاري';
    const index = text.indexOf(highlight);
    el.textContent = '';
    if (index < 0) {
      el.textContent = text;
      return;
    }

    el.append(document.createTextNode(text.slice(0, index)));
    const accent = document.createElement('span');
    accent.className = 'hero-headline-accent';
    accent.textContent = text.slice(index);
    el.append(accent);
  }

  // 9:16 Video Player Controls
  function initVideoPlayer() {
    const video = document.getElementById('explainer-video');
    const centerPlay = document.getElementById('video-center-play');
    const playToggle = document.getElementById('vc-play-toggle');
    const iconPlay = playToggle?.querySelector('.icon-play');
    const iconPause = playToggle?.querySelector('.icon-pause');
    const seek = document.getElementById('vc-seek');
    const timeDisplay = document.getElementById('vc-time');
    const muteToggle = document.getElementById('vc-mute-toggle');
    const iconVol = muteToggle?.querySelector('.icon-vol');
    const iconMute = muteToggle?.querySelector('.icon-mute');
    const fsBtn = document.getElementById('vc-fullscreen');

    if (!video) return;

    function fmt(sec) {
      if (!Number.isFinite(sec)) return '0:00';
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      return `${m}:${String(s).padStart(2, '0')}`;
    }

    function syncPlayState() {
      const playing = !video.paused && !video.ended;
      centerPlay?.classList.toggle('is-hidden', playing);
      if (iconPlay) iconPlay.hidden = playing;
      if (iconPause) iconPause.hidden = !playing;
    }

    function togglePlay() {
      if (video.paused || video.ended) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    }

    centerPlay?.addEventListener('click', togglePlay);
    playToggle?.addEventListener('click', togglePlay);
    video.addEventListener('click', togglePlay);
    video.addEventListener('play', syncPlayState);
    video.addEventListener('pause', syncPlayState);
    video.addEventListener('ended', syncPlayState);

    video.addEventListener('loadedmetadata', () => {
      if (timeDisplay) timeDisplay.textContent = `0:00 / ${fmt(video.duration)}`;
    });

    video.addEventListener('timeupdate', () => {
      if (!video.duration) return;
      const pct = (video.currentTime / video.duration) * 100;
      if (seek) seek.value = String(pct);
      if (timeDisplay) timeDisplay.textContent = `${fmt(video.currentTime)} / ${fmt(video.duration)}`;
    });

    seek?.addEventListener('input', () => {
      if (!video.duration) return;
      video.currentTime = (Number(seek.value) / 100) * video.duration;
    });

    muteToggle?.addEventListener('click', () => {
      video.muted = !video.muted;
      if (iconVol) iconVol.hidden = video.muted;
      if (iconMute) iconMute.hidden = !video.muted;
    });

    fsBtn?.addEventListener('click', () => {
      const target = video.closest('.phone-screen-9x16') || video;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (target.requestFullscreen) {
        target.requestFullscreen().catch(() => {});
      }
    });
  }

  // Portfolio Carousel & Modal
  function getVisibleCardsCount() {
    if (window.innerWidth <= 680) return 1;
    if (window.innerWidth <= 1024) return 2;
    return 3;
  }

  function renderPortfolio() {
    const track = document.getElementById('portfolio-track');
    const dotsWrap = document.getElementById('portfolio-dots');
    if (!track || !dotsWrap) return;

    if (portfolioItems.length === 0) {
      track.innerHTML = '<p style="color:#cbd5e1;text-align:center;width:100%;">لا توجد نماذج منشورة حالياً.</p>';
      dotsWrap.innerHTML = '';
      return;
    }

    track.innerHTML = portfolioItems
      .map(
        (item, idx) => `
      <article class="portfolio-card" data-idx="${idx}" tabindex="0" role="button" aria-label="مشاهدة ${escapeHtml(item.title)}">
        <div class="portfolio-thumb">
          <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />
          <span class="portfolio-cat-chip">${escapeHtml(NICHE_LABELS[item.category_key] || item.category_key)}</span>
        </div>
        <div class="portfolio-body">
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.subtitle || item.description)}</p>
          <button type="button" class="portfolio-view-btn">مشاهدة النموذج</button>
        </div>
      </article>
    `
      )
      .join('');

    track.querySelectorAll('.portfolio-card').forEach((card) => {
      const idx = Number(card.dataset.idx);
      card.addEventListener('click', () => openPortfolioModal(portfolioItems[idx]));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPortfolioModal(portfolioItems[idx]);
        }
      });
    });

    updateCarouselLayout();
  }

  function updateCarouselLayout() {
    const track = document.getElementById('portfolio-track');
    const dotsWrap = document.getElementById('portfolio-dots');
    if (!track || !dotsWrap || portfolioItems.length === 0) return;

    const visible = getVisibleCardsCount();
    const maxIndex = Math.max(0, portfolioItems.length - visible);
    if (carouselIndex > maxIndex) carouselIndex = maxIndex;

    const firstCard = track.querySelector('.portfolio-card');
    if (firstCard) {
      const gap = 20; // 1.25rem
      const stepPx = firstCard.getBoundingClientRect().width + gap;
      // In RTL, flex items flow right-to-left, so positive translateX moves subsequent items into view
      track.style.transform = `translateX(${carouselIndex * stepPx}px)`;
    }

    const totalPages = maxIndex + 1;
    dotsWrap.innerHTML = Array.from({ length: totalPages })
      .map(
        (_, i) =>
          `<button type="button" class="carousel-dot ${i === carouselIndex ? 'active' : ''}" data-dot="${i}" aria-label="شريحة ${i + 1}"></button>`
      )
      .join('');

    dotsWrap.querySelectorAll('.carousel-dot').forEach((btn) => {
      btn.addEventListener('click', () => {
        carouselIndex = Number(btn.dataset.dot);
        updateCarouselLayout();
      });
    });
  }

  document.getElementById('portfolio-prev')?.addEventListener('click', () => {
    const maxIndex = Math.max(0, portfolioItems.length - getVisibleCardsCount());
    carouselIndex = carouselIndex <= 0 ? maxIndex : carouselIndex - 1;
    updateCarouselLayout();
  });

  document.getElementById('portfolio-next')?.addEventListener('click', () => {
    const maxIndex = Math.max(0, portfolioItems.length - getVisibleCardsCount());
    carouselIndex = carouselIndex >= maxIndex ? 0 : carouselIndex + 1;
    updateCarouselLayout();
  });

  window.addEventListener('resize', updateCarouselLayout);

  // Portfolio Modal
  let activeModalItem = null;
  const portfolioModal = document.getElementById('portfolio-modal');

  function openPortfolioModal(item) {
    if (!item || !portfolioModal) return;
    activeModalItem = item;
    document.getElementById('modal-img').src = item.image_url;
    document.getElementById('modal-img').alt = item.title;
    document.getElementById('modal-cat').textContent = NICHE_LABELS[item.category_key] || item.category_key;
    document.getElementById('modal-title').textContent = item.title;
    document.getElementById('modal-desc').textContent = item.description || item.subtitle;
    document.getElementById('modal-lp-headline').textContent = item.preview_headline || item.title;
    document.getElementById('modal-lp-subheadline').textContent = item.preview_subheadline || item.subtitle;
    document.getElementById('modal-lp-price').textContent = item.preview_price || '';
    document.getElementById('modal-lp-old-price').textContent = item.preview_old_price || '';

    const featuresEl = document.getElementById('modal-lp-features');
    const feats = Array.isArray(item.preview_features) ? item.preview_features : [];
    featuresEl.innerHTML = feats.map((f) => `<li>✓ ${escapeHtml(f)}</li>`).join('');

    portfolioModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closePortfolioModal() {
    if (!portfolioModal) return;
    portfolioModal.hidden = true;
    document.body.style.overflow = '';
  }

  document.getElementById('close-portfolio-modal')?.addEventListener('click', closePortfolioModal);
  portfolioModal?.addEventListener('click', (e) => {
    if (e.target === portfolioModal) closePortfolioModal();
  });

  document.getElementById('modal-order-similar-btn')?.addEventListener('click', () => {
    const nicheKey = activeModalItem?.category_key;
    closePortfolioModal();
    if (nicheKey) {
      const radio = document.querySelector(`input[name="niche"][value="${nicheKey}"]`);
      if (radio) {
        radio.checked = true;
        renderSmartNicheFields(nicheKey);
      }
    }
    document.getElementById('order-form-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Testimonials (Real client reviews only)
  function renderTestimonials(items) {
    const wrap = document.getElementById('testimonials-container');
    if (!wrap) return;

    if (!items || items.length === 0) {
      wrap.innerHTML = `
        <div class="testimonials-empty-card">
          <strong>تقييمات العملاء الحقيقيين الموثقة</strong>
          <p>نلتزم بعرض آراء وتجارب عملائنا الحقيقيين فقط بعد تسليم مشاريعهم واعتمادها من الإدارة — لا ننشر أي تقييمات أو أسماء وهمية.</p>
        </div>
      `;
      return;
    }

    wrap.innerHTML = items
      .map((t) => {
        const stars = '★'.repeat(t.rating || 5) + '☆'.repeat(5 - (t.rating || 5));
        const initials = (t.client_name || 'ع').trim().charAt(0);
        const avatarHtml = t.avatar_url
          ? `<img class="testimonial-avatar" src="${escapeHtml(t.avatar_url)}" alt="${escapeHtml(t.client_name)}" loading="lazy" />`
          : `<div class="testimonial-avatar" aria-hidden="true">${escapeHtml(initials)}</div>`;

        return `
          <article class="testimonial-card">
            <div class="testimonial-head">
              ${avatarHtml}
              <div class="testimonial-meta">
                <strong>${escapeHtml(t.client_name)}</strong>
                ${t.client_role ? `<small>${escapeHtml(t.client_role)}</small>` : ''}
                <div class="testimonial-stars" aria-label="تقييم ${t.rating} من 5">${stars}</div>
              </div>
            </div>
            <p class="testimonial-quote">"${escapeHtml(t.quote)}"</p>
          </article>
        `;
      })
      .join('');
  }

  // FAQs Accordion
  function renderFaqs(faqs) {
    const wrap = document.getElementById('faq-list');
    if (!wrap) return;

    wrap.innerHTML = faqs
      .map(
        (item, i) => `
      <div class="faq-item ${i === 0 ? 'open' : ''}">
        <button type="button" class="faq-question" aria-expanded="${i === 0 ? 'true' : 'false'}">
          <span>${escapeHtml(item.q)}</span>
          <span class="faq-toggle-icon">+</span>
        </button>
        <div class="faq-answer" ${i === 0 ? '' : 'hidden'}>
          ${escapeHtml(item.a)}
        </div>
      </div>
    `
      )
      .join('');

    wrap.querySelectorAll('.faq-question').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        const ans = item.querySelector('.faq-answer');
        const isOpen = item.classList.contains('open');
        item.classList.toggle('open', !isOpen);
        btn.setAttribute('aria-expanded', String(!isOpen));
        ans.hidden = isOpen;
      });
    });
  }

  // Smart Dynamic Niche Fields
  // Smart Dynamic Niche Fields & Adaptive Product Form
  function renderSmartNicheFields(nicheKey) {
    const customWrap = document.getElementById('custom-niche-wrap');
    const customInput = document.getElementById('customNiche');
    if (customWrap) {
      const isOther = nicheKey === 'other';
      customWrap.hidden = !isOther;
      if (!isOther && customInput) customInput.value = '';
    }

    const adapt = NICHE_PRODUCT_ADAPTATIONS[nicheKey];
    const prodNameEl = document.getElementById('productName');
    const prodDescEl = document.getElementById('productDescription');
    if (adapt) {
      if (prodNameEl) prodNameEl.placeholder = adapt.namePlaceholder;
      if (prodDescEl) prodDescEl.placeholder = adapt.descPlaceholder;
    }

    const box = document.getElementById('smart-niche-fields');
    if (!box) return;
    const schema = SMART_NICHE_FIELDS[nicheKey];
    if (!schema) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    box.hidden = false;
    box.innerHTML = `
      <p class="smart-niche-title">${escapeHtml(schema.title)}</p>
      <div class="fields-row ${schema.fields.length === 2 ? 'two-col' : ''}">
        ${schema.fields
          .map(
            (f) => `
          <div class="field-group">
            <label for="niche_${escapeHtml(f.key)}">${escapeHtml(f.label)}</label>
            <input type="text" id="niche_${escapeHtml(f.key)}" data-niche-field="${escapeHtml(f.label)}" placeholder="${escapeHtml(f.placeholder)}" />
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  document.querySelectorAll('input[name="niche"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      renderSmartNicheFields(e.target.value);
    });
  });

  // Business Logo Upload & Preview (Business Identity Section)
  const logoInput = document.getElementById('businessLogoInput');
  const logoPreviewBox = document.getElementById('business-logo-preview');

  function renderBusinessLogoPreview() {
    if (!logoPreviewBox) return;
    if (!selectedLogoFile) {
      logoPreviewBox.hidden = true;
      logoPreviewBox.innerHTML = '';
      return;
    }
    logoPreviewBox.hidden = false;
    const reader = new FileReader();
    reader.onload = (ev) => {
      logoPreviewBox.innerHTML = `
        <img src="${ev.target.result}" alt="شعار النشاط التجاري" />
        <span style="font-size:0.84rem;font-weight:700;">${escapeHtml(selectedLogoFile.name)}</span>
        <button type="button" class="logo-remove-btn" id="remove-business-logo-btn">إزالة</button>
      `;
      document.getElementById('remove-business-logo-btn')?.addEventListener('click', () => {
        selectedLogoFile = null;
        if (logoInput) logoInput.value = '';
        renderBusinessLogoPreview();
      });
    };
    reader.readAsDataURL(selectedLogoFile);
  }

  logoInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      selectedLogoFile = file;
    } else {
      selectedLogoFile = null;
    }
    renderBusinessLogoPreview();
  });

  // Color presets
  document.querySelectorAll('.preset-swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById('preferredColors');
      if (input) input.value = btn.dataset.color || '';
    });
  });

  // Multi-image product upload & preview
  const fileInput = document.getElementById('productImages');
  const dropZone = document.getElementById('product-drop-zone');
  const previewsGrid = document.getElementById('product-previews');

  function addProductFiles(fileList) {
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) continue;
      if (selectedFiles.length >= 8) break;
      const duplicate = selectedFiles.some((f) => f.name === file.name && f.size === file.size);
      if (!duplicate) selectedFiles.push(file);
    }
    renderProductPreviews();
  }

  function renderProductPreviews() {
    if (!previewsGrid) return;
    previewsGrid.innerHTML = '';
    selectedFiles.forEach((file, idx) => {
      const card = document.createElement('div');
      card.className = 'preview-thumb-card';
      const img = document.createElement('img');
      img.alt = file.name;
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);

      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'preview-remove-btn';
      rm.textContent = '×';
      rm.setAttribute('aria-label', 'إزالة الصورة');
      rm.addEventListener('click', () => {
        selectedFiles.splice(idx, 1);
        renderProductPreviews();
      });

      card.appendChild(img);
      card.appendChild(rm);
      previewsGrid.appendChild(card);
    });
  }

  fileInput?.addEventListener('change', (e) => {
    addProductFiles(e.target.files);
    e.target.value = '';
  });

  dropZone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone?.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    addProductFiles(e.dataTransfer.files);
  });

  // Order Form Submission
  const orderForm = document.getElementById('client-order-form');
  const formError = document.getElementById('order-form-error');
  const submitBtn = document.getElementById('submit-order-btn');

  function showFormError(msg) {
    if (!formError) return;
    formError.textContent = msg;
    formError.hidden = false;
    formError.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  orderForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (formError) formError.hidden = true;

    const fullName = orderForm.fullName.value.trim();
    const whatsapp = orderForm.whatsapp.value.trim();
    const businessName = orderForm.businessName.value.trim();
    const niche = orderForm.querySelector('input[name="niche"]:checked')?.value || '';
    const customNiche = orderForm.customNiche?.value.trim() || '';
    const productName = orderForm.productName.value.trim();
    const productDescription = orderForm.productDescription.value.trim();
    const offerPrice = orderForm.offerPrice.value.trim();
    const storeWhatsapp = orderForm.storeWhatsapp.value.trim();
    const customerPaymentMethod = orderForm.customerPaymentMethod.value.trim();
    const deliveryInfo = orderForm.deliveryInfo.value.trim();

    if (fullName.length < 3) return showFormError('يرجى إدخال الاسم الكامل.');
    if (whatsapp.replace(/\D/g, '').length < 8) return showFormError('يرجى إدخال رقم WhatsApp صحيح للتواصل معك.');
    if (businessName.length < 2) return showFormError('يرجى إدخال اسم النشاط التجاري.');
    if (!niche) return showFormError('يرجى اختيار مجال النشاط التجاري.');
    if (niche === 'other' && customNiche.length < 2) {
      return showFormError('يرجى تحديد مجال النشاط التجاري في حقل مجال آخر.');
    }
    if (productName.length < 2) return showFormError('يرجى إدخال اسم المنتج أو الخدمة.');
    if (productDescription.length < 10) return showFormError('يرجى كتابة وصف واضح للمنتج ومميزاته.');
    if (!offerPrice) return showFormError('يرجى إدخال سعر العرض.');
    if (selectedFiles.length === 0) return showFormError('يرجى رفع صورة واحدة على الأقل للمنتج.');
    if (storeWhatsapp.replace(/\D/g, '').length < 8) return showFormError('يرجى إدخال رقم WhatsApp لاستقبال طلبات زبائنك.');
    if (!customerPaymentMethod) return showFormError('يرجى تحديد طريقة الدفع التي سيستخدمها زبائنك.');
    if (deliveryInfo.length < 3) return showFormError('يرجى إدخال معلومات التوصيل.');

    const nicheDetails = {};
    document.querySelectorAll('[data-niche-field]').forEach((input) => {
      const val = input.value.trim();
      if (val) nicheDetails[input.dataset.nicheField] = val;
    });

    const fd = new FormData(orderForm);
    fd.delete('productImages');
    fd.delete('businessLogo');
    fd.set('idempotencyKey', idempotencyKey);
    fd.set('nicheDetails', JSON.stringify(nicheDetails));
    if (selectedLogoFile) {
      fd.append('businessLogo', selectedLogoFile);
    }
    for (const file of selectedFiles) {
      fd.append('productImages', file);
    }

    submitBtn.disabled = true;
    const origText = submitBtn.querySelector('span').textContent;
    submitBtn.querySelector('span').textContent = 'جاري حفظ طلبك وضغط الصور...';

    try {
      const res = await fetch('/api/orders', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        showFormError(data.error || 'تعذر إرسال الطلب. تأكد من صحة البيانات.');
        return;
      }

      currentOrderCode = data.orderCode;
      currentOrderWhatsapp = whatsapp;
      showPaymentPanel(data);
    } catch (err) {
      showFormError('حدث خطأ في الاتصال بالخادم. يرجى المحاولة مجدداً.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.querySelector('span').textContent = origText;
    }
  });

  function showPaymentPanel(data) {
    const paymentPanel = document.getElementById('payment-instructions-panel');
    if (!paymentPanel || !orderForm) return;

    orderForm.hidden = true;
    paymentPanel.hidden = false;
    setText('created-order-code', data.orderCode);

    if (data.bank) {
      setText('bank-name-display', data.bank.bankName);
      setText('bank-holder-display', data.bank.bankHolder);
      setText('bank-rib-display', data.bank.bankRib);
      setText('bank-instructions-display', data.bank.bankInstructions);
    }
    if (data.agencyFeeMad) {
      setText('payment-fee-amount', `${data.agencyFeeMad} درهماً مغربياً`);
    }

    const proofFeedback = document.getElementById('proof-upload-feedback');
    if (proofFeedback) proofFeedback.hidden = true;
    paymentPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.getElementById('copy-rib-btn')?.addEventListener('click', () => {
    const rib = document.getElementById('bank-rib-display')?.textContent || '';
    if (!rib) return;
    navigator.clipboard?.writeText(rib).then(() => {
      const btn = document.getElementById('copy-rib-btn');
      if (btn) {
        btn.textContent = 'تم النسخ ✓';
        setTimeout(() => (btn.textContent = 'نسخ'), 1800);
      }
    });
  });

  // Payment proof preview & upload
  const proofInput = document.getElementById('paymentProofInput');
  const proofPreview = document.getElementById('proof-preview-area');
  proofInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!proofPreview) return;
    if (!file) {
      proofPreview.hidden = true;
      proofPreview.innerHTML = '';
      return;
    }
    proofPreview.hidden = false;
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        proofPreview.innerHTML = `<img src="${ev.target.result}" alt="معاينة إثبات التحويل" />`;
      };
      reader.readAsDataURL(file);
    } else {
      proofPreview.innerHTML = `<p style="font-weight:700;color:#061426;">تم اختيار الملف: ${escapeHtml(file.name)}</p>`;
    }
  });

  const proofForm = document.getElementById('payment-proof-form');
  proofForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentOrderCode) return;
    const feedback = document.getElementById('proof-upload-feedback');
    const proofBtn = document.getElementById('submit-proof-btn');
    const file = proofInput?.files?.[0];
    if (!file) {
      feedback.className = 'form-alert error';
      feedback.textContent = 'يرجى اختيار صورة أو ملف PDF لإثبات التحويل.';
      feedback.hidden = false;
      return;
    }

    const fd = new FormData();
    fd.append('paymentProof', file);
    if (currentOrderWhatsapp) fd.append('whatsapp', currentOrderWhatsapp);

    proofBtn.disabled = true;
    proofBtn.querySelector('span').textContent = 'جاري رفع إثبات التحويل...';

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(currentOrderCode)}/payment-proof`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        feedback.className = 'form-alert error';
        feedback.textContent = data.error || 'تعذر رفع إثبات التحويل.';
        feedback.hidden = false;
        return;
      }
      feedback.className = 'form-alert success';
      feedback.textContent = data.message || 'تم استلام إثبات التحويل بنجاح! حالة طلبك الآن قيد مراجعة الدفع.';
      feedback.hidden = false;
    } catch {
      feedback.className = 'form-alert error';
      feedback.textContent = 'حدث خطأ أثناء رفع الملف.';
      feedback.hidden = false;
    } finally {
      proofBtn.disabled = false;
      proofBtn.querySelector('span').textContent = 'إرسال إثبات التحويل للمراجعة';
    }
  });

  document.getElementById('new-order-reset-btn')?.addEventListener('click', () => {
    orderForm.reset();
    selectedFiles = [];
    selectedLogoFile = null;
    renderProductPreviews();
    renderBusinessLogoPreview();
    renderSmartNicheFields('');
    idempotencyKey = createIdempotencyKey();
    currentOrderCode = null;
    currentOrderWhatsapp = null;
    document.getElementById('payment-instructions-panel').hidden = true;
    orderForm.hidden = false;
  });

  // Order Tracking Modal
  const trackModal = document.getElementById('track-modal');
  function openTrackModal() {
    closeMobileDrawer();
    if (!trackModal) return;
    trackModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  document.getElementById('open-track-modal-btn')?.addEventListener('click', openTrackModal);
  document.getElementById('header-track-btn')?.addEventListener('click', openTrackModal);
  document.getElementById('mobile-track-btn')?.addEventListener('click', openTrackModal);
  document.getElementById('close-track-modal')?.addEventListener('click', () => {
    trackModal.hidden = true;
    document.body.style.overflow = '';
  });
  trackModal?.addEventListener('click', (e) => {
    if (e.target === trackModal) {
      trackModal.hidden = true;
      document.body.style.overflow = '';
    }
  });

  document.getElementById('track-order-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('track-error');
    const resEl = document.getElementById('track-result');
    errEl.hidden = true;
    resEl.hidden = true;

    const code = document.getElementById('trackOrderCode').value.trim();
    const wa = document.getElementById('trackWhatsapp').value.trim();

    try {
      const res = await fetch(
        `/api/orders/track?orderCode=${encodeURIComponent(code)}&whatsapp=${encodeURIComponent(wa)}`
      );
      const data = await res.json();
      if (!res.ok) {
        errEl.textContent = data.error || 'تعذر العثور على الطلب.';
        errEl.hidden = false;
        return;
      }

      resEl.hidden = false;
      resEl.innerHTML = `
        <p style="margin:0 0 0.4rem"><strong>النشاط:</strong> ${escapeHtml(data.businessName)} (${escapeHtml(data.productName)})</p>
        <p style="margin:0 0 0.4rem"><strong>الحالة الحالية:</strong> ${escapeHtml(STATUS_ARABIC[data.status] || data.status)}</p>
        <p style="margin:0 0 0.8rem"><strong>إثبات الدفع:</strong> ${data.hasPaymentProof ? 'تم رفعه ✓' : 'لم يُرفع بعد'}</p>
        ${
          !data.hasPaymentProof || data.status === 'NEW'
            ? `<button type="button" class="btn btn-gold btn-sm" id="track-open-payment-btn">فتح تعليمات التحويل ورفع الإيصال</button>`
            : ''
        }
      `;

      document.getElementById('track-open-payment-btn')?.addEventListener('click', () => {
        trackModal.hidden = true;
        document.body.style.overflow = '';
        currentOrderCode = data.orderCode;
        currentOrderWhatsapp = wa;
        showPaymentPanel({
          orderCode: data.orderCode,
          agencyFeeMad: data.agencyFeeMad,
          bank: siteData?.settings
            ? {
                bankName: siteData.settings.bank_name,
                bankHolder: siteData.settings.bank_holder,
                bankRib: siteData.settings.bank_rib,
                bankInstructions: siteData.settings.bank_instructions,
              }
            : null,
        });
      });
    } catch {
      errEl.textContent = 'حدث خطأ في الاتصال بالخادم.';
      errEl.hidden = false;
    }
  });

  // Timed Progressive Reveals & Scroll Spy
  function initTimedReveals() {
    const els = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    document.documentElement.classList.add('anim-ready');

    const revealEl = (el) => {
      const delay = Number(el.dataset.delay || 0);
      if (delay > 0) {
        setTimeout(() => el.classList.add('is-visible'), Math.min(delay, 350));
      } else {
        el.classList.add('is-visible');
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          revealEl(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.02, rootMargin: '120px 0px 120px 0px' }
    );

    els.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 120) {
        revealEl(el);
      } else {
        observer.observe(el);
      }
    });

    // Guarantee visibility on scroll even for tall sections
    let revealCheckPending = false;
    window.addEventListener(
      'scroll',
      () => {
        if (revealCheckPending) return;
        revealCheckPending = true;
        requestAnimationFrame(() => {
          revealCheckPending = false;
          for (const el of els) {
            if (el.classList.contains('is-visible')) continue;
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight + 140) {
              revealEl(el);
              observer.unobserve(el);
            }
          }
        });
      },
      { passive: true }
    );

    // Active nav link highlight while scrolling
    const navLinks = Array.from(document.querySelectorAll('.desktop-nav .nav-link'));
    const sections = navLinks
      .map((link) => {
        const id = link.getAttribute('href')?.replace('#', '');
        return id ? { link, el: document.getElementById(id) } : null;
      })
      .filter((x) => x && x.el);

    if (sections.length) {
      const spy = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const hit = sections.find((s) => s.el === entry.target);
            if (!hit) continue;
            navLinks.forEach((l) => l.classList.remove('active'));
            hit.link.classList.add('active');
          }
        },
        { rootMargin: '-35% 0px -55% 0px' }
      );
      sections.forEach((s) => spy.observe(s.el));
    }
  }

  // Initialize
  initTimedReveals();
  initVideoPlayer();
  loadSiteData();
})();
