const express = require('express');
const path = require('node:path');
const helmet = require('helmet');
const compression = require('compression');
const config = require('./src/config');
require('./src/db'); // Initialize DB & defaults

const publicRoutes = require('./src/routes/public');
const orderRoutes = require('./src/routes/orders');
const adminRoutes = require('./src/routes/admin');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        mediaSrc: ["'self'", 'blob:', 'data:'],
        connectSrc: ["'self'"],
        frameAncestors: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// API Routes
app.use('/api/public', publicRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

// Admin panel HTML route
app.get('/admin', (_req, res) => {
  res.sendFile(path.join(config.PUBLIC_DIR, 'admin.html'));
});

// Serve runtime-uploaded public assets (supports /tmp on serverless)
app.use('/assets/uploads', express.static(config.PUBLIC_UPLOADS_DIR, { maxAge: '1d' }));

// Static public assets (storage/ is strictly private and never mounted here)
app.use(
  express.static(config.PUBLIC_DIR, {
    maxAge: 0,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.webp') || filePath.endsWith('.mp4') || filePath.endsWith('.webm')) {
        res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
      } else {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

// Fallback for main page
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'المسار غير موجود.' });
  }
  res.sendFile(path.join(config.PUBLIC_DIR, 'index.html'));
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'حدث خطأ غير متوقع في الخادم.' });
});

if (require.main === module) {
  app.listen(config.PORT, () => {
    console.log(`ECOM SPEED PRO server listening on http://localhost:${config.PORT}`);
  });
}

module.exports = app;
