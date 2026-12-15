/* ==========================================================================
   Application shell, router, theme, onboarding, search
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const icon = App.icon;
  App.views = App.views || {};

  const NAV = [
    {
      title: 'اصلی',
      items: [
        { key: 'schools', label: 'مدرسه من', icon: 'school', path: '/schools' },
        { key: 'students', label: 'دانش‌آموزان', icon: 'users', path: '/students' },
        { key: 'schedule', label: 'برنامه هفتگی', icon: 'calendar-days', path: '/schedule' },
        { key: 'reports', label: 'گزارش‌ها و کارنامه', icon: 'chart', path: '/reports' },
      ],
    },
    {
      title: 'ابزار معلم',
      items: [
        { key: 'exam-bank', label: 'آزمون‌ساز و بانک سؤال', icon: 'file-text', path: '/exam-bank' },
        { key: 'plans', label: 'طرح درس', icon: 'notebook', path: '/plans' },
        { key: 'tools', label: 'جعبه‌ابزار کلاس', icon: 'zap', path: '/tools' },
      ],
    },
    {
      title: 'حساب و برنامه',
      items: [
        { key: 'settings', label: 'تنظیمات و پشتیبان', icon: 'settings', path: '/settings' },
        { key: 'about', label: 'درباره معلم‌یار', icon: 'info', path: '/settings?tab=about' },
      ],
    },
  ];

  App.state = {
    route: null,
    term: 1,
    schoolId: null,
    theme: 'light',
    palette: 'ocean',
    profile: { name: 'معلم', org: 'معلم‌یار', year: '' },
    booted: false,
    renderToken: 0,
  };

  /* --------------------------- theme helpers ---------------------------- */
  function applyTheme(theme, palette) {
    document.documentElement.setAttribute('data-theme', theme || 'light');
    document.documentElement.setAttribute('data-palette', palette || 'ocean');
    try {
      localStorage.setItem('my_theme', theme || 'light');
      localStorage.setItem('my_palette', palette || 'ocean');
    } catch (e) {}
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#080d19' : '#111827');
    updateThemeIcon();
  }
  function updateThemeIcon() {
    document.querySelectorAll('[data-action="toggle-theme"] [data-icon]').forEach((el) => {
      el.innerHTML = `<svg viewBox="0 0 24 24">${document.documentElement.getAttribute('data-theme') === 'dark'
        ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
        : '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>'}</svg>`;
    });
  }
  (function preTheme() {
    try {
      const t = localStorage.getItem('my_theme') || 'light';
      const p = localStorage.getItem('my_palette') || 'ocean';
      document.documentElement.setAttribute('data-theme', t);
      document.documentElement.setAttribute('data-palette', p);
    } catch (e) {}
  })();

  /* --------------------------- chrome ----------------------------------- */
  function buildSidebar() {
    const nav = document.getElementById('sidebarNav');
    nav.innerHTML = NAV.map((group) => `
      <div class="nav-group">
        <div class="nav-group-title">${U.esc(group.title)}</div>
        ${group.items.map((it) => `<button class="nav-item" data-nav="${it.key}" data-path="${it.path}">
          ${icon(it.icon)}<span class="nav-label">${U.esc(it.label)}</span>
          ${it.key === 'schools' ? '<span class="nav-count" id="navSchoolCount"></span>' : ''}
        </button>`).join('')}
      </div>`).join('');
    App.hydrateIcons(nav);
    nav.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        App.go(btn.getAttribute('data-path'));
        closeSidebar();
      });
    });
  }

  function updateTermUI() {
    const sw = document.getElementById('termSwitch');
    if (!sw) return;
    const buttons = sw.querySelectorAll('button[data-term]');
    let activeBtn = null;
    buttons.forEach((b) => {
      const on = Number(b.getAttribute('data-term')) === Number(App.state.term);
      b.classList.toggle('active', on);
      if (on) activeBtn = b;
    });
    const pill = sw.querySelector('.term-pill');
    if (activeBtn && pill) {
      const swRect = sw.getBoundingClientRect();
      const r = activeBtn.getBoundingClientRect();
      pill.style.width = r.width + 'px';
      pill.style.left = (r.left - swRect.left) + 'px';
      pill.style.right = 'auto';
      pill.style.transform = 'none';
    }
  }

  function schoolTerm(schoolId) {
    try {
      const row = App.db.one('SELECT term FROM schools WHERE id = ?', [schoolId]);
      return Number(row && row.term) === 2 ? 2 : 1;
    } catch (e) { return App.state.term === 2 ? 2 : 1; }
  }

  function updateTermState(term, opts) {
    App.state.term = Number(term) === 2 ? 2 : 1;
    try { App.db.setSetting('active_term', String(App.state.term)); } catch (e) {}
    if (opts && opts.schoolId) {
      try { App.db.run('UPDATE schools SET term = ? WHERE id = ?', [App.state.term, opts.schoolId]); } catch (e) {}
    } else if (opts && opts.allSchools) {
      try { App.db.run('UPDATE schools SET term = ?', [App.state.term]); } catch (e) {}
    }
    updateTermUI();
    if (!opts || opts.render !== false) App.rerender();
  }

  function updateChrome() {
    const p = App.state.profile;
    const nameEl = document.getElementById('topProfileName');
    const orgEl = document.getElementById('topProfileOrg');
    const avEl = document.getElementById('topAvatar');
    if (nameEl) nameEl.textContent = p.name || 'معلم';
    if (orgEl) orgEl.textContent = p.org || 'معلم‌یار';
    if (avEl) {
      const c = U.colorFor(p.name || 'معلم');
      avEl.style.removeProperty('background');
      avEl.style.removeProperty('color');
      avEl.style.setProperty('--av', c);
      avEl.textContent = U.initials(p.name || 'معلم');
    }
    const count = App.db.one('SELECT COUNT(*) AS c FROM schools');
    const cnt = document.getElementById('navSchoolCount');
    if (cnt) cnt.textContent = count && count.c ? U.toFa(count.c) : '';
    updateTermUI();
  }

  function setCrumbs(items) {
    const el = document.getElementById('crumbs');
    if (!el) return;
    el.innerHTML = items.map((it, i) => `
      ${i ? '<span class="sep">' + icon('chevron-left') + '</span>' : ''}
      ${it.path ? `<a href="#${it.path}" style="color:var(--primary-ink);font-weight:600">${U.esc(it.label)}</a>` : `<strong>${U.esc(it.label)}</strong>`}
    `).join('');
  }

  function setActiveNav(key) {
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.getAttribute('data-nav') === key));
  }

  function openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('scrim').classList.add('show');
  }
  function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('scrim').classList.remove('show');
  }

  /* --------------------------- router ----------------------------------- */
  function parseRoute() {
    let raw = location.hash.replace(/^#/, '');
    if (!raw || raw === '/') raw = '/schools';
    const [path, qs] = raw.split('?');
    const seg = path.split('/').filter(Boolean);
    const params = new URLSearchParams(qs || '');
    return { path, seg, params, raw };
  }
  function routeKey(r) {
    const map = {
      schools: 'schools', class: 'schools', students: 'students', reports: 'reports', 'exam-bank': 'exam-bank',
      papers: 'exam-bank', tools: 'tools', schedule: 'schedule', plans: 'plans', settings: 'settings',
    };
    return map[r.seg[0]] || 'schools';
  }

  async function renderRoute() {
    const r = parseRoute();
    App.state.route = r;
    App.state.schoolId = null;
    const view = document.getElementById('view');
    const token = ++App.state.renderToken;
    setActiveNav(routeKey(r));
    closePopoverSafe();
    const seg0 = r.seg[0] || 'schools';
    const handler = App.views[seg0] || (seg0 === 'papers' ? App.views['exam-bank'] : App.views.schools);
    view.innerHTML = `<div class="page" style="padding:40px 0;text-align:center;color:var(--muted)">
      <div class="spinner"></div></div>`;
    try {
      await handler(view, r);
      if (token !== App.state.renderToken) return;
      App.hydrateIcons(view);
      view.querySelector('.page') && view.querySelector('.page').classList.add('entered');
      // enter animations for stats etc.
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      view.focus({ preventScroll: true });
    } catch (err) {
      console.error(err);
      view.innerHTML = `<div class="panel panel-pad"><div class="empty">
        <div class="empty-icon" style="background:var(--danger-soft);color:var(--danger)">${icon('alert')}</div>
        <h2>خطا در نمایش این صفحه</h2>
        <p>${U.esc(err.message || 'خطای نامشخص')}</p>
        <button class="btn btn-primary" onclick="location.reload()">${icon('refresh-cw')} بارگذاری مجدد</button>
      </div></div>`;
    }
  }
  function closePopoverSafe() { try { App.ui.closePopover(); } catch (e) {} }

  function go(path) {
    const clean = path.startsWith('#') ? path.slice(1) : path;
    if (location.hash.replace(/^#/, '') === clean) { renderRoute(); return; }
    location.hash = clean;
  }

  function rerender() { renderRoute(); }

  /* --------------------------- search ----------------------------------- */
  let searchData = null;
  function buildSearch() {
    const schools = App.db.all('SELECT * FROM schools ORDER BY created_at DESC');
    const classes = App.db.all('SELECT c.*, s.name AS school_name FROM classrooms c JOIN schools s ON s.id = c.school_id');
    const students = App.db.all(`SELECT st.*, c.name AS class_name, c.id AS cid FROM students st JOIN classrooms c ON c.id = st.class_id`);
    const notes = App.db.all('SELECT n.*, c.name AS class_name FROM class_notes n JOIN classrooms c ON c.id = n.class_id');
    const plans = App.db.all('SELECT id, title, subject, grade, topic FROM lesson_plans');
    return { schools, classes, students, notes, plans };
  }
  function openSearch() {
    searchData = buildSearch();
    const m = App.ui.modal({
      title: '',
      flush: true,
      size: 'lg',
      body: `<div class="search-panel" style="margin:0">
        <div class="search-input-wrap">
          ${icon('search')}
          <input id="globalSearchInput" placeholder="جست‌وجو در مدارس، کلاس‌ها، دانش‌آموزان، یادداشت‌ها…" autocomplete="off">
          <span class="search-hint">ESC</span>
        </div>
        <div class="search-results" id="searchResults"></div>
      </div>`,
      onMount(body, close) {
        const head = m.el.querySelector('.modal-head');
        if (head) head.style.display = 'none';
        const input = body.querySelector('#globalSearchInput');
        const results = body.querySelector('#searchResults');
        const render = () => {
          const q = U.normalizeText(input.value);
          results.innerHTML = searchResultsHTML(q);
          App.hydrateIcons(results);
          results.querySelectorAll('[data-search-go]').forEach((btn) => {
            btn.addEventListener('click', () => { go(btn.getAttribute('data-search-go')); close(); });
          });
          const first = results.querySelector('[data-search-go]');
          if (first) first.classList.add('active');
        };
        input.addEventListener('input', render);
        input.addEventListener('keydown', (e) => {
          const items = [...results.querySelectorAll('[data-search-go]')];
          const idx = items.findIndex((i) => i.classList.contains('active'));
          if (e.key === 'ArrowDown') { e.preventDefault(); if (items[idx + 1]) { items[idx] && items[idx].classList.remove('active'); items[idx + 1].classList.add('active'); items[idx + 1].scrollIntoView({ block: 'nearest' }); } }
          if (e.key === 'ArrowUp') { e.preventDefault(); if (items[idx - 1]) { items[idx] && items[idx].classList.remove('active'); items[idx - 1].classList.add('active'); items[idx - 1].scrollIntoView({ block: 'nearest' }); } }
          if (e.key === 'Enter') { const it = items[idx] || items[0]; if (it) { go(it.getAttribute('data-search-go')); close(); } }
        });
        render();
      },
    });
  }
  function searchResultsHTML(q) {
    const d = searchData;
    if (!q) {
      const recent = d.students.slice(0, 5);
      return `<div class="sr-group">دسترسی سریع</div>
        ${d.classes.slice(0, 4).map((c) => srItem('schools', 'کلاس ' + c.name, c.school_name + ' · ' + (c.subject || 'بدون درس'), icon('users'), '#/class/' + c.id)).join('')}
        <div class="sr-group">دانش‌آموزان</div>
        ${recent.map((s) => srItem('users', s.first_name + ' ' + s.last_name, s.class_name, icon('user'), '#/class/' + s.cid + '?tab=students')).join('')}`;
    }
    const match = (v) => U.normalizeText(v).includes(q);
    const schools = d.schools.filter((s) => match(s.name) || match(s.level) || match(s.address)).slice(0, 4);
    const classes = d.classes.filter((c) => match(c.name) || match(c.subject) || match(c.school_name)).slice(0, 5);
    const students = d.students.filter((s) => match(s.first_name + ' ' + s.last_name) || match(s.father_name) || match(s.phone) || match(s.class_name)).slice(0, 8);
    const notes = d.notes.filter((n) => match(n.title) || match(n.content)).slice(0, 4);
    const plans = d.plans.filter((p) => match(p.title) || match(p.subject) || match(p.topic)).slice(0, 4);
    if (!schools.length && !classes.length && !students.length && !notes.length && !plans.length) {
      return `<div class="sr-empty">نتیجه‌ای پیدا نشد. عبارت دیگری امتحان کنید.</div>`;
    }
    return `
      ${schools.length ? `<div class="sr-group">مدارس</div>${schools.map((s) => srItem('school', s.name, [s.level, s.shift].filter(Boolean).join(' · '), icon('school'), '#/schools')).join('')}` : ''}
      ${classes.length ? `<div class="sr-group">کلاس‌ها</div>${classes.map((c) => srItem('users', 'کلاس ' + c.name + ' — ' + (c.subject || ''), c.school_name, icon('users'), '#/class/' + c.id)).join('')}` : ''}
      ${students.length ? `<div class="sr-group">دانش‌آموزان</div>${students.map((s) => srItem('user', s.first_name + ' ' + s.last_name, s.class_name + (s.father_name ? ' · فرزند ' + s.father_name : ''), icon('user'), '#/class/' + s.cid + '?tab=students')).join('')}` : ''}
      ${notes.length ? `<div class="sr-group">یادداشت‌ها</div>${notes.map((n) => srItem('file-text', n.title, n.class_name, icon('notebook'), '#/class/' + n.class_id + '?tab=notes')).join('')}` : ''}
      ${plans.length ? `<div class="sr-group">طرح‌های درس</div>${plans.map((p) => srItem('file-text', p.title, [p.subject, p.grade].filter(Boolean).join(' · '), icon('notebook'), '#/plans?open=' + p.id)).join('')}` : ''}`;
  }
  function srItem(key, title, sub, ico, href) {
    return `<button class="sr-item" data-search-go="${U.attr(href)}">
      <span class="row-icon" style="width:32px;height:32px;border-radius:9px">${ico}</span>
      <span class="sr-main"><span class="sr-title">${U.esc(title)}</span><span class="sr-sub">${U.esc(sub || '')}</span></span>
      ${icon('chevron-left')}
    </button>`;
  }

  /* --------------------------- onboarding ------------------------------- */
  function onboarding() {
    const m = App.ui.modal({
      size: 'lg',
      backdrop: false,
      title: 'به معلم‌یار خوش آمدید 👋',
      subtitle: 'دستیار آفلاین مدیریت کلاس درس — داده‌ها فقط روی همین دستگاه ذخیره می‌شوند.',
      icon: 'sparkles',
      body: `
        <div class="hero" style="margin-bottom:18px;padding:22px">
          <div class="hero-inner" style="gap:14px">
            <div>
              <h2>کلاس‌تان را هوشمند اداره کنید</h2>
              <p>مدرسه، کلاس و دانش‌آموز بسازید؛ حضور و غیاب، نمرات، فعالیت‌ها، انضباط، گزارش‌ها و کارنامه را در یک‌جا مدیریت کنید.</p>
            </div>
            <div class="hero-stats" style="margin:0">
              <div class="hero-stat"><strong>۱۰۰٪</strong><span>آفلاین</span></div>
              <div class="hero-stat"><strong>SQLite</strong><span>ذخیره‌سازی</span></div>
            </div>
          </div>
        </div>
        <form class="form-grid" id="onbForm">
          <div class="field"><label>نام و نام خانوادگی</label><input class="input" name="name" placeholder="مثلاً: مریم احمدی" value=""></div>
          <div class="field"><label>مدرسه / سازمان</label><input class="input" name="org" placeholder="مثلاً: دبیرستان شهید بهشتی" value=""></div>
          <div class="field span-2"><label>سال تحصیلی</label><input class="input" name="year" placeholder="مثلاً: ۱۴۰۴-۱۴۰۵" value=""></div>
        </form>
        <div class="info-box mt-2">${icon('database')}<div>پایگاه داده به‌صورت یک فایل SQLite در مرورگر (IndexedDB) نگهداری می‌شود و هر لحظه قابل تهیه نسخه پشتیبان است.</div></div>
      `,
      footer: `<button class="btn" data-onb-empty>شروع خالی</button>
               <button class="btn btn-primary" data-onb-demo>${icon('sparkles')} شروع با داده نمونه</button>`,
      onMount(body, close) {
        body.querySelector('[data-onb-demo]').addEventListener('click', () => finish(true));
        body.querySelector('[data-onb-empty]').addEventListener('click', () => finish(false));
        function finish(withDemo) {
          const form = body.querySelector('#onbForm');
          const name = form.querySelector('[name=name]').value.trim() || 'معلم';
          const org = form.querySelector('[name=org]').value.trim() || 'معلم‌یار';
          const year = form.querySelector('[name=year]').value.trim() || U.toFa(U.todayJalali().split('/')[0]) + '-' + U.toFa(Number(U.todayJalali().split('/')[0]) + 1);
          App.db.tx(() => {
            App.db.setSetting('profile_name', name);
            App.db.setSetting('profile_org', org);
            App.db.setSetting('profile_year', year);
            App.db.setSetting('onboarded', '1');
          });
          App.state.profile = { name, org, year };
          if (withDemo) {
            try { App.db.seedDemo(); } catch (e) { console.error(e); App.toast('خطا در ساخت داده نمونه', 'error'); }
          }
          close();
          updateChrome();
          App.go('/schools');
          App.rerender();
          App.toast(withDemo ? 'داده‌های نمونه آماده شد؛ خوش بگذرد!' : 'آماده‌اید! اولین مدرسه را بسازید.', 'success');
        }
      },
      onClose() {},
    });
  }

  /* --------------------------- backup helpers --------------------------- */
  async function backupNow() {
    try {
      await App.db.saveNow();
      const bytes = await App.db.exportBytes();
      const d = U.todayJalali().replace(/\//g, '-');
      U.downloadBlob(new Blob([bytes], { type: 'application/vnd.sqlite3' }), `mollemyar-backup-${d}.sqlite`);
      App.toast('نسخه پشتیبان SQLite دانلود شد.', 'success');
    } catch (e) {
      App.toast('خطا در تهیه نسخه پشتیبان', 'error');
    }
  }
  function importBackup() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.sqlite,.db,.sqlite3,application/vnd.sqlite3,application/octet-stream';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const ok = await App.ui.confirm({
        title: 'بازیابی پایگاه داده',
        message: 'تمام داده‌های فعلی با محتوای فایل پشتیبان جایگزین می‌شود. ادامه می‌دهید؟',
        confirmText: 'بازیابی کن',
      });
      if (!ok) return;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        await App.db.importBytes(bytes);
        App.toast('پایگاه داده با موفقیت بازیابی شد.', 'success');
        setTimeout(() => location.reload(), 600);
      } catch (err) {
        console.error(err);
        App.ui.toast('فایل معتبر نیست یا با نسخهٔ برنامه سازگار نیست.', 'error');
      }
    };
    input.click();
  }

  async function resetDatabase(withSample) {
    const ok = await App.ui.confirm({
      title: withSample ? 'بازنشانی با داده نمونه' : 'پاک‌کردن همهٔ داده‌ها',
      message: withSample
        ? 'همهٔ داده‌های فعلی حذف و داده‌های نمونه دوباره ساخته می‌شوند. ادامه می‌دهید؟'
        : 'همهٔ مدارس، کلاس‌ها، دانش‌آموزان و نمرات برای همیشه حذف می‌شوند. از نسخهٔ پشتیبان مطمئن شوید.',
      confirmText: withSample ? 'بازنشانی' : 'پاک کن',
    });
    if (!ok) return;
    try {
      await App.db.resetAll();
      if (withSample) App.db.seedDemo();
      App.db.setSetting('onboarded', '1');
      App.toast(withSample ? 'داده‌های نمونه بازسازی شد.' : 'همهٔ داده‌ها پاک شد.', 'success');
      setTimeout(() => location.reload(), 500);
    } catch (e) {
      console.error(e);
      App.toast('خطا در بازنشانی پایگاه داده', 'error');
    }
  }

  /* --------------------------- profile menu ----------------------------- */
  function openProfileMenu(anchor) {
    const p = App.state.profile;
    App.ui.popover(anchor, [
      { label: 'ویرایش پروفایل', icon: 'user', onClick: editProfile },
      { label: 'تنظیمات و ظاهر', icon: 'settings', onClick: () => App.go('/settings') },
      { label: 'تهیه نسخه پشتیبان', icon: 'download', onClick: backupNow },
      { divider: true },
      { label: 'دربارهٔ معلم‌یار', icon: 'info', onClick: () => App.go('/settings?tab=about') },
    ], { head: `<strong>${U.esc(p.name)}</strong><small>${U.esc(p.org)}${p.year ? ' · ' + U.esc(p.year) : ''}</small>` });
  }

  function editProfile() {
    const p = App.state.profile;
    App.ui.formModal({
      title: 'ویرایش پروفایل معلم',
      icon: 'user',
      values: { name: p.name, org: p.org, year: p.year },
      fields: [
        { name: 'name', label: 'نام و نام خانوادگی', required: true, placeholder: 'مثلاً مریم احمدی' },
        { name: 'org', label: 'مدرسه / سازمان', placeholder: 'نام مدرسه' },
        { name: 'year', label: 'سال تحصیلی', placeholder: '۱۴۰۴-۱۴۰۵', span: 2 },
      ],
      onSubmit(v) {
        App.db.tx(() => {
          App.db.setSetting('profile_name', v.name.trim());
          App.db.setSetting('profile_org', v.org.trim() || 'معلم‌یار');
          App.db.setSetting('profile_year', v.year.trim());
        });
        App.state.profile = { name: v.name.trim(), org: v.org.trim() || 'معلم‌یار', year: v.year.trim() };
        updateChrome();
        App.toast('پروفایل به‌روزرسانی شد.', 'success');
      },
    });
  }

  /* --------------------------- boot ------------------------------------- */
  async function boot() {
    const bootStatus = document.getElementById('bootStatus');
    const status = (state, text) => {
      if (bootStatus && text) bootStatus.textContent = text;
      const dot = document.querySelector('#dbStatus .db-dot');
      const label = document.getElementById('dbStatusText');
      if (dot) {
        dot.classList.remove('saving', 'error');
        if (state === 'saving') dot.classList.add('saving');
        if (state === 'error') dot.classList.add('error');
      }
      if (label && text && state !== 'loading') label.textContent = text;
    };
    try {
      if (!window.initSqlJs) throw new Error('موتور SQLite بارگذاری نشد.');
      await App.db.init(status);
    } catch (err) {
      console.error(err);
      document.getElementById('boot').innerHTML = `<div class="boot-card">
        <div class="boot-logo" style="filter:none;animation:none"><svg viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="#ef4444"/><path d="M20 20l24 24M44 20 20 44" stroke="white" stroke-width="4" stroke-linecap="round"/></svg></div>
        <h1>اجرای برنامه ممکن نشد</h1>
        <p style="margin-top:8px">${U.esc(err.message || 'خطا در بارگذاری موتور پایگاه داده')}</p>
        <p style="margin-top:10px;font-size:12px;color:var(--muted)">برنامه را با فایل <b>start.bat</b> اجرا کنید تا فایل‌های WASM به‌درستی بارگذاری شوند.</p>
        <button class="btn btn-primary mt-2" onclick="location.reload()">تلاش دوباره</button>
      </div>`;
      return;
    }

    // settings
    App.state.term = Number(App.db.getSetting('active_term', '1')) === 2 ? 2 : 1;
    const theme = App.db.getSetting('theme', localStorage.getItem('my_theme') || 'light');
    const palette = App.db.getSetting('palette', localStorage.getItem('my_palette') || 'ocean');
    App.state.theme = theme;
    App.state.palette = palette;
    applyTheme(theme, palette);
    App.state.profile = {
      name: App.db.getSetting('profile_name', 'معلم'),
      org: App.db.getSetting('profile_org', 'معلم‌یار'),
      year: App.db.getSetting('profile_year', ''),
    };

    buildSidebar();
    updateChrome();
    bindChrome();
    App.hydrateIcons(document);
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    document.getElementById('boot').style.display = 'none';
    document.getElementById('app').hidden = false;
    App.state.booted = true;
    updateTermUI();

    if (!location.hash) location.hash = '#/schools';
    await renderRoute();

    if (App.db.getSetting('onboarded', '0') !== '1') {
      setTimeout(onboarding, 250);
    }
    window.addEventListener('hashchange', renderRoute);
  }

  function bindChrome() {
    document.querySelectorAll('[data-action="close-sidebar"]').forEach((el) => el.addEventListener('click', closeSidebar));
    document.querySelector('[data-action="open-sidebar"]')?.addEventListener('click', openSidebar);
    document.querySelector('[data-action="toggle-theme"]')?.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      App.state.theme = next;
      applyTheme(next, App.state.palette);
      try { App.db.setSetting('theme', next); } catch (e) {}
      App.toast(next === 'dark' ? 'حالت تیره فعال شد.' : 'حالت روشن فعال شد.', 'info', 1600);
    });
    document.querySelector('[data-action="open-search"]')?.addEventListener('click', openSearch);
    const profileBtn = document.querySelector('[data-action="open-profile-menu"]');
    if (profileBtn) profileBtn.addEventListener('click', (e) => openProfileMenu(e.currentTarget));
    document.querySelector('[data-action="backup-now"]')?.addEventListener('click', backupNow);
    document.querySelectorAll('#termSwitch button[data-term]').forEach((b) => {
      b.addEventListener('click', () => {
        const t = Number(b.getAttribute('data-term'));
        const route = App.state.route && App.state.route.seg[0];
        if (App.state.schoolId) updateTermState(t, { schoolId: App.state.schoolId });
        else if (route === 'schools') updateTermState(t, { allSchools: true });
        else updateTermState(t);
      });
    });
    window.addEventListener('resize', U.debounce(updateTermUI, 120));
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    });
    document.getElementById('dbStatus')?.addEventListener('click', () => {
      const bytes = App.db.one('SELECT 1');
      App.toast('داده‌ها روی همین دستگاه ذخیره می‌شوند. برای فایل مستقل SQLite از پشتیبان‌گیری استفاده کنید.', 'info', 4200);
    });
  }

  /* public API */
  App.go = go;
  App.rerender = rerender;
  App.renderRoute = renderRoute;
  App.setCrumbs = setCrumbs;
  App.setActiveNav = setActiveNav;
  App.updateChrome = updateChrome;
  App.updateTermUI = updateTermUI;
  App.updateTermState = updateTermState;
  App.schoolTerm = schoolTerm;
  App.applyTheme = applyTheme;
  App.openSearch = openSearch;
  App.openProfileMenu = openProfileMenu;
  App.editProfile = editProfile;
  App.backupNow = backupNow;
  App.importBackup = importBackup;
  App.resetDatabase = resetDatabase;
  App.closeSidebar = closeSidebar;
  App.openSidebar = openSidebar;
  App.openSidebarFrom = openSidebar;

  document.addEventListener('DOMContentLoaded', boot);
})();
