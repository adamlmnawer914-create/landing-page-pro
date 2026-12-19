const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const config = require('../config');
const { db, getSettingsMap } = require('../db');
const {
  verifyPassword,
  hashPassword,
  setSessionCookie,
  clearSessionCookie,
  requireAdmin,
  createRateLimiter,
  sanitizeText,
} = require('../security');
const {
  memoryImageUpload,
  videoUpload,
  optimizeAndSaveImage,
} = require('../upload');

const router = express.Router();

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'تم حظر محاولات تسجيل الدخول مؤقتاً لكثرة المحاولات. حاول بعد 15 دقيقة.',
});

router.post('/login', loginLimiter, (req, res) => {
  const username = sanitizeText(req.body.username, 60);
  const password = String(req.body.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' });
  }

  const user = db.prepare('SELECT * FROM admin_users WHERE username = ?').get(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
  }

  setSessionCookie(res, user);
  res.json({ ok: true, username: user.username });
});

router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ username: req.admin.username });
});

router.post('/change-password', requireAdmin, (req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' });
  }
  const user = db.prepare('SELECT * FROM admin_users WHERE id = ?').get(req.admin.id);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
  }
  db.prepare("UPDATE admin_users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(newPassword),
    user.id
  );
  res.json({ ok: true, message: 'تم تحديث كلمة المرور بنجاح.' });
});

// Dashboard overview + notifications
router.get('/summary', requireAdmin, (_req, res) => {
  const statusCountsRows = db
    .prepare('SELECT status, COUNT(*) AS cnt FROM orders GROUP BY status')
    .all();
  const counts = { NEW: 0, PAYMENT_REVIEW: 0, PAID: 0, IN_PROGRESS: 0, COMPLETED: 0 };
  for (const r of statusCountsRows) counts[r.status] = r.cnt;

  const totalOrders = Object.values(counts).reduce((a, b) => a + b, 0);
  const unreadNotifications = db
    .prepare('SELECT COUNT(*) AS cnt FROM admin_notifications WHERE is_read = 0')
    .get().cnt;
  const recentNotifications = db
    .prepare('SELECT * FROM admin_notifications ORDER BY id DESC LIMIT 15')
    .all();

  res.json({
    totalOrders,
    counts,
    unreadNotifications,
    recentNotifications,
  });
});

router.post('/notifications/mark-read', requireAdmin, (_req, res) => {
  db.prepare('UPDATE admin_notifications SET is_read = 1 WHERE is_read = 0').run();
  res.json({ ok: true });
});

// Orders list + filter
router.get('/orders', requireAdmin, (req, res) => {
  const status = sanitizeText(req.query.status, 30);
  const search = sanitizeText(req.query.q, 80);

  let sql = `
    SELECT o.*,
      (SELECT COUNT(*) FROM order_files f WHERE f.order_id = o.id AND f.file_kind = 'PRODUCT_IMAGE') AS product_images_count,
      (SELECT COUNT(*) FROM order_files f WHERE f.order_id = o.id AND f.file_kind = 'BUSINESS_LOGO') AS business_logo_count,
      (SELECT COUNT(*) FROM order_files f WHERE f.order_id = o.id AND f.file_kind = 'PAYMENT_PROOF') AS payment_proofs_count
    FROM orders o
    WHERE 1=1
  `;
  const params = [];

  if (status && config.ORDER_STATUSES.includes(status)) {
    sql += ' AND o.status = ?';
    params.push(status);
  }
  if (search) {
    sql += ' AND (o.order_code LIKE ? OR o.full_name LIKE ? OR o.business_name LIKE ? OR o.whatsapp LIKE ? OR o.product_name LIKE ? OR o.custom_niche LIKE ?)';
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern, pattern, pattern);
  }
  sql += ' ORDER BY o.id DESC';

  const orders = db.prepare(sql).all(...params);
  res.json({ orders });
});

// Single order detail with files
router.get('/orders/:id', requireAdmin, (req, res) => {
  const orderId = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) {
    return res.status(404).json({ error: 'الطلب غير موجود.' });
  }

  db.prepare('UPDATE orders SET is_read = 1 WHERE id = ?').run(orderId);
  db.prepare('UPDATE admin_notifications SET is_read = 1 WHERE order_id = ?').run(orderId);

  const files = db
    .prepare('SELECT id, file_kind, stored_filename, original_name, mime_type, size_bytes, created_at FROM order_files WHERE order_id = ? ORDER BY id ASC')
    .all(orderId);

  let nicheDetails = {};
  try {
    nicheDetails = JSON.parse(order.niche_details_json || '{}');
  } catch {
    nicheDetails = {};
  }

  res.json({
    order: {
      ...order,
      nicheDetails,
    },
    files,
  });
});

