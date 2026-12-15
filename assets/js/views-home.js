/* ==========================================================================
   View: My School (schools, classes) + shared school/class/student actions
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const UI = App.ui;
  const icon = App.icon;
  const views = App.views;

  const LEVELS = ['ابتدایی', 'متوسطه اول', 'متوسطه دوم', 'هنرستان', 'پیش‌دبستانی', 'سایر'];
  const GENDERS = ['پسرانه', 'دخترانه', 'مختلط'];
  const SHIFTS = ['صبح', 'عصر', 'شبانه', 'تمام‌وقت'];
  const COLORS = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0f172a'];

  App.constants = Object.assign(App.constants || {}, { LEVELS, GENDERS, SHIFTS, COLORS });

  /* --------------------------- data helpers ----------------------------- */
  function schoolRows() {
    return App.db.all(`
      SELECT s.*,
        (SELECT COUNT(*) FROM classrooms c WHERE c.school_id = s.id) AS class_count,
        (SELECT COUNT(*) FROM students st JOIN classrooms c ON c.id = st.class_id WHERE c.school_id = s.id) AS student_count,
        COALESCE((SELECT AVG(er.normalized) FROM exam_records er
          JOIN exams e ON e.id = er.exam_id JOIN classrooms c ON c.id = e.class_id
          WHERE c.school_id = s.id AND er.is_absent = 0 AND e.term = s.term), 0) AS exam_avg,
        COALESCE((SELECT AVG(ar.normalized) FROM activity_records ar
          JOIN activities a ON a.id = ar.activity_id JOIN classrooms c ON c.id = a.class_id
          WHERE c.school_id = s.id AND ar.is_absent = 0 AND a.term = s.term), 0) AS activity_avg
      FROM schools s ORDER BY s.created_at DESC`);
  }

  function classRows(schoolId, term) {
    return App.db.all(`
      SELECT c.*, s.name AS school_name,
        (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id) AS student_count,
        COALESCE((SELECT AVG(er.normalized) FROM exam_records er JOIN exams e ON e.id = er.exam_id
          WHERE e.class_id = c.id AND er.is_absent = 0 AND e.term = ?), 0) AS exam_avg,
        COALESCE((SELECT AVG(ar.normalized) FROM activity_records ar JOIN activities a ON a.id = ar.activity_id
          WHERE a.class_id = c.id AND ar.is_absent = 0 AND a.term = ?), 0) AS activity_avg,
        (SELECT COUNT(*) FROM attendance_sessions ses WHERE ses.class_id = c.id AND ses.term = ?) AS session_count
      FROM classrooms c JOIN schools s ON s.id = c.school_id
      WHERE c.school_id = ? ORDER BY c.created_at DESC`, [term, term, term, schoolId]);
  }

  function globalStats() {
    const schools = App.db.one('SELECT COUNT(*) AS c FROM schools');
    const classes = App.db.one('SELECT COUNT(*) AS c FROM classrooms');
    const students = App.db.one('SELECT COUNT(*) AS c FROM students');
    const avg = App.db.one(`
      SELECT AVG(n) AS a FROM (
        SELECT er.normalized AS n FROM exam_records er JOIN exams e ON e.id = er.exam_id
          JOIN classrooms c ON c.id = e.class_id JOIN schools s ON s.id = c.school_id
          WHERE er.is_absent = 0 AND e.term = s.term
        UNION ALL
        SELECT ar.normalized AS n FROM activity_records ar JOIN activities a ON a.id = ar.activity_id
          JOIN classrooms c ON c.id = a.class_id JOIN schools s ON s.id = c.school_id
          WHERE ar.is_absent = 0 AND a.term = s.term
      )`);
    const sessions = App.db.one(`SELECT COUNT(*) AS c FROM attendance_sessions ses
      JOIN classrooms c ON c.id = ses.class_id JOIN schools s ON s.id = c.school_id WHERE ses.term = s.term`);
    return {
      schools: schools.c, classes: classes.c, students: students.c,
      avg: avg.a || 0, sessions: sessions.c,
    };
  }

  /* --------------------------- school actions ---------------------------- */
  function editSchool(school) {
    const isNew = !school;
    UI.formModal({
      title: isNew ? 'افزودن مدرسه جدید' : 'ویرایش مدرسه',
      subtitle: isNew ? 'اطلاعات مدرسه را وارد کنید' : school.name,
      icon: 'school',
      size: 'lg',
      saveText: isNew ? 'ساخت مدرسه' : 'ذخیرهٔ تغییرات',
      values: school || {
        name: '', level: 'متوسطه اول', gender: 'پسرانه', shift: 'صبح',
        address: '', phone: '', color: COLORS[(Math.floor(Math.random() * COLORS.length))],
        academic_year: defaultYear(),
      },
      fields: [
        { name: 'name', label: 'نام مدرسه', required: true, span: 2, placeholder: 'مثلاً: دبیرستان شهید بهشتی' },
        { name: 'level', label: 'مقطع تحصیلی', type: 'select', options: LEVELS },
        { name: 'gender', label: 'جنسیت', type: 'select', options: GENDERS },
        { name: 'shift', label: 'شیفت', type: 'select', options: SHIFTS },
        { name: 'academic_year', label: 'سال تحصیلی', placeholder: '۱۴۰۴-۱۴۰۵' },
        { name: 'term', label: 'نوبت فعال مدرسه', type: 'select', options: [{ value: 1, label: 'نوبت اول' }, { value: 2, label: 'نوبت دوم' }], hint: 'نمرات و حضور و غیاب هر مدرسه بر اساس همین نوبت نمایش داده می‌شود.' },
        { name: 'phone', label: 'تلفن مدرسه', type: 'tel', placeholder: '۰۲۱-...' },
        { name: 'address', label: 'آدرس', placeholder: 'آدرس مدرسه' },
        { name: 'color', label: 'رنگ کارت مدرسه', type: 'color', colors: COLORS, span: 2 },
      ],
      onSubmit(v) {
        const term = Number(v.term) === 2 ? 2 : 1;
        const values = [v.name.trim(), v.level, v.gender, v.shift, v.address.trim(), v.phone.trim(), v.color, v.academic_year.trim(), term];
        if (isNew) {
          App.db.insert('INSERT INTO schools(name, level, gender, shift, address, phone, color, academic_year, term, created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
            [...values, Date.now()]);
          UI.toast('مدرسه ساخته شد.', 'success');
        } else {
          App.db.run('UPDATE schools SET name=?, level=?, gender=?, shift=?, address=?, phone=?, color=?, academic_year=?, term=? WHERE id=?',
            [...values, school.id]);
          UI.toast('اطلاعات مدرسه ذخیره شد.', 'success');
        }
        setTimeout(App.rerender, 60);
      },
    });
  }

  function deleteSchool(school) {
    const cls = App.db.one('SELECT COUNT(*) AS c FROM classrooms WHERE school_id = ?', [school.id]);
    const st = App.db.one('SELECT COUNT(*) AS c FROM students s JOIN classrooms c ON c.id = s.class_id WHERE c.school_id = ?', [school.id]);
    UI.confirm({
      title: 'حذف مدرسه',
      message: `مدرسهٔ «${school.name}» همراه با ${U.toFa(cls.c)} کلاس و ${U.toFa(st.c)} دانش‌آموز و تمام نمرات آن حذف می‌شود. این کار قابل بازگشت نیست.`,
      confirmText: 'حذف مدرسه',
    }).then((ok) => {
      if (!ok) return;
      App.db.run('DELETE FROM schools WHERE id = ?', [school.id]);
      UI.toast('مدرسه حذف شد.', 'success');
      App.rerender();
    });
  }

  function editClass(schoolId, classroom) {
    const isNew = !classroom;
    const school = App.db.one('SELECT * FROM schools WHERE id = ?', [schoolId]);
    UI.formModal({
      title: isNew ? 'افزودن کلاس' : 'ویرایش کلاس',
      subtitle: school ? school.name : '',
      icon: 'users',
      values: classroom || { name: '', subject: '', grade: '' },
      fields: [
        { name: 'name', label: 'نام کلاس', required: true, placeholder: 'مثلاً: هفتم الف' },
        { name: 'subject', label: 'نام درس', required: true, placeholder: 'مثلاً: ریاضی' },
        { name: 'grade', label: 'پایه', placeholder: 'مثلاً: هفتم', span: 2 },
      ],
      onSubmit(v) {
        if (isNew) {
          App.db.insert('INSERT INTO classrooms(school_id, name, subject, grade, created_at) VALUES(?,?,?,?,?)',
            [schoolId, v.name.trim(), v.subject.trim(), v.grade.trim(), Date.now()]);
          UI.toast('کلاس اضافه شد.', 'success');
        } else {
          App.db.run('UPDATE classrooms SET name=?, subject=?, grade=? WHERE id=?',
            [v.name.trim(), v.subject.trim(), v.grade.trim(), classroom.id]);
          UI.toast('کلاس به‌روزرسانی شد.', 'success');
        }
        setTimeout(App.rerender, 60);
      },
    });
  }

  function deleteClass(classroom) {
    const st = App.db.one('SELECT COUNT(*) AS c FROM students WHERE class_id = ?', [classroom.id]);
    UI.confirm({
      title: 'حذف کلاس',
      message: `کلاس «${classroom.name}» با ${U.toFa(st.c)} دانش‌آموز و همهٔ نمرات، حضور و غیاب و یادداشت‌های آن حذف می‌شود.`,
      confirmText: 'حذف کلاس',
    }).then((ok) => {
      if (!ok) return;
      App.db.run('DELETE FROM classrooms WHERE id = ?', [classroom.id]);
      UI.toast('کلاس حذف شد.', 'success');
      App.rerender();
    });
  }

  function defaultYear() {
    const y = Number(U.todayJalali().split('/')[0]) || 1404;
    return U.toFa(y) + '-' + U.toFa(y + 1);
  }

  /* --------------------------- student actions --------------------------- */
  function editStudent(classId, student) {
    const isNew = !student;
    const classes = App.db.all('SELECT c.id, c.name, s.name AS school_name FROM classrooms c JOIN schools s ON s.id = c.school_id');
    const m = UI.modal({
      title: isNew ? 'افزودن دانش‌آموز' : 'ویرایش دانش‌آموز',
      subtitle: isNew ? 'اطلاعات دانش‌آموز را وارد کنید' : `${student.first_name} ${student.last_name}`,
      icon: 'user-plus',
      body: `<form id="studentForm" class="form-grid">
        <div class="field span-2" style="align-items:center;flex-direction:row;gap:14px">
          <div id="studentPhotoPreview"></div>
          <div style="flex:1">
            <label>عکس دانش‌آموز <span class="hint">(اختیاری)</span></label>
            <div class="row mt-1" style="flex-wrap:wrap">
              <button type="button" class="btn btn-sm" id="pickPhoto">${icon('upload')} انتخاب عکس</button>
              <button type="button" class="btn btn-sm btn-ghost" id="removePhoto">حذف عکس</button>
              <input type="file" accept="image/*" id="photoInput" hidden>
            </div>
          </div>
        </div>
        <div class="field"><label>نام <span class="req">*</span></label><input class="input" name="first_name" required value="${U.attr(student ? student.first_name : '')}"></div>
        <div class="field"><label>نام خانوادگی <span class="req">*</span></label><input class="input" name="last_name" required value="${U.attr(student ? student.last_name : '')}"></div>
        <div class="field"><label>نام پدر</label><input class="input" name="father_name" value="${U.attr(student ? student.father_name : '')}"></div>
        <div class="field"><label>شمارهٔ تماس اولیا</label><input class="input" name="phone" type="tel" value="${U.attr(student ? student.phone : '')}" placeholder="۰۹۱۲..."></div>
        <div class="field"><label>کد ملی</label><input class="input" name="national_id" inputmode="numeric" value="${U.attr(student ? student.national_id : '')}" placeholder="۱۰ رقم"></div>
        <div class="field span-2"><label>کلاس</label><select class="select" name="class_id">${classes.map((c) => `<option value="${c.id}" ${String(c.id) === String(student ? student.class_id : classId) ? 'selected' : ''}>${U.esc(c.name)} — ${U.esc(c.school_name)}</option>`).join('')}</select></div>
      </form>`,
      footer: `<button class="btn" data-cancel>انصراف</button>
               <button class="btn btn-primary" data-save>${icon('check')} ${isNew ? 'افزودن دانش‌آموز' : 'ذخیره'}</button>`,
      onMount(body, close) {
        let photo = student ? (student.photo || '') : '';
        const preview = body.querySelector('#studentPhotoPreview');
        const input = body.querySelector('#photoInput');
        function renderPreview() {
          preview.innerHTML = UI.avatar((student ? student.first_name + ' ' + student.last_name : 'دانش‌آموز'), photo, 'lg');
        }
        renderPreview();
        body.querySelector('#pickPhoto').addEventListener('click', () => input.click());
        input.addEventListener('change', async () => {
          if (!input.files || !input.files[0]) return;
          try { photo = await U.fileToDataURL(input.files[0], 220); renderPreview(); }
          catch (e) { UI.toast('خواندن تصویر ممکن نشد.', 'error'); }
        });
        body.querySelector('#removePhoto').addEventListener('click', () => { photo = ''; renderPreview(); });
        function save() {
          const f = body.querySelector('#studentForm');
          const firstName = f.querySelector('[name=first_name]').value.trim();
          const lastName = f.querySelector('[name=last_name]').value.trim();
          if (!firstName || !lastName) { UI.toast('نام و نام خانوادگی الزامی است.', 'warning'); return; }
          const vals = [firstName, lastName, f.querySelector('[name=father_name]').value.trim(), f.querySelector('[name=phone]').value.trim(), f.querySelector('[name=national_id]').value.trim(), photo, Number(f.querySelector('[name=class_id]').value)];
          if (isNew) {
            App.db.insert('INSERT INTO students(class_id, first_name, last_name, father_name, phone, national_id, photo, created_at) VALUES(?,?,?,?,?,?,?,?)',
              [vals[6], vals[0], vals[1], vals[2], vals[3], vals[4], vals[5], Date.now()]);
            UI.toast('دانش‌آموز اضافه شد.', 'success');
          } else {
            App.db.run('UPDATE students SET class_id=?, first_name=?, last_name=?, father_name=?, phone=?, national_id=?, photo=? WHERE id=?',
              [vals[6], vals[0], vals[1], vals[2], vals[3], vals[4], vals[5], student.id]);
            UI.toast('اطلاعات دانش‌آموز ذخیره شد.', 'success');
          }
          close();
          setTimeout(App.rerender, 60);
        }
        body.querySelector('[data-save]').addEventListener('click', save);
        body.querySelector('[data-cancel]').addEventListener('click', () => close());
      },
    });
  }

  function deleteStudent(student) {
    UI.confirm({
      title: 'حذف دانش‌آموز',
      message: `تمام اطلاعات «${student.first_name} ${student.last_name}» شامل نمرات، حضور و غیاب و موارد انضباطی حذف می‌شود.`,
      confirmText: 'حذف دانش‌آموز',
    }).then((ok) => {
      if (!ok) return;
      App.db.run('DELETE FROM students WHERE id = ?', [student.id]);
      UI.toast('دانش‌آموز حذف شد.', 'success');
      App.rerender();
    });
  }

  App.actions = { editSchool, deleteSchool, editClass, deleteClass, editStudent, deleteStudent, schoolRows, classRows, globalStats, defaultYear };

  /* ----------------------------- render --------------------------------- */
  views.schools = function (root) {
    const stats = globalStats();
    const schools = schoolRows();
    App.setCrumbs([{ label: 'مدرسه من' }]);
    document.title = 'معلم‌یار · مدرسه من';

    const today = U.todayJalaliFa();
    const weekday = U.jalaliWeekday();

    root.innerHTML = `<div class="page">
      <div class="hero">
        <div class="hero-inner">
          <div>
            <div class="chip" style="background:rgba(255,255,255,.15);border-color:rgba(255,255,255,.2);color:#fff;margin-bottom:10px">${icon('sun')} ${U.esc(weekday)} · ${U.esc(today)}</div>
            <h2>سلام ${U.esc(App.state.profile.name)}، روز خوبی داشته باشید 👋</h2>
            <p>کلاس‌هایتان را مدیریت کنید، حضور و غیاب بگیرید و نمرات را ثبت کنید. همه‌چیز آفلاین و روی همین دستگاه.</p>
          </div>
          <div class="hero-actions">
            <button class="btn btn-white" id="heroAddSchool">${icon('plus')} مدرسه جدید</button>
            <button class="btn" id="heroReports">${icon('chart')} گزارش‌ها</button>
          </div>
        </div>
        <div class="hero-stats">
          <div class="hero-stat"><strong>${U.toFa(stats.schools)}</strong><span>مدرسه</span></div>
          <div class="hero-stat"><strong>${U.toFa(stats.classes)}</strong><span>کلاس</span></div>
          <div class="hero-stat"><strong>${U.toFa(stats.students)}</strong><span>دانش‌آموز</span></div>
          <div class="hero-stat"><strong>${U.fmtScore(stats.avg)}</strong><span>میانگین کل (از ۲۰)</span></div>
        </div>
      </div>

      <div class="page-head" style="margin-bottom:16px">
        <div>
          <h1 class="page-title" style="font-size:20px">مدرسه‌های من</h1>
          <div class="page-sub">مدیریت مدارس، کلاس‌ها و دانش‌آموزان — نوبت هر مدرسه به‌صورت مستقل</div>
        </div>
        <div class="page-actions">
          <div class="search-box" style="width:220px">
            ${icon('search')}
            <input class="input" id="schoolFilter" placeholder="جست‌وجوی مدرسه…">
          </div>
          <button class="btn btn-primary" id="addSchool">${icon('plus')} افزودن مدرسه</button>
        </div>
      </div>

      <div class="school-list" id="schoolList">
        ${schools.length ? schools.map((s) => schoolCard(s)).join('') : emptySchools()}
      </div>
    </div>`;

    App.hydrateIcons(root);
    bindEvents(root, schools);
  };

  function emptySchools() {
    return `<div class="panel panel-pad">
      ${UI.emptyState({
        icon: 'school',
        title: 'هنوز مدرسه‌ای اضافه نکرده‌اید',
        text: 'برای شروع، اولین مدرسه و کلاس خود را بسازید. سپس می‌توانید دانش‌آموزان، حضور و غیاب، نمرات و گزارش‌ها را مدیریت کنید.',
        action: `<button class="btn btn-primary" id="emptyAddSchool">${icon('plus')} افزودن اولین مدرسه</button>`,
      })}
    </div>`;
  }

  function schoolCard(s) {
    const term = Number(s.term) === 2 ? 2 : 1;
    const classes = classRows(s.id, term);
    const totalAvg = s.exam_avg && s.activity_avg ? (Number(s.exam_avg) + Number(s.activity_avg)) / 2 : (Number(s.exam_avg) || Number(s.activity_avg) || 0);
    return `<section class="school-card" data-school-name="${U.attr(U.normalizeText(s.name + ' ' + s.level + ' ' + s.shift))}">
      <div class="school-head" style="--school-color:${U.attr(s.color || '#4f46e5')}">
        <div class="school-badge">${icon('school')}</div>
        <div class="school-info">
          <h2>${U.esc(s.name)}</h2>
          <div class="school-meta">
            ${s.level ? `<span class="chip">${U.esc(s.level)}</span>` : ''}
            ${s.gender ? `<span class="chip">${U.esc(s.gender)}</span>` : ''}
            ${s.shift ? `<span class="chip">${icon('clock')}${U.esc(s.shift)}</span>` : ''}
            ${s.academic_year ? `<span class="chip">${U.esc(s.academic_year)}</span>` : ''}
            <span class="chip">${icon('users')}${U.toFa(s.class_count)} کلاس · ${U.toFa(s.student_count)} دانش‌آموز</span>
            <span class="chip">${icon('chart')}میانگین ${U.fmtScore(totalAvg)}</span>
          </div>
        </div>
        <div class="school-term" data-school-term="${s.id}" title="نوبت آموزشی این مدرسه">
          <button data-st="${s.id}" data-term="1" class="${term === 1 ? 'active' : ''}">نوبت اول</button>
          <button data-st="${s.id}" data-term="2" class="${term === 2 ? 'active' : ''}">نوبت دوم</button>
        </div>
        <div class="school-actions">
          <button class="icon-btn" data-school-edit="${s.id}" title="ویرایش مدرسه">${icon('edit')}</button>
          <button class="icon-btn" data-school-more="${s.id}" title="گزینه‌های بیشتر">${icon('more-vertical')}</button>
        </div>
      </div>
      <div class="class-strip">
        ${classes.map((c) => classTile(c)).join('')}
        <button class="class-tile add-tile" data-add-class="${s.id}">
          ${icon('plus')}<span>افزودن کلاس به این مدرسه</span>
        </button>
      </div>
    </section>`;
  }

  function classTile(c) {
    const exam = Number(c.exam_avg) || 0;
    const act = Number(c.activity_avg) || 0;
    const total = exam && act ? (exam + act) / 2 : exam || act;
    const tone = total >= 15 ? 'good' : total >= 10 ? 'warn' : total > 0 ? 'bad' : '';
    return `<div class="class-tile" data-class-open="${c.id}" role="button" tabindex="0">
      <div class="class-tile-head">
        <div>
          <div class="class-tile-title">${U.esc(c.name)}</div>
          <div class="class-tile-sub">${U.esc(c.subject || 'بدون درس')}${c.grade ? ' · پایه ' + U.esc(c.grade) : ''}</div>
        </div>
        <button class="icon-btn" style="width:28px;height:28px;border-radius:8px" data-class-menu="${c.id}" data-school="${c.school_id}" title="گزینه‌ها">${icon('more-vertical')}</button>
      </div>
      <div class="class-metrics">
        <div class="class-metric"><strong>${U.toFa(c.student_count)}</strong><span>دانش‌آموز</span></div>
        <div class="class-metric ${exam >= 15 ? 'good' : exam >= 10 ? 'warn' : exam ? 'bad' : ''}"><strong>${exam ? U.fmtScore(exam) : '—'}</strong><span>آزمون</span></div>
        <div class="class-metric ${act >= 15 ? 'good' : act >= 10 ? 'warn' : act ? 'bad' : ''}"><strong>${act ? U.fmtScore(act) : '—'}</strong><span>فعالیت</span></div>
      </div>
    </div>`;
  }

  function bindEvents(root, schools) {
    const add = () => App.actions.editSchool(null);
    ['addSchool', 'heroAddSchool', 'emptyAddSchool'].forEach((id) => {
      const el = root.querySelector('#' + id);
      if (el) el.addEventListener('click', add);
    });
    root.querySelector('#heroReports')?.addEventListener('click', () => App.go('/reports'));

    const filter = root.querySelector('#schoolFilter');
    if (filter) {
      filter.addEventListener('input', () => {
        const q = U.normalizeText(filter.value);
        root.querySelectorAll('[data-school-name]').forEach((el) => {
          el.style.display = !q || el.getAttribute('data-school-name').includes(q) ? '' : 'none';
        });
      });
    }

    root.querySelectorAll('[data-school-edit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const s = App.db.one('SELECT * FROM schools WHERE id = ?', [Number(btn.getAttribute('data-school-edit'))]);
        if (s) App.actions.editSchool(s);
      });
    });
    root.querySelectorAll('[data-school-more]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = Number(btn.getAttribute('data-school-more'));
        const s = App.db.one('SELECT * FROM schools WHERE id = ?', [id]);
        if (!s) return;
        UI.popover(btn, [
          { label: 'افزودن کلاس', icon: 'plus', onClick: () => App.actions.editClass(id, null) },
          { label: 'ویرایش مدرسه', icon: 'edit', onClick: () => App.actions.editSchool(s) },
          { divider: true },
          { label: 'حذف مدرسه', icon: 'trash', danger: true, onClick: () => App.actions.deleteSchool(s) },
        ], { head: `<strong>${U.esc(s.name)}</strong><small>${U.toFa(s.student_count || 0)} دانش‌آموز</small>` });
      });
    });
    root.querySelectorAll('[data-add-class]').forEach((btn) => {
      btn.addEventListener('click', () => App.actions.editClass(Number(btn.getAttribute('data-add-class')), null));
    });
    root.querySelectorAll('[data-class-open]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-class-menu]')) return;
        App.go('/class/' + el.getAttribute('data-class-open'));
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); App.go('/class/' + el.getAttribute('data-class-open')); }
      });
    });
    root.querySelectorAll('[data-class-menu]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = Number(btn.getAttribute('data-class-menu'));
        const c = App.db.one('SELECT * FROM classrooms WHERE id = ?', [id]);
        if (!c) return;
        UI.popover(btn, [
          { label: 'باز کردن کلاس', icon: 'arrow-left', onClick: () => App.go('/class/' + id) },
          { label: 'ویرایش کلاس', icon: 'edit', onClick: () => App.actions.editClass(c.school_id, c) },
          { label: 'کارنامه و گزارش', icon: 'chart', onClick: () => App.go('/reports?class=' + id) },
          { divider: true },
          { label: 'حذف کلاس', icon: 'trash', danger: true, onClick: () => App.actions.deleteClass(c) },
        ], { head: `<strong>${U.esc(c.name)}</strong><small>${U.esc(c.subject)}</small>` });
      });
    });
    root.querySelectorAll('[data-school-term] button').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const schoolId = Number(btn.getAttribute('data-st'));
        const t = Number(btn.getAttribute('data-term'));
        App.updateTermState(t, { schoolId });
      });
    });
  }
})();
