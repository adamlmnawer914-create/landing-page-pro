require('dotenv').config();
const path = require('node:path');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.NOW_REGION || process.env.AWS_LAMBDA_FUNCTION_NAME
);

const ROOT_DIR = path.resolve(__dirname, '..');
const RUNTIME_BASE_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'ecom-speed-pro')
  : ROOT_DIR;

const DATA_DIR = path.join(RUNTIME_BASE_DIR, 'data');
const STORAGE_DIR = path.join(RUNTIME_BASE_DIR, 'storage');
const ORDERS_STORAGE_DIR = path.join(STORAGE_DIR, 'orders');
const PROOFS_STORAGE_DIR = path.join(STORAGE_DIR, 'proofs');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PUBLIC_UPLOADS_DIR = IS_SERVERLESS
  ? path.join(RUNTIME_BASE_DIR, 'uploads')
  : path.join(PUBLIC_DIR, 'assets', 'uploads');

const writableDirs = [
  DATA_DIR,
  STORAGE_DIR,
  ORDERS_STORAGE_DIR,
  PROOFS_STORAGE_DIR,
  PUBLIC_UPLOADS_DIR,
];
if (!IS_SERVERLESS) {
  writableDirs.push(
    path.join(PUBLIC_DIR, 'assets', 'images'),
    path.join(PUBLIC_DIR, 'assets', 'video')
  );
}

for (const dir of writableDirs) {
  fs.mkdirSync(dir, { recursive: true });
}

// Persist a generated session secret locally if not provided in .env
const secretFile = path.join(DATA_DIR, '.session_secret');
let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.includes('change-this')) {
  if (IS_SERVERLESS) {
    // Deterministic per-deployment fallback if SESSION_SECRET env var isn't configured on Vercel
    const seed = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || 'ecom-speed-pro-vercel';
    sessionSecret = crypto.createHash('sha256').update(seed).digest('hex');
  } else if (fs.existsSync(secretFile)) {
    sessionSecret = fs.readFileSync(secretFile, 'utf8').trim();
  } else {
    sessionSecret = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(secretFile, sessionSecret, { mode: 0o600 });
  }
}

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  ROOT_DIR,
  DATA_DIR,
  DB_PATH: path.join(DATA_DIR, 'ecom_speed_pro.db'),
  STORAGE_DIR,
  ORDERS_STORAGE_DIR,
  PROOFS_STORAGE_DIR,
  PUBLIC_DIR,
  PUBLIC_UPLOADS_DIR,
  SESSION_SECRET: sessionSecret,
  DEFAULT_ADMIN_USERNAME: process.env.ADMIN_USERNAME || 'admin',
  DEFAULT_ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'EcomSpeedPro@2026!',
  ORDER_STATUSES: ['NEW', 'PAYMENT_REVIEW', 'PAID', 'IN_PROGRESS', 'COMPLETED'],
  NICHES: [
    'electronics',
    'kitchenware',
    'cars',
    'furniture',
    'fashion',
    'other',
  ],
};
