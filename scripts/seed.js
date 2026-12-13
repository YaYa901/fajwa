// Fills a local database with a demo user and six example reports so the
// insights page has something to show. Rows are flagged demo = 1 and the site
// labels them as example data. Do not run this on a public deployment.
// Safe to run more than once: it skips existing data.
import { openDb, createUser, findUserByEmail, saveReport } from '../src/db.js';
import { hashPassword } from '../src/auth.js';
import { analyze } from '../src/analyze.js';

// Guard rails: this script writes fake rows. It refuses to touch a production
// environment or a database that already holds anything real.
if (process.env.NODE_ENV === 'production') {
  console.error('seed: refusing to run with NODE_ENV=production.');
  process.exit(1);
}

const db = openDb(process.env.DATABASE_FILE || 'data/fajwa.db');

const realReports = db.prepare('SELECT COUNT(*) AS total FROM reports WHERE demo = 0').get();
const realUsers = db
  .prepare("SELECT COUNT(*) AS total FROM users WHERE email <> 'demo@fajwa.local'")
  .get();
if (Number(realReports.total) > 0 || Number(realUsers.total) > 0) {
  console.error('seed: this database already has real reports or users; refusing to add example rows.');
  process.exit(1);
}

let user = findUserByEmail(db, 'demo@fajwa.local');
if (!user) {
  const id = createUser(db, {
    email: 'demo@fajwa.local',
    name: 'حساب تجريبي',
    passwordHash: hashPassword('demo12345'),
  });
  user = findUserByEmail(db, 'demo@fajwa.local');
  console.log('created demo user', id);
}

const SAMPLES = [
  {
    title: 'مطور واجهات أمامية',
    job: `مطلوب مطور واجهات أمامية. المهام: بناء واجهات بـ HTML و CSS و JavaScript، التعامل مع REST API، تحسين الأداء.
المتطلبات: خبرة في JavaScript، معرفة بـ React، التعامل مع Git و GitHub، أساسيات TypeScript.`,
    cv: 'خبرة في HTML و CSS و JavaScript، واستخدام Git و GitHub في مشاريع تخرج، وتصميم واجهات.',
  },
  {
    title: 'محلل بيانات مبتدئ',
    job: `مطلوب محلل بيانات. المتطلبات: SQL، Excel، Python، Power BI، وتحليل البيانات وكتابة التقارير.
خبرة في بناء لوحات المعلومات وشرح النتائج لأصحاب القرار.`,
    cv: 'خبرة في Excel و SQL، وتحليل بيانات بسيطة، وكتابة تقارير.',
  },
  {
    title: 'مصمم جرافيك',
    job: `مطلوب مصمم جرافيك. المتطلبات: Photoshop، Illustrator، Figma، تصميم هويات بصرية، وتجربة المستخدم.
العمل على محتوى السوشيال ميديا والموشن جرافيك.`,
    cv: 'تصميم هويات وبوسترات بـ Photoshop، وتصميم واجهات بـ Figma، وإدارة صفحات فيسبوك.',
  },
  {
    title: 'مطور Backend',
    job: `مطلوب مطور Backend. المتطلبات: Node.js، SQL، REST API، Git، وكتابة اختبارات.
خبرة في بناء خدمات ويب وتحسين الأداء.`,
    cv: 'خبرة في Node.js و SQL و Git، وبناء API بسيط لمشروع تخرج.',
  },
  {
    title: 'أخصائي تسويق رقمي',
    job: `مطلوب أخصائي تسويق رقمي. المتطلبات: إدارة صفحات فيسبوك، كتابة محتوى، تصميم جرافيك، تحليل النتائج.
خبرة في الإعلانات الممولة وقياس الأداء.`,
    cv: 'إدارة صفحات فيسبوك وكتابة محتوى يومي، وتصميم بوسترات بـ Photoshop.',
  },
  {
    title: 'مصمم واجهات UI',
    job: `مطلوب مصمم واجهات. المتطلبات: Figma، تجربة المستخدم، تصميم متجاوب، وفهم أساسيات HTML و CSS.
العمل مع فريق تطوير على تحويل التصاميم لواجهات.`,
    cv: 'تصميم واجهات بـ Figma، وفهم HTML و CSS، وتحويل تصاميم لصفحات.',
  },
];

const existing = db.prepare('SELECT COUNT(*) AS total FROM reports WHERE user_id = ?').get(user.id);
if (Number(existing.total) === 0) {
  for (const sample of SAMPLES) {
    const result = analyze(sample.cv, sample.job);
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
    saveReport(db, user.id, { title: sample.title, score: result.score, terms, demo: true });
  }
  console.log('seeded', SAMPLES.length, 'reports');
} else {
  console.log('reports already present, nothing to seed');
}
