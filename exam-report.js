// ضع هذا الملف في جذر الموقع بجانب index.html
// في صفحة الامتحان: <script src="../exam-report.js"></script> ثم عند الانتهاء: reportExamResult(الدرجة, الدرجة_الكاملة)

// ---- إعدادات استقبال الدرجات (Google Sheets) ----
var RESULT_ENDPOINT = 'https://script.google.com/macros/s/AKfycbz_5GJGHlIiMweQNB68MWGDav5R4Fj80P2Y5FbE3jhVzA8v9QWYFrTermpbgZ2zQlKRrQ/exec';   // الصق هنا رابط Web app الذي ينتجه Apps Script (ينتهي بـ /exec). فارغ = بدون إرسال.
var RESULT_SECRET = '100100';     // نفس قيمة SECRET في Apps Script

function reportExamResult(score, total) {
  var r = { exam: location.pathname, score: Number(score), total: Number(total), t: Date.now() };
  try { localStorage.setItem('exam_result', JSON.stringify(r)); } catch (e) {}
  try { if (window.opener) window.opener.postMessage({ type: 'exam_result', exam: r.exam, score: r.score, total: r.total, t: r.t }, location.origin); } catch (e) {}
  try { sendResultToTeacher_(r); } catch (e) {}
}

function sendResultToTeacher_(r) {
  if (!RESULT_ENDPOINT) { try { console.warn('[exam-report] RESULT_ENDPOINT فارغ: لن تُرسل الدرجة للمدرس'); } catch (e) {} return; }
  var guardKey = 'sent_' + r.exam + '_' + r.score + '_' + r.total;
  try {
    var last = Number(sessionStorage.getItem(guardKey) || 0);
    if (r.t - last < 5000) return;          // منع الإرسال المكرر بالخطأ
    sessionStorage.setItem(guardKey, String(r.t));
  } catch (e) {}

  var info = {};
  try { info = JSON.parse(localStorage.getItem('student_info') || '{}') || {}; } catch (e) {}

  var typed = '';
  var el = document.getElementById('display-student-name') || document.getElementById('result-display-name');
  if (el) typed = (el.textContent || '').replace(/^\s*الطالب\s*:?\s*/, '').trim();
  if (!typed) { var f = document.getElementById('student-name-field'); if (f) typed = (f.value || '').trim(); }

  var payload = JSON.stringify({
    secret: RESULT_SECRET,
    name: info.name || '',
    code: info.code || '',
    grade: info.gradeTitle || '',
    exam: (document.title || r.exam).replace(/\s*-\s*مستر.*$/, ''),
    typedName: typed,
    score: r.score,
    total: r.total
  });

  try { console.log('[exam-report] إرسال الدرجة للمدرس...'); } catch (e) {}
  fetch(RESULT_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: payload, keepalive: true })
    .catch(function () { try { navigator.sendBeacon(RESULT_ENDPOINT, payload); } catch (e) {} });
}
