/**
 * منصة المؤسس — الباك إند الخاص (المرحلة الأولى)
 * ------------------------------------------------
 * الصق هذا الكود في Apps Script داخل Google Sheet خاص بك (Extensions ← Apps Script)،
 * ثم شغّل دالة setup() مرة واحدة من المحرر، وانسخ مفتاح الأدمن من سجل التنفيذ (Logs).
 * بعدها: Deploy ← New deployment ← Web app ← Execute as: Me ← Who has access: Anyone
 * وانسخ رابط /exec وحطه في PLATFORM_API_URL في index.html و admin.html و exam-report.js
 *
 * الأسرار لا تُكتب هنا: مفتاح الأدمن وإعدادات تيليجرام في Script Properties.
 * (Project Settings ← Script Properties) — دالة setup تنشئ ADMIN_KEY تلقائياً.
 */

var TZ = 'Africa/Cairo';
var SHEETS = {
  students: 'الطلاب',
  payments: 'المدفوعات',
  attendance: 'الحضور',
  sessions: 'حصص_الحضور',
  exams: 'الدرجات',
  summary: 'ملخص_الطلاب',
  progress: 'التقدم',
  homework: 'الواجبات'
};
var HEADERS = {
  progress: ['code','data','updatedAt'],
  homework: ['createdAt','code','name','lessonKey','lesson','pages','count'],
  students: ['code','name','status','grades','terms','groupId','phone','parentPhone','dueType','dueAmount','nextDueDate','lastPaidAt','graceDays','resetAt','plan','planMonths','studentType','maxDevices','devices'],
  payments: ['id','createdAt','code','name','type','amount','receiptFileId','receiptUrl','status','reviewedAt','note','newDueDate'],
  attendance: ['id','createdAt','date','sessionId','groupId','code','name','minutesAfterStart'],
  sessions: ['id','date','groupId','code','openedAt','closesAt','status','meetLink','meetUpdatedAt'],
  exams: ['التاريخ والوقت','اسم الطالب (المسجل)','الكود','الصف','الامتحان','الدرجة','من','النسبة %','الاسم المكتوب في الامتحان'],
  summary: ['كود الطالب','اسم الطالب','نوع الطالب','المجموعة','الخطة','حالة الاشتراك','عدد مرات الحضور (الشهر الحالي)','عدد مرات الحضور (الإجمالي)','عدد مرات الدفع','تاريخ آخر دفع','قيمة آخر دفع','إجمالي المبلغ المدفوع','تاريخ الدفع القادم','عدد مرات تسليم الواجب','تاريخ آخر حضور']
};
/* عناوين الأعمدة والقيم الظاهرة في الشيت بالعربي، والكود بيترجمها داخلياً */
var HEADER_AR = {
  data:'بيانات التقدم', updatedAt:'آخر تحديث', id:'المعرف', createdAt:'تاريخ ووقت الإنشاء', code:'كود الطالب', name:'اسم الطالب',
  status:'الحالة', grades:'الصفوف', terms:'الترمات', groupId:'المجموعة', phone:'موبايل الطالب',
  parentPhone:'موبايل ولي الأمر', dueType:'نوع المستحق', dueAmount:'المبلغ المستحق',
  nextDueDate:'تاريخ الدفع القادم', lastPaidAt:'تاريخ آخر دفع', graceDays:'أيام السماح',
  resetAt:'وقت إعادة الضبط', plan:'الخطة', planMonths:'مدة الخطة بالشهور', studentType:'نوع الطالب', maxDevices:'حد الأجهزة', devices:'الأجهزة المسجلة',
  type:'النوع', amount:'المبلغ', receiptFileId:'معرف ملف الإيصال', receiptUrl:'رابط الإيصال',
  reviewedAt:'تاريخ المراجعة', note:'ملحوظة', newDueDate:'تاريخ الاستحقاق الجديد',
  date:'التاريخ', sessionId:'معرف الحصة', minutesAfterStart:'دقائق التأخير',
  openedAt:'وقت بدء الحصة', closesAt:'وقت إغلاق الحصة', meetLink:'رابط الحصة',
  meetUpdatedAt:'وقت تجديد رابط الحصة', lessonKey:'معرف الدرس', lesson:'الدرس',
  pages:'عدد الصفحات', count:'عدد الدروس المسلمة'
};
var HEADER_EN = {};
Object.keys(HEADER_AR).forEach(function(k){ HEADER_EN[HEADER_AR[k]] = k; });
var VALUE_AR = {
  active:'نشط', inactive:'موقوف', pending:'قيد المراجعة', approved:'تم الاعتماد',
  rejected:'مرفوض', open:'مفتوحة', closed:'مغلقة', group:'طالب مجموعة',
  platform:'طالب منصة', platform_monthly:'منصة شهري', platform_term:'منصة ترم'
};
var VALUE_EN = {};
Object.keys(VALUE_AR).forEach(function(k){ VALUE_EN[VALUE_AR[k]] = k; });
function arValue_(field, v) {
  return (field === 'status' || field === 'studentType' || field === 'plan') && VALUE_AR[v] ? VALUE_AR[v] : v;
}
function enValue_(field, v) {
  return (field === 'status' || field === 'studentType' || field === 'plan') && VALUE_EN[v] ? VALUE_EN[v] : v;
}
var GROUPS = {
  g3a: { label: 'تالتة إعدادي — الأحد والأربعاء ٨م', days: [0,3], hour: 20, minute: 0, amount: 240 },
  g3b: { label: 'تالتة إعدادي — الاثنين والخميس ٨م', days: [1,4], hour: 20, minute: 0, amount: 240 },
  g2:  { label: 'تانية إعدادي — السبت والثلاثاء ٨م', days: [6,2], hour: 20, minute: 0, amount: 240 },
  g1:  { label: 'أولى إعدادي — الأحد والأربعاء ٦م', days: [0,3], hour: 18, minute: 0, amount: 240 },
  g6:  { label: 'سادسة ابتدائي — السبت والثلاثاء ٦م', days: [6,2], hour: 18, minute: 0, amount: 200 }
};

