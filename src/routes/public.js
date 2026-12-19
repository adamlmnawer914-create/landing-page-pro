const express = require('express');
const { db, getSettingsMap } = require('../db');

const router = express.Router();

// Public payload for landing page hydration
router.get('/site-data', (_req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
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

      video_title: settings.video_title,
      video_description: settings.video_description,
      video_bullets: safeJsonParse(settings.video_bullets_json, []),
      video_url: settings.video_url,
      video_poster_url: settings.video_poster_url,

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
