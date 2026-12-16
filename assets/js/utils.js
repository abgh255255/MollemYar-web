/* ==========================================================================
   Utils, icons, formatting, grading
   ========================================================================== */
(function () {
  const App = (window.App = window.App || {});
  App.views = App.views || {};

  /* ----------------------------- icons ---------------------------------- */
  const P = {
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'arrow-left': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
    school: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6M9 10h.01M15 10h.01"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    'graduation-cap': '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h4"/>',
    'clipboard-list': '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 10h.01M9 14h.01M9 18h.01M13 10h4M13 14h4M13 18h4"/>',
    'check-square': '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    'calendar-days': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-7"/>',
    'bar-chart': '<path d="M3 20h18M7 20V10M12 20V4M17 20v-7"/>',
    'pie-chart': '<path d="M21.2 15.9A10 10 0 1 1 8.1 2.8"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    'alert-circle': '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    timer: '<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
    stopwatch: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6M12 2v3"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-2.5-2h-.5a2.5 2.5 0 0 0 0 5h1a2.5 2.5 0 0 1 0 5H12a2.5 2.5 0 0 1-2.5-2M12 5v2M12 17v2"/>',
    shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
    ruler: '<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0L2.7 16.7a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4Z"/><path d="m7 12 2 2M10 9l2 2M13 6l2 2M4 15l2 2"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
    'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3Z"/>',
    'more-vertical': '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    'more-horizontal': '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2l-5-4.9 6.9-1L12 2Z"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.5 12.9 17 22l-5-3-5 3 1.5-9.1"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1 1.2A3 3 0 0 0 7 21h10a3 3 0 0 0-2-2.8c-.5-.2-1-.6-1-1.2v-2.3M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.8a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2.1Z"/>',
    'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/><path d="M8 9h8M8 13h5"/>',
    send: '<path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/>',
    'arrow-right-left': '<path d="m16 3 4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    'external-link': '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    play: '<path d="m6 3 14 9-14 9V3Z"/>',
    pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    notebook: '<path d="M2 6h4M2 10h4M2 14h4M2 18h4"/><rect x="6" y="2" width="16" height="20" rx="2"/><path d="M10 6h8M10 10h8M10 14h5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',
    sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    percent: '<path d="m19 5-14 14M6.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17.5 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/>',
    weight: '<circle cx="12" cy="5" r="3"/><path d="M6.5 8h11l3 13h-17l3-13Z"/>',
    thermometer: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0Z"/>',
    'arrow-right-left': '<path d="m16 3 4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
    'folder': '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7l-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z"/>',
    archive: '<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9M10 13h4"/>',
    'refresh-cw': '<path d="M21 2v6h-6M3 22v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L21 8M21 15a9 9 0 0 1-14.9 3.4L3 16"/>',
    'arrow-up-right': '<path d="M7 17 17 7M7 7h10v10"/>',
    'trending-up': '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    'trending-down': '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
    'user-check': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    'user-x': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 8 5 5M22 8l-5 5"/>',
    'clipboard-check': '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    'file-plus': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15h6"/>',
    'file-down': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/>',
    'shield-check': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    'help-circle': '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    'log-in': '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
    'move': '<path d="m5 9-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
  };

  function icon(name, cls) {
    const body = P[name] || P.info;
    return `<span data-icon="1" class="${cls || ''}" aria-hidden="true"><svg viewBox="0 0 24 24">${body}</svg></span>`;
  }
  function hydrateIcons(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-icon]:not([data-icon="1"])').forEach((el) => {
      const name = el.getAttribute('data-icon');
      el.setAttribute('data-icon', '1');
      el.innerHTML = `<svg viewBox="0 0 24 24">${P[name] || P.info}</svg>`;
    });
    scope.querySelectorAll('[data-icon-name]').forEach((el) => {
      const name = el.getAttribute('data-icon-name');
      el.innerHTML = `<svg viewBox="0 0 24 24">${P[name] || P.info}</svg>`;
    });
  }
  App.icon = icon;
  App.hydrateIcons = hydrateIcons;

  /* ----------------------------- text ----------------------------------- */
  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function toFa(value) {
    return String(value == null ? '' : value).replace(/[0-9]/g, (d) => FA_DIGITS[+d]);
  }
  function toEn(value) {
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function attr(value) { return esc(value).replace(/`/g, '&#96;'); }
  function normalizeText(v) {
    return String(v == null ? '' : v).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').trim().toLowerCase();
  }
  function firstName(full) {
    const s = String(full || '').trim();
    return s.split(/\s+/)[0] || '؟';
  }
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '؟';
    if (parts.length === 1) return parts[0].slice(0, 1);
    return (parts[0][0] || '') + (parts[1][0] || '');
  }
  function pad2(n) { return String(n).padStart(2, '0'); }

  /* ----------------------------- numbers -------------------------------- */
  function num(value, fallback) {
    const n = parseFloat(toEn(String(value == null ? '' : value).replace(/[^0-9.\-]/g, '')));
    return Number.isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }
  function round(n, d) {
    const p = Math.pow(10, d == null ? 2 : d);
    return Math.round((Number(n) || 0) * p) / p;
  }
  function fmt(n, d) {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    const v = round(n, d == null ? 2 : d);
    return toFa(String(v).replace(/\.00$/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''));
  }
  function fmtScore(n) {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    return toFa(round(n, 2).toString());
  }
  function pct(part, total) {
    if (!total) return 0;
    return Math.max(0, Math.min(100, (part / total) * 100));
  }

  /* ----------------------------- dates ---------------------------------- */
  function parseDate(value) {
    if (value instanceof Date) return value;
    const s = toEn(String(value || '').trim()).replace(/[.\-]/g, '/');
    const m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
    if (m) {
      // treat as jalali-ish; JS Date can't parse, use for display only
      return null;
    }
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const jalaliFormatter = (() => {
    try {
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'numeric', day: 'numeric' });
    } catch (e) { return null; }
  })();
  function todayJalali() {
    try {
      const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const get = (t) => (parts.find((p) => p.type === t) || {}).value;
      return `${get('year')}/${get('month')}/${get('day')}`;
    } catch (e) {
      const d = new Date();
      return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
    }
  }
  function todayJalaliFa() {
    try {
      return jalaliFormatter ? jalaliFormatter.format(new Date()) : toFa(todayJalali());
    } catch (e) { return toFa(todayJalali()); }
  }
  function jalaliWeekday() {
    try {
      return new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(new Date());
    } catch (e) { return ''; }
  }
  function relativeTime(ts) {
    if (!ts) return '';
    const diff = Date.now() - Number(ts);
    if (diff < 60000) return 'همین حالا';
    if (diff < 3600000) return toFa(Math.floor(diff / 60000)) + ' دقیقه پیش';
    if (diff < 86400000) return toFa(Math.floor(diff / 3600000)) + ' ساعت پیش';
    if (diff < 604800000) return toFa(Math.floor(diff / 86400000)) + ' روز پیش';
    return toFa(new Date(Number(ts)).toLocaleDateString('fa-IR'));
  }
  function sortPersian(arr, key) {
    return arr.slice().sort((a, b) => String(a[key] || '').localeCompare(String(b[key] || ''), 'fa'));
  }

  /* ----------------------------- grading -------------------------------- */
  const GRADING = {
    20: { id: 20, title: 'نمره از ۲۰', short: '۲۰', max: 20, qualitative: false },
    100: { id: 100, title: 'نمره از ۱۰۰', short: '۱۰۰', max: 100, qualitative: false },
    10: { id: 10, title: 'نمره از ۱۰', short: '۱۰', max: 10, qualitative: false },
    q4: { id: 'q4', title: 'کیفی ۴ سطحی', short: 'کیفی', max: 20, qualitative: true },
    q5: { id: 'q5', title: 'کیفی ۵ سطحی', short: 'کیفی', max: 20, qualitative: true },
    desc: { id: 'desc', title: 'توصیفی', short: 'توصیفی', max: 20, qualitative: true },
  };
  const QUAL_OPTIONS = {
    q4: [
      { label: 'راضی', value: 20 }, { label: 'خوب', value: 15 }, { label: 'متوسط', value: 10 }, { label: 'ناراضی', value: 5 },
    ],
    q5: [
      { label: 'راضی', value: 20 }, { label: 'خیلی خوب', value: 16 }, { label: 'خوب', value: 13 }, { label: 'متوسط', value: 10 }, { label: 'ناراضی', value: 6 },
    ],
    desc: [
      { label: 'خیلی خوب', value: 20 }, { label: 'خوب', value: 15 }, { label: 'نسبتاً مطلوب', value: 10 }, { label: 'نیاز به تلاش بیشتر', value: 5 },
    ],
  };
  function gradingInfo(type) {
    return GRADING[type] || GRADING[20];
  }
  function normalizeScore(score, type) {
    const s = Number(score) || 0;
    if (s <= 0) return 0;
    const t = String(type);
    const info = gradingInfo(t);
    if (info.qualitative) return Math.max(0, Math.min(20, s));
    if (t === '100') return Math.max(0, Math.min(20, s * 0.2));
    if (t === '10') return Math.max(0, Math.min(20, s * 2));
    return Math.max(0, Math.min(20, s));
  }
  function qualitativeLabel(normalized, type) {
    const n = Number(normalized) || 0;
    if (type === 'q4') return n >= 17.5 ? 'راضی' : n >= 12.5 ? 'خوب' : n >= 7.5 ? 'متوسط' : 'ناراضی';
    if (type === 'desc') return n >= 17.5 ? 'خیلی خوب' : n >= 12.5 ? 'خوب' : n >= 7.5 ? 'نسبتاً مطلوب' : 'نیاز به تلاش بیشتر';
    if (type === 'q5') return n >= 18 ? 'راضی' : n >= 14.5 ? 'خیلی خوب' : n >= 11.5 ? 'خوب' : n >= 8.5 ? 'متوسط' : 'ناراضی';
    return n >= 17.5 ? 'راضی' : n >= 12.5 ? 'خوب' : n >= 7.5 ? 'متوسط' : 'ناراضی';
  }
  /** Display entered score according to grading type */
  function displayScore(score, type) {
    if (score == null || score === '' || !Number.isFinite(Number(score))) return '—';
    const info = gradingInfo(type);
    if (info.qualitative) return qualitativeLabel(Number(score), type);
    return fmtScore(Number(score));
  }
  function scoreClass(normalized) {
    if (normalized == null || !Number.isFinite(Number(normalized))) return '';
    const n = Number(normalized);
    if (n >= 15) return 'good';
    if (n >= 10) return 'mid';
    return 'bad';
  }
  App.GRADING = GRADING;
  App.QUAL_OPTIONS = QUAL_OPTIONS;
  App.gradingInfo = gradingInfo;
  App.normalizeScore = normalizeScore;
  App.qualitativeLabel = qualitativeLabel;
  App.displayScore = displayScore;
  App.scoreClass = scoreClass;

  /* ----------------------------- misc ----------------------------------- */
  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }
  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
  function uuid() { return 'id-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function downloadText(text, filename, mime) {
    downloadBlob(new Blob([text], { type: mime || 'text/plain;charset=utf-8' }), filename);
  }
  function csvEscape(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
  function toCSV(rows) {
    return '\uFEFF' + rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
  }
  function colorFor(seed) {
    const colors = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#2563eb', '#65a30d', '#0d9488'];
    let h = 0;
    const s = String(seed || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return colors[h % colors.length];
  }
  function fileToDataURL(file, maxSize) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (!maxSize) return resolve(reader.result);
        const img = new Image();
        img.onload = () => {
          const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.round(img.width * ratio);
          const h = Math.round(img.height * ratio);
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  function bytesToSize(bytes) {
    if (!bytes) return '۰';
    const units = ['بایت', 'کیلوبایت', 'مگابایت'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    return toFa((bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0)) + ' ' + units[i];
  }

  /* -------------------------- Excel (XLSX) ------------------------------- */
  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    files.forEach((f) => {
      const nameBytes = enc.encode(f.name);
      const data = f.data instanceof Uint8Array ? f.data : enc.encode(String(f.data));
      const crc = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      const dv = new DataView(local.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, 0, true);
      dv.setUint16(12, 0x21, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      parts.push(local, data);

      const cd = new Uint8Array(46 + nameBytes.length);
      const dv2 = new DataView(cd.buffer);
      dv2.setUint32(0, 0x02014b50, true);
      dv2.setUint16(4, 20, true);
      dv2.setUint16(6, 20, true);
      dv2.setUint16(8, 0x0800, true);
      dv2.setUint16(10, 0, true);
      dv2.setUint16(12, 0, true);
      dv2.setUint16(14, 0x21, true);
      dv2.setUint32(16, crc, true);
      dv2.setUint32(20, data.length, true);
      dv2.setUint32(24, data.length, true);
      dv2.setUint16(28, nameBytes.length, true);
      dv2.setUint32(42, offset, true);
      cd.set(nameBytes, 46);
      central.push(cd);
      offset += local.length + data.length;
    });
    const cdSize = central.reduce((s, x) => s + x.length, 0);
    const end = new Uint8Array(22);
    const dv3 = new DataView(end.buffer);
    dv3.setUint32(0, 0x06054b50, true);
    dv3.setUint16(8, files.length, true);
    dv3.setUint16(10, files.length, true);
    dv3.setUint32(12, cdSize, true);
    dv3.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xmlEsc(v) {
    return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  }
  function colName(n) {
    let s = '';
    n = Number(n) || 0;
    while (n >= 0) { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; }
    return s;
  }
  function colIndex(ref) {
    const m = /^([A-Z]+)/.exec(String(ref || ''));
    if (!m) return 0;
    let n = 0;
    for (let i = 0; i < m[1].length; i++) n = n * 26 + (m[1].charCodeAt(i) - 64);
    return n - 1;
  }
  function sheetXml(rows, widths) {
    const body = (rows || []).map((row, r) => {
      const cells = (row || []).map((value, c) => {
        const ref = colName(c) + (r + 1);
        if (value == null || value === '') return '';
        if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
        if (typeof value === 'boolean') return `<c r="${ref}" t="b"><v>${value ? 1 : 0}</v></c>`;
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(value)}</t></is></c>`;
      }).join('');
      return `<row r="${r + 1}">${cells}</row>`;
    }).join('');
    const cols = Array.isArray(widths) && widths.length
      ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Number(w) || 14}" customWidth="1"/>`).join('')}</cols>`
      : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>${cols}<sheetData>${body}</sheetData></worksheet>`;
  }
  function xlsxBlob(sheets) {
    const list = (sheets || []).filter(Boolean);
    if (!list.length) throw new Error('هیچ برگه‌ای برای خروجی وجود ندارد.');
    const used = {};
    const files = [];
    const overrides = [];
    const sheetEntries = [];
    const rels = [];
    list.forEach((sheet, i) => {
      let name = String(sheet.name || ('برگه ' + (i + 1))).replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31) || ('برگه ' + (i + 1));
      let base = name;
      let n = 2;
      while (used[name]) { name = (base.slice(0, 28) + ' ' + n).slice(0, 31); n++; }
      used[name] = true;
      const idx = i + 1;
      files.push({ name: `xl/worksheets/sheet${idx}.xml`, data: sheetXml(sheet.rows, sheet.widths) });
      overrides.push(`<Override PartName="/xl/worksheets/sheet${idx}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      sheetEntries.push(`<sheet name="${xmlEsc(name)}" sheetId="${idx}" r:id="rId${idx}"/>`);
      rels.push(`<Relationship Id="rId${idx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx}.xml"/>`);
    });
    const styleId = list.length + 1;
    rels.push(`<Relationship Id="rId${styleId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`);
    files.push({
      name: 'xl/workbook.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetEntries.join('')}</sheets></workbook>`,
    });
    files.push({
      name: 'xl/_rels/workbook.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`,
    });
    files.push({
      name: 'xl/styles.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0"/></styleSheet>`,
    });
    files.push({
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${overrides.join('')}</Types>`,
    });
    files.push({
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    });
    return zipStore(files);
  }
  function downloadXlsx(sheets, filename) {
    downloadBlob(xlsxBlob(sheets), filename || ('export-' + todayJalali().replace(/\//g, '-') + '.xlsx'));
  }
  function decodeText(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) {
      try { return new TextDecoder('utf-16be').decode(bytes.subarray(2)); } catch (e) { /* fall through */ }
    }
    const utf8 = new TextDecoder('utf-8').decode(bytes);
    if (utf8.includes('\uFFFD')) {
      try {
        const legacy = new TextDecoder('windows-1256').decode(bytes);
        if (!legacy.includes('\uFFFD')) return legacy;
      } catch (e) { /* fall through */ }
    }
    return utf8;
  }
  function parseCsvText(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    const s = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (quoted) {
        if (ch === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; }
          else quoted = false;
        } else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',' || ch === '\t' || ch === ';') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch === '\r') { /* skip */ }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  async function unzipEntries(buffer) {
    const u8 = new Uint8Array(buffer);
    const dv = new DataView(buffer);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('فایل اکسل معتبر نیست.');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const entries = {};
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true);
      const csize = dv.getUint32(off + 20, true);
      const nameLen = dv.getUint16(off + 28, true);
      const extraLen = dv.getUint16(off + 30, true);
      const commentLen = dv.getUint16(off + 32, true);
      const localOff = dv.getUint32(off + 42, true);
      const name = new TextDecoder().decode(u8.slice(off + 46, off + 46 + nameLen));
      const lnameLen = dv.getUint16(localOff + 26, true);
      const lextraLen = dv.getUint16(localOff + 28, true);
      const start = localOff + 30 + lnameLen + lextraLen;
      entries[name] = { method, comp: u8.slice(start, start + csize) };
      off += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }
  async function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error('مرورگر شما از خواندن فایل اکسل پشتیبانی نمی‌کند. لطفاً از فایل CSV استفاده کنید.');
    const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function entryText(entries, name) {
    const e = entries[name];
    if (!e) return null;
    const data = e.method === 0 ? e.comp : await inflateRaw(e.comp);
    return new TextDecoder('utf-8').decode(data);
  }
  function parseSheetRows(xml, shared) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('محتوای برگهٔ اکسل خوانده نشد.');
    const out = [];
    const rowEls = Array.from(doc.getElementsByTagName('row'));
    rowEls.forEach((rowEl, idx) => {
      const r = (Number(rowEl.getAttribute('r')) || idx + 1) - 1;
      const arr = [];
      Array.from(rowEl.getElementsByTagName('c')).forEach((c) => {
        const ref = c.getAttribute('r') || '';
        const col = ref ? colIndex(ref) : arr.length;
        const t = c.getAttribute('t');
        let value = '';
        if (t === 'inlineStr') {
          value = Array.from(c.getElementsByTagName('t')).map((x) => x.textContent).join('');
        } else if (t === 's') {
          const v = c.getElementsByTagName('v')[0];
          value = v ? (shared[Number(v.textContent)] || '') : '';
        } else {
          const v = c.getElementsByTagName('v')[0];
          value = v ? v.textContent : Array.from(c.getElementsByTagName('t')).map((x) => x.textContent).join('');
        }
        arr[col] = value;
      });
      for (let i = 0; i < arr.length; i++) if (arr[i] == null) arr[i] = '';
      out[r] = arr;
    });
    for (let i = 0; i < out.length; i++) if (!out[i]) out[i] = [];
    return out;
  }
  async function readSpreadsheet(file) {
    const buffer = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
    const u8 = new Uint8Array(buffer);
    const isZip = u8.length > 4 && u8[0] === 0x50 && u8[1] === 0x4B;
    if (!isZip) {
      return [{ name: 'CSV', rows: parseCsvText(decodeText(u8)) }];
    }
    const entries = await unzipEntries(buffer);
    const wb = await entryText(entries, 'xl/workbook.xml');
    if (!wb) throw new Error('ساختار فایل اکسل شناسایی نشد.');
    const wbDoc = new DOMParser().parseFromString(wb, 'application/xml');
    const sheetEl = wbDoc.getElementsByTagName('sheet')[0];
    let sheetName = sheetEl ? sheetEl.getAttribute('name') : 'Sheet1';
    let sheetPath = 'xl/worksheets/sheet1.xml';
    const relXml = await entryText(entries, 'xl/_rels/workbook.xml.rels');
    if (relXml && sheetEl) {
      const rid = sheetEl.getAttribute('r:id') || sheetEl.getAttribute('id');
      if (rid) {
        const relDoc = new DOMParser().parseFromString(relXml, 'application/xml');
        const rel = Array.from(relDoc.getElementsByTagName('Relationship')).find((x) => x.getAttribute('Id') === rid);
        if (rel) {
          let target = rel.getAttribute('Target') || '';
          target = target.replace(/^\/+/, '').replace(/^xl\//, '');
          sheetPath = 'xl/' + target;
        }
      }
    }
    const shared = [];
    const ssXml = await entryText(entries, 'xl/sharedStrings.xml');
    if (ssXml) {
      const ssDoc = new DOMParser().parseFromString(ssXml, 'application/xml');
      Array.from(ssDoc.getElementsByTagName('si')).forEach((si) => {
        shared.push(Array.from(si.getElementsByTagName('t')).map((x) => x.textContent).join(''));
      });
    }
    const sheetXml = await entryText(entries, sheetPath);
    if (!sheetXml) throw new Error('برگهٔ فعال فایل اکسل پیدا نشد.');
    return [{ name: sheetName, rows: parseSheetRows(sheetXml, shared) }];
  }

  /* --------------------------- SMS deep links ---------------------------- */
  function cleanPhone(phone) {
    let p = toEn(String(phone || '')).replace(/[^\d+]/g, '');
    if (p.startsWith('+98')) p = '0' + p.slice(3);
    else if (p.startsWith('0098')) p = '0' + p.slice(4);
    else if (/^98\d{10}$/.test(p)) p = '0' + p.slice(2);
    return p;
  }
  function smsHref(phone, text) {
    const p = cleanPhone(phone);
    if (!p) return '';
    return 'sms:' + p + (text ? '?body=' + encodeURIComponent(text) : '');
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  function fillTemplate(tpl, vars) {
    return String(tpl || '').replace(/\{([^}]+)\}/g, (m, key) => {
      const k = String(key).trim();
      return vars && vars[k] != null ? String(vars[k]) : m;
    });
  }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, Number(n) || 0)); }

  App.util = {
    toFa, toEn, esc, attr, normalizeText, firstName, initials, pad2,
    num, round, fmt, fmtScore, pct,
    todayJalali, todayJalaliFa, jalaliWeekday, relativeTime, sortPersian,
    debounce, sleep, uuid, clone, downloadBlob, downloadText, toCSV,
    colorFor, fileToDataURL, bytesToSize,
    gradingInfo, normalizeScore, qualitativeLabel, displayScore, scoreClass,
    xlsxBlob, downloadXlsx, readSpreadsheet, parseCsvText,
    cleanPhone, smsHref, copyText, fillTemplate, clamp,
  };
  Object.assign(App, App.util);
})();
