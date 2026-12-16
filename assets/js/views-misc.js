/* ==========================================================================
   Views: weekly schedule, lesson plans, settings
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const UI = App.ui;
  const icon = App.icon;
  const views = App.views;

  const DAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

  function allClasses() {
    return App.db.all(`SELECT c.*, s.name AS school_name FROM classrooms c
      JOIN schools s ON s.id = c.school_id ORDER BY s.name, c.name`);
  }

  /* =============================== schedule ============================== */
  views.schedule = function (root) {
    App.setCrumbs([{ label: 'برنامه هفتگی' }]);
    document.title = 'معلم‌یار · برنامه هفتگی';

    const items = App.db.all('SELECT * FROM weekly_schedules ORDER BY day_of_week, period_number');
    const maxPeriod = Math.max(6, ...items.map((i) => Number(i.period_number) || 1));
    const periods = [];
    for (let p = 1; p <= maxPeriod; p++) {
      const sample = items.find((i) => Number(i.period_number) === p && (i.start_time || i.period_title));
      periods.push({
        number: p,
        title: (sample && sample.period_title) || 'زنگ ' + U.toFa(p),
        start: (sample && sample.start_time) || '',
        end: (sample && sample.end_time) || '',
      });
    }
    const byKey = {};
    items.forEach((i) => { byKey[i.day_of_week + ':' + i.period_number] = i; });
    const weekdayName = U.jalaliWeekday();
    const todayIndex = Math.max(0, DAYS.findIndex((d) => d === weekdayName));

    const cell = (day, p) => {
      const it = byKey[day + ':' + p.number];
      if (it) {
        return `<button class="schedule-cell filled" data-edit="${it.id}" style="${it.color ? 'border-color:' + it.color + '55;' : ''}">
          <strong style="${it.color ? 'color:' + it.color : ''}">${U.esc(it.class_name || it.subject || 'برنامه')}</strong>
          ${it.subject ? `<span>${U.esc(it.subject)}</span>` : ''}
          ${it.room_name ? `<span>${icon('map-pin')} ${U.esc(it.room_name)}</span>` : ''}
          ${it.start_time ? `<span class="time">${U.esc(it.start_time)}${it.end_time ? ' - ' + U.esc(it.end_time) : ''}</span>` : ''}
        </button>`;
      }
      return `<button class="schedule-cell" data-add="${day}:${p.number}" title="افزودن برنامه">
        <span class="plus">${icon('plus')}</span>
      </button>`;
    };

    root.innerHTML = `<div class="page">
      ${UI.pageHead({
        eyebrow: 'برنامهٔ هفته',
        eyebrowIcon: 'calendar-days',
        title: 'برنامه هفتگی',
        subtitle: 'زنگ‌های هفته را بچینید؛ هر خانه را برای ثبت یا ویرایش کلیک کنید.',
        actions: `<button class="btn btn-sm" id="schPrint">${icon('printer')} چاپ برنامه</button>
          <button class="btn btn-primary btn-sm" id="schAdd">${icon('plus')} افزودن زنگ</button>`,
      })}
      <div class="panel">
        <div class="panel-head">
          <h2>${icon('grid')} جدول هفته</h2>
          <span class="chip">${U.toFa(items.length)} زنگ ثبت‌شده</span>
        </div>
        <div class="panel-body schedule-wrap">
          <table class="schedule-table">
            <thead><tr>
              <th style="width:86px">زنگ</th>
              ${DAYS.map((d, i) => `<th style="${i === todayIndex ? 'color:var(--primary-ink)' : ''}">${d}${i === todayIndex ? ' · امروز' : ''}</th>`).join('')}
            </tr></thead>
            <tbody>
              ${periods.map((p) => `<tr>
                <td><div style="text-align:center;padding:6px 2px">
                  <div style="font-size:10.5px;font-weight:700">${U.esc(p.title)}</div>
                  ${p.start ? `<div style="font-size:9px;color:var(--faint);direction:ltr">${U.esc(p.start)}${p.end ? '-' + U.esc(p.end) : ''}</div>` : ''}
                </div></td>
                ${DAYS.map((d, i) => `<td>${cell(i, p)}</td>`).join('')}
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <div class="info-box mt-2">${icon('info')}<div>برای جابه‌جایی یا تغییر هر زنگ، روی آن کلیک کنید. برنامه به‌صورت خودکار ذخیره می‌شود و در جست‌وجو و پشتیبان نیز قرار می‌گیرد.</div></div>
    </div>`;

    root.querySelector('#schAdd').addEventListener('click', () => scheduleForm(null, {}));
    root.querySelectorAll('[data-add]').forEach((btn) => btn.addEventListener('click', () => {
      const [d, p] = btn.getAttribute('data-add').split(':').map(Number);
      scheduleForm(null, { day_of_week: d, period_number: p });
    }));
    root.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => {
      const it = items.find((x) => x.id === Number(btn.getAttribute('data-edit')));
      if (it) scheduleForm(it, it);
    }));
    root.querySelector('#schPrint').addEventListener('click', () => printSchedule(items, periods));
  };

  function scheduleForm(item, preset) {
    const isNew = !item;
    const classes = allClasses();
    const v = Object.assign({}, preset || {});
    const classOptions = [{ value: '', label: '— بدون کلاس مشخص —' }].concat(
      classes.map((c) => ({ value: c.id, label: c.name + ' — ' + c.school_name }))
    );
    UI.formModal({
      title: isNew ? 'افزودن زنگ برنامه' : 'ویرایش زنگ برنامه',
      icon: 'calendar-days',
      size: 'lg',
      values: {
        day_of_week: v.day_of_week != null ? v.day_of_week : 0,
        period_number: v.period_number || 1,
        period_title: v.period_title || '',
        start_time: v.start_time || '',
        end_time: v.end_time || '',
        class_id: v.class_id || '',
        class_name: v.class_name || '',
        subject: v.subject || '',
        school_name: v.school_name || '',
        room_name: v.room_name || '',
        color: v.color || '',
        note: v.note || '',
      },
      fields: [
        { name: 'day_of_week', label: 'روز هفته', type: 'select', options: DAYS.map((d, i) => ({ value: i, label: d })), required: true },
        { name: 'period_number', label: 'شمارهٔ زنگ', type: 'number', min: 1, max: 20, required: true },
        { name: 'period_title', label: 'عنوان زنگ', placeholder: 'مثلاً زنگ اول' },
        { name: 'start_time', label: 'ساعت شروع', placeholder: '۰۷:۳۰' },
        { name: 'end_time', label: 'ساعت پایان', placeholder: '۰۸:۱۵' },
        { name: 'class_id', label: 'کلاس', type: 'select', options: classOptions },
        { name: 'class_name', label: 'نام نمایشی کلاس', placeholder: 'اگر کلاس ثبت نشده، نام را بنویسید' },
        { name: 'subject', label: 'درس', placeholder: 'مثلاً ریاضی' },
        { name: 'school_name', label: 'مدرسه', placeholder: 'نام مدرسه' },
        { name: 'room_name', label: 'کلاس / اتاق', placeholder: 'مثلاً کلاس ۱۰۲' },
        { name: 'color', label: 'رنگ زنگ', type: 'color' },
        { name: 'note', label: 'یادداشت', type: 'textarea', rows: 2, span: 2 },
      ],
      extraFooter: isNew ? '' : `<button type="button" class="btn btn-danger" data-schedule-delete style="margin-inline-end:auto">${icon('trash')} حذف زنگ</button>`,
      saveText: isNew ? 'افزودن به برنامه' : 'ذخیره',
      onSubmit(data) {
        let className = data.class_name.trim();
        if (data.class_id) {
          const c = classes.find((x) => String(x.id) === String(data.class_id));
          if (c) className = c.name;
        }
        const payload = [
          Number(data.day_of_week), U.num(data.period_number, 1) || 1, data.period_title.trim(),
          data.start_time.trim(), data.end_time.trim(),
          data.class_id ? Number(data.class_id) : null, className, data.subject.trim(),
          data.school_name.trim(), data.room_name.trim(), data.note.trim(), data.color || '',
        ];
        if (isNew) {
          App.db.insert(`INSERT INTO weekly_schedules(day_of_week, period_number, period_title, start_time, end_time,
            class_id, class_name, subject, school_name, room_name, note, color) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, payload);
          UI.toast('زنگ به برنامه اضافه شد.', 'success');
        } else {
          App.db.run(`UPDATE weekly_schedules SET day_of_week=?, period_number=?, period_title=?, start_time=?, end_time=?,
            class_id=?, class_name=?, subject=?, school_name=?, room_name=?, note=?, color=? WHERE id=?`, [...payload, item.id]);
          UI.toast('برنامه به‌روزرسانی شد.', 'success');
        }
        setTimeout(App.rerender, 60);
      },
      onMount(bodyEl, close) {
        const del = bodyEl.closest('.modal').querySelector('[data-schedule-delete]');
        if (!del) return;
        del.addEventListener('click', () => {
          UI.confirm({ title: 'حذف زنگ برنامه', message: 'این زنگ از برنامهٔ هفتگی حذف شود؟', confirmText: 'حذف زنگ' }).then((ok) => {
            if (!ok) return;
            App.db.run('DELETE FROM weekly_schedules WHERE id = ?', [item.id]);
            close();
            UI.toast('زنگ از برنامه حذف شد.', 'success');
            App.rerender();
          });
        });
      },
    });
  }

  function printSchedule(items, periods) {
    if (!items.length) { UI.toast('برنامه‌ای برای چاپ وجود ندارد.', 'warning'); return; }
    const byKey = {};
    items.forEach((i) => { byKey[i.day_of_week + ':' + i.period_number] = i; });
    const html = `<div class="report-paper">
      <div class="rp-head">
        <div><div style="font-size:10px;letter-spacing:.14em;color:#64748b">معلم‌یار · برنامهٔ هفتگی</div><h2>برنامه هفتگی کلاس‌ها</h2></div>
        <div style="text-align:end;font-size:10.5px;color:#475569;line-height:1.9">
          <div>${U.esc(App.state.profile.org || '')}</div><div>${U.esc(App.state.profile.year || '')}</div>
        </div>
      </div>
      <div style="padding:14px 20px">
        <table style="font-size:10px">
          <thead><tr><th style="width:60px">زنگ</th>${DAYS.map((d) => `<th>${d}</th>`).join('')}</tr></thead>
          <tbody>${periods.map((p) => `<tr>
            <td><b>${U.esc(p.title)}</b>${p.start ? `<div style="font-size:8px;color:#64748b">${U.esc(p.start)}</div>` : ''}</td>
            ${DAYS.map((d, i) => {
              const it = byKey[i + ':' + p.number];
              return `<td style="text-align:center;height:44px">${it ? `<b>${U.esc(it.subject || it.class_name || '—')}</b>${it.room_name ? `<div style="font-size:8px;color:#64748b">${U.esc(it.room_name)}</div>` : ''}` : ''}</td>`;
            }).join('')}
          </tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="rp-foot"><span>برنامهٔ هفتگی — معلم‌یار</span><span>تاریخ چاپ: ${U.todayJalaliFa()}</span></div>
    </div>`;
    UI.printHTML(html);
  }

  /* =============================== plans ================================= */
  views.plans = function (root, r) {
    App.setCrumbs([{ label: 'طرح درس' }]);
    document.title = 'معلم‌یار · طرح درس';
    const plans = App.db.all('SELECT * FROM lesson_plans ORDER BY created_at DESC');
    const openId = Number(r.params.get('open')) || 0;

    root.innerHTML = `<div class="page">
      ${UI.pageHead({
        eyebrow: 'برنامه‌ریزی آموزشی',
        eyebrowIcon: 'notebook',
        title: 'طرح درس',
        subtitle: 'طرح‌های درس استاندارد بسازید، ویرایش کنید و نسخهٔ چاپی بگیرید.',
        actions: `<button class="btn btn-primary btn-sm" id="newPlan">${icon('plus')} طرح درس جدید</button>`,
      })}
      <div id="plansBody"></div>
    </div>`;

    const body = root.querySelector('#plansBody');
    root.querySelector('#newPlan').addEventListener('click', () => planForm(null));

    if (!plans.length) {
      body.innerHTML = `<div class="panel panel-pad">${UI.emptyState({
        icon: 'notebook', title: 'هنوز طرح درسی نساخته‌اید',
        text: 'یک طرح درس شامل هدف کلی، اهداف جزئی، روش تدریس، فرایند آموزش و ارزشیابی است.',
        action: `<button class="btn btn-primary" id="emptyNewPlan">${icon('plus')} ساخت اولین طرح درس</button>`,
      })}</div>`;
      body.querySelector('#emptyNewPlan').addEventListener('click', () => planForm(null));
      return;
    }

    body.innerHTML = `<div class="grid-2">${plans.map((p) => `<div class="plan-card">
      <span class="row-icon violet">${icon('notebook')}</span>
      <div class="p-main">
        <h2>${U.esc(p.title)}</h2>
        <div class="p-sub">
          ${p.subject ? `<span>${U.esc(p.subject)}</span>` : ''}
          ${p.grade ? `<span>${U.esc(p.grade)}</span>` : ''}
          ${p.topic ? `<span>${U.esc(p.topic).slice(0, 70)}</span>` : ''}
          ${p.date ? `<span>${U.esc(p.date)}</span>` : ''}
        </div>
      </div>
      <div class="row" style="gap:5px">
        <button class="icon-btn" data-plan-print="${p.id}" title="چاپ">${icon('printer')}</button>
        <button class="icon-btn" data-plan-edit="${p.id}" title="ویرایش">${icon('edit')}</button>
        <button class="icon-btn" data-plan-menu="${p.id}" title="بیشتر">${icon('more-vertical')}</button>
      </div>
    </div>`).join('')}</div>`;

    body.querySelectorAll('[data-plan-print]').forEach((btn) => btn.addEventListener('click', () => {
      const p = plans.find((x) => x.id === Number(btn.getAttribute('data-plan-print')));
      if (p) printPlan(p);
    }));
    body.querySelectorAll('[data-plan-edit]').forEach((btn) => btn.addEventListener('click', () => {
      const p = plans.find((x) => x.id === Number(btn.getAttribute('data-plan-edit')));
      if (p) planForm(p);
    }));
    body.querySelectorAll('[data-plan-menu]').forEach((btn) => btn.addEventListener('click', () => {
      const p = plans.find((x) => x.id === Number(btn.getAttribute('data-plan-menu')));
      if (!p) return;
      UI.popover(btn, [
        { label: 'ویرایش طرح', icon: 'edit', onClick: () => planForm(p) },
        { label: 'چاپ طرح درس', icon: 'printer', onClick: () => printPlan(p) },
        { divider: true },
        { label: 'حذف طرح', icon: 'trash', danger: true, onClick: () => {
          UI.confirm({ title: 'حذف طرح درس', message: `طرح «${p.title}» حذف شود؟`, confirmText: 'حذف' }).then((ok) => {
            if (!ok) return;
            App.db.run('DELETE FROM lesson_plans WHERE id = ?', [p.id]);
            UI.toast('طرح درس حذف شد.', 'success');
            App.rerender();
          });
        } },
      ], { head: `<strong>${U.esc(p.title)}</strong><small>${U.esc(p.subject || '')}</small>` });
    }));

    if (openId) {
      const p = plans.find((x) => x.id === openId);
      if (p) setTimeout(() => planForm(p), 250);
    }
  };

  function planForm(plan) {
    const isNew = !plan;
    const classes = allClasses();
    const p = plan || {};
    const fields = [
      { name: 'title', label: 'عنوان طرح درس', required: true, span: 2, placeholder: 'مثلاً: مجموعه‌ها — ریاضی هفتم' },
      { name: 'subject', label: 'درس', placeholder: 'ریاضی' },
      { name: 'grade', label: 'پایه / مقطع', placeholder: 'هفتم' },
      { name: 'topic', label: 'موضوع درس', span: 2, placeholder: 'موضوع مشخص جلسه' },
      { name: 'duration', label: 'مدت جلسه', placeholder: '۴۵ دقیقه' },
      { name: 'student_count', label: 'تعداد دانش‌آموز', type: 'number', min: 0 },
      { name: 'school_name', label: 'مدرسه', placeholder: 'نام مدرسه' },
      { name: 'teacher_name', label: 'نام معلم', placeholder: 'نام و نام خانوادگی' },
      { name: 'date', label: 'تاریخ اجرا', placeholder: U.todayJalali() },
      { name: 'class_id', label: 'کلاس مرتبط (اختیاری)', type: 'select', options: [{ value: '', label: '— بدون کلاس —' }].concat(classes.map((c) => ({ value: c.id, label: c.name + ' — ' + c.school_name }))) },
      { name: 'general_objective', label: 'هدف کلی', type: 'textarea', rows: 2, span: 2 },
      { name: 'cognitive_objectives', label: 'اهداف شناختی', type: 'textarea', rows: 2, span: 2 },
      { name: 'psychomotor_objectives', label: 'اهداف مهارتی', type: 'textarea', rows: 2, span: 2 },
      { name: 'affective_objectives', label: 'اهداف نگرشی', type: 'textarea', rows: 2, span: 2 },
      { name: 'teaching_methods', label: 'روش‌های تدریس', type: 'textarea', rows: 2, span: 2 },
      { name: 'educational_tools', label: 'رسانه و ابزار آموزشی', type: 'textarea', rows: 2, span: 2 },
      { name: 'classroom_model', label: 'الگوی کلاس‌داری', placeholder: 'مثلاً: گروهی' },
      { name: 'introductory_activities', label: 'فعالیت‌های مقدماتی', type: 'textarea', rows: 2, span: 2 },
      { name: 'introductory_time', label: 'زمان مقدماتی', placeholder: '۵ دقیقه' },
      { name: 'diagnostic_evaluation', label: 'ارزشیابی تشخیصی', type: 'textarea', rows: 2, span: 2 },
      { name: 'diagnostic_time', label: 'زمان تشخیصی', placeholder: '۵ دقیقه' },
      { name: 'teaching_process', label: 'فرایند آموزش', type: 'textarea', rows: 3, span: 2 },
      { name: 'teaching_time', label: 'زمان آموزش', placeholder: '۲۰ دقیقه' },
      { name: 'formative_evaluation', label: 'ارزشیابی تکوینی', type: 'textarea', rows: 2, span: 2 },
      { name: 'formative_time', label: 'زمان تکوینی', placeholder: '۵ دقیقه' },
      { name: 'assignment_activities', label: 'فعالیت و تکلیف', type: 'textarea', rows: 2, span: 2 },
      { name: 'assignment_time', label: 'زمان تکلیف', placeholder: '۵ دقیقه' },
      { name: 'notes', label: 'یادداشت / منابع', type: 'textarea', rows: 2, span: 2 },
    ];

    const values = Object.assign({
      title: '', subject: '', grade: '', topic: '', duration: '۴۵ دقیقه',
      student_count: 0, school_name: App.state.profile.org || '', teacher_name: App.state.profile.name || '',
      date: U.todayJalali(), class_id: '',
    }, p);

    UI.formModal({
      title: isNew ? 'طرح درس جدید' : 'ویرایش طرح درس',
      icon: 'notebook',
      size: 'xl',
      values,
      fields,
      saveText: isNew ? 'ساخت طرح درس' : 'ذخیره',
      onSubmit(data) {
        const cols = [
          'title', 'subject', 'grade', 'topic', 'duration', 'school_name', 'teacher_name', 'date', 'student_count',
          'general_objective', 'cognitive_objectives', 'psychomotor_objectives', 'affective_objectives',
          'teaching_methods', 'educational_tools', 'classroom_model', 'introductory_activities', 'introductory_time',
          'diagnostic_evaluation', 'diagnostic_time', 'teaching_process', 'teaching_time', 'formative_evaluation',
          'formative_time', 'assignment_activities', 'assignment_time', 'notes',
        ];
        const vals = cols.map((c) => {
          if (c === 'student_count') return U.num(data[c], 0) || 0;
          return String(data[c] == null ? '' : data[c]).trim();
        });
        if (!vals[0]) { UI.toast('عنوان طرح درس را وارد کنید.', 'warning'); return false; }
        if (isNew) {
          App.db.insert(`INSERT INTO lesson_plans(${cols.join(',')}, created_at) VALUES(${cols.map(() => '?').join(',')}, ?)`,
            [...vals, Date.now()]);
          UI.toast('طرح درس ساخته شد.', 'success');
        } else {
          App.db.run(`UPDATE lesson_plans SET ${cols.map((c) => c + '=?').join(',')} WHERE id=?`, [...vals, plan.id]);
          UI.toast('طرح درس ذخیره شد.', 'success');
        }
        setTimeout(App.rerender, 60);
      },
    });
  }

  function printPlan(p) {
    const row = (label, value) => `<tr><th style="width:120px">${U.esc(label)}</th><td>${U.esc(value || '—')}</td></tr>`;
    const html = `<div class="report-paper">
      <div class="rp-head">
        <div><div style="font-size:10px;letter-spacing:.14em;color:#64748b">${U.esc(p.school_name || App.state.profile.org || 'معلم‌یار')}</div><h2>${U.esc(p.title)}</h2></div>
        <div style="text-align:end;font-size:10.5px;color:#475569;line-height:1.9">
          <div>معلم: ${U.esc(p.teacher_name || App.state.profile.name || '—')}</div>
          <div>تاریخ: ${U.esc(p.date || U.todayJalaliFa())}</div>
        </div>
      </div>
      <div class="rp-meta">
        <span>درس: <b>${U.esc(p.subject || '—')}</b></span>
        <span>پایه: <b>${U.esc(p.grade || '—')}</b></span>
        <span>موضوع: <b>${U.esc(p.topic || '—')}</b></span>
        <span>مدت: <b>${U.esc(p.duration || '—')}</b></span>
        <span>دانش‌آموز: <b>${U.toFa(p.student_count || 0)} نفر</b></span>
      </div>
      <div style="padding:14px 20px">
        <table>
          ${row('هدف کلی', p.general_objective)}
          ${row('اهداف شناختی', p.cognitive_objectives)}
          ${row('اهداف مهارتی', p.psychomotor_objectives)}
          ${row('اهداف نگرشی', p.affective_objectives)}
          ${row('روش‌های تدریس', p.teaching_methods)}
          ${row('رسانه و ابزار', p.educational_tools)}
          ${row('الگوی کلاس‌داری', p.classroom_model)}
        </table>
        <div style="font-size:11px;font-weight:800;margin:16px 0 7px">مراحل اجرای درس</div>
        <table>
          <thead><tr><th style="width:120px">مرحله</th><th>شرح فعالیت</th><th style="width:76px">زمان</th></tr></thead>
          <tbody>
            <tr><td>مقدماتی</td><td>${U.esc(p.introductory_activities || '—')}</td><td>${U.esc(p.introductory_time || '—')}</td></tr>
            <tr><td>ارزشیابی تشخیصی</td><td>${U.esc(p.diagnostic_evaluation || '—')}</td><td>${U.esc(p.diagnostic_time || '—')}</td></tr>
            <tr><td>فرایند آموزش</td><td>${U.esc(p.teaching_process || '—')}</td><td>${U.esc(p.teaching_time || '—')}</td></tr>
            <tr><td>ارزشیابی تکوینی</td><td>${U.esc(p.formative_evaluation || '—')}</td><td>${U.esc(p.formative_time || '—')}</td></tr>
            <tr><td>تکلیف</td><td>${U.esc(p.assignment_activities || '—')}</td><td>${U.esc(p.assignment_time || '—')}</td></tr>
          </tbody>
        </table>
        ${p.notes ? `<div style="margin-top:12px;padding:10px 12px;border:1px dashed #cbd5e1;border-radius:10px;font-size:10.5px;line-height:1.9"><b>یادداشت:</b> ${U.esc(p.notes)}</div>` : ''}
        <div style="display:flex;justify-content:space-between;margin:24px 0 8px;font-size:10px;color:#64748b">
          <span>امضای معلم: ..............................</span>
          <span>امضای مدیر: ..............................</span>
        </div>
      </div>
      <div class="rp-foot"><span>طرح درس — معلم‌یار</span><span>تاریخ چاپ: ${U.todayJalaliFa()}</span></div>
    </div>`;
    UI.printHTML(html);
  }

  /* ============================== settings =============================== */
  const TABS = [
    { key: 'profile', label: 'پروفایل معلم', icon: 'user' },
    { key: 'appearance', label: 'ظاهر و پوسته', icon: 'sparkles' },
    { key: 'data', label: 'داده و پشتیبان', icon: 'database' },
    { key: 'about', label: 'دربارهٔ برنامه', icon: 'info' },
  ];

  views.settings = function (root, r) {
    App.setCrumbs([{ label: 'تنظیمات و پشتیبان' }]);
    document.title = 'معلم‌یار · تنظیمات';
    const tab = TABS.some((t) => t.key === r.params.get('tab')) ? r.params.get('tab') : 'profile';

    root.innerHTML = `<div class="page">
      ${UI.pageHead({
        eyebrow: 'مدیریت برنامه',
        eyebrowIcon: 'settings',
        title: 'تنظیمات',
        subtitle: 'پروفایل، ظاهر، داده‌ها و اطلاعات نسخه را از این‌جا مدیریت کنید.',
      })}
      <div class="settings-layout">
        <div class="settings-nav">
          ${TABS.map((t) => `<button data-stab="${t.key}" class="${tab === t.key ? 'active' : ''}">${icon(t.icon)} ${U.esc(t.label)}</button>`).join('')}
        </div>
        <div class="settings-pane" id="settingsPane"></div>
      </div>
    </div>`;

    root.querySelectorAll('[data-stab]').forEach((btn) => btn.addEventListener('click', () => App.go('/settings?tab=' + btn.getAttribute('data-stab'))));
    const pane = root.querySelector('#settingsPane');
    if (tab === 'appearance') renderAppearance(pane);
    else if (tab === 'data') renderData(pane);
    else if (tab === 'about') renderAbout(pane);
    else renderProfile(pane);
  };

  function panel(title, iconName, inner, actions) {
    return `<div class="panel">
      <div class="panel-head"><h2>${icon(iconName)} ${U.esc(title)}</h2>${actions || ''}</div>
      <div class="panel-body">${inner}</div>
    </div>`;
  }

  function renderProfile(pane) {
    const p = App.state.profile;
    pane.innerHTML = panel('پروفایل معلم', 'user', `
      <form id="profileForm" class="form-grid">
        <div class="field"><label for="profileName">نام و نام خانوادگی</label><input class="input" id="profileName" name="name" value="${U.attr(p.name || '')}" placeholder="مثلاً مریم احمدی"></div>
        <div class="field"><label for="profileOrg">مدرسه / سازمان</label><input class="input" id="profileOrg" name="org" value="${U.attr(p.org || '')}" placeholder="نام مدرسه"></div>
        <div class="field"><label for="profileYear">سال تحصیلی</label><input class="input" id="profileYear" name="year" value="${U.attr(p.year || '')}" placeholder="۱۴۰۴-۱۴۰۵"></div>
        <div class="field"><label for="profileTerm">نوبت فعال پیش‌فرض</label>
          <select class="select" id="profileTerm" name="term">
            <option value="1" ${App.state.term === 1 ? 'selected' : ''}>نوبت اول</option>
            <option value="2" ${App.state.term === 2 ? 'selected' : ''}>نوبت دوم</option>
          </select>
        </div>
        <div class="field span-2"><button class="btn btn-primary" id="saveProfile" type="button">${icon('save')} ذخیرهٔ پروفایل</button></div>
      </form>`) +
      `<div class="mt-2">${panel('راهنمای سریع', 'zap', `
        <div class="kv">
          <div class="kv-item"><span>جست‌وجوی سریع</span><strong>Ctrl + K</strong></div>
          <div class="kv-item"><span>بستن پنجره</span><strong>Esc</strong></div>
          <div class="kv-item"><span>ذخیره‌سازی</span><strong>خودکار</strong></div>
          <div class="kv-item"><span>اجرای برنامه</span><strong>start.bat</strong></div>
        </div>`)}</div>`;

    pane.querySelector('#saveProfile').addEventListener('click', () => {
      const form = pane.querySelector('#profileForm');
      const name = form.querySelector('[name=name]').value.trim() || 'معلم';
      const org = form.querySelector('[name=org]').value.trim() || 'معلم‌یار';
      const year = form.querySelector('[name=year]').value.trim();
      const term = Number(form.querySelector('[name=term]').value) === 2 ? 2 : 1;
      App.db.tx(() => {
        App.db.setSetting('profile_name', name);
        App.db.setSetting('profile_org', org);
        App.db.setSetting('profile_year', year);
        App.db.setSetting('active_term', String(term));
      });
      App.state.profile = { name, org, year };
      App.state.term = term;
      App.updateChrome();
      App.updateTermUI();
      UI.toast('پروفایل ذخیره شد.', 'success');
    });
  }

  const PALETTES = [
    { key: 'ocean', label: 'اقیانوس', colors: ['#4f46e5', '#06b6d4', '#111827'] },
    { key: 'emerald', label: 'زمرد', colors: ['#059669', '#14b8a6', '#064e3b'] },
    { key: 'violet', label: 'بنفش', colors: ['#7c3aed', '#d946ef', '#3b0764'] },
    { key: 'sunset', label: 'غروب', colors: ['#ea580c', '#f59e0b', '#451a03'] },
    { key: 'rose', label: 'رز', colors: ['#e11d48', '#f43f5e', '#4c0519'] },
    { key: 'slate', label: 'سنگ', colors: ['#475569', '#0ea5e9', '#1e293b'] },
  ];

  function renderAppearance(pane) {
    const theme = App.state.theme || 'light';
    const palette = App.state.palette || 'ocean';
    pane.innerHTML = panel('حالت نمایش', 'sun', `
      <div class="row wrap">
        <button class="btn ${theme === 'light' ? 'btn-primary' : ''}" data-theme-opt="light">${icon('sun')} روشن</button>
        <button class="btn ${theme === 'dark' ? 'btn-primary' : ''}" data-theme-opt="dark">${icon('moon')} تیره</button>
        <span class="text-xs muted" style="margin-inline-start:auto">تغییرات فوراً اعمال و ذخیره می‌شوند.</span>
      </div>`) +
      `<div class="mt-2">${panel('پوستهٔ رنگی', 'sparkles', `
        <div class="palette-grid">
          ${PALETTES.map((pl) => `<button class="palette-opt ${palette === pl.key ? 'active' : ''}" data-palette-opt="${pl.key}">
            <div class="palette-swatch">${pl.colors.map((c) => `<span style="background:${c}"></span>`).join('')}</div>
            <small>${U.esc(pl.label)}</small>
          </button>`).join('')}
        </div>`)}</div>` +
      `<div class="mt-2">${panel('نوبت فعال', 'calendar', `
        <div class="row wrap">
          <button class="btn ${App.state.term === 1 ? 'btn-primary' : ''}" data-set-term="1">نوبت اول</button>
          <button class="btn ${App.state.term === 2 ? 'btn-primary' : ''}" data-set-term="2">نوبت دوم</button>
          <span class="text-xs muted" style="margin-inline-start:auto">گزارش‌ها و کارنامه‌ها بر اساس نوبت انتخاب‌شده ساخته می‌شوند.</span>
        </div>`)}</div>`;

    pane.querySelectorAll('[data-theme-opt]').forEach((btn) => btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-theme-opt');
      App.state.theme = next;
      App.applyTheme(next, App.state.palette);
      try { App.db.setSetting('theme', next); } catch (e) {}
      renderAppearance(pane);
      UI.toast(next === 'dark' ? 'حالت تیره فعال شد.' : 'حالت روشن فعال شد.', 'info', 1600);
    }));
    pane.querySelectorAll('[data-palette-opt]').forEach((btn) => btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-palette-opt');
      App.state.palette = next;
      App.applyTheme(App.state.theme, next);
      try { App.db.setSetting('palette', next); } catch (e) {}
      renderAppearance(pane);
      UI.toast('پوستهٔ رنگی تغییر کرد.', 'success', 1600);
    }));
    pane.querySelectorAll('[data-set-term]').forEach((btn) => btn.addEventListener('click', () => {
      App.updateTermState(Number(btn.getAttribute('data-set-term')), { render: false });
      renderAppearance(pane);
      UI.toast('نوبت فعال تغییر کرد.', 'success', 1600);
    }));
  }

  function renderData(pane) {
    const stats = App.db.one(`SELECT
      (SELECT COUNT(*) FROM schools) AS schools,
      (SELECT COUNT(*) FROM classrooms) AS classes,
      (SELECT COUNT(*) FROM students) AS students,
      (SELECT COUNT(*) FROM exams) AS exams,
      (SELECT COUNT(*) FROM activities) AS activities,
      (SELECT COUNT(*) FROM attendance_sessions) AS sessions,
      (SELECT COUNT(*) FROM lesson_plans) AS plans`) || {};
    pane.innerHTML = panel('آمار پایگاه داده', 'database', `
      <div class="kv">
        <div class="kv-item"><span>مدارس</span><strong>${U.toFa(stats.schools || 0)}</strong></div>
        <div class="kv-item"><span>کلاس‌ها</span><strong>${U.toFa(stats.classes || 0)}</strong></div>
        <div class="kv-item"><span>دانش‌آموزان</span><strong>${U.toFa(stats.students || 0)}</strong></div>
        <div class="kv-item"><span>آزمون‌ها</span><strong>${U.toFa(stats.exams || 0)}</strong></div>
        <div class="kv-item"><span>فعالیت‌ها</span><strong>${U.toFa(stats.activities || 0)}</strong></div>
        <div class="kv-item"><span>جلسات حضور</span><strong>${U.toFa(stats.sessions || 0)}</strong></div>
        <div class="kv-item"><span>طرح درس</span><strong>${U.toFa(stats.plans || 0)}</strong></div>
        <div class="kv-item"><span>حجم فایل</span><strong id="dbSize">در حال محاسبه…</strong></div>
      </div>`) +
      `<div class="mt-2">${panel('پشتیبان‌گیری و بازیابی', 'archive', `
        <div class="form-grid">
          <div class="field span-2">
            <p class="text-sm" style="line-height:2;margin-bottom:10px">پایگاه دادهٔ برنامه یک فایل واقعی SQLite است که در مرورگر نگهداری می‌شود. برای انتقال یا نگهداری بلندمدت، نسخهٔ پشتیبان بگیرید.</p>
            <div class="row wrap">
              <button class="btn btn-primary" id="dataBackup">${icon('download')} دانلود فایل SQLite</button>
              <button class="btn" id="dataImport">${icon('upload')} بازیابی از فایل</button>
              <button class="btn btn-soft" id="dataStudentsCsv">${icon('file-down')} خروجی CSV دانش‌آموزان</button>
            </div>
          </div>
        </div>`)}</div>` +
      `<div class="mt-2">${panel('بازنشانی', 'refresh-cw', `
        <div class="warn-box" style="margin-bottom:12px">${icon('alert')}<div>بازنشانی، همهٔ داده‌های فعلی را حذف می‌کند. پیش از انجام، نسخهٔ پشتیبان تهیه کنید.</div></div>
        <div class="row wrap">
          <button class="btn" id="dataDemo">${icon('sparkles')} بازنشانی با داده نمونه</button>
          <button class="btn btn-danger" id="dataWipe">${icon('trash')} پاک‌کردن همهٔ داده‌ها</button>
          <button class="btn btn-ghost" id="dataOnboard" style="margin-inline-start:auto">${icon('log-in')} اجرای دوبارهٔ خوش‌آمدگویی</button>
        </div>`)}</div>`;

    App.db.exportBytes().then((bytes) => {
      const el = pane.querySelector('#dbSize');
      if (el) el.textContent = U.bytesToSize(bytes.length);
    }).catch(() => {});

    pane.querySelector('#dataBackup').addEventListener('click', App.backupNow);
    pane.querySelector('#dataImport').addEventListener('click', App.importBackup);
    pane.querySelector('#dataStudentsCsv').addEventListener('click', () => {
      const rows = App.db.all(`SELECT st.first_name, st.last_name, st.father_name, st.phone, st.national_id,
        c.name AS class_name, s.name AS school_name FROM students st
        JOIN classrooms c ON c.id = st.class_id JOIN schools s ON s.id = c.school_id ORDER BY s.name, c.name, st.last_name`);
      if (!rows.length) { UI.toast('دانش‌آموزی ثبت نشده است.', 'warning'); return; }
      const csv = [['نام', 'نام خانوادگی', 'نام پدر', 'تلفن', 'کد ملی', 'کلاس', 'مدرسه']]
        .concat(rows.map((r) => [r.first_name, r.last_name, r.father_name, r.phone, r.national_id, r.class_name, r.school_name]));
      U.downloadText(U.toCSV(csv), 'students.csv', 'text/csv;charset=utf-8');
      UI.toast('خروجی CSV دانش‌آموزان آماده شد.', 'success');
    });
    pane.querySelector('#dataDemo').addEventListener('click', () => App.resetDatabase(true));
    pane.querySelector('#dataWipe').addEventListener('click', () => App.resetDatabase(false));
    pane.querySelector('#dataOnboard').addEventListener('click', () => {
      App.db.setSetting('onboarded', '0');
      UI.toast('صفحهٔ خوش‌آمدگویی در بارگذاری بعدی نمایش داده می‌شود.', 'info');
      setTimeout(() => location.reload(), 900);
    });
  }

  function renderAbout(pane) {
    pane.innerHTML = `<div class="panel">
      <div class="panel-body" style="text-align:center;padding:34px 20px">
        <div style="width:74px;height:74px;border-radius:22px;margin:0 auto 14px;display:grid;place-items:center;background:linear-gradient(140deg,var(--primary),var(--accent));color:#fff;box-shadow:0 12px 30px -12px var(--primary)">
          <svg viewBox="0 0 24 24" style="width:38px;height:38px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round"><path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/></svg>
        </div>
        <h2 style="font-size:20px;font-weight:800">معلم‌یار</h2>
        <p class="text-sm muted" style="margin-top:6px;line-height:2">دستیار آفلاین مدیریت کلاس درس — نسخهٔ وب ۱٫۱٫۰<br>ساخته‌شده با HTML، CSS و JavaScript و پایگاه دادهٔ SQLite در مرورگر</p>
        <div class="row center wrap mt-2" style="justify-content:center">
          <span class="chip chip-primary">بدون نیاز به اینترنت</span>
          <span class="chip chip-success">SQLite واقعی</span>
          <span class="chip chip-violet">راست‌چین فارسی</span>
          <span class="chip chip-warning">قابل چاپ</span>
        </div>
      </div>
    </div>
    <div class="grid-2 mt-2">
      ${panel('امکانات', 'sparkles', `
        <div class="list">
          ${[
            ['school', 'مدیریت چند مدرسه و کلاس'],
            ['users', 'پروندهٔ دانش‌آموزان با عکس'],
            ['clipboard-check', 'حضور و غیاب جلسه‌ای'],
            ['file-text', 'آزمون، فعالیت و کارنامه'],
            ['shield', 'تشویق و تذکر انضباطی'],
            ['notebook', 'یادداشت و طرح درس'],
            ['layers', 'گروه‌بندی ثابت و تصادفی'],
            ['zap', 'جعبه‌ابزار معلم'],
            ['grid', 'ورود و خروجی Excel'],
            ['message', 'پیامک آماده به اولیا'],
          ].map(([ic, t]) => `<div class="list-row" style="padding:8px 2px"><span class="row-icon info" style="width:30px;height:30px">${icon(ic)}</span><span class="row-main"><span class="row-title" style="font-size:11.5px">${U.esc(t)}</span></span></div>`).join('')}
        </div>`)}
      ${panel('اطلاعات نسخه', 'info', `
        <div class="kv" style="grid-template-columns:1fr">
          <div class="kv-item"><span>نسخهٔ برنامه</span><strong>۱٫۱٫۰</strong></div>
          <div class="kv-item"><span>نسخهٔ ساختار داده</span><strong>${U.toFa(App.db.SCHEMA_VERSION || 1)}</strong></div>
          <div class="kv-item"><span>موتور پایگاه داده</span><strong>SQLite (sql.js)</strong></div>
          <div class="kv-item"><span>نوع ذخیره‌سازی</span><strong>IndexedDB + فایل SQLite</strong></div>
          <div class="kv-item"><span>قلم</span><strong>وزیر</strong></div>
        </div>
        <div class="info-box mt-2">${icon('heart')}<div>اگر این برنامه به کارتان آمد، از داده‌هایتان پشتیبان بگیرید و آن را با همکاران به اشتراک بگذارید.</div></div>`)}
    </div>
    <div class="panel mt-2">
      <div class="panel-head"><h2>${icon('alert')} محدودیت‌های نسخهٔ وب</h2></div>
      <div class="panel-body">
        <div class="text-sm" style="line-height:2.1">
          پیامک به‌صورت خودکار ارسال نمی‌شود؛ متن آماده و کپی می‌شود و با پیوند <span dir="ltr">sms:</span> برنامهٔ پیامک دستگاه باز می‌شود.
          مرورگر در پس‌زمینه اجرا نمی‌شود و به‌روزرسانی خودکار فروشگاه اندروید یا نوشتن در مسیر دلخواه هم در وب ممکن نیست.
          برای نگهداری بلندمدت داده‌ها، از بخش «داده و پشتیبان» فایل <span dir="ltr">.sqlite</span> بگیرید.
        </div>
      </div>
    </div>`;
  }
})();
