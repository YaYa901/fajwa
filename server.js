import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { analyze } from './src/analyze.js';
import * as store from './src/db.js';
import {
  hashPassword,
  verifyPassword,
  newToken,
  parseCookies,
  sessionCookie,
  clearCookie,
  validateSignup,
} from './src/auth.js';
import {
  homePage,
  appPage,
  historyPage,
  insightsPage,
  authPage,
  notFoundPage,
} from './src/views.js';

const here = dirname(fileURLToPath(import.meta.url));

const MIN_TEXT = 20;
const MAX_TEXT = 20000;

function isUsableText(value) {
  return typeof value === 'string' && value.trim().length >= MIN_TEXT && value.length <= MAX_TEXT;
}

// Small in-memory limiter: enough to stop a script hammering the analysis
// endpoint without adding a dependency or shared state.
function limiter({ limit = 40, windowMs = 60_000 } = {}) {
  const buckets = new Map();
  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || now - bucket.start > windowMs) {
      buckets.set(key, { start: now, count: 1 });
      return next();
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      res.status(429).json({ error: 'حاول تاني بعد شوية.' });
      return;
    }
    next();
  };
}

export function createApp({ dbFile } = {}) {
  const db = store.openDb(dbFile);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));
  app.use(express.static(join(here, 'public'), { maxAge: '1h' }));

  app.use((req, res, next) => {
    const cookies = parseCookies(req.headers.cookie || '');
    req.sessionToken = cookies.sid;
    req.user = cookies.sid ? store.findSessionUser(db, cookies.sid) : null;
    next();
  });

  const requireUser = (req, res, next) => {
    if (!req.user) {
      if (req.path.startsWith('/api/')) {
        res.status(401).json({ error: 'لازم تسجل دخول الأول.' });
        return;
      }
      res.redirect('/signin');
      return;
    }
    next();
  };

  const startSession = (req, res, userId) => {
    const token = newToken();
    store.createSession(db, userId, token);
    res.setHeader('Set-Cookie', sessionCookie(token, { secure: req.secure }));
  };

  // Pages ---------------------------------------------------------------

  app.get('/', (req, res) => {
    const terms = store.topTerms(db, 8, 1);
    const demoReports = store.countDemoReports(db);
    res.type('html').send(homePage({ user: req.user, topTerms: terms, demoReports }));
  });

  app.get('/app', (req, res) => {
    res.type('html').send(appPage({ user: req.user }));
  });

  app.get('/history', requireUser, (req, res) => {
    const reports = store.listReports(db, req.user.id);
    res.type('html').send(historyPage({ user: req.user, reports }));
  });

  app.get('/insights', (req, res) => {
    const terms = store.topTerms(db, 30, 2);
    const totalReports = store.countReports(db);
    const demoReports = store.countDemoReports(db);
    res.type('html').send(insightsPage({ user: req.user, terms, totalReports, demoReports }));
  });

  app.get('/signin', (req, res) => {
    res.type('html').send(authPage({ mode: 'signin', user: req.user }));
  });

  app.get('/signup', (req, res) => {
    res.type('html').send(authPage({ mode: 'signup', user: req.user }));
  });

  // Auth ----------------------------------------------------------------

  const authLimiter = limiter({ limit: 20, windowMs: 10 * 60_000 });

  app.post('/signup', authLimiter, (req, res) => {
    const { name = '', email = '', password = '' } = req.body ?? {};
    const errors = validateSignup({ name, email, password });
    if (errors.length) {
      res.status(400).type('html').send(
        authPage({ mode: 'signup', user: req.user, error: errors.join(' '), values: { name, email } })
      );
      return;
    }
    if (store.findUserByEmail(db, email)) {
      res.status(409).type('html').send(
        authPage({ mode: 'signup', user: req.user, error: 'البريد ده عليه حساب بالفعل.', values: { name, email } })
      );
      return;
    }
    const userId = store.createUser(db, { email, name, passwordHash: hashPassword(password) });
    startSession(req, res, userId);
    res.redirect('/app');
  });

  app.post('/signin', authLimiter, (req, res) => {
    const { email = '', password = '' } = req.body ?? {};
    const user = store.findUserByEmail(db, email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).type('html').send(
        authPage({ mode: 'signin', user: req.user, error: 'البريد أو كلمة المرور مش صح.', values: { email } })
      );
      return;
    }
    startSession(req, res, user.id);
    res.redirect('/app');
  });

  app.post('/signout', (req, res) => {
    if (req.sessionToken) store.deleteSession(db, req.sessionToken);
    res.setHeader('Set-Cookie', clearCookie());
    res.redirect('/');
  });

  // API -----------------------------------------------------------------

  app.post('/api/analyze', limiter({ limit: 60 }), (req, res) => {
    const { jobText = '', cvText = '' } = req.body ?? {};
    if (!isUsableText(jobText) || !isUsableText(cvText)) {
      res.status(400).json({ error: `لازم النصين ${MIN_TEXT} حرف على الأقل و${MAX_TEXT} حرف كحد أقصى.` });
      return;
    }
    const result = analyze(cvText, jobText);
    res.json(result);
  });

  app.post('/api/reports', requireUser, limiter({ limit: 30 }), (req, res) => {
    const { title = '', jobText = '', cvText = '' } = req.body ?? {};
    const cleanTitle = String(title).trim();
    if (cleanTitle.length < 2 || cleanTitle.length > 80) {
      res.status(400).json({ error: 'اسم التقرير لازم يكون بين حرفين و٨٠ حرف.' });
      return;
    }
    if (!isUsableText(jobText) || !isUsableText(cvText)) {
      res.status(400).json({ error: `لازم النصين ${MIN_TEXT} حرف على الأقل.` });
      return;
    }

    const result = analyze(cvText, jobText);
    const terms = [
      ...result.matched.map((entry) => ({
        term: entry.term,
        key: entry.key,
        weight: entry.count,
        matched: true,
      })),
      ...result.missing.map((entry) => ({
        term: entry.term,
        key: entry.key,
        weight: entry.count,
        matched: false,
      })),
    ];
    const id = store.saveReport(db, req.user.id, { title: cleanTitle, score: result.score, terms });
    res.status(201).json({ id, score: result.score });
  });

  app.get('/api/insights', (req, res) => {
    res.json({ terms: store.topTerms(db, 30, 2), totalReports: store.countReports(db) });
  });

  app.use((req, res) => {
    res.status(404).type('html').send(notFoundPage({ user: req.user }));
  });

  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    res.status(500).json({ error: 'حصل خطأ عندنا. جرّب تاني.' });
  });

  return { app, db };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  const { app, db } = createApp();
  store.deleteExpiredSessions(db);
  app.listen(port, () => {
    console.log(`فجوة شغالة على http://localhost:${port}`);
  });
}
