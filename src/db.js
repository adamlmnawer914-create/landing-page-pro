const { DatabaseSync } = require('node:sqlite');
const config = require('./config');
const { hashPassword } = require('./security');

const db = new DatabaseSync(config.DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS portfolio_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    category_key TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL,
    preview_headline TEXT NOT NULL DEFAULT '',
    preview_subheadline TEXT NOT NULL DEFAULT '',
    preview_price TEXT NOT NULL DEFAULT '',
    preview_old_price TEXT NOT NULL DEFAULT '',
    preview_features_json TEXT NOT NULL DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS testimonials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_name TEXT NOT NULL,
    client_role TEXT NOT NULL DEFAULT '',
    rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
    quote TEXT NOT NULL,
    avatar_url TEXT NOT NULL DEFAULT '',
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL UNIQUE,
    idempotency_key TEXT UNIQUE,
    status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','PAYMENT_REVIEW','PAID','IN_PROGRESS','COMPLETED')),
    full_name TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    business_name TEXT NOT NULL,
    niche TEXT NOT NULL,
    niche_details_json TEXT NOT NULL DEFAULT '{}',
    product_name TEXT NOT NULL,
    product_description TEXT NOT NULL,
    original_price TEXT NOT NULL DEFAULT '',
    offer_price TEXT NOT NULL,
    store_whatsapp TEXT NOT NULL,
    customer_payment_method TEXT NOT NULL,
    delivery_info TEXT NOT NULL,
    preferred_colors TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    agency_fee_mad INTEGER NOT NULL DEFAULT 350,
    admin_notes TEXT NOT NULL DEFAULT '',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    file_kind TEXT NOT NULL CHECK (file_kind IN ('PRODUCT_IMAGE','BUSINESS_LOGO','PAYMENT_PROOF')),
    stored_filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

function runMigrations() {
  const orderCols = db.prepare('PRAGMA table_info(orders)').all();
  if (!orderCols.some((c) => c.name === 'custom_niche')) {
    db.exec("ALTER TABLE orders ADD COLUMN custom_niche TEXT NOT NULL DEFAULT ''");
  }

  const fileSchema = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'order_files'")
    .get();
  if (fileSchema && fileSchema.sql && !fileSchema.sql.includes('BUSINESS_LOGO')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE order_files_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          file_kind TEXT NOT NULL CHECK (file_kind IN ('PRODUCT_IMAGE','BUSINESS_LOGO','PAYMENT_PROOF')),
          stored_filename TEXT NOT NULL,
          original_name TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO order_files_new (id, order_id, file_kind, stored_filename, original_name, mime_type, size_bytes, created_at)
        SELECT id, order_id, file_kind, stored_filename, original_name, mime_type, size_bytes, created_at FROM order_files;
        DROP TABLE order_files;
        ALTER TABLE order_files_new RENAME TO order_files;
      `);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
}

runMigrations();

function seedDefaults() {
  const existingAdmin = db.prepare('SELECT id FROM admin_users LIMIT 1').get();
  if (!existingAdmin) {
    db.prepare('INSERT INTO admin_users (username, password_hash) VALUES (?, ?)').run(
      config.DEFAULT_ADMIN_USERNAME,
      hashPassword(config.DEFAULT_ADMIN_PASSWORD)
    );
  }

  const productEditFaqQuestion = 'هل يمكنني تعديل تفاصيل المنتج أو الصور لاحقاً؟';
  const productEditFaqAnswer = [
    'بعد الانتهاء من تصميم صفحة الهبوط وتسليمها، لا تشمل الباقة أي تعديلات لاحقة.',
    'إذا رغبت مستقبلاً في تغيير صورة المنتج أو السعر أو الوصف أو أي تفاصيل أخرى، يمكنك طلب خدمة تعديل مستقلة، ويتم تحديد تكلفتها حسب طبيعة التعديل وحجمه، مع إخبارك بالسعر والحصول على موافقتك قبل البدء في التنفيذ.',
    'كما يمكنك طلب تصميم صفحة هبوط جديدة وفقاً للأسعار المعتمدة لدينا.',
  ].join('\n\n');

  const defaultSettings = {
    hero_badge: 'حول فكرتك إلى متجر إلكتروني احترافي',
    hero_brand: 'مع منصة ECOM SPEED PRO',
    hero_title: 'اصنع صفحة هبوط تجارية احترافية لنشاطك التجاري.',
    hero_subtitle: 'أداة قوية وسهلة الاستخدام لإنشاء صفحة هبوط مميزة تجذب العملاء وتزيد مبيعاتك.',
    hero_cta: 'اطلب صفحتك الآن',

    video_title: 'شاهد كيف تحوّل صفحة الهبوط الزوار إلى عملاء',
    video_description: 'صفحة هبوط احترافية تعرض منتجك بوضوح، وتبني الثقة، وتحوّل اهتمامات الزوار إلى طلبات مباشرة بكل سهولة.',
    video_bullets_json: JSON.stringify([
      'تبدأ الزيارة بصورة منتج واضحة ومعلومات تسويقية مرتبة',
      'تصل إلى تفاصيل ومزايا وسعر يظهران في موضع واضح',
      'تنتهي الرحلة بخطوة طلب سهلة وجاهزة عبر WhatsApp أو النموذج',
      'التصميم متجاوب ويقدم تجربة فاخرة على الهاتف والحاسوب',
    ]),
    video_url: '/assets/video/explainer-final.mp4?v=6',
    video_poster_url: '/assets/images/video-poster.webp?v=6',

    package_name: 'الباقة الأساسية',
    package_price_mad: '350',
    package_badge: 'الباقة الأساسية',
    package_banner_text: 'صفحة هبوط واحدة لمنتج واحد، متجاوبة مع الهاتف والحاسوب.',

    bank_name: 'كاش بلوس (Cash Plus)',
    bank_holder: 'ECOM SPEED PRO AGENCY',
    bank_rib: '835780030017911325970179',
    bank_instructions: 'يرجى إجراء التحويل البنكي بمبلغ 350 درهماً مغربياً ، ثم رفع صورة إثبات التحويل أدناه. لا يبدأ التطوير حتى يتم التحقق من وصول المبلغ فعلياً.',

    agency_whatsapp: '+212 7 62 35 74 91',
    facebook_url: 'https://www.facebook.com/profile.php?id=61595388710709',
    youtube_url: 'https://youtube.com/@ecomspeedpro?si=lr1kr3vreKdrFlbC',
    instagram_url: 'https://www.instagram.com/ecom_speed_pro?jplx=ZXprcWN6dzR0OGQy',
    working_hours: 'من 9 صباحاً إلى 9 مساءً',
    footer_tagline: 'معاً نحو نجاح أكبر',

    faqs_json: JSON.stringify([
      {
        q: 'ما هي مدة إنجاز وتسليم صفحة الهبوط؟',
        a: 'يبدأ فريقنا في التصميم والتطوير فور التحقق من إثبات التحويل البنكي، ويتم تسليم صفحتك الاحترافية جاهزة بالكامل خلال 48 إلى 72 ساعة عمل.',
      },
      {
        q: 'ما سعر الباقة الأساسية وما الذي تتضمنه؟',
        a: 'السعر الحالي 350 درهماً بدلاً من 490 درهماً. تشمل الباقة صفحة هبوط واحدة لمنتج واحد، وتصميماً متجاوباً، وعرض الصور والمميزات والأسعار، وزر طلب عبر WhatsApp، ومعلومات التواصل، والدعم الفني والمتابعة.',
      },
      {
        q: 'ما الفرق بين الدفع لخدمة الوكالة وطريقة الدفع لزبائني؟',
        a: 'دفع 350 درهماً عبر التحويل البنكي هو مقابل تنفيذ الباقة الأساسية. أما طريقة الدفع التي تحددها لزبائنك فهي الطريقة التي يستخدمونها عند طلب المنتج من صفحة الهبوط الخاصة بك.',
      },
      {
        q: 'كيف أستقبل طلبات الزبائن بعد إطلاق الصفحة؟',
        a: 'نربط نموذج الطلب المتكامل في صفحتك مباشرة برقم WhatsApp الخاص بنشاطك التجاري لتصلك بيانات كل زبون وطلباته فورياً ومنظمة.',
      },
      {
        q: productEditFaqQuestion,
        a: productEditFaqAnswer,
      },
    ]),
  };

  const insertSetting = db.prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }

  const updateSetting = db.prepare(
    "UPDATE site_settings SET value = ?, updated_at = datetime('now') WHERE key = ?"
  );
  const landingPageVideoRevision = db
    .prepare("SELECT value FROM site_settings WHERE key = 'landing_page_video_revision'")
    .get();
  if (!landingPageVideoRevision || landingPageVideoRevision.value !== 'landing-page-product-v1') {
    updateSetting.run(defaultSettings.video_title, 'video_title');
    updateSetting.run(defaultSettings.video_description, 'video_description');
    updateSetting.run(defaultSettings.video_bullets_json, 'video_bullets_json');
    updateSetting.run(defaultSettings.video_url, 'video_url');
    updateSetting.run(defaultSettings.video_poster_url, 'video_poster_url');
    db.prepare('INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)').run(
      'landing_page_video_revision',
      'landing-page-product-v1'
    );
  }
  const cashPlusRevision = db
    .prepare("SELECT value FROM site_settings WHERE key = 'cash_plus_bank_revision'")
    .get();
  if (!cashPlusRevision || cashPlusRevision.value !== 'cash-plus-v1') {
    updateSetting.run(defaultSettings.bank_name, 'bank_name');
    updateSetting.run(defaultSettings.bank_rib, 'bank_rib');
    updateSetting.run(defaultSettings.bank_instructions, 'bank_instructions');
    db.prepare('INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)').run(
      'cash_plus_bank_revision',
      'cash-plus-v1'
    );
  }
  const bankInstructionsRevision = db
    .prepare("SELECT value FROM site_settings WHERE key = 'bank_instructions_revision'")
    .get();
  if (!bankInstructionsRevision || bankInstructionsRevision.value !== 'bank-instructions-v2') {
    updateSetting.run(defaultSettings.bank_instructions, 'bank_instructions');
    db.prepare('INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)').run(
      'bank_instructions_revision',
      'bank-instructions-v2'
    );
  }
  const pricingRevision = db
    .prepare("SELECT value FROM site_settings WHERE key = 'pricing_offer_revision'")
    .get();
  if (!pricingRevision || pricingRevision.value !== 'basic-350-v1') {
    const storedPrice = db
      .prepare("SELECT value FROM site_settings WHERE key = 'package_price_mad'")
      .get();
    if (storedPrice && Number(storedPrice.value) === 950) {
      updateSetting.run('350', 'package_price_mad');
    }

    const storedPackageName = db
      .prepare("SELECT value FROM site_settings WHERE key = 'package_name'")
      .get();
    if (storedPackageName && storedPackageName.value.toUpperCase() === 'BUSINESS') {
      updateSetting.run('الباقة الأساسية', 'package_name');
    }

    const storedVideoUrl = db
      .prepare("SELECT value FROM site_settings WHERE key = 'video_url'")
      .get();
    if (
      storedVideoUrl &&
      storedVideoUrl.value === '/assets/video/explainer-default.mp4?v=4'
    ) {
      updateSetting.run(defaultSettings.video_url, 'video_url');
    }

    const replaceLegacyOfferText = db.prepare(`
      UPDATE site_settings
      SET value = replace(replace(replace(value, '950', '350'), 'BUSINESS', 'الباقة الأساسية'), 'باقة الباقة الأساسية', 'الباقة الأساسية'),
          updated_at = datetime('now')
      WHERE key = ? AND (instr(value, '950') > 0 OR instr(value, 'BUSINESS') > 0)
    `);
    replaceLegacyOfferText.run('bank_instructions');
    replaceLegacyOfferText.run('faqs_json');

    const storedPackageBadge = db
      .prepare("SELECT value FROM site_settings WHERE key = 'package_badge'")
      .get();
    if (storedPackageBadge && storedPackageBadge.value === 'أفضل عرض') {
      updateSetting.run('الباقة الأساسية', 'package_badge');
    }

    const storedPackageBanner = db
      .prepare("SELECT value FROM site_settings WHERE key = 'package_banner_text'")
      .get();
    if (
      storedPackageBanner &&
      storedPackageBanner.value === 'التصميم احترافي، دعم فني مستمر ومتابعة حقيقية لنتائج موقعك'
    ) {
      updateSetting.run(defaultSettings.package_banner_text, 'package_banner_text');
    }

    db.prepare('INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)').run(
      'pricing_offer_revision',
      'basic-350-v1'
    );
  }

  const faqAnswerRevision = db
    .prepare("SELECT value FROM site_settings WHERE key = 'faq_product_edit_policy_revision'")
    .get();
  if (!faqAnswerRevision || faqAnswerRevision.value !== 'product-edit-policy-v1') {
    const storedFaqsSetting = db
      .prepare("SELECT value FROM site_settings WHERE key = 'faqs_json'")
      .get();
    if (storedFaqsSetting) {
      const storedFaqs = JSON.parse(storedFaqsSetting.value);
      if (!Array.isArray(storedFaqs)) {
        throw new TypeError('site_settings.faqs_json must contain a JSON array');
      }

      const productEditFaq = storedFaqs.find(
        (faq) => faq && faq.q === productEditFaqQuestion
      );
      if (productEditFaq && productEditFaq.a !== productEditFaqAnswer) {
        productEditFaq.a = productEditFaqAnswer;
        updateSetting.run(JSON.stringify(storedFaqs), 'faqs_json');
      }
    }

    db.prepare('INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)').run(
      'faq_product_edit_policy_revision',
      'product-edit-policy-v1'
    );
  }

  const portfolioCount = db.prepare('SELECT COUNT(*) AS cnt FROM portfolio_items').get().cnt;
  if (portfolioCount === 0) {
    const defaultPortfolio = [
      {
        slug: 'electronics-landing',
        category_key: 'electronics',
        title: 'صفحة الإلكترونيات',
        subtitle: 'متجر سماعات وإكسسوارات تقنية فاخرة',
        description: 'صفحة هبوط احترافية مصممة لمنتجات التكنولوجيا والإلكترونيات مع إبراز المواصفات الفنية وعرض السعر التنافسي ونموذج طلب فوري.',
        image_url: '/assets/images/portfolio-electronics.webp',
        preview_headline: 'اكتشف تجربة صوت استثنائية بدقة نقية',
        preview_subheadline: 'سماعات لاسلكية بتقنية عزل الضوضاء وبطارية تدوم 40 ساعة متواصلة.',
        preview_price: '349 درهم',
        preview_old_price: '599 درهم',
        preview_features_json: JSON.stringify([
          'عزل ضوضاء ذكي متعدد المستويات',
          'شحن سريع USB-C وتوصيل مجاني لجميع المدن',
          'ضمان استبدال لمدة سنة كاملة',
        ]),
        sort_order: 1,
      },
      {
        slug: 'kitchenware-landing',
        category_key: 'kitchenware',
        title: 'صفحة الأواني المنزلية',
        subtitle: 'طقم أواني طهي فاخر مقاوم للالتصاق',
        description: 'نموذج صفحة هبوط مخصص للأواني المنزلية يركز على جودة الخامات والصور الواقعية وتجربة الطلب السلسة لربات البيوت.',
        image_url: '/assets/images/portfolio-kitchenware.webp',
        preview_headline: 'طقم الطهي الملكي الفاخر من الستانلس ستيل',
        preview_subheadline: 'توزيع حراري مثالي وتصميم أنيق يضفي فخامة على مطبخك مع طلاء صحي آمن.',
        preview_price: '690 درهم',
        preview_old_price: '980 درهم',
        preview_features_json: JSON.stringify([
          'طقم متكامل من 12 قطعة بمقابض ذهبية عازلة للحرارة',
          'متوافق مع جميع أنواع المواقد والغسالات',
          'الدفع عند الاستلام بعد فحص المنتج',
        ]),
        sort_order: 2,
      },
      {
        slug: 'cars-landing',
        category_key: 'cars',
        title: 'صفحة السيارات',
        subtitle: 'عرض سيارات وإكسسوارات السيارات الفاخرة',
        description: 'تصميم ديناميكي عالي الهيبة لمعارض السيارات ومنتجات العناية بالمركبات مع حجز موعد المعاينة أو الطلب المباشر.',
        image_url: '/assets/images/portfolio-cars.webp',
        preview_headline: 'أداء استثنائي وتصميم رياضي فاخر',
        preview_subheadline: 'احجز تجربتك الآن أو اطلب باقة العناية الكاملة لسيارتك بضمان الجودة.',
        preview_price: '450 درهم',
        preview_old_price: '650 درهم',
        preview_features_json: JSON.stringify([
          'تجهيز احترافي وفحص شامل بأحدث التقنيات',
          'تغطية وحماية متكاملة تدوم طويلاً',
          'استشارة مجانية عبر WhatsApp',
        ]),
        sort_order: 3,
      },
      {
        slug: 'furniture-landing',
        category_key: 'furniture',
        title: 'صفحة الأثاث',
        subtitle: 'تصاميم أثاث عصري وديكور منزلي راقٍ',
        description: 'صفحة عرض فاخرة لقطع الأثاث والديكور مع إبراز المقاسات، الخامات، وخيارات الألوان والتوصيل والتركيب.',
        image_url: '/assets/images/portfolio-furniture.webp',
        preview_headline: 'أناقة الديكور الحديث في منزلك',
        preview_subheadline: 'أرائك وطاولات مصنوعة من أجود أنواع الخشب والقماش الفاخر بلمسات عصرية.',
        preview_price: '2,490 درهم',
        preview_old_price: '3,200 درهم',
        preview_features_json: JSON.stringify([
          'خشب زان متين مع قماش مقاوم للبقع',
          'توصيل وتركيب احترافي حتى باب المنزل',
          'متوفر بعدة مقاسات وألوان حسب الطلب',
        ]),
        sort_order: 4,
      },
      {
        slug: 'fashion-landing',
        category_key: 'fashion',
        title: 'صفحة الأزياء والملابس',
        subtitle: 'تشكيلة ملابس عصرية ومنتجات موضة راقية',
        description: 'صفحة هبوط جذابة لمتاجر الملابس والأزياء مع اختيار المقاسات والألوان بسهولة وإرسال الطلب مباشرة للواتساب.',
        image_url: '/assets/images/portfolio-fashion.webp',
        preview_headline: 'إطلالة فاخرة بتفاصيل عصرية متقنة',
        preview_subheadline: 'تشكيلة الموسم الجديد بأقمشة طبيعية مريحة وقصات تناسب جميع الأذواق.',
        preview_price: '299 درهم',
        preview_old_price: '450 درهم',
        preview_features_json: JSON.stringify([
          'خامات قطنية وصوفية عالية الجودة',
          'متوفر بمقاسات متعددة (S - M - L - XL - XXL)',
          'إمكانية التبديل السريع بكل مرونة',
        ]),
        sort_order: 5,
      },
    ];

    const insertPort = db.prepare(`
      INSERT INTO portfolio_items (
        slug, category_key, title, subtitle, description, image_url,
        preview_headline, preview_subheadline, preview_price, preview_old_price,
        preview_features_json, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of defaultPortfolio) {
      insertPort.run(
        item.slug,
        item.category_key,
        item.title,
        item.subtitle,
        item.description,
        item.image_url,
        item.preview_headline,
        item.preview_subheadline,
        item.preview_price,
        item.preview_old_price,
        item.preview_features_json,
        item.sort_order
      );
    }
  }
}

seedDefaults();

function getSettingsMap() {
  const rows = db.prepare('SELECT key, value FROM site_settings').all();
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

module.exports = {
  db,
  getSettingsMap,
};
