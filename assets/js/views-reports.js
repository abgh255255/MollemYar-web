/* ==========================================================================
   View: Reports dashboard, class report card, student card, attendance,
   discipline and class comparison — all printable
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const UI = App.ui;
  const icon = App.icon;
  const views = App.views;

  const REPORTS = [
    { key: 'overview', label: 'نمای کلی', desc: 'شاخص‌ها، توزیع نمرات و روند آزمون‌ها', icon: 'pie-chart', tone: 'info' },
    { key: 'class', label: 'کارنامهٔ کلاس', desc: 'رتبه‌بندی و میانگین همهٔ دانش‌آموزان', icon: 'file-text', tone: 'violet' },
    { key: 'categories', label: 'عملکرد دسته‌ها', desc: 'میانگین آزمون‌ها به تفکیک نوع و دسته', icon: 'layers', tone: 'info' },
    { key: 'groups', label: 'عملکرد گروه‌ها', desc: 'رتبه‌بندی گروه‌های کلاسی و اعضا', icon: 'users', tone: 'success' },
    { key: 'card', label: 'کارنامهٔ دانش‌آموز', desc: 'کارنامهٔ قابل چاپ با ریز نمرات', icon: 'user', tone: 'success' },
    { key: 'attendance', label: 'حضور و غیاب', desc: 'گزارش جلسات و درصد حضور', icon: 'clipboard-check', tone: 'warning' },
    { key: 'discipline', label: 'انضباط', desc: 'تشویق‌ها، تذکرها و امتیاز خالص', icon: 'shield', tone: 'danger' },
    { key: 'compare', label: 'مقایسهٔ کلاس‌ها', desc: 'سنجش عملکرد کلاس‌ها با یکدیگر', icon: 'bar-chart', tone: 'info' },
  ];

  function listClasses() {
    return App.db.all(`SELECT c.*, s.name AS school_name, s.color AS school_color, s.academic_year, s.term AS school_term,
      (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id) AS student_count
      FROM classrooms c JOIN schools s ON s.id = c.school_id ORDER BY s.name, c.name`);
  }

  function classMetric(classId, term) {
    const row = App.db.one(`
      SELECT
        COALESCE((SELECT AVG(er.normalized) FROM exam_records er JOIN exams e ON e.id = er.exam_id
          WHERE e.class_id = ? AND er.is_absent = 0 AND e.term = ?), 0) AS exam_avg,
        COALESCE((SELECT AVG(ar.normalized) FROM activity_records ar JOIN activities a ON a.id = ar.activity_id
          WHERE a.class_id = ? AND ar.is_absent = 0 AND a.term = ?), 0) AS activity_avg,
        (SELECT COUNT(*) FROM attendance_records r JOIN attendance_sessions s ON s.id = r.session_id
          WHERE s.class_id = ? AND s.term = ? AND r.status = 0) AS present,
        (SELECT COUNT(*) FROM attendance_records r JOIN attendance_sessions s ON s.id = r.session_id
          WHERE s.class_id = ? AND s.term = ?) AS att_total,
        (SELECT COUNT(*) FROM exams WHERE class_id = ? AND term = ?) AS exam_count
    `, [classId, term, classId, term, classId, term, classId, term, classId, term]);
    const students = App.classView.listStudents(classId, term);
    const totals = students.map((s) => {
      const e = Number(s.exam_avg) || 0;
      const a = Number(s.activity_avg) || 0;
      return e && a ? (e + a) / 2 : e || a;
    }).filter((n) => n > 0);
    const avg = totals.length ? totals.reduce((s, n) => s + n, 0) / totals.length : 0;
    const pass = totals.filter((n) => n >= 10).length;
    return {
      exam: Number(row.exam_avg) || 0,
      activity: Number(row.activity_avg) || 0,
      total: avg,
      present: Number(row.present) || 0,
      attTotal: Number(row.att_total) || 0,
      examCount: Number(row.exam_count) || 0,
      students: students.length,
      passRate: totals.length ? (pass / totals.length) * 100 : 0,
      best: totals.length ? Math.max.apply(null, totals) : 0,
      worst: totals.length ? Math.min.apply(null, totals) : 0,
      totals,
    };
  }

  function overall(term) {
    const row = App.db.one(`
      SELECT
        (SELECT COUNT(*) FROM schools) AS schools,
        (SELECT COUNT(*) FROM classrooms) AS classes,
        (SELECT COUNT(*) FROM students) AS students,
        (SELECT AVG(n) FROM (
          SELECT er.normalized AS n FROM exam_records er JOIN exams e ON e.id = er.exam_id WHERE er.is_absent = 0 AND e.term = ?
          UNION ALL
          SELECT ar.normalized AS n FROM activity_records ar JOIN activities a ON a.id = ar.activity_id WHERE ar.is_absent = 0 AND a.term = ?
        )) AS avg,
        (SELECT COUNT(*) FROM attendance_records r JOIN attendance_sessions s ON s.id = r.session_id WHERE s.term = ? AND r.status = 0) AS present,
        (SELECT COUNT(*) FROM attendance_records r JOIN attendance_sessions s ON s.id = r.session_id WHERE s.term = ?) AS att_total,
        (SELECT SUM(CASE WHEN d.is_positive = 1 THEN d.points ELSE -d.points END) FROM disciplinary_records d WHERE d.term = ?) AS disc,
        (SELECT COUNT(*) FROM exams WHERE term = ?) AS exams
    `, [term, term, term, term, term, term]);
    const total = Number(row.students) || 0;
    const present = Number(row.present) || 0;
    const attTotal = Number(row.att_total) || 0;
    return {
      schools: Number(row.schools) || 0,
      classes: Number(row.classes) || 0,
      students: total,
      avg: Number(row.avg) || 0,
      present, attTotal,
      attendanceRate: attTotal ? (present / attTotal) * 100 : 0,
      disc: Number(row.disc) || 0,
      exams: Number(row.exams) || 0,
    };
  }

  /* ----------------------------- shell ---------------------------------- */
  views.reports = function (root, r) {
    const type = r.params.get('type') || 'overview';
    const classes = listClasses();
    const chooseClass = type === 'class' || type === 'attendance' || type === 'discipline' || type === 'card' || type === 'categories' || type === 'groups';
    let classId = Number(r.params.get('class')) || (classes[0] && classes[0].id);
    if (chooseClass && !classes.some((c) => c.id === classId)) classId = classes[0] && classes[0].id;
    let term = App.state.term;
    if (chooseClass && classes.length) {
      const scoped = classes.find((c) => c.id === classId) || classes[0];
      term = Number(scoped.school_term) === 2 ? 2 : 1;
      App.state.schoolId = scoped.school_id;
      App.state.term = term;
      App.updateTermUI();
    }
    App.setCrumbs([{ label: 'گزارش‌ها و کارنامه' }]);
    document.title = 'معلم‌یار · گزارش‌ها';

    root.innerHTML = `<div class="page">
      ${UI.pageHead({
        eyebrow: 'مرکز گزارش‌ها',
        eyebrowIcon: 'chart',
        title: 'گزارش‌ها و کارنامه‌ها',
        subtitle: `تحلیل عملکرد کلاس‌ها، دانش‌آموزان و حضور و غیاب — نوبت ${term === 2 ? 'دوم' : 'اول'}`,
        actions: `<button class="btn btn-sm" id="repCsv">${icon('download')} خروجی CSV</button>
          <button class="btn btn-sm" id="repExcel">${icon('grid')} خروجی Excel</button>
          <button class="btn btn-sm" id="repPrint">${icon('printer')} چاپ گزارش</button>
          <a class="btn btn-sm btn-soft" href="#/students">${icon('users')} دفتر دانش‌آموزان</a>`,
      })}

      <div class="report-nav">
        ${REPORTS.map((rp) => `<button class="report-card tone-${rp.tone} ${type === rp.key ? 'active' : ''}" data-rep-type="${rp.key}">
          <span class="rc-icon">${icon(rp.icon)}</span>
          <span><h2>${U.esc(rp.label)}</h2><p>${U.esc(rp.desc)}</p></span>
        </button>`).join('')}
      </div>

      <div id="reportFilters"></div>
      <div id="reportBody"></div>
    </div>`;

    root.querySelectorAll('[data-rep-type]').forEach((btn) => {
      btn.addEventListener('click', () => App.go('/reports?type=' + btn.getAttribute('data-rep-type')));
    });

    const filters = root.querySelector('#reportFilters');
    const body = root.querySelector('#reportBody');
    let csvRows = null;
    let printTitle = 'گزارش';
    let printHtml = null;

    const show = (fn) => {
      const state = fn();
      csvRows = state.csv || null;
      printTitle = state.title || 'گزارش';
      printHtml = state.printHtml || null;
      body.innerHTML = state.html;
      App.hydrateIcons(body);
      if (state.bind) state.bind(body);
      body.querySelectorAll('[data-csv-export]').forEach((btn) => btn.addEventListener('click', downloadCSV));
    };

    function downloadCSV() {
      if (!csvRows || !csvRows.length) { UI.toast('داده‌ای برای خروجی وجود ندارد.', 'warning'); return; }
      const d = U.todayJalali().replace(/\//g, '-');
      U.downloadText(U.toCSV(csvRows), `${printTitle}-${d}.csv`, 'text/csv;charset=utf-8');
      UI.toast('فایل CSV آماده شد.', 'success');
    }

    function downloadExcel() {
      if (!csvRows || !csvRows.length) { UI.toast('داده‌ای برای خروجی وجود ندارد.', 'warning'); return; }
      const d = U.todayJalali().replace(/\//g, '-');
      U.downloadXlsx([{ name: printTitle.slice(0, 30) || 'گزارش', rows: csvRows, widths: csvRows[0].map(() => 16) }],
        `${printTitle.replace(/[\\/:*?"<>|]/g, '-')}-${d}.xlsx`);
      UI.toast('فایل اکسل آماده شد.', 'success');
    }

    if (!classes.length) {
      filters.innerHTML = '';
      body.innerHTML = `<div class="panel panel-pad">${UI.emptyState({
        icon: 'chart', title: 'هنوز داده‌ای برای گزارش نیست',
        text: 'ابتدا مدرسه، کلاس و دانش‌آموز بسازید و چند آزمون یا جلسهٔ حضور و غیاب ثبت کنید.',
        action: `<a class="btn btn-primary" href="#/schools">${icon('school')} رفتن به مدرسه‌ها</a>`,
      })}</div>`;
      root.querySelector('#repPrint')?.addEventListener('click', () => UI.toast('گزارشی برای چاپ وجود ندارد.', 'warning'));
      return;
    }

    const classSelect = (selected) => `<div class="field" style="max-width:330px"><label for="repClassSelect">کلاس</label>
      <select class="select" id="repClassSelect">${classes.map((c) => `<option value="${c.id}" ${String(c.id) === String(selected) ? 'selected' : ''}>${U.esc(c.name)} — ${U.esc(c.school_name)}</option>`).join('')}</select></div>`;

    if (chooseClass) {
      filters.innerHTML = `<div class="panel panel-pad no-print" style="margin-bottom:16px;padding:14px 18px">
        <div class="filter-bar" style="margin:0">${classSelect(classId)}
        ${type === 'card' ? `<div class="field" style="max-width:280px"><label for="repStudentSelect">دانش‌آموز</label><select class="select" id="repStudentSelect"></select></div>` : ''}
        <div class="of-field" style="margin-inline-start:auto;align-self:center;font-size:11px;color:var(--muted)">${icon('info')} گزارش بر اساس داده‌های نوبت ${term === 2 ? 'دوم' : 'اول'} تهیه می‌شود.</div>
        </div></div>`;
      const sel = filters.querySelector('#repClassSelect');
      sel.addEventListener('change', () => {
        const base = `/reports?type=${type}&class=${sel.value}`;
        App.go(base);
      });
    } else {
      filters.innerHTML = '';
    }

    if (type === 'class') show(() => classReport(classId, term, classes));
    else if (type === 'categories') show(() => categoryReport(classId, term, classes));
    else if (type === 'groups') show(() => groupReport(classId, term, classes));
    else if (type === 'card') show(() => studentCard(classId, term, classes, r, filters));
    else if (type === 'attendance') show(() => attendanceReport(classId, term, classes));
    else if (type === 'discipline') show(() => disciplineReport(classId, term, classes));
    else if (type === 'compare') show(() => compareReport(term, classes));
    else show(() => overviewReport(term, classes));

    root.querySelector('#repPrint').addEventListener('click', () => {
      if (printHtml) { UI.printHTML(printHtml); return; }
      const paper = body.querySelector('.report-paper');
      if (!paper) { UI.toast('گزارشی برای چاپ وجود ندارد.', 'warning'); return; }
      UI.printHTML(paper.outerHTML);
    });
    root.querySelector('#repCsv')?.addEventListener('click', downloadCSV);
    root.querySelector('#repExcel')?.addEventListener('click', downloadExcel);
  };

  /* ---------------------------- paper helpers --------------------------- */
  function paperHead(title, meta) {
    return `<div class="rp-head">
      <div>
        <div style="font-size:10px;letter-spacing:.14em;color:#64748b;margin-bottom:2px">معلم‌یار · سامانهٔ مدیریت کلاس</div>
        <h2>${U.esc(title)}</h2>
      </div>
      <div style="text-align:end;font-size:11px;color:#475569;line-height:1.9">
        <div>${U.esc(App.state.profile.org || '')}</div>
        <div>${U.esc(App.state.profile.year || '')}</div>
      </div>
    </div>
    <div class="rp-meta">${meta.map((m) => `<span>${U.esc(m[0])}: <b>${U.esc(m[1])}</b></span>`).join('')}</div>`;
  }

  function paperFoot(text) {
    return `<div class="rp-foot"><span>${U.esc(text || '')}</span><span>تاریخ چاپ: ${U.todayJalaliFa()}</span></div>`;
  }

  function statusChip(total) {
    if (!total) return '<span class="chip">بدون نمره</span>';
    if (total >= 17) return '<span class="chip chip-success">عالی</span>';
    if (total >= 15) return '<span class="chip chip-success">خیلی خوب</span>';
    if (total >= 12) return '<span class="chip chip-warning">قابل قبول</span>';
    if (total >= 10) return '<span class="chip chip-warning">مرزی</span>';
    return '<span class="chip chip-danger">نیاز به تلاش</span>';
  }

  /* ----------------------------- overview ------------------------------- */
  function overviewReport(term, classes) {
    const o = overall(term);
    const dist = App.db.one(`
      SELECT SUM(CASE WHEN n < 10 THEN 1 ELSE 0 END) AS b1,
             SUM(CASE WHEN n >= 10 AND n < 14 THEN 1 ELSE 0 END) AS b2,
             SUM(CASE WHEN n >= 14 AND n < 17 THEN 1 ELSE 0 END) AS b3,
             SUM(CASE WHEN n >= 17 THEN 1 ELSE 0 END) AS b4,
             COUNT(*) AS total
      FROM (
        SELECT er.normalized AS n FROM exam_records er JOIN exams e ON e.id = er.exam_id WHERE er.is_absent = 0 AND e.term = ?
        UNION ALL
        SELECT ar.normalized AS n FROM activity_records ar JOIN activities a ON a.id = ar.activity_id WHERE ar.is_absent = 0 AND a.term = ?
      )`, [term, term]);
    const b1 = Number(dist.b1) || 0, b2 = Number(dist.b2) || 0, b3 = Number(dist.b3) || 0, b4 = Number(dist.b4) || 0;
    const distTotal = b1 + b2 + b3 + b4;
    const trend = App.db.all(`
      SELECT e.id, e.title, e.created_at,
        COALESCE(AVG(er.normalized), 0) AS avg
      FROM exams e LEFT JOIN exam_records er ON er.exam_id = e.id AND er.is_absent = 0
      WHERE e.term = ? GROUP BY e.id ORDER BY e.created_at ASC, e.id ASC`, [term]).slice(-10);
    const top = App.db.all(`
      SELECT st.id, st.first_name, st.last_name, st.photo, c.id AS cid, c.name AS class_name, s.name AS school_name,
        COALESCE((SELECT AVG(er.normalized) FROM exam_records er JOIN exams e ON e.id = er.exam_id
          WHERE er.student_id = st.id AND er.is_absent = 0 AND e.term = ?), 0) AS exam_avg,
        COALESCE((SELECT AVG(ar.normalized) FROM activity_records ar JOIN activities a ON a.id = ar.activity_id
          WHERE ar.student_id = st.id AND ar.is_absent = 0 AND a.term = ?), 0) AS activity_avg
      FROM students st JOIN classrooms c ON c.id = st.class_id JOIN schools s ON s.id = c.school_id
      ORDER BY ((exam_avg * 1.0 + activity_avg) / 2) DESC LIMIT 6`, [term, term]);

    const classBars = classes.map((c) => {
      const m = classMetric(c.id, term);
      return { label: c.name, value: m.total, display: m.total ? U.fmtScore(m.total) : '—' };
    }).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 8);

    const html = `<div class="stats-grid">
      ${UI.statCard({ value: U.fmtScore(o.avg), label: 'میانگین کل نمرات (از ۲۰)', icon: 'award', tone: o.avg >= 15 ? 'success' : o.avg >= 10 ? 'warning' : 'danger' })}
      ${UI.statCard({ value: U.fmt(Math.round(o.attendanceRate), 0) + '٪', label: 'نرخ حضور در جلسات', icon: 'clipboard-check', tone: o.attendanceRate >= 90 ? 'success' : 'warning' })}
      ${UI.statCard({ value: U.toFa(o.students), label: `دانش‌آموز در ${U.toFa(o.classes)} کلاس`, icon: 'users', tone: 'info' })}
      ${UI.statCard({ value: U.toFa(o.exams), label: 'آزمون ثبت‌شده در نوبت', icon: 'file-text', tone: 'violet' })}
    </div>
    <div class="grid-3">
      <div class="panel" style="grid-column:span 2">
        <div class="panel-head"><h2>${icon('chart')} میانگین کلاس‌ها</h2><span class="chip">از ۲۰</span></div>
        <div class="panel-body">${classBars.length ? UI.barList(classBars, { max: 20 }) : `<p class="text-xs muted">هنوز نمره‌ای ثبت نشده است.</p>`}</div>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>${icon('pie-chart')} توزیع نمرات</h2></div>
        <div class="panel-body">${distTotal ? UI.barList([
          { label: '۱۷ تا ۲۰', value: b4, display: U.toFa(b4), tone: 'success' },
          { label: '۱۴ تا ۱۷', value: b3, display: U.toFa(b3) },
          { label: '۱۰ تا ۱۴', value: b2, display: U.toFa(b2), tone: 'warning' },
          { label: 'زیر ۱۰', value: b1, display: U.toFa(b1), tone: 'danger' },
        ], { max: distTotal }) : `<p class="text-xs muted">داده‌ای موجود نیست.</p>`}</div>
      </div>
    </div>
    <div class="grid-2 mt-2">
      <div class="panel">
        <div class="panel-head"><h2>${icon('trending-up')} روند میانگین آزمون‌ها</h2></div>
        <div class="panel-body">${UI.lineChart(trend.map((t) => Number(t.avg) || 0), trend.map((t) => t.title), { max: 20, height: 220 })}</div>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>${icon('trophy')} دانش‌آموزان برتر</h2></div>
        <div class="panel-body flush">
          ${top.length ? `<div class="list">${top.map((s, i) => {
            const avg = ((Number(s.exam_avg) || 0) + (Number(s.activity_avg) || 0)) / 2;
            return `<div class="list-row" style="padding:10px 16px">
              <span class="rank-badge ${i < 3 ? 'r' + (i + 1) : ''}">${U.toFa(i + 1)}</span>
              ${UI.avatar(s.first_name + ' ' + s.last_name, s.photo, 'avatar-sm', U.colorFor(s.last_name))}
              <div class="row-main"><div class="row-title">${U.esc(s.first_name + ' ' + s.last_name)}</div><div class="row-sub">${U.esc(s.class_name)} · ${U.esc(s.school_name)}</div></div>
              <span class="score-pill ${App.scoreClass(avg)}">${U.fmtScore(avg)}</span>
            </div>`;
          }).join('')}</div>` : `<div class="empty" style="padding:30px"><p>نمره‌ای ثبت نشده است.</p></div>`}
        </div>
      </div>
    </div>`;

    const printHtml = `<div class="report-paper">
      ${paperHead('گزارش نمای کلی', [['نوبت', term === 2 ? 'دوم' : 'اول'], ['سال تحصیلی', App.state.profile.year || '—']])}
      <div style="padding:14px 20px 0">
        <table>
          <thead><tr><th>شاخص</th><th>مقدار</th></tr></thead>
          <tbody>
            <tr><td>میانگین کل نمرات (از ۲۰)</td><td><b>${U.fmtScore(o.avg)}</b></td></tr>
            <tr><td>نرخ حضور در جلسات</td><td><b>${U.fmt(Math.round(o.attendanceRate), 0)}٪</b></td></tr>
            <tr><td>دانش‌آموزان / کلاس‌ها</td><td><b>${U.toFa(o.students)} نفر در ${U.toFa(o.classes)} کلاس</b></td></tr>
            <tr><td>آزمون‌های ثبت‌شده در نوبت</td><td><b>${U.toFa(o.exams)}</b></td></tr>
            <tr><td>امتیاز انضباطی خالص</td><td><b>${Number(o.disc) > 0 ? '+' : ''}${U.toFa(o.disc)}</b></td></tr>
          </tbody>
        </table>
        <h3 style="font-size:12px;margin:14px 0 6px">میانگین کلاس‌ها</h3>
        <table>
          <thead><tr><th>کلاس</th><th>میانگین (از ۲۰)</th></tr></thead>
          <tbody>${classBars.length ? classBars.map((b) => `<tr><td style="text-align:start">${U.esc(b.label)}</td><td><b>${U.esc(b.display)}</b></td></tr>`).join('') : '<tr><td colspan="2">داده‌ای موجود نیست.</td></tr>'}</tbody>
        </table>
        <h3 style="font-size:12px;margin:14px 0 6px">توزیع نمرات</h3>
        <table>
          <thead><tr><th>بازه</th><th>تعداد</th></tr></thead>
          <tbody>
            <tr><td>۱۷ تا ۲۰</td><td>${U.toFa(b4)}</td></tr>
            <tr><td>۱۴ تا ۱۷</td><td>${U.toFa(b3)}</td></tr>
            <tr><td>۱۰ تا ۱۴</td><td>${U.toFa(b2)}</td></tr>
            <tr><td>زیر ۱۰</td><td>${U.toFa(b1)}</td></tr>
          </tbody>
        </table>
        <h3 style="font-size:12px;margin:14px 0 6px">دانش‌آموزان برتر</h3>
        <table>
          <thead><tr><th style="width:36px">رتبه</th><th>نام</th><th>کلاس</th><th>میانگین (از ۲۰)</th></tr></thead>
          <tbody>${top.length ? top.map((s, i) => {
            const avg = ((Number(s.exam_avg) || 0) + (Number(s.activity_avg) || 0)) / 2;
            return `<tr><td>${U.toFa(i + 1)}</td><td style="text-align:start">${U.esc(s.first_name + ' ' + s.last_name)}</td><td>${U.esc(s.class_name)}</td><td><b>${U.fmtScore(avg)}</b></td></tr>`;
          }).join('') : '<tr><td colspan="4">نمره‌ای ثبت نشده است.</td></tr>'}</tbody>
        </table>
      </div>
      ${paperFoot('گزارش نمای کلی — معلم‌یار')}
    </div>`;

    return {
      title: 'نمای کلی',
      html,
      printHtml,
      csv: [
        ['شاخص', 'مقدار'],
        ['میانگین کل', U.round(o.avg, 2)],
        ['نرخ حضور', Math.round(o.attendanceRate) + '٪'],
        ['تعداد دانش‌آموز', o.students],
        ['تعداد آزمون', o.exams],
        ['امتیاز انضباطی خالص', o.disc],
      ],
      bind(body) {},
    };
  }

  /* ---------------------------- class report ----------------------------- */
  function classReport(classId, term, classes) {
    const cls = classes.find((c) => c.id === classId) || classes[0];
    const students = App.classView.listStudents(cls.id, term);
    const rows = students.map((s) => {
      const e = Number(s.exam_avg) || 0;
      const a = Number(s.activity_avg) || 0;
      const total = e && a ? (e + a) / 2 : e || a;
      return { s, e, a, total };
    }).sort((x, y) => y.total - x.total);
    const ranked = rows.filter((r) => r.total > 0);
    const avg = ranked.length ? ranked.reduce((sum, x) => sum + x.total, 0) / ranked.length : 0;
    const best = ranked.length ? ranked[0] : null;
    const pass = ranked.filter((x) => x.total >= 10).length;
    const absences = students.reduce((sum, x) => sum + Number(x.absences || 0), 0);

    const html = `<div class="report-paper" id="classPaper">
      ${paperHead('کارنامهٔ کلاس', [
        ['مدرسه', cls.school_name],
        ['کلاس', cls.name],
        ['درس', cls.subject || '—'],
        ['نوبت', term === 2 ? 'دوم' : 'اول'],
        ['دانش‌آموز', U.toFa(students.length) + ' نفر'],
        ['سال تحصیلی', cls.academic_year || App.state.profile.year || '—'],
      ])}
      <div style="padding:14px 0 0">
        <table>
          <thead><tr><th style="width:36px">رتبه</th><th>نام و نام خانوادگی</th><th>آزمون</th><th>فعالیت</th><th>میانگین (۲۰)</th><th>غیبت</th><th>تأخیر</th><th>انضباط</th><th>وضعیت</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((r, i) => `<tr>
              <td>${r.total ? U.toFa(i + 1) : '—'}</td>
              <td style="text-align:start">${U.esc(r.s.first_name + ' ' + r.s.last_name)}</td>
              <td>${r.e ? U.fmtScore(r.e) : '—'}</td>
              <td>${r.a ? U.fmtScore(r.a) : '—'}</td>
              <td><b>${r.total ? U.fmtScore(r.total) : '—'}</b></td>
              <td>${U.toFa(r.s.absences || 0)}</td>
              <td>${U.toFa(r.s.tardies || 0)}</td>
              <td class="${Number(r.s.disc_points) > 0 ? 'positive' : Number(r.s.disc_points) < 0 ? 'negative' : ''}">${Number(r.s.disc_points) > 0 ? '+' : ''}${U.toFa(r.s.disc_points || 0)}</td>
              <td>${r.total >= 10 ? '<span class="positive">قبول</span>' : r.total ? '<span class="negative">نیاز به تلاش</span>' : '—'}</td>
            </tr>`).join('') : `<tr><td colspan="9" style="padding:22px;color:#64748b">دانش‌آموزی ثبت نشده است.</td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="rp-meta" style="border-top:1px solid #e5e7eb;border-bottom:0;background:#f8fafc">
        <span>میانگین کلاس: <b>${U.fmtScore(avg)}</b></span>
        <span>بالاترین: <b>${best ? U.fmtScore(best.total) : '—'}</b></span>
        <span>نرخ قبولی: <b>${U.fmt(ranked.length ? (pass / ranked.length) * 100 : 0, 0)}٪</b></span>
        <span>مجموع غیبت: <b>${U.toFa(absences)}</b></span>
      </div>
      ${paperFoot('کارنامهٔ کلاسی — معلم‌یار')}
    </div>`;

    return {
      title: 'کارنامهٔ کلاس',
      html,
      csv: [
        ['رتبه', 'نام', 'آزمون', 'فعالیت', 'میانگین', 'غیبت', 'تأخیر', 'انضباط'],
        ...rows.map((r, i) => [r.total ? i + 1 : '', r.s.first_name + ' ' + r.s.last_name, U.round(r.e, 2), U.round(r.a, 2), U.round(r.total, 2), r.s.absences, r.s.tardies, r.s.disc_points]),
      ],
      bind(body) {
        body.querySelector('#classPaper').insertAdjacentHTML('afterend', `<div class="row end mt-2 no-print">
          <button class="btn btn-sm" id="classCsv" data-csv-export>${icon('download')} خروجی CSV</button>
          <button class="btn btn-sm btn-primary" id="classPrint">${icon('printer')} چاپ کارنامه</button>
        </div>`);
        body.querySelector('#classPrint').addEventListener('click', () => UI.printHTML(body.querySelector('#classPaper').outerHTML));
      },
    };
  }

  /* ---------------------------- student card ---------------------------- */
  function studentCard(classId, term, classes, r, filters) {
    const students = App.classView.listStudents(classId, term);
    const cls = classes.find((c) => c.id === classId) || classes[0];
    const studentSel = filters.querySelector('#repStudentSelect');
    let studentId = Number(r.params.get('student')) || (students[0] && students[0].id);
    if (students.length && !students.some((s) => s.id === studentId)) studentId = students[0].id;
    const st = students.find((s) => s.id === studentId);

    if (studentSel) {
      studentSel.innerHTML = students.length
        ? students.map((s) => `<option value="${s.id}" ${s.id === studentId ? 'selected' : ''}>${U.esc(s.first_name + ' ' + s.last_name)}</option>`).join('')
        : '<option value="">دانش‌آموزی نیست</option>';
      studentSel.addEventListener('change', () => App.go(`/reports?type=card&class=${classId}&student=${studentSel.value}`));
    }

    if (!st) {
      return { title: 'کارنامه', html: `<div class="panel panel-pad">${UI.emptyState({ icon: 'user-x', title: 'دانش‌آموزی وجود ندارد', text: 'برای این کلاس هنوز دانش‌آموزی ثبت نشده است.' })}</div>` };
    }

    const examRows = App.db.all(`SELECT er.*, e.title, e.date, e.grading_type, e.category, e.created_at FROM exam_records er
      JOIN exams e ON e.id = er.exam_id WHERE er.student_id = ? AND e.term = ? ORDER BY e.created_at DESC`, [st.id, term]);
    const actRows = App.db.all(`SELECT ar.*, a.title, a.date, a.grading_type, a.created_at FROM activity_records ar
      JOIN activities a ON a.id = ar.activity_id WHERE ar.student_id = ? AND a.term = ? ORDER BY a.created_at DESC`, [st.id, term]);
    const att = App.db.one(`SELECT COUNT(*) AS total,
        SUM(CASE WHEN r.status = 0 THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN r.status = 1 THEN 1 ELSE 0 END) AS absent,
        SUM(CASE WHEN r.status = 2 THEN 1 ELSE 0 END) AS tardy
      FROM attendance_records r JOIN attendance_sessions s ON s.id = r.session_id
      WHERE r.student_id = ? AND s.term = ?`, [st.id, term]) || {};
    const disc = App.db.all('SELECT * FROM disciplinary_records WHERE student_id = ? AND term = ? ORDER BY created_at DESC', [st.id, term]);
    const subjectTitle = cls.subject || 'درس';

    const examAvg = examRows.filter((x) => !x.is_absent).reduce((sum, x) => sum + (Number(x.normalized) || 0), 0) / (examRows.filter((x) => !x.is_absent).length || 1);
    const actAvg = actRows.filter((x) => !x.is_absent).reduce((sum, x) => sum + (Number(x.normalized) || 0), 0) / (actRows.filter((x) => !x.is_absent).length || 1);
    const totalAvg = examAvg && actAvg ? (examAvg + actAvg) / 2 : examAvg || actAvg;
    const note = totalAvg >= 17 ? 'عملکرد بسیار درخشان؛ تداوم این روند توصیه می‌شود.'
      : totalAvg >= 15 ? 'عملکرد خیلی خوب؛ با تمرین بیشتر به سطح عالی می‌رسد.'
      : totalAvg >= 12 ? 'عملکرد قابل قبول؛ تقویت مباحث پایه پیشنهاد می‌شود.'
      : totalAvg >= 10 ? 'عملکرد مرزی؛ نیازمند پیگیری و تمرین تکمیلی است.'
      : totalAvg ? 'نیازمند توجه جدی و برنامهٔ جبرانی؛ هماهنگی با اولیا توصیه می‌شود.' : 'هنوز نمره‌ای برای این دانش‌آموز ثبت نشده است.';

    const rows = [
      ...examRows.map((x) => ({ kind: 'آزمون', title: x.title, date: x.date, score: x.score, type: x.grading_type, normalized: x.normalized, absent: x.is_absent })),
      ...actRows.map((x) => ({ kind: 'فعالیت', title: x.title, date: x.date, score: x.score, type: x.grading_type, normalized: x.normalized, absent: x.is_absent })),
    ];

    const html = `<div class="report-paper" id="studentPaper">
      ${paperHead('کارنامهٔ دانش‌آموز', [
        ['نام', st.first_name + ' ' + st.last_name],
        ['نام پدر', st.father_name || '—'],
        ['کلاس', cls.name],
        ['مدرسه', cls.school_name],
        ['نوبت', term === 2 ? 'دوم' : 'اول'],
        ['سال تحصیلی', cls.academic_year || App.state.profile.year || '—'],
      ])}
      <div style="padding:14px 24px 0">
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px">
          <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:9px 12px"><div style="font-size:9px;color:#64748b">میانگین آزمون</div><div style="font-size:16px;font-weight:800">${U.fmtScore(examAvg)}</div></div>
          <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:9px 12px"><div style="font-size:9px;color:#64748b">میانگین فعالیت</div><div style="font-size:16px;font-weight:800">${U.fmtScore(actAvg)}</div></div>
          <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:9px 12px"><div style="font-size:9px;color:#64748b">میانگین کل</div><div style="font-size:16px;font-weight:800">${U.fmtScore(totalAvg)}</div></div>
          <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:9px 12px"><div style="font-size:9px;color:#64748b">درصد حضور</div><div style="font-size:16px;font-weight:800">${U.fmt(att.total ? ((att.present || 0) / att.total) * 100 : 0, 0)}٪</div></div>
        </div>
        <table>
          <thead><tr><th>نوع</th><th>عنوان</th><th>تاریخ</th><th>نمرهٔ ثبت‌شده</th><th>نمره از ۲۰</th><th>وضعیت</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map((x) => `<tr>
              <td>${U.esc(x.kind)}</td>
              <td style="text-align:start">${U.esc(x.title)}</td>
              <td>${U.esc(x.date || '—')}</td>
              <td>${x.absent ? 'غایب' : App.displayScore(x.score, x.type)}</td>
              <td><b>${x.absent ? '—' : U.fmtScore(x.normalized)}</b></td>
              <td>${x.absent ? '<span class="negative">غایب</span>' : (Number(x.normalized) >= 10 ? '<span class="positive">قبول</span>' : '<span class="negative">نیاز به تلاش</span>')}</td>
            </tr>`).join('') : `<tr><td colspan="6" style="padding:22px;color:#64748b">نمره‌ای ثبت نشده است.</td></tr>`}
          </tbody>
        </table>
        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:14px;margin-top:14px">
          <div>
            <div style="font-size:11px;font-weight:700;margin-bottom:6px">موارد انضباطی</div>
            ${disc.length ? `<ul style="margin:0;padding-inline-start:16px;font-size:10.5px;line-height:2;color:#334155">
              ${disc.map((d) => `<li><span class="${d.is_positive ? 'positive' : 'negative'}">${d.is_positive ? 'تشویق' : 'تذکر'} (${U.toFa(d.points)})</span> — ${U.esc(d.reason || '—')} <span style="color:#94a3b8">(${U.esc(d.date || '')})</span></li>`).join('')}
            </ul>` : '<div style="font-size:10.5px;color:#64748b">موردی ثبت نشده است.</div>'}
          </div>
          <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:10px 12px">
            <div style="font-size:10px;color:#64748b;margin-bottom:3px">حضور و غیاب در ${U.toFa(att.total || 0)} جلسه</div>
            <div style="font-size:10.5px;line-height:2">حاضر: <b class="positive">${U.toFa(att.present || 0)}</b> · غایب: <b class="negative">${U.toFa(att.absent || 0)}</b> · تأخیر: <b>${U.toFa(att.tardy || 0)}</b></div>
          </div>
        </div>
        <div style="margin-top:14px;padding:10px 12px;border:1px dashed #cbd5e1;border-radius:10px;font-size:11px;line-height:1.9">
          <b>توضیح معلم (${U.esc(subjectTitle)}):</b> ${U.esc(note)}
        </div>
        <div style="display:flex;justify-content:space-between;margin:22px 0 8px;font-size:10px;color:#64748b">
          <span>امضای معلم: ..............................</span>
          <span>امضای مدیر: ..............................</span>
          <span>امضای اولیا: ..............................</span>
        </div>
      </div>
      ${paperFoot('کارنامهٔ دانش‌آموز — معلم‌یار')}
    </div>`;

    return {
      title: 'کارنامهٔ دانش‌آموز',
      html,
      csv: [
        ['نوع', 'عنوان', 'تاریخ', 'نمره', 'نرمال', 'غایب'],
        ...rows.map((x) => [x.kind, x.title, x.date, x.absent ? 'غایب' : x.score, U.round(x.normalized, 2), x.absent ? 1 : 0]),
      ],
      bind(body) {
        body.querySelector('#studentPaper').insertAdjacentHTML('afterend', `<div class="row end mt-2 no-print">
          <button class="btn btn-sm" id="cardCsv" data-csv-export>${icon('download')} خروجی CSV</button>
          <button class="btn btn-sm btn-primary" id="cardPrint">${icon('printer')} چاپ کارنامه</button>
        </div>`);
        body.querySelector('#cardPrint').addEventListener('click', () => UI.printHTML(body.querySelector('#studentPaper').outerHTML));
      },
    };
  }

  /* --------------------------- attendance ------------------------------- */
  function attendanceReport(classId, term, classes) {
    const cls = classes.find((c) => c.id === classId) || classes[0];
    const sessions = App.db.all(`
      SELECT s.*,
        SUM(CASE WHEN r.status = 0 THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN r.status = 1 THEN 1 ELSE 0 END) AS absent,
        SUM(CASE WHEN r.status = 2 THEN 1 ELSE 0 END) AS tardy,
        COUNT(r.id) AS total
      FROM attendance_sessions s LEFT JOIN attendance_records r ON r.session_id = s.id
      WHERE s.class_id = ? AND s.term = ? GROUP BY s.id ORDER BY s.created_at ASC, s.id ASC`, [cls.id, term]);
    const perStudent = App.classView.listStudents(cls.id, term);
    const totalPresent = sessions.reduce((s, x) => s + Number(x.present || 0), 0);
    const totalAbsent = sessions.reduce((s, x) => s + Number(x.absent || 0), 0);
    const totalTardy = sessions.reduce((s, x) => s + Number(x.tardy || 0), 0);
    const rate = sessions.length ? (totalPresent / (totalPresent + totalAbsent + totalTardy || 1)) * 100 : 0;

    const html = `<div class="report-paper" id="attPaper">
      ${paperHead('گزارش حضور و غیاب', [
        ['مدرسه', cls.school_name], ['کلاس', cls.name], ['نوبت', term === 2 ? 'دوم' : 'اول'],
        ['تعداد جلسات', U.toFa(sessions.length)], ['نرخ حضور', U.fmt(rate, 1) + '٪'],
      ])}
      <div style="padding:14px 24px 0">
        <table>
          <thead><tr><th>جلسه</th><th>تاریخ</th><th>حاضر</th><th>غایب</th><th>تأخیر</th><th>درصد حضور</th></tr></thead>
          <tbody>${sessions.length ? sessions.map((s) => {
            const total = Number(s.total) || 1;
            return `<tr><td>${U.toFa(s.session_number)}</td><td>${U.esc(s.date || '—')}</td><td class="positive">${U.toFa(s.present || 0)}</td><td class="negative">${U.toFa(s.absent || 0)}</td><td>${U.toFa(s.tardy || 0)}</td><td>${U.fmt((Number(s.present) / total) * 100, 0)}٪</td></tr>`;
          }).join('') : '<tr><td colspan="6" style="padding:20px;color:#64748b">جلسه‌ای ثبت نشده است.</td></tr>'}</tbody>
        </table>
        <div style="font-size:11px;font-weight:700;margin:16px 0 7px">جمع‌بندی دانش‌آموزان</div>
        <table>
          <thead><tr><th>نام دانش‌آموز</th><th>حاضر</th><th>غایب</th><th>تأخیر</th><th>درصد حضور</th></tr></thead>
          <tbody>${perStudent.length ? perStudent.map((st) => {
            const sesCount = sessions.length;
            const pres = sesCount - Number(st.absences || 0) - Number(st.tardies || 0);
            return `<tr><td style="text-align:start">${U.esc(st.first_name + ' ' + st.last_name)}</td><td>${U.toFa(Math.max(0, pres))}</td><td class="negative">${U.toFa(st.absences || 0)}</td><td>${U.toFa(st.tardies || 0)}</td><td>${U.fmt(sesCount ? (Math.max(0, pres) / sesCount) * 100 : 0, 0)}٪</td></tr>`;
          }).join('') : '<tr><td colspan="5" style="padding:20px;color:#64748b">دانش‌آموزی نیست.</td></tr>'}</tbody>
        </table>
      </div>
      ${paperFoot('گزارش حضور و غیاب — معلم‌یار')}
    </div>`;

    return {
      title: 'حضور و غیاب',
      html,
      csv: [
        ['جلسه', 'تاریخ', 'حاضر', 'غایب', 'تأخیر', 'درصد'],
        ...sessions.map((s) => [s.session_number, s.date, s.present, s.absent, s.tardy, U.round(((Number(s.present) || 0) / (Number(s.total) || 1)) * 100, 1)]),
      ],
      bind(body) {
        body.querySelector('#attPaper').insertAdjacentHTML('afterend', `<div class="row end mt-2 no-print"><button class="btn btn-sm" data-csv-export>${icon('download')} خروجی CSV</button><button class="btn btn-sm btn-primary" id="attPrint">${icon('printer')} چاپ گزارش</button></div>`);
        body.querySelector('#attPrint').addEventListener('click', () => UI.printHTML(body.querySelector('#attPaper').outerHTML));
      },
    };
  }

  /* --------------------------- discipline ------------------------------- */
  function disciplineReport(classId, term, classes) {
    const cls = classes.find((c) => c.id === classId) || classes[0];
    const list = App.db.all(`SELECT d.*, st.first_name, st.last_name FROM disciplinary_records d
      JOIN students st ON st.id = d.student_id WHERE d.class_id = ? AND d.term = ? ORDER BY d.created_at DESC`, [cls.id, term]);
    const map = {};
    list.forEach((d) => {
      if (!map[d.student_id]) map[d.student_id] = { name: d.first_name + ' ' + d.last_name, pos: 0, neg: 0, count: 0 };
      map[d.student_id].count++;
      if (d.is_positive) map[d.student_id].pos += Number(d.points);
      else map[d.student_id].neg += Number(d.points);
    });
    const board = Object.values(map).sort((a, b) => (b.pos - b.neg) - (a.pos - a.neg));
    const pos = list.filter((d) => d.is_positive).reduce((s, d) => s + Number(d.points), 0);
    const neg = list.filter((d) => !d.is_positive).reduce((s, d) => s + Number(d.points), 0);

    const html = `<div class="report-paper" id="discPaper">
      ${paperHead('گزارش انضباطی', [
        ['مدرسه', cls.school_name], ['کلاس', cls.name], ['نوبت', term === 2 ? 'دوم' : 'اول'],
        ['امتیاز تشویق', '+' + U.toFa(pos)], ['امتیاز تذکر', '-' + U.toFa(neg)],
      ])}
      <div style="padding:14px 24px 0">
        <table>
          <thead><tr><th>رتبه</th><th>دانش‌آموز</th><th>تعداد موارد</th><th>امتیاز مثبت</th><th>امتیاز منفی</th><th>امتیاز خالص</th></tr></thead>
          <tbody>${board.length ? board.map((b, i) => `<tr>
            <td>${U.toFa(i + 1)}</td><td style="text-align:start">${U.esc(b.name)}</td><td>${U.toFa(b.count)}</td>
            <td class="positive">+${U.toFa(b.pos)}</td><td class="negative">-${U.toFa(b.neg)}</td><td><b>${b.pos - b.neg > 0 ? '+' : ''}${U.toFa(b.pos - b.neg)}</b></td>
          </tr>`).join('') : '<tr><td colspan="6" style="padding:20px;color:#64748b">موردی ثبت نشده است.</td></tr>'}</tbody>
        </table>
        <div style="font-size:11px;font-weight:700;margin:16px 0 7px">ریز موارد ثبت‌شده</div>
        <table>
          <thead><tr><th>تاریخ</th><th>دانش‌آموز</th><th>نوع</th><th>امتیاز</th><th>توضیح</th></tr></thead>
          <tbody>${list.length ? list.map((d) => `<tr>
            <td>${U.esc(d.date || '—')}</td><td style="text-align:start">${U.esc(d.first_name + ' ' + d.last_name)}</td>
            <td class="${d.is_positive ? 'positive' : 'negative'}">${d.is_positive ? 'تشویق' : 'تذکر'}</td><td>${U.toFa(d.points)}</td>
            <td style="text-align:start">${U.esc(d.reason || '—')}</td>
          </tr>`).join('') : '<tr><td colspan="5" style="padding:20px;color:#64748b">موردی ثبت نشده است.</td></tr>'}</tbody>
        </table>
      </div>
      ${paperFoot('گزارش انضباطی — معلم‌یار')}
    </div>`;

    return {
      title: 'انضباط',
      html,
      csv: [
        ['تاریخ', 'دانش‌آموز', 'نوع', 'امتیاز', 'توضیح'],
        ...list.map((d) => [d.date, d.first_name + ' ' + d.last_name, d.is_positive ? 'تشویق' : 'تذکر', d.points, d.reason]),
      ],
      bind(body) {
        body.querySelector('#discPaper').insertAdjacentHTML('afterend', `<div class="row end mt-2 no-print"><button class="btn btn-sm" data-csv-export>${icon('download')} خروجی CSV</button><button class="btn btn-sm btn-primary" id="discPrint">${icon('printer')} چاپ گزارش</button></div>`);
        body.querySelector('#discPrint').addEventListener('click', () => UI.printHTML(body.querySelector('#discPaper').outerHTML));
      },
    };
  }

  /* ---------------------------- compare --------------------------------- */
  function compareReport(term, classes) {
    const rows = classes.map((c) => ({ cls: c, m: classMetric(c.id, term) }));
    const bars = rows.filter((r) => r.m.total > 0).map((r) => ({ label: r.cls.name, value: r.m.total, display: U.fmtScore(r.m.total) }))
      .sort((a, b) => b.value - a.value);

    const html = `<div class="stats-grid">
      ${UI.statCard({ value: U.toFa(classes.length), label: 'کلاس‌های تحت مدیریت', icon: 'school', tone: 'info' })}
      ${UI.statCard({ value: U.fmtScore(Math.max.apply(null, rows.map((r) => r.m.total).concat([0]))), label: 'بهترین میانگین کلاس', icon: 'trophy', tone: 'success' })}
      ${UI.statCard({ value: U.fmtScore(rows.length ? rows.reduce((s, r) => s + r.m.total, 0) / rows.length : 0), label: 'میانگین همهٔ کلاس‌ها', icon: 'chart', tone: 'violet' })}
    </div>
    <div class="panel mb-2"><div class="panel-head"><h2>${icon('bar-chart')} مقایسهٔ میانگین کلاس‌ها</h2><span class="chip">از ۲۰</span></div>
      <div class="panel-body">${bars.length ? UI.barList(bars, { max: 20 }) : '<p class="text-xs muted">نمره‌ای ثبت نشده است.</p>'}</div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>${icon('grid')} جدول مقایسه</h2></div>
      <div class="panel-body flush">
        <div class="table-wrap"><table class="table">
          <thead><tr><th>کلاس</th><th>مدرسه</th><th>دانش‌آموز</th><th>میانگین آزمون</th><th>میانگین فعالیت</th><th>میانگین کل</th><th>نرخ قبولی</th><th>نرخ حضور</th><th>آزمون‌ها</th></tr></thead>
          <tbody>${rows.sort((a, b) => b.m.total - a.m.total).map((r) => `<tr>
            <td><button class="chip chip-primary" data-go-class="${r.cls.id}" style="cursor:pointer">${U.esc(r.cls.name)}</button></td>
            <td class="text-xs muted">${U.esc(r.cls.school_name)}</td>
            <td class="num">${U.toFa(r.m.students)}</td>
            <td class="num">${r.m.exam ? U.fmtScore(r.m.exam) : '—'}</td>
            <td class="num">${r.m.activity ? U.fmtScore(r.m.activity) : '—'}</td>
            <td><span class="score-pill ${App.scoreClass(r.m.total)}">${r.m.total ? U.fmtScore(r.m.total) : '—'}</span></td>
            <td class="num">${U.fmt(r.m.passRate, 0)}٪</td>
            <td class="num">${U.fmt(r.m.attTotal ? (r.m.present / r.m.attTotal) * 100 : 0, 0)}٪</td>
            <td class="num">${U.toFa(r.m.examCount)}</td>
          </tr>`).join('')}</tbody>
        </table></div>
      </div>
    </div>`;

    const printHtml = `<div class="report-paper">
      ${paperHead('گزارش مقایسهٔ کلاس‌ها', [['نوبت', term === 2 ? 'دوم' : 'اول'], ['تعداد کلاس', U.toFa(classes.length) + ' کلاس']])}
      <div style="padding:14px 0 6px">
        <table>
          <thead><tr><th>کلاس</th><th>مدرسه</th><th>دانش‌آموز</th><th>آزمون</th><th>فعالیت</th><th>میانگین کل</th><th>قبولی</th><th>حضور</th><th>آزمون‌ها</th></tr></thead>
          <tbody>${rows.map((r) => `<tr>
            <td style="text-align:start"><b>${U.esc(r.cls.name)}</b></td>
            <td>${U.esc(r.cls.school_name)}</td>
            <td>${U.toFa(r.m.students)}</td>
            <td>${r.m.exam ? U.fmtScore(r.m.exam) : '—'}</td>
            <td>${r.m.activity ? U.fmtScore(r.m.activity) : '—'}</td>
            <td><b>${r.m.total ? U.fmtScore(r.m.total) : '—'}</b></td>
            <td>${U.fmt(r.m.passRate, 0)}٪</td>
            <td>${U.fmt(r.m.attTotal ? (r.m.present / r.m.attTotal) * 100 : 0, 0)}٪</td>
            <td>${U.toFa(r.m.examCount)}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>
      ${paperFoot('گزارش مقایسهٔ کلاس‌ها — معلم‌یار')}
    </div>`;

    return {
      title: 'مقایسهٔ کلاس‌ها',
      html,
      printHtml,
      csv: [
        ['کلاس', 'مدرسه', 'دانش‌آموز', 'میانگین آزمون', 'میانگین فعالیت', 'میانگین کل', 'نرخ قبولی', 'نرخ حضور'],
        ...rows.map((r) => [r.cls.name, r.cls.school_name, r.m.students, U.round(r.m.exam, 2), U.round(r.m.activity, 2), U.round(r.m.total, 2), U.round(r.m.passRate, 1), U.round(r.m.attTotal ? (r.m.present / r.m.attTotal) * 100 : 0, 1)]),
      ],
      bind(body) {
        body.querySelectorAll('[data-go-class]').forEach((btn) => btn.addEventListener('click', () => App.go('/class/' + btn.getAttribute('data-go-class'))));
      },
    };
  }
  function categoryReport(classId, term, classes) {
    const cls = classes.find((c) => c.id === classId) || (App.classView && App.classView.getClass(classId)) || {};
    const students = App.db.all('SELECT id, first_name, last_name FROM students WHERE class_id = ? ORDER BY last_name, first_name', [classId]);
    const exams = App.db.all('SELECT id, title, category FROM exams WHERE class_id = ? AND term = ?', [classId, term]);
    const cats = [];
    exams.forEach((e) => {
      const c = String(e.category || 'بدون دسته').trim() || 'بدون دسته';
      if (!cats.includes(c)) cats.push(c);
    });
    const recs = App.db.all(`SELECT er.student_id, er.normalized, er.is_absent, e.category
      FROM exam_records er JOIN exams e ON e.id = er.exam_id WHERE e.class_id = ? AND e.term = ?`, [classId, term]);
    const byStudent = {};
    students.forEach((s) => { byStudent[s.id] = { name: s.first_name + ' ' + s.last_name, cats: {}, all: [] }; });
    recs.forEach((r) => {
      const box = byStudent[r.student_id];
      if (!box || r.is_absent) return;
      const c = String(r.category || 'بدون دسته').trim() || 'بدون دسته';
      (box.cats[c] = box.cats[c] || []).push(Number(r.normalized) || 0);
      box.all.push(Number(r.normalized) || 0);
    });
    const avg = (arr) => arr && arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const rows = Object.values(byStudent).map((b) => {
      const values = {};
      cats.forEach((c) => { values[c] = avg(b.cats[c]); });
      return { name: b.name, values, total: avg(b.all) };
    }).sort((a, b) => b.total - a.total);

    const catAvg = {};
    cats.forEach((c) => {
      const vals = recs.filter((r) => !r.is_absent && (String(r.category || 'بدون دسته').trim() || 'بدون دسته') === c).map((r) => Number(r.normalized) || 0);
      catAvg[c] = avg(vals);
    });

    const body = !cats.length
      ? UI.emptyState({ icon: 'layers', title: 'دسته‌بندی‌ای ثبت نشده', text: 'در فرم آزمون‌ها «نوع آزمون» را انتخاب کنید تا گزارش دسته‌ها ساخته شود.' })
      : `<div class="panel">
          <div class="panel-head"><h2>${icon('layers')} میانگین دسته‌های آزمون</h2><span class="chip">${U.toFa(cats.length)} دسته</span></div>
          <div class="panel-body">
            <div class="perf-list">${cats.map((c, i) => `<div class="perf-row">
              <span class="perf-rank">${U.toFa(i + 1)}</span>
              <div class="perf-main"><strong>${U.esc(c)}</strong><span>${U.toFa(exams.filter((e) => (String(e.category || 'بدون دسته').trim() || 'بدون دسته') === c).length)} آزمون</span></div>
              <div class="perf-score"><strong>${catAvg[c] ? U.fmtScore(catAvg[c]) : '—'}</strong><span>از ۲۰</span></div>
            </div>`).join('')}</div>
          </div>
        </div>
        <div class="panel" style="margin-top:16px">
          <div class="panel-head"><h2>${icon('users')} عملکرد دانش‌آموزان در دسته‌ها</h2></div>
          <div class="panel-body flush"><div class="table-wrap"><table class="table">
            <thead><tr><th>#</th><th>دانش‌آموز</th>${cats.map((c) => `<th>${U.esc(c)}</th>`).join('')}<th>میانگین کل</th></tr></thead>
            <tbody>${rows.map((r, i) => `<tr>
              <td class="num">${U.toFa(i + 1)}</td><td>${U.esc(r.name)}</td>
              ${cats.map((c) => `<td class="num">${r.values[c] ? U.fmtScore(r.values[c]) : '—'}</td>`).join('')}
              <td><span class="score-pill ${App.scoreClass(r.total)}">${r.total ? U.fmtScore(r.total) : '—'}</span></td>
            </tr>`).join('')}</tbody>
          </table></div></div>
        </div>`;

    const printHtml = `<div class="report-paper">
      ${paperHead('گزارش عملکرد دسته‌های آزمون', [
        ['مدرسه', cls.school_name || ''], ['کلاس', cls.name || ''], ['درس', cls.subject || ''],
        ['نوبت', term === 2 ? 'دوم' : 'اول'], ['دانش‌آموز', U.toFa(students.length) + ' نفر'],
        ['سال تحصیلی', cls.academic_year || ''],
      ])}
      <div style="padding:12px 0 4px">
        <table>
          <thead><tr><th>دانش‌آموز</th>${cats.map((c) => `<th>${U.esc(c)}</th>`).join('')}<th>میانگین کل</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td style="text-align:start">${U.esc(r.name)}</td>${cats.map((c) => `<td>${r.values[c] ? U.fmtScore(r.values[c]) : '—'}</td>`).join('')}<td><b>${r.total ? U.fmtScore(r.total) : '—'}</b></td></tr>`).join('')}
          <tr><td style="text-align:start"><b>میانگین کلاس</b></td>${cats.map((c) => `<td><b>${catAvg[c] ? U.fmtScore(catAvg[c]) : '—'}</b></td>`).join('')}<td><b>${rows.length ? U.fmtScore(rows.reduce((s, r) => s + r.total, 0) / rows.length) : '—'}</b></td></tr>
          </tbody>
        </table>
      </div>
      ${paperFoot('گزارش دسته‌های آزمون — معلم‌یار')}
    </div>`;

    return {
      title: 'عملکرد دسته‌ها',
      html: body,
      printHtml: cats.length ? printHtml : null,
      csv: [
        ['دانش‌آموز', ...cats, 'میانگین کل'],
        ...rows.map((r) => [r.name, ...cats.map((c) => r.values[c] ? U.round(r.values[c], 2) : ''), r.total ? U.round(r.total, 2) : '']),
        ['میانگین کلاس', ...cats.map((c) => catAvg[c] ? U.round(catAvg[c], 2) : ''), rows.length ? U.round(rows.reduce((s, r) => s + r.total, 0) / rows.length, 2) : ''],
      ],
    };
  }

  function groupReport(classId, term, classes) {
    const cls = classes.find((c) => c.id === classId) || (App.classView && App.classView.getClass(classId)) || {};
    const students = App.classView ? App.classView.listStudents(classId, term) : [];
    const groups = App.db.all('SELECT * FROM fixed_groups WHERE class_id = ? ORDER BY created_at', [classId]);
    const perf = groups.map((g) => {
      const ids = new Set([g.leader_id, ...String(g.member_ids || '').split(',').map((x) => Number(x))].filter(Boolean).map(Number));
      const members = students.filter((s) => ids.has(s.id));
      const avgOf = (key, countKey) => {
        const vals = members.filter((m) => !countKey || Number(m[countKey]) > 0).map((m) => Number(m[key]) || 0);
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
      };
      const exam = avgOf('exam_avg', 'exam_count');
      const activity = avgOf('activity_avg', 'activity_count');
      const parts = [exam, activity].filter((v) => v != null);
      const total = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
      return {
        name: g.name, members,
        exam, activity, total,
        absences: members.reduce((s, m) => s + (Number(m.absences) || 0), 0),
        discipline: members.reduce((s, m) => s + (Number(m.disc_points) || 0), 0),
      };
    }).sort((a, b) => (b.total || 0) - (a.total || 0));

    const html = !perf.length
      ? `<div class="panel panel-pad">${UI.emptyState({ icon: 'users', title: 'گروهی ساخته نشده', text: 'در تب «گروه‌ها» گروه‌های ثابت کلاسی را بسازید یا گروه‌بندی تصادفی انجام دهید.', action: `<a class="btn btn-primary" href="#/class/${classId}?tab=groups">${icon('layers')} ساخت گروه</a>` })}</div>`
      : `<div class="panel">
          <div class="panel-head"><h2>${icon('chart')} رتبه‌بندی گروه‌ها</h2><span class="chip">${U.toFa(perf.length)} گروه · نوبت ${term === 2 ? 'دوم' : 'اول'}</span></div>
          <div class="panel-body flush"><div class="table-wrap"><table class="table">
            <thead><tr><th>رتبه</th><th>گروه</th><th>اعضا</th><th>میانگین آزمون</th><th>میانگین فعالیت</th><th>میانگین کل</th><th>غیبت</th><th>انضباط</th></tr></thead>
            <tbody>${perf.map((p, i) => `<tr>
              <td><span class="rank-badge ${i < 3 ? 'r' + (i + 1) : ''}">${U.toFa(i + 1)}</span></td>
              <td><div class="strong">${U.esc(p.name)}</div><div class="text-xs faint">${p.members.map((m) => U.esc(m.first_name + ' ' + m.last_name)).join('، ')}</div></td>
              <td class="num">${U.toFa(p.members.length)}</td>
              <td class="num">${p.exam != null ? U.fmtScore(p.exam) : '—'}</td>
              <td class="num">${p.activity != null ? U.fmtScore(p.activity) : '—'}</td>
              <td><span class="score-pill ${App.scoreClass(p.total)}">${p.total ? U.fmtScore(p.total) : '—'}</span></td>
              <td class="num">${U.toFa(p.absences)}</td>
              <td class="num" style="color:${p.discipline >= 0 ? 'var(--success-ink)' : 'var(--danger-ink)'}">${p.discipline > 0 ? '+' : ''}${U.toFa(p.discipline)}</td>
            </tr>`).join('')}</tbody>
          </table></div></div>
        </div>`;

    const printHtml = perf.length ? `<div class="report-paper">
      ${paperHead('گزارش عملکرد گروه‌های کلاسی', [
        ['مدرسه', cls.school_name || ''], ['کلاس', cls.name || ''], ['درس', cls.subject || ''],
        ['نوبت', term === 2 ? 'دوم' : 'اول'], ['گروه‌ها', U.toFa(perf.length) + ' گروه'],
      ])}
      <div style="padding:12px 0 4px">
        <table>
          <thead><tr><th>رتبه</th><th>گروه</th><th>اعضا</th><th>آزمون</th><th>فعالیت</th><th>میانگین کل</th><th>غیبت</th><th>انضباط</th></tr></thead>
          <tbody>${perf.map((p, i) => `<tr>
            <td>${U.toFa(i + 1)}</td><td style="text-align:start"><b>${U.esc(p.name)}</b><div style="font-size:9px;color:#64748b">${p.members.map((m) => U.esc(m.first_name + ' ' + m.last_name)).join('، ')}</div></td>
            <td>${U.toFa(p.members.length)}</td><td>${p.exam != null ? U.fmtScore(p.exam) : '—'}</td><td>${p.activity != null ? U.fmtScore(p.activity) : '—'}</td>
            <td><b>${p.total ? U.fmtScore(p.total) : '—'}</b></td><td>${U.toFa(p.absences)}</td><td>${p.discipline > 0 ? '+' : ''}${U.toFa(p.discipline)}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>
      ${paperFoot('گزارش عملکرد گروه‌ها — معلم‌یار')}
    </div>` : null;

    return {
      title: 'عملکرد گروه‌ها',
      html,
      printHtml,
      csv: [
        ['رتبه', 'گروه', 'اعضا', 'میانگین آزمون', 'میانگین فعالیت', 'میانگین کل', 'غیبت', 'امتیاز انضباطی'],
        ...perf.map((p, i) => [i + 1, p.name, p.members.map((m) => m.first_name + ' ' + m.last_name).join('، '), p.exam != null ? U.round(p.exam, 2) : '', p.activity != null ? U.round(p.activity, 2) : '', U.round(p.total, 2), p.absences, p.discipline]),
      ],
    };
  }
})();
