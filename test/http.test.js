import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
import { saveReport, countDemoReports } from '../src/db.js';

const JOB = 'مطلوب مطور واجهات أمامية. المتطلبات: JavaScript و React و Git و REST API.';
const CV = 'أعمل بـ JavaScript و React و Git.';

async function startServer() {
  const { app, db } = createApp({ dbFile: ':memory:' });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  return {
    db,
    base: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function cookieFrom(response) {
  const header = response.headers.getSetCookie?.() ?? [];
  const raw = header.find((value) => value.startsWith('sid=')) ?? '';
  return raw.split(';')[0];
}

async function signUp(base, email = 'test@example.com') {
  const response = await fetch(`${base}/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ name: 'مستخدم تجريبي', email, password: 'password123' }),
    redirect: 'manual',
  });
  return { response, cookie: cookieFrom(response) };
}

test('home page renders', async () => {
  const server = await startServer();
  try {
    const response = await fetch(`${server.base}/`);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /فجوة/);
    assert.match(html, /ابدأ التحليل/);
  } finally {
    await server.close();
  }
});

test('analyze returns a score and the term lists', async () => {
  const server = await startServer();
  try {
    const response = await fetch(`${server.base}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobText: JOB, cvText: CV }),
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.ok(data.score > 0 && data.score < 100, `score ${data.score}`);
    assert.ok(data.missing.some((entry) => entry.term === 'API'));
  } finally {
    await server.close();
  }
});

test('analyze rejects text that is too short', async () => {
  const server = await startServer();
  try {
    const response = await fetch(`${server.base}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobText: 'قصير', cvText: CV }),
    });
    assert.equal(response.status, 400);
  } finally {
    await server.close();
  }
});

test('signup creates a session and opens the history page', async () => {
  const server = await startServer();
  try {
    const { response, cookie } = await signUp(server.base);
    assert.equal(response.status, 302);
    assert.ok(cookie.startsWith('sid='));

    const history = await fetch(`${server.base}/history`, { headers: { cookie } });
    const html = await history.text();
    assert.equal(history.status, 200);
    assert.match(html, /تقاريري/);
  } finally {
    await server.close();
  }
});

test('signup refuses a duplicate email', async () => {
  const server = await startServer();
  try {
    await signUp(server.base);
    const { response } = await signUp(server.base);
    assert.equal(response.status, 409);
  } finally {
    await server.close();
  }
});

test('signin rejects a wrong password', async () => {
  const server = await startServer();
  try {
    await signUp(server.base);
    const response = await fetch(`${server.base}/signin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ email: 'test@example.com', password: 'wrongpassword' }),
      redirect: 'manual',
    });
    assert.equal(response.status, 401);
  } finally {
    await server.close();
  }
});

test('saving a report needs a signed-in user', async () => {
  const server = await startServer();
  try {
    const response = await fetch(`${server.base}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'وظيفة', jobText: JOB, cvText: CV }),
    });
    assert.equal(response.status, 401);
  } finally {
    await server.close();
  }
});

test('saved reports feed the public skills index without storing CV text', async () => {
  const server = await startServer();
  try {
    const { cookie } = await signUp(server.base);

    for (const title of ['إعلان أول', 'إعلان تاني']) {
      const saved = await fetch(`${server.base}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify({ title, jobText: JOB, cvText: CV }),
      });
      assert.equal(saved.status, 201);
    }

    const insights = await fetch(`${server.base}/api/insights`);
    const data = await insights.json();
    assert.equal(data.totalReports, 2);
    const terms = data.terms.map((entry) => entry.term);
    assert.ok(terms.includes('JavaScript'), `terms: ${terms.join(', ')}`);

    const columns = server.db.prepare('PRAGMA table_info(reports)').all().map((column) => column.name);
    assert.ok(!columns.includes('cv_text'));
    const row = server.db.prepare('SELECT COUNT(*) AS total FROM report_terms').get();
    assert.ok(Number(row.total) > 0);
  } finally {
    await server.close();
  }
});

test('seeded example rows are flagged so the site can label them', async () => {
  const server = await startServer();
  try {
    const { cookie } = await signUp(server.base);
    const user = server.db.prepare('SELECT id FROM users LIMIT 1').get();
    saveReport(server.db, user.id, {
      title: 'تقرير مثال',
      score: 42,
      terms: [{ term: 'JavaScript', weight: 2, matched: true }],
      demo: true,
    });
    saveReport(server.db, user.id, {
      title: 'تقرير حقيقي',
      score: 50,
      terms: [{ term: 'JavaScript', weight: 1, matched: false }],
    });
    assert.equal(countDemoReports(server.db), 1);

    const page = await fetch(`${server.base}/insights`, { headers: { cookie } });
    const html = await page.text();
    assert.match(html, /بيانات تجريبية/);
  } finally {
    await server.close();
  }
});

test('the public index only shows curated skills, never arbitrary ad text', async () => {
  const server = await startServer();
  try {
    const { cookie } = await signUp(server.base);
    const job =
      'مطلوب مطور JavaScript للعمل في شركة النيل للتجارة، ومديره أحمد فتحي. JavaScript و JavaScript.';
    for (const title of ['إعلان أول', 'إعلان تاني']) {
      const saved = await fetch(`${server.base}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify({ title, jobText: job, cvText: 'خبرة في JavaScript و React.' }),
      });
      assert.equal(saved.status, 201);
    }

    const data = await (await fetch(`${server.base}/api/insights`)).json();
    const terms = data.terms.map((entry) => entry.term);
    assert.ok(terms.includes('JavaScript'), `terms: ${terms.join(', ')}`);
    for (const leaked of ['النيل', 'أحمد', 'فتحي', 'التجارة', 'مديره']) {
      assert.ok(!terms.some((term) => term.includes(leaked)), `${leaked} leaked into the public index`);
    }
  } finally {
    await server.close();
  }
});

test('unknown routes return the 404 page', async () => {
  const server = await startServer();
  try {
    const response = await fetch(`${server.base}/nope`);
    assert.equal(response.status, 404);
  } finally {
    await server.close();
  }
});
