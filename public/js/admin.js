(() => {
  'use strict';

  const STATUS_LABELS = {
    NEW: 'جديد (NEW)',
    PAYMENT_REVIEW: 'مراجعة الدفع',
    PAID: 'مدفوع',
    IN_PROGRESS: 'قيد التنفيذ',
    COMPLETED: 'مكتمل',
  };

  const NICHE_LABELS = {
    electronics: 'الإلكترونيات',
    kitchenware: 'الأواني المنزلية',
    cars: 'السيارات',
    furniture: 'الأثاث',
    fashion: 'الأزياء والملابس',
    other: 'مجال آخر',
  };

  const NICHE_FIELD_LABELS = {
    warranty: 'مدة الضمان',
    specs: 'أهم المواصفات التقنية',
    boxContents: 'محتويات العلبة / الملحقات',
    material: 'المادة / الخامة',
    piecesCount: 'عدد القطع',
    compatibility: 'الاستخدام والعناية',
    carModelYear: 'الموديل / الفئة المتوافقة',
    serviceType: 'نوع العرض',
    inspectionNote: 'حالة الفحص أو الضمان',
    dimensions: 'الأبعاد والمقاسات',
    materials: 'نوع الخشب والقماش',
    assembly: 'التركيب والتوصيل',
    sizes: 'المقاسات المتوفرة',
    colors: 'الألوان المتاحة',
    fabric: 'نوع القماش والخامة',
    targetAudience: 'الفئة المستهدفة',
    uniqueSellingPoint: 'أقوى ميزة تنافسية',
  };

  let currentStatusFilter = '';
  let currentSearch = '';
  let portfolioCache = [];
  let testimonialsCache = [];
  let faqListState = [];

  const loginScreen = document.getElementById('login-screen');
  const adminApp = document.getElementById('admin-app');

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !url.includes('/login')) {
      showLogin();
      throw new Error(data.error || 'انتهت الجلسة');
    }
    if (!res.ok) throw new Error(data.error || 'حدث خطأ');
    return data;
  }

  function showLogin() {
    loginScreen.hidden = false;
    adminApp.hidden = true;
  }

  function showDashboard(username) {
    loginScreen.hidden = true;
    adminApp.hidden = false;
    document.getElementById('admin-user-badge').textContent = username || 'admin';
    refreshAll();
  }

  // Auth boot
  async function checkSession() {
    try {
      const me = await api('/api/admin/me');
      showDashboard(me.username);
    } catch {
      showLogin();
    }
  }

  document.getElementById('admin-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.hidden = true;
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    try {
      const data = await api('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      showDashboard(data.username);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    }
  });

  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    showLogin();
  });

  // Tab navigation
  const TAB_TITLES = {
    orders: 'إدارة الطلبات والمدفوعات',
    video: 'إدارة الفيديو التعريفي',
    portfolio: 'إدارة معرض الأعمال',
    testimonials: 'إدارة آراء العملاء الحقيقيين',
    settings: 'محتوى الموقع وإعدادات التحويل البنكي',
    security: 'الأمان وكلمة المرور',
  };

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.nav-tab').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => {
        p.hidden = p.id !== `tab-${tab}`;
      });
      document.getElementById('page-title').textContent = TAB_TITLES[tab] || '';
    });
  });

  // Notifications
  const notifDropdown = document.getElementById('notif-dropdown');
  document.getElementById('notif-toggle-btn')?.addEventListener('click', () => {
    notifDropdown.hidden = !notifDropdown.hidden;
  });

  document.getElementById('mark-notifs-read')?.addEventListener('click', async () => {
    await api('/api/admin/notifications/mark-read', { method: 'POST' });
    loadSummary();
  });

  async function loadSummary() {
    const data = await api('/api/admin/summary');
    const c = data.counts || {};
    document.getElementById('kpi-grid').innerHTML = `
      <div class="kpi-card"><span>إجمالي الطلبات</span><strong>${data.totalOrders}</strong></div>
      <div class="kpi-card"><span>جديد (NEW)</span><strong>${c.NEW || 0}</strong></div>
      <div class="kpi-card"><span>مراجعة الدفع</span><strong>${c.PAYMENT_REVIEW || 0}</strong></div>
      <div class="kpi-card"><span>مدفوع (PAID)</span><strong>${c.PAID || 0}</strong></div>
      <div class="kpi-card"><span>قيد التنفيذ</span><strong>${c.IN_PROGRESS || 0}</strong></div>
      <div class="kpi-card"><span>مكتمل</span><strong>${c.COMPLETED || 0}</strong></div>
    `;

    const badge = document.getElementById('notif-count');
    if (data.unreadNotifications > 0) {
      badge.textContent = data.unreadNotifications;
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }

    const list = document.getElementById('notif-list');
    if (!data.recentNotifications?.length) {
      list.innerHTML = '<div class="notif-item">لا توجد إشعارات بعد.</div>';
    } else {
      list.innerHTML = data.recentNotifications
        .map(
          (n) => `
        <div class="notif-item ${n.is_read ? '' : 'unread'}">
          <strong>${escapeHtml(n.title)}</strong>
          <div>${escapeHtml(n.message)}</div>
          <small style="color:#64748b">${escapeHtml(n.created_at)}</small>
        </div>
      `
        )
        .join('');
    }
  }

  // Orders list & inspector
  async function loadOrders() {
    const qs = new URLSearchParams();
    if (currentStatusFilter) qs.set('status', currentStatusFilter);
    if (currentSearch) qs.set('q', currentSearch);

    const data = await api(`/api/admin/orders?${qs.toString()}`);
    const tbody = document.getElementById('orders-tbody');
    if (!data.orders.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#64748b;">لا توجد طلبات مطابقة.</td></tr>';
      return;
    }

    tbody.innerHTML = data.orders
      .map(
        (o) => `
      <tr>
        <td><strong dir="ltr">${escapeHtml(o.order_code)}</strong>${o.is_read ? '' : ' <span style="color:#dc2626">●</span>'}</td>
        <td>
          <strong>${escapeHtml(o.full_name)}</strong><br/>
          <small>${escapeHtml(o.business_name)} • <span dir="ltr">${escapeHtml(o.whatsapp)}</span></small>
        </td>
        <td>
          <strong>${escapeHtml(o.product_name)}</strong><br/>
          <small>${escapeHtml(NICHE_LABELS[o.niche] || o.niche)}${o.custom_niche ? `: ${escapeHtml(o.custom_niche)}` : ''}</small>
        </td>
        <td>${escapeHtml(o.offer_price)}</td>
        <td>
          <small>صور المنتج: ${o.product_images_count}${o.business_logo_count ? ' • شعار ✓' : ''}</small><br/>
          <small style="color:${o.payment_proofs_count ? '#123c32' : '#d94a4a'};font-weight:700;">
            إثبات الدفع: ${o.payment_proofs_count ? 'مرفوع ✓' : 'غير مرفوع'}
          </small>
        </td>
        <td><span class="status-pill st-${escapeHtml(o.status)}">${escapeHtml(STATUS_LABELS[o.status] || o.status)}</span></td>
        <td><small>${escapeHtml(o.created_at)}</small></td>
        <td>
          <button type="button" class="btn btn-gold btn-sm js-open-order" data-id="${o.id}">عرض وإدارة</button>
        </td>
      </tr>
    `
      )
      .join('');

    tbody.querySelectorAll('.js-open-order').forEach((btn) => {
      btn.addEventListener('click', () => openOrderDetail(Number(btn.dataset.id)));
    });
  }

  document.querySelectorAll('#status-filter-chips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#status-filter-chips .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      currentStatusFilter = chip.dataset.status || '';
      loadOrders();
    });
  });

  let searchTimer;
  document.getElementById('orders-search')?.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentSearch = e.target.value.trim();
      loadOrders();
    }, 250);
  });

  const detailModal = document.getElementById('order-detail-modal');
  document.getElementById('close-order-detail')?.addEventListener('click', () => {
    detailModal.hidden = true;
  });
  detailModal?.addEventListener('click', (e) => {
    if (e.target === detailModal) detailModal.hidden = true;
  });

  async function openOrderDetail(id) {
    const data = await api(`/api/admin/orders/${id}`);
    const o = data.order;
    const files = data.files || [];
    const productFiles = files.filter((f) => f.file_kind === 'PRODUCT_IMAGE');
    const logoFiles = files.filter((f) => f.file_kind === 'BUSINESS_LOGO');
    const proofFiles = files.filter((f) => f.file_kind === 'PAYMENT_PROOF');

    const nicheEntries = Object.entries(o.nicheDetails || {});
    const nicheHtml = nicheEntries.length
      ? nicheEntries
          .map(([k, v]) => `
            <div class="detail-field">
              <span>${escapeHtml(NICHE_FIELD_LABELS[k] || k)}</span>
              <strong>${escapeHtml(v || '-')}</strong>
            </div>
          `)
          .join('')
      : '<div class="muted">لا توجد حقول إضافية</div>';

    const nicheDisplay = o.custom_niche
      ? `${NICHE_LABELS[o.niche] || o.niche} (${o.custom_niche})`
      : (NICHE_LABELS[o.niche] || o.niche);

    const body = document.getElementById('order-detail-body');
    body.innerHTML = `
      <div class="order-detail-header">
        <div>
          <span class="detail-eyebrow">تفاصيل الطلب</span>
          <h2>طلب <span dir="ltr">${escapeHtml(o.order_code)}</span></h2>
          <small>تاريخ الإنشاء: ${escapeHtml(o.created_at || '-')}</small>
        </div>
        <span class="status-pill st-${escapeHtml(o.status)}">${escapeHtml(STATUS_LABELS[o.status] || o.status)}</span>
      </div>

      <div class="detail-section">
        <h4>1. معلومات العميل وهوية النشاط التجاري</h4>
        <div class="detail-kv-grid">
          <div class="detail-field"><span>الاسم الكامل</span><strong>${escapeHtml(o.full_name)}</strong></div>
          <div class="detail-field"><span>WhatsApp العميل</span><strong><a href="https://wa.me/${escapeHtml(o.whatsapp.replace(/\D/g, ''))}" target="_blank" dir="ltr">${escapeHtml(o.whatsapp)}</a></strong></div>
          <div class="detail-field"><span>اسم النشاط التجاري</span><strong>${escapeHtml(o.business_name)}</strong></div>
          <div class="detail-field"><span>مجال النشاط</span><strong>${escapeHtml(nicheDisplay)}</strong></div>
        </div>
        ${
          logoFiles.length
            ? `<div style="margin-top:0.85rem;">
                <strong>شعار النشاط التجاري:</strong>
                <div class="detail-files-grid" style="margin-top:0.45rem;">
                  ${logoFiles
                    .map(
                      (f) => `
                    <div class="detail-file-card">
                      <a href="/api/admin/files/${f.id}" target="_blank">
                        <img src="/api/admin/files/${f.id}" alt="${escapeHtml(f.original_name)}" style="object-fit:contain;padding:6px;background:#fff;" />
                        <span>فتح / تحميل الشعار</span>
                      </a>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>`
            : '<p class="muted" style="margin:0.65rem 0 0;">لم يرفق العميل شعاراً للنشاط التجاري.</p>'
        }
      </div>

      <div class="detail-section">
        <h4>2. الحقول الذكية الخاصة بالمجال</h4>
        <div class="detail-kv-grid">${nicheHtml}</div>
      </div>

      <div class="detail-section">
        <h4>3. معلومات المنتج وإعدادات صفحة الهبوط</h4>
        <div class="detail-kv-grid">
          <div class="detail-field"><span>اسم المنتج أو الخدمة</span><strong>${escapeHtml(o.product_name)}</strong></div>
          <div class="detail-field"><span>السعر الأصلي / سعر العرض</span><strong>${escapeHtml(o.original_price || '-')} / ${escapeHtml(o.offer_price)}</strong></div>
          <div class="detail-field"><span>WhatsApp استقبال طلبات الزبائن</span><strong dir="ltr">${escapeHtml(o.store_whatsapp)}</strong></div>
          <div class="detail-field"><span>طريقة دفع زبائن العميل</span><strong>${escapeHtml(o.customer_payment_method)}</strong></div>
          <div class="detail-field"><span>معلومات التوصيل</span><strong>${escapeHtml(o.delivery_info)}</strong></div>
          <div class="detail-field"><span>الألوان المفضلة</span><strong>${escapeHtml(o.preferred_colors || '-')}</strong></div>
        </div>
        <div class="detail-text-block"><span>وصف المنتج والمميزات</span><p>${escapeHtml(o.product_description)}</p></div>
        ${o.notes ? `<div class="detail-text-block"><span>ملاحظات العميل الإضافية</span><p>${escapeHtml(o.notes)}</p></div>` : ''}
      </div>

      <div class="detail-section">
        <h4>4. صور المنتج المرفوعة (${productFiles.length})</h4>
        <div class="detail-files-grid">
          ${
            productFiles.length
              ? productFiles
                  .map(
                    (f) => `
              <div class="detail-file-card">
                <a href="/api/admin/files/${f.id}" target="_blank">
                  <img src="/api/admin/files/${f.id}" alt="${escapeHtml(f.original_name)}" />
                  <span>فتح / تحميل</span>
                </a>
              </div>
            `
                  )
                  .join('')
              : '<p class="muted">لا توجد صور مرفوعة</p>'
          }
        </div>
      </div>

      <div class="detail-section">
        <h4>5. إثبات الدفع مقابل خدمة الوكالة (${o.agency_fee_mad} DH)</h4>
        <div class="detail-files-grid">
          ${
            proofFiles.length
              ? proofFiles
                  .map((f) =>
                    f.mime_type === 'application/pdf'
                      ? `<div class="detail-file-card" style="padding:1rem;"><a href="/api/admin/files/${f.id}" target="_blank">📄 فتح ملف PDF لإثبات التحويل</a></div>`
                      : `<div class="detail-file-card"><a href="/api/admin/files/${f.id}" target="_blank"><img src="/api/admin/files/${f.id}" alt="إثبات التحويل" /><span>عرض إيصال التحويل</span></a></div>`
                  )
                  .join('')
              : '<p style="color:#b91c1c;font-weight:700;">لم يتم رفع إثبات التحويل البنكي بعد.</p>'
          }
        </div>
      </div>

      <div class="detail-section">
        <h4>6. تحديث حالة المشروع والملاحظات الداخلية</h4>
        <div class="row-2">
          <div class="field">
            <label for="detail-status-select">حالة الطلب</label>
            <select id="detail-status-select">
              <option value="NEW" ${o.status === 'NEW' ? 'selected' : ''}>NEW (جديد)</option>
              <option value="PAYMENT_REVIEW" ${o.status === 'PAYMENT_REVIEW' ? 'selected' : ''}>PAYMENT_REVIEW (مراجعة الدفع)</option>
              <option value="PAID" ${o.status === 'PAID' ? 'selected' : ''}>PAID (تم التحقق من الدفع)</option>
              <option value="IN_PROGRESS" ${o.status === 'IN_PROGRESS' ? 'selected' : ''}>IN_PROGRESS (قيد التطوير)</option>
              <option value="COMPLETED" ${o.status === 'COMPLETED' ? 'selected' : ''}>COMPLETED (مكتمل)</option>
            </select>
          </div>
          <div class="field">
            <label for="detail-admin-notes">ملاحظات الإدارة</label>
            <input type="text" id="detail-admin-notes" value="${escapeHtml(o.admin_notes)}" placeholder="ملاحظة داخلية..." />
          </div>
        </div>
        <div class="btn-row" style="margin-top:1rem;justify-content:space-between;">
          <button type="button" class="btn btn-gold" id="save-order-status-btn">حفظ التحديث</button>
          <button type="button" class="btn btn-danger" id="delete-order-btn">حذف الطلب</button>
        </div>
      </div>
    `;

    detailModal.hidden = false;
    loadSummary();
    loadOrders();

    document.getElementById('save-order-status-btn').addEventListener('click', async () => {
      const status = document.getElementById('detail-status-select').value;
      const adminNotes = document.getElementById('detail-admin-notes').value;
      await api(`/api/admin/orders/${o.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, adminNotes }),
      });
      detailModal.hidden = true;
      loadSummary();
      loadOrders();
    });

    document.getElementById('delete-order-btn').addEventListener('click', async () => {
      if (!confirm('هل أنت متأكد من حذف هذا الطلب وملفاته نهائياً؟')) return;
      await api(`/api/admin/orders/${o.id}`, { method: 'DELETE' });
      detailModal.hidden = true;
      loadSummary();
      loadOrders();
    });
  }

  // Video Manager
  function showFeedback(elId, msg, isErr = false) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = isErr ? 'alert error' : 'alert success';
    el.textContent = msg;
    el.hidden = false;
  }

  document.getElementById('video-upload-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = document.getElementById('admin-video-file').files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('video', file);
    try {
      const res = await api('/api/admin/video/upload', { method: 'POST', body: fd });
      document.getElementById('admin-video-preview').src = res.videoUrl;
      showFeedback('video-feedback', 'تم رفع وتفعيل الفيديو التعريفي الجديد بنجاح.');
    } catch (err) {
      showFeedback('video-feedback', err.message, true);
    }
  });

  document.getElementById('poster-upload-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = document.getElementById('admin-poster-file').files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('poster', file);
    try {
      const res = await api('/api/admin/video/poster', { method: 'POST', body: fd });
      document.getElementById('admin-video-preview').poster = res.posterUrl;
      showFeedback('video-feedback', 'تم تحديث الصورة المصغرة للفيديو بنجاح.');
    } catch (err) {
      showFeedback('video-feedback', err.message, true);
    }
  });

  document.getElementById('video-copy-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bullets = document
      .getElementById('cfg-video-bullets')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video_title: document.getElementById('cfg-video-title').value,
          video_description: document.getElementById('cfg-video-desc').value,
          video_bullets_json: JSON.stringify(bullets),
        }),
      });
      showFeedback('video-feedback', 'تم حفظ نصوص قسم الفيديو.');
    } catch (err) {
      showFeedback('video-feedback', err.message, true);
    }
  });

  // Portfolio Manager
  async function loadPortfolioAdmin() {
    const data = await api('/api/admin/portfolio');
    portfolioCache = data.items || [];
    const list = document.getElementById('admin-portfolio-list');
    list.innerHTML = portfolioCache
      .map(
        (item) => `
      <div class="mini-item-card">
        <div style="display:flex;align-items:center;gap:0.75rem;">
          <img class="mini-item-thumb" src="${escapeHtml(item.image_url)}" alt="" />
          <div>
            <strong>${escapeHtml(item.title)}</strong>
            <div class="muted">${escapeHtml(NICHE_LABELS[item.category_key] || item.category_key)} • ${item.is_active ? 'منشور' : 'مخفي'}</div>
          </div>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-outline btn-sm js-edit-port" data-id="${item.id}">تعديل</button>
          <button type="button" class="btn btn-danger btn-sm js-del-port" data-id="${item.id}">حذف</button>
        </div>
      </div>
    `
      )
      .join('');

    list.querySelectorAll('.js-edit-port').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = portfolioCache.find((x) => x.id === Number(btn.dataset.id));
        if (!item) return;
        document.getElementById('port-form-title').textContent = `تعديل: ${item.title}`;
        document.getElementById('port-id').value = item.id;
        document.getElementById('port-title').value = item.title;
        document.getElementById('port-category').value = item.category_key;
        document.getElementById('port-subtitle').value = item.subtitle;
        document.getElementById('port-desc').value = item.description;
        document.getElementById('port-preview-headline').value = item.preview_headline;
        document.getElementById('port-price').value = item.preview_price;
        document.getElementById('port-old-price').value = item.preview_old_price;
        try {
          document.getElementById('port-features').value = JSON.parse(item.preview_features_json || '[]').join('\n');
        } catch {
          document.getElementById('port-features').value = '';
        }
        document.getElementById('port-order').value = item.sort_order;
        document.getElementById('port-active').value = String(item.is_active);
      });
    });

    list.querySelectorAll('.js-del-port').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('حذف هذا النموذج من المعرض؟')) return;
        await api(`/api/admin/portfolio/${btn.dataset.id}`, { method: 'DELETE' });
        loadPortfolioAdmin();
      });
    });
  }

  document.getElementById('port-reset-btn')?.addEventListener('click', () => {
    document.getElementById('portfolio-form').reset();
    document.getElementById('port-id').value = '';
    document.getElementById('port-form-title').textContent = 'إضافة نموذج جديد للمعرض';
  });

  document.getElementById('portfolio-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('port-id').value;
    const fd = new FormData();
    fd.append('title', document.getElementById('port-title').value);
    fd.append('categoryKey', document.getElementById('port-category').value);
    fd.append('subtitle', document.getElementById('port-subtitle').value);
    fd.append('description', document.getElementById('port-desc').value);
    fd.append('previewHeadline', document.getElementById('port-preview-headline').value);
    fd.append('previewPrice', document.getElementById('port-price').value);
    fd.append('previewOldPrice', document.getElementById('port-old-price').value);
    fd.append('previewFeaturesText', document.getElementById('port-features').value);
    fd.append('sortOrder', document.getElementById('port-order').value);
    fd.append('isActive', document.getElementById('port-active').value);
    const file = document.getElementById('port-image').files?.[0];
    if (file) fd.append('image', file);

    try {
      await api(id ? `/api/admin/portfolio/${id}` : '/api/admin/portfolio', {
        method: id ? 'PUT' : 'POST',
        body: fd,
      });
      showFeedback('port-feedback', 'تم حفظ نموذج المعرض بنجاح.');
      document.getElementById('port-reset-btn').click();
      loadPortfolioAdmin();
    } catch (err) {
      showFeedback('port-feedback', err.message, true);
    }
  });

  // Testimonials Manager (Real reviews only)
  async function loadTestimonialsAdmin() {
    const data = await api('/api/admin/testimonials');
    testimonialsCache = data.items || [];
    const list = document.getElementById('admin-testimonials-list');
    if (!testimonialsCache.length) {
      list.innerHTML = '<p class="muted">لا توجد تقييمات مضافة بعد. أضف فقط تقييمات العملاء الحقيقيين.</p>';
      return;
    }

    list.innerHTML = testimonialsCache
      .map(
        (t) => `
      <div class="mini-item-card">
        <div>
          <strong>${escapeHtml(t.client_name)}</strong> (${'★'.repeat(t.rating)})
          <div class="muted">${escapeHtml(t.quote)}</div>
          <small style="color:${t.is_published ? '#15803d' : '#64748b'};font-weight:700;">${t.is_published ? 'منشور' : 'مخفي'}</small>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-outline btn-sm js-edit-testi" data-id="${t.id}">تعديل</button>
          <button type="button" class="btn btn-danger btn-sm js-del-testi" data-id="${t.id}">حذف</button>
        </div>
      </div>
    `
      )
      .join('');

    list.querySelectorAll('.js-edit-testi').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = testimonialsCache.find((x) => x.id === Number(btn.dataset.id));
        if (!t) return;
        document.getElementById('testi-form-title').textContent = `تعديل تقييم: ${t.client_name}`;
        document.getElementById('testi-id').value = t.id;
        document.getElementById('testi-name').value = t.client_name;
        document.getElementById('testi-role').value = t.client_role;
        document.getElementById('testi-rating').value = String(t.rating);
        document.getElementById('testi-published').value = String(t.is_published);
        document.getElementById('testi-quote').value = t.quote;
      });
    });

    list.querySelectorAll('.js-del-testi').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('حذف هذا التقييم؟')) return;
        await api(`/api/admin/testimonials/${btn.dataset.id}`, { method: 'DELETE' });
        loadTestimonialsAdmin();
      });
    });
  }

  document.getElementById('testi-reset-btn')?.addEventListener('click', () => {
    document.getElementById('testimonial-form').reset();
    document.getElementById('testi-id').value = '';
    document.getElementById('testi-form-title').textContent = 'إضافة تقييم عميل حقيقي';
  });

  document.getElementById('testimonial-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('testi-id').value;
    const fd = new FormData();
    fd.append('clientName', document.getElementById('testi-name').value);
    fd.append('clientRole', document.getElementById('testi-role').value);
    fd.append('rating', document.getElementById('testi-rating').value);
    fd.append('isPublished', document.getElementById('testi-published').value);
    fd.append('quote', document.getElementById('testi-quote').value);
    const file = document.getElementById('testi-avatar').files?.[0];
    if (file) fd.append('avatar', file);

    try {
      await api(id ? `/api/admin/testimonials/${id}` : '/api/admin/testimonials', {
        method: id ? 'PUT' : 'POST',
        body: fd,
      });
      showFeedback('testi-feedback', 'تم حفظ تقييم العميل بنجاح.');
      document.getElementById('testi-reset-btn').click();
      loadTestimonialsAdmin();
    } catch (err) {
      showFeedback('testi-feedback', err.message, true);
    }
  });

  // Site Settings & FAQ Editor
  async function loadSettingsAdmin() {
    const { settings } = await api('/api/admin/settings');
    const keys = [
      'bank_name',
      'bank_holder',
      'bank_rib',
      'bank_instructions',
      'package_price_mad',
      'hero_badge',
      'hero_brand',
      'hero_title',
      'hero_subtitle',
      'package_banner_text',
      'footer_tagline',
      'agency_whatsapp',
      'facebook_url',
      'instagram_url',
      'youtube_url',
      'working_hours',
    ];
    for (const k of keys) {
      const el = document.getElementById(`set-${k}`);
      if (el && settings[k] !== undefined) el.value = settings[k];
    }

    document.getElementById('cfg-video-title').value = settings.video_title || '';
    document.getElementById('cfg-video-desc').value = settings.video_description || '';
    try {
      document.getElementById('cfg-video-bullets').value = JSON.parse(settings.video_bullets_json || '[]').join('\n');
    } catch {
      document.getElementById('cfg-video-bullets').value = '';
    }

    const previewVid = document.getElementById('admin-video-preview');
    if (previewVid) {
      previewVid.src = settings.video_url || '';
      previewVid.poster = settings.video_poster_url || '';
    }

    try {
      faqListState = JSON.parse(settings.faqs_json || '[]');
    } catch {
      faqListState = [];
    }
    renderFaqEditor();
  }

  function renderFaqEditor() {
    const wrap = document.getElementById('faq-editor-list');
    wrap.innerHTML = faqListState
      .map(
        (item, idx) => `
      <div class="faq-edit-row" data-idx="${idx}">
        <div class="field">
          <label>السؤال ${idx + 1}</label>
          <input type="text" class="faq-q-input" value="${escapeHtml(item.q)}" />
        </div>
        <div class="field">
          <label>الإجابة</label>
          <textarea class="faq-a-input" rows="2">${escapeHtml(item.a)}</textarea>
        </div>
        <button type="button" class="btn btn-danger btn-sm js-remove-faq" style="align-self:flex-start;">حذف السؤال</button>
      </div>
    `
      )
      .join('');

    wrap.querySelectorAll('.js-remove-faq').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.closest('.faq-edit-row').dataset.idx);
        faqListState.splice(idx, 1);
        renderFaqEditor();
      });
    });
  }

  document.getElementById('add-faq-row-btn')?.addEventListener('click', () => {
    syncFaqFromDom();
    faqListState.push({ q: '', a: '' });
    renderFaqEditor();
  });

  function syncFaqFromDom() {
    const rows = document.querySelectorAll('#faq-editor-list .faq-edit-row');
    faqListState = Array.from(rows)
      .map((row) => ({
        q: row.querySelector('.faq-q-input').value.trim(),
        a: row.querySelector('.faq-a-input').value.trim(),
      }))
      .filter((x) => x.q || x.a);
  }

  document.getElementById('site-settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    syncFaqFromDom();
    const form = e.target;
    const payload = {
      faqs_json: JSON.stringify(faqListState.filter((x) => x.q && x.a)),
    };
    new FormData(form).forEach((val, key) => {
      payload[key] = val;
    });

    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      showFeedback('settings-feedback', 'تم حفظ جميع إعدادات الموقع وبنك الوكالة بنجاح.');
    } catch (err) {
      showFeedback('settings-feedback', err.message, true);
    }
  });

  // Change Password
  document.getElementById('change-password-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await api('/api/admin/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: document.getElementById('cur-pass').value,
          newPassword: document.getElementById('new-pass').value,
        }),
      });
      e.target.reset();
      showFeedback('pass-feedback', data.message);
    } catch (err) {
      showFeedback('pass-feedback', err.message, true);
    }
  });

  async function refreshAll() {
    await Promise.all([
      loadSummary(),
      loadOrders(),
      loadPortfolioAdmin(),
      loadTestimonialsAdmin(),
      loadSettingsAdmin(),
    ]);
  }

  // Poll notifications & summary every 20 seconds while logged in
  setInterval(() => {
    if (!adminApp.hidden) {
      loadSummary().catch(() => {});
    }
  }, 20000);

  checkSession();
})();
