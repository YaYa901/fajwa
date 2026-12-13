// Client-side wiring for the analyzer page. The scoring itself happens on the
// server so the same code path is covered by the tests.

const SAMPLE_JOB = `مطلوب مطور واجهات أمامية (Frontend Developer) للعمل على تطبيقات ويب حديثة.

المهام:
- بناء واجهات باستخدام HTML و CSS و JavaScript.
- التعامل مع REST API وربط الواجهة بالبيانات بصيغة JSON.
- تحويل تصاميم Figma إلى واجهات دقيقة ومتجاوبة مع الموبايل.
- تحسين أداء الصفحات وسرعة التحميل.

المتطلبات:
- خبرة سنة على الأقل في JavaScript.
- معرفة جيدة بـ React.
- التعامل مع Git و GitHub وإدارة الفروع.
- فهم أساسيات TypeScript.
- كتابة كود نظيف وقابل للاختبار.`;

const SAMPLE_CV = `مصمم جرافيك ومطور واجهات أمامية مبتدئ.

الخبرة:
- تصميم هويات بصرية وبوسترات لصفحات فيسبوك، وإدارة المحتوى اليومي.
- تحويل تصاميم إلى صفحات HTML و CSS و JavaScript.
- مشروع تخرج: تطبيق ويب مبني بـ JavaScript، منشور على Vercel، وإدارة الكود على GitHub.

المهارات: HTML، CSS، JavaScript، Git، GitHub، Figma، Microsoft Excel.`;

const form = document.getElementById('analyze-form');
if (form) {
  const els = {
    job: document.getElementById('jobText'),
    cv: document.getElementById('cvText'),
    status: document.getElementById('status'),
    result: document.getElementById('result'),
    scoreValue: document.getElementById('score-value'),
    headline: document.getElementById('score-headline'),
    stats: document.getElementById('score-stats'),
    missingList: document.getElementById('missing-list'),
    matchedList: document.getElementById('matched-list'),
    missingCount: document.getElementById('missing-count'),
    matchedCount: document.getElementById('matched-count'),
    title: document.getElementById('report-title'),
    saveBtn: document.getElementById('save-btn'),
    saveStatus: document.getElementById('save-status'),
  };

  let lastResult = null;

  const setStatus = (node, message, isError = false) => {
    node.textContent = message;
    node.classList.toggle('is-error', isError);
  };

  const fillChips = (container, entries, variant, emptyMessage) => {
    container.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'muted small';
      empty.textContent = emptyMessage;
      container.append(empty);
      return;
    }
    for (const entry of entries.slice(0, 60)) {
      const chip = document.createElement('span');
      chip.className = variant === 'matched' ? 'chip is-matched' : 'chip';
      chip.append(entry.term);
      if (entry.count > 1) {
        const weight = document.createElement('span');
        weight.className = 'chip-weight';
        weight.textContent = `×${entry.count}`;
        chip.append(weight);
      }
      container.append(chip);
    }
  };

  const render = (result) => {
    lastResult = result;
    els.scoreValue.textContent = String(result.score);
    els.headline.textContent =
      result.missing.length === 0
        ? 'سيرتك بتغطي كل الكلمات المهمة في الإعلان.'
        : `ناقص ${result.missing.length} كلمة من كلمات الإعلان المهمة.`;
    els.stats.textContent = `الإعلان ${result.stats.jobWords} كلمة و${result.stats.jobTerms} مصطلح، وسيرتك ${result.stats.cvWords} كلمة و${result.stats.cvTerms} مصطلح.`;
    els.missingCount.textContent = String(result.missing.length);
    els.matchedCount.textContent = String(result.matched.length);
    fillChips(els.missingList, result.missing, 'missing', 'مفيش كلمة ناقصة.');
    fillChips(els.matchedList, result.matched, 'matched', 'مفيش كلمة مشتركة بين النصين.');
    els.result.hidden = false;
    els.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const analyzeNow = async () => {
    const jobText = els.job.value.trim();
    const cvText = els.cv.value.trim();
    if (jobText.length < 20 || cvText.length < 20) {
      setStatus(els.status, 'لازم تلصق النصين، كل واحد ٢٠ حرف على الأقل.', true);
      return;
    }
    setStatus(els.status, 'بنجهّز النتيجة...');
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobText, cvText }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'حصل خطأ.');
      render(data);
      setStatus(els.status, '');
    } catch (error) {
      setStatus(els.status, error.message, true);
    }
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    analyzeNow();
  });

  const fillSample = () => {
    els.job.value = SAMPLE_JOB;
    els.cv.value = SAMPLE_CV;
    analyzeNow();
  };

  document.getElementById('sample-btn').addEventListener('click', fillSample);

  // ?demo=1 fills the sample and runs it, for screenshots and quick demos.
  if (new URLSearchParams(location.search).get('demo') === '1') fillSample();

  els.saveBtn.addEventListener('click', async () => {
    const title = els.title.value.trim();
    if (!title) {
      setStatus(els.saveStatus, 'اكتب اسم للتقرير الأول.', true);
      return;
    }
    if (!lastResult) {
      setStatus(els.saveStatus, 'حلّل الأول وبعدها احفظ.', true);
      return;
    }
    els.saveBtn.disabled = true;
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, jobText: els.job.value, cvText: els.cv.value }),
      });
      const data = await response.json();
      if (response.status === 401) {
        setStatus(els.saveStatus, 'لازم تعمل حساب عشان تحفظ التقرير.', true);
        return;
      }
      if (!response.ok) throw new Error(data.error || 'مقدرناش نحفظ.');
      setStatus(els.saveStatus, 'اتحفظ. هتلاقيه في «تقاريري».');
    } catch (error) {
      setStatus(els.saveStatus, error.message, true);
    } finally {
      els.saveBtn.disabled = false;
    }
  });
}
