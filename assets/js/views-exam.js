/* ==========================================================================
   View: Exam bank (question books / lessons / questions) + printable papers
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const UI = App.ui;
  const icon = App.icon;
  const views = App.views;

  const QTYPES = {
    1: { label: 'چهارگزینه‌ای', icon: 'list', tone: 'chip-info' },
    2: { label: 'تشریحی', icon: 'file-text', tone: 'chip-primary' },
    3: { label: 'صحیح / غلط', icon: 'check-circle', tone: 'chip-success' },
    4: { label: 'جای خالی', icon: 'edit', tone: 'chip-violet' },
  };
  const DIFFICULTY = ['خیلی آسان', 'آسان', 'متوسط', 'سخت', 'خیلی سخت'];
  const LETTERS = ['الف', 'ب', 'ج', 'د', 'هـ', 'و'];

  function books() {
    return App.db.all(`SELECT b.*,
      (SELECT COUNT(*) FROM question_lessons l WHERE l.book_id = b.id) AS lesson_count,
      (SELECT COUNT(*) FROM questions q WHERE q.book_id = b.id) AS question_count
      FROM question_books b ORDER BY b.created_at DESC`);
  }
  function lessons(bookId) {
    return App.db.all('SELECT * FROM question_lessons WHERE book_id = ? ORDER BY order_index, id', [bookId]);
  }
  function parseOptions(q) {
    try { return JSON.parse(q.options_json || '[]'); } catch (e) { return []; }
  }
  function parseTags(v) {
    return String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  }

  /* ----------------------------- render --------------------------------- */
  views['exam-bank'] = function (root, r) {
    const tab = (r.params.get('tab') === 'papers' || r.seg[0] === 'papers') ? 'papers' : 'bank';
    const allBooks = books();
    let bookId = Number(r.params.get('book')) || (allBooks[0] && allBooks[0].id) || 0;
    if (!allBooks.some((b) => b.id === bookId)) bookId = allBooks[0] ? allBooks[0].id : 0;
    const lessonId = Number(r.params.get('lesson')) || 0;
    const book = allBooks.find((b) => b.id === bookId);

    App.setCrumbs([{ label: 'آزمون‌ساز و بانک سؤال' }]);
    document.title = 'معلم‌یار · آزمون‌ساز';

    root.innerHTML = `<div class="page">
      ${UI.pageHead({
        eyebrow: 'کارگاه آزمون',
        eyebrowIcon: 'file-text',
        title: 'آزمون‌ساز و بانک سؤال',
        subtitle: 'سؤال‌ها را دسته‌بندی کنید و با چند کلیک آزمون چاپی بسازید.',
        actions: `<button class="btn btn-sm" id="newBook">${icon('plus')} بانک جدید</button>
          <button class="btn btn-primary btn-sm" id="newPaper">${icon('file-plus')} آزمون چاپی جدید</button>`,
      })}
      <div class="tabs mb-2">
        <button class="tab ${tab === 'bank' ? 'active' : ''}" data-etab="bank">${icon('book-open')} بانک سؤال <span class="tab-count">${U.toFa(allBooks.reduce((s, b) => s + Number(b.question_count), 0))}</span></button>
        <button class="tab ${tab === 'papers' ? 'active' : ''}" data-etab="papers">${icon('printer')} آزمون‌های چاپی</button>
      </div>
      <div id="examBody"></div>
    </div>`;

    root.querySelectorAll('[data-etab]').forEach((btn) => btn.addEventListener('click', () => App.go('/exam-bank?tab=' + btn.getAttribute('data-etab') + (bookId ? '&book=' + bookId : ''))));
    root.querySelector('#newBook').addEventListener('click', () => bookForm(null));
    root.querySelector('#newPaper').addEventListener('click', () => openPaperBuilder(null, bookId));

    const body = root.querySelector('#examBody');
    if (tab === 'papers') renderPapers(body, allBooks);
    else renderBank(body, allBooks, book, lessonId);
  };

  /* ------------------------------ bank ---------------------------------- */
  function renderBank(body, allBooks, book, lessonId) {
    if (!allBooks.length) {
      body.innerHTML = `<div class="panel panel-pad">${UI.emptyState({
        icon: 'book-open', title: 'بانک سؤالی وجود ندارد',
        text: 'یک بانک سؤال برای درس و پایهٔ خود بسازید؛ سپس فصل‌ها و سؤال‌ها را اضافه کنید.',
        action: `<button class="btn btn-primary" id="emptyNewBook">${icon('plus')} ساخت اولین بانک</button>`,
      })}</div>`;
      body.querySelector('#emptyNewBook').addEventListener('click', () => bookForm(null));
      return;
    }

    const bookLessons = lessons(book.id);
    const selectedLesson = bookLessons.some((l) => l.id === lessonId) ? lessonId : 0;
    const questions = App.db.all(`
      SELECT q.*, l.title AS lesson_title,
        (SELECT COUNT(*) FROM exam_paper_questions epq WHERE epq.question_id = q.id) AS used_count
      FROM questions q JOIN question_lessons l ON l.id = q.lesson_id
      WHERE q.book_id = ? ${selectedLesson ? 'AND q.lesson_id = ' + selectedLesson : ''}
      ORDER BY l.order_index, l.id, q.id`, [book.id]);

    body.innerHTML = `<div class="grid-3">
      <div class="panel" style="align-self:start">
        <div class="panel-head"><h2>${icon('book-open')} بانک‌ها</h2><span class="chip">${U.toFa(allBooks.length)}</span></div>
        <div class="panel-body flush">
          <div class="list">${allBooks.map((b) => `<button class="list-row" data-book="${b.id}" style="width:100%;text-align:start;border:0;background:${b.id === book.id ? 'var(--primary-softer)' : 'transparent'};cursor:pointer">
            <span class="row-icon ${b.id === book.id ? '' : 'info'}">${icon('book')}</span>
            <span class="row-main">
              <span class="row-title">${U.esc(b.title)} ${b.id === book.id ? '<span class="chip chip-primary">فعال</span>' : ''}</span>
              <span class="row-sub"><span>${U.toFa(b.lesson_count)} فصل</span><span>${U.toFa(b.question_count)} سؤال</span></span>
            </span>
            <span class="icon-btn" data-book-menu="${b.id}" style="width:28px;height:28px">${icon('more-vertical')}</span>
          </button>`).join('')}</div>
        </div>
        <div class="panel-foot"><button class="btn btn-sm btn-soft btn-block" id="addBookInline">${icon('plus')} افزودن بانک</button></div>
      </div>

      <div class="panel" style="grid-column:span 2;align-self:start">
        <div class="panel-head">
          <h2>${icon('layers')} ${U.esc(book.title)} <span class="chip">${U.esc(book.grade_level || 'بدون پایه')}</span></h2>
          <button class="btn btn-primary btn-sm" id="addQuestion">${icon('plus')} سؤال جدید</button>
        </div>
        <div class="panel-body">
          <div class="row wrap mb-2">
            <button class="chip ${!selectedLesson ? 'chip-primary' : ''}" data-lesson="0" style="cursor:pointer">همهٔ فصل‌ها</button>
            ${bookLessons.map((l) => `<button class="chip ${selectedLesson === l.id ? 'chip-primary' : ''}" data-lesson="${l.id}" style="cursor:pointer">${U.esc(l.title)}</button>`).join('')}
            <button class="chip" id="addLesson" style="cursor:pointer">${icon('plus')} فصل جدید</button>
            ${bookLessons.length ? `<button class="chip" id="manageLessons" style="cursor:pointer">${icon('settings')} مدیریت فصل‌ها</button>` : ''}
          </div>
          ${book.description ? `<div class="text-xs muted mb-2">${U.esc(book.description)}</div>` : ''}
          <div id="questionList"></div>
        </div>
      </div>
    </div>`;

    body.querySelectorAll('[data-book]').forEach((btn) => btn.addEventListener('click', (e) => {
      if (e.target.closest('[data-book-menu]')) return;
      App.go('/exam-bank?tab=bank&book=' + btn.getAttribute('data-book'));
    }));
    body.querySelectorAll('[data-book-menu]').forEach((menuBtn) => menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = allBooks.find((x) => x.id === Number(menuBtn.getAttribute('data-book-menu')));
      if (!b) return;
      UI.popover(menuBtn, [
        { label: 'ویرایش بانک', icon: 'edit', onClick: () => bookForm(b) },
        { label: 'افزودن فصل', icon: 'plus', onClick: () => lessonForm(b.id, null) },
        { divider: true },
        { label: 'حذف بانک', icon: 'trash', danger: true, onClick: () => deleteBook(b) },
      ], { head: `<strong>${U.esc(b.title)}</strong><small>${U.toFa(b.question_count)} سؤال</small>` });
    }));
    body.querySelectorAll('[data-lesson]').forEach((btn) => btn.addEventListener('click', () => {
      const lid = Number(btn.getAttribute('data-lesson')) || 0;
      App.go(`/exam-bank?tab=bank&book=${book.id}${lid ? '&lesson=' + lid : ''}`);
    }));
    body.querySelector('#addBookInline').addEventListener('click', () => bookForm(null));
    body.querySelector('#addLesson').addEventListener('click', () => lessonForm(book.id, null));
    body.querySelector('#manageLessons')?.addEventListener('click', () => manageLessons(book.id));
    body.querySelector('#addQuestion').addEventListener('click', () => {
      if (!bookLessons.length) { UI.toast('ابتدا یک فصل برای این بانک بسازید.', 'warning'); lessonForm(book.id, null); return; }
      openQuestionForm(book.id, selectedLesson || bookLessons[0].id, null);
    });

    const list = body.querySelector('#questionList');
    list.innerHTML = questions.length ? `<div class="list" style="border:1px solid var(--border);border-radius:14px;overflow:hidden">
      ${questions.map((q, i) => questionRow(q, i)).join('')}
    </div>` : UI.emptyState({
      icon: 'file-plus', title: 'سؤالی در این بخش نیست',
      text: 'با دکمهٔ «سؤال جدید» اولین سؤال را اضافه کنید. برای هر سؤال می‌توانید نوع، بارم و کلید پاسخ تعیین کنید.',
      action: `<button class="btn btn-primary" id="emptyAddQ">${icon('plus')} افزودن سؤال</button>`,
    });
    list.querySelector('#emptyAddQ')?.addEventListener('click', () => {
      if (!bookLessons.length) { lessonForm(book.id, null); return; }
      openQuestionForm(book.id, selectedLesson || bookLessons[0].id, null);
    });
    list.querySelectorAll('[data-q-edit]').forEach((btn) => btn.addEventListener('click', () => {
      const q = questions.find((x) => x.id === Number(btn.getAttribute('data-q-edit')));
      if (q) openQuestionForm(book.id, q.lesson_id, q);
    }));
    list.querySelectorAll('[data-q-del]').forEach((btn) => btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-q-del'));
      UI.confirm({ title: 'حذف سؤال', message: 'این سؤال از بانک و همهٔ آزمون‌های ساخته‌شده حذف می‌شود.', confirmText: 'حذف سؤال' }).then((ok) => {
        if (!ok) return;
        App.db.run('DELETE FROM questions WHERE id = ?', [id]);
        UI.toast('سؤال حذف شد.', 'success');
        App.rerender();
      });
    }));
  }

  function questionRow(q, index) {
    const type = QTYPES[q.type] || QTYPES[2];
    const opts = parseOptions(q);
    const correct = opts.find((o) => o.correct);
    return `<div class="list-row" style="align-items:flex-start">
      <span class="rank-badge" style="margin-top:2px">${U.toFa(index + 1)}</span>
      <div class="row-main">
        <div class="row-title" style="line-height:1.9">${U.esc(q.text).replace(/\n/g, '<br>')}</div>
        <div class="row-sub">
          <span class="chip ${type.tone}" style="font-size:9.5px">${U.esc(type.label)}</span>
          <span>${U.esc(q.lesson_title)}</span>
          <span>${U.esc(DIFFICULTY[Number(q.difficulty) - 1] || 'متوسط')}</span>
          <span>بارم ${U.fmtScore(q.default_score)}</span>
          ${q.used_count ? `<span>در ${U.toFa(q.used_count)} آزمون</span>` : ''}
          ${parseTags(q.tags).map((t) => `<span class="chip" style="font-size:9px">${U.esc(t)}</span>`).join('')}
        </div>
        ${q.type === 1 || q.type === 3 ? `<div class="row wrap mt-1">${opts.map((o, i) => `<span class="chip ${o.correct ? 'chip-success' : ''}" style="font-weight:${o.correct ? 700 : 400}">${LETTERS[i] || i + 1}) ${U.esc(o.text)}</span>`).join('')}</div>` : ''}
        ${q.answer_text ? `<div class="text-xs faint mt-1">${icon('check')} کلید: ${U.esc(q.answer_text)}</div>` : ''}
      </div>
      <div class="row-end" style="flex-direction:column;gap:4px">
        <button class="icon-btn" data-q-edit="${q.id}" style="width:30px;height:30px" title="ویرایش">${icon('edit')}</button>
        <button class="icon-btn" data-q-del="${q.id}" style="width:30px;height:30px" title="حذف">${icon('trash')}</button>
      </div>
    </div>`;
  }

  /* --------------------------- book & lesson ---------------------------- */
  function bookForm(book) {
    const isNew = !book;
    UI.formModal({
      title: isNew ? 'ساخت بانک سؤال' : 'ویرایش بانک سؤال',
      icon: 'book-open',
      values: book || { title: '', grade_level: '', description: '' },
      fields: [
        { name: 'title', label: 'عنوان بانک', required: true, span: 2, placeholder: 'مثلاً: ریاضی پایه هفتم' },
        { name: 'grade_level', label: 'پایه / مقطع', placeholder: 'مثلاً: هفتم' },
        { name: 'description', label: 'توضیح کوتاه', placeholder: 'مثلاً: فصل ۱ تا ۵' },
      ],
      saveText: isNew ? 'ساخت بانک' : 'ذخیره',
      onSubmit(v) {
        if (isNew) {
          const id = App.db.insert('INSERT INTO question_books(title, grade_level, description, created_at) VALUES(?,?,?,?)', [v.title.trim(), v.grade_level.trim(), v.description.trim(), Date.now()]);
          UI.toast('بانک سؤال ساخته شد.', 'success');
          setTimeout(() => App.go('/exam-bank?tab=bank&book=' + id), 80);
        } else {
          App.db.run('UPDATE question_books SET title=?, grade_level=?, description=? WHERE id=?', [v.title.trim(), v.grade_level.trim(), v.description.trim(), book.id]);
          UI.toast('بانک به‌روزرسانی شد.', 'success');
          setTimeout(App.rerender, 60);
        }
      },
    });
  }

  function deleteBook(book) {
    UI.confirm({
      title: 'حذف بانک سؤال',
      message: `بانک «${book.title}» با ${U.toFa(book.lesson_count)} فصل و ${U.toFa(book.question_count)} سؤال حذف می‌شود.`,
      confirmText: 'حذف بانک',
    }).then((ok) => {
      if (!ok) return;
      App.db.run('DELETE FROM question_books WHERE id = ?', [book.id]);
      UI.toast('بانک حذف شد.', 'success');
      App.go('/exam-bank?tab=bank');
    });
  }

  function manageLessons(bookId) {
    const list = lessons(bookId);
    UI.modal({
      title: 'مدیریت فصل‌ها',
      subtitle: `${U.toFa(list.length)} فصل`,
      icon: 'layers',
      body: `<div class="list" style="border:1px solid var(--border);border-radius:14px;overflow:hidden">
        ${list.map((l) => `<div class="list-row">
          <span class="row-icon info">${icon('layers')}</span>
          <span class="row-main"><span class="row-title">${U.esc(l.title)}</span><span class="row-sub"><span>ترتیب ${U.toFa(l.order_index)}</span></span></span>
          <span class="row-end"><button class="icon-btn" data-lesson-edit="${l.id}" title="ویرایش" style="width:30px;height:30px">${icon('edit')}</button><button class="icon-btn" data-lesson-del="${l.id}" title="حذف" style="width:30px;height:30px">${icon('trash')}</button></span>
        </div>`).join('')}
      </div>
      <div class="hint mt-2">${icon('info')} با حذف یک فصل، سؤال‌های همان فصل هم حذف می‌شوند.</div>`,
      footer: `<button class="btn btn-primary" data-add-lesson>${icon('plus')} افزودن فصل</button><button class="btn" data-modal-close>بستن</button>`,
      onMount(body, close) {
        body.querySelector('[data-add-lesson]').addEventListener('click', () => { close(); lessonForm(bookId, null); });
        body.querySelectorAll('[data-lesson-edit]').forEach((btn) => btn.addEventListener('click', () => {
          const l = list.find((x) => x.id === Number(btn.getAttribute('data-lesson-edit')));
          if (l) { close(); lessonForm(bookId, l); }
        }));
        body.querySelectorAll('[data-lesson-del]').forEach((btn) => btn.addEventListener('click', () => {
          const l = list.find((x) => x.id === Number(btn.getAttribute('data-lesson-del')));
          if (!l) return;
          const count = Number((App.db.one('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ?', [l.id]) || {}).n) || 0;
          UI.confirm({
            title: 'حذف فصل',
            message: count ? `فصل «${l.title}» و ${count} سؤال آن حذف شود؟` : `فصل «${l.title}» حذف شود؟`,
            confirmText: 'حذف فصل',
          }).then((ok) => {
            if (!ok) return;
            App.db.tx(() => {
              App.db.run('DELETE FROM questions WHERE lesson_id = ?', [l.id]);
              App.db.run('DELETE FROM question_lessons WHERE id = ?', [l.id]);
            });
            close();
            UI.toast('فصل حذف شد.', 'success');
            App.rerender();
          });
        }));
      },
    });
  }

  function lessonForm(bookId, lesson) {
    const isNew = !lesson;
    UI.formModal({
      title: isNew ? 'افزودن فصل / درس' : 'ویرایش فصل',
      icon: 'layers',
      values: lesson || { title: '', order_index: App.db.one('SELECT COALESCE(MAX(order_index),0)+1 AS n FROM question_lessons WHERE book_id = ?', [bookId]).n },
      fields: [
        { name: 'title', label: 'عنوان فصل', required: true, span: 2, placeholder: 'مثلاً: فصل ۱ — مجموعه‌ها' },
        { name: 'order_index', label: 'ترتیب', type: 'number', min: 1 },
      ],
      saveText: isNew ? 'افزودن فصل' : 'ذخیره',
      onSubmit(v) {
        if (isNew) App.db.insert('INSERT INTO question_lessons(book_id, title, order_index, created_at) VALUES(?,?,?,?)', [bookId, v.title.trim(), U.num(v.order_index, 1) || 1, Date.now()]);
        else App.db.run('UPDATE question_lessons SET title=?, order_index=? WHERE id=?', [v.title.trim(), U.num(v.order_index, 1) || 1, lesson.id]);
        UI.toast('فصل ذخیره شد.', 'success');
        setTimeout(App.rerender, 60);
      },
    });
  }

  /* ----------------------------- questions ------------------------------- */
  function openQuestionForm(bookId, defaultLessonId, question) {
    const isNew = !question;
    const bookLessons = lessons(bookId);
    if (!bookLessons.length) { UI.toast('ابتدا یک فصل بسازید.', 'warning'); return; }
    const baseOpts = question ? parseOptions(question) : [];
    let curType = question ? Number(question.type) : 1;
    const opts = (curType === 1 || curType === 3) && baseOpts.length ? baseOpts
      : curType === 3 ? [{ text: 'درست', correct: true }, { text: 'نادرست', correct: false }]
      : [{ text: '', correct: false }, { text: '', correct: false }, { text: '', correct: false }, { text: '', correct: false }];

    const optionsHTML = () => (curType === 3
      ? `<div id="optionsWrap"><label>پاسخ صحیح</label><div class="row wrap mt-1">
          <label class="switch" style="padding:7px 11px;border:1px solid var(--border);border-radius:10px"><input type="radio" name="correct" value="0" ${opts[0] && opts[0].correct ? 'checked' : ''}><span class="track"></span><span>درست</span></label>
          <label class="switch" style="padding:7px 11px;border:1px solid var(--border);border-radius:10px"><input type="radio" name="correct" value="1" ${opts[1] && opts[1].correct ? 'checked' : ''}><span class="track"></span><span>نادرست</span></label>
        </div><div class="hint">برای سؤال صحیح/غلط، گزینهٔ درست را انتخاب کنید.</div></div>`
      : `<div id="optionsWrap"><label>گزینه‌ها <span class="hint">(گزینهٔ درست را با دکمهٔ رادیو مشخص کنید)</span></label>
          <div id="optsList" style="display:flex;flex-direction:column;gap:7px;margin-top:7px"></div>
          <button type="button" class="btn btn-sm btn-ghost mt-1" id="addOpt">${icon('plus')} افزودن گزینه</button></div>`);

    const m = UI.modal({
      size: 'lg',
      title: isNew ? 'سؤال جدید' : 'ویرایش سؤال',
      subtitle: `${isNew ? 'ثبت' : 'ویرایش'} سؤال در بانک`,
      icon: 'file-plus',
      body: `<form id="qForm" class="form-grid">
        <div class="field span-2"><label>متن سؤال <span class="req">*</span></label><textarea class="textarea" name="text" rows="3" placeholder="متن کامل سؤال…">${U.esc(question ? question.text : '')}</textarea></div>
        <div class="field"><label>فصل</label><select class="select" name="lesson_id">${bookLessons.map((l) => `<option value="${l.id}" ${Number(defaultLessonId) === l.id ? 'selected' : ''}>${U.esc(l.title)}</option>`).join('')}</select></div>
        <div class="field"><label>نوع سؤال</label><select class="select" name="type">${Object.keys(QTYPES).map((k) => `<option value="${k}" ${Number(k) === curType ? 'selected' : ''}>${QTYPES[k].label}</option>`).join('')}</select></div>
        <div class="field"><label>سطح دشواری</label><select class="select" name="difficulty">${DIFFICULTY.map((d, i) => `<option value="${i + 1}" ${Number(question ? question.difficulty : 3) === i + 1 ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div class="field"><label>بارم پیش‌فرض</label><input class="input" type="number" name="default_score" min="0.25" step="0.25" value="${U.attr(question ? question.default_score : 1)}"></div>
        <div class="field span-2" id="optionsSlot">${optionsHTML()}</div>
        <div class="field span-2"><label>کلید / پاسخ تشریحی</label><textarea class="textarea" name="answer_text" rows="2" placeholder="پاسخ صحیح یا راهنمای تصحیح…">${U.esc(question ? question.answer_text : '')}</textarea></div>
        <div class="field span-2"><label>برچسب‌ها</label><input class="input" name="tags" placeholder="مثلاً: مفهومی، تمرین (با ویرگول جدا کنید)" value="${U.attr(question ? question.tags : '')}"></div>
      </form>`,
      footer: `<button class="btn" data-modal-close>انصراف</button><button class="btn btn-primary" id="saveQ">${icon('check')} ${isNew ? 'افزودن سؤال' : 'ذخیره'}</button>`,
      onMount(body, close) {
        const form = body.querySelector('#qForm');
        const typeSel = form.querySelector('[name=type]');
        let correctIndex = Math.max(0, opts.findIndex((o) => o.correct));

        function renderOpts() {
          const list = body.querySelector('#optsList');
          if (!list) return;
          list.innerHTML = opts.map((o, i) => `<div class="row" data-opt="${i}">
            <input type="radio" name="correct" value="${i}" ${i === correctIndex ? 'checked' : ''} style="accent-color:var(--primary);width:17px;height:17px">
            <input class="input" data-opt-text="${i}" value="${U.attr(o.text)}" placeholder="متن گزینه ${LETTERS[i] || i + 1}">
            <button type="button" class="icon-btn" data-opt-del="${i}" style="width:30px;height:30px" title="حذف گزینه">${icon('x')}</button>
          </div>`).join('');
          list.querySelectorAll('[data-opt-text]').forEach((inp) => inp.addEventListener('input', () => {
            opts[Number(inp.getAttribute('data-opt-text'))].text = inp.value;
          }));
          list.querySelectorAll('input[name=correct]').forEach((rad) => rad.addEventListener('change', () => { correctIndex = Number(rad.value); }));
          list.querySelectorAll('[data-opt-del]').forEach((btn) => btn.addEventListener('click', () => {
            if (opts.length <= 2) { UI.toast('حداقل دو گزینه لازم است.', 'warning'); return; }
            opts.splice(Number(btn.getAttribute('data-opt-del')), 1);
            correctIndex = Math.min(correctIndex, opts.length - 1);
            renderOpts();
          }));
        }

        renderOpts();
        body.querySelector('#addOpt')?.addEventListener('click', () => {
          opts.push({ text: '', correct: false });
          renderOpts();
        });

        typeSel.addEventListener('change', () => {
          const next = Number(typeSel.value);
          curType = next;
          if (next === 3) {
            opts.length = 0;
            opts.push({ text: 'درست', correct: true }, { text: 'نادرست', correct: false });
            correctIndex = 0;
            body.querySelector('#optionsSlot').innerHTML = optionsHTML();
          } else if (next === 1 && (opts.length < 2 || opts.every((o) => !o.text))) {
            opts.length = 0;
            for (let i = 0; i < 4; i++) opts.push({ text: '', correct: false });
            correctIndex = 0;
            body.querySelector('#optionsSlot').innerHTML = optionsHTML();
            renderOpts();
            body.querySelector('#addOpt')?.addEventListener('click', () => { opts.push({ text: '', correct: false }); renderOpts(); });
          } else {
            body.querySelector('#optionsSlot').innerHTML = optionsHTML();
            renderOpts();
            body.querySelector('#addOpt')?.addEventListener('click', () => { opts.push({ text: '', correct: false }); renderOpts(); });
          }
        });

        body.querySelector('#saveQ').addEventListener('click', () => {
          const text = form.querySelector('[name=text]').value.trim();
          if (!text) { UI.toast('متن سؤال را وارد کنید.', 'warning'); form.querySelector('[name=text]').focus(); return; }
          const qType = Number(typeSel.value);
          const chosen = body.querySelector('#optionsSlot input[name=correct]:checked');
          if (chosen) correctIndex = Number(chosen.value) || 0;
          if (qType === 1 || qType === 3) {
            opts.forEach((o) => o.correct = false);
            if (opts[correctIndex]) opts[correctIndex].correct = true;
            if (opts.filter((o) => o.text.trim()).length < 2) { UI.toast('حداقل دو گزینه را تکمیل کنید.', 'warning'); return; }
          }
          const payload = {
            lesson_id: Number(form.querySelector('[name=lesson_id]').value),
            type: qType,
            text,
            answer_text: form.querySelector('[name=answer_text]').value.trim(),
            difficulty: Number(form.querySelector('[name=difficulty]').value) || 3,
            default_score: U.num(form.querySelector('[name=default_score]').value, 1) || 1,
            tags: form.querySelector('[name=tags]').value.trim(),
            options_json: qType === 1 || qType === 3 ? JSON.stringify(opts.filter((o) => o.text.trim())) : '[]',
          };
          if (isNew) {
            App.db.insert('INSERT INTO questions(book_id, lesson_id, type, text, answer_text, difficulty, default_score, tags, options_json, created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
              [bookId, payload.lesson_id, payload.type, payload.text, payload.answer_text, payload.difficulty, payload.default_score, payload.tags, payload.options_json, Date.now()]);
            UI.toast('سؤال به بانک اضافه شد.', 'success');
          } else {
            App.db.run('UPDATE questions SET lesson_id=?, type=?, text=?, answer_text=?, difficulty=?, default_score=?, tags=?, options_json=? WHERE id=?',
              [payload.lesson_id, payload.type, payload.text, payload.answer_text, payload.difficulty, payload.default_score, payload.tags, payload.options_json, question.id]);
            UI.toast('سؤال ذخیره شد.', 'success');
          }
          close();
          setTimeout(App.rerender, 60);
        });
      },
    });
  }

  /* ----------------------------- papers --------------------------------- */
  function renderPapers(body, allBooks) {
    const papers = App.db.all(`
      SELECT p.*, b.title AS book_title,
        (SELECT COUNT(*) FROM exam_paper_questions epq WHERE epq.paper_id = p.id) AS question_count,
        COALESCE((SELECT SUM(epq.score) FROM exam_paper_questions epq WHERE epq.paper_id = p.id), 0) AS total_score
      FROM exam_papers p LEFT JOIN question_books b ON b.id = p.book_id
      ORDER BY p.created_at DESC`);

    body.innerHTML = `<div class="panel">
      <div class="panel-head">
        <h2>${icon('printer')} آزمون‌های چاپی <span class="chip">${U.toFa(papers.length)}</span></h2>
        <button class="btn btn-primary btn-sm" id="addPaper">${icon('plus')} ساخت آزمون چاپی</button>
      </div>
      <div class="panel-body ${papers.length ? 'flush' : ''}">
        ${papers.length ? `<div class="list">${papers.map((p) => `<div class="list-row">
          <span class="row-icon violet">${icon('file-text')}</span>
          <div class="row-main">
            <div class="row-title">${U.esc(p.title)}</div>
            <div class="row-sub">
              <span>${U.esc(p.book_title || 'بدون بانک')}</span>
              <span>${U.toFa(p.question_count)} سؤال</span>
              <span>بارم کل ${U.fmtScore(p.total_score)}</span>
              ${p.exam_date ? `<span>${U.esc(p.exam_date)}</span>` : ''}
              ${p.duration_minutes ? `<span>${U.toFa(p.duration_minutes)} دقیقه</span>` : ''}
            </div>
          </div>
          <div class="row-end">
            <button class="btn btn-sm btn-soft" data-paper-edit="${p.id}">${icon('edit')} ویرایش</button>
            <button class="btn btn-sm" data-paper-print="${p.id}">${icon('printer')} چاپ</button>
            <button class="icon-btn" data-paper-menu="${p.id}" style="width:32px;height:32px">${icon('more-vertical')}</button>
          </div>
        </div>`).join('')}</div>` : UI.emptyState({
          icon: 'file-plus', title: 'آزمون چاپی نساخته‌اید',
          text: 'از سؤال‌های بانک، یک آزمون بسازید و نسخهٔ چاپی یا پاسخنامهٔ آن را دریافت کنید.',
          action: `<button class="btn btn-primary" id="emptyAddPaper">${icon('plus')} ساخت آزمون</button>`,
        })}
      </div>
    </div>`;

    body.querySelector('#addPaper').addEventListener('click', () => openPaperBuilder(null, allBooks[0] ? allBooks[0].id : 0));
    body.querySelector('#emptyAddPaper')?.addEventListener('click', () => openPaperBuilder(null, allBooks[0] ? allBooks[0].id : 0));
    body.querySelectorAll('[data-paper-edit]').forEach((btn) => btn.addEventListener('click', () => {
      openPaperBuilder(papers.find((p) => p.id === Number(btn.getAttribute('data-paper-edit'))), null);
    }));
    body.querySelectorAll('[data-paper-print]').forEach((btn) => btn.addEventListener('click', () => {
      const p = papers.find((x) => x.id === Number(btn.getAttribute('data-paper-print')));
      if (p) printPaper(p, !!p.show_answers);
    }));
    body.querySelectorAll('[data-paper-menu]').forEach((btn) => btn.addEventListener('click', (e) => {
      const p = papers.find((x) => x.id === Number(btn.getAttribute('data-paper-menu')));
      if (!p) return;
      UI.popover(btn, [
        { label: 'چاپ سؤال‌ها', icon: 'printer', onClick: () => printPaper(p, false) },
        { label: 'چاپ پاسخنامه', icon: 'check-circle', onClick: () => printPaper(p, true) },
        { label: 'ویرایش آزمون', icon: 'edit', onClick: () => openPaperBuilder(p, null) },
        { divider: true },
        { label: 'حذف آزمون', icon: 'trash', danger: true, onClick: () => {
          UI.confirm({ message: 'این آزمون چاپی حذف شود؟', confirmText: 'حذف' }).then((ok) => {
            if (!ok) return;
            App.db.run('DELETE FROM exam_papers WHERE id = ?', [p.id]);
            UI.toast('آزمون حذف شد.', 'success');
            App.rerender();
          });
        } },
      ], { head: `<strong>${U.esc(p.title)}</strong><small>${U.toFa(p.question_count)} سؤال · بارم ${U.fmtScore(p.total_score)}</small>` });
    }));
  }

  function openPaperBuilder(paper, presetBookId) {
    const isNew = !paper;
    const allBooks = books();
    if (!allBooks.length) { UI.toast('ابتدا یک بانک سؤال بسازید.', 'warning'); return; }
    let bookId = paper ? paper.book_id : (presetBookId || allBooks[0].id);
    if (!allBooks.some((b) => b.id === bookId)) bookId = allBooks[0].id;

    const existing = {};
    if (paper) App.db.all('SELECT * FROM exam_paper_questions WHERE paper_id = ?', [paper.id]).forEach((row) => existing[row.question_id] = row);

    const m = UI.modal({
      size: 'xl',
      title: isNew ? 'ساخت آزمون چاپی' : 'ویرایش آزمون چاپی',
      subtitle: 'سؤال‌ها را انتخاب کنید و بارم هر سؤال را تعیین کنید.',
      icon: 'file-plus',
      body: `<form id="paperForm" class="form-grid">
        <div class="field span-2"><label>عنوان آزمون <span class="req">*</span></label><input class="input" name="title" value="${U.attr(paper ? paper.title : '')}" placeholder="مثلاً: آزمون فصل ۱ ریاضی هفتم"></div>
        <div class="field"><label>بانک سؤال</label><select class="select" id="paperBook">${allBooks.map((b) => `<option value="${b.id}" ${b.id === bookId ? 'selected' : ''}>${U.esc(b.title)}</option>`).join('')}</select></div>
        <div class="field"><label>تاریخ آزمون</label><input class="input" name="exam_date" value="${U.attr(paper ? paper.exam_date : U.todayJalali())}" placeholder="۱۴۰۴/۰۹/۱۸"></div>
        <div class="field"><label>مدت آزمون (دقیقه)</label><input class="input" type="number" min="0" name="duration_minutes" value="${U.attr(paper ? paper.duration_minutes : 45)}"></div>
        <div class="field"><label>نمایش پاسخنامه در چاپ</label><label class="switch" style="margin-top:4px"><input type="checkbox" name="show_answers" ${paper && paper.show_answers ? 'checked' : ''}><span class="track"></span><span>پاسخنامه همراه آزمون چاپ شود</span></label></div>
        <div class="field span-2"><label>توضیحات / دستورالعمل</label><textarea class="textarea" name="instructions" rows="2" placeholder="مثلاً: با دقت بخوانید و پاسخ‌ها را در برگهٔ پاسخ وارد کنید.">${U.esc(paper ? paper.instructions : '')}</textarea></div>
        <div class="field span-2">
          <div class="row between"><label>انتخاب سؤال‌ها</label><span class="chip" id="paperTotal">بارم کل: ۰</span></div>
          <div id="paperQuestions" style="margin-top:8px;max-height:44vh;overflow:auto;border:1px solid var(--border);border-radius:14px;padding:10px"></div>
        </div>
      </form>`,
      footer: `<button class="btn" data-modal-close>انصراف</button><button class="btn btn-primary" id="savePaper">${icon('check')} ${isNew ? 'ساخت آزمون' : 'ذخیره'}</button>`,
      onMount(body, close) {
        const bookSel = body.querySelector('#paperBook');
        const wrap = body.querySelector('#paperQuestions');
        const totalChip = body.querySelector('#paperTotal');

        function currentTotal() {
          let total = 0;
          wrap.querySelectorAll('[data-pick]:checked').forEach((chk) => {
            const row = chk.closest('[data-pick-row]');
            const sc = row.querySelector('[data-pick-score]');
            total += U.num(sc.value, 0);
          });
          totalChip.textContent = 'بارم کل: ' + U.fmtScore(total);
        }

        function renderQuestions() {
          const bid = Number(bookSel.value);
          const ls = lessons(bid);
          if (!ls.length) {
            wrap.innerHTML = `<div class="empty" style="padding:24px"><p>این بانک هنوز فصلی ندارد.</p></div>`;
            return;
          }
          const qs = App.db.all(`SELECT q.*, l.title AS lesson_title FROM questions q JOIN question_lessons l ON l.id = q.lesson_id
            WHERE q.book_id = ? ORDER BY l.order_index, l.id, q.id`, [bid]);
          if (!qs.length) {
            wrap.innerHTML = `<div class="empty" style="padding:24px"><p>سؤالی در این بانک نیست.</p></div>`;
            return;
          }
          wrap.innerHTML = ls.map((l) => {
            const group = qs.filter((q) => q.lesson_id === l.id);
            if (!group.length) return '';
            return `<div style="margin-bottom:12px">
              <div class="row" style="font-size:11px;font-weight:700;color:var(--primary-ink);margin-bottom:5px">${icon('layers')} ${U.esc(l.title)}</div>
              ${group.map((q) => {
                const ex = existing[q.id];
                const checked = ex ? 'checked' : '';
                return `<div class="row" data-pick-row style="padding:7px 9px;border-radius:9px;background:var(--surface-2);margin-bottom:4px;align-items:flex-start">
                  <label class="row" style="flex:1;gap:8px;cursor:pointer;align-items:flex-start">
                    <input type="checkbox" data-pick value="${q.id}" ${checked} style="width:16px;height:16px;margin-top:2px;accent-color:var(--primary)">
                    <span style="flex:1;font-size:11.5px;line-height:1.8">${U.esc(q.text).slice(0, 160)}${q.text.length > 160 ? '…' : ''}
                      <span class="chip" style="font-size:9px">${QTYPES[q.type] ? QTYPES[q.type].label : 'سؤال'}</span></span>
                  </label>
                  <input class="input" type="number" data-pick-score min="0" step="0.25" value="${U.attr(ex ? ex.score : q.default_score)}" style="width:72px;padding:4px 7px;font-size:11px">
                </div>`;
              }).join('')}
            </div>`;
          }).join('');
          wrap.querySelectorAll('[data-pick], [data-pick-score]').forEach((el) => el.addEventListener('change', currentTotal));
          currentTotal();
        }

        bookSel.addEventListener('change', () => { bookId = Number(bookSel.value); renderQuestions(); });
        renderQuestions();

        body.querySelector('#savePaper').addEventListener('click', () => {
          const form = body.querySelector('#paperForm');
          const title = form.querySelector('[name=title]').value.trim();
          if (!title) { UI.toast('عنوان آزمون را وارد کنید.', 'warning'); return; }
          const picks = [...wrap.querySelectorAll('[data-pick]:checked')].map((chk) => {
            const row = chk.closest('[data-pick-row]');
            return { id: Number(chk.value), score: U.num(row.querySelector('[data-pick-score]').value, 1) };
          });
          if (!picks.length) { UI.toast('حداقل یک سؤال انتخاب کنید.', 'warning'); return; }
          const payload = [
            title,
            bookId,
            form.querySelector('[name=exam_date]').value.trim(),
            U.num(form.querySelector('[name=duration_minutes]').value, 0),
            form.querySelector('[name=instructions]').value.trim(),
            form.querySelector('[name=show_answers]').checked ? 1 : 0,
          ];
          let pid = paper ? paper.id : 0;
          App.db.tx(() => {
            if (isNew) {
              pid = App.db.insert('INSERT INTO exam_papers(title, book_id, lesson_id, exam_date, duration_minutes, instructions, show_answers, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?)',
                [title, bookId, null, ...payload.slice(2), Date.now(), Date.now()]);
            } else {
              App.db.run('UPDATE exam_papers SET title=?, book_id=?, exam_date=?, duration_minutes=?, instructions=?, show_answers=?, updated_at=? WHERE id=?',
                [...payload, Date.now(), paper.id]);
              App.db.run('DELETE FROM exam_paper_questions WHERE paper_id = ?', [paper.id]);
            }
            picks.forEach((p, i) => {
              App.db.run('INSERT INTO exam_paper_questions(paper_id, question_id, order_index, score) VALUES(?,?,?,?)', [pid, p.id, i + 1, p.score]);
            });
          });
          close();
          UI.toast(isNew ? 'آزمون چاپی ساخته شد.' : 'آزمون ذخیره شد.', 'success');
          setTimeout(() => App.go('/exam-bank?tab=papers'), 80);
        });
      },
    });
  }

  function printPaper(paper, withAnswers) {
    const qs = App.db.all(`
      SELECT q.*, epq.score, epq.order_index, l.title AS lesson_title
      FROM exam_paper_questions epq
      JOIN questions q ON q.id = epq.question_id
      LEFT JOIN question_lessons l ON l.id = q.lesson_id
      WHERE epq.paper_id = ? ORDER BY epq.order_index, epq.id`, [paper.id]);
    if (!qs.length) { UI.toast('این آزمون سؤالی ندارد.', 'warning'); return; }
    const total = qs.reduce((s, q) => s + (Number(q.score) || 0), 0);

    const questionsHTML = qs.map((q, i) => {
      const opts = parseOptions(q);
      return `<div style="margin-bottom:14px;break-inside:avoid">
        <div style="display:flex;gap:8px;align-items:flex-start">
          <b style="min-width:20px">${U.toFa(i + 1)}.</b>
          <div style="flex:1">
            <div style="font-size:11.5px;line-height:2">${U.esc(q.text).replace(/\n/g, '<br>')}
              <span style="color:#64748b;font-size:10px">(${U.fmtScore(q.score)} نمره)</span></div>
            ${q.type === 1 || q.type === 3 ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:3px 16px;margin-top:5px;font-size:11px">
              ${opts.map((o, oi) => `<span>${LETTERS[oi] || oi + 1}) ${U.esc(o.text)}</span>`).join('')}
            </div>` : q.type === 4 ? `<div style="border-bottom:1px dotted #94a3b8;height:22px;margin-top:8px"></div>` : `<div style="height:46px;border-bottom:1px dotted #cbd5e1;margin-top:8px"></div>`}
          </div>
        </div>
      </div>`;
    }).join('');

    const answersHTML = qs.map((q, i) => {
      const opts = parseOptions(q);
      let ans = q.answer_text || '';
      if (!ans && (q.type === 1 || q.type === 3)) {
        const idx = opts.findIndex((o) => o.correct);
        ans = idx >= 0 ? (LETTERS[idx] || idx + 1) + ') ' + opts[idx].text : '—';
      }
      return `<div style="display:flex;gap:8px;padding:5px 0;border-bottom:1px solid #e5e7eb;font-size:11px">
        <b style="min-width:20px">${U.toFa(i + 1)}.</b><span>${U.esc(ans || '—')}</span>
      </div>`;
    }).join('');

    const html = `<div class="report-paper">
      <div class="rp-head">
        <div>
          <div style="font-size:10px;letter-spacing:.14em;color:#64748b">${U.esc(App.state.profile.org || 'معلم‌یار')}</div>
          <h2>${U.esc(paper.title)}${withAnswers ? ' — پاسخنامه' : ''}</h2>
        </div>
        <div style="text-align:end;font-size:10.5px;color:#475569;line-height:1.9">
          <div>نام و نام خانوادگی: ..........................</div>
          <div>کلاس: ................... &nbsp; نمره: ...................</div>
        </div>
      </div>
      <div class="rp-meta">
        <span>تاریخ: <b>${U.esc(paper.exam_date || '—')}</b></span>
        <span>مدت: <b>${paper.duration_minutes ? U.toFa(paper.duration_minutes) + ' دقیقه' : '—'}</b></span>
        <span>تعداد سؤال: <b>${U.toFa(qs.length)}</b></span>
        <span>بارم کل: <b>${U.fmtScore(total)}</b></span>
        <span>معلم: <b>${U.esc(App.state.profile.name || '—')}</b></span>
      </div>
      ${paper.instructions ? `<div style="padding:10px 24px 0;font-size:10.5px;color:#334155">${icon('info')} ${U.esc(paper.instructions)}</div>` : ''}
      <div style="padding:16px 24px">
        ${withAnswers ? answersHTML : questionsHTML}
      </div>
      <div class="rp-foot"><span>${withAnswers ? 'پاسخنامهٔ آزمون' : 'آزمون'} — معلم‌یار</span><span>موفق باشید 🌟</span></div>
    </div>`;
    UI.printHTML(html);
  }
})();
