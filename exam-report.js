// ضع هذا الملف في جذر الموقع بجانب index.html
// في صفحة الامتحان: <script src="../exam-report.js"></script> ثم عند الانتهاء: reportExamResult(الدرجة, الدرجة_الكاملة)
//
// المرحلة الأولى: لا يوجد سر مكتوب في هذا الملف. السيرفر يتحقق من كود الطالب
// المسجل في المنصة، فالدرجة لا تُقبل إلا لطالب موجود فعلاً.

// الصق هنا نفس رابط Web app اللي في index.html (ينتهي بـ /exec)
var PLATFORM_API_URL = 'https://script.google.com/macros/s/AKfycbypQBysAxi1lwalJxZJK9N1ckXO_xIwj7mvcCmP7bZguM7-ZUoQ7H7_tmd12y_rPdU8-A/exec';

function reportExamResult(score, total) {
  var r = { exam: location.pathname, score: Number(score), total: Number(total), t: Date.now() };
  try { localStorage.setItem('exam_result', JSON.stringify(r)); } catch (e) {}
  try { if (window.opener) window.opener.postMessage({ type: 'exam_result', exam: r.exam, score: r.score, total: r.total, t: r.t }, location.origin); } catch (e) {}
  try { sendResultToTeacher_(r); } catch (e) {}
}

function sendResultToTeacher_(r) {
  if (!PLATFORM_API_URL) { try { console.warn('[exam-report] PLATFORM_API_URL فارغ: لن تُرسل الدرجة للمدرس'); } catch (e) {} return; }

  var guardKey = 'sent_' + r.exam + '_' + r.score + '_' + r.total;
  try {
    var last = Number(sessionStorage.getItem(guardKey) || 0);
    if (r.t - last < 5000) return;
    sessionStorage.setItem(guardKey, String(r.t));
  } catch (e) {}

  var info = {};
  try { info = JSON.parse(localStorage.getItem('student_info') || '{}') || {}; } catch (e) {}
  if (!info.code) return; // لازم الطالب يكون داخل المنصة بكوده

  var typed = '';
  var el = document.getElementById('display-student-name') || document.getElementById('result-display-name');
  if (el) typed = (el.textContent || '').replace(/^\s*الطالب\s*:?\s*/, '').trim();
  if (!typed) { var f = document.getElementById('student-name-field'); if (f) typed = (f.value || '').trim(); }

  var payload = JSON.stringify({
    action: 'examResult',
    code: info.code,
    grade: info.gradeTitle || '',
    exam: (document.title || r.exam).replace(/\s*-\s*مستر.*$/, ''),
    typedName: typed,
    score: r.score,
    total: r.total
  });

  fetch(PLATFORM_API_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: payload, keepalive: true })
    .catch(function () { try { navigator.sendBeacon(PLATFORM_API_URL, payload); } catch (e) {} });
}