function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_KEY')) {
    props.setProperty('ADMIN_KEY', 'adm_' + Utilities.getUuid().replace(/-/g,'').slice(0, 24));
  }
  Object.keys(SHEETS).forEach(function(k){ sheet_(k); });
  refreshSummary_();
  stateFile_();
  Logger.log('تم الإعداد ✅');
  Logger.log('مفتاح الأدمن (انسخه واحفظه في مكان آمن): ' + props.getProperty('ADMIN_KEY'));
  Logger.log('بعد النشر كـ Web app انسخ رابط /exec إلى PLATFORM_API_URL في الملفات الثلاثة.');
}

function doGet() {
  return json_({ ok: true, service: 'almouassis-platform', version: 'phase1-v12' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var started = Date.now(), action = '';
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    action = String(d.action || '');
    // توافق مع صيغة إرسال الدرجات القديمة (بدون action لكن فيها score)
    if (!action && d.score !== undefined) action = 'examResult';
    if (action !== 'login' && action !== 'classStatus' && action !== 'submitHomework' && action !== 'adminGetState') lock.waitLock(20000); // القراءة من غير قفل

    switch (action) {
      case 'login': return json_(login_(d));
      case 'classStatus': return json_(classStatus_(d));
      case 'submitPayment': return json_(submitPayment_(d));
      case 'submitAttendance': return json_(submitAttendance_(d));
      case 'joinClass': return json_(joinClass_(d));
      case 'saveProgress': return json_(saveProgress_(d));
      case 'submitHomework': return json_(submitHomework_(d));
      case 'examResult': return json_(examResult_(d));
      case 'adminGetState': requireAdmin_(d); return json_(adminGetState_());
      case 'adminSaveAll': requireAdmin_(d); return json_(adminSaveAll_(d));
      case 'adminListPayments': requireAdmin_(d); return json_({ ok: true, payments: rows_(sheet_('payments')).reverse() });
      case 'adminReviewPayment': requireAdmin_(d); return json_(reviewPayment_(d));
      case 'adminRecordPayment': requireAdmin_(d); return json_(recordManualPayment_(d));
      case 'adminOpenSession': requireAdmin_(d); return json_(openSession_(d));
      case 'adminCloseSession': requireAdmin_(d); return json_(closeSession_(d));
      case 'adminAttendance': requireAdmin_(d); return json_(adminAttendance_(d));
      case 'adminRefreshSummary': requireAdmin_(d); refreshSummary_(); return json_({ ok: true });
      case 'adminResetStudents': requireAdmin_(d); return json_(resetStudents_());
      default: return json_({ ok: false, error: 'unknown_action' });
    }
  } catch (err) {
    console.log('خطأ في ' + action + ': ' + err);
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
    console.log(action + ' — ' + (Date.now() - started) / 1000 + ' ثانية');
  }
}

/* ---------------- الطالب ---------------- */

function login_(d) {
  var code = clean_(d.code, 40);
  if (!code) return { ok: false, error: 'missing_code' };
  var st = findStudent_(code);
  if (!st) return { ok: false, error: 'invalid_code' };
  var pub = publicStudent_(st);
  // طالب منصة من غير صف مسجل: الصف اللي اختاره عند أول دخول يتربط بكوده
  // ويتسجل في الشيت، وإلا السيرفر ما يبعتش دروسه أصلاً
  // حد الأجهزة: ٠ = بدون حد، وغير كده الجهاز الجديد يترفض لو الحد اكتمل
  var maxDev = Number(st.maxDevices || 0);
  var deviceId = clean_(d.deviceId, 60);
  if (maxDev > 0 && deviceId) {
    var devices = parseArr_(st.devices);
    var known = devices.filter(function(x){ return x && x.id === deviceId; })[0];
    if (!known && devices.length >= maxDev) return { ok: false, error: 'device_limit' };
    if (known) known.lastSeen = todayStr_();
    else devices.push({ id: deviceId, firstSeen: todayStr_(), lastSeen: todayStr_() });
    try { updateStudent_(code, { devices: JSON.stringify(devices) }); } catch (e) {}
  }
  var picked = clean_(d.grade, 20);
  var validGrades = ['6', '1_prep', '2_prep', '3_prep'];
  if (!pub.grades.length && validGrades.indexOf(picked) > -1) {
    pub.grades = [picked];
    try { updateStudent_(code, { grades: JSON.stringify([picked]) }); } catch (e) {}
  }
  var state = readState_();
  var allowed = pub.accessAllowed;
  return {
    ok: true,
    student: pub,
    // روابط الدروس الكاملة لا تخرج إلا لطالب مسموح له فعلاً
    lessons: allowed ? lessonsFor_(pub, state) : [],
    rejectedPayment: rejectedPaymentFor_(code),
    progress: progressOf_(code).data,
    homework: homeworkOf_(code).map(function(h){ return String(h.lessonKey); }),
    gradesConfig: state.gradesConfig || [],
    termsOpen: state.termsOpen || {},
    attendance: attendanceStatus_(st),
    pendingPayment: pendingPaymentFor_(code)
  };
}

/* كل طالب ياخد دروس صفه وترمه المفتوح بس */
function lessonsFor_(pub, state) {
  var open = state.termsOpen || {};
  return (state.lessons || []).filter(function(l){
    var term = String(l.term || '1');
    // الخانة الفاضية تقفل مش تفتح: طالب من غير صف أو ترم مسجل ما ياخدش دروس
    return open[term] !== false
      && pub.grades.indexOf(String(l.grade)) > -1
      && pub.terms.indexOf(term) > -1;
  });
}

function classStatus_(d) {
  var code = clean_(d.code, 40), st = findStudent_(code);
  if (!st) return { ok: false, error: 'invalid_code' };
  return { ok: true, student: publicStudent_(st), attendance: attendanceStatus_(st),
           pendingPayment: pendingPaymentFor_(code), rejectedPayment: rejectedPaymentFor_(code) };
}

function rejectedPaymentFor_(code) {
  var list = rows_(sheet_('payments')).filter(function(p){ return String(p.code) === String(code); });
  var p = list[list.length - 1];
  return p && p.status === 'rejected' ? { note: String(p.note || '') } : null;
}

function submitPayment_(d) {
  var code = clean_(d.code, 40);
  var st = findStudent_(code);
  if (!st) return { ok: false, error: 'invalid_code' };
  if (pendingPaymentFor_(code)) return { ok: false, error: 'payment_already_pending' };
  var amount = Number(st.dueAmount || 0);
  if (!amount || amount <= 0) return { ok: false, error: 'no_amount_set' };
  var b64 = String(d.receiptBase64 || '');
  if (!b64 || b64.length > 4000000) return { ok: false, error: 'receipt_missing_or_too_large' };
  var mime = /^data:(image\/[a-zA-Z0-9.+-]+);base64,/.exec(b64);
  var raw = b64.replace(/^data:[^,]+,/, '');
  var blob = Utilities.newBlob(Utilities.base64Decode(raw), mime ? mime[1] : 'image/jpeg',
    'receipt_' + code + '_' + Date.now() + '.jpg');
  var id = 'pay_' + Date.now().toString(36) + Math.floor(Math.random()*1e6).toString(36);
  if (!sendReceipt_(blob, '💳 إيصال دفع جديد\n👤 ' + st.name + ' (' + code + ')\n💰 ' + amount + ' جنيه — ' + (st.dueType || '') +
      '\n🔖 ' + id + '\nراجعه من لوحة الأدمن.')) return { ok: false, error: 'telegram_failed' };
  var fileId = 'telegram';
  appendRow_('payments', {
    id: id, createdAt: nowStr_(), code: code, name: st.name,
    type: st.dueType || 'مصاريف مجموعة', amount: amount,
    receiptFileId: fileId, receiptUrl: '',
    status: 'pending', reviewedAt: '', note: '', newDueDate: ''
  });
  return { ok: true, paymentId: id, status: 'pending' };
}

function submitAttendance_(d) {
  var code = clean_(d.code, 40);
  var st = findStudent_(code);
  if (!st) return { ok: false, error: 'invalid_code' };
  if (studentType_(st) !== 'group') return { ok: false, error: 'platform_student' };
  if (!publicStudent_(st).accessAllowed) return { ok: false, error: 'subscription_not_active' };
  var sess = openSessionFor_(st.groupId);
  if (!sess) return { ok: false, error: 'no_open_session' };
  if (String(d.sessionCode || '').trim() !== String(sess.code)) return { ok: false, error: 'wrong_session_code' };
  var today = todayStr_();
  var already = rows_(sheet_('attendance')).some(function(r){
    return String(r.code) === code && String(r.sessionId) === String(sess.id);
  });
  if (already) return { ok: true, already: true, date: today };
  var mins = minutesAfterStart_(st.groupId);
  appendRow_('attendance', {
    id: 'att_' + Date.now().toString(36), createdAt: nowStr_(), date: today,
    sessionId: sess.id, groupId: st.groupId, code: code, name: st.name,
    minutesAfterStart: mins === null ? '' : mins
  });
  return { ok: true, already: false, date: today, minutesAfterStart: mins };
}

/* دخول الحصة بضغطة واحدة: يسجل الحضور ويرجع لينك الميت لطالب المجموعة بس */
function joinClass_(d) {
  var code = clean_(d.code, 40);
  var st = findStudent_(code);
  if (!st) return { ok: false, error: 'invalid_code' };
  if (studentType_(st) !== 'group') return { ok: false, error: 'platform_student' };
  if (!publicStudent_(st).accessAllowed) return { ok: false, error: 'subscription_not_active' };
  var sess = openSessionFor_(st.groupId);
  if (!sess || !sess.meetLink) return { ok: false, error: 'class_not_started' };
  var rec = recordAttendance_(st, sess);
  return { ok: true, already: rec.already, meetLink: String(sess.meetLink),
           groupLabel: GROUPS[st.groupId] ? GROUPS[st.groupId].label : '' };
}

function recordAttendance_(st, sess) {
  var code = String(st.code), today = todayStr_();
  var already = rows_(sheet_('attendance')).some(function(r){
    return String(r.code) === code && String(r.sessionId) === String(sess.id);
  });
  if (already) return { already: true };
  var mins = minutesAfterStart_(st.groupId);
  appendRow_('attendance', {
    id: 'att_' + Date.now().toString(36), createdAt: nowStr_(), date: today,
    sessionId: sess.id, groupId: st.groupId, code: code, name: st.name,
    minutesAfterStart: mins === null ? '' : mins
  });
  return { already: false, minutesAfterStart: mins };
}

function examResult_(d) {
  var code = clean_(d.code, 40);
  var st = code ? findStudent_(code) : null;
  if (!st) return { ok: false, error: 'invalid_code' }; // لا درجات مجهولة أو مزيفة
  var score = Number(d.score), total = Number(d.total);
  if (!isFinite(score) || !isFinite(total) || total <= 0 || score < 0 || score > total) {
    return { ok: false, error: 'bad_score' };
  }
  var pct = Math.round(score / total * 100);
  var sh = sheet_('exams');
  sh.appendRow([new Date(), clean_(st.name, 80), code, clean_(d.grade, 60),
                clean_(d.exam, 120), score, total, pct, clean_(d.typedName, 80)]);
  notify_('📝 درجة جديدة\n👤 ' + st.name + ' (' + code + ')\n📚 ' + clean_(d.exam, 120) +
          '\n🏆 ' + score + ' / ' + total + ' (' + pct + '%)');
  return { ok: true };
}

/* ---------------- الأدمن ---------------- */

function requireAdmin_(d) {
  var key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!key) throw new Error('admin_key_not_set_run_setup');
  if (String(d.adminKey || '') !== key) throw new Error('forbidden');
}