// Secure download / view of private order files & payment proofs
router.get('/files/:fileId', requireAdmin, (req, res) => {
  const fileId = Number(req.params.fileId);
  const file = db.prepare('SELECT * FROM order_files WHERE id = ?').get(fileId);
  if (!file) {
    return res.status(404).json({ error: 'الملف غير موجود.' });
  }

  const baseDir =
    file.file_kind === 'PAYMENT_PROOF' ? config.PROOFS_STORAGE_DIR : config.ORDERS_STORAGE_DIR;
  const safeName = path.basename(file.stored_filename);
  const fullPath = path.join(baseDir, safeName);

  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'الملف غير متوفر على الخادم.' });
  }

  res.setHeader('Content-Type', file.mime_type);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.original_name)}"`);
  res.sendFile(fullPath);
});

// Update order status & admin notes
router.patch('/orders/:id', requireAdmin, (req, res) => {
  const orderId = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) {
    return res.status(404).json({ error: 'الطلب غير موجود.' });
  }

  const nextStatus = req.body.status ? sanitizeText(req.body.status, 30) : order.status;
  if (!config.ORDER_STATUSES.includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة الطلب غير صالحة.' });
  }

  const adminNotes = req.body.adminNotes !== undefined
    ? sanitizeText(req.body.adminNotes, 2000)
    : order.admin_notes;

  db.prepare(
    `UPDATE orders SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(nextStatus, adminNotes, orderId);

  res.json({ ok: true, status: nextStatus, adminNotes });
});

router.delete('/orders/:id', requireAdmin, (req, res) => {
  const orderId = Number(req.params.id);
  const files = db.prepare('SELECT file_kind, stored_filename FROM order_files WHERE order_id = ?').all(orderId);
  const info = db.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'الطلب غير موجود.' });
  }
  for (const f of files) {
    const baseDir = f.file_kind === 'PAYMENT_PROOF' ? config.PROOFS_STORAGE_DIR : config.ORDERS_STORAGE_DIR;
    fs.rmSync(path.join(baseDir, path.basename(f.stored_filename)), { force: true });
  }
  res.json({ ok: true });
});

// Upload & replace intro video (9:16)
router.post(
  '/video/upload',
  requireAdmin,
  (req, res, next) => {
    videoUpload.single('video')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message || 'تعذر رفع الفيديو.' });
      next();
    });
  },
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'يرجى اختيار ملف فيديو MP4 أو WebM.' });
    }
    const videoUrl = `/assets/uploads/${req.file.filename}`;
    db.prepare(
      `INSERT INTO site_settings (key, value, updated_at) VALUES ('video_url', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).run(videoUrl);
    res.json({ ok: true, videoUrl });
  }
);

