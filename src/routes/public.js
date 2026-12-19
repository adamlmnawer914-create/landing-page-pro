const express = require('express');
const { db, getSettingsMap } = require('../db');

const router = express.Router();

const landingPageVideoContent = {
  title: 'شاهد كيف تحوّل صفحة الهبوط الزوار إلى عملاء',
  description: 'صفحة هبوط احترافية تعرض منتجك بوضوح، وتبني الثقة، وتحوّل اهتمامات الزوار إلى طلبات مباشرة بكل سهولة.',
  bullets: [
    'تبدأ الزيارة بصورة منتج واضحة ومعلومات تسويقية مرتبة',
    'تصل إلى تفاصيل ومزايا وسعر يظهران في موضع واضح',
    'تنتهي الرحلة بخطوة طلب سهلة وجاهزة عبر WhatsApp أو النموذج',
    'التصميم متجاوب ويقدم تجربة فاخرة على الهاتف والحاسوب',
  ],
  url: '/assets/video/explainer-final.mp4?v=6',
  poster: '/assets/images/video-poster.webp?v=6',
};

// Public payload for landing page hydration
router.get('/site-data', (_req, res) => {
  const settings = getSettingsMap();
  const portfolio = db
    .prepare(
      `SELECT id, slug, category_key, title, subtitle, description, image_url,
              preview_headline, preview_subheadline, preview_price, preview_old_price,
              preview_features_json, sort_order
       FROM portfolio_items
       WHERE is_active = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all()
    .map((item) => ({
      ...item,
      preview_features: safeJsonParse(item.preview_features_json, []),
    }));

  // Only published REAL testimonials managed from Admin Dashboard
  const testimonials = db
    .prepare(
      `SELECT id, client_name, client_role, rating, quote, avatar_url, created_at
       FROM testimonials
       WHERE is_published = 1
       ORDER BY id DESC`
    )
    .all();

  res.json({
    settings: {
      hero_badge: settings.hero_badge,
      hero_brand: settings.hero_brand,
      hero_title: settings.hero_title,
      hero_subtitle: settings.hero_subtitle,
      hero_cta: settings.hero_cta,

      video_title: landingPageVideoContent.title,
      video_description: landingPageVideoContent.description,
      video_bullets: landingPageVideoContent.bullets,
      video_url: landingPageVideoContent.url,
      video_poster_url: landingPageVideoContent.poster,

      package_name: settings.package_name,
      package_price_mad: Number(settings.package_price_mad || 350),
      package_badge: settings.package_badge,
      package_banner_text: settings.package_banner_text,

      bank_name: settings.bank_name,
      bank_holder: settings.bank_holder,
      bank_rib: settings.bank_rib,
      bank_instructions: settings.bank_instructions,

      agency_whatsapp: settings.agency_whatsapp,
      facebook_url: settings.facebook_url,
      youtube_url: settings.youtube_url,
      instagram_url: settings.instagram_url,
      working_hours: settings.working_hours,
      footer_tagline: settings.footer_tagline,
      faqs: safeJsonParse(settings.faqs_json, []),
    },
    portfolio,
    testimonials,
  });
});

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

module.exports = router;
