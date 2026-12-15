/* ==========================================================================
   View: Class detail — students, attendance, exams, activities, discipline,
   notebook, groups
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const UI = App.ui;
  const icon = App.icon;
  const views = App.views;

  const GRADING_OPTIONS = [
    { value: '20', label: 'نمره از ۲۰' },
    { value: '100', label: 'نمره از ۱۰۰' },
    { value: '10', label: 'نمره از ۱۰' },
    { value: 'q4', label: 'کیفی ۴ سطحی' },
    { value: 'q5', label: 'کیفی ۵ سطحی' },
    { value: 'desc', label: 'توصیفی' },
  ];
  const CATEGORIES = ['آزمون کتبی', 'آزمون شفاهی', 'پرسش کلاسی', 'آزمون عملکردی', 'آزمون جامع', 'سایر'];

  /* ----------------------------- queries -------------------------------- */
  function getClass(id) {
    return App.db.one('SELECT c.*, s.name AS school_name, s.color AS school_color, s.level AS school_level, s.academic_year, s.term AS school_term FROM classrooms c JOIN schools s ON s.id = c.school_id WHERE c.id = ?', [id]);
  }
  function listStudents(classId, term) {
    return App.db.all(`
      SELECT st.*,
        COALESCE((SELECT AVG(er.normalized) FROM exam_records er JOIN exams e ON e.id = er.exam_id
          WHERE er.student_id = st.id AND er.is_absent = 0 AND e.term = ?), 0) AS exam_avg,
        COALESCE((SELECT AVG(ar.normalized) FROM activity_records ar JOIN activities a ON a.id = ar.activity_id
          WHERE ar.student_id = st.id AND ar.is_absent = 0 AND a.term = ?), 0) AS activity_avg,
        (SELECT COUNT(*) FROM attendance_records ar JOIN attendance_sessions ses ON ses.id = ar.session_id
          WHERE ar.student_id = st.id AND ar.status = 1 AND ses.term = ?) AS absences,
        (SELECT COUNT(*) FROM attendance_records ar JOIN attendance_sessions ses ON ses.id = ar.session_id
          WHERE ar.student_id = st.id AND ar.status = 2 AND ses.term = ?) AS tardies,
        COALESCE((SELECT SUM(CASE WHEN d.is_positive = 1 THEN d.points ELSE -d.points END)
          FROM disciplinary_records d WHERE d.student_id = st.id AND d.term = ?), 0) AS disc_points
      FROM students st WHERE st.class_id = ?
      ORDER BY st.last_name ASC, st.first_name ASC`,
      [term, term, term, term, term, classId]);
  }
  function classStats(classId, term) {
    const row = App.db.one(`
      SELECT
        (SELECT COUNT(*) FROM students WHERE class_id = ?) AS student_count,
        COALESCE((SELECT AVG(er.normalized) FROM exam_records er JOIN exams e ON e.id = er.exam_id
          WHERE e.class_id = ? AND er.is_absent = 0 AND e.term = ?), 0) AS exam_avg,
        COALESCE((SELECT AVG(ar.normalized) FROM activity_records ar JOIN activities a ON a.id = ar.activity_id
          WHERE a.class_id = ? AND ar.is_absent = 0 AND a.term = ?), 0) AS activity_avg,
        (SELECT COUNT(*) FROM attendance_records ar JOIN attendance_sessions ses ON ses.id = ar.session_id
          WHERE ses.class_id = ? AND ses.term = ? AND ar.status = 1) AS absences,
        (SELECT COUNT(*) FROM attendance_records ar JOIN attendance_sessions ses ON ses.id = ar.session_id
          WHERE ses.class_id = ? AND ses.term = ? AND ar.status = 2) AS tardies,
        (SELECT COUNT(*) FROM exams WHERE class_id = ? AND term = ?) AS exam_count,
        (SELECT COUNT(*) FROM activities WHERE class_id = ? AND term = ?) AS activity_count`,
      [classId, classId, term, classId, term, classId, term, classId, term, classId, term, classId, term]);
    return row || {};
  }
  function exams(classId, term) {
    return App.db.all(`
      SELECT e.*,
        (SELECT COUNT(*) FROM exam_records er WHERE er.exam_id = e.id AND er.is_absent = 0) AS record_count,
        COALESCE((SELECT AVG(er.normalized) FROM exam_records er WHERE er.exam_id = e.id AND er.is_absent = 0), 0) AS avg,
        COALESCE((SELECT MAX(er.normalized) FROM exam_records er WHERE er.exam_id = e.id AND er.is_absent = 0), 0) AS max_score,
        COALESCE((SELECT MIN(er.normalized) FROM exam_records er WHERE er.exam_id = e.id AND er.is_absent = 0), 0) AS min_score,
        (SELECT COUNT(*) FROM exam_records er WHERE er.exam_id = e.id AND er.is_absent = 1) AS absent_count
      FROM exams e WHERE e.class_id = ? AND e.term = ? ORDER BY e.created_at DESC, e.id DESC`, [classId, term]);
  }
  function activities(classId, term) {
    return App.db.all(`
      SELECT a.*,
        (SELECT COUNT(*) FROM activity_records ar WHERE ar.activity_id = a.id AND ar.is_absent = 0) AS record_count,
        COALESCE((SELECT AVG(ar.normalized) FROM activity_records ar WHERE ar.activity_id = a.id AND ar.is_absent = 0), 0) AS avg,
        (SELECT COUNT(*) FROM activity_records ar WHERE ar.activity_id = a.id AND ar.is_absent = 1) AS absent_count
      FROM activities a WHERE a.class_id = ? AND a.term = ? ORDER BY a.created_at DESC, a.id DESC`, [classId, term]);
  }
  function sessions(classId, term) {
    return App.db.all(`
      SELECT ses.*,
        (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = ses.id AND ar.status = 0) AS present_count,
        (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = ses.id AND ar.status = 1) AS absent_count,
        (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = ses.id AND ar.status = 2) AS tardy_count,
        (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = ses.id) AS total_count
      FROM attendance_sessions ses WHERE ses.class_id = ? AND ses.term = ? ORDER BY ses.created_at DESC, ses.id DESC`, [classId, term]);
  }
  function discipline(classId, term) {
    return App.db.all(`
      SELECT d.*, st.first_name, st.last_name, st.photo FROM disciplinary_records d
      JOIN students st ON st.id = d.student_id
      WHERE d.class_id = ? AND d.term = ? ORDER BY d.created_at DESC`, [classId, term]);
  }

  /* ----------------------------- render --------------------------------- */
  views.class = function (root, r) {
    const classId = Number(r.seg[1]);
    const cls = getClass(classId);
    if (!cls) {
      root.innerHTML = `<div class="page">${UI.emptyState({ icon: 'alert', title: 'کلاس پیدا نشد', text: 'ممکن است حذف شده باشد.', action: `<a class="btn btn-primary" href="#/schools">بازگشت به مدارس</a>` })}</div>`;
      return;
    }
    const tab = r.params.get('tab') || 'students';
    const term = Number(cls.school_term) === 2 ? 2 : 1;
    App.state.schoolId = cls.school_id;
    App.state.term = term;
    App.updateTermUI();
    const students = listStudents(classId, term);
    const stats = classStats(classId, term);
    App.setCrumbs([{ label: 'مدرسه من', path: '/schools' }, { label: cls.school_name, path: '/schools' }, { label: cls.name }]);
    document.title = `معلم‌یار · ${cls.name}`;

    const totalAvg = stats.exam_avg && stats.activity_avg ? (Number(stats.exam_avg) + Number(stats.activity_avg)) / 2 : (Number(stats.exam_avg) || Number(stats.activity_avg) || 0);
    const tabs = [
      { key: 'students', label: 'دانش‌آموزان', icon: 'users', count: students.length },
      { key: 'attendance', label: 'حضور و غیاب', icon: 'clipboard-check', count: sessions(classId, term).length },
      { key: 'exams', label: 'آزمون‌ها', icon: 'file-text', count: stats.exam_count },
      { key: 'activities', label: 'فعالیت‌ها', icon: 'activity', count: stats.activity_count },
      { key: 'discipline', label: 'انضباطی', icon: 'shield', count: discipline(classId, term).length },
      { key: 'notes', label: 'دفتر کلاسی', icon: 'notebook' },
      { key: 'groups', label: 'گروه‌ها', icon: 'layers' },
    ];

    root.innerHTML = `<div class="page">
      <div class="class-hero">
        <div class="class-hero-inner">
          <div>
            <a href="#/schools" class="chip" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.2);color:#fff;margin-bottom:10px">${icon('arrow-right')} ${U.esc(cls.school_name)}</a>
            <h2>${U.esc(cls.name)} — ${U.esc(cls.subject)}</h2>
            <div class="class-meta">
              ${cls.grade ? `<span class="chip">${icon('graduation-cap')} پایه ${U.esc(cls.grade)}</span>` : ''}
              <span class="chip">${icon('calendar')} نوبت ${term === 2 ? 'دوم' : 'اول'}</span>
              ${cls.academic_year ? `<span class="chip">${U.esc(cls.academic_year)}</span>` : ''}
              <span class="chip">${icon('clipboard')} ${U.toFa(stats.absences)} غیبت · ${U.toFa(stats.tardies)} تأخیر</span>
            </div>
          </div>
          <div class="hero-actions">
            <button class="icon-btn" id="editClassBtn" title="ویرایش کلاس">${icon('edit')}</button>
            <button class="icon-btn" id="classMoreBtn" title="گزینه‌های بیشتر">${icon('more-vertical')}</button>
            <button class="btn" id="classReportBtn">${icon('chart')} کارنامه و گزارش</button>
          </div>
        </div>
        <div class="class-hero-stats">
          <div class="class-hero-stat"><strong>${U.toFa(stats.student_count)}</strong><span>دانش‌آموز</span></div>
          <div class="class-hero-stat"><strong>${U.fmtScore(stats.exam_avg)}</strong><span>میانگین آزمون</span></div>
          <div class="class-hero-stat"><strong>${U.fmtScore(stats.activity_avg)}</strong><span>میانگین فعالیت</span></div>
          <div class="class-hero-stat"><strong>${U.fmtScore(totalAvg)}</strong><span>میانگین کل</span></div>
        </div>
      </div>

      <div class="tabs mb-2" id="classTabs">
        ${tabs.map((t) => `<button class="tab ${tab === t.key ? 'active' : ''}" data-tab="${t.key}">${icon(t.icon)} ${U.esc(t.label)}${t.count ? `<span class="tab-count">${U.toFa(t.count)}</span>` : ''}</button>`).join('')}
      </div>

      <div id="tabContent"></div>
    </div>`;

    const content = root.querySelector('#tabContent');
    if (tab === 'attendance') renderAttendance(content, cls, term);
    else if (tab === 'exams') renderExams(content, cls, term);
    else if (tab === 'activities') renderActivities(content, cls, term);
    else if (tab === 'discipline') renderDiscipline(content, cls, term, students);
    else if (tab === 'notes') renderNotes(content, cls);
    else if (tab === 'groups') renderGroups(content, cls, students);
    else renderStudents(content, cls, term, students);

    root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => App.go(`/class/${cls.id}?tab=${btn.getAttribute('data-tab')}`));
    });
    root.querySelector('#editClassBtn')?.addEventListener('click', () => App.actions.editClass(cls.school_id, cls));
    root.querySelector('#classReportBtn')?.addEventListener('click', () => App.go('/reports?type=class&class=' + cls.id));
    root.querySelector('#classMoreBtn')?.addEventListener('click', (e) => {
      UI.popover(e.currentTarget, [
        { label: 'کارنامه جامع کلاس', icon: 'file-text', onClick: () => App.go('/reports?type=class&class=' + cls.id) },
        { label: 'مقایسه با کلاس‌های دیگر', icon: 'chart', onClick: () => App.go('/reports?type=compare&class=' + cls.id) },
        { label: 'خروجی دانش‌آموزان (CSV)', icon: 'download', onClick: () => exportStudentsCSV(cls, students) },
        { divider: true },
        { label: 'حذف کلاس', icon: 'trash', danger: true, onClick: () => App.actions.deleteClass(cls) },
      ]);
    });
  };

  /* ---------------------------- students -------------------------------- */
  function renderStudents(content, cls, term, students) {
    const avgAll = students.length ? students.reduce((s, x) => s + ((Number(x.exam_avg) + Number(x.activity_avg)) / 2 || 0), 0) / students.length : 0;
    content.innerHTML = `<div class="panel">
      <div class="panel-head">
        <h2>${icon('users')} فهرست دانش‌آموزان <span class="chip">${U.toFa(students.length)} نفر</span></h2>
        <div class="row wrap">
          <div class="search-box" style="width:190px">${icon('search')}<input class="input" id="studentFilter" placeholder="جست‌وجوی دانش‌آموز…"></div>
          <button class="btn btn-sm" id="bulkAddStudents">${icon('user-plus')} افزودن گروهی</button>
          <button class="btn btn-sm" id="exportStudents">${icon('download')} CSV</button>
          <button class="btn btn-primary btn-sm" id="addStudent">${icon('plus')} دانش‌آموز</button>
        </div>
      </div>
      <div class="panel-body">
        ${students.length ? `<div class="student-grid" id="studentGrid">${students.map((s) => studentCard(s)).join('')}</div>` : UI.emptyState({
          icon: 'user-plus', title: 'هنوز دانش‌آموزی ثبت نشده',
          text: 'اولین دانش‌آموز کلاس را اضافه کنید یا فهرست را به‌صورت گروهی وارد کنید.',
          action: `<button class="btn btn-primary" id="emptyAddStudent">${icon('plus')} افزودن دانش‌آموز</button>`,
        })}
      </div>
      ${students.length ? `<div class="panel-foot">
        <span class="text-xs muted">میانگین کل کلاس: <b class="strong" style="color:var(--primary-ink)">${U.fmtScore(avgAll)}</b> از ۲۰</span>
        <span class="text-xs faint">${icon('info')} برای مشاهدهٔ کارنامه، روی هر دانش‌آموز کلیک کنید.</span>
      </div>` : ''}
    </div>`;

    const add = () => App.actions.editStudent(cls.id, null);
    content.querySelector('#addStudent')?.addEventListener('click', add);
    content.querySelector('#emptyAddStudent')?.addEventListener('click', add);
    content.querySelector('#bulkAddStudents')?.addEventListener('click', () => bulkAddStudents(cls.id));
    content.querySelector('#exportStudents')?.addEventListener('click', () => exportStudentsCSV(cls, students));
    const filter = content.querySelector('#studentFilter');
    if (filter) {
      filter.addEventListener('input', () => {
        const q = U.normalizeText(filter.value);
        content.querySelectorAll('[data-student-card]').forEach((el) => {
          el.style.display = !q || el.getAttribute('data-student-card').includes(q) ? '' : 'none';
        });
      });
    }
    content.querySelectorAll('[data-student-open]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        openStudentProfile(Number(el.getAttribute('data-student-open')), cls.id);
      });
    });
    content.querySelectorAll('[data-student-menu]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const st = App.db.one('SELECT * FROM students WHERE id = ?', [Number(btn.getAttribute('data-student-menu'))]);
        if (!st) return;
        UI.popover(btn, [
          { label: 'مشاهدهٔ کارنامه', icon: 'file-text', onClick: () => openStudentProfile(st.id, cls.id) },
          { label: 'ویرایش مشخصات', icon: 'edit', onClick: () => App.actions.editStudent(cls.id, st) },
          { label: 'ثبت مورد انضباطی', icon: 'shield', onClick: () => addDiscipline(cls.id, st.id) },
          { label: 'تماس با اولیا', icon: 'phone', onClick: () => st.phone ? (location.href = 'tel:' + st.phone) : UI.toast('شماره تماس ثبت نشده است.', 'warning') },
          { divider: true },
          { label: 'حذف دانش‌آموز', icon: 'trash', danger: true, onClick: () => App.actions.deleteStudent(st) },
        ], { head: `<strong>${U.esc(st.first_name + ' ' + st.last_name)}</strong><small>${U.esc(cls.name)}</small>` });
      });
    });
  }

  function studentCard(s) {
    const exam = Number(s.exam_avg) || 0;
    const act = Number(s.activity_avg) || 0;
    const total = exam && act ? (exam + act) / 2 : exam || act;
    return `<div class="student-card" data-student-card="${U.attr(U.normalizeText(s.first_name + ' ' + s.last_name + ' ' + (s.father_name || '') + ' ' + (s.phone || '')))}" data-student-open="${s.id}" role="button" tabindex="0">
      ${UI.avatar(s.first_name + ' ' + s.last_name, s.photo, '', U.colorFor(s.last_name))}
      <div class="s-main">
        <div class="s-name">${U.esc(s.first_name + ' ' + s.last_name)}</div>
        <div class="s-sub">
          <span>${s.father_name ? 'فرزند ' + U.esc(s.father_name) : '—'}</span>
          ${s.absences ? `<span style="color:var(--danger-ink)">${U.toFa(s.absences)} غیبت</span>` : ''}
          ${s.disc_points ? `<span style="color:${s.disc_points > 0 ? 'var(--success)' : 'var(--danger)'}">${s.disc_points > 0 ? '+' : ''}${U.toFa(s.disc_points)}</span>` : ''}
        </div>
      </div>
      <div class="s-avg" title="میانگین کل">
        <strong style="color:${total >= 15 ? 'var(--success)' : total >= 10 ? 'var(--warning)' : 'var(--danger)'}">${total ? U.fmtScore(total) : '—'}</strong>
        <span>از ۲۰</span>
      </div>
      <div class="s-actions">
        <button class="icon-btn" data-student-menu="${s.id}" title="گزینه‌ها">${icon('more-vertical')}</button>
      </div>
    </div>`;
  }

  function bulkAddStudents(classId) {
    UI.modal({
      title: 'افزودن گروهی دانش‌آموزان',
      subtitle: 'هر دانش‌آموز در یک خط: نام، نام خانوادگی، نام پدر، شماره تماس',
      icon: 'users',
      body: `<div class="field">
        <label>فهرست دانش‌آموزان</label>
        <textarea class="textarea" id="bulkStudents" rows="10" style="min-height:190px;font-family:inherit" placeholder="علی، رضایی، حسین، ۰۹۱۲۱۲۳۴۵۶۷
سارا، محمدی، رضا، ۰۹۳۵۱۲۳۴۵۶۷"></textarea>
        <div class="hint">جداکنندهٔ ستون‌ها می‌تواند ویرگول فارسی/انگلیسی، تب یا خط تیره باشد. نام پدر و تلفن اختیاری است.</div>
      </div>`,
      footer: `<button class="btn" data-modal-close>انصراف</button><button class="btn btn-primary" id="doBulkAdd">${icon('user-plus')} افزودن</button>`,
      onMount(body, close) {
        body.querySelector('#doBulkAdd').addEventListener('click', () => {
          const text = body.querySelector('#bulkStudents').value;
          const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
          if (!lines.length) { UI.toast('متنی وارد نکردید.', 'warning'); return; }
          let count = 0;
          App.db.tx(() => {
            lines.forEach((line) => {
              const parts = line.split(/[،,\t\-–]/).map((p) => p.trim()).filter(Boolean);
              if (!parts[0]) return;
              const first = parts[0];
              const last = parts[1] || '—';
              const father = parts[2] || '';
              const phone = (parts[3] || '').replace(/[^\d۰-۹]/g, '');
              App.db.run('INSERT INTO students(class_id, first_name, last_name, father_name, phone, photo, created_at) VALUES(?,?,?,?,?,?,?)',
                [classId, first, last, father, phone, '', Date.now()]);
              count++;
            });
          });
          close();
          UI.toast(`${U.toFa(count)} دانش‌آموز اضافه شد.`, 'success');
          App.rerender();
        });
      },
    });
  }

  function exportStudentsCSV(cls, students) {
    const rows = [['ردیف', 'نام', 'نام خانوادگی', 'نام پدر', 'تلفن', 'میانگین آزمون', 'میانگین فعالیت', 'غیبت', 'تأخیر', 'امتیاز انضباطی']];
    students.forEach((s, i) => rows.push([i + 1, s.first_name, s.last_name, s.father_name || '', s.phone || '', U.round(s.exam_avg, 2), U.round(s.activity_avg, 2), s.absences, s.tardies, s.disc_points]));
    U.downloadText(U.toCSV(rows), `students-${cls.name}-${U.todayJalali().replace(/\//g, '-')}.csv`, 'text/csv;charset=utf-8');
    UI.toast('فایل CSV آماده شد.', 'success');
  }

  /* ------------------------- student profile ---------------------------- */
  function openStudentProfile(studentId, classId) {
    const st = App.db.one('SELECT * FROM students WHERE id = ?', [studentId]);
    if (!st) return;
    const term = App.state.term;
    const cls = getClass(classId);
    const examRows = App.db.all(`SELECT er.*, e.title, e.date, e.grading_type, e.category FROM exam_records er
      JOIN exams e ON e.id = er.exam_id WHERE er.student_id = ? AND e.term = ? ORDER BY e.created_at DESC`, [studentId, term]);
    const actRows = App.db.all(`SELECT ar.*, a.title, a.date, a.grading_type FROM activity_records ar
      JOIN activities a ON a.id = ar.activity_id WHERE ar.student_id = ? AND a.term = ? ORDER BY a.created_at DESC`, [studentId, term]);
    const att = App.db.one(`SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN ar.status = 0 THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN ar.status = 1 THEN 1 ELSE 0 END) AS absent,
        SUM(CASE WHEN ar.status = 2 THEN 1 ELSE 0 END) AS tardy
      FROM attendance_records ar JOIN attendance_sessions ses ON ses.id = ar.session_id
      WHERE ar.student_id = ? AND ses.term = ?`, [studentId, term]) || {};
    const disc = App.db.all(`SELECT * FROM disciplinary_records WHERE student_id = ? AND term = ? ORDER BY created_at DESC`, [studentId, term]);
    const examAvg = examRows.filter((x) => !x.is_absent).reduce((s, x, _, a) => s + (Number(x.normalized) || 0) / a.length, 0) || 0;
    const actAvg = actRows.filter((x) => !x.is_absent).reduce((s, x, _, a) => s + (Number(x.normalized) || 0) / a.length, 0) || 0;
    const totalAvg = examAvg && actAvg ? (examAvg + actAvg) / 2 : examAvg || actAvg;
    const pos = disc.filter((d) => d.is_positive).reduce((s, d) => s + d.points, 0);
    const neg = disc.filter((d) => !d.is_positive).reduce((s, d) => s + d.points, 0);

    const m = UI.modal({
      size: 'xl',
      title: `${st.first_name} ${st.last_name}`,
      subtitle: `${cls.name} · ${cls.school_name} · نوبت ${term === 2 ? 'دوم' : 'اول'}`,
      icon: 'user',
      body: `<div class="row between wrap mb-2" style="align-items:flex-start">
        <div class="row" style="gap:14px">
          ${UI.avatar(st.first_name + ' ' + st.last_name, st.photo, 'xl', U.colorFor(st.last_name))}
          <div>
            <div class="strong" style="font-size:17px">${U.esc(st.first_name + ' ' + st.last_name)}</div>
            <div class="text-xs muted">${st.father_name ? 'فرزند ' + U.esc(st.father_name) : 'نام پدر ثبت نشده'}</div>
            <div class="row wrap mt-1">
              ${st.phone ? `<a class="chip chip-info" href="tel:${U.attr(st.phone)}">${icon('phone')}${U.esc(st.phone)}</a>` : '<span class="chip">بدون شماره تماس</span>'}
              <span class="chip ${att.absent ? 'chip-danger' : ''}">${U.toFa(att.absent || 0)} غیبت</span>
              <span class="chip ${neg > pos ? 'chip-danger' : 'chip-success'}">${icon('shield')} ${pos - neg > 0 ? '+' : ''}${U.toFa(pos - neg)}</span>
            </div>
          </div>
        </div>
        <div class="row wrap">
          <button class="btn btn-sm" id="profileEdit">${icon('edit')} ویرایش</button>
          <button class="btn btn-sm btn-primary" id="profilePrint">${icon('printer')} کارنامه</button>
        </div>
      </div>
      <div class="stats-grid" style="margin-bottom:14px">
        ${UI.statCard({ value: U.fmtScore(examAvg), label: 'میانگین آزمون', icon: 'file-text', tone: 'info' })}
        ${UI.statCard({ value: U.fmtScore(actAvg), label: 'میانگین فعالیت', icon: 'activity', tone: 'violet' })}
        ${UI.statCard({ value: U.fmtScore(totalAvg), label: 'میانگین کل', icon: 'award', tone: totalAvg >= 15 ? 'success' : totalAvg >= 10 ? 'warning' : 'danger' })}
        ${UI.statCard({ value: `${U.toFa(att.present || 0)}/${U.toFa(att.total || 0)}`, label: 'حضور در جلسات', icon: 'clipboard-check', tone: 'success' })}
      </div>
      <div class="tabs mb-2" id="profileTabs">
        <button class="tab active" data-ptab="exams">${icon('file-text')} آزمون‌ها <span class="tab-count">${U.toFa(examRows.length)}</span></button>
        <button class="tab" data-ptab="acts">${icon('activity')} فعالیت‌ها <span class="tab-count">${U.toFa(actRows.length)}</span></button>
        <button class="tab" data-ptab="att">${icon('clipboard-check')} حضور و غیاب</button>
        <button class="tab" data-ptab="disc">${icon('shield')} انضباطی <span class="tab-count">${U.toFa(disc.length)}</span></button>
      </div>
      <div id="profileTabBody"></div>`,
      onMount(body, close) {
        const tabBody = body.querySelector('#profileTabBody');
        const renderTab = (key) => {
          if (key === 'exams') tabBody.innerHTML = recordsTable(examRows, 'آزمون');
          else if (key === 'acts') tabBody.innerHTML = recordsTable(actRows, 'فعالیت');
          else if (key === 'att') tabBody.innerHTML = `<div class="kv mb-2">
              <div class="kv-item"><span>حاضر</span><strong style="color:var(--success-ink)">${U.toFa(att.present || 0)}</strong></div>
              <div class="kv-item"><span>غایب</span><strong style="color:var(--danger-ink)">${U.toFa(att.absent || 0)}</strong></div>
              <div class="kv-item"><span>تأخیر</span><strong style="color:var(--warning-ink)">${U.toFa(att.tardy || 0)}</strong></div>
              <div class="kv-item"><span>درصد حضور</span><strong>${U.fmt(att.total ? ((att.present || 0) / att.total) * 100 : 0, 0)}٪</strong></div>
            </div>
            <div class="info-box">${icon('info')}<div>درصد حضور بر اساس ${U.toFa(att.total || 0)} جلسهٔ ثبت‌شده در این نوبت محاسبه شده است.</div></div>`;
          else if (key === 'disc') {
            tabBody.innerHTML = disc.length ? `<div class="list">${disc.map((d) => `<div class="list-row">
              <div class="row-icon ${d.is_positive ? 'success' : 'danger'}">${icon(d.is_positive ? 'star' : 'alert')}</div>
              <div class="row-main"><div class="row-title">${U.esc(d.reason || (d.is_positive ? 'تشویق' : 'تذکر'))}</div><div class="row-sub"><span>${U.esc(d.date)}</span></div></div>
              <span class="chip ${d.is_positive ? 'chip-success' : 'chip-danger'}">${d.is_positive ? '+' : '-'}${U.toFa(d.points)} امتیاز</span>
            </div>`).join('')}</div>` : `<div class="empty" style="padding:30px"><p>مورد انضباطی ثبت نشده است.</p></div>`;
          }
          App.hydrateIcons(tabBody);
        };
        renderTab('exams');
        body.querySelectorAll('[data-ptab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            body.querySelectorAll('[data-ptab]').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            renderTab(btn.getAttribute('data-ptab'));
          });
        });
        body.querySelector('#profileEdit').addEventListener('click', () => { close(); App.actions.editStudent(classId, st); });
        body.querySelector('#profilePrint').addEventListener('click', () => { close(); App.go(`/reports?type=card&student=${studentId}&class=${classId}`); });
      },
    });
  }

  function recordsTable(rows, label) {
    if (!rows.length) return `<div class="empty" style="padding:30px"><p>موردی ثبت نشده است.</p></div>`;
    return `<div class="table-wrap"><table class="table table-mini"><thead><tr><th>عنوان</th><th>تاریخ</th><th>نمره</th><th>وضعیت</th></tr></thead><tbody>
      ${rows.map((r) => `<tr>
        <td><span class="cell-main"><span class="name">${U.esc(r.title || label)}</span></span></td>
        <td>${U.esc(r.date || '—')}</td>
        <td class="num">${r.is_absent ? '—' : App.displayScore(r.score, r.grading_type)}</td>
        <td>${r.is_absent ? '<span class="chip chip-danger">غایب</span>' : `<span class="score-pill ${App.scoreClass(r.normalized)}">${U.fmtScore(r.normalized)}/۲۰</span>`}</td>
      </tr>`).join('')}
    </tbody></table></div>`;
  }

  /* --------------------------- attendance ------------------------------- */
  function renderAttendance(content, cls, term) {
    const list = sessions(cls.id, term);
    const totalAbsent = list.reduce((s, x) => s + Number(x.absent_count || 0), 0);
    const totalTardy = list.reduce((s, x) => s + Number(x.tardy_count || 0), 0);
    content.innerHTML = `<div class="stats-grid">
      ${UI.statCard({ value: U.toFa(list.length), label: 'جلسهٔ ثبت‌شده', icon: 'calendar', tone: 'info' })}
      ${UI.statCard({ value: U.toFa(totalAbsent), label: 'مجموع غیبت‌ها', icon: 'user-x', tone: 'danger' })}
      ${UI.statCard({ value: U.toFa(totalTardy), label: 'مجموع تأخیرها', icon: 'clock', tone: 'warning' })}
    </div>
    <div class="panel">
      <div class="panel-head">
        <h2>${icon('clipboard-check')} جلسات حضور و غیاب</h2>
        <button class="btn btn-primary btn-sm" id="newSession">${icon('plus')} تشکیل جلسه</button>
      </div>
      <div class="panel-body ${list.length ? 'flush' : ''}">
        ${list.length ? `<div class="list">${list.map((s) => {
          const total = Number(s.total_count) || 1;
          const p = Math.round((Number(s.present_count) / total) * 100);
          return `<div class="list-row">
            <div class="row-icon ${s.absent_count ? 'warning' : 'success'}">${icon('calendar-days')}</div>
            <div class="row-main">
              <div class="row-title">جلسهٔ ${U.toFa(s.session_number)} · ${U.esc(s.date)} ${s.description ? `<span class="faint text-xs">— ${U.esc(s.description)}</span>` : ''}</div>
              <div class="row-sub"><span style="color:var(--success-ink)">${U.toFa(s.present_count)} حاضر</span><span style="color:var(--danger-ink)">${U.toFa(s.absent_count)} غایب</span><span style="color:var(--warning-ink)">${U.toFa(s.tardy_count)} تأخیر</span></div>
              <div class="bar-row" style="grid-template-columns:1fr 40px;margin-top:5px;max-width:280px">
                <div class="bar-track"><div class="bar-fill" style="width:${p}%"></div></div><span class="bar-value">${U.toFa(p)}٪</span>
              </div>
            </div>
            <div class="row-end">
              <button class="icon-btn" data-session-edit="${s.id}" title="ویرایش مشخصات جلسه" style="width:32px;height:32px">${icon('calendar')}</button>
              <button class="btn btn-sm btn-soft" data-session-open="${s.id}">${icon('edit')} ثبت/ویرایش حضور</button>
              <button class="icon-btn" data-session-del="${s.id}" title="حذف جلسه" style="width:32px;height:32px">${icon('trash')}</button>
            </div>
          </div>`;
        }).join('')}</div>` : UI.emptyState({
          icon: 'clipboard-check', title: 'هنوز جلسه‌ای ثبت نشده',
          text: 'با تشکیل جلسه، حضور و غیاب همهٔ دانش‌آموزان به‌صورت خودکار «حاضر» ثبت می‌شود و سپس می‌توانید وضعیت هر نفر را تغییر دهید.',
          action: `<button class="btn btn-primary" id="emptyNewSession">${icon('plus')} تشکیل اولین جلسه</button>`,
        })}
      </div>
    </div>`;

    const openNew = () => newSessionModal(cls, term, list.length ? Math.max.apply(null, list.map((x) => x.session_number)) + 1 : 1);
    content.querySelector('#newSession')?.addEventListener('click', openNew);
    content.querySelector('#emptyNewSession')?.addEventListener('click', openNew);
    content.querySelectorAll('[data-session-open]').forEach((btn) => btn.addEventListener('click', () => openAttendanceSheet(Number(btn.getAttribute('data-session-open')), cls, term)));
    content.querySelectorAll('[data-session-edit]').forEach((btn) => btn.addEventListener('click', () => {
      const s = list.find((x) => Number(x.id) === Number(btn.getAttribute('data-session-edit')));
      if (s) editSessionModal(cls, s);
    }));
    content.querySelectorAll('[data-session-del]').forEach((btn) => btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-session-del'));
      UI.confirm({ title: 'حذف جلسه', message: 'این جلسه و وضعیت حضور تمام دانش‌آموزان آن حذف می‌شود.', confirmText: 'حذف جلسه' }).then((ok) => {
        if (!ok) return;
        App.db.run('DELETE FROM attendance_sessions WHERE id = ?', [id]);
        UI.toast('جلسه حذف شد.', 'success');
        App.rerender();
      });
    }));
  }

  function newSessionModal(cls, term, nextNumber) {
    UI.formModal({
      title: 'تشکیل جلسهٔ حضور و غیاب',
      subtitle: cls.name,
      icon: 'clipboard-check',
      values: { date: U.todayJalali(), description: '', session_number: nextNumber },
      fields: [
        { name: 'date', label: 'تاریخ جلسه', required: true, placeholder: '۱۴۰۴/۰۹/۱۸' },
        { name: 'session_number', label: 'شمارهٔ جلسه', type: 'number', min: 1, required: true },
        { name: 'description', label: 'توضیح (اختیاری)', span: 2, placeholder: 'مثلاً: جلسهٔ اول هفته' },
      ],
      saveText: 'تشکیل و ثبت حضور',
      onSubmit(v) {
        const students = App.db.all('SELECT id FROM students WHERE class_id = ?', [cls.id]);
        const sid = App.db.tx(() => {
          const id = App.db.insert('INSERT INTO attendance_sessions(class_id, session_number, date, description, term, created_at) VALUES(?,?,?,?,?,?)',
            [cls.id, Number(v.session_number) || 1, v.date.trim(), v.description.trim(), term, Date.now()]);
          students.forEach((s) => {
            App.db.run('INSERT INTO attendance_records(session_id, student_id, status) VALUES(?,?,0)', [id, s.id]);
          });
          return id;
        });
        UI.toast('جلسه تشکیل شد؛ حالا وضعیت هر دانش‌آموز را بررسی کنید.', 'success');
        setTimeout(() => {
          App.rerender();
          openAttendanceSheet(sid, cls, term);
        }, 120);
      },
    });
  }

  function editSessionModal(cls, session) {
    UI.formModal({
      title: 'ویرایش مشخصات جلسه',
      subtitle: cls.name,
      icon: 'calendar',
      values: { date: session.date, session_number: session.session_number, description: session.description || '' },
      fields: [
        { name: 'date', label: 'تاریخ جلسه', required: true, placeholder: '۱۴۰۴/۰۹/۱۸' },
        { name: 'session_number', label: 'شمارهٔ جلسه', type: 'number', min: 1, required: true },
        { name: 'description', label: 'توضیح (اختیاری)', span: 2 },
      ],
      saveText: 'ذخیرهٔ جلسه',
      onSubmit(v) {
        App.db.run('UPDATE attendance_sessions SET date=?, session_number=?, description=? WHERE id=?',
          [v.date.trim(), Number(v.session_number) || 1, v.description.trim(), session.id]);
        UI.toast('مشخصات جلسه ذخیره شد.', 'success');
        setTimeout(App.rerender, 60);
      },
    });
  }

  function openAttendanceSheet(sessionId, cls, term) {
    const session = App.db.one('SELECT * FROM attendance_sessions WHERE id = ?', [sessionId]);
    if (!session) return;
    const students = App.db.all('SELECT id, first_name, last_name, photo FROM students WHERE class_id = ? ORDER BY last_name, first_name', [cls.id]);
    const recs = {};
    App.db.all('SELECT * FROM attendance_records WHERE session_id = ?', [sessionId]).forEach((r) => recs[r.student_id] = r.status);
    const statuses = {};

    const m = UI.modal({
      size: 'lg',
      title: `حضور و غیاب جلسهٔ ${U.toFa(session.session_number)}`,
      subtitle: `${U.esc(session.date)} · ${cls.name}`,
      icon: 'clipboard-check',
      body: `<div class="attendance-toolbar">
        <div class="att-summary" id="attSummary"></div>
        <div class="row">
          <button class="btn btn-sm" id="allPresent">${icon('check')} همه حاضر</button>
        </div>
      </div>
      <div class="attendance-list" id="attList">
        ${students.map((st) => `<div class="student-att-row" data-student="${st.id}">
          ${UI.avatar(st.first_name + ' ' + st.last_name, st.photo, 'avatar-sm', U.colorFor(st.last_name))}
          <span class="name">${U.esc(st.first_name + ' ' + st.last_name)}</span>
          <div class="status-group">
            <button class="status-btn" data-status="0">حاضر</button>
            <button class="status-btn" data-status="1">غایب</button>
            <button class="status-btn" data-status="2">تأخیر</button>
          </div>
        </div>`).join('')}
      </div>`,
      footer: `<span class="text-xs muted" style="margin-inline-end:auto">${icon('info')} روی وضعیت هر دانش‌آموز بزنید.</span>
        <button class="btn" data-modal-close>انصراف</button>
        <button class="btn btn-primary" id="saveAttendance">${icon('check')} ذخیرهٔ حضور</button>`,
      onMount(body, close) {
        const summary = body.querySelector('#attSummary');
        function refreshSummary() {
          const counts = [0, 0, 0];
          students.forEach((st) => counts[statuses[st.id]]++);
          summary.innerHTML = `<span class="chip chip-success">${U.toFa(counts[0])} حاضر</span><span class="chip chip-danger">${U.toFa(counts[1])} غایب</span><span class="chip chip-warning">${U.toFa(counts[2])} تأخیر</span>`;
        }
        function setStatus(studentId, status) {
          statuses[studentId] = status;
          const row = body.querySelector(`[data-student="${studentId}"]`);
          row.querySelectorAll('.status-btn').forEach((b) => b.classList.toggle('active', Number(b.getAttribute('data-status')) === status));
        }
        students.forEach((st) => {
          const s = recs[st.id] == null ? 0 : recs[st.id];
          setStatus(st.id, s);
          body.querySelectorAll(`[data-student="${st.id}"] .status-btn`).forEach((b) => {
            b.addEventListener('click', () => { setStatus(st.id, Number(b.getAttribute('data-status'))); refreshSummary(); });
          });
        });
        refreshSummary();
        body.querySelector('#allPresent').addEventListener('click', () => {
          students.forEach((st) => setStatus(st.id, 0));
          refreshSummary();
        });
        body.querySelector('#saveAttendance').addEventListener('click', () => {
          App.db.tx(() => {
            students.forEach((st) => {
              App.db.run('INSERT INTO attendance_records(session_id, student_id, status) VALUES(?,?,?) ON CONFLICT(session_id, student_id) DO UPDATE SET status = excluded.status',
                [sessionId, st.id, statuses[st.id] || 0]);
            });
          });
          close();
          UI.toast('حضور و غیاب ذخیره شد.', 'success');
          App.rerender();
        });
      },
    });
  }

  /* ----------------------------- exams ---------------------------------- */
  function renderExams(content, cls, term) {
    const list = exams(cls.id, term);
    const avg = list.length ? list.reduce((s, x) => s + Number(x.avg || 0), 0) / list.length : 0;
    content.innerHTML = `<div class="stats-grid">
      ${UI.statCard({ value: U.toFa(list.length), label: 'آزمون در این نوبت', icon: 'file-text', tone: 'info' })}
      ${UI.statCard({ value: U.fmtScore(avg), label: 'میانگین آزمون‌ها (از ۲۰)', icon: 'chart', tone: avg >= 15 ? 'success' : avg >= 10 ? 'warning' : 'danger' })}
      ${UI.statCard({ value: U.toFa(list.reduce((s, x) => s + Number(x.record_count || 0), 0)), label: 'نمرهٔ ثبت‌شده', icon: 'check-square', tone: 'violet' })}
    </div>
    <div class="panel">
      <div class="panel-head">
        <h2>${icon('file-text')} آزمون‌های ثبت‌شده</h2>
        <div class="row">
          <button class="btn btn-sm" id="examCSV">${icon('download')} CSV</button>
          <button class="btn btn-primary btn-sm" id="addExam">${icon('plus')} آزمون جدید</button>
        </div>
      </div>
      <div class="panel-body ${list.length ? 'flush' : ''}">
        ${list.length ? `<div class="list">${list.map((e) => examRow(e, 'exam')).join('')}</div>` : UI.emptyState({
          icon: 'file-text', title: 'هنوز آزمونی ثبت نشده',
          text: 'آزمون جدید بسازید و نمرات دانش‌آموزان را ثبت کنید. میانگین‌ها به‌صورت خودکار محاسبه می‌شوند.',
          action: `<button class="btn btn-primary" id="emptyAddExam">${icon('plus')} ساخت آزمون</button>`,
        })}
      </div>
    </div>`;

    const add = () => examForm(cls, term, 'exam', null, list.length + 1);
    content.querySelector('#addExam')?.addEventListener('click', add);
    content.querySelector('#emptyAddExam')?.addEventListener('click', add);
    content.querySelector('#examCSV')?.addEventListener('click', () => exportRecordsCSV(cls, term, 'exam'));
    bindRecordRows(content, cls, term, 'exam', list);
  }

  function renderActivities(content, cls, term) {
    const list = activities(cls.id, term);
    const avg = list.length ? list.reduce((s, x) => s + Number(x.avg || 0), 0) / list.length : 0;
    content.innerHTML = `<div class="stats-grid">
      ${UI.statCard({ value: U.toFa(list.length), label: 'فعالیت در این نوبت', icon: 'activity', tone: 'violet' })}
      ${UI.statCard({ value: U.fmtScore(avg), label: 'میانگین فعالیت‌ها (از ۲۰)', icon: 'chart', tone: avg >= 15 ? 'success' : avg >= 10 ? 'warning' : 'danger' })}
      ${UI.statCard({ value: U.toFa(list.reduce((s, x) => s + Number(x.record_count || 0), 0)), label: 'نمرهٔ ثبت‌شده', icon: 'check-square', tone: 'info' })}
    </div>
    <div class="panel">
      <div class="panel-head">
        <h2>${icon('activity')} فعالیت‌ها و تکالیف</h2>
        <div class="row">
          <button class="btn btn-sm" id="actCSV">${icon('download')} CSV</button>
          <button class="btn btn-primary btn-sm" id="addActivity">${icon('plus')} فعالیت جدید</button>
        </div>
      </div>
      <div class="panel-body ${list.length ? 'flush' : ''}">
        ${list.length ? `<div class="list">${list.map((a) => examRow(a, 'activity')).join('')}</div>` : UI.emptyState({
          icon: 'activity', title: 'هنوز فعالیتی ثبت نشده',
          text: 'فعالیت کلاسی، پرسش شفاهی یا تکلیف بسازید و برای هر دانش‌آموز نمره ثبت کنید.',
          action: `<button class="btn btn-primary" id="emptyAddActivity">${icon('plus')} ساخت فعالیت</button>`,
        })}
      </div>
    </div>`;

    const add = () => examForm(cls, term, 'activity', null, list.length + 1);
    content.querySelector('#addActivity')?.addEventListener('click', add);
    content.querySelector('#emptyAddActivity')?.addEventListener('click', add);
    content.querySelector('#actCSV')?.addEventListener('click', () => exportRecordsCSV(cls, term, 'activity'));
    bindRecordRows(content, cls, term, 'activity', list);
  }

  function examRow(e, kind) {
    const isExam = kind === 'exam';
    const typeInfo = App.gradingInfo(e.grading_type);
    return `<div class="list-row">
      <div class="row-icon ${isExam ? '' : 'violet'}">${icon(isExam ? 'file-text' : 'activity')}</div>
      <div class="row-main">
        <div class="row-title">${U.esc(e.title)} ${typeInfo.qualitative ? '<span class="chip chip-violet">کیفی</span>' : ''}
          ${e.is_group ? '<span class="chip chip-info">گروهی</span>' : ''}</div>
        <div class="row-sub"><span>${U.esc(e.date || 'بدون تاریخ')}</span><span>${U.esc(e.category || typeInfo.title)}</span><span>${U.toFa(e.record_count || 0)} نمره ثبت‌شده</span>${e.absent_count ? `<span style="color:var(--danger-ink)">${U.toFa(e.absent_count)} غایب</span>` : ''}</div>
      </div>
      <div class="row-end">
        <div style="text-align:center;min-width:62px">
          <div class="strong" style="color:${Number(e.avg) >= 15 ? 'var(--success)' : Number(e.avg) >= 10 ? 'var(--warning)' : 'var(--danger)'}">${e.avg ? U.fmtScore(e.avg) : '—'}</div>
          <div class="text-xs faint">میانگین از ۲۰</div>
        </div>
        <button class="btn btn-sm btn-soft" data-record-edit="${e.id}">${icon('edit')} ثبت نمرات</button>
        <button class="icon-btn" data-record-del="${e.id}" style="width:32px;height:32px" title="حذف">${icon('trash')}</button>
      </div>
    </div>`;
  }

  function bindRecordRows(content, cls, term, kind, list) {
    content.querySelectorAll('[data-record-edit]').forEach((btn) => btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-record-edit'));
      const item = list.find((x) => x.id === id);
      if (item) openGradeSheet(cls, term, kind, item);
    }));
    content.querySelectorAll('[data-record-del]').forEach((btn) => btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-record-del'));
      const table = kind === 'exam' ? 'exams' : 'activities';
      UI.confirm({ title: kind === 'exam' ? 'حذف آزمون' : 'حذف فعالیت', message: 'تمام نمرات ثبت‌شده برای این مورد حذف می‌شود.', confirmText: 'حذف' }).then((ok) => {
        if (!ok) return;
        App.db.run(`DELETE FROM ${table} WHERE id = ?`, [id]);
        UI.toast('حذف شد.', 'success');
        App.rerender();
      });
    }));
  }

  function examForm(cls, term, kind, item, nextNumber) {
    const isExam = kind === 'exam';
    const isNew = !item;
    UI.formModal({
      title: isNew ? (isExam ? 'ساخت آزمون جدید' : 'ساخت فعالیت جدید') : (isExam ? 'ویرایش آزمون' : 'ویرایش فعالیت'),
      subtitle: `${cls.name} · نوبت ${term === 2 ? 'دوم' : 'اول'}`,
      icon: isExam ? 'file-text' : 'activity',
      values: item || { title: '', date: U.todayJalali(), grading_type: '20', category: isExam ? CATEGORIES[0] : '', is_group: false },
      fields: [
        { name: 'title', label: isExam ? 'عنوان آزمون' : 'عنوان فعالیت', required: true, span: 2, placeholder: isExam ? 'مثلاً: آزمون فصل ۲' : 'مثلاً: پرسش شفاهی' },
        { name: 'date', label: 'تاریخ', placeholder: '۱۴۰۴/۰۹/۱۸', required: true },
        { name: 'grading_type', label: 'نوع نمره‌دهی', type: 'select', options: GRADING_OPTIONS, value: '20' },
        ...(isExam ? [{ name: 'category', label: 'نوع آزمون', type: 'select', options: CATEGORIES }] : [{ name: 'is_group', label: 'فعالیت گروهی است', type: 'switch', switchLabel: 'برای فعالیت‌های گروهی' }]),
      ],
      saveText: isNew ? 'ساخت و ثبت نمرات' : 'ذخیره',
      onSubmit(v) {
        const type = String(v.grading_type || '20');
        if (isNew) {
          const id = isExam
            ? App.db.insert('INSERT INTO exams(class_id, exam_number, title, date, grading_type, category, term, created_at) VALUES(?,?,?,?,?,?,?,?)',
              [cls.id, nextNumber, v.title.trim(), v.date.trim(), type, v.category || '', term, Date.now()])
            : App.db.insert('INSERT INTO activities(class_id, activity_number, title, date, grading_type, term, is_group, created_at) VALUES(?,?,?,?,?,?,?,?)',
              [cls.id, nextNumber, v.title.trim(), v.date.trim(), type, term, v.is_group ? 1 : 0, Date.now()]);
          setTimeout(() => {
            App.rerender();
            const created = App.db.one(`SELECT * FROM ${isExam ? 'exams' : 'activities'} WHERE id = ?`, [id]);
            if (created) openGradeSheet(cls, term, kind, created);
          }, 100);
        } else {
          if (isExam) App.db.run('UPDATE exams SET title=?, date=?, grading_type=?, category=? WHERE id=?', [v.title.trim(), v.date.trim(), type, v.category || '', item.id]);
          else App.db.run('UPDATE activities SET title=?, date=?, grading_type=?, is_group=? WHERE id=?', [v.title.trim(), v.date.trim(), type, v.is_group ? 1 : 0, item.id]);
          UI.toast('تغییرات ذخیره شد.', 'success');
          setTimeout(App.rerender, 60);
        }
      },
    });
  }

  function openGradeSheet(cls, term, kind, item) {
    const isExam = kind === 'exam';
    const type = String(item.grading_type || '20');
    const info = App.gradingInfo(type);
    const students = App.db.all('SELECT id, first_name, last_name, photo FROM students WHERE class_id = ? ORDER BY last_name, first_name', [cls.id]);
    const table = isExam ? 'exam_records' : 'activity_records';
    const col = isExam ? 'exam_id' : 'activity_id';
    const existing = {};
    App.db.all(`SELECT * FROM ${table} WHERE ${col} = ?`, [item.id]).forEach((r) => existing[r.student_id] = r);

    const rows = students.map((st) => {
      const rec = existing[st.id];
      return `<div class="grade-item" data-student="${st.id}">
        <div class="grade-row">
          ${UI.avatar(st.first_name + ' ' + st.last_name, st.photo, 'avatar-sm', U.colorFor(st.last_name))}
          <span class="g-name">${U.esc(st.first_name + ' ' + st.last_name)}</span>
          ${info.qualitative
            ? `<select class="select g-input" style="width:130px" data-score><option value="" ${!rec || rec.is_absent ? 'selected' : ''}>—</option>${App.QUAL_OPTIONS[type].map((op) => `<option value="${op.value}" ${rec && !rec.is_absent && Number(rec.score) === op.value ? 'selected' : ''}>${U.esc(op.label)}</option>`).join('')}</select>`
            : `<input class="input g-input" type="number" min="0" max="${info.max}" step="0.25" value="${rec && !rec.is_absent ? rec.score : ''}" placeholder="—" data-score inputmode="decimal">`}
          <button class="g-absent ${rec && rec.is_absent ? 'active' : ''}" data-absent title="غایب">${icon('user-x')}</button>
          <span class="text-xs faint" data-normalized style="width:52px;text-align:center">${rec && !rec.is_absent ? U.fmtScore(rec.normalized) : '—'}</span>
          <button class="g-note-btn ${rec && rec.note ? 'has-note' : ''}" data-note-toggle title="یادداشت نمره">${icon('notebook')}</button>
        </div>
        <div class="grade-note" ${rec && rec.note ? '' : 'hidden'}>
          <input class="input" data-note placeholder="یادداشت برای این نمره (اختیاری)" value="${U.attr(rec ? rec.note : '')}">
        </div>
      </div>`;
    }).join('');

    const m = UI.modal({
      size: 'lg',
      title: `ثبت نمرات — ${item.title}`,
      subtitle: `${cls.name} · ${info.title} · ${U.esc(item.date || '')}`,
      icon: isExam ? 'file-text' : 'activity',
      body: `<div class="row between wrap mb-1">
        <div class="row"><span class="chip chip-info">${icon('info')} نمرهٔ اصلی: ${U.esc(info.title)}</span><span class="chip">میانگین از ۲۰ محاسبه می‌شود</span></div>
        <div class="row"><button class="btn btn-sm" id="fillMax">${icon('check')} همهٔ حاضرین نمرهٔ کامل</button><button class="btn btn-sm btn-ghost" id="clearScores">پاک‌کردن</button></div>
      </div>
      <div class="grade-entry" id="gradeEntry">${rows}</div>`,
      footer: `<span class="text-xs muted" style="margin-inline-end:auto">${icon('user-x')} = غایب</span>
        <button class="btn" data-modal-close>انصراف</button>
        <button class="btn btn-primary" id="saveGrades">${icon('check')} ذخیرهٔ نمرات</button>`,
      onMount(body, close) {
        const entry = body.querySelector('#gradeEntry');
        function updateRow(row) {
          const input = row.querySelector('[data-score]');
          const absent = row.querySelector('[data-absent]').classList.contains('active');
          const out = row.querySelector('[data-normalized]');
          if (absent) { out.textContent = '—'; return; }
          const val = U.num(input.value, 0);
          out.textContent = val > 0 ? U.fmtScore(U.normalizeScore(val, type)) : '—';
        }
        entry.querySelectorAll('[data-score]').forEach((input) => {
          input.addEventListener('input', () => updateRow(input.closest('.grade-item')));
        });
        entry.querySelectorAll('[data-absent]').forEach((btn) => {
          btn.addEventListener('click', () => {
            btn.classList.toggle('active');
            const row = btn.closest('.grade-item');
            const input = row.querySelector('[data-score]');
            input.disabled = btn.classList.contains('active');
            if (btn.classList.contains('active')) input.value = '';
            updateRow(row);
          });
        });
        entry.querySelectorAll('[data-note-toggle]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const item = btn.closest('.grade-item');
            const box = item.querySelector('.grade-note');
            box.hidden = !box.hidden;
            if (!box.hidden) box.querySelector('[data-note]').focus();
          });
        });
        entry.querySelectorAll('[data-note]').forEach((input) => {
          input.addEventListener('input', () => {
            const btn = input.closest('.grade-item').querySelector('[data-note-toggle]');
            if (btn) btn.classList.toggle('has-note', !!input.value.trim());
          });
        });
        body.querySelector('#fillMax').addEventListener('click', () => {
          entry.querySelectorAll('.grade-item').forEach((row) => {
            const absent = row.querySelector('[data-absent]');
            if (absent.classList.contains('active')) return;
            const input = row.querySelector('[data-score]');
            if (info.qualitative) input.value = App.QUAL_OPTIONS[type][0].value;
            else input.value = info.max;
            updateRow(row);
          });
        });
        body.querySelector('#clearScores').addEventListener('click', () => {
          entry.querySelectorAll('.grade-item').forEach((row) => {
            const input = row.querySelector('[data-score]');
            if (info.qualitative) input.value = '';
            else input.value = '';
            row.querySelector('[data-absent]').classList.remove('active');
            input.disabled = false;
            row.querySelector('[data-note]').value = '';
            updateRow(row);
          });
        });
        body.querySelector('#saveGrades').addEventListener('click', () => {
          let saved = 0;
          App.db.tx(() => {
            App.db.run(`DELETE FROM ${table} WHERE ${col} = ?`, [item.id]);
            students.forEach((st) => {
              const row = entry.querySelector(`[data-student="${st.id}"]`);
              const absent = row.querySelector('[data-absent]').classList.contains('active');
              const input = row.querySelector('[data-score]');
              const note = row.querySelector('[data-note]').value.trim();
              const blank = !String(input.value).trim();
              if (!absent && blank) return;
              const raw = absent ? 0 : U.num(input.value, 0);
              const normalized = absent ? 0 : U.normalizeScore(raw, type);
              App.db.run(`INSERT INTO ${table}(${col}, student_id, score, normalized, is_absent, note) VALUES(?,?,?,?,?,?)`,
                [item.id, st.id, raw, normalized, absent ? 1 : 0, note]);
              saved++;
            });
          });
          close();
          UI.toast(saved ? 'نمرات ذخیره شد.' : 'نمره‌ای برای ذخیره وارد نشده بود.', saved ? 'success' : 'warning');
          App.rerender();
        });
      },
    });
  }

  function exportRecordsCSV(cls, term, kind) {
    const isExam = kind === 'exam';
    const list = isExam ? exams(cls.id, term) : activities(cls.id, term);
    const students = App.db.all('SELECT id, first_name, last_name FROM students WHERE class_id = ? ORDER BY last_name, first_name', [cls.id]);
    const table = isExam ? 'exam_records' : 'activity_records';
    const col = isExam ? 'exam_id' : 'activity_id';
    const rows = [['نام دانش‌آموز', ...list.map((x) => x.title)]];
    students.forEach((st) => {
      const row = [st.first_name + ' ' + st.last_name];
      list.forEach((item) => {
        const rec = App.db.one(`SELECT * FROM ${table} WHERE ${col} = ? AND student_id = ?`, [item.id, st.id]);
        row.push(rec ? (rec.is_absent ? 'غایب' : U.round(rec.score, 2)) : '');
      });
      rows.push(row);
    });
    U.downloadText(U.toCSV(rows), `${kind}s-${cls.name}.csv`, 'text/csv;charset=utf-8');
    UI.toast('فایل CSV آماده شد.', 'success');
  }

  /* --------------------------- discipline ------------------------------- */
  function renderDiscipline(content, cls, term, students) {
    const list = discipline(cls.id, term);
    const pos = list.filter((d) => d.is_positive);
    const neg = list.filter((d) => !d.is_positive);
    const posPoints = pos.reduce((s, d) => s + Number(d.points), 0);
    const negPoints = neg.reduce((s, d) => s + Number(d.points), 0);
    const map = {};
    list.forEach((d) => {
      if (!map[d.student_id]) map[d.student_id] = { name: d.first_name + ' ' + d.last_name, pos: 0, neg: 0 };
      if (d.is_positive) map[d.student_id].pos += Number(d.points);
      else map[d.student_id].neg += Number(d.points);
    });
    const board = Object.values(map).sort((a, b) => (b.pos - b.neg) - (a.pos - a.neg));

    content.innerHTML = `<div class="stats-grid">
      ${UI.statCard({ value: U.toFa(pos.length), label: 'تشویق ثبت‌شده', icon: 'star', tone: 'success', trend: `+${U.toFa(posPoints)}` })}
      ${UI.statCard({ value: U.toFa(neg.length), label: 'تذکر ثبت‌شده', icon: 'alert', tone: 'danger', trend: `-${U.toFa(negPoints)}` })}
      ${UI.statCard({ value: U.toFa(posPoints - negPoints), label: 'امتیاز خالص کلاس', icon: 'shield', tone: 'info' })}
    </div>
    <div class="grid-3">
      <div class="panel" style="grid-column: span 2">
        <div class="panel-head">
          <h2>${icon('shield')} موارد انضباطی</h2>
          <button class="btn btn-primary btn-sm" id="addDisc">${icon('plus')} ثبت مورد</button>
        </div>
        <div class="panel-body ${list.length ? 'flush' : ''}">
          ${list.length ? `<div class="list">${list.map((d) => `<div class="list-row">
            ${UI.avatar(d.first_name + ' ' + d.last_name, d.photo, 'avatar-sm', U.colorFor(d.last_name))}
            <div class="row-main">
              <div class="row-title">${U.esc(d.first_name + ' ' + d.last_name)} <span class="chip ${d.is_positive ? 'chip-success' : 'chip-danger'}">${d.is_positive ? 'تشویق' : 'تذکر'} ${d.is_positive ? '+' : '-'}${U.toFa(d.points)}</span></div>
              <div class="row-sub"><span>${U.esc(d.reason || '—')}</span><span>${U.esc(d.date || '')}</span></div>
            </div>
            <button class="icon-btn" data-disc-del="${d.id}" style="width:30px;height:30px" title="حذف">${icon('trash')}</button>
          </div>`).join('')}</div>` : UI.emptyState({
            icon: 'shield', title: 'موردی ثبت نشده',
            text: 'برای ثبت تشویق یا تذکر کلاسی از دکمهٔ «ثبت مورد» استفاده کنید.', action: `<button class="btn btn-primary" id="emptyAddDisc">${icon('plus')} ثبت اولین مورد</button>`,
          })}
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>${icon('award')} رتبه‌بندی انضباطی</h2></div>
        <div class="panel-body">
          ${board.length ? board.map((b, i) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid var(--border)">
            <div class="row"><span class="rank-badge ${i < 3 ? 'r' + (i + 1) : ''}">${U.toFa(i + 1)}</span><span class="text-sm">${U.esc(b.name)}</span></div>
            <span class="strong" style="color:${b.pos - b.neg >= 0 ? 'var(--success)' : 'var(--danger)'}">${b.pos - b.neg > 0 ? '+' : ''}${U.toFa(b.pos - b.neg)}</span>
          </div>`).join('') : `<p class="text-xs muted">هنوز امتیازی ثبت نشده است.</p>`}
        </div>
      </div>
    </div>`;

    const add = () => addDiscipline(cls.id, students[0] ? students[0].id : null);
    content.querySelector('#addDisc')?.addEventListener('click', add);
    content.querySelector('#emptyAddDisc')?.addEventListener('click', add);
    content.querySelectorAll('[data-disc-del]').forEach((btn) => btn.addEventListener('click', () => {
      UI.confirm({ message: 'این مورد انضباطی حذف شود؟', confirmText: 'حذف' }).then((ok) => {
        if (!ok) return;
        App.db.run('DELETE FROM disciplinary_records WHERE id = ?', [Number(btn.getAttribute('data-disc-del'))]);
        UI.toast('مورد حذف شد.', 'success');
        App.rerender();
      });
    }));
  }

  function addDiscipline(classId, studentId) {
    const term = App.state.term;
    const students = App.db.all('SELECT id, first_name, last_name FROM students WHERE class_id = ? ORDER BY last_name, first_name', [classId]);
    if (!students.length) { UI.toast('اول دانش‌آموز اضافه کنید.', 'warning'); return; }
    UI.formModal({
      title: 'ثبت مورد انضباطی',
      icon: 'shield',
      values: { student_id: studentId || students[0].id, type: '1', reason: '', points: 1, date: U.todayJalali() },
      fields: [
        { name: 'student_id', label: 'دانش‌آموز', type: 'select', options: students.map((s) => ({ value: s.id, label: s.first_name + ' ' + s.last_name })), required: true },
        { name: 'type', label: 'نوع', type: 'select', options: [{ value: '1', label: 'تشویق (امتیاز مثبت)' }, { value: '0', label: 'تذکر (امتیاز منفی)' }] },
        { name: 'points', label: 'امتیاز', type: 'number', min: 1, max: 100, required: true },
        { name: 'date', label: 'تاریخ', placeholder: '۱۴۰۴/۰۹/۱۸' },
        { name: 'reason', label: 'توضیح', span: 2, type: 'textarea', rows: 2, placeholder: 'دلیل تشویق یا تذکر…' },
      ],
      saveText: 'ثبت مورد',
      onSubmit(v) {
        App.db.insert('INSERT INTO disciplinary_records(class_id, student_id, is_positive, reason, points, date, term, created_at) VALUES(?,?,?,?,?,?,?,?)',
          [classId, Number(v.student_id), v.type === '1' ? 1 : 0, v.reason.trim(), Math.abs(U.num(v.points, 1)) || 1, v.date.trim(), term, Date.now()]);
        UI.toast('مورد انضباطی ثبت شد.', 'success');
        setTimeout(App.rerender, 60);
      },
    });
  }

  /* ----------------------------- notes ---------------------------------- */
  function renderNotes(content, cls) {
    const notes = App.db.all('SELECT * FROM class_notes WHERE class_id = ? ORDER BY created_at DESC', [cls.id]);
    content.innerHTML = `<div class="panel">
      <div class="panel-head">
        <h2>${icon('notebook')} دفتر کلاسی <span class="chip">${U.toFa(notes.length)} یادداشت</span></h2>
        <button class="btn btn-primary btn-sm" id="addNote">${icon('plus')} یادداشت جدید</button>
      </div>
      <div class="panel-body">
        ${notes.length ? `<div class="note-grid">${notes.map((n) => `<div class="note-card">
          <div class="row between"><h3>${U.esc(n.title)}</h3>
            <div class="note-actions"><button class="icon-btn" data-note-edit="${n.id}" style="width:26px;height:26px">${icon('edit')}</button><button class="icon-btn" data-note-del="${n.id}" style="width:26px;height:26px">${icon('trash')}</button></div>
          </div>
          <p>${U.esc(n.content)}</p>
          <div class="note-foot"><span>${icon('calendar')} ${U.esc(n.date || '')}</span><span>${U.relativeTime(n.created_at)}</span></div>
        </div>`).join('')}</div>` : UI.emptyState({
          icon: 'notebook', title: 'دفتر کلاسی خالی است',
          text: 'یادداشت‌های کلاسی، نکات تدریس و گزارش جلسات را اینجا ثبت کنید.', action: `<button class="btn btn-primary" id="emptyAddNote">${icon('plus')} نوشتن اولین یادداشت</button>`,
        })}
      </div>
    </div>`;
    const add = () => noteForm(cls.id, null);
    content.querySelector('#addNote')?.addEventListener('click', add);
    content.querySelector('#emptyAddNote')?.addEventListener('click', add);
    content.querySelectorAll('[data-note-edit]').forEach((btn) => btn.addEventListener('click', () => {
      const n = App.db.one('SELECT * FROM class_notes WHERE id = ?', [Number(btn.getAttribute('data-note-edit'))]);
      if (n) noteForm(cls.id, n);
    }));
    content.querySelectorAll('[data-note-del]').forEach((btn) => btn.addEventListener('click', () => {
      UI.confirm({ message: 'این یادداشت حذف شود؟', confirmText: 'حذف' }).then((ok) => {
        if (!ok) return;
        App.db.run('DELETE FROM class_notes WHERE id = ?', [Number(btn.getAttribute('data-note-del'))]);
        UI.toast('یادداشت حذف شد.', 'success');
        App.rerender();
      });
    }));
  }

  function noteForm(classId, note) {
    const isNew = !note;
    UI.formModal({
      title: isNew ? 'یادداشت جدید' : 'ویرایش یادداشت',
      icon: 'notebook',
      values: note || { title: '', content: '', date: U.todayJalali() },
      fields: [
        { name: 'title', label: 'عنوان', required: true, span: 2 },
        { name: 'date', label: 'تاریخ', placeholder: '۱۴۰۴/۰۹/۱۸' },
        { name: 'content', label: 'متن یادداشت', type: 'textarea', rows: 8, span: 2, required: true },
      ],
      saveText: isNew ? 'ثبت یادداشت' : 'ذخیره',
      onSubmit(v) {
        if (isNew) App.db.insert('INSERT INTO class_notes(class_id, title, content, date, created_at) VALUES(?,?,?,?,?)', [classId, v.title.trim(), v.content.trim(), v.date.trim(), Date.now()]);
        else App.db.run('UPDATE class_notes SET title=?, content=?, date=? WHERE id=?', [v.title.trim(), v.content.trim(), v.date.trim(), note.id]);
        UI.toast('یادداشت ذخیره شد.', 'success');
        setTimeout(App.rerender, 60);
      },
    });
  }

  /* ----------------------------- groups --------------------------------- */
  function renderGroups(content, cls, students) {
    const groups = App.db.all('SELECT * FROM fixed_groups WHERE class_id = ? ORDER BY created_at DESC', [cls.id]);
    const studentMap = {};
    students.forEach((s) => studentMap[s.id] = s);
    content.innerHTML = `<div class="panel">
      <div class="panel-head">
        <h2>${icon('layers')} گروه‌های ثابت کلاسی <span class="chip">${U.toFa(groups.length)} گروه</span></h2>
        <div class="row">
          <button class="btn btn-sm" id="randomGroup">${icon('shuffle')} گروه‌بندی تصادفی</button>
          <button class="btn btn-primary btn-sm" id="addGroup">${icon('plus')} گروه جدید</button>
        </div>
      </div>
      <div class="panel-body">
        ${groups.length ? `<div class="group-grid">${groups.map((g) => {
          const ids = String(g.member_ids || '').split(',').map((x) => Number(x)).filter(Boolean);
          const all = [g.leader_id, ...ids].filter(Boolean);
          return `<div class="group-card">
            <div class="row between"><h3>${icon('users')} ${U.esc(g.name)}</h3>
              <div class="row" style="gap:2px"><button class="icon-btn" data-group-edit="${g.id}" style="width:26px;height:26px">${icon('edit')}</button><button class="icon-btn" data-group-del="${g.id}" style="width:26px;height:26px">${icon('trash')}</button></div>
            </div>
            <div class="text-xs faint">${U.toFa(new Set(all).size)} عضو</div>
            <div class="group-members">${[...new Set(all)].map((id) => studentMap[id] ? `<span class="member-pill ${id === g.leader_id ? 'leader' : ''}">${id === g.leader_id ? icon('star') : ''}${U.esc(studentMap[id].first_name + ' ' + studentMap[id].last_name)}</span>` : '').join('')}</div>
          </div>`;
        }).join('')}</div>` : UI.emptyState({
          icon: 'layers', title: 'هنوز گروهی ساخته نشده',
          text: 'گروه‌های ثابت کلاسی بسازید یا با یک کلیک دانش‌آموزان را به‌صورت تصادفی گروه‌بندی کنید.', action: `<button class="btn btn-primary" id="emptyAddGroup">${icon('plus')} ساخت گروه</button>`,
        })}
      </div>
    </div>`;
    const add = () => groupForm(cls.id, students, null);
    content.querySelector('#addGroup')?.addEventListener('click', add);
    content.querySelector('#emptyAddGroup')?.addEventListener('click', add);
    content.querySelector('#randomGroup')?.addEventListener('click', () => randomGrouping(students));
    content.querySelectorAll('[data-group-edit]').forEach((btn) => btn.addEventListener('click', () => {
      const g = App.db.one('SELECT * FROM fixed_groups WHERE id = ?', [Number(btn.getAttribute('data-group-edit'))]);
      if (g) groupForm(cls.id, students, g);
    }));
    content.querySelectorAll('[data-group-del]').forEach((btn) => btn.addEventListener('click', () => {
      UI.confirm({ message: 'این گروه حذف شود؟', confirmText: 'حذف' }).then((ok) => {
        if (!ok) return;
        App.db.run('DELETE FROM fixed_groups WHERE id = ?', [Number(btn.getAttribute('data-group-del'))]);
        UI.toast('گروه حذف شد.', 'success');
        App.rerender();
      });
    }));
  }

  function groupForm(classId, students, group) {
    const isNew = !group;
    const selected = group ? String(group.member_ids || '').split(',').map((x) => Number(x)).filter(Boolean) : [];
    const body = `<form id="groupForm">
      <div class="field mb-2"><label>نام گروه</label><input class="input" name="name" value="${U.attr(group ? group.name : '')}" placeholder="مثلاً: گروه ۱ — کوشا"></div>
      <div class="field mb-1"><label>سرگروه</label><select class="select" name="leader"><option value="">بدون سرگروه</option>${students.map((s) => `<option value="${s.id}" ${group && group.leader_id === s.id ? 'selected' : ''}>${U.esc(s.first_name + ' ' + s.last_name)}</option>`).join('')}</select></div>
      <div class="field"><label>اعضای گروه</label>
        <div style="max-height:260px;overflow:auto;border:1px solid var(--border);border-radius:12px;padding:6px;display:grid;grid-template-columns:1fr 1fr;gap:3px">
          ${students.map((s) => `<label class="switch" style="padding:6px 9px;border-radius:8px;background:var(--surface-2)"><input type="checkbox" name="member" value="${s.id}" ${selected.includes(s.id) ? 'checked' : ''}><span class="track" style="width:32px;height:19px"></span><span style="font-size:11.5px">${U.esc(s.first_name + ' ' + s.last_name)}</span></label>`).join('')}
        </div>
        <div class="hint">سرگروه به‌صورت خودکار عضو گروه محاسبه می‌شود.</div>
      </div>
    </form>`;

    UI.modal({
      title: isNew ? 'ساخت گروه جدید' : 'ویرایش گروه',
      icon: 'layers',
      size: 'lg',
      body,
      footer: `<button class="btn" data-modal-close>انصراف</button><button class="btn btn-primary" id="saveGroup">${icon('check')} ذخیره</button>`,
      onMount(bodyEl, close) {
        bodyEl.querySelector('#saveGroup').addEventListener('click', () => {
          const name = bodyEl.querySelector('[name=name]').value.trim();
          if (!name) { UI.toast('نام گروه را وارد کنید.', 'warning'); return; }
          const leader = bodyEl.querySelector('[name=leader]').value || null;
          const members = [...bodyEl.querySelectorAll('[name=member]:checked')].map((x) => Number(x.value)).filter((id) => String(id) !== String(leader));
          if (isNew) App.db.insert('INSERT INTO fixed_groups(class_id, name, leader_id, member_ids, created_at) VALUES(?,?,?,?,?)', [classId, name, leader, members.join(','), Date.now()]);
          else App.db.run('UPDATE fixed_groups SET name=?, leader_id=?, member_ids=? WHERE id=?', [name, leader, members.join(','), group.id]);
          close();
          UI.toast('گروه ذخیره شد.', 'success');
          App.rerender();
        });
      },
    });
  }

  function randomGrouping(students) {
    if (!students.length) { UI.toast('دانش‌آموزی وجود ندارد.', 'warning'); return; }
    const m = UI.modal({
      title: 'گروه‌بندی تصادفی',
      subtitle: 'تعداد گروه‌ها را انتخاب کنید',
      icon: 'shuffle',
      body: `<div class="row mb-2"><div class="field" style="flex:1"><label>تعداد گروه</label><input class="input" type="number" id="groupCount" min="2" max="${Math.max(2, students.length)}" value="${Math.min(4, Math.max(2, Math.ceil(students.length / 3)))}"></div>
        <button class="btn btn-primary" id="shuffleBtn" style="margin-top:22px">${icon('shuffle')} گروه‌بندی</button></div>
        <div id="groupResult"></div>`,
      footer: `<span class="text-xs muted" style="margin-inline-end:auto">${U.toFa(students.length)} دانش‌آموز</span><button class="btn" data-modal-close>بستن</button>`,
      onMount(body) {
        const result = body.querySelector('#groupResult');
        function run() {
          const n = Math.max(2, Math.min(students.length, Number(body.querySelector('#groupCount').value) || 2));
          const shuffled = students.slice().sort(() => Math.random() - 0.5);
          const groups = Array.from({ length: n }, () => []);
          shuffled.forEach((s, i) => groups[i % n].push(s));
          result.innerHTML = `<div class="group-grid">${groups.map((g, i) => `<div class="group-card">
            <h3>${icon('users')} گروه ${U.toFa(i + 1)} <span class="chip">${U.toFa(g.length)} نفر</span></h3>
            <div class="group-members">${g.map((s) => `<span class="member-pill">${U.esc(s.first_name + ' ' + s.last_name)}</span>`).join('')}</div>
          </div>`).join('')}</div>`;
        }
        body.querySelector('#shuffleBtn').addEventListener('click', run);
        run();
      },
    });
  }

  /* expose for other views */
  App.classView = { listStudents, getClass, classStats, openStudentProfile, exams, activities, sessions, discipline };
})();
