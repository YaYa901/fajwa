const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);

const NAV = [
  { href: '/app', label: 'التحليل', key: 'app' },
  { href: '/insights', label: 'المهارات المطلوبة', key: 'insights' },
  { href: '/history', label: 'تقاريري', key: 'history' },
];

function nav(active, user) {
  const links = NAV.map(
    (item) =>
      `<a class="nav-link${item.key === active ? ' is-active' : ''}" href="${item.href}">${item.label}</a>`
  ).join('');

  const account = user
    ? `<span class="nav-user">${esc(user.name)}</span>
       <form method="post" action="/signout" class="inline"><button class="link-button" type="submit">خروج</button></form>`
    : `<a class="nav-link" href="/signin">دخول</a>
       <a class="button small" href="/signup">حساب جديد</a>`;

  return `<header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/">
        <span class="brand-mark">فجوة</span>
        <span class="brand-note">مقارنة سيرتك بإعلان الوظيفة</span>
      </a>
      <nav class="nav">${links}<span class="nav-sep"></span>${account}</nav>
    </div>
  </header>`;
}

export function layout({ title, body, user, active }) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · فجوة</title>
<meta name="description" content="فجوة بتقارن سيرتك الذاتية بإعلان الوظيفة وتوريك الكلمات اللي الإعلان بيطلبها وسيرتك ما ذكرتهاش.">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
${nav(active, user)}
<main>
${body}
</main>
<footer class="site-footer">
  <div class="wrap footer-inner">
    <p>الكود متاح للمشاهدة على <a href="https://github.com/YaYa901">GitHub</a>.</p>
    <p class="muted">الموقع ده مش بيحفظ نص سيرتك الذاتية. لما تحفظ تقرير بنحفظ اسمه والنتيجة وأسماء الكلمات من إعلان الوظيفة.</p>
  </div>