function adminGetState_() {
  var state = readState_();
  var students = studentsObject_();
  var pays = rows_(sheet_('payments'));
  // حالة دفع كل طالب عشان زرار التسجيل يتلون في الأدمن
  Object.keys(students).forEach(function(code){
    var mine = pays.filter(function(p){ return String(p.code) === code; });
    var approved = mine.filter(function(p){ return p.status === 'approved'; })
      .sort(function(a,b){ return String(a.reviewedAt||a.createdAt) < String(b.reviewedAt||b.createdAt) ? -1 : 1; });
    var last = approved.length ? approved[approved.length - 1] : null;
    students[code].payInfo = {
      pending: mine.some(function(p){ return p.status === 'pending'; }),
      lastAmount: last ? Number(last.amount || 0) : 0,
      lastDate: last ? String(last.reviewedAt || last.createdAt).slice(0, 10) : ''
    };
  });
  return {
    ok: true,
    lessons: state.lessons || [],
    gradesConfig: state.gradesConfig || [],
    termsOpen: state.termsOpen || {},
    students: students,
    payments: pays.filter(function(p){ return p.status === 'pending'; }).reverse()
  };
}

function adminSaveAll_(d) {
  if (d.students) return { ok: false, error: 'old_admin_version_reload' }; // الفحص قبل أي حفظ
  var existing = readState_();
  var incoming = Array.isArray(d.lessons) ? d.lessons : [];
  var incomingHasLinks = incoming.some(function(l){
    return l && (l.url_expl || l.url_notes || l.url_work || l.url_sol || l.url_exam || l.url_essay);
  });
  var existingHasLinks = (existing.lessons || []).some(function(l){
    return l && (l.url_expl || l.url_notes || l.url_work || l.url_sol || l.url_exam || l.url_essay);
  });
  // حماية: لا نمسح دروساً بروابطها بقائمة فارغة أو بلا روابط
  if (existingHasLinks && !incomingHasLinks) incoming = existing.lessons;
  var state = {
    lessons: incoming,
    gradesConfig: Array.isArray(d.gradesConfig) && d.gradesConfig.length ? d.gradesConfig : (existing.gradesConfig || []),
    termsOpen: d.termsOpen || existing.termsOpen || {}
  };
  writeState_(state);
  patchStudents_(d.studentPatch || {}, d.removed || []);
  
  return { ok: true, savedAt: nowStr_() };
}

