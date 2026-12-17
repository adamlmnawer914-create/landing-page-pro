const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');
const { db, getSettingsMap } = require('../db');
const {
  createRateLimiter,
  sanitizeText,
  normalizePhone,
  isValidPhone,
} = require('../security');
const {
  memoryImageUpload,
  memoryProofUpload,
  optimizeAndSaveImage,
  saveProofFile,
} = require('../upload');

const router = express.Router();

const orderCreateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 12,
  message: 'تم إرسال عدة طلبات خلال وقت قصير. يرجى الانتظار قليلاً قبل المحاولة مجدداً.',
});

const proofUploadLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: 'محاولات كثيرة لرفع إثبات الدفع. يرجى المحاولة بعد قليل.',
});

function generateOrderCode() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `ESP-${year}-${num}${suffix}`;
}

// Create a new landing page order
router.post(
  '/',
  orderCreateLimiter,
  (req, res, next) => {
    memoryImageUpload.fields([
      { name: 'productImages', maxCount: 8 },
      { name: 'businessLogo', maxCount: 1 },
    ])(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'حدث خطأ أثناء معالجة الصور المرفوعة.' });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      // Honeypot anti-bot field
      if (req.body.website_url && String(req.body.website_url).trim() !== '') {
        return res.status(400).json({ error: 'تعذر التحقق من الطلب.' });
      }

      const idempotencyKey = sanitizeText(req.body.idempotencyKey, 128);
      if (idempotencyKey) {
        const existing = db
          .prepare('SELECT order_code, status, agency_fee_mad, full_name, business_name FROM orders WHERE idempotency_key = ?')
          .get(idempotencyKey);
        if (existing) {
          return res.status(200).json({
            duplicate: true,
            orderCode: existing.order_code,
            status: existing.status,
            agencyFeeMad: existing.agency_fee_mad,
            message: 'تم استلام هذا الطلب مسبقاً بنجاح.',
          });
        }
      }

      const fullName = sanitizeText(req.body.fullName, 120);
      const whatsapp = normalizePhone(req.body.whatsapp);
      const businessName = sanitizeText(req.body.businessName, 120);
      const niche = sanitizeText(req.body.niche, 40);
      const customNiche = niche === 'other' ? sanitizeText(req.body.customNiche, 120) : '';

      const productName = sanitizeText(req.body.productName, 160);
      const productDescription = sanitizeText(req.body.productDescription, 3000);
      const originalPrice = sanitizeText(req.body.originalPrice, 60);
      const offerPrice = sanitizeText(req.body.offerPrice, 60);

      const storeWhatsapp = normalizePhone(req.body.storeWhatsapp);
      const customerPaymentMethod = sanitizeText(req.body.customerPaymentMethod, 120);
      const deliveryInfo = sanitizeText(req.body.deliveryInfo, 600);
      const preferredColors = sanitizeText(req.body.preferredColors, 200);
      const notes = sanitizeText(req.body.notes, 2000);

      // Parse smart niche fields safely
      let nicheDetails = {};
      if (req.body.nicheDetails) {
        try {
          const parsed = typeof req.body.nicheDetails === 'string'
            ? JSON.parse(req.body.nicheDetails)
            : req.body.nicheDetails;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            for (const [k, v] of Object.entries(parsed)) {
              const cleanKey = sanitizeText(k, 60);
              const cleanVal = sanitizeText(v, 300);
              if (cleanKey && cleanVal) nicheDetails[cleanKey] = cleanVal;
            }
          }
        } catch {
          nicheDetails = {};
        }
      }

      const productFiles = Array.isArray(req.files?.productImages) ? req.files.productImages : [];
      const logoFiles = Array.isArray(req.files?.businessLogo) ? req.files.businessLogo : [];

      // Field validation
      const errors = [];
      if (fullName.length < 3) errors.push('يرجى إدخال الاسم الكامل بشكل صحيح.');
      if (!isValidPhone(whatsapp)) errors.push('يرجى إدخال رقم WhatsApp صحيح للتواصل معك.');
      if (businessName.length < 2) errors.push('يرجى إدخال اسم النشاط التجاري.');
      if (!config.NICHES.includes(niche)) errors.push('يرجى اختيار مجال النشاط التجاري.');
      if (niche === 'other' && customNiche.length < 2) {
        errors.push('يرجى تحديد مجال النشاط التجاري في حقل مجال آخر.');
      }
      if (productName.length < 2) errors.push('يرجى إدخال اسم المنتج أو الخدمة.');
      if (productDescription.length < 10) errors.push('يرجى إدخال وصف واضح للمنتج ومميزاته.');
      if (!offerPrice) errors.push('يرجى تحديد سعر العرض.');
      if (!isValidPhone(storeWhatsapp)) errors.push('يرجى إدخال رقم WhatsApp صحيح لاستقبال طلبات زبائنك.');
      if (!customerPaymentMethod) errors.push('يرجى تحديد طريقة الدفع التي سيستخدمها زبائنك.');
      if (deliveryInfo.length < 3) errors.push('يرجى إدخال معلومات التوصيل لصفحة الهبوط.');
      if (productFiles.length === 0) {
        errors.push('يرجى رفع صورة واحدة على الأقل للمنتج.');
      }

      if (errors.length > 0) {
        return res.status(400).json({ error: errors[0], errors });
      }

      const settings = getSettingsMap();
      const agencyFeeMad = Number(settings.package_price_mad || 350);

      let orderCode = generateOrderCode();
      while (db.prepare('SELECT id FROM orders WHERE order_code = ?').get(orderCode)) {
        orderCode = generateOrderCode();
      }

      // Optimize & save uploaded product images and optional business logo privately
      const savedFiles = [];
      try {
        for (const file of productFiles) {
          const saved = await optimizeAndSaveImage(
            file.buffer,
            config.ORDERS_STORAGE_DIR,
            `prod-${orderCode}`,
            1600
          );
          savedFiles.push({
            fileKind: 'PRODUCT_IMAGE',
            storedFilename: saved.filename,
            originalName: sanitizeText(file.originalname, 180) || 'image.webp',
            mimeType: saved.mimeType,
            sizeBytes: saved.sizeBytes,
          });
        }
        for (const file of logoFiles) {
          const saved = await optimizeAndSaveImage(
            file.buffer,
            config.ORDERS_STORAGE_DIR,
            `logo-${orderCode}`,
            1000
          );
          savedFiles.push({
            fileKind: 'BUSINESS_LOGO',
            storedFilename: saved.filename,
            originalName: sanitizeText(file.originalname, 180) || 'business-logo.webp',
            mimeType: saved.mimeType,
            sizeBytes: saved.sizeBytes,
          });
        }
      } catch (imgErr) {
        // Cleanup partial files on failure
        for (const f of savedFiles) {
          fs.rmSync(path.join(config.ORDERS_STORAGE_DIR, f.storedFilename), { force: true });
        }
        return res.status(400).json({
          error: 'تعذر معالجة إحدى الصور المرفوعة. تأكد من أنها صورة صالحة وغير تالفة.',
        });
      }

      // Insert order + files + notification atomically
      let createdOrderId;
      db.exec('BEGIN');
      try {
        const orderRes = db
          .prepare(
            `INSERT INTO orders (
              order_code, idempotency_key, status, full_name, whatsapp, business_name,
              niche, custom_niche, niche_details_json, product_name, product_description,
              original_price, offer_price, store_whatsapp, customer_payment_method,
              delivery_info, preferred_colors, notes, agency_fee_mad
            ) VALUES (?, ?, 'NEW', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            orderCode,
            idempotencyKey || null,
            fullName,
            whatsapp,
            businessName,
            niche,
            customNiche,
            JSON.stringify(nicheDetails),
            productName,
            productDescription,
            originalPrice,
            offerPrice,
            storeWhatsapp,
            customerPaymentMethod,
            deliveryInfo,
            preferredColors,
            notes,
            agencyFeeMad
          );

        createdOrderId = Number(orderRes.lastInsertRowid);

        const insertFile = db.prepare(
          `INSERT INTO order_files (order_id, file_kind, stored_filename, original_name, mime_type, size_bytes)
           VALUES (?, ?, ?, ?, ?, ?)`
        );
        for (const f of savedFiles) {
          insertFile.run(createdOrderId, f.fileKind, f.storedFilename, f.originalName, f.mimeType, f.sizeBytes);
        }

        db.prepare(
          `INSERT INTO admin_notifications (order_id, type, title, message)
           VALUES (?, 'NEW_ORDER', ?, ?)`
        ).run(
          createdOrderId,
          `طلب جديد: ${orderCode}`,
          `طلب من ${fullName} (${businessName}) للمنتج: ${productName}`
        );

        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        for (const f of savedFiles) {
          fs.rmSync(path.join(config.ORDERS_STORAGE_DIR, f.storedFilename), { force: true });
        }
        throw txErr;
      }

      res.status(201).json({
        orderCode,
        status: 'NEW',
        agencyFeeMad,
        bank: {
          bankName: settings.bank_name,
          bankHolder: settings.bank_holder,
          bankRib: settings.bank_rib,
          bankInstructions: settings.bank_instructions,
        },
        message: 'تم استلام طلبك بنجاح! يرجى إتمام التحويل البنكي ورفع إثبات الدفع لبدء التنفيذ.',
      });
    } catch (err) {
      console.error('Order creation error:', err);
      res.status(500).json({ error: 'حدث خطأ في الخادم أثناء حفظ الطلب. يرجى المحاولة مجدداً.' });
    }
  }
);

// Upload bank transfer proof for an order (transitions NEW -> PAYMENT_REVIEW)
router.post(
  '/:orderCode/payment-proof',
  proofUploadLimiter,
  (req, res, next) => {
    memoryProofUpload.single('paymentProof')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'تعذر رفع ملف إثبات الدفع.' });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const orderCode = sanitizeText(req.params.orderCode, 40);
      const whatsapp = normalizePhone(req.body.whatsapp || '');
      const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode);

      if (!order) {
        return res.status(404).json({ error: 'لم يتم العثور على الطلب المطلوب.' });
      }

      // Require the caller's WhatsApp so an order code alone cannot authorize a proof upload.
      const orderDigits = order.whatsapp.replace(/\D/g, '');
      const inputDigits = whatsapp.replace(/\D/g, '');
      if (inputDigits.length < 6) {
        return res.status(400).json({ error: 'يرجى إدخال رقم WhatsApp المرتبط بالطلب.' });
      }
      if (!orderDigits.endsWith(inputDigits.slice(-6)) && orderDigits !== inputDigits) {
        return res.status(403).json({ error: 'رقم WhatsApp لا يطابق هذا الطلب.' });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'يرجى اختيار صورة أو ملف PDF لإثبات التحويل البنكي.' });
      }

      const saved = await saveProofFile(
        req.file.buffer,
        req.file.mimetype,
        config.PROOFS_STORAGE_DIR,
        `proof-${orderCode}`
      );

      db.exec('BEGIN');
      try {
        db.prepare(
          `INSERT INTO order_files (order_id, file_kind, stored_filename, original_name, mime_type, size_bytes)
           VALUES (?, 'PAYMENT_PROOF', ?, ?, ?, ?)`
        ).run(
          order.id,
          saved.filename,
          sanitizeText(req.file.originalname, 180) || 'payment-proof',
          saved.mimeType,
          saved.sizeBytes
        );

        const nextStatus = order.status === 'NEW' ? 'PAYMENT_REVIEW' : order.status;
        db.prepare(
          `UPDATE orders SET status = ?, is_read = 0, updated_at = datetime('now') WHERE id = ?`
        ).run(nextStatus, order.id);

        db.prepare(
          `INSERT INTO admin_notifications (order_id, type, title, message)
           VALUES (?, 'PAYMENT_PROOF', ?, ?)`
        ).run(
          order.id,
          `إثبات تحويل بنكي: ${order.order_code}`,
          `قام ${order.full_name} برفع إيصال التحويل البنكي للمراجعة.`
        );

        db.exec('COMMIT');

        res.json({
          orderCode: order.order_code,
          status: nextStatus,
          message: 'تم رفع إثبات التحويل بنجاح. سيقوم فريقنا بمراجعته وتأكيد الدفع قبل بدء التطوير.',
        });
      } catch (txErr) {
        db.exec('ROLLBACK');
        fs.rmSync(saved.targetPath, { force: true });
        throw txErr;
      }
    } catch (err) {
      console.error('Payment proof upload error:', err);
      res.status(400).json({ error: err.message || 'تعذر حفظ إثبات الدفع.' });
    }
  }
);

// Public order status check (requires orderCode + whatsapp)
router.get('/track', (req, res) => {
  const orderCode = sanitizeText(req.query.orderCode, 40);
  const whatsapp = normalizePhone(req.query.whatsapp || '');
  if (!orderCode || !whatsapp) {
    return res.status(400).json({ error: 'يرجى إدخال رقم الطلب ورقم WhatsApp.' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode);
  if (!order) {
    return res.status(404).json({ error: 'رقم الطلب غير موجود.' });
  }

  const orderDigits = order.whatsapp.replace(/\D/g, '');
  const inputDigits = whatsapp.replace(/\D/g, '');
  if (inputDigits.length < 6 || (!orderDigits.endsWith(inputDigits.slice(-6)) && orderDigits !== inputDigits)) {
    return res.status(403).json({ error: 'رقم WhatsApp غير مطابق لهذا الطلب.' });
  }

  const proofCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM order_files WHERE order_id = ? AND file_kind = 'PAYMENT_PROOF'")
    .get(order.id).cnt;

  res.json({
    orderCode: order.order_code,
    status: order.status,
    businessName: order.business_name,
    productName: order.product_name,
    agencyFeeMad: order.agency_fee_mad,
    hasPaymentProof: proofCount > 0,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
  });
});

module.exports = router;
