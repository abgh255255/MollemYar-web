/* ==========================================================================
   SQLite database layer (sql.js) + IndexedDB persistence + demo data
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const IDB_NAME = 'mollemyar-web';
  const IDB_STORE = 'kv';
  const DB_KEY = 'sqlite-db';
  const SCHEMA_VERSION = 1;

  let SQL = null;
  let db = null;
  let idb = null;
  let saveTimer = null;
  let statusCb = null;
  let dirty = false;

  /* --------------------------- IndexedDB -------------------------------- */
  function openIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(IDB_STORE)) d.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function idbGet(key) {
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }
  function idbPut(key, value) {
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }
  function idbDel(key) {
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  /* ----------------------------- schema --------------------------------- */
  const SCHEMA = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
  CREATE TABLE IF NOT EXISTS schools (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    level TEXT DEFAULT '',
    gender TEXT DEFAULT '',
    shift TEXT DEFAULT '',
    address TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    color TEXT DEFAULT '#4f46e5',
    academic_year TEXT DEFAULT '',
    term INTEGER DEFAULT 1,
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS classrooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    subject TEXT DEFAULT '',
    grade TEXT DEFAULT '',
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    father_name TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    photo TEXT DEFAULT '',
    national_id TEXT DEFAULT '',
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS attendance_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    session_number INTEGER DEFAULT 1,
    date TEXT DEFAULT '',
    description TEXT DEFAULT '',
    term INTEGER DEFAULT 1,
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS attendance_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status INTEGER DEFAULT 0,
    UNIQUE(session_id, student_id)
  );
  CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    exam_number INTEGER DEFAULT 1,
    title TEXT NOT NULL,
    date TEXT DEFAULT '',
    grading_type TEXT DEFAULT '20',
    category TEXT DEFAULT '',
    term INTEGER DEFAULT 1,
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS exam_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    score REAL DEFAULT 0,
    normalized REAL DEFAULT 0,
    is_absent INTEGER DEFAULT 0,
    note TEXT DEFAULT '',
    UNIQUE(exam_id, student_id)
  );
  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    activity_number INTEGER DEFAULT 1,
    title TEXT NOT NULL,
    date TEXT DEFAULT '',
    grading_type TEXT DEFAULT '20',
    term INTEGER DEFAULT 1,
    is_group INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS activity_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    score REAL DEFAULT 0,
    normalized REAL DEFAULT 0,
    is_absent INTEGER DEFAULT 0,
    note TEXT DEFAULT '',
    UNIQUE(activity_id, student_id)
  );
  CREATE TABLE IF NOT EXISTS disciplinary_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    is_positive INTEGER DEFAULT 0,
    reason TEXT DEFAULT '',
    points INTEGER DEFAULT 1,
    date TEXT DEFAULT '',
    term INTEGER DEFAULT 1,
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS class_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT DEFAULT '',
    date TEXT DEFAULT '',
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS fixed_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    leader_id INTEGER,
    member_ids TEXT DEFAULT '',
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS question_books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    grade_level TEXT DEFAULT '',
    description TEXT DEFAULT '',
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS question_lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES question_books(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    order_index INTEGER DEFAULT 1,
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES question_books(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES question_lessons(id) ON DELETE CASCADE,
    type INTEGER DEFAULT 1,
    text TEXT NOT NULL,
    answer_text TEXT DEFAULT '',
    difficulty INTEGER DEFAULT 3,
    default_score REAL DEFAULT 1,
    tags TEXT DEFAULT '',
    options_json TEXT DEFAULT '[]',
    created_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS exam_papers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    book_id INTEGER,
    lesson_id INTEGER,
    exam_date TEXT DEFAULT '',
    duration_minutes INTEGER DEFAULT 0,
    instructions TEXT DEFAULT '',
    show_answers INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT 0,
    updated_at INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS exam_paper_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    paper_id INTEGER NOT NULL REFERENCES exam_papers(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    order_index INTEGER DEFAULT 1,
    score REAL DEFAULT 1,
    UNIQUE(paper_id, question_id)
  );
  CREATE TABLE IF NOT EXISTS weekly_schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day_of_week INTEGER DEFAULT 0,
    period_number INTEGER DEFAULT 1,
    period_title TEXT DEFAULT '',
    start_time TEXT DEFAULT '',
    end_time TEXT DEFAULT '',
    class_id INTEGER,
    class_name TEXT DEFAULT '',
    subject TEXT DEFAULT '',
    school_name TEXT DEFAULT '',
    room_name TEXT DEFAULT '',
    note TEXT DEFAULT '',
    color TEXT DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS lesson_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subject TEXT DEFAULT '',
    grade TEXT DEFAULT '',
    topic TEXT DEFAULT '',
    duration TEXT DEFAULT '۴۵ دقیقه',
    school_name TEXT DEFAULT '',
    teacher_name TEXT DEFAULT '',
    date TEXT DEFAULT '',
    student_count INTEGER DEFAULT 0,
    general_objective TEXT DEFAULT '',
    cognitive_objectives TEXT DEFAULT '',
    psychomotor_objectives TEXT DEFAULT '',
    affective_objectives TEXT DEFAULT '',
    teaching_methods TEXT DEFAULT '',
    educational_tools TEXT DEFAULT '',
    classroom_model TEXT DEFAULT '',
    introductory_activities TEXT DEFAULT '',
    introductory_time TEXT DEFAULT '۵ دقیقه',
    diagnostic_evaluation TEXT DEFAULT '',
    diagnostic_time TEXT DEFAULT '۵ دقیقه',
    teaching_process TEXT DEFAULT '',
    teaching_time TEXT DEFAULT '۲۰ دقیقه',
    formative_evaluation TEXT DEFAULT '',
    formative_time TEXT DEFAULT '۵ دقیقه',
    assignment_activities TEXT DEFAULT '',
    assignment_time TEXT DEFAULT '۵ دقیقه',
    notes TEXT DEFAULT '',
    created_at INTEGER DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
  CREATE INDEX IF NOT EXISTS idx_classes_school ON classrooms(school_id);
  CREATE INDEX IF NOT EXISTS idx_att_session ON attendance_records(session_id);
  CREATE INDEX IF NOT EXISTS idx_exam_records ON exam_records(exam_id);
  CREATE INDEX IF NOT EXISTS idx_activity_records ON activity_records(activity_id);
  CREATE INDEX IF NOT EXISTS idx_disc_class ON disciplinary_records(class_id);
  CREATE INDEX IF NOT EXISTS idx_questions_lesson ON questions(lesson_id);
  CREATE INDEX IF NOT EXISTS idx_paper_questions ON exam_paper_questions(paper_id);
  `;

  /* ----------------------------- core ----------------------------------- */
  function all(sql, params) {
    const stmt = db.prepare(sql);
    try {
      if (params && params.length) stmt.bind(params);
      const out = [];
      while (stmt.step()) out.push(stmt.getAsObject());
      return out;
    } finally {
      stmt.free();
    }
  }
  function one(sql, params) { return all(sql, params)[0] || null; }
  function run(sql, params) {
    db.run(sql, params || []);
    dirty = true;
    scheduleSave();
    return { changes: db.getRowsModified() };
  }
  function insert(sql, params) {
    run(sql, params);
    const row = one('SELECT last_insert_rowid() AS id');
    return row ? row.id : 0;
  }
  function tx(fn) {
    db.run('BEGIN');
    try {
      const result = fn();
      db.run('COMMIT');
      dirty = true;
      scheduleSave();
      return result;
    } catch (err) {
      try { db.run('ROLLBACK'); } catch (e) {}
      throw err;
    }
  }
  function exec(sql) { db.run(sql); dirty = true; scheduleSave(); }

  function getSetting(key, fallback) {
    const row = one('SELECT value FROM settings WHERE key = ?', [key]);
    if (!row) return fallback;
    return row.value == null ? fallback : row.value;
  }
  function setSetting(key, value) {
    run('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, String(value)]);
  }
  function getJSON(key, fallback) {
    try { return JSON.parse(getSetting(key, JSON.stringify(fallback))); } catch (e) { return fallback; }
  }
  function setJSON(key, value) { setSetting(key, JSON.stringify(value)); }

  /* --------------------------- persistence ------------------------------ */
  function setStatus(state, text) {
    if (typeof statusCb === 'function') statusCb(state, text);
  }
  function scheduleSave() {
    setStatus('saving', 'در حال ذخیره…');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveNow(), 320);
  }
  async function saveNow() {
    if (!db) return;
    clearTimeout(saveTimer);
    try {
      const data = db.export();
      await idbPut(DB_KEY, data);
      dirty = false;
      const t = new Date();
      setStatus('saved', `ذخیره شد · ${U.toFa(String(t.getHours()).padStart(2, '0'))}:${U.toFa(String(t.getMinutes()).padStart(2, '0'))}`);
    } catch (err) {
      console.error('Save failed', err);
      setStatus('error', 'خطا در ذخیره‌سازی');
    }
  }
  function touch() { dirty = true; scheduleSave(); }

  /* ----------------------------- init ----------------------------------- */
  async function init(onStatus) {
    statusCb = onStatus;
    onStatus && onStatus('loading', 'بارگذاری موتور SQLite…');
    SQL = await initSqlJs({
      locateFile: (file) => 'assets/vendor/' + file,
    });
    idb = await openIDB();

    onStatus && onStatus('loading', 'بازکردن پایگاه داده…');
    const saved = await idbGet(DB_KEY);
    if (saved) {
      try {
        const bytes = saved instanceof Uint8Array ? saved : new Uint8Array(saved);
        db = new SQL.Database(bytes);
      } catch (err) {
        console.error('Failed to open database, starting fresh', err);
        db = new SQL.Database();
      }
    } else {
      db = new SQL.Database();
    }
    db.run('PRAGMA foreign_keys = ON;');
    db.run(SCHEMA);
    fixNormalized();
    try {
      const ver = db.exec('PRAGMA user_version');
      const v = ver && ver[0] && ver[0].values && ver[0].values[0] ? ver[0].values[0][0] : 0;
      if (!v) db.run('PRAGMA user_version = ' + SCHEMA_VERSION);
    } catch (e) { /* ignore */ }

    setStatus('saved', 'SQLite · آماده');
    return db;
  }

  async function exportBytes() { return db.export(); }

  // Recompute normalized (0..20) scores from their grading scale. Older builds
  // compared grading type with a number, so 100/10-point scores were stored
  // unscaled; this repairs both demo and imported databases.
  function fixNormalized() {
    try {
      db.run(`
        UPDATE exam_records SET normalized =
          CASE WHEN is_absent = 1 THEN 0 ELSE ROUND(MIN(20, MAX(0, score *
            CASE (SELECT grading_type FROM exams WHERE exams.id = exam_records.exam_id)
              WHEN '100' THEN 0.2 WHEN '10' THEN 2 ELSE 1 END)), 2) END;
        UPDATE activity_records SET normalized =
          CASE WHEN is_absent = 1 THEN 0 ELSE ROUND(MIN(20, MAX(0, score *
            CASE (SELECT grading_type FROM activities WHERE activities.id = activity_records.activity_id)
              WHEN '100' THEN 0.2 WHEN '10' THEN 2 ELSE 1 END)), 2) END;
      `);
    } catch (e) { /* ignore */ }
  }

  async function importBytes(bytes) {
    const next = new SQL.Database(bytes);
    next.run('PRAGMA foreign_keys = ON;');
    next.run(SCHEMA);
    db.close();
    db = next;
    fixNormalized();
    await saveNow();
  }

  async function resetAll() {
    db.close();
    db = new SQL.Database();
    db.run('PRAGMA foreign_keys = ON;');
    db.run(SCHEMA);
    await idbDel(DB_KEY);
    await saveNow();
  }

  App.db = {
    init, all, one, run, insert, tx, exec,
    getSetting, setSetting, getJSON, setJSON,
    touch, saveNow, exportBytes, importBytes, resetAll,
    get raw() { return db; },
    get dirty() { return dirty; },
    SCHEMA_VERSION,
  };

  /* ======================================================================
     Demo data
     ====================================================================== */
  function seedDemo() {
    const now = Date.now();
    const day = 86400000;
    const today = U.todayJalali();
    const y = today.split('/')[0] || '1404';

    tx(() => {
      // --- school 1
      const school1 = insert(`INSERT INTO schools(name, level, gender, shift, address, phone, color, academic_year, term, created_at)
        VALUES(?,?,?,?,?,?,?,?,?,?)`,
        ['دبیرستان شهید بهشتی', 'متوسطه اول', 'پسرانه', 'صبح', 'خیابان امام خمینی، پلاک ۱۲', '021-55443322', '#4f46e5', `${y}-${Number(y) + 1}`, 1, now - 20 * day]);
      const school2 = insert(`INSERT INTO schools(name, level, gender, shift, address, phone, color, academic_year, term, created_at)
        VALUES(?,?,?,?,?,?,?,?,?,?)`,
        ['مدرسه نمونه فاطمه الزهرا', 'متوسطه دوم', 'دخترانه', 'عصر', 'بلوار معلم، کوچه ۴', '021-66554433', '#059669', `${y}-${Number(y) + 1}`, 1, now - 12 * day]);

      const c1 = insert('INSERT INTO classrooms(school_id, name, subject, grade, created_at) VALUES(?,?,?,?,?)', [school1, 'هفتم الف', 'ریاضی', 'هفتم', now - 19 * day]);
      const c2 = insert('INSERT INTO classrooms(school_id, name, subject, grade, created_at) VALUES(?,?,?,?,?)', [school1, 'هشتم ب', 'ریاضی', 'هشتم', now - 18 * day]);
      const c3 = insert('INSERT INTO classrooms(school_id, name, subject, grade, created_at) VALUES(?,?,?,?,?)', [school2, 'دهم تجربی', 'زیست‌شناسی', 'دهم', now - 11 * day]);

      const names1 = [
        ['علی', 'رضایی', 'حسین'], ['محمد', 'احمدی', 'محمود'], ['امیرحسین', 'کریمی', 'ناصر'],
        ['سینا', 'موسوی', 'جواد'], ['پارسا', 'حسینی', 'مهدی'], ['آرش', 'نوری', 'بهرام'],
        ['مهدی', 'صادقی', 'اکبر'], ['کیان', 'شریفی', 'فرهاد'], ['رضا', 'قاسمی', 'اسماعیل'],
        ['بنیامین', 'اکبری', 'غلام'], ['سام', 'یوسفی', 'کاظم'], ['آیدین', 'مرادی', 'سعید'],
      ];
      const names2 = [
        ['زهرا', 'محمدی', 'حمید'], ['فاطمه', 'علوی', 'رضا'], ['ملیکا', 'تهرانی', 'علی'],
        ['نورا', 'کاظمی', 'امیر'], ['آوا', 'جعفری', 'مسعود'], ['یسنا', 'رستمی', 'حسن'],
        ['الینا', 'شمس', 'بابک'], ['هستی', 'فراهانی', 'کاوه'], ['رها', 'امینی', 'سجاد'],
        ['ترنم', 'زمانی', 'میثم'],
      ];
      const students1 = [];
      names1.forEach(([f, l, fa], i) => {
        students1.push(insert('INSERT INTO students(class_id, first_name, last_name, father_name, phone, photo, created_at) VALUES(?,?,?,?,?,?,?)',
          [c1, f, l, fa, '0912' + String(1000000 + i * 137).slice(0, 7), '', now - 19 * day]));
      });
      const students2 = [];
      names2.forEach(([f, l, fa], i) => {
        students2.push(insert('INSERT INTO students(class_id, first_name, last_name, father_name, phone, photo, created_at) VALUES(?,?,?,?,?,?,?)',
          [c2, f, l, fa, '0935' + String(2000000 + i * 211).slice(0, 7), '', now - 18 * day]));
      });
      // a few students in class 3
      ['سارا', 'بهرامی', 'نادر'], ['نیلوفر', 'ایزدی', 'فرید'], ['مهسا', 'خسروی', 'بهرام'],
      ['کیمیا', 'نیک‌پور', 'شهرام'], ['آرمینا', 'پارسا', 'سینا'], ['دیبا', 'ملکی', 'حامد']
        .forEach(([f, l, fa], i) => {
          insert('INSERT INTO students(class_id, first_name, last_name, father_name, phone, photo, created_at) VALUES(?,?,?,?,?,?,?)',
            [c3, f, l, fa, '0919' + String(3000000 + i * 173).slice(0, 7), '', now - 11 * day]);
        });

      // --- exams class 1
      const examDefs = [
        ['آزمون فصل ۱ — مجموعه‌ها', 1, 20, 'آزمون کتبی', 18],
        ['آزمون میان‌ترم', 2, 20, 'آزمون کتبی', 9],
        ['پرسش کلاسی — اعداد صحیح', 3, 'q5', 'پرسش شفاهی', 4],
        ['آزمون فصل ۳ — جبر', 4, 20, 'آزمون کتبی', 1],
      ];
      examDefs.forEach(([title, num, type, cat, daysAgo], idx) => {
        const eid = insert('INSERT INTO exams(class_id, exam_number, title, date, grading_type, category, term, created_at) VALUES(?,?,?,?,?,?,?,?)',
          [c1, num, title, U.toFa(U.todayJalali()), String(type), cat, 1, now - daysAgo * day]);
        students1.forEach((sid, i) => {
          let raw;
          if (type === 'q5') raw = [20, 16, 13, 10, 6][Math.floor(Math.random() * 5)];
          else raw = Math.round((12 + Math.random() * 8) * 2) / 2;
          insert('INSERT INTO exam_records(exam_id, student_id, score, normalized, is_absent, note) VALUES(?,?,?,?,?,?)',
            [eid, sid, raw, U.normalizeScore(raw, String(type)), 0, '']);
        });
      });
      // term 2 exam
      const e2 = insert('INSERT INTO exams(class_id, exam_number, title, date, grading_type, category, term, created_at) VALUES(?,?,?,?,?,?,?,?)',
        [c1, 1, 'آزمون نوبت دوم — هندسه', U.toFa(U.todayJalali()), '20', 'آزمون کتبی', 2, now - 2 * day]);
      students1.forEach((sid, i) => {
        const raw = Math.round((13 + Math.random() * 7) * 2) / 2;
        insert('INSERT INTO exam_records(exam_id, student_id, score, normalized, is_absent, note) VALUES(?,?,?,?,?,?)',
          [e2, sid, raw, U.normalizeScore(raw, '20'), i === 7 ? 1 : 0, '']);
      });

      // --- class 2 exams
      [['آزمون علوم — فصل ۲', 1, 20, 12], ['آزمون علوم — فصل ۴', 2, 100, 3]].forEach(([title, num, type, daysAgo]) => {
        const eid = insert('INSERT INTO exams(class_id, exam_number, title, date, grading_type, category, term, created_at) VALUES(?,?,?,?,?,?,?,?)',
          [c2, num, title, U.toFa(U.todayJalali()), String(type), 'آزمون کتبی', 1, now - daysAgo * day]);
        students2.forEach((sid) => {
          const raw = type === 100 ? Math.round(60 + Math.random() * 38) : Math.round((11 + Math.random() * 9) * 2) / 2;
          insert('INSERT INTO exam_records(exam_id, student_id, score, normalized, is_absent, note) VALUES(?,?,?,?,?,?)',
            [eid, sid, raw, U.normalizeScore(raw, String(type)), 0, '']);
        });
      });

      // --- activities class 1
      [['فعالیت گروهی — ساخت نمودار', 1, 'q4', 14], ['پرسش شفاهی', 2, 'q5', 8], ['تکلیف فصل ۲', 3, 20, 2]].forEach(([title, num, type, daysAgo]) => {
        const aid = insert('INSERT INTO activities(class_id, activity_number, title, date, grading_type, term, is_group, created_at) VALUES(?,?,?,?,?,?,?,?)',
          [c1, num, title, U.toFa(U.todayJalali()), String(type), 1, title.includes('گروهی') ? 1 : 0, now - daysAgo * day]);
        students1.forEach((sid) => {
          let raw;
          if (type === 'q4') raw = [20, 15, 10, 5][Math.floor(Math.random() * 4)];
          else if (type === 'q5') raw = [20, 16, 13, 10, 6][Math.floor(Math.random() * 5)];
          else raw = Math.round((14 + Math.random() * 6) * 2) / 2;
          insert('INSERT INTO activity_records(activity_id, student_id, score, normalized, is_absent, note) VALUES(?,?,?,?,?,?)',
            [aid, sid, raw, U.normalizeScore(raw, String(type)), 0, '']);
        });
      });

      // --- attendance class 1 (3 sessions)
      [2, 4, 6].forEach((daysAgo, idx) => {
        const sidSession = insert('INSERT INTO attendance_sessions(class_id, session_number, date, description, term, created_at) VALUES(?,?,?,?,?,?)',
          [c1, idx + 1, U.toFa(U.todayJalali()), '', 1, now - daysAgo * day]);
        students1.forEach((sid, i) => {
          let status = 0;
          if (idx === 1 && i === 3) status = 1;
          if (idx === 2 && i === 5) status = 1;
          if (idx === 2 && i === 8) status = 2;
          insert('INSERT INTO attendance_records(session_id, student_id, status) VALUES(?,?,?)', [sidSession, sid, status]);
        });
      });

      // --- discipline
      const disc = [
        [students1[1], 1, 'همکاری فعال در کلاس', 2, 3],
        [students1[4], 0, 'صحبت بی‌موقع در کلاس', 1, 4],
        [students1[0], 1, 'ارائهٔ تمرین حل‌شده روی تخته', 3, 6],
        [students1[7], 0, 'عدم انجام تکلیف', 2, 2],
        [students1[2], 1, 'کمک به هم‌کلاسی', 1, 8],
      ];
      disc.forEach(([sid, pos, reason, points, daysAgo]) => {
        insert('INSERT INTO disciplinary_records(class_id, student_id, is_positive, reason, points, date, term, created_at) VALUES(?,?,?,?,?,?,?,?)',
          [c1, sid, pos, reason, points, U.toFa(U.todayJalali()), 1, now - daysAgo * day]);
      });

      // --- notes
      insert('INSERT INTO class_notes(class_id, title, content, date, created_at) VALUES(?,?,?,?,?)',
        [c1, 'جلسهٔ اول — قواعد کلاس', 'قواعد کلاس درس ریاضی: حضور به‌موقع، همراه داشتن دفتر تمرین، مشارکت فعال در حل مسئله و احترام متقابل. تکالیف هر جلسه در پایان همان روز بررسی می‌شود.', U.toFa(U.todayJalali()), now - 18 * day]);
      insert('INSERT INTO class_notes(class_id, title, content, date, created_at) VALUES(?,?,?,?,?)',
        [c1, 'نکته‌های تدریس مجموعه‌ها', 'استفاده از نمودار وِن برای نمایش اشتراک و اجتماع مجموعه‌ها. تمرین‌های صفحهٔ ۲۴ و ۲۵ برای جلسهٔ بعد. دانش‌آموزانی که در تشخیص اعداد صحیح مشکل دارند، تمرین تکمیلی دریافت کنند.', U.toFa(U.todayJalali()), now - 6 * day]);

      // --- fixed groups
      insert('INSERT INTO fixed_groups(class_id, name, leader_id, member_ids, created_at) VALUES(?,?,?,?,?)',
        [c1, 'گروه ۱ — کوشا', students1[0], students1.slice(1, 4).join(','), now - 10 * day]);
      insert('INSERT INTO fixed_groups(class_id, name, leader_id, member_ids, created_at) VALUES(?,?,?,?,?)',
        [c1, 'گروه ۲ — پیشرو', students1[4], students1.slice(5, 8).join(','), now - 10 * day]);

      // --- question bank
      const book1 = insert('INSERT INTO question_books(title, grade_level, description, created_at) VALUES(?,?,?,?)',
        ['ریاضی پایه هفتم', 'هفتم', 'بانک سوالات ریاضی هفتم — فصل ۱ تا ۵', now - 15 * day]);
      const l1 = insert('INSERT INTO question_lessons(book_id, title, order_index, created_at) VALUES(?,?,?,?)', [book1, 'فصل ۱ — مجموعه‌ها', 1, now]);
      const l2 = insert('INSERT INTO question_lessons(book_id, title, order_index, created_at) VALUES(?,?,?,?)', [book1, 'فصل ۲ — اعداد صحیح', 2, now]);
      const l3 = insert('INSERT INTO question_lessons(book_id, title, order_index, created_at) VALUES(?,?,?,?)', [book1, 'فصل ۳ — جبر و معادله', 3, now]);
      const q = [
        [l1, 1, 'اگر A = {۱، ۲، ۳} و B = {۲، ۳، ۴}، اشتراک دو مجموعه کدام است؟', 3, 1, '', JSON.stringify([{ text: '{۱}', correct: false }, { text: '{۲، ۳}', correct: true }, { text: '{۱، ۴}', correct: false }, { text: '{۴}', correct: false }])],
        [l1, 2, 'مجموعهٔ اعداد طبیعی یک‌رقمی زوج را بنویسید.', 2, 1.5, '۲، ۴، ۶، ۸', '[]'],
        [l2, 1, 'حاصل (۵-) + (۳-) برابر است با:', 2, 1, '', JSON.stringify([{ text: '۸-', correct: true }, { text: '۲-', correct: false }, { text: '۲', correct: false }, { text: '۸', correct: false }])],
        [l2, 2, 'آیا حاصل‌ضرب دو عدد منفی، عددی مثبت است؟', 1, 1, '', JSON.stringify([{ text: 'درست', correct: true }, { text: 'نادرست', correct: false }])],
        [l3, 1, 'معادلهٔ ۲x + ۵ = ۱۷ را حل کنید.', 3, 2, 'x = ۶', '[]'],
        [l3, 5, 'یک مسئلهٔ روزمره طراحی کنید که با معادلهٔ درجه اول حل شود و آن را حل کنید.', 4, 3, 'پاسخ تشریحی', '[]'],
      ];
      q.forEach(([lesson, type, text, diff, score, answer, options], i) => {
        insert('INSERT INTO questions(book_id, lesson_id, type, text, answer_text, difficulty, default_score, tags, options_json, created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
          [book1, lesson, type, text, answer, diff, score, i % 2 ? 'تمرین' : 'مفهومی', options, now - i * day]);
      });
      const paper1 = insert('INSERT INTO exam_papers(title, book_id, lesson_id, exam_date, duration_minutes, instructions, show_answers, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?)',
        ['آزمون فصل ۱ ریاضی هفتم', book1, l1, U.toFa(U.todayJalali()), 45, 'با دقت بخوانید و پاسخ‌ها را در برگهٔ پاسخ وارد کنید.', 0, now, now]);
      const qs = all('SELECT id, default_score FROM questions WHERE lesson_id = ? ORDER BY id', [l1]);
      qs.forEach((row, i) => {
        insert('INSERT INTO exam_paper_questions(paper_id, question_id, order_index, score) VALUES(?,?,?,?)', [paper1, row.id, i + 1, row.default_score]);
      });

      // --- schedule
      const sch = [
        [0, 1, 'زنگ اول', '08:00', '08:45', c1, 'هفتم الف', 'ریاضی', 'دبیرستان شهید بهشتی', 'کلاس ۱۰۱'],
        [0, 2, 'زنگ دوم', '08:55', '09:40', c1, 'هفتم الف', 'ریاضی', 'دبیرستان شهید بهشتی', 'کلاس ۱۰۱'],
        [1, 1, 'زنگ اول', '08:00', '08:45', c2, 'هشتم ب', 'ریاضی', 'دبیرستان شهید بهشتی', 'کلاس ۲۰۳'],
        [2, 3, 'زنگ سوم', '10:30', '11:15', c3, 'دهم تجربی', 'زیست‌شناسی', 'مدرسه نمونه فاطمه الزهرا', 'آزمایشگاه'],
        [3, 1, 'زنگ اول', '08:00', '08:45', c1, 'هفتم الف', 'ریاضی', 'دبیرستان شهید بهشتی', 'کلاس ۱۰۱'],
        [4, 2, 'زنگ دوم', '08:55', '09:40', c2, 'هشتم ب', 'ریاضی', 'دبیرستان شهید بهشتی', 'کلاس ۲۰۳'],
      ];
      sch.forEach((r) => {
        insert('INSERT INTO weekly_schedules(day_of_week, period_number, period_title, start_time, end_time, class_id, class_name, subject, school_name, room_name, note, color) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
          [...r, '', '#4f46e5']);
      });

      // --- lesson plan
      insert(`INSERT INTO lesson_plans(title, subject, grade, topic, duration, school_name, teacher_name, date, student_count,
        general_objective, cognitive_objectives, psychomotor_objectives, affective_objectives,
        teaching_methods, educational_tools, classroom_model, introductory_activities, introductory_time,
        diagnostic_evaluation, diagnostic_time, teaching_process, teaching_time, formative_evaluation, formative_time,
        assignment_activities, assignment_time, notes, created_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['طرح درس مجموعه‌ها', 'ریاضی', 'هفتم', 'آشنایی با مفهوم مجموعه و اعمال روی آن', '۴۵ دقیقه',
          'دبیرستان شهید بهشتی', 'معلم‌یار', U.toFa(U.todayJalali()), 12,
          'دانش‌آموزان مفهوم مجموعه، عضو و زیرمجموعه را درک کنند و بتوانند اشتراک و اجتماع دو مجموعه را بیابند.',
          'شناخت نمادهای ریاضی مجموعه‌ها؛ تفکیک اجتماع و اشتراک؛ خواندن نمودار وِن.',
          'رسم صحیح نمودار وِن و نوشتن اعضای مجموعه.',
          'تقویت دقت و نظم در نوشتن پاسخ‌ها و همکاری گروهی.',
          'پرسش و پاسخ، کار گروهی، نمایش با نمودار',
          'تخته، ماژیک رنگی، کاربرگ تمرین',
          'الگوی یادگیری اکتشافی',
          'با نمایش مجموعه‌ای از اشیای کلاس (کتاب، مداد، پاک‌کن) و پرسیدن «چه اشتراکی دارند؟» شروع می‌کنیم.',
          '۵ دقیقه',
          'پرسش از دانش پیشین دربارهٔ اعداد و دسته‌بندی آن‌ها.',
          '۵ دقیقه',
          'مفهوم مجموعه با مثال بیان می‌شود؛ سپس دانش‌آموزان در گروه‌های سه‌نفره اشتراک و اجتماع دو مجموعه را با نمودار وِن تمرین می‌کنند.',
          '۲۵ دقیقه',
          'حل دو تمرین روی تخته توسط دانش‌آموزان و اصلاح اشتباهات.',
          '۵ دقیقه',
          'تمرین‌های صفحهٔ ۲۴ کتاب درسی و نوشتن یک مثال از زندگی روزمره.',
          '۵ دقیقه',
          'به دانش‌آموزان نیازمند توجه، کاربرگ تکمیلی داده شود.',
          now]);
    });
  }

  App.db.seedDemo = seedDemo;

  /* save on hide / unload */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dirty) saveNow();
  });
  window.addEventListener('beforeunload', () => {
    if (dirty) { try { saveNow(); } catch (e) {} }
  });
})();