/* بنعدّل الحقول اللي اتغيرت بس، فنسخة قديمة في المتصفح ما تمسحش اعتماد دفع */
function patchStudents_(patch, removed) {
  if (!Object.keys(patch).length && !removed.length) return;
  // قراءة مرة وكتابة مرة، بدل الكتابة خلية خلية
  var sh = sheet_('students'), head = HEADERS.students, width = head.length, last = sh.getLastRow();
  var values = last > 1 ? sh.getRange(2, 1, last - 1, width).getValues() : [];
  var gone = {}; removed.forEach(function(c){ gone[String(c)] = true; });
  var rows = values.filter(function(r){ return r[0] !== '' && !gone[String(r[0])]; });
  var rowOf = {}; rows.forEach(function(r){ rowOf[String(r[0])] = r; });
  Object.keys(patch).forEach(function(code){
    if (gone[code]) return;
    var fields = patch[code] || {}, row = rowOf[code];
    if (!row) {
      fields = Object.assign({ name:'', status:'active', grades:[], terms:['1','2'], groupId:'',
        phone:'', parentPhone:'', dueType:'', dueAmount:0, nextDueDate:'', lastPaidAt:'',
        graceDays:0, resetAt:0, plan:'', planMonths:1, studentType:'', maxDevices:0, devices:[] }, fields);
      row = head.map(function(){ return ''; });
      row[0] = code; rows.push(row); rowOf[code] = row;
    }
    Object.keys(fields).forEach(function(k){
      var c = head.indexOf(k);
      if (c < 1) return;
      var v = fields[k];
      if (k === 'grades' || k === 'terms' || k === 'devices') v = JSON.stringify(v || []);
      else if (k === 'name') v = clean_(v, 80);
      row[c] = arValue_(k, v == null ? '' : v);
    });
  });
  if (last > 1) sh.getRange(2, 1, last - 1, width).clearContent();
  if (!rows.length) return;
  sh.getRange(2, head.indexOf('phone') + 1, rows.length, 2).setNumberFormat('@');
  sh.getRange(2, 1, rows.length, width).setValues(rows);
}

function reviewPayment_(d) {
  var sh = sheet_('payments');
  var list = rows_(sh);
  var idx = -1;
  for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(d.paymentId)) { idx = i; break; }
  if (idx < 0) return { ok: false, error: 'payment_not_found' };
  var pay = list[idx];
  if (pay.status !== 'pending') return { ok: false, error: 'already_reviewed' };
  var approve = d.decision === 'approve';
  var rowNum = idx + 2;
  var col = {}; HEADERS.payments.forEach(function(h, i){ col[h] = i + 1; });
  sh.getRange(rowNum, col.status).setValue(approve ? 'تم الاعتماد' : 'مرفوض');
  sh.getRange(rowNum, col.reviewedAt).setValue(nowStr_());
  sh.getRange(rowNum, col.note).setValue(clean_(d.note, 200));
  var newDue = '';
  if (approve) {
    var st = findStudent_(String(pay.code));
    if (st) {
      var base = st.nextDueDate && st.nextDueDate > todayStr_() ? st.nextDueDate : todayStr_();
      newDue = addMonths_(base, Math.max(1, Number(st.planMonths || 1)));
      updateStudent_(String(pay.code), { status: 'active', lastPaidAt: todayStr_(), nextDueDate: newDue });
      sh.getRange(rowNum, col.newDueDate).setValue(newDue);
    }
  }
  
  return { ok: true, decision: approve ? 'approved' : 'rejected', newDueDate: newDue };
}

/* تسجيل دفع يدوي (كاش/تحويل خارج المنصة): يتسجل بقيمته ويمد الاشتراك */
function recordManualPayment_(d) {
  var code = clean_(d.code, 40);
  var st = findStudent_(code);
  if (!st) return { ok: false, error: 'student_not_found' };
  var amount = Number(d.amount || st.dueAmount || 0);
  if (!amount || amount <= 0) return { ok: false, error: 'amount_required' };
  var base = st.nextDueDate && st.nextDueDate > todayStr_() ? st.nextDueDate : todayStr_();
  var newDue = addMonths_(base, Math.max(1, Number(st.planMonths || 1)));
  var id = 'pay_' + Utilities.getUuid().replace(/-/g,'').slice(0, 12);
  sheet_('payments').appendRow([id, nowStr_(), code, st.name, st.dueType || 'دفع يدوي',
    amount, 'manual', '', 'تم الاعتماد', nowStr_(), 'دفع يدوي من الأدمن', newDue]);
  updateStudent_(code, { status: 'active', lastPaidAt: todayStr_(), nextDueDate: newDue });
  
  return { ok: true, amount: amount, newDueDate: newDue };
}

