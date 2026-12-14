/* ==========================================================================
   View: Students directory (all classes) + quick record helpers
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const UI = App.ui;
  const icon = App.icon;
  const views = App.views;

  function loadStudents(term) {
    return App.db.all(`
      SELECT st.*, c.name AS class_name, c.id AS cid, c.subject AS class_subject, c.school_id,
        s.name AS school_name,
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
      FROM students st
      JOIN classrooms c ON c.id = st.class_id
      JOIN schools s ON s.id = c.school_id
      ORDER BY st.last_name ASC, st.first_name ASC`,
      [term, term, term, term, term]);
  }

  function totalOf(s) {
    const e = Number(s.exam_avg) || 0;
    const a = Number(s.activity_avg) || 0;
    return e && a ? (e + a) / 2 : e || a;
  }

  views.students = function (root, r) {
    const term = App.state.term;
    const students = loadStudents(term);
    const classes = App.db.all('SELECT c.id, c.name, c.subject, s.name AS school_name FROM classrooms c JOIN schools s ON s.id = c.school_id ORDER BY s.name, c.name');
    App.setCrumbs([{ label: 'دانش‌آموزان' }]);
    document.title = 'معلم‌یار · دانش‌آموزان';

    const avg = students.length ? students.reduce((s, x) => s + totalOf(x), 0) / students.length : 0;
    const absents = students.reduce((s, x) => s + Number(x.absences || 0), 0);

    root.innerHTML = `<div class="page">
      ${UI.pageHead({
        eyebrow: 'دفتر دانش‌آموزان',
        eyebrowIcon: 'users',
        title: 'همهٔ دانش‌آموزان',
        subtitle: `فهرست یکجای دانش‌آموزان همهٔ کلاس‌ها — نوبت ${term === 2 ? 'دوم' : 'اول'} · ${U.toFa(students.length)} نفر`,
        actions: `<button class="btn btn-sm" id="dirCsv">${icon('download')} خروجی CSV</button>
          <a class="btn btn-primary btn-sm" href="#/schools">${icon('school')} مدیریت کلاس‌ها</a>`,
      })}
      <div class="stats-grid">
        ${UI.statCard({ value: U.toFa(students.length), label: 'کل دانش‌آموزان', icon: 'users', tone: 'info' })}
        ${UI.statCard({ value: U.toFa(classes.length), label: 'کلاس‌ها', icon: 'school', tone: 'violet' })}
        ${UI.statCard({ value: U.fmtScore(avg), label: 'میانگین کل (از ۲۰)', icon: 'award', tone: avg >= 15 ? 'success' : avg >= 10 ? 'warning' : 'danger' })}
        ${UI.statCard({ value: U.toFa(absents), label: 'مجموع غیبت‌ها', icon: 'user-x', tone: absents ? 'danger' : 'success' })}
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>${icon('list')} فهرست دانش‌آموزان</h2>
          <div class="row wrap">
            <div class="search-box" style="width:220px">${icon('search')}<input class="input" id="dirSearch" placeholder="نام، کلاس، مدرسه یا تلفن…"></div>
            <select class="select" id="dirClass" style="width:170px" aria-label="فیلتر کلاس">
              <option value="">همهٔ کلاس‌ها</option>
              ${classes.map((c) => `<option value="${c.id}">${U.esc(c.name)} — ${U.esc(c.school_name)}</option>`).join('')}
            </select>
            <select class="select" id="dirSort" style="width:150px" aria-label="ترتیب نمایش">
              <option value="name">ترتیب الفبا</option>
              <option value="avg">بیشترین میانگین</option>
              <option value="absence">بیشترین غیبت</option>
            </select>
          </div>
        </div>
        <div class="panel-body flush" id="dirBody">${tableHTML(students)}</div>
      </div>
    </div>`;

    const body = root.querySelector('#dirBody');
    const search = root.querySelector('#dirSearch');
    const classSel = root.querySelector('#dirClass');
    const sortSel = root.querySelector('#dirSort');

    function refresh() {
      const q = U.normalizeText(search.value);
      const cid = classSel.value;
      let list = students.filter((s) => {
        if (cid && String(s.cid) !== cid) return false;
        if (!q) return true;
        return U.normalizeText(`${s.first_name} ${s.last_name} ${s.class_name} ${s.school_name} ${s.phone || ''} ${s.father_name || ''}`).includes(q);
      });
      if (sortSel.value === 'avg') list = list.slice().sort((a, b) => totalOf(b) - totalOf(a));
      else if (sortSel.value === 'absence') list = list.slice().sort((a, b) => Number(b.absences) - Number(a.absences));
      body.innerHTML = tableHTML(list);
      bindRows(body);
      App.hydrateIcons(body);
    }
    function bindRows(scope) {
      scope.querySelectorAll('[data-dir-open]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.getAttribute('data-dir-open'));
          const cid = Number(btn.getAttribute('data-dir-class'));
          App.classView.openStudentProfile(id, cid);
        });
      });
      scope.querySelectorAll('[data-dir-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const st = App.db.one('SELECT * FROM students WHERE id = ?', [Number(btn.getAttribute('data-dir-edit'))]);
          if (st) App.actions.editStudent(st.class_id, st);
        });
      });
      scope.querySelectorAll('[data-dir-class-link]').forEach((btn) => {
        btn.addEventListener('click', () => App.go('/class/' + btn.getAttribute('data-dir-class-link')));
      });
    }
    [search, classSel, sortSel].forEach((el) => el.addEventListener('input', refresh));
    classSel.addEventListener('change', refresh);
    sortSel.addEventListener('change', refresh);
    root.querySelector('#dirCsv').addEventListener('click', () => {
      const rows = [['ردیف', 'نام', 'نام خانوادگی', 'نام پدر', 'کلاس', 'مدرسه', 'تلفن', 'میانگین آزمون', 'میانگین فعالیت', 'میانگین کل', 'غیبت', 'تأخیر']];
      students.forEach((s, i) => rows.push([i + 1, s.first_name, s.last_name, s.father_name || '', s.class_name, s.school_name, s.phone || '',
        U.round(s.exam_avg, 2), U.round(s.activity_avg, 2), U.round(totalOf(s), 2), s.absences, s.tardies]));
      U.downloadText(U.toCSV(rows), `students-${U.todayJalali().replace(/\//g, '-')}.csv`, 'text/csv;charset=utf-8');
      UI.toast('فایل CSV آماده شد.', 'success');
    });
    bindRows(body);
  };

  function tableHTML(students) {
    if (!students.length) {
      return UI.emptyState({
        icon: 'user-plus', title: 'دانش‌آموزی پیدا نشد',
        text: 'برای افزودن دانش‌آموز، کلاس مورد نظر را باز کنید یا از بخش مدرسه من کلاس بسازید.',
        action: `<a class="btn btn-primary" href="#/schools">${icon('school')} رفتن به مدرسه‌ها</a>`,
      });
    }
    return `<div class="table-wrap"><table class="table">
      <thead><tr><th>دانش‌آموز</th><th>کلاس</th><th>مدرسه</th><th>آزمون</th><th>فعالیت</th><th>میانگین</th><th>غیبت</th><th>انضباط</th><th><span class="sr-only">عملیات</span></th></tr></thead>
      <tbody>${students.map((s) => {
        const total = totalOf(s);
        return `<tr>
          <td><span class="cell-main">${UI.avatar(s.first_name + ' ' + s.last_name, s.photo, 'avatar-sm', U.colorFor(s.last_name))}
            <span><span class="name">${U.esc(s.first_name + ' ' + s.last_name)}</span><span class="sub">${s.father_name ? 'فرزند ' + U.esc(s.father_name) : (s.phone ? U.esc(s.phone) : '—')}</span></span></span></td>
          <td><button class="chip chip-primary" data-dir-class-link="${s.cid}" style="cursor:pointer">${U.esc(s.class_name)}</button></td>
          <td class="text-xs muted">${U.esc(s.school_name)}</td>
          <td class="num">${s.exam_avg ? U.fmtScore(s.exam_avg) : '—'}</td>
          <td class="num">${s.activity_avg ? U.fmtScore(s.activity_avg) : '—'}</td>
          <td><span class="score-pill ${App.scoreClass(total)}">${total ? U.fmtScore(total) : '—'}</span></td>
          <td class="num" style="color:${s.absences ? 'var(--danger)' : 'var(--muted)'}">${U.toFa(s.absences || 0)}</td>
          <td class="num" style="color:${s.disc_points > 0 ? 'var(--success)' : s.disc_points < 0 ? 'var(--danger)' : 'var(--muted)'}">${s.disc_points > 0 ? '+' : ''}${U.toFa(s.disc_points || 0)}</td>
          <td><div class="row-actions">
            <button class="icon-btn" data-dir-open="${s.id}" data-dir-class="${s.cid}" title="کارنامه">${icon('eye')}</button>
            <button class="icon-btn" data-dir-edit="${s.id}" title="ویرایش">${icon('edit')}</button>
          </div></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>`;
  }
})();
