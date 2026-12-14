/* ==========================================================================
   View: Classroom toolbox (timer, stopwatch, picker, dice, coin, groups,
   average calculator, score converter)
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const UI = App.ui;
  const icon = App.icon;
  const views = App.views;

  const TOOLS = [
    { key: 'timer', title: 'تایمر کلاس', desc: 'شمارش معکوس با زمان‌های آماده برای فعالیت‌های کلاسی', icon: 'timer', tone: '' },
    { key: 'stopwatch', title: 'کرنومتر', desc: 'زمان‌سنج دقیق برای آزمون‌ها و فعالیت‌های زمان‌دار', icon: 'stopwatch', tone: 'info' },
    { key: 'picker', title: 'انتخاب تصادفی دانش‌آموز', desc: 'قرعه‌کشی منصفانه بین دانش‌آموزان کلاس', icon: 'shuffle', tone: 'violet' },
    { key: 'groups', title: 'گروه‌بندی تصادفی', desc: 'تقسیم دانش‌آموزان به گروه‌های متوازن', icon: 'layers', tone: 'success' },
    { key: 'dice', title: 'تاس کلاسی', desc: 'تاس شش‌وجهی برای بازی‌ها و پرسش‌های شانسی', icon: 'dice', tone: 'warning' },
    { key: 'coin', title: 'شیر یا خط', desc: 'تصمیم‌گیری سریع با پرتاب سکه', icon: 'coin', tone: 'danger' },
    { key: 'average', title: 'میانگین‌گیر نمرات', desc: 'محاسبهٔ میانگین، بیشترین و کمترین نمره', icon: 'calculator', tone: 'info' },
    { key: 'convert', title: 'تبدیل نمره', desc: 'تبدیل بین مقیاس ۲۰، ۱۰۰، ۱۰ و نمرهٔ کیفی', icon: 'arrow-right-left', tone: 'violet' },
  ];

  views.tools = function (root) {
    App.setCrumbs([{ label: 'جعبه‌ابزار کلاس' }]);
    document.title = 'معلم‌یار · جعبه‌ابزار کلاس';

    root.innerHTML = `<div class="page">
      ${UI.pageHead({
        eyebrow: 'ابزار معلم',
        eyebrowIcon: 'zap',
        title: 'جعبه‌ابزار کلاس',
        subtitle: 'ابزارهای سریع و آفلاین برای ادارهٔ بهتر کلاس — بدون نیاز به اینترنت.',
        actions: `<a class="btn btn-sm btn-soft" href="#/tools?tool=picker">${icon('shuffle')} انتخاب تصادفی</a>
          <a class="btn btn-primary btn-sm" href="#/tools?tool=timer">${icon('timer')} شروع تایمر</a>`,
      })}
      <div class="tools-grid">
        ${TOOLS.map((t) => `<button class="tool-card" data-tool="${t.key}">
          <span class="tool-icon tone-${t.tone}">${icon(t.icon)}</span>
          <h2>${U.esc(t.title)}</h2>
          <p>${U.esc(t.desc)}</p>
          <span class="tool-go">${icon('arrow-left')} بازکردن ابزار</span>
        </button>`).join('')}
      </div>
      <div class="info-box mt-3">${icon('info')}<div>همهٔ ابزارها به‌صورت کاملاً آفلاین در همین مرورگر اجرا می‌شوند و داده‌ای به بیرون ارسال نمی‌شود.</div></div>
    </div>`;

    // deep-link support: #/tools?tool=timer
    const raw = location.hash.split('?')[1] || '';
    const toolParam = new URLSearchParams(raw).get('tool');
    root.querySelectorAll('[data-tool]').forEach((btn) => btn.addEventListener('click', () => openTool(btn.getAttribute('data-tool'))));
    if (toolParam && TOOLS.some((t) => t.key === toolParam)) setTimeout(() => openTool(toolParam), 300);
  };

  function openTool(key) {
    if (key === 'timer') timerModal();
    else if (key === 'stopwatch') stopwatchModal();
    else if (key === 'picker') pickerModal();
    else if (key === 'groups') groupsModal();
    else if (key === 'dice') diceModal();
    else if (key === 'coin') coinModal();
    else if (key === 'average') averageModal();
    else if (key === 'convert') convertModal();
  }

  function beep(times) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      let t = ctx.currentTime;
      for (let i = 0; i < (times || 1); i++) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.start(t); o.stop(t + 0.2);
        t += 0.26;
      }
      setTimeout(() => { try { ctx.close(); } catch (e) {} }, (times || 1) * 300 + 500);
    } catch (e) {}
  }

  function clockText(totalSeconds) {
    const s = Math.max(0, Math.round(totalSeconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  /* ------------------------------ timer --------------------------------- */
  function timerModal() {
    let total = 300;
    let remaining = 300;
    let tick = null;
    let running = false;

    const m = UI.modal({
      title: 'تایمر کلاس',
      subtitle: 'زمان فعالیت یا آزمون را تنظیم کنید',
      icon: 'timer',
      size: 'sm',
      body: `<div class="timer-face">
        <div class="timer-time" id="timerFace">05:00</div>
        <div class="hint" id="timerHint">برای شروع دکمهٔ شروع را بزنید.</div>
      </div>
      <div class="timer-controls">
        <button class="btn btn-primary" id="tStart">${icon('play')} شروع</button>
        <button class="btn" id="tPause">${icon('pause')} مکث</button>
        <button class="btn btn-ghost" id="tReset">${icon('rotate')} بازنشانی</button>
      </div>
      <div class="timer-presets">
        ${[1, 3, 5, 10, 15, 20, 30].map((min) => `<button data-min="${min}">${U.toFa(min)} دقیقه</button>`).join('')}
      </div>`,
      footer: `<button class="btn" data-modal-close>بستن</button>`,
      onMount(body, close) {
        const face = body.querySelector('#timerFace');
        const hint = body.querySelector('#timerHint');
        const startBtn = body.querySelector('#tStart');
        function paint() {
          face.textContent = clockText(remaining);
          face.classList.toggle('running', running);
        }
        function stop() {
          running = false;
          clearInterval(tick);
          tick = null;
          paint();
        }
        function start() {
          if (running) return;
          if (remaining <= 0) remaining = total;
          running = true;
          paint();
          hint.textContent = 'زمان‌سنج در حال اجراست…';
          tick = setInterval(() => {
            remaining -= 1;
            if (remaining <= 0) {
              remaining = 0;
              stop();
              hint.textContent = 'پایان زمان! ⏰';
              beep(3);
            }
            paint();
          }, 1000);
        }
        startBtn.addEventListener('click', start);
        body.querySelector('#tPause').addEventListener('click', () => {
          if (!running) return;
          stop();
          hint.textContent = 'متوقف شد. برای ادامه «شروع» را بزنید.';
        });
        body.querySelector('#tReset').addEventListener('click', () => {
          stop();
          remaining = total;
          hint.textContent = 'بازنشانی شد.';
          paint();
        });
        body.querySelectorAll('[data-min]').forEach((btn) => btn.addEventListener('click', () => {
          stop();
          total = Number(btn.getAttribute('data-min')) * 60;
          remaining = total;
          hint.textContent = 'زمان تنظیم شد؛ برای شروع دکمهٔ شروع را بزنید.';
          paint();
        }));
        paint();
        m._cleanup = () => { clearInterval(tick); };
      },
      onClose() { clearInterval(tick); },
    });
    m.hydrate = true;
    App.hydrateIcons(m.body);
  }

  /* ---------------------------- stopwatch ------------------------------- */
  function stopwatchModal() {
    let elapsed = 0;
    let startedAt = 0;
    let tick = null;
    let running = false;

    const m = UI.modal({
      title: 'کرنومتر',
      subtitle: 'زمان‌سنج دقیق با دهم ثانیه',
      icon: 'stopwatch',
      size: 'sm',
      body: `<div class="timer-face">
        <div class="timer-time" id="swFace">00:00.0</div>
        <div class="hint">برای اندازه‌گیری زمان، شروع کنید.</div>
      </div>
      <div class="timer-controls">
        <button class="btn btn-primary" id="swStart">${icon('play')} شروع</button>
        <button class="btn" id="swPause">${icon('pause')} مکث</button>
        <button class="btn btn-ghost" id="swReset">${icon('rotate')} صفر</button>
      </div>`,
      footer: `<button class="btn" data-modal-close>بستن</button>`,
      onMount(body) {
        const face = body.querySelector('#swFace');
        const paint = () => {
          const ms = elapsed + (running ? Date.now() - startedAt : 0);
          const totalSec = ms / 1000;
          const mm = Math.floor(totalSec / 60);
          const ss = Math.floor(totalSec % 60);
          const ds = Math.floor((ms % 1000) / 100);
          face.textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${ds}`;
        };
        body.querySelector('#swStart').addEventListener('click', () => {
          if (running) return;
          running = true;
          startedAt = Date.now();
          tick = setInterval(paint, 100);
          face.classList.add('running');
        });
        body.querySelector('#swPause').addEventListener('click', () => {
          if (!running) return;
          elapsed += Date.now() - startedAt;
          running = false;
          clearInterval(tick);
          tick = null;
          face.classList.remove('running');
          paint();
        });
        body.querySelector('#swReset').addEventListener('click', () => {
          running = false;
          elapsed = 0;
          clearInterval(tick);
          tick = null;
          face.classList.remove('running');
          paint();
        });
        paint();
      },
      onClose() { clearInterval(tick); },
    });
    App.hydrateIcons(m.body);
  }

  /* ----------------------------- picker --------------------------------- */
  function pickerModal() {
    const classes = App.db.all('SELECT c.id, c.name, s.name AS school_name FROM classrooms c JOIN schools s ON s.id = c.school_id ORDER BY s.name, c.name');
    if (!classes.length) { UI.toast('ابتدا کلاس و دانش‌آموز بسازید.', 'warning'); return; }
    let classId = classes[0].id;
    let pool = [];
    let picked = [];
    let lastPick = null;
    let rolling = false;

    const m = UI.modal({
      title: 'انتخاب تصادفی دانش‌آموز',
      subtitle: 'قرعه‌کشی منصفانه با امکان حذف انتخاب‌شده‌ها',
      icon: 'shuffle',
      body: `<div class="field mb-2"><label>کلاس</label><select class="select" id="pickClass">${classes.map((c) => `<option value="${c.id}">${U.esc(c.name)} — ${U.esc(c.school_name)}</option>`).join('')}</select></div>
        <div class="dice-box" style="min-height:120px">
          <div class="pick-result" id="pickResult" style="font-size:24px;margin:0">آمادهٔ قرعه‌کشی</div>
        </div>
        <div class="row between wrap">
          <span class="text-xs muted" id="pickCount"></span>
          <div class="row">
            <button class="btn btn-sm btn-ghost" id="pickReset">${icon('rotate')} بازنشانی</button>
            <button class="btn btn-sm" id="pickRemove">${icon('user-x')} حذف انتخاب‌شده</button>
          </div>
        </div>`,
      footer: `<button class="btn" data-modal-close>بستن</button><button class="btn btn-primary btn-lg" id="pickGo">${icon('shuffle')} انتخاب کن!</button>`,
      onMount(body, close) {
        const result = body.querySelector('#pickResult');
        const count = body.querySelector('#pickCount');
        const sel = body.querySelector('#pickClass');

        function load() {
          classId = Number(sel.value);
          pool = App.db.all('SELECT id, first_name, last_name FROM students WHERE class_id = ? ORDER BY last_name, first_name', [classId]);
          picked = [];
          lastPick = null;
          result.textContent = pool.length ? 'آمادهٔ قرعه‌کشی' : 'این کلاس دانش‌آموز ندارد';
          result.classList.remove('pop');
          paintCount();
        }
        function paintCount() {
          const chosen = picked.length;
          count.textContent = `${U.toFa(pool.length)} دانش‌آموز · ${U.toFa(chosen)} انتخاب‌شده`;
        }
        sel.addEventListener('change', load);
        body.querySelector('#pickReset').addEventListener('click', load);
        body.querySelector('#pickRemove').addEventListener('click', () => {
          if (!lastPick) { UI.toast('هنوز کسی انتخاب نشده است.', 'warning'); return; }
          picked.push(lastPick.id);
          lastPick = null;
          result.textContent = 'حذف شد؛ دوباره قرعه‌کشی کنید';
          result.classList.remove('pop');
          paintCount();
        });
        body.querySelector('#pickGo').addEventListener('click', () => {
          if (rolling) return;
          const remaining = pool.filter((s) => !picked.includes(s.id));
          if (!remaining.length) { UI.toast('همهٔ دانش‌آموزان انتخاب شده‌اند؛ بازنشانی کنید.', 'warning'); return; }
          rolling = true;
          let n = 0;
          const spin = setInterval(() => {
            const random = remaining[Math.floor(Math.random() * remaining.length)];
            result.textContent = random.first_name + ' ' + random.last_name;
            result.classList.remove('pop');
            void result.offsetWidth;
            result.classList.add('pop');
            n++;
            if (n > 14) {
              clearInterval(spin);
              rolling = false;
              const winner = remaining[Math.floor(Math.random() * remaining.length)];
              lastPick = winner;
              result.textContent = winner.first_name + ' ' + winner.last_name + ' 🎯';
              result.classList.add('pop');
              beep(1);
            }
          }, 85);
        });
        load();
      },
    });
    App.hydrateIcons(m.body);
  }

  /* ----------------------------- groups --------------------------------- */
  function groupsModal() {
    const classes = App.db.all('SELECT c.id, c.name, s.name AS school_name FROM classrooms c JOIN schools s ON s.id = c.school_id ORDER BY s.name, c.name');
    if (!classes.length) { UI.toast('ابتدا کلاس و دانش‌آموز بسازید.', 'warning'); return; }
    let classId = classes[0].id;
    let currentGroups = [];

    const m = UI.modal({
      title: 'گروه‌بندی تصادفی',
      subtitle: 'دانش‌آموزان کلاس را به گروه‌های متوازن تقسیم کنید',
      icon: 'layers',
      size: 'lg',
      body: `<div class="row wrap mb-2" style="align-items:flex-end">
        <div class="field" style="flex:1;min-width:180px"><label>کلاس</label><select class="select" id="grpClass">${classes.map((c) => `<option value="${c.id}">${U.esc(c.name)} — ${U.esc(c.school_name)}</option>`).join('')}</select></div>
        <div class="field" style="width:130px"><label>تعداد گروه</label><input class="input" type="number" id="grpCount" min="2" max="12" value="4"></div>
        <button class="btn btn-primary" id="grpGo">${icon('shuffle')} گروه‌بندی</button>
      </div>
      <div id="grpResult"></div>`,
      footer: `<button class="btn" data-modal-close>بستن</button><button class="btn btn-soft" id="grpSave" disabled>${icon('save')} ذخیره در گروه‌های کلاس</button>`,
      onMount(body, close) {
        const result = body.querySelector('#grpResult');
        const countInput = body.querySelector('#grpCount');
        const saveBtn = body.querySelector('#grpSave');

        function run() {
          classId = Number(body.querySelector('#grpClass').value);
          const students = App.db.all('SELECT id, first_name, last_name FROM students WHERE class_id = ? ORDER BY last_name, first_name', [classId]);
          if (students.length < 2) { result.innerHTML = `<div class="empty" style="padding:24px"><p>این کلاس دانش‌آموز کافی ندارد.</p></div>`; saveBtn.disabled = true; return; }
          const n = Math.max(2, Math.min(students.length, Number(countInput.value) || 2));
          const shuffled = students.slice().sort(() => Math.random() - 0.5);
          currentGroups = Array.from({ length: n }, () => []);
          shuffled.forEach((s, i) => currentGroups[i % n].push(s));
          result.innerHTML = `<div class="group-grid">${currentGroups.map((g, i) => `<div class="group-card">
            <h3>${icon('users')} گروه ${U.toFa(i + 1)} <span class="chip">${U.toFa(g.length)} نفر</span></h3>
            <div class="group-members">${g.map((s, si) => `<span class="member-pill ${si === 0 ? 'leader' : ''}">${si === 0 ? icon('star') : ''}${U.esc(s.first_name + ' ' + s.last_name)}</span>`).join('')}</div>
          </div>`).join('')}</div>`;
          App.hydrateIcons(result);
          saveBtn.disabled = false;
        }

        body.querySelector('#grpGo').addEventListener('click', run);
        body.querySelector('#grpClass').addEventListener('change', run);
        saveBtn.addEventListener('click', () => {
          if (!currentGroups.length) return;
          App.db.tx(() => {
            currentGroups.forEach((g, i) => {
              if (!g.length) return;
              App.db.run('INSERT INTO fixed_groups(class_id, name, leader_id, member_ids, created_at) VALUES(?,?,?,?,?)',
                [classId, 'گروه ' + (i + 1), g[0].id, g.slice(1).map((s) => s.id).join(','), Date.now()]);
            });
          });
          UI.toast('گروه‌ها در کلاس ذخیره شدند.', 'success');
          close();
        });
        run();
      },
    });
    App.hydrateIcons(m.body);
  }

  /* ------------------------------ dice ---------------------------------- */
  const PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  function diceModal() {
    let value = 6;
    let rolling = false;
    const m = UI.modal({
      title: 'تاس کلاسی',
      subtitle: 'یک عدد بین ۱ تا ۶',
      icon: 'dice',
      size: 'sm',
      body: `<div class="dice-box"><div class="die" id="die"></div></div>
        <div class="pick-result" id="diceResult">${U.toFa(value)}</div>`,
      footer: `<button class="btn" data-modal-close>بستن</button><button class="btn btn-primary" id="rollDice">${icon('dice')} تاس بریز</button>`,
      onMount(body) {
        const die = body.querySelector('#die');
        const result = body.querySelector('#diceResult');
        function paint(v) {
          die.innerHTML = Array.from({ length: 9 }, (_, i) => `<span class="pip" style="visibility:${PIPS[v].includes(i) ? 'visible' : 'hidden'}"></span>`).join('');
          result.textContent = U.toFa(v);
        }
        body.querySelector('#rollDice').addEventListener('click', () => {
          if (rolling) return;
          rolling = true;
          die.classList.remove('rolling');
          void die.offsetWidth;
          die.classList.add('rolling');
          let n = 0;
          const spin = setInterval(() => {
            value = 1 + Math.floor(Math.random() * 6);
            paint(value);
            n++;
            if (n > 9) { clearInterval(spin); rolling = false; result.classList.add('pop'); }
          }, 55);
        });
        paint(value);
      },
    });
    App.hydrateIcons(m.body);
  }

  /* ------------------------------ coin ---------------------------------- */
  function coinModal() {
    let flipping = false;
    const m = UI.modal({
      title: 'شیر یا خط',
      subtitle: 'تصمیم را به شانس بسپارید',
      icon: 'coin',
      size: 'sm',
      body: `<div class="coin-box"><div class="coin" id="coin"><span>؟</span></div></div>
        <div class="pick-result" id="coinResult">برای پرتاب، دکمه را بزنید</div>`,
      footer: `<button class="btn" data-modal-close>بستن</button><button class="btn btn-primary" id="flipCoin">${icon('coin')} پرتاب سکه</button>`,
      onMount(body) {
        const coin = body.querySelector('#coin');
        const result = body.querySelector('#coinResult');
        body.querySelector('#flipCoin').addEventListener('click', () => {
          if (flipping) return;
          flipping = true;
          coin.classList.remove('flipping');
          void coin.offsetWidth;
          coin.classList.add('flipping');
          coin.querySelector('span').textContent = '…';
          setTimeout(() => {
            const heads = Math.random() < 0.5;
            coin.querySelector('span').textContent = heads ? 'شیر' : 'خط';
            coin.style.background = heads
              ? 'radial-gradient(circle at 35% 30%, #fde68a, #f59e0b 60%, #b45309)'
              : 'radial-gradient(circle at 35% 30%, #e2e8f0, #94a3b8 60%, #475569)';
            result.textContent = heads ? 'شیر 🦁' : 'خط ✳️';
            result.classList.add('pop');
            beep(1);
            flipping = false;
          }, 720);
        });
      },
    });
    App.hydrateIcons(m.body);
  }

  /* ---------------------------- average --------------------------------- */
  function averageModal() {
    const m = UI.modal({
      title: 'میانگین‌گیر نمرات',
      subtitle: 'نمره‌ها را وارد کنید؛ میانگین، بیشترین و کمترین محاسبه می‌شود',
      icon: 'calculator',
      body: `<div class="field"><label>نمره‌ها <span class="hint">(با فاصله، ویرگول یا خط جدید جدا کنید)</span></label>
        <textarea class="textarea" id="avgInput" rows="4" placeholder="مثلاً: ۱۸ ۱۵.۵ ۱۲ ۲۰ ۹.۷۵"></textarea></div>
        <div class="field mt-2"><label>مقیاس نمرات</label><select class="select" id="avgScale">${['20', '100', '10'].map((k) => `<option value="${k}" ${k === '20' ? 'selected' : ''}>${App.GRADING[k].title}</option>`).join('')}</select></div>
        <div class="stats-grid mt-2" style="margin-bottom:0" id="avgStats"></div>`,
      footer: `<button class="btn" data-modal-close>بستن</button><button class="btn btn-soft" id="avgClear">${icon('rotate')} پاک‌کردن</button>`,
      onMount(body) {
        const input = body.querySelector('#avgInput');
        const scale = body.querySelector('#avgScale');
        const stats = body.querySelector('#avgStats');
        function calc() {
          const values = U.toEn(input.value).split(/[\s,،;؛]+/).map((x) => parseFloat(x)).filter((n) => Number.isFinite(n) && n >= 0);
          if (!values.length) {
            stats.innerHTML = `<div class="text-xs muted">نمره‌ای وارد نشده است.</div>`;
            return;
          }
          const type = scale.value;
          const normalized = values.map((v) => App.normalizeScore(v, type === '100' ? 100 : type === '10' ? 10 : 20));
          const sum = values.reduce((s, n) => s + n, 0);
          const avg = sum / values.length;
          const navg = normalized.reduce((s, n) => s + n, 0) / normalized.length;
          stats.innerHTML = `
            ${UI.statCard({ value: U.toFa(values.length), label: 'تعداد نمره', icon: 'list', tone: 'info' })}
            ${UI.statCard({ value: U.fmtScore(avg), label: 'میانگین خام', icon: 'calculator', tone: 'violet' })}
            ${UI.statCard({ value: U.fmtScore(navg), label: 'میانگین از ۲۰', icon: 'award', tone: navg >= 15 ? 'success' : navg >= 10 ? 'warning' : 'danger' })}
            ${UI.statCard({ value: U.fmtScore(Math.max.apply(null, values)), label: 'بیشترین', icon: 'trending-up', tone: 'success' })}
            ${UI.statCard({ value: U.fmtScore(Math.min.apply(null, values)), label: 'کمترین', icon: 'trending-down', tone: 'danger' })}
            ${UI.statCard({ value: U.fmtScore(sum), label: 'جمع نمرات', icon: 'plus', tone: 'info' })}`;
        }
        input.addEventListener('input', calc);
        scale.addEventListener('change', calc);
        body.querySelector('#avgClear').addEventListener('click', () => { input.value = ''; calc(); });
        calc();
      },
    });
    App.hydrateIcons(m.body);
  }

  /* ---------------------------- convert --------------------------------- */
  function convertModal() {
    const m = UI.modal({
      title: 'تبدیل نمره',
      subtitle: 'تبدیل سریع بین مقیاس‌های نمره‌دهی',
      icon: 'arrow-right-left',
      body: `<div class="conv-row">
        <div class="field"><label>نمره</label><input class="input" id="convValue" type="number" step="0.25" value="18"></div>
        <div class="field" style="width:100px"><label>از</label><select class="select" id="convFrom">
          <option value="20">۲۰</option><option value="100">۱۰۰</option><option value="10">۱۰</option>
        </select></div>
        <div class="field" style="width:100px"><label>به</label><select class="select" id="convTo">
          <option value="100">۱۰۰</option><option value="20">۲۰</option><option value="10">۱۰</option>
          <option value="q5">کیفی ۵ سطحی</option><option value="q4">کیفی ۴ سطحی</option><option value="desc">توصیفی</option>
        </select></div>
      </div>
      <div class="pick-result" id="convResult" style="margin-top:20px;font-size:30px">۹۰</div>
      <div class="text-center text-xs muted" id="convSteps"></div>`,
      footer: `<button class="btn" data-modal-close>بستن</button>`,
      onMount(body) {
        const val = body.querySelector('#convValue');
        const from = body.querySelector('#convFrom');
        const to = body.querySelector('#convTo');
        const result = body.querySelector('#convResult');
        const steps = body.querySelector('#convSteps');
        function calc() {
          const raw = U.num(val.value, 0);
          const fromType = from.value === '100' ? 100 : from.value === '10' ? 10 : 20;
          const normalized = App.normalizeScore(raw, fromType);
          const target = to.value;
          let out;
          if (target === '100') out = U.fmtScore(normalized * 5);
          else if (target === '20') out = U.fmtScore(normalized);
          else if (target === '10') out = U.fmtScore(normalized / 2);
          else out = App.qualitativeLabel(normalized, target);
          result.textContent = out;
          steps.innerHTML = `نمرهٔ ${U.fmtScore(raw)} از ${U.toFa(fromType)} ≈ ${U.fmtScore(normalized)} از ۲۰`;
        }
        [val, from, to].forEach((el) => { el.addEventListener('input', calc); el.addEventListener('change', calc); });
        calc();
      },
    });
    App.hydrateIcons(m.body);
  }
})();