function openSession_(d) {
  var groupId = clean_(d.groupId, 20);
  if (!GROUPS[groupId]) return { ok: false, error: 'unknown_group' };
  var date = /^\d{4}-\d{2}-\d{2}$/.test(String(d.date || '')) ? String(d.date) : todayStr_();
  var meetLink = clean_(d.meetLink, 200);
  if (meetLink && !/^https:\/\/meet\.google\.com\//.test(meetLink)) {
    return { ok: false, error: 'bad_meet_link' };
  }
  var closes = new Date(Date.now() + 2 * 60 * 60 * 1000); // إغلاق تلقائي بعد ساعتين لو نسيت تنهيها
  var closesStr = Utilities.formatDate(closes, TZ, 'yyyy-MM-dd HH:mm:ss');
  var sh = sheet_('sessions');
  var rows = rows_(sh);

  /* لو الحصة شغالة أصلًا والميت فصل بعد ساعة: نبدّل اللينك في نفس الجلسة
     بدل ما نعمل جلسة جديدة، عشان حضور الطلاب ما يتسجلش مرتين */
  var openIdx = -1;
  rows.forEach(function(r, i){
    if (String(r.groupId) === groupId && String(r.date) === date && r.status === 'open') openIdx = i;
  });
  if (openIdx > -1 && meetLink) {
    sh.getRange(openIdx + 2, HEADERS.sessions.indexOf('meetLink') + 1).setValue(meetLink);
    sh.getRange(openIdx + 2, HEADERS.sessions.indexOf('meetUpdatedAt') + 1).setValue(nowStr_());
    sh.getRange(openIdx + 2, HEADERS.sessions.indexOf('closesAt') + 1).setValue(closesStr);
    var cur = rows[openIdx];
    return { ok: true, updated: true, sessionId: cur.id, sessionCode: cur.code,
             date: date, groupId: groupId, meetLink: meetLink,
             groupLabel: GROUPS[groupId].label };
  }

  // إغلاق أي جلسة مفتوحة سابقة لنفس المجموعة واليوم
  rows.forEach(function(r, i){
    if (String(r.groupId) === groupId && String(r.date) === date && r.status === 'open') {
      sh.getRange(i + 2, HEADERS.sessions.indexOf('status') + 1).setValue('مغلقة');
    }
  });
  var code = String(Math.floor(1000 + Math.random() * 9000));
  var id = 'ses_' + Date.now().toString(36);
  appendRow_('sessions', {
    id: id, date: date, groupId: groupId, code: code,
    openedAt: nowStr_(), closesAt: closesStr, status: 'open',
    meetLink: meetLink, meetUpdatedAt: nowStr_()
  });
  return { ok: true, updated: false, sessionId: id, sessionCode: code, date: date, groupId: groupId, meetLink: meetLink,
           groupLabel: GROUPS[groupId].label };
}

/* إنهاء الحصة يدويًا: يقفل أي جلسة مفتوحة للمجموعة في اليوم ده،
   فزرار «دخول الحصة» يختفي عند الطلاب خلال ثواني */
function closeSession_(d) {
  var groupId = clean_(d.groupId, 20);
  if (!GROUPS[groupId]) return { ok: false, error: 'unknown_group' };
  var date = /^\d{4}-\d{2}-\d{2}$/.test(String(d.date || '')) ? String(d.date) : todayStr_();
  var sh = sheet_('sessions');
  var closed = 0;
  rows_(sh).forEach(function(r, i){
    if (String(r.groupId) === groupId && String(r.date) === date && r.status === 'open') {
      sh.getRange(i + 2, HEADERS.sessions.indexOf('status') + 1).setValue('مغلقة');
      sh.getRange(i + 2, HEADERS.sessions.indexOf('closesAt') + 1).setValue(nowStr_());
      closed++;
    }
  });
  return { ok: true, closed: closed, groupId: groupId, date: date,
           groupLabel: GROUPS[groupId].label };
}

function adminAttendance_(d) {
  var groupId = clean_(d.groupId, 20);
  var date = /^\d{4}-\d{2}-\d{2}$/.test(String(d.date || '')) ? String(d.date) : todayStr_();
  var present = rows_(sheet_('attendance')).filter(function(r){
    return String(r.groupId) === groupId && String(r.date) === date;
  });
  var presentCodes = {};
  present.forEach(function(r){ presentCodes[String(r.code)] = true; });
  var absent = Object.keys(studentsObject_()).map(function(c){
    var s = studentsObject_()[c]; s.code = c; return s;
  }).filter(function(s){
    return String(s.groupId) === groupId && s.status === 'active' && !presentCodes[String(s.code)];
  });
  return { ok: true, date: date, groupId: groupId, present: present, absent: absent };
}