</footer>
<script src="/app.js" defer></script>
</body>
</html>`;
}

export function homePage({ user, topTerms = [], demoReports = 0 }) {
  const preview = topTerms.length
    ? `<section class="wrap section">
        <div class="section-head">
          <h2>أكتر الكلمات اللي بتتكرر في الإعلانات</h2>
          <a href="/insights">شوف القايمة كاملة</a>
        </div>
        ${demoReports > 0 ? '<p class="muted small">الأرقام دي من بيانات تجريبية (عيّنة)، مش من مستخدمين حقيقيين.</p>' : ''}
        <ul class="term-preview">
          ${topTerms
            .slice(0, 8)
            .map(
              (term) => `<li><span class="term">${esc(term.term)}</span>
              <span class="term-meta">ظهرت في ${term.ads} إعلان</span></li>`
            )
            .join('')}
        </ul>
      </section>`
    : '';

  return layout({
    title: 'قارن سيرتك بإعلان الوظيفة',
    user,
    active: 'home',
    body: `<section class="hero">
      <div class="wrap hero-inner">
        <p class="eyebrow">أداة عربية مجانية</p>
        <h1>الإعلان مكتوب بلغة،<br>وسيرتك مكتوبة بلغة تانية.</h1>
        <p class="lead">
          الصق إعلان الوظيفة وسيرتك الذاتية، وشوف الكلمات اللي الإعلان بيكرّرها وسيرتك ما ذكرتهاش.
          التحليل بيحصل في ثانية، والموقع ده مش بيحفظ نص سيرتك.
        </p>
        <div class="hero-actions">
          <a class="button" href="/app">ابدأ التحليل</a>
          <a class="button ghost" href="/insights">شوف المهارات المطلوبة</a>
        </div>
      </div>
    </section>

    <section class="wrap section steps">
      <article>
        <h2>١. الصق الإعلان</h2>
        <p>وصف الوظيفة زي ما الشركة كتبته، بالعربي أو بالإنجليزي أو خلط الاتنين.</p>
      </article>
      <article>
        <h2>٢. الصق سيرتك</h2>
        <p>النص العادي من سيرتك. الأداة بتشيل التشكيل واختلافات الحروف قبل المقارنة.</p>
      </article>
      <article>
        <h2>٣. شوف الفجوة</h2>
        <p>نسبة تغطية، وقائمة بالكلمات الناقصة مرتّبة حسب اللي الإعلان بيركّز عليه.</p>
      </article>
    </section>

    ${preview}

    <section class="wrap section note-block">
      <h2>الأداة بتحسب إيه بالظبط</h2>
      <p>
        بتقسّم النص لكلمات، بتشيل كلمات الوظيفة الشائعة زي «مطلوب» و«المتطلبات»، وبتدّي وزن أكبر للكلمة
        اللي الإعلان بيكرّرها. النتيجة نسبة تغطية للكلمات المهمة في الإعلان، مش تقييم لقوة سيرتك ولا تنبؤ
        بقبولك في الوظيفة.
      </p>
    </section>`,
  });
}

export function appPage({ user }) {
  return layout({
    title: 'التحليل',
    user,
    active: 'app',
    body: `<section class="wrap section">
      <div class="section-head">
        <h1 class="page-title">التحليل</h1>
        <p class="muted">لازم النصين ٢٠ حرف على الأقل.</p>
      </div>

      <form id="analyze-form" class="analyze-grid" novalidate>
        <div class="field">
          <label for="jobText">إعلان الوظيفة</label>
          <textarea id="jobText" name="jobText" dir="auto" spellcheck="false" placeholder="الصق وصف الوظيفة هنا"></textarea>
        </div>
        <div class="field">
          <label for="cvText">سيرتك الذاتية</label>
          <textarea id="cvText" name="cvText" dir="auto" spellcheck="false" placeholder="الصق سيرتك هنا"></textarea>
        </div>
        <div class="form-actions">
          <button class="button" type="submit">حلّل</button>
          <button class="button ghost" type="button" id="sample-btn">مثال جاهز</button>
          <span id="status" class="status" role="status" aria-live="polite"></span>
        </div>
      </form>

      <section id="result" class="result" hidden>
        <div class="score-panel">
          <div class="score-number" dir="ltr"><span id="score-value">0</span><span class="score-unit">%</span></div>
          <div>
            <h2 id="score-headline" class="score-headline"></h2>
            <p id="score-stats" class="muted"></p>
          </div>
        </div>

        <div class="result-grid">
          <article class="panel">
            <h3>ناقص في سيرتك <span id="missing-count" class="count">0</span></h3>
            <div id="missing-list" class="chips"></div>
          </article>
          <article class="panel">
            <h3>موجود عندك <span id="matched-count" class="count">0</span></h3>
            <div id="matched-list" class="chips"></div>
          </article>
        </div>

        <div class="save-row" id="save-row">
          <div class="save-field">
            <label for="report-title">اسم التقرير</label>
            <input id="report-title" type="text" maxlength="80" placeholder="مثال: وظيفة واجهات في شركة X">
          </div>
          <button class="button" type="button" id="save-btn">احفظ التقرير</button>
          <span id="save-status" class="status" role="status" aria-live="polite"></span>
        </div>
        <p class="muted small" id="save-hint">
          ${user ? 'بنحفظ اسم التقرير والكلمات بس، مش نص سيرتك.' : 'عشان تحفظ التقرير وتتابع تقدمك، اعمل حساب.'}
        </p>
      </section>
    </section>`,
  });
}

export function historyPage({ user, reports }) {
  const rows = reports.length
    ? `<table class="table">
        <thead><tr><th>التقرير</th><th>التغطية</th><th>التاريخ</th></tr></thead>
        <tbody>
        ${reports
          .map(
            (report) => `<tr>
              <td>${esc(report.title)}</td>
              <td class="num">${report.score}%</td>
              <td class="muted">${new Date(report.created_at).toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}</td>
            </tr>`
          )
          .join('')}
        </tbody>
      </table>`
    : `<div class="empty">
        <p>مفيش تقارير محفوظة لسه.</p>
        <a class="button" href="/app">ابدأ تحليل</a>
      </div>`;

  return layout({
    title: 'تقاريري',
    user,
    active: 'history',
    body: `<section class="wrap section">
      <div class="section-head"><h1 class="page-title">تقاريري</h1></div>
      ${rows}
    </section>`,
  });
}

export function insightsPage({ user, terms, totalReports, demoReports = 0 }) {
  const rows = terms.length
    ? `<table class="table">
        <thead>
          <tr><th>الكلمة</th><th>مرات الطلب</th><th>ظهرت في</th><th>نسبة اللي عندهم الكلمة</th></tr>
        </thead>
        <tbody>
        ${terms
          .map(
            (term) => `<tr>
              <td>${esc(term.term)}</td>
              <td class="num">${term.weight}</td>
              <td class="num">${term.ads}</td>
              <td>
                <span class="bar" aria-hidden="true"><span style="width:${term.coverage}%"></span></span>
                <span class="num small">${term.coverage}%</span>
              </td>
            </tr>`
          )
          .join('')}
        </tbody>
      </table>`
    : `<div class="empty">
        <p>لسه مفيش بيانات كفاية. المهارات بتظهر هنا بعد ما يتحفظ عدد كافي من التقارير.</p>
        <a class="button" href="/app">ابدأ تحليل</a>
      </div>`;

  return layout({
    title: 'المهارات المطلوبة',
    user,
    active: 'insights',
    body: `<section class="wrap section">
      <div class="section-head">
        <h1 class="page-title">المهارات المطلوبة</h1>
        <p class="muted">محسوبة من ${totalReports} إعلان وظيفة اتحفظوا على الموقع.</p>
      </div>
      ${
        demoReports > 0
          ? `<p class="alert example-note" role="note">
              جزء من الأرقام اللي تحت (${demoReports} تقرير) بيانات تجريبية من ملف الـ seed، مش من مستخدمين حقيقيين.
              لو الموقع منشور لناس حقيقية، شيلها: امسح قاعدة البيانات أو شغّل من غير <code>npm run seed</code>.
            </p>`
          : ''
      }
      <p class="lead small">
        العمود الأخير بيقول: من كل الناس اللي حلّلوا إعلانات فيها الكلمة دي، كام واحد كانت الكلمة موجودة في سيرته؟
        الرقم الواطي معناه إن الكلمة مطلوبة ومحدش بيكتبها.
      </p>
      <p class="muted small">
        الجدول ده بيعرض مهارات من قائمة معتمدة بس. أي كلام تاني في الإعلان (أسماء شركات أو ناس أو مشاريع)
        مبيظهرش هنا، وبيقعد في تقريرك إنت لوحدك.
      </p>
      ${rows}
    </section>`,
  });
}

export function authPage({ mode, user, error = '', values = {} }) {
  const isSignup = mode === 'signup';
  return layout({
    title: isSignup ? 'حساب جديد' : 'دخول',
    user,
    active: 'auth',
    body: `<section class="wrap section narrow">
      <h1 class="page-title">${isSignup ? 'حساب جديد' : 'دخول'}</h1>
      ${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
      <form method="post" action="${isSignup ? '/signup' : '/signin'}" class="stack">
        ${isSignup ? `<label for="name">الاسم</label>
        <input id="name" name="name" type="text" required value="${esc(values.name ?? '')}">` : ''}
        <label for="email">البريد الإلكتروني</label>
        <input id="email" name="email" type="email" required value="${esc(values.email ?? '')}">
        <label for="password">كلمة المرور</label>
        <input id="password" name="password" type="password" required minlength="8">
        <button class="button" type="submit">${isSignup ? 'أنشئ الحساب' : 'ادخل'}</button>
      </form>
      <p class="muted small">
        ${isSignup ? 'عندك حساب بالفعل؟ <a href="/signin">ادخل</a>' : 'مفيش حساب؟ <a href="/signup">اعمل واحد</a>'}
      </p>
    </section>`,
  });
}

export function notFoundPage({ user }) {
  return layout({
    title: 'الصفحة مش موجودة',
    user,
    active: '',
    body: `<section class="wrap section narrow">
      <h1 class="page-title">الصفحة مش موجودة</h1>
      <p class="muted">يمكن الرابط قديم. <a href="/">ارجع للصفحة الرئيسية</a>.</p>
    </section>`,
  });
}