// Upload & replace intro video poster thumbnail
router.post(
  '/video/poster',
  requireAdmin,
  (req, res, next) => {
    memoryImageUpload.single('poster')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message || 'تعذر رفع الصورة المصغرة.' });
      next();
    });
  },
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'يرجى اختيار صورة صالحة.' });
    }
    const saved = await optimizeAndSaveImage(req.file.buffer, config.PUBLIC_UPLOADS_DIR, 'video-poster', 1200);
    const posterUrl = `/assets/uploads/${saved.filename}`;
    db.prepare(
      `INSERT INTO site_settings (key, value, updated_at) VALUES ('video_poster_url', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).run(posterUrl);
    res.json({ ok: true, posterUrl });
  }
);

// Portfolio CRUD
router.get('/portfolio', requireAdmin, (_req, res) => {
  const items = db.prepare('SELECT * FROM portfolio_items ORDER BY sort_order ASC, id ASC').all();
  res.json({ items });
});

router.post(
  '/portfolio',
  requireAdmin,
  (req, res, next) => {
    memoryImageUpload.single('image')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  },
  async (req, res) => {
    const title = sanitizeText(req.body.title, 120);
    const categoryKey = sanitizeText(req.body.categoryKey, 40) || 'other';
    const subtitle = sanitizeText(req.body.subtitle, 160);
    const description = sanitizeText(req.body.description, 1000);
    const previewHeadline = sanitizeText(req.body.previewHeadline, 160) || title;
    const previewSubheadline = sanitizeText(req.body.previewSubheadline, 300) || subtitle;
    const previewPrice = sanitizeText(req.body.previewPrice, 60) || '299 درهم';
    const previewOldPrice = sanitizeText(req.body.previewOldPrice, 60) || '';
    const sortOrder = Number(req.body.sortOrder || 10);

    let featuresArr = [];
    try {
      featuresArr = JSON.parse(req.body.previewFeaturesJson || '[]');
    } catch {
      featuresArr = String(req.body.previewFeaturesText || '')
        .split('\n')
        .map((s) => sanitizeText(s, 140))
        .filter(Boolean);
    }

    if (!title) {
      return res.status(400).json({ error: 'يرجى إدخال عنوان النموذج.' });
    }

    let imageUrl = sanitizeText(req.body.imageUrl, 300);
    if (req.file) {
      const saved = await optimizeAndSaveImage(req.file.buffer, config.PUBLIC_UPLOADS_DIR, 'portfolio', 1400);
      imageUrl = `/assets/uploads/${saved.filename}`;
    }
    if (!imageUrl) {
      return res.status(400).json({ error: 'يرجى رفع صورة للنموذج.' });
    }

    const slug = `${categoryKey}-${Date.now()}`;
    const result = db
      .prepare(
        `INSERT INTO portfolio_items (
          slug, category_key, title, subtitle, description, image_url,
          preview_headline, preview_subheadline, preview_price, preview_old_price,
          preview_features_json, sort_order, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(
        slug,
        categoryKey,
        title,
        subtitle,
        description,
        imageUrl,
        previewHeadline,
        previewSubheadline,
        previewPrice,
        previewOldPrice,
        JSON.stringify(featuresArr),
        sortOrder
      );

    res.status(201).json({ id: Number(result.lastInsertRowid), imageUrl });
  }
);

router.put(
  '/portfolio/:id',
  requireAdmin,
  (req, res, next) => {
    memoryImageUpload.single('image')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  },
  async (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'النموذج غير موجود.' });

    const title = sanitizeText(req.body.title ?? existing.title, 120);
    const categoryKey = sanitizeText(req.body.categoryKey ?? existing.category_key, 40);
    const subtitle = sanitizeText(req.body.subtitle ?? existing.subtitle, 160);
    const description = sanitizeText(req.body.description ?? existing.description, 1000);
    const previewHeadline = sanitizeText(req.body.previewHeadline ?? existing.preview_headline, 160);
    const previewSubheadline = sanitizeText(req.body.previewSubheadline ?? existing.preview_subheadline, 300);
    const previewPrice = sanitizeText(req.body.previewPrice ?? existing.preview_price, 60);
    const previewOldPrice = sanitizeText(req.body.previewOldPrice ?? existing.preview_old_price, 60);
    const sortOrder = req.body.sortOrder !== undefined ? Number(req.body.sortOrder) : existing.sort_order;
    const isActive = req.body.isActive !== undefined ? (req.body.isActive === '1' || req.body.isActive === true ? 1 : 0) : existing.is_active;

    let previewFeaturesJson = existing.preview_features_json;
    if (req.body.previewFeaturesText !== undefined) {
      const arr = String(req.body.previewFeaturesText)
        .split('\n')
        .map((s) => sanitizeText(s, 140))
        .filter(Boolean);
      previewFeaturesJson = JSON.stringify(arr);
    }

    let imageUrl = existing.image_url;
    if (req.file) {
      const saved = await optimizeAndSaveImage(req.file.buffer, config.PUBLIC_UPLOADS_DIR, 'portfolio', 1400);
      imageUrl = `/assets/uploads/${saved.filename}`;
    }

    db.prepare(
      `UPDATE portfolio_items
       SET category_key = ?, title = ?, subtitle = ?, description = ?, image_url = ?,
           preview_headline = ?, preview_subheadline = ?, preview_price = ?, preview_old_price = ?,
           preview_features_json = ?, sort_order = ?, is_active = ?
       WHERE id = ?`
    ).run(
      categoryKey,
      title,
      subtitle,
      description,
      imageUrl,
      previewHeadline,
      previewSubheadline,
      previewPrice,
      previewOldPrice,
      previewFeaturesJson,
      sortOrder,
      isActive,
      id
    );

    res.json({ ok: true, imageUrl });
  }
);