/* شيت ملخص زي شيت إدارة الطلاب: صف لكل طالب يتحدث تلقائياً */
function refreshSummary_() {
  var students = studentsObject_();
  var att = rows_(sheet_('attendance'));
  var pays = rows_(sheet_('payments')).filter(function(p){ return p.status === 'approved'; });
  var hws = rows_(sheet_('homework'));
  var monthPrefix = todayStr_().slice(0, 7);
  var values = Object.keys(students).sort().map(function(code){
    var st = students[code];
    var myAtt = att.filter(function(r){ return String(r.code) === code; });
    var myAttMonth = myAtt.filter(function(r){ return String(r.date).slice(0,7) === monthPrefix; });
    var myPays = pays.filter(function(r){ return String(r.code) === code; })
      .sort(function(a,b){ return String(a.reviewedAt||a.createdAt) < String(b.reviewedAt||b.createdAt) ? -1 : 1; });
    var last = myPays.length ? myPays[myPays.length-1] : null;
    var total = myPays.reduce(function(sum,p){ return sum + Number(p.amount||0); }, 0);
    var pub = publicStudent_(Object.assign({code:code}, st));
    var status = String(st.status||'active') !== 'active' ? 'موقوف'
      : !st.nextDueDate ? 'لم يُحدد تاريخ دفع'
      : pub.daysLeft < 0 ? '⚠️ حان موعد دفع الشهر الجديد'
      : pub.daysLeft <= 7 ? '🔔 قرب موعد الدفع'
      : '✅ مشترك';
    return [code, st.name, studentType_(st) === 'group' ? 'طالب مجموعة' : 'طالب منصة',
      GROUPS[st.groupId] ? GROUPS[st.groupId].label : '',
      st.dueType || '', status, myAttMonth.length, myAtt.length, myPays.length,
      last ? String(last.reviewedAt||last.createdAt).slice(0,10) : (st.lastPaidAt || 'لم يدفع'),
      last ? Number(last.amount||0) : '', total, st.nextDueDate || '',
      hws.filter(function(r){ return String(r.code) === code; }).length,
      myAtt.length ? myAtt.map(function(r){ return String(r.date); }).sort().pop() : 'لم يحضر'];
  });
  var sh = sheet_('summary');
  var lastRow = sh.getLastRow();
  if (lastRow > 1) sh.getRange(2, 1, lastRow - 1, HEADERS.summary.length).clearContent();
  if (values.length) sh.getRange(2, 1, values.length, HEADERS.summary.length).setValues(values);
  // سطر الإجماليات زي شيت الإدارة: إيرادات الشهر الحالي والإجمالي
  var monthTotal = pays.filter(function(p){ return String(p.reviewedAt||p.createdAt).slice(0,7) === monthPrefix; })
    .reduce(function(sum,p){ return sum + Number(p.amount||0); }, 0);
  var grandTotal = pays.reduce(function(sum,p){ return sum + Number(p.amount||0); }, 0);
  var totalsRow = values.length + 2;
  sh.getRange(totalsRow, 1).setValue('💰 الإجماليات');
  sh.getRange(totalsRow, 2).setValue('إيرادات الشهر الحالي: ' + monthTotal + ' جنيه');
  sh.getRange(totalsRow, 4).setValue('الإيرادات الكلية: ' + grandTotal + ' جنيه');
  sh.getRange(totalsRow, 1, 1, 5).setFontWeight('bold').setBackground('#fef08a');
}

/* تصفير بيانات الطلاب للبدء النظيف (الدروس تفضل زي ما هي) */
function resetStudents_() {
  ['students','payments','attendance','sessions','summary'].forEach(function(k){
    var sh = sheet_(k), last = sh.getLastRow();
    if (last > 1) sh.getRange(2, 1, last - 1, sh.getLastColumn()).clearContent();
  });
  
  return { ok: true };
}

/* ---------------- مساعدات ---------------- */

function publicStudent_(st) {
  var today = todayStr_();
  var due = st.nextDueDate || '';
  var grace = Number(st.graceDays || 0);
  var daysLeft = due ? diffDays_(today, due) : null;
  var overdueBeyondGrace = due ? (diffDays_(due, today) > grace) : false;
  var active = String(st.status || 'active') === 'active';
  return {
    name: st.name, status: st.status || 'active',
    grades: gradesOf_(st), terms: parseArr_(st.terms),
    studentType: studentType_(st),
    groupId: st.groupId || '', groupLabel: GROUPS[st.groupId] ? GROUPS[st.groupId].label : '',
    dueType: st.dueType || '', dueAmount: Number(st.dueAmount || 0), plan: st.plan || '', planMonths: Number(st.planMonths || 1),
    nextDueDate: due, lastPaidAt: st.lastPaidAt || '', graceDays: grace,
    daysLeft: daysLeft, resetAt: Number(st.resetAt || 0),
    maxDevices: Number(st.maxDevices || 0), devicesCount: parseArr_(st.devices).length,
    accessAllowed: active && !overdueBeyondGrace,
    blockReason: !active ? 'inactive' : (overdueBeyondGrace ? 'payment_overdue' : '')
  };
}

function gradesOf_(st) {
  var g = parseArr_(st.grades);
  var byGroup = { g6: '6', g1: '1_prep', g2: '2_prep', g3a: '3_prep', g3b: '3_prep' };
  return g.length || !byGroup[st.groupId] ? g : [byGroup[st.groupId]];
}

function studentType_(st) {
  if (st.studentType === 'group' || st.studentType === 'platform') return st.studentType;
  return (st.plan === 'group' || st.groupId) && st.plan !== 'platform_monthly' && st.plan !== 'platform_term'
    ? 'group' : 'platform';
}

function attendanceStatus_(st) {
  if (studentType_(st) !== 'group') return { hasGroup: false, studentType: 'platform' };
  if (!st.groupId || !GROUPS[st.groupId]) return { hasGroup: false };
  var sess = openSessionFor_(st.groupId);
  var done = false;
  if (sess) {
    done = rows_(sheet_('attendance')).some(function(r){
      return String(r.code) === String(st.code) && String(r.sessionId) === String(sess.id);
    });
  }
  return {
    hasGroup: true, studentType: 'group', groupId: st.groupId, groupLabel: GROUPS[st.groupId].label,
    sessionOpen: !!sess, alreadyRegistered: done,
    classLive: !!(sess && sess.meetLink),
    sessionId: sess ? String(sess.id) : '',
    meetUpdatedAt: sess ? String(sess.meetUpdatedAt || sess.openedAt || '') : ''
  };
}

function openSessionFor_(groupId) {
  if (!groupId) return null;
  var today = todayStr_(), now = nowStr_();
  var list = rows_(sheet_('sessions')).filter(function(r){
    return String(r.groupId) === String(groupId) && String(r.date) === today &&
           r.status === 'open' && String(r.closesAt) >= now;
  });
  return list.length ? list[list.length - 1] : null;
}

function pendingPaymentFor_(code) {
  var list = rows_(sheet_('payments')).filter(function(p){
    return String(p.code) === String(code) && p.status === 'pending';
  });
  if (!list.length) return null;
  var p = list[list.length - 1];
  return { id: p.id, amount: Number(p.amount || 0), type: p.type, createdAt: p.createdAt, status: 'pending' };
}

function minutesAfterStart_(groupId) {
  var g = GROUPS[groupId]; if (!g) return null;
  var now = new Date();
  var hm = Utilities.formatDate(now, TZ, 'HH:mm').split(':');
  return (Number(hm[0]) * 60 + Number(hm[1])) - (g.hour * 60 + g.minute);
}

function findStudent_(code) {
  var list = rows_(sheet_('students'));
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].code) === String(code)) { list[i].code = String(code); return list[i]; }
  }
  return null;
}

