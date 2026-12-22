// ضع هذا الملف في جذر الموقع بجانب index.html
// في صفحة الامتحان أضف قبل </body>:  <script src="../exam-report.js"></script>
// ثم عند انتهاء الامتحان استدعِ:  reportExamResult(درجة_الطالب, الدرجة_الكاملة);
function reportExamResult(score, total) {
  var r = { exam: location.pathname, score: Number(score), total: Number(total), t: Date.now() };
  try { localStorage.setItem('exam_result', JSON.stringify(r)); } catch (e) {}
  try { if (window.opener) window.opener.postMessage({ type: 'exam_result', exam: r.exam, score: r.score, total: r.total, t: r.t }, location.origin); } catch (e) {}
}