router.delete('/portfolio/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM portfolio_items WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'النموذج غير موجود.' });
  res.json({ ok: true });
});

// Testimonials CRUD (Real client reviews only)
router.get('/testimonials', requireAdmin, (_req, res) => {
  const items = db.prepare('SELECT * FROM testimonials ORDER BY id DESC').all();
  res.json({ items });
});

router.post(
  '/testimonials',
  requireAdmin,
  (req, res, next) => {
    memoryImageUpload.single('avatar')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  },
  async (req, res) => {
    const clientName = sanitizeText(req.body.clientName, 100);
    const clientRole = sanitizeText(req.body.clientRole, 120);
    const rating = Math.min(5, Math.max(1, Number(req.body.rating || 5)));
    const quote = sanitizeText(req.body.quote, 800);
    const isPublished = req.body.isPublished === '0' || req.body.isPublished === false ? 0 : 1;

    if (!clientName || !quote) {
      return res.status(400).json({ error: 'يرجى إدخال اسم العميل الحقيقي ونص التقييم.' });
    }

    let avatarUrl = '';
    if (req.file) {
      const saved = await optimizeAndSaveImage(req.file.buffer, config.PUBLIC_UPLOADS_DIR, 'avatar', 400);
      avatarUrl = `/assets/uploads/${saved.filename}`;
    }

    const result = db
      .prepare(
        `INSERT INTO testimonials (client_name, client_role, rating, quote, avatar_url, is_published)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(clientName, clientRole, rating, quote, avatarUrl, isPublished);

    res.status(201).json({ id: Number(result.lastInsertRowid) });
  }
);

router.put(
  '/testimonials/:id',
  requireAdmin,
  (req, res, next) => {
    memoryImageUpload.single('avatar')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  },
  async (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM testimonials WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'التقييم غير موجود.' });

    const clientName = sanitizeText(req.body.clientName ?? existing.client_name, 100);
    const clientRole = sanitizeText(req.body.clientRole ?? existing.client_role, 120);
    const rating = req.body.rating !== undefined ? Math.min(5, Math.max(1, Number(req.body.rating))) : existing.rating;
    const quote = sanitizeText(req.body.quote ?? existing.quote, 800);
    const isPublished = req.body.isPublished !== undefined
      ? (req.body.isPublished === '1' || req.body.isPublished === true ? 1 : 0)
      : existing.is_published;

    let avatarUrl = existing.avatar_url;
    if (req.file) {
      const saved = await optimizeAndSaveImage(req.file.buffer, config.PUBLIC_UPLOADS_DIR, 'avatar', 400);
      avatarUrl = `/assets/uploads/${saved.filename}`;
    }

    db.prepare(
      `UPDATE testimonials
       SET client_name = ?, client_role = ?, rating = ?, quote = ?, avatar_url = ?, is_published = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(clientName, clientRole, rating, quote, avatarUrl, isPublished, id);

    res.json({ ok: true });
  }
);

router.delete('/testimonials/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM testimonials WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'التقييم غير موجود.' });
  res.json({ ok: true });
});

// Site settings & content management
router.get('/settings', requireAdmin, (_req, res) => {
  res.json({ settings: getSettingsMap() });
});

router.put('/settings', requireAdmin, (req, res) => {
  const allowedKeys = [
    'hero_badge',
    'hero_brand',
    'hero_title',
    'hero_subtitle',
    'hero_cta',
    'video_title',
    'video_description',
    'video_bullets_json',
    'video_url',
    'video_poster_url',
    'package_name',
    'package_price_mad',
    'package_badge',
    'package_banner_text',
    'bank_name',
    'bank_holder',
    'bank_rib',
    'bank_instructions',
    'agency_whatsapp',
    'facebook_url',
    'youtube_url',
    'instagram_url',
    'working_hours',
    'footer_tagline',
    'faqs_json',
  ];

  const upsert = db.prepare(
    `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );

  db.exec('BEGIN');
  try {
    for (const key of allowedKeys) {
      if (req.body[key] !== undefined) {
        const val = typeof req.body[key] === 'string'
          ? sanitizeText(req.body[key], 8000)
          : JSON.stringify(req.body[key]);
        upsert.run(key, val);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'تعذر حفظ الإعدادات.' });
  }

  res.json({ ok: true, settings: getSettingsMap() });
});

module.exports = router;