function studentsObject_() {
  var obj = {};
  rows_(sheet_('students')).forEach(function(r){
    if (!r.code) return;
    obj[String(r.code)] = {
      name: r.name, status: r.status || 'active',
      grades: parseArr_(r.grades), terms: parseArr_(r.terms),
      groupId: r.groupId || '', phone: String(r.phone || ''), parentPhone: String(r.parentPhone || ''),
      dueType: r.dueType || '', dueAmount: Number(r.dueAmount || 0),
      nextDueDate: r.nextDueDate || '', lastPaidAt: r.lastPaidAt || '',
      graceDays: Number(r.graceDays || 0), resetAt: Number(r.resetAt || 0),
      plan: r.plan || '', planMonths: Number(r.planMonths || 1),
      studentType: r.studentType || '',
      maxDevices: Number(r.maxDevices || 0), devices: parseArr_(r.devices)
    };
  });
  return obj;
}

function replaceStudents_(obj) {
  var sh = sheet_('students');
  var values = Object.keys(obj).map(function(code){
    var s = obj[code] || {};
    return [code, clean_(s.name, 80), arValue_('status', s.status || 'active'),
      JSON.stringify(s.grades || []), JSON.stringify(s.terms || ['1','2']),
      s.groupId || '', String(s.phone || ''), String(s.parentPhone || ''),
      s.dueType || '', Number(s.dueAmount || 0), s.nextDueDate || '',
      s.lastPaidAt || '', Number(s.graceDays == null ? 3 : s.graceDays), Number(s.resetAt || 0),
      arValue_('plan', s.plan || ''), Math.max(1, Number(s.planMonths || 1)), arValue_('studentType', s.studentType || ''),
      Number(s.maxDevices || 0), JSON.stringify(s.devices || [])];
  });
  var last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, HEADERS.students.length).clearContent();
  if (values.length) sh.getRange(2, 1, values.length, HEADERS.students.length).setValues(values);
  // أرقام الهواتف كنص حتى لا يضيع الصفر الأول
  if (values.length) {
    sh.getRange(2, 7, values.length, 2).setNumberFormat('@');
  }
}

function updateStudent_(code, patch) {
  var sh = sheet_('students');
  var list = rows_(sh);
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].code) === String(code)) {
      Object.keys(patch).forEach(function(k){
        var c = HEADERS.students.indexOf(k);
        if (c >= 0) sh.getRange(i + 2, c + 1).setValue(arValue_(k, patch[k]));
      });
      return true;
    }
  }
  return false;
}

/* حالة المنصة (الدروس بروابطها) في ملف Drive خاص، لا في data.json العام */
function stateFile_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('STATE_FILE_ID');
  if (id) { try { return DriveApp.getFileById(id); } catch (e) {} }
  var folder = privateFolder_();
  var file = folder.createFile('platform-state.json',
    JSON.stringify({ lessons: [], gradesConfig: [], termsOpen: {} }), MimeType.PLAIN_TEXT);
  props.setProperty('STATE_FILE_ID', file.getId());
  return file;
}
function readState_() {
  try { return JSON.parse(stateFile_().getBlob().getDataAsString()) || {}; }
  catch (e) { return {}; }
}
function writeState_(state) {
  stateFile_().setContent(JSON.stringify(state));
}
function privateFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PRIVATE_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var folder = DriveApp.createFolder('المؤسس — بيانات المنصة الخاصة');
  props.setProperty('PRIVATE_FOLDER_ID', folder.getId());
  return folder;
}
function receiptsFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('RECEIPTS_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var folder = privateFolder_().createFolder('إيصالات الدفع');
  props.setProperty('RECEIPTS_FOLDER_ID', folder.getId());
  return folder;
}

function sheet_(key) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEETS[key]);
  if (!sh) sh = ss.insertSheet(SHEETS[key]);
  if (sh.getLastRow() > 0) {
    // ترقية: إضافة أعمدة جديدة لشيت موجود من قبل
    var existing = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
    existing.forEach(function(h, i){
      if (HEADER_AR[h]) { sh.getRange(1, i + 1).setValue(HEADER_AR[h]); existing[i] = HEADER_AR[h]; }
    });
    HEADERS[key].forEach(function(h){
      var ar = HEADER_AR[h] || h;
      if (existing.indexOf(ar) < 0 && existing.indexOf(h) < 0) { existing.push(ar); sh.getRange(1, existing.length).setValue(ar); }
    });
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS[key].map(function(h){ return HEADER_AR[h] || h; }));
    sh.getRange(1, 1, 1, HEADERS[key].length).setFontWeight('bold')
      .setBackground('#1c2541').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.setRightToLeft(true);
  }
  return sh;
}
function rows_(sh) {
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  var head = values[0].map(String);
  return values.slice(1).filter(function(r){
    return r.some(function(c){ return c !== '' && c !== null; });
  }).map(function(r){
    var o = {};
    head.forEach(function(h, i){
      var key = HEADER_EN[h] || h;
      var v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, TZ, /^(closesAt|openedAt|meetUpdatedAt)$/.test(key) ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
      o[key] = enValue_(key, v);
    });
    return o;
  });
}
function appendRow_(key, obj) {
  sheet_(key).appendRow(HEADERS[key].map(function(h){ return obj[h] == null ? '' : arValue_(h, obj[h]); }));
}

function parseArr_(v) {
  if (Array.isArray(v)) return v.map(String);
  try { var a = JSON.parse(v || '[]'); return Array.isArray(a) ? a.map(String) : []; }
  catch (e) { return []; }
}
function clean_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max || 120);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function todayStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function nowStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function parseYmd_(s) {
  var p = String(s).split('-').map(Number);
  return Date.UTC(p[0], p[1] - 1, p[2]);
}
function diffDays_(fromYmd, toYmd) {
  return Math.round((parseYmd_(toYmd) - parseYmd_(fromYmd)) / 86400000);
}
function addMonths_(ymd, months) {
  var p = String(ymd).split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1 + months, 1));
  var lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(p[2], lastDay));
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
function notify_(text) {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TELEGRAM_BOT_TOKEN');
  var chat = props.getProperty('TELEGRAM_CHAT_ID');
  if (token && chat) {
    try {
      UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        payload: JSON.stringify({ chat_id: chat, text: text })
      });
    } catch (e) {}
  }
  var email = props.getProperty('NOTIFY_EMAIL');
  if (email) { try { MailApp.sendEmail(email, 'منصة المؤسس — تنبيه جديد', text); } catch (e) {} }
}

