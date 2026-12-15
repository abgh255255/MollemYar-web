/* ==========================================================================
   UI framework: modals, forms, toasts, popovers, charts, printing
   ========================================================================== */
(function () {
  const App = window.App;
  const U = App.util;
  const icon = App.icon;

  /* ----------------------------- toast ---------------------------------- */
  function toast(message, type, timeout) {
    const root = document.getElementById('toastRoot');
    const el = document.createElement('div');
    const t = type || 'success';
    const ic = t === 'success' ? 'check-circle' : t === 'error' ? 'alert-circle' : t === 'warning' ? 'alert' : 'info';
    el.className = 'toast ' + t;
    el.innerHTML = `<span class="toast-icon">${icon(ic)}</span><span>${U.esc(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    }, timeout || 3000);
  }

  /* ----------------------------- modal ---------------------------------- */
  const stack = [];
  let modalSeq = 0;
  function modal(opts) {
    const o = opts || {};
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const size = o.size ? ' modal-' + o.size : '';
    const titleId = 'modalTitle' + (++modalSeq);
    overlay.innerHTML = `
      <div class="modal${size}" role="dialog" aria-modal="true" ${o.title ? `aria-labelledby="${titleId}"` : 'aria-label="پنجره"'}>
        <div class="modal-head">
          ${o.icon ? `<span class="modal-icon">${icon(o.icon)}</span>` : ''}
          <div style="flex:1;min-width:0">
            <h2 id="${titleId}">${U.esc(o.title || '')}</h2>
            ${o.subtitle ? `<div class="modal-sub">${U.esc(o.subtitle)}</div>` : ''}
          </div>
          <button class="modal-close" data-modal-close aria-label="بستن">${icon('x')}</button>
        </div>
        <div class="modal-body${o.flush ? ' flush' : ''}">${o.body || ''}</div>
        ${o.footer ? `<div class="modal-foot">${o.footer}</div>` : ''}
      </div>`;
    document.getElementById('modalRoot').appendChild(overlay);
    App.hydrateIcons(overlay);

    let closed = false;
    function close(result) {
      if (closed) return;
      closed = true;
      overlay.classList.add('closing');
      const idx = stack.indexOf(entry);
      if (idx >= 0) stack.splice(idx, 1);
      setTimeout(() => overlay.remove(), 190);
      if (o.onClose) o.onClose(result);
    }
    const entry = { overlay, close };
    stack.push(entry);

    overlay.addEventListener('mousedown', (e) => {
      if (e.target === overlay && o.backdrop !== false) close();
    });
    overlay.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', () => close()));
    overlay.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });

    const bodyEl = overlay.querySelector('.modal-body');
    App.hydrateIcons(bodyEl);
    // Defer so callbacks can safely reference the modal handle returned below.
    if (o.onMount) setTimeout(() => o.onMount(overlay.querySelector('.modal'), close, overlay), 0);
    setTimeout(() => {
      const focusable = overlay.querySelector('input:not([type=hidden]), textarea, select, button');
      if (o.autofocus !== false && focusable) focusable.focus({ preventScroll: true });
    }, 60);
    return { overlay, el: overlay.querySelector('.modal'), body: bodyEl, close };
  }

  function closeTopModal() {
    const top = stack[stack.length - 1];
    if (top) { top.close(); return true; }
    return false;
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length) {
      if (!document.querySelector('.popover')) closeTopModal();
    }
  });

  function confirmDialog(opts) {
    const o = typeof opts === 'string' ? { message: opts } : (opts || {});
    return new Promise((resolve) => {
      let answered = false;
      const m = modal({
        size: 'sm',
        flush: true,
        title: '',
        body: `<div class="confirm-body" style="padding:28px 22px 10px">
          <div class="confirm-icon">${icon(o.danger === false ? 'info' : 'alert')}</div>
          <h2>${U.esc(o.title || 'تأیید عملیات')}</h2>
          <p>${U.esc(o.message || 'آیا از انجام این عملیات مطمئن هستید؟')}</p>
        </div>`,
        footer: `<button class="btn" data-modal-close>${U.esc(o.cancelText || 'انصراف')}</button>
                 <button class="btn ${o.danger === false ? 'btn-primary' : 'btn-danger'}" data-confirm>${U.esc(o.confirmText || 'تأیید و حذف')}</button>`,
        onMount(body, close) {
          body.closest('.modal').querySelector('[data-confirm]').addEventListener('click', () => {
            answered = true; close(); resolve(true);
          });
        },
        onClose() { if (!answered) resolve(false); },
      });
      // hide empty head
      const head = m.el.querySelector('.modal-head');
      if (head && !o.title) head.style.display = 'none';
    });
  }

  /* --------------------------- form modal ------------------------------- */
  function fieldHTML(f, value) {
    const val = value == null ? '' : value;
    const name = f.name;
    const fid = 'fld_' + name;
    const req = f.required ? ' <span class="req">*</span>' : '';
    let control = '';
    if (f.type === 'textarea') {
      control = `<textarea class="textarea" id="${fid}" name="${name}" rows="${f.rows || 3}" placeholder="${U.attr(f.placeholder || '')}" ${f.required ? 'required' : ''}>${U.esc(val)}</textarea>`;
    } else if (f.type === 'select') {
      control = `<select class="select" id="${fid}" name="${name}" ${f.required ? 'required' : ''}>${(f.options || []).map((op) => {
        const v = typeof op === 'object' ? op.value : op;
        const l = typeof op === 'object' ? op.label : op;
        return `<option value="${U.attr(v)}" ${String(v) === String(val) ? 'selected' : ''}>${U.esc(l)}</option>`;
      }).join('')}</select>`;
    } else if (f.type === 'switch') {
      control = `<label class="switch"><input type="checkbox" name="${name}" ${val ? 'checked' : ''}><span class="track"></span><span>${U.esc(f.switchLabel || '')}</span></label>`;
    } else if (f.type === 'color') {
      control = `<div class="row">${(f.colors || ['#4f46e5', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0f172a']).map((c) =>
        `<button type="button" class="palette-dot" data-color="${c}" style="width:30px;height:30px;border-radius:9px;border:2px solid ${String(val) === c ? 'var(--text)' : 'transparent'};background:${c};cursor:pointer"></button>`).join('')}
        <input type="hidden" name="${name}" value="${U.attr(val)}"></div>`;
    } else if (f.type === 'range') {
      control = `<div class="range-row"><input type="range" class="input" id="${fid}" style="padding:0;border:0;background:transparent" name="${name}" min="${f.min || 0}" max="${f.max || 100}" step="${f.step || 1}" value="${U.attr(val)}"><output style="min-width:36px;font-weight:700">${U.toFa(val)}</output></div>`;
    } else {
      control = `<input class="input" id="${fid}" type="${f.type || 'text'}" name="${name}" value="${U.attr(val)}" placeholder="${U.attr(f.placeholder || '')}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.step != null ? `step="${f.step}"` : ''} ${f.required ? 'required' : ''} ${f.readonly ? 'readonly' : ''}>`;
    }
    const labelled = !['switch', 'color'].includes(f.type);
    return `<div class="field ${f.span === 2 ? 'span-2' : ''}">
      <label ${labelled ? `for="${fid}"` : ''}>${U.esc(f.label || '')}${req}</label>
      ${control}
      ${f.hint ? `<div class="hint">${U.esc(f.hint)}</div>` : ''}
    </div>`;
  }

  function formModal(opts) {
    const o = opts || {};
    const fields = o.fields || [];
    const values = o.values || {};
    const body = `<form id="formModal${Date.now()}" class="${o.grid === false ? '' : 'form-grid'}" novalidate>
      ${fields.map((f) => fieldHTML(f, values[f.name] != null ? values[f.name] : f.value)).join('')}
      ${o.extraHTML || ''}
    </form>`;
    const m = modal({
      title: o.title,
      subtitle: o.subtitle,
      icon: o.icon,
      size: o.size || (fields.length > 6 ? 'lg' : undefined),
      body,
      footer: `${o.extraFooter || ''}<button class="btn" data-form-cancel>${U.esc(o.cancelText || 'انصراف')}</button>
               <button class="btn btn-primary" data-form-save>${icon('check')} ${U.esc(o.saveText || 'ذخیره')}</button>`,
      onMount(bodyEl, close) {
        const form = bodyEl.querySelector('form');
        // color pickers
        bodyEl.querySelectorAll('[data-color]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const color = btn.getAttribute('data-color');
            const hidden = btn.parentElement.querySelector('input[type=hidden]');
            if (hidden) hidden.value = color;
            btn.parentElement.querySelectorAll('[data-color]').forEach((b) => b.style.borderColor = 'transparent');
            btn.style.borderColor = 'var(--text)';
          });
        });
        bodyEl.querySelectorAll('input[type=range]').forEach((input) => {
          const out = input.parentElement.querySelector('output');
          input.addEventListener('input', () => { if (out) out.textContent = U.toFa(input.value); });
        });
        function collect() {
          const result = {};
          form.querySelectorAll('[name]').forEach((input) => {
            if (input.type === 'checkbox') result[input.name] = input.checked;
            else result[input.name] = input.value;
          });
          return result;
        }
        function submit() {
          const data = collect();
          for (const f of fields) {
            if (f.required && !String(data[f.name] || '').trim()) {
              toast(`«${f.label}» را وارد کنید.`, 'warning');
              const input = form.querySelector(`[name="${f.name}"]`);
              if (input) input.focus();
              return;
            }
          }
          const result = o.onSubmit ? o.onSubmit(data, close) : true;
          if (result !== false) close(data);
        }
        bodyEl.querySelector('[data-form-save]').addEventListener('click', submit);
        bodyEl.querySelector('[data-form-cancel]').addEventListener('click', () => close());
        form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
        form.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'color') { e.preventDefault(); submit(); }
        });
        if (o.onMount) o.onMount(bodyEl, close, collect);
      },
      onClose: o.onClose,
    });
    return m;
  }

  /* ----------------------------- popover -------------------------------- */
  function popover(anchor, items, opts) {
    const o = opts || {};
    closePopover();
    const el = document.createElement('div');
    el.className = 'popover';
    el.innerHTML = `${o.head ? `<div class="popover-head">${o.head}</div>` : ''}
      ${items.map((it, i) => it.divider ? '<div class="popover-divider"></div>' :
        `<button class="popover-item ${it.danger ? 'danger' : ''}" data-idx="${i}">${it.icon ? icon(it.icon) : ''}<span>${U.esc(it.label)}</span></button>`).join('')}`;
    document.getElementById('popoverRoot').appendChild(el);
    App.hydrateIcons(el);
    const rect = anchor.getBoundingClientRect();
    const w = 230;
    let left = rect.left;
    if (document.documentElement.dir === 'rtl') left = rect.right - w;
    left = Math.max(8, Math.min(window.innerWidth - w - 8, left));
    let top = rect.bottom + 6;
    if (top + el.offsetHeight > window.innerHeight - 8) top = Math.max(8, rect.top - el.offsetHeight - 6);
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.querySelectorAll('[data-idx]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const it = items[+btn.getAttribute('data-idx')];
        closePopover();
        if (it && it.onClick) it.onClick();
      });
    });
    setTimeout(() => document.addEventListener('mousedown', outside), 0);
    function outside(e) { if (!el.contains(e.target) && !anchor.contains(e.target)) closePopover(); }
    el._outside = outside;
    return el;
  }
  function closePopover() {
    const el = document.querySelector('.popover');
    if (el) {
      if (el._outside) document.removeEventListener('mousedown', el._outside);
      el.remove();
    }
  }

  /* ----------------------------- printing ------------------------------- */
  function printHTML(html) {
    const root = document.getElementById('printRoot');
    root.innerHTML = `<div class="print-sheet">${html}</div>`;
    setTimeout(() => {
      window.print();
      setTimeout(() => { root.innerHTML = ''; }, 600);
    }, 80);
  }

  /* ----------------------------- components ----------------------------- */
  function avatar(name, photo, size, color) {
    const cls = size ? ' avatar-' + size : '';
    const c = color || U.colorFor(name);
    if (photo) {
      return `<span class="avatar${cls}" style="border-color:${c}22"><img src="${U.attr(photo)}" alt=""></span>`;
    }
    return `<span class="avatar${cls}" style="--av:${c}">${U.esc(U.initials(name))}</span>`;
  }

  function emptyState(o) {
    return `<div class="empty">
      <div class="empty-icon">${icon(o.icon || 'sparkles')}</div>
      <h2>${U.esc(o.title || '')}</h2>
      <p>${U.esc(o.text || '')}</p>
      ${o.action || ''}
    </div>`;
  }

  function pageHead(o) {
    return `<div class="page-head">
      <div>
        ${o.eyebrow ? `<div class="eyebrow">${o.eyebrowIcon ? icon(o.eyebrowIcon) : ''}${U.esc(o.eyebrow)}</div>` : ''}
        <h1 class="page-title">${U.esc(o.title || '')}</h1>
        ${o.subtitle ? `<div class="page-sub">${o.subtitle}</div>` : ''}
      </div>
      ${o.actions ? `<div class="page-actions">${o.actions}</div>` : ''}
    </div>`;
  }

  function statCard(o) {
    return `<div class="stat ${o.tone ? 'tone-' + o.tone : ''}">
      <div class="stat-icon">${icon(o.icon || 'activity')}</div>
      <div class="stat-body">
        <div class="stat-value">${o.value}</div>
        <div class="stat-label">${U.esc(o.label || '')}</div>
      </div>
      ${o.trend ? `<span class="stat-trend">${o.trend}</span>` : ''}
    </div>`;
  }

  function scorePill(normalized, extra) {
    return `<span class="score-pill ${App.scoreClass(normalized)}">${U.fmtScore(normalized)}${extra ? ' ' + extra : ''}</span>`;
  }

  function chip(text, tone, iconName) {
    return `<span class="chip ${tone ? 'chip-' + tone : ''}">${iconName ? icon(iconName) : ''}${U.esc(text)}</span>`;
  }

  /* ----------------------------- charts --------------------------------- */
  function lineChart(values, labels, opts) {
    const o = opts || {};
    const w = 640, h = o.height || 200, pad = 30;
    const max = o.max || 20;
    const n = values.length;
    if (!n) return `<div class="empty" style="padding:30px"><p>داده‌ای برای نمایش نیست.</p></div>`;
    const stepX = n > 1 ? (w - pad * 2) / (n - 1) : 0;
    const y = (v) => h - pad - (Math.max(0, Math.min(max, v)) / max) * (h - pad * 2);
    const pts = values.map((v, i) => [pad + i * stepX, y(v)]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L${(pad + (n - 1) * stepX).toFixed(1)},${h - pad} L${pad},${h - pad} Z`;
    const grid = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const yy = pad + t * (h - pad * 2);
      const val = Math.round(max * (1 - t) * 10) / 10;
      return `<line class="grid-line" x1="${pad}" y1="${yy}" x2="${w - pad}" y2="${yy}"></line>
        <text x="${w - pad + 4}" y="${yy + 3}">${U.toFa(val)}</text>`;
    }).join('');
    const dots = pts.map((p, i) => `<circle class="dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.6"><title>${U.esc(labels[i] || '')}: ${U.fmtScore(values[i])}</title></circle>`).join('');
    const xlabels = labels.map((l, i) => n > 6 && i % 2 ? '' : `<text x="${(pad + i * stepX).toFixed(1)}" y="${h - 8}" text-anchor="middle">${U.esc(String(l).slice(0, 14))}</text>`).join('');
    return `<div class="chart-wrap"><svg class="chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">
      <defs><linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--primary)" stop-opacity=".28"/>
        <stop offset="100%" stop-color="var(--primary)" stop-opacity=".02"/>
      </linearGradient></defs>
      ${grid}<path class="area" d="${area}"></path><path class="line" d="${line}"></path>${dots}${xlabels}
    </svg></div>`;
  }

  function barList(items, opts) {
    const o = opts || {};
    const max = o.max || Math.max.apply(null, items.map((i) => i.value).concat([1]));
    return `<div class="bars">${items.map((it) => `<div class="bar-row ${it.tone || ''}">
      <span class="bar-label" title="${U.attr(it.label)}">${U.esc(it.label)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${(it.value / max) * 100}%"></div></div>
      <span class="bar-value">${it.display != null ? it.display : U.fmt(it.value)}</span>
    </div>`).join('')}</div>`;
  }

  function ring(value, max, label) {
    const p = Math.max(0, Math.min(100, (value / (max || 20)) * 100));
    return `<div class="ring" style="--val:${p}"><span>${U.fmtScore(value)}</span></div>`;
  }

  App.ui = {
    toast, modal, closeTopModal, confirm: confirmDialog, formModal, popover, closePopover,
    printHTML, avatar, emptyState, pageHead, statCard, scorePill, chip,
    lineChart, barList, ring, fieldHTML,
  };
  App.toast = toast;
})();