/* شغّلها مرة واحدة من محرر Apps Script: تحديث الملخص كل ساعة */
function installSummaryTrigger() {
  ScriptApp.getProjectTriggers().forEach(function(t){
    if (t.getHandlerFunction() === 'scheduledSummary') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('scheduledSummary').timeBased().everyHours(1).create();
}

function scheduledSummary() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try { refreshSummary_(); } finally { lock.releaseLock(); }
}

/* شغّلها من المحرر: تكتب شيت بالطلاب اللي صفهم أو ترمهم ناقص (من غير ما تغير بياناتهم) */
function listIncompleteStudents() {
  var all = studentsObject_(), out = [['الكود', 'الاسم', 'الناقص']];
  Object.keys(all).forEach(function(code){
    var st = all[code], miss = [];
    if (!gradesOf_(st).length) miss.push('الصف');
    if (!parseArr_(st.terms).length) miss.push('الترم');
    if (miss.length) out.push([code, st.name || '', miss.join(' و ')]);
  });
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('بيانات_ناقصة') || ss.insertSheet('بيانات_ناقصة');
  sh.clearContents();
  sh.getRange(1, 1, out.length, 3).setValues(out);
}

function homeworkOf_(code) {
  return rows_(sheet_('homework')).filter(function(h){ return String(h.code) === String(code); });
}

/* الصور بتروح تليجرام مباشرة، ومفيش حاجة بتتحفظ على Drive */
function submitHomework_(d) {
  var code = clean_(d.code, 40), st = findStudent_(code);
  if (!st) return { ok: false, error: 'invalid_code' };
  var pub = publicStudent_(st);
  if (!pub.accessAllowed) return { ok: false, error: 'subscription_not_active' };
  var pages = Number(d.pages), pdf = String(d.pdf || '');
  if (!(pages >= 1 && pages <= 6) || !pdf) return { ok: false, error: 'bad_images' };
  if (pdf.length > 8000000) return { ok: false, error: 'image_too_large' };
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TELEGRAM_BOT_TOKEN'), chat = props.getProperty('TELEGRAM_CHAT_ID');
  if (!token || !chat) return { ok: false, error: 'telegram_not_set' };
  var key = clean_(d.lessonKey, 200);
  var state = readState_();
  var found = (state.lessons || []).filter(function(l){
    return ('id_' + String(l.id || '')) === key || (String(l.grade) + '_' + String(l.title)) === key;
  })[0];
  if (!found) return { ok: false, error: 'lesson_not_found' };
  if (pub.grades.indexOf(String(found.grade)) < 0 || pub.terms.indexOf(String(found.term || '1')) < 0) {
    return { ok: false, error: 'lesson_not_in_subscription' };
  }
  var lesson = clean_(found.title, 150);
  var fileName = (st.name + ' - ' + lesson).replace(/[\\\/:*?"<>|]/g, ' ') + '.pdf';
  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendDocument', {
    method: 'post', muteHttpExceptions: true,
    payload: { chat_id: chat,
      caption: '📚 واجب: ' + lesson + '\n👤 ' + st.name + ' (' + code + ')\n📄 عدد الصفحات: ' + pages,
      document: Utilities.newBlob(Utilities.base64Decode(pdf), 'application/pdf', fileName) }
  });
  if (res.getResponseCode() !== 200) return { ok: false, error: 'telegram_failed' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var seen = {}; homeworkOf_(code).forEach(function(h){ seen[h.lessonKey] = 1; });
    seen[key] = 1;
    appendRow_('homework', { createdAt: nowStr_(), code: code, name: st.name, lessonKey: key,
      lesson: lesson, pages: pages, count: Object.keys(seen).length });
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/* شغّلها مرة من المحرر للتأكد إن تليجرام مظبوط */
function testTelegram() {
  var p = PropertiesService.getScriptProperties();
  var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + p.getProperty('TELEGRAM_BOT_TOKEN') + '/sendMessage', {
    method: 'post', muteHttpExceptions: true,
    payload: { chat_id: p.getProperty('TELEGRAM_CHAT_ID'), text: 'تليجرام شغال ✅' } });
  Logger.log(r.getContentText());
}

/* تقدم الطالب: صف واحد لكل كود */
function progressOf_(code) {
  var list = rows_(sheet_('progress'));
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].code) !== String(code)) continue;
    try { return { row: i + 2, data: JSON.parse(list[i].data) }; }
    catch (e) { return { row: i + 2, data: { done: {}, scores: {} } }; }
  }
  return { row: 0, data: { done: {}, scores: {} } };
}

function saveProgress_(d) {
  var code = clean_(d.code, 40);
  if (!findStudent_(code)) return { ok: false, error: 'invalid_code' };
  var p = progressOf_(code), data = p.data;
  var done = d.done || {}, scores = d.scores || {};
  Object.keys(done).slice(0, 500).forEach(function(k){
    if (done[k]) data.done[clean_(k, 200)] = 1; else delete data.done[clean_(k, 200)];
  });
  Object.keys(scores).slice(0, 500).forEach(function(k){
    var s = scores[k] || {};
    data.scores[clean_(k, 200)] = { score: Number(s.score), total: Number(s.total), date: clean_(s.date, 30) };
  });
  var text = JSON.stringify(data);
  if (text.length > 45000) return { ok: false, error: 'progress_too_large' };
  if (p.row) sheet_('progress').getRange(p.row, 2, 1, 2).setValues([[text, nowStr_()]]);
  else appendRow_('progress', { code: code, data: text, updatedAt: nowStr_() });
  return { ok: true };
}

/* الإيصال بيروح تليجرام بدل Drive */
function sendReceipt_(blob, caption) {
  var p = PropertiesService.getScriptProperties();
  var token = p.getProperty('TELEGRAM_BOT_TOKEN'), chat = p.getProperty('TELEGRAM_CHAT_ID');
  if (!token || !chat) return false;
  function send(method, field) {
    var payload = { chat_id: chat, caption: caption };
    payload[field] = blob;
    return UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method,
      { method: 'post', muteHttpExceptions: true, payload: payload }).getResponseCode() === 200;
  }
  return send('sendPhoto', 'photo') || send('sendDocument', 'document');
}
