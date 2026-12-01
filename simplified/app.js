/* Quality Notifications — simplified variant prototype.
   Figma page 22:2972: 01 / 01a–d (buyer list + views), 02b (buyer detail),
   04b (supplier list), 05b (supplier detail).
   #/buyer[?v=review|overdue|ar|closed] · #/buyer/QN-1042
   #/supplier[?v=mine|overdue|ar|closed] · #/supplier/QN-1042
   Shares seed data with the first prototype (../assets/js/data.js) but keeps its own state. */
(function () {
  'use strict';

  const KEY = 'qn-proto-simplified-v1';
  const CAT = window.QN_CATALOG;
  const KIND = { 'Open': 'info', 'In Progress': 'primary', 'Action Required': 'critical', 'In Buyer Review': 'warning', 'Closed': 'positive' };
  const ME = { buyer: { name: 'Dana Lee', org: 'buyer' }, supplier: { name: 'J. Ortiz', org: 'supplier' } };
  const INSPECTION_URL = { buyer: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/buyer.html', supplier: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/index.html' };
  // Sub-nav "Inspections" tab → each side's Inspections list
  const INSPECTIONS_LIST_URL = { buyer: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/buyer-inspections.html', supplier: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/inspections.html' };

  let S = load();
  let UI = freshUI();
  function freshUI() { return { q: { buyer: '', supplier: '' }, open: {}, editing: null, draft: null, errors: {}, reply: {}, sections: { summary: true }, modal: null, url: {}, urlErr: {}, fileErr: {}, dragOver: null, drawer: null, attOpen: {} }; }
  function seed() {
    const s = JSON.parse(JSON.stringify(window.QN_SEED)); s.v = 1; s.clockMs = new Date(2026, 9, 29, 9, 0).getTime();
    // Frame 05b shows Dana's send-back comment on T5's own thread; the shared seed only logs it as an event.
    const i = s.thread.findIndex(m => m.kind === 'sys' && /sent back T5/.test(m.text));
    s.thread.splice(i + 1, 0, { kind: 'msg', who: 'Dana Lee', org: 'buyer', scope: 'T5', text: 'Show the crimp-gap measurement for the full batch, not just the failed unit.', at: '10/27' });
    return normalizeFiles(s);
  }
  // Task attachments are records here ({ name, size, by, org, at }) so the supplier can manage their own uploads.
  function normalizeFiles(s) {
    const sizes = { 'Containment-log-DC02.xlsx': '48 KB', 'Fixture-calibration-ST3.pdf': '1.2 MB', 'Torque-log-B2610.xlsx': '84 KB', 'Density-test-photos.zip': '6.4 MB' };
    for (const t of s.tasks) t.files = t.files.map(f => typeof f !== 'string' ? f : { name: f, size: sizes[f] || '—', by: t.assignee.replace(' (Apex)', ''), org: 'supplier', at: t.versions.length ? t.versions[t.versions.length - 1].at.slice(0, 10) : '10/29/2026' })
      .map(f => Object.assign({ kind: 'file' }, f, { status: 'done' })); // an upload interrupted by a reload counts as finished
    return s;
  }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return normalizeFiles(s); } catch (e) { /* reseed */ } return seed(); }
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  // ---------- clock + helpers ----------
  const pad = n => String(n).padStart(2, '0');
  function fmt(d) { let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()} ${h}:${pad(d.getMinutes())} ${ap}`; }
  function tick() { const d = new Date(S.clockMs); d.setMinutes(d.getMinutes() + 7); S.clockMs = d.getTime(); return fmt(d); }
  const day = s => s.slice(0, 5), date = s => s.slice(0, 10);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n, alt = '') => `<img src="../assets/icons/${n}.svg" alt="${esc(alt)}">`;
  const chip = (label, kind = 'default', o = {}) => `<span class="chip chip--${kind} chip--o${o.md ? ' chip--md' : ''}">${esc(label)}${o.x ? `<button class="x" type="button" data-act="${o.x.act}" data-i="${o.x.i}" aria-label="Remove ${esc(label)}">×</button>` : ''}</span>`;
  const status = (st, md) => chip(st, KIND[st], { md });
  function btn(label, act, o = {}) {
    const data = Object.entries(o.data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
    return `<button class="btn btn--${o.kind || 'primary'}${o.size ? ' btn--' + o.size : ''}" type="button" data-act="${act}"${data}${o.disabled ? ' disabled' : ''}>${esc(label)}</button>`;
  }
  const task = id => S.tasks.find(t => t.id === id);
  // Defect IDs read as words in the UI: D1 → "Defect 1". Task IDs (T1…) stay short.
  const defName = id => String(id).replace(/^D(\d+)$/, 'Defect $1');
  const defText = s => String(s).replace(/\bD(\d+)\b/g, 'Defect $1');
  const who = (n, role) => role === 'supplier' ? n.replace(' (Apex)', '') : n;
  const verb = t => ({ 'Root Cause': 'Root cause analysis', 'Corrective': 'Corrective action', 'Preventive': 'Preventive action', 'Generic': 'Response' }[t.type]);
  const fileIcon = n => /\.pdf$/i.test(n) ? 'file-pdf-outline' : /\.(jpe?g|png)$/i.test(n) ? 'image-outline' : 'page-blank';

  // ---------- status model (PROPOSAL.md §3) ----------
  function qnStatus() {
    if (S.qn.closed) return 'Closed';
    if (S.qn.submitted) return 'In Buyer Review';
    const st = S.tasks.map(t => t.status);
    if (st.includes('Action Required')) return 'Action Required';
    if (st.every(s => s === 'Open')) return 'Open';
    return 'In Progress';
  }
  const closedCount = () => S.tasks.filter(t => t.status === 'Closed').length;
  const allClosed = () => S.tasks.every(t => t.status === 'Closed');
  const buyerTurn = () => !S.qn.closed && (S.qn.submitted || S.tasks.some(t => t.status === 'In Buyer Review'));
  const supplierTurn = () => !S.qn.closed && !S.qn.submitted && (allClosed() || S.tasks.some(t => ['Open', 'In Progress', 'Action Required'].includes(t.status)));
  const editable = t => !S.qn.submitted && !S.qn.closed && ['Open', 'In Progress', 'Action Required'].includes(t.status);

  function log(actor, text, scope) {
    const at = tick();
    S.history.push({ who: actor, text, at });
    S.thread.push({ kind: 'sys', text: `${actor.replace(' (Apex)', '')} ${text.charAt(0).toLowerCase() + text.slice(1)}`, scope, at: day(at) });
    return at;
  }

  // ======================================================================
  // Chrome (same as the first prototype)
  // ======================================================================
  function buyerHeader() {
    const links = ['Travel & Expenses', 'Requests', 'Orders', 'Inventory', 'Quality', 'Invoices', 'Payments', 'Suppliers', 'Setup'];
    return `<header class="coupa-header"><div class="coupa-header__bar">
        <span class="coupa-header__logo">${icon('coupa-logo', 'Coupa')}</span>
        <button class="coupa-search" type="button" data-toast="Global search is out of scope for this prototype.">${icon('global-search')} What do you need?</button>
        <div class="coupa-header__actions"><button class="pill pill--avatar" type="button" data-toast="Signed in as Dana Lee (Quality Owner).">DL</button>
          <button class="pill" type="button" data-toast="No new notifications.">${icon('bell', 'Notifications')}</button>
          <button class="pill" type="button" data-toast="Cart is empty.">${icon('cart', 'Cart')}</button>
          <button class="pill" type="button" data-toast="Help is out of scope for this prototype.">${icon('help', 'Help')}</button></div></div>
      <nav class="coupa-nav"><button class="home" type="button" data-toast="Home">${icon('home', 'Home')}</button>${links.map(l => l === 'Quality'
        ? `<button class="is-active" type="button" data-href="#/buyer">Quality</button>` : `<button type="button" data-toast="${esc(l)} is out of scope for this prototype.">${esc(l)}</button>`).join('')}</nav></header>`;
  }
  function cspHeader() {
    const links = ['Home', 'Profile', 'Orders', 'Service/Time Sheets', 'ASN', 'Invoices', 'Catalogs', 'Business Performance', 'Sourcing', 'Add-ons', 'Quality', 'Setup'];
    return `<header class="csp-header"><div class="csp-header__bar">
        <span class="logo">${icon('csp-logo', 'Coupa')}</span><span class="portal">Supplier Portal</span><span class="spacer"></span>
        <span class="cap muted">Customer:</span><button class="link" type="button" data-toast="Customer switching is out of scope — this demo is Acme Motors.">Acme Motors</button>
        <button class="semi" type="button" data-toast="Notifications are out of scope for this prototype.">Notifications · 3</button>
        <span class="avatar" title="J. Ortiz, Quality Specialist">JO</span></div>
      <nav class="csp-nav">${links.map(l => l === 'Quality' ? `<button class="is-active" type="button" data-href="#/supplier">Quality</button>`
        : `<button type="button" data-toast="${esc(l)} is out of scope for this prototype.">${esc(l)}</button>`).join('')}</nav></header>`;
  }
  const subnav = role => `<div class="subnav"><button type="button" data-ext="${INSPECTIONS_LIST_URL[role]}">Inspections</button><button class="is-active" type="button" data-href="#/${role}">Defect Notifications</button></div>`;
  const footer = () => `<footer class="footer">${icon('footer-logo', 'Coupa')}<div>Business Spend Management  •  English  •  Accessibility  •  Coupa Cares</div></footer>`;
  function viewAs(role) {
    return `<div class="viewas" aria-label="Switch between supplier and buyer">
      <button type="button" class="${role === 'supplier' ? 'is-active' : ''}" data-href="#/supplier/QN-1042">Supplier</button>
      <button type="button" class="${role === 'buyer' ? 'is-active' : ''}" data-href="#/buyer/QN-1042">Buyer</button>
      <button type="button" data-act="reset" title="Reset the demo to its starting state">↺ Reset</button></div>`;
  }

  // ======================================================================
  // 01 / 01a–d / 04b — list with view tabs
  // ======================================================================
  function rows() {
    const live = { id: '1042', live: true, title: S.qn.title, supplier: S.qn.supplier, customer: S.qn.customer, item: S.qn.item.name, po: '5001 / 1', defects: S.defects.length,
      status: qnStatus(), withBuyer: buyerTurn(), withSupplier: supplierTurn(), due: S.qn.due, reviewer: S.qn.reviewer };
    // List-only fields: request date, reference document (PO or ASN line) and priority.
    const LIST = {
      '1042': { request: S.qn.request, ref: 'PO 5001 / 1', priority: 'Major' },
      '1039': { request: '10/24/2026', ref: 'ASN-77630 / 2', priority: 'Minor' },
      '1036': { request: '10/18/2026', ref: 'PO 4950 / 2', priority: 'Critical' },
      '1031': { request: '10/14/2026', ref: 'ASN-77412 / 1', priority: 'Major' },
      '1028': { request: '10/27/2026', ref: 'PO 4877 / 4', priority: 'Minor' },
      '1024': { request: '10/12/2026', ref: 'ASN-77208 / 1', priority: 'Critical' },
      '1019': { request: '09/30/2026', ref: 'PO 4801 / 2', priority: 'Minor' }
    };
    return [live, ...S.others.map(o => Object.assign({}, o, { id: o.id.replace(/^QN-/, '') }))].map(r => Object.assign(r, LIST[r.id] || {}));
  }
  const VIEWS = {
    buyer: [['open', 'All Open', r => r.status !== 'Closed'], ['review', 'Needs My Review', r => r.withBuyer], ['overdue', 'Overdue', r => r.overdue && r.status !== 'Closed'], ['ar', 'Action Required', r => r.status === 'Action Required'], ['closed', 'Closed', r => r.status === 'Closed']],
    supplier: [['open', 'All Open', r => r.status !== 'Closed'], ['mine', 'Needs My Action', r => r.withSupplier], ['overdue', 'Overdue', r => r.overdue && r.status !== 'Closed'], ['ar', 'Action Required', r => r.status === 'Action Required'], ['closed', 'Closed', r => r.status === 'Closed']]
  };
  function listPage(role, v) {
    const buyer = role === 'buyer', all = rows(), views = VIEWS[role];
    // The list opens on the view that needs this side: Needs My Review (buyer) / Needs My Action (supplier).
    const DEFAULT_VIEW = { buyer: 'review', supplier: 'mine' };
    const view = views.find(x => x[0] === v) || views.find(x => x[0] === DEFAULT_VIEW[role]);
    const q = UI.q[role].trim().toLowerCase();
    const shown = all.filter(view[2]).filter(r => !q || [r.id, r.title, r.supplier, r.item, r.ref, r.priority].join(' ').toLowerCase().includes(q));
    // The list shows three statuses; the tabs and the notification page keep the detailed ones.
    const listStatus = st => st === 'Closed' ? ['Completed', 'positive'] : st === 'Open' ? ['Open', 'info'] : ['In-Process', 'primary'];
    const PRIORITY = { Critical: 'critical', Major: 'warning', Minor: 'default' };
    // Table structure follows the Clarity data table in Figma (247:77239): titled card, search + filter on the right,
    // checkbox column, Actions column, rows-per-page footer. Selecting rows shows the bulk-actions bar.
    const sel = UI.sel || (UI.sel = {});
    const picked = shown.filter(r => sel[r.id]);
    const allOn = shown.length > 0 && picked.length === shown.length;
    const cb = (on, act, id, label) => `<button class="dt2-cb" type="button" role="checkbox" aria-checked="${on}" aria-label="${esc(label)}" data-act="${act}"${id ? ` data-id="${id}"` : ''}>${sicon(on ? 'checkbox-on' : 'checkbox-empty')}</button>`;
    const body = shown.map(r => `<tr class="row-link${sel[r.id] ? ' is-sel' : ''}" data-act="open-qn" data-id="${r.id}">
        <td class="dt2-cbcell">${cb(!!sel[r.id], 'toggle-row', r.id, 'Select ' + r.id)}</td>
        <td><a class="id-link" href="#/${role}/QN-${r.id}" data-act="open-qn" data-id="${r.id}">${r.id}</a></td><td>${esc(r.title)}</td><td>${esc(r.item)}</td><td>${esc(r.supplier)}</td>
        <td>${r.request}</td><td>${chip(...listStatus(r.status))}</td>
        <td><a class="id-link" href="#" data-toast="${r.ref.startsWith('ASN') ? 'Advance ship notices' : 'Purchase orders'} are out of scope for this prototype.">${esc(r.ref)}</a></td>
        <td>${chip(r.priority, PRIORITY[r.priority])}</td><td>${r.due}</td>
        <td class="dt2-act"><button class="cui-icon-btn" type="button" data-act="open-qn" data-id="${r.id}" aria-label="View ${r.id}" title="View">${sicon('eye', 'View')}</button></td></tr>`).join('');
    const bulk = picked.length ? `<div class="dt2-bulk"><span>${picked.length} selected</span>
        ${btn('Export', 'toast', { kind: 'outline', size: 'sm', data: { msg: 'Export is out of scope for this prototype.' } })}<span class="spacer"></span><button class="link" type="button" data-act="clear-sel">Clear selection</button></div>` : '';
    return `<div class="page">${buyer ? buyerHeader() : cspHeader()}${subnav(role)}
      <main class="body"><h1>Defect Notifications</h1>
        <div class="view-tabs" role="tablist">${views.map(([k, l, f]) => `<button type="button" role="tab" aria-selected="${k === view[0]}" class="view-tab${k === view[0] ? ' is-active' : ''}" data-href="#/${role}?v=${k}">${l}<span class="badge">${all.filter(f).length}</span></button>`).join('')}</div>
        <section class="dt2">
          <div class="dt2__head"><h2>${esc(view[1])}</h2></div>
          <div class="dt2__tools">
            <label class="dt2-search">${icon('global-search')}<input id="q-${role}" data-bind="q.${role}" value="${esc(UI.q[role])}" placeholder="Search" aria-label="Search ID, supplier, item, reference"></label>
            <button class="dt2-iconbtn" type="button" data-toast="Filters are out of scope for this prototype." aria-label="Filter" title="Filter">${sicon('filter-list')}</button></div>
          ${bulk}
          <div class="dt2-grid"><table><thead><tr><th class="dt2-cbcell">${cb(allOn, 'toggle-all', '', 'Select all')}</th><th>ID</th><th>Description</th><th>Item</th><th>Supplier</th><th>Request Date</th><th>Status</th><th>Reference</th><th>Defect Priority</th><th>Due Date</th><th class="dt2-act">Actions</th></tr></thead>
            <tbody>${body || `<tr><td colspan="11" class="empty">No notifications in this view.</td></tr>`}</tbody></table></div>
          <div class="dt2-foot"><span class="dt2-rpp">Rows per page: <b>10${sicon('arrow-dropdown')}</b></span><span>${shown.length ? 1 : 0}-${shown.length} of ${shown.length}</span>
            <span class="dt2-nav"><button class="cui-icon-btn" type="button" disabled aria-label="Previous page">${sicon('chev-left')}</button><button class="cui-icon-btn" type="button" disabled aria-label="Next page">${sicon('chev-right')}</button></span></div>
        </section></main>${footer()}</div>`;
  }

  // ======================================================================
  // 02b / 05b — simplified detail
  // ======================================================================
  function banner(role) {
    const q = S.qn, rev = S.tasks.filter(t => t.status === 'In Buyer Review'), ar = S.tasks.filter(t => t.status === 'Action Required');
    const a = (style, title, desc, o = {}) => `<section class="alert alert--${style}${o.standard ? ' alert--standard' : ''}" role="status"><span class="alert__icon">${style === 'positive' ? '✓' : '!'}</span><div class="alert__text"><div class="alert__title">${esc(title)}</div><div>${esc(desc)}</div></div>${o.open ? `<button class="link" type="button" data-act="open-task" data-id="${o.open[1]}">${esc(o.open[0])}</button>` : ''}</section>`;
    if (q.closed) return a('positive', `Closed on ${date(q.closedAt)}`, `Resolution: ${q.resolutionReason}.`, { standard: true });
    if (role === 'buyer') {
      if (q.submitted) return a('warning', 'Ready to close', `Apex Exhaust Systems submitted the notification: “${q.resolutionSummary}”`);
      if (rev.length) { const t = rev[0], v = t.versions[0]; return a('warning', `${rev.length} task${rev.length > 1 ? 's need' : ' needs'} your review`, `Apex Exhaust Systems ${v && v.v !== 'v1' ? 'resubmitted' : 'submitted'} ${t.id} · ${t.type} on ${v ? date(v.at) : ''}. Review it in the task${ar.length ? ` — ${ar.map(x => x.id).join(', ')} ${ar.length > 1 ? 'are' : 'is'} back with the supplier` : ''}.`, { open: [`Review ${t.id}`, t.id] }); }
      if (allClosed()) return a('info', 'All tasks accepted', 'Waiting for Apex Exhaust Systems to submit the notification.');
      return a('info', 'Waiting on Apex Exhaust Systems', `${S.tasks.length - closedCount()} of ${S.tasks.length} tasks are with the supplier.`);
    }
    if (q.submitted) return a('info', 'Submitted to Acme Motors', `Waiting for ${q.reviewer} to close the notification.`);
    if (allClosed()) return a('positive', 'All tasks accepted', 'Submit the notification so Acme Motors can close it.', { standard: true });
    const todo = S.tasks.filter(t => ['Open', 'Action Required'].includes(t.status));
    if (todo.length) return a('critical', `${todo.length} task${todo.length > 1 ? 's need' : ' needs'} your input`,
      [ar[0] ? `${q.reviewer} sent back ${ar[0].id}: “${ar[0].sentBack}”` : '', todo.filter(t => t.status === 'Open').length ? `${todo.filter(t => t.status === 'Open').map(t => t.id).join(', ')} not started.` : '', `Submit the notification once all ${S.tasks.length} tasks are closed.`].filter(Boolean).join(' '), { open: ar[0] ? [`Respond to ${ar[0].id}`, ar[0].id] : [`Start ${todo[0].id}`, todo[0].id] });
    return a('info', 'Waiting on Acme Motors', `${rev.length} task${rev.length === 1 ? ' is' : 's are'} in review.`);
  }

  function facts(role) {
    const q = S.qn, i = q.item, buyer = role === 'buyer';
    const f = (label, value, sub, o = {}) => `<div><div class="fact__label">${label}</div><div class="fact__value">${value}</div>${sub ? `<div class="fact__sub${o.crit ? ' crit' : ''}">${esc(sub)}</div>` : ''}</div>`;
    const L = (t, msg) => `<a href="#" data-toast="${esc(msg)}">${esc(t)}</a>`;
    const meta = `${buyer ? q.supplier : q.customer} · ${i.name} · Due ${q.due}`;
    return collapsible('summary', 'Summary', meta, `<div class="summary-body"><div class="facts">
      ${buyer ? f('Supplier', L(q.supplier, 'Supplier 360 is out of scope for this prototype.'), q.site) : f('Customer', L(q.customer, 'Customer profile is out of scope for this prototype.'), 'Ship-to ' + i.warehouse)}
      ${f('Item', esc(i.name), `${i.id} · Batch ${i.batch}`)}
      ${f('PO / Line', L('PO 5001 / Line 1', 'Purchase orders are out of scope for this prototype.'), 'Complaint qty ' + i.complaintQty)}
      ${f('Inspection', `<a href="${INSPECTION_URL[role]}" target="_blank" rel="noopener">${q.refs.inspection}</a>`, `Characteristic 5 failed · ${q.refs.inspectedOn}`, { crit: true })}
      ${f('Due', q.due, q.closed ? 'Closed ' + date(q.closedAt) : 'In 10 days')}
      ${buyer ? f('Reviewer', L(q.reviewer, 'Reviewer reassignment is out of scope here — see the full prototype.'), 'Requested by ' + q.requestedBy) : f('Customer contact', L(q.reviewer, q.contactEmail), q.contactEmail)}
    </div><div style="color:var(--t2)">${esc(q.description)} Remaining 38 units held at Detroit DC-02.</div>
    ${q.submitted ? `<div class="cap muted">Supplier resolution summary: “${esc(q.resolutionSummary)}”</div>` : ''}</div>`);
  }

  function taskMeta(t, role) {
    const v = t.versions[0], a = who(t.assignee, role);
    switch (t.status) {
      case 'Closed': return [`${a} · ${role === 'buyer' ? 'Closed' : 'Accepted by Acme'} ${v ? date(v.at) : t.due}`];
      case 'In Buyer Review': return role === 'buyer' ? [`${a} · Due ${t.due} · ${v && v.v !== 'v1' ? 'Resubmitted' : 'Submitted'} ${day(v.at)} (${v.v})`] : [`${a} · Submitted ${day(v.at)} (${v.v}) · with Acme Motors for review`];
      case 'Action Required': { const sb = S.history.slice().reverse().find(h => h.text.startsWith(`Sent back ${t.id} `));
        return [`${role === 'buyer' ? '' : a + ' · Due ' + t.due + ' · '}Sent back${sb ? ' ' + day(sb.at) : ''} — “${t.sentBack}”`, 'crit']; }
      case 'In Progress': return [`${a} · Due ${t.due} · ${role === 'buyer' ? 'Supplier working' : 'Draft saved'}`];
      default: return [`${a} · Due ${t.due} · Not started`];
    }
  }

  function comments(t, role) {
    const ms = S.thread.filter(m => m.kind === 'msg' && m.scope === t.id);
    const name = m => role === 'buyer' ? (m.who === 'Dana Lee' ? 'Dana Lee (you)' : m.org === 'supplier' ? `${m.who} · Apex` : m.who) : (m.org === 'supplier' ? `${m.who} (you)` : `${m.who} · Acme`);
    const ini = w => w.split(' ').map(x => x[0]).join('').replace('.', '').slice(0, 2).toUpperCase();
    const err = UI.errors['reply-' + t.id];
    return `<div class="tcomments"><div class="cap2" style="color:var(--t2)">Comments on ${t.id} (${ms.length})</div>
      ${ms.map(m => `<div class="tcomment"><span class="avatar">${ini(m.who)}</span><div><span class="who">${esc(name(m))}</span><span class="cap muted">${m.at}</span><div class="prewrap">${esc(m.text)}</div></div></div>`).join('')}
      <div class="ctl${err ? ' has-error' : ''}"><label for="reply-${t.id}">Reply to ${role === 'buyer' ? 'Apex' : 'Acme Motors'}</label>
        <textarea id="reply-${t.id}" data-bind-reply="${t.id}" placeholder="Add a comment for ${role === 'buyer' ? who(t.assignee, 'supplier') : S.qn.reviewer}…">${esc(UI.reply[t.id] || '')}</textarea>
        ${err ? `<span class="err">${esc(err)}</span>` : ''}</div>
      <div class="tactions"><span class="spacer"></span>${btn('Comment', 'comment', { kind: 'soft', size: 'sm', data: { id: t.id } })}</div></div>`;
  }

  function response(t) {
    const v = t.versions[0], prev = t.versions.find(x => x.outcome && /^Sent back/.test(x.outcome));
    return `${t.type !== 'Generic' ? `<div class="code-path"><span class="lbl">${t.type === 'Root Cause' ? 'Root cause code' : 'Catalog code'}</span>${t.code ? `${chip(t.type)}›${chip(t.code.group)}›${chip(t.code.code, 'primary')}` : '<span class="muted">Not selected yet</span>'}</div>` : ''}
      <div class="prewrap">${t.analysis ? esc(t.analysis) : '<span class="muted">No response yet.</span>'}</div>
      ${prev && prev !== v ? `<div class="cap muted">${esc(prev.v)} ${esc(prev.outcome.replace(/^Sent back by [^:]+/, 'sent back ' + day(prev.at)))}</div>` : ''}`;
  }

  // Task-level attachments. The supplier uploads and deletes their own files on any task that is still open;
  // closed tasks, a submitted/closed notification, and files from Acme or the ERP are read-only.
  // Mirrors Clarity UI CuiFileUploadField (variant="card", multiple, maxSize, supportedFormats, readonly)
  // and CuiUrlField — Figma: 222-Clarity "File Upload" / "File-item" / "Text Field".
  const canManageFiles = t => !S.qn.submitted && !S.qn.closed && t.status !== 'Closed';
  const MAX_SIZE = 25 * 1048576;
  const FORMATS = ['.pdf', '.xlsx', '.xls', '.csv', '.docx', '.jpg', '.jpeg', '.png', '.zip'];
  const sicon = (n, alt = '') => `<img src="icons/${n}.svg" alt="${esc(alt)}">`;
  const itemIcon = f => f.kind === 'url' ? icon('link-outline') : /\.(xlsx?|csv)$/i.test(f.name) ? sicon('file-xls') : icon(fileIcon(f.name));
  function fileItem(t, f, i, role, manage) {
    const mine = f.org === 'supplier', canDelete = manage && mine && f.status !== 'uploading';
    let status;
    if (f.status === 'uploading') status = `<span class="cui-file__status">Loading file… ${f.pct || 0}%</span><div class="cui-file__bar"><i style="width:${f.pct || 0}%"></i></div>`;
    else status = `<span class="cui-file__status">${icon('check-outline')}${f.kind === 'url' ? 'URL added' : 'File loaded'} · ${f.kind === 'url' ? '' : esc(f.size) + ' · '}${f.org === ME[role].org ? 'you' : esc(f.by)} · ${esc(f.at)}</span>`;
    const view = f.kind === 'url'
      ? `<a class="cui-icon-btn" href="${esc(f.url)}" target="_blank" rel="noopener" aria-label="Open ${esc(f.name)}" title="Open link">${icon('open-external-outline', 'Open')}</a>`
      : `<button class="cui-icon-btn" type="button" data-toast="File preview is out of scope for this prototype." aria-label="Preview ${esc(f.name)}" title="Preview">${sicon('eye', 'Preview')}</button>`;
    return `<div class="cui-file${f.status === 'uploading' ? ' is-uploading' : ''}">
      <div class="cui-file__icon">${f.status === 'uploading' ? '<span class="cui-ring" aria-hidden="true"></span>' : itemIcon(f)}</div>
      <div class="cui-file__text"><div class="cui-file__name" title="${esc(f.name)}">${esc(f.name)}</div>${status}</div>
      ${f.status === 'uploading' ? '' : view}
      ${canDelete ? `<button class="cui-icon-btn" type="button" data-act="delete-file" data-id="${t.id}" data-i="${i}" aria-label="Delete ${esc(f.name)}" title="Delete">${sicon('trash', 'Delete')}</button>` : ''}</div>`;
  }
  // Collapsed by default to a one-line summary — "Attachments: 3 Files | 1 URL" — as in the inspection
  // prototype's Attachments Library. Either count expands it.
  function attSummary(t, open) {
    const nf = t.files.filter(f => f.kind !== 'url').length, nu = t.files.filter(f => f.kind === 'url').length;
    const lnk = label => `<button class="link" type="button" data-act="toggle-att" data-id="${t.id}" aria-expanded="${open}">${label}</button>`;
    return `<div class="att-sum"><span class="att-sum__label">Attachments:</span>${lnk(`${nf} ${nf === 1 ? 'File' : 'Files'}`)}<span class="att-sum__sep">|</span>${lnk(`${nu} ${nu === 1 ? 'URL' : 'URLs'}`)}
      <button class="att-sum__chev${open ? ' is-open' : ''}" type="button" data-act="toggle-att" data-id="${t.id}" aria-label="${open ? 'Collapse' : 'Expand'} attachments">${icon('chevron-down')}</button></div>`;
  }
  function attachments(t, role) {
    const manage = role === 'supplier' && canManageFiles(t);
    const err = UI.fileErr[t.id], urlErr = UI.urlErr[t.id];
    const open = !!(UI.attOpen[t.id] || err || t.files.some(f => f.status === 'uploading'));
    // The body is always rendered and its height animated, so toggling never re-draws the drawer.
    const wrap = inner => `<div class="cui-fu" data-att="${t.id}">${attSummary(t, open)}<div class="att-collapse${open ? ' is-open' : ''}" aria-hidden="${!open}"><div class="att-collapse__inner">${inner}</div></div></div>`;
    const list = t.files.map((f, i) => fileItem(t, f, i, role, manage)).join('');
    const label = `<div class="cui-field__label">Upload files</div>`;
    if (!manage) {
      // CuiFileUploadField readonly — list only, preview but no upload/delete
      const note = role === 'supplier' ? (t.status === 'Closed' ? 'Locked — this task is closed.' : 'Locked — the notification has been submitted.') : '';
      return wrap(`${list ? `<div class="cui-fu__list">${list}</div>` : '<div class="cap muted">No attachments.</div>'}${note ? `<div class="cui-field__help">${note}</div>` : ''}`);
    }
    // Two columns: file dropzone | link field, then the file list in a two-column grid.
    return wrap(`
      <div class="cui-fu__inputs">
        <div class="cui-fu__col">${label}
          <div class="cui-fu__container"><div class="cui-fu__drop${UI.dragOver === t.id ? ' is-hover' : ''}" data-drop="${t.id}">
            ${sicon('upload')}
            <div class="cui-fu__copy"><div class="cui-fu__title">Drag and drop your files here.</div>
              <div class="cui-fu__caption">Max 25 MB · PDF, XLSX, XLS, CSV, DOCX, JPG, PNG, ZIP</div></div>
            <label class="btn btn--primary" for="up-${t.id}">Browse</label>
            <input type="file" id="up-${t.id}" data-upload="${t.id}" multiple accept="${FORMATS.join(',')}" hidden>
          </div></div></div>
        <div class="cui-fu__col ctl${urlErr ? ' has-error' : ''}"><label class="cui-field__label" for="url-${t.id}">Add a link</label>
          <div class="cui-url">
            <div class="cui-input">${sicon('globe')}<input type="url" id="url-${t.id}" data-bind-url="${t.id}" value="${esc(UI.url[t.id] || '')}" placeholder="https://" inputmode="url" autocomplete="url"></div>
            ${btn('Add link', 'add-url', { kind: 'outline', data: { id: t.id } })}</div>
          ${urlErr ? `<span class="cui-field__help">${esc(urlErr)}</span>` : ''}</div>
      </div>
      ${err ? `<section class="alert alert--critical alert--standard alert--small" role="alert"><span class="alert__icon">!</span><div class="alert__text"><span class="strong">${esc(err)}</span></div><button class="link" type="button" data-act="dismiss-file-err" data-id="${t.id}" aria-label="Dismiss">✕</button></section>` : ''}
      ${list ? `<div class="cui-fu__list">${list}</div>` : ''}
      <div class="cui-field__help">Files and links are shared with Acme Motors as soon as they’re added. You can delete what you added until the task is closed.</div>`);
  }

  function editor(t) {
    // No Catalog type / Group / Code picker in the drawer: the supplier only writes the response.
    const d = UI.draft, e = UI.errors;
    return `${t.status === 'Action Required' ? `<section class="alert alert--critical alert--standard alert--small"><span class="alert__icon">!</span><div class="alert__text"><span class="strong">Sent back by ${esc(S.qn.reviewer)} —</span> “${esc(t.sentBack)}”</div></section>` : ''}
      <div class="ctl${e.analysis ? ' has-error' : ''}"><label for="f-analysis">${verb(t)} <span class="req">*</span></label>
        <textarea id="f-analysis" data-bind="draft.analysis" maxlength="2000" placeholder="Describe what you found, the evidence, and the affected material…">${esc(d.analysis)}</textarea>
        <span class="help">${e.analysis ? 'Add at least 20 characters so Acme Motors can review it.' : 'Visible to Acme Motors once you submit.'}</span></div>
`;
  }

  // Right-side task drawer: the task's detail or editor in the body, its actions pinned to the footer.
  function drawer(role) {
    const t = UI.drawer && task(UI.drawer); if (!t) return '';
    const buyer = role === 'buyer', editing = !buyer && UI.editing === t.id;
    const d = S.defects.find(x => x.id === t.scope);
    // The sent-back reason is shown in the editor's banner, so the header keeps to who/when.
    const [meta, cls] = t.status === 'Action Required' ? [`${who(t.assignee, role)} · Due ${t.due} · Sent back`, 'crit'] : taskMeta(t, role);
    // Three separated sections: the response (or editor fields), comments, then attachments & links.
    const sec = (cls, html) => `<section class="dsec ${cls}">${html}</section>`;
    const body = sec('dsec--main', editing ? editor(t) : response(t)) + sec('dsec--comments', comments(t, editing ? 'supplier' : role)) + sec('dsec--att', attachments(t, editing ? 'supplier' : role));
    let foot;
    if (editing) foot = `<span class="cap muted spacer">Submitting sends ${t.id} ${t.status === 'Action Required' ? 'back ' : ''}to Acme Motors for review.${UI.draft.savedAt ? ' Draft saved ' + UI.draft.savedAt + '.' : ''}</span>
      ${btn('Cancel', 'close-drawer', { kind: 'text' })}${btn('Save draft', 'save-draft', { kind: 'outline' })}${btn('Submit for review', 'submit-task')}`;
    else if (buyer && t.status === 'In Buyer Review') foot = `<span class="cap muted spacer">Accept closes ${t.id}. Send back returns it to Apex with your comment as the reason.</span>
      ${btn('Send back', 'send-back', { kind: 'outline', data: { id: t.id } })}${btn('Accept', 'accept', { data: { id: t.id } })}`;
    else {
      const note = t.status === 'Closed' ? 'Accepted — this task is closed.' : t.status === 'In Buyer Review' ? 'Acme Motors is reviewing this task.'
        : buyer ? 'Waiting on the supplier — nothing to review yet.' : 'Locked — the notification has been submitted.';
      foot = `<span class="cap muted spacer">${esc(note)}</span>${btn('Close', 'close-drawer', { kind: 'outline' })}`;
    }
    return `<div class="scrim" data-act="close-drawer"></div>
    <aside class="drawer qn-drawer${UI.drawerShown === t.id ? ' is-static' : ''}" role="dialog" aria-modal="true" aria-label="${t.id} · ${t.type}">
      <div class="drawer__head"><div class="drawer__title"><h3>${t.id} · ${t.type}</h3>${status(t.status, true)}<button class="drawer__close" type="button" data-act="close-drawer" aria-label="Close">${icon('close-outline')}</button></div>
        <div class="qn-drawer__task">${esc(t.title)}${t.addedBySupplier && buyer ? ' <span class="cap muted">(added by supplier)</span>' : ''}</div>
        <div class="cap muted">${esc(t.scope === 'N' ? 'Notification' : defName(d.id) + ' · ' + d.title)} · <span class="${cls ? 'crit' : ''}">${esc(meta)}</span></div></div>
      <div class="drawer__body">${body}</div>
      <div class="drawer__foot"><div class="editor__actions">${foot}</div></div>
    </aside>`;
  }

  function tasksCard(role) {
    const buyer = role === 'buyer', n = S.tasks.length, c = closedCount();
    const need = buyer ? S.tasks.filter(t => t.status === 'In Buyer Review').length : S.tasks.filter(t => ['Open', 'Action Required'].includes(t.status)).length;
    // Table-style rows: ID · Type · Task · Assignee · Due · Status · View (Clarity Secondary, Outline variant).
    const row = t => {
      const sel = UI.drawer === t.id;
      const sub = t.code ? `${t.type} › ${t.code.group} › ${t.code.code}` : t.type === 'Generic' ? 'No catalog code' : t.status === 'Open' ? 'Not started' : 'Code not selected';
      return `<div class="trow${sel ? ' is-selected' : ''}" id="task-${t.id}" data-act="open-task" data-id="${t.id}" role="row" aria-selected="${sel}">
          <span class="tid">${t.id}</span><span>${chip(t.type)}</span>
          <span class="ttext"><div class="ttitle">${esc(t.title)}${t.addedBySupplier && buyer ? ' <span class="cap muted">(added by supplier)</span>' : ''}</div><div class="tmeta">${esc(sub)}</div></span>
          <span>${esc(who(t.assignee, role))}</span><span>${t.due}</span><span>${status(t.status)}</span>
          <span>${btn('View', 'open-task', { kind: 'outline', size: 'sm', data: { id: t.id } })}</span></div>`;
    };
    const thead = `<div class="trow trow--head" role="row"><span aria-label="ID"></span><span>Type</span><span>Task</span><span>Assignee</span><span>Due</span><span>Status</span><span>Action</span></div>`;
    const groups = ['N', ...S.defects.map(d => d.id)].map(sc => {
      const ts = S.tasks.filter(t => t.scope === sc); if (!ts.length) return '';
      const d = S.defects.find(x => x.id === sc);
      return `<div class="tgroup"><b>${sc === 'N' ? 'Notification' : `${defName(d.id)} · ${esc(d.title)}`}</b>${d ? `<span class="cap muted">${d.qty} · found ${d.found} · ${ts.length} task${ts.length > 1 ? 's' : ''}</span>` : ''}</div>${ts.map(row).join('')}`;
    }).join('');
    return `<section class="card" style="overflow:hidden"><div class="tasks__head"><h3>Tasks</h3>
        ${need ? chip(buyer ? `${need} need${need > 1 ? '' : 's'} review` : `${need} need${need > 1 ? '' : 's'} your input`, buyer ? 'warning' : 'critical') : ''}
        <span class="spacer"></span><span class="semi" style="color:var(--t2)">${c} of ${n} closed</span><div class="progress" style="width:160px;margin:0"><i style="width:${Math.round(100 * c / n)}%"></i></div>
        ${buyer ? '' : btn('+ Add Root Cause task', 'add-rca', { kind: 'outline', size: 'sm', disabled: S.qn.submitted || S.qn.closed })}</div><div role="table" aria-label="Tasks">${thead}${groups}</div></section>`;
  }

  function sections(role, only) {
    const q = S.qn, i = q.item, r = q.refs;
    const files = [...S.files, ...S.tasks.flatMap(t => t.files.map(f => ({ name: f.name, scope: t.id })))];
    const field = (l, v) => `<div class="field"><div class="field__label">${esc(l)}</div><div>${esc(v)}</div></div>`;
    const list = [
      ['details', 'Notification details', 'Item, batch / lot, quantities, return, dates, category and reference documents',
        `<div class="grid">${[['Notification ID', '1042'], ['ERP Notification ID', q.erp], ['Category', q.category], ['Supplier Site', q.site], ['Requested By', q.requestedBy],
          ['Discovery Date', q.discovery], ['Request Date', q.request], ['Created Date', q.created], ['Due Date', q.due], ['Resolution Reason', q.resolutionReason || '—'],
          ['Item ID / Number', i.id], ['Supplier Part #', i.spn], ['Manufacturer Part #', i.mpn], ['Warehouse', i.warehouse], ['Batch', i.batch],
          ['Lot / Serial', i.lot], ['Complaint Qty', i.complaintQty], ['Return Qty', `${i.returnQty} · ${i.returnDate}`], ['Return Authorization', i.rma], ['Decision Owner', q.decisionOwner],
          ['Purchase Order', r.po], ['Advance Ship Notice', r.asn], ['Goods Receipt', r.gr], ['Quality Inspection', `${r.inspection} · ${r.inspectedOn}`]].map(([l, v]) => field(l, v)).join('')}</div>
         <div class="grid grid--2" style="margin-top:20px">${field('Description', q.description)}${field('Additional Details', q.additional)}</div>`],
      ['att', 'Attachments', `${files.length} files — notification, defects and tasks`,
        files.map(f => `<div class="file">${icon(fileIcon(f.name))}<a href="#" data-toast="File preview is out of scope for this prototype.">${esc(f.name)}</a><span class="spacer"></span>${chip(f.scope === 'Notification' ? 'Notification' : defName(f.scope))}</div>`).join('')],
      ['hist', 'History', `${S.history.length} events · last update ${S.history[S.history.length - 1].at} by ${who(S.history[S.history.length - 1].who, role)}`,
        `<table><tbody>${S.history.slice().reverse().map(h => `<tr><td class="cap muted" style="width:170px">${h.at}</td><td class="semi" style="width:170px">${esc(who(h.who, role))}</td><td>${esc(defText(h.text))}</td></tr>`).join('')}</tbody></table>`]
    ];
    return list.filter(([k]) => !only || only.includes(k)).map(([k, title, meta, content]) => collapsible(k, title, meta, content)).join('');
  }
  // Collapsible card used by Summary, Notification details, Attachments and History.
  function collapsible(k, title, meta, content) {
    const open = !!UI.sections[k];
    return `<section class="card" data-sec="${k}"><div class="collapser${open ? ' is-open' : ''}" data-act="toggle-section" data-k="${k}" role="button" aria-expanded="${open}">
        <h3>${title}</h3><span class="muted spacer">${esc(meta)}</span><span class="chev">${icon('chevron-down')}</span></div>
      <div class="att-collapse${open ? ' is-open' : ''}" aria-hidden="${!open}"><div class="att-collapse__inner"><div class="collapse-body">${content}</div></div></div></section>`;
  }

  // Sticky bottom action bar, as in the full prototype: View All on the left, the notification-level action on the right.
  function actionBar(role) {
    const q = S.qn, n = S.tasks.length, c = closedCount();
    const back = `<button class="btn btn--outline" type="button" data-href="#/${role}">View All Notifications</button>`;
    if (role === 'buyer') {
      const note = q.closed ? `Closed ${q.closedAt} · ${q.resolutionReason}` : q.submitted ? 'The supplier submitted this notification — you can close it.' : 'Close is available once the supplier submits the notification';
      return `<div class="action-bar">${back}<span class="spacer"></span><span class="cap muted">${esc(note)}</span>${btn('Close Notification', 'close-qn', { disabled: !q.submitted || q.closed })}</div>`;
    }
    const note = q.closed ? `Closed by ${q.reviewer} on ${date(q.closedAt)}` : q.submitted ? `Submitted ${q.submittedAt} — waiting for Acme Motors` : allClosed() ? 'All tasks accepted — ready to submit' : `Submit when all ${n} tasks are closed (${c} of ${n} closed)`;
    return `<div class="action-bar">${back}<span class="spacer"></span><span class="cap muted">${esc(note)}</span>${btn('Submit Notification', 'submit-qn', { disabled: !allClosed() || q.submitted || q.closed })}</div>`;
  }

  function detailPage(role) {
    const buyer = role === 'buyer', q = S.qn;
    return `<div class="page">${buyer ? buyerHeader() : cspHeader()}${subnav(role)}
      <main class="body">
        <div class="crumbs"><a href="#/${role}">Defect Notifications</a><span>/</span><span>1042</span></div>
        <div class="page-heading"><h1>1042 · ${esc(q.title)}</h1>${status(qnStatus(), true)}</div>
        ${banner(role)}${facts(role)}${sections(role, ['details'])}${tasksCard(role)}${sections(role, ['att', 'hist'])}
      </main>${actionBar(role)}${footer()}</div>${drawer(role)}`;
  }

  // ======================================================================
  // Modals (supplier: add task, submit QN · buyer: close QN)
  // ======================================================================
  function modal() {
    const m = UI.modal; if (!m) return '';
    const scopeLabel = sc => sc === 'N' ? 'Notification' : `${defName(sc)} · ${S.defects.find(d => d.id === sc).title}`;
    let title, body, foot;
    if (m.type === 'addTask') {
      title = 'Add Root Cause task';
      body = `<div class="ctl"><label for="m-scope">Applies to <span class="req">*</span></label><select id="m-scope" data-bind="modal.scope">${['N', ...S.defects.map(d => d.id)].map(sc => `<option value="${sc}"${m.scope === sc ? ' selected' : ''}>${esc(scopeLabel(sc))}</option>`).join('')}</select></div>
        <div class="ctl${UI.errors.title ? ' has-error' : ''}"><label for="m-title">Task description <span class="req">*</span></label><input type="text" id="m-title" data-bind="modal.title" value="${esc(m.title)}" placeholder="e.g. Shell weld seam porosity"><span class="help">${UI.errors.title ? 'Describe the task.' : 'Acme Motors sees it as “added by supplier”.'}</span></div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Add task', 'add-rca-confirm');
    } else if (m.type === 'submitQN') {
      title = 'Submit notification to Acme Motors';
      body = `<div style="color:var(--t2)">All ${S.tasks.length} tasks are accepted. Submitting sends 1042 to ${esc(S.qn.reviewer)} to close.</div>
        <div class="ctl${UI.errors.summary ? ' has-error' : ''}"><label for="m-summary">Resolution summary <span class="req">*</span></label><textarea id="m-summary" data-bind="modal.summary" placeholder="Root cause, fix, and how recurrence is prevented…">${esc(m.summary)}</textarea><span class="help">${UI.errors.summary ? 'Add a short summary (at least 10 characters).' : 'Shown to Acme Motors on the notification.'}</span></div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Submit Notification', 'submit-qn-confirm');
    } else if (m.type === 'deleteFile') {
      title = m.kind === 'url' ? 'Remove link?' : 'Delete attachment?';
      body = `<div style="color:var(--t2)"><span class="strong" style="color:var(--t1)">${esc(m.name)}</span> will be removed from ${m.id}. Acme Motors will no longer see it. This can’t be undone.</div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn(m.kind === 'url' ? 'Remove' : 'Delete', 'delete-file-confirm', { kind: 'critical' });
    } else {
      title = 'Close 1042';
      body = `<div style="color:var(--t2)">Closing records the resolution and sends the result back to your ERP.</div>
        <div class="ctl${UI.errors.reason ? ' has-error' : ''}"><label for="m-reason">Resolution reason <span class="req">*</span></label><select id="m-reason" data-bind="modal.reason"><option value="">Select a reason</option>${window.QN_RESOLUTION_REASONS.map(r => `<option${r === m.reason ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>${UI.errors.reason ? '<span class="help">Select a resolution reason.</span>' : ''}</div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Close Notification', 'close-qn-confirm');
    }
    return `<div class="modal-wrap" data-act="modal-cancel"><div class="modal" role="dialog" aria-label="${esc(title)}"><div class="modal__head"><h3>${esc(title)}</h3></div>
      <div class="modal__body">${body}</div><div class="modal__foot">${foot}</div></div></div>`;
  }

  // ======================================================================
  // Render + actions
  // ======================================================================
  const app = document.getElementById('app');
  function route() { const [path, qs] = location.hash.replace(/^#\/?/, '').split('?'); const p = path.split('/'); return { role: p[0] || 'buyer', id: p[1], v: new URLSearchParams(qs || '').get('v') }; }
  function defaultsFor(role) {
    // Open the task that needs this side's attention, as frames 02b / 05b show.
    // Nothing opens on arrival; the banner links to the task that needs this side's attention.
    UI.open = {}; UI.editing = null; UI.draft = null; UI.errors = {}; UI.sections = { summary: true }; UI.drawer = null;
  }
  let lastRoute = '';
  function render() {
    const r = route();
    if (!['buyer', 'supplier'].includes(r.role)) { location.hash = '#/buyer'; return; }
    const key = r.role + '/' + (r.id || '');
    if (key !== lastRoute) { if (r.id) defaultsFor(r.role); lastRoute = key; }
    const focus = document.activeElement && document.activeElement.id, caret = focus && document.activeElement.selectionStart;
    const prevBody = document.querySelector('.qn-drawer .drawer__body');
    UI.drawerShown = prevBody ? UI.drawer : null; const prevScroll = prevBody ? prevBody.scrollTop : 0;
    app.innerHTML = (r.id ? detailPage(r.role) : listPage(r.role, r.v)) + modal() + viewAs(r.role);
    const nextBody = document.querySelector('.qn-drawer.is-static .drawer__body'); if (nextBody) nextBody.scrollTop = prevScroll;
    // While a drawer or modal is open the page behind it doesn't scroll.
    document.documentElement.classList.toggle('scroll-locked', !!(r.id && (UI.drawer || UI.modal)));
    document.title = `${r.id ? '1042 · ' : ''}Defect Notifications (${r.role === 'buyer' ? 'Buyer' : 'Supplier'}) — Simplified`;
    if (focus) { const el = document.getElementById(focus); if (el) { el.focus(); try { if (caret != null) el.setSelectionRange(caret, caret); } catch (e) { /* select */ } } }
  }
  const commit = () => { save(); render(); };
  let toastTimer;
  function toast(msg) { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 2600); }
  const go = h => { if (location.hash === h) render(); else location.hash = h; };
  const scrollTo = id => requestAnimationFrame(() => { const el = document.getElementById('task-' + id); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
  function startEdit(t) { UI.editing = t.id; UI.errors = {}; UI.draft = { group: t.code ? t.code.group : '', code: t.code ? t.code.code : '', analysis: t.analysis || '', savedAt: null }; }
  function apply(t) { const d = UI.draft; t.analysis = d.analysis.trim(); }
  const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  // CuiFileUploadField behaviour: validate format + size, then show each file "Loading file…" until it completes.
  function uploadFiles(tid, picked) {
    const t = task(tid); if (!t || !canManageFiles(t) || !picked.length) return;
    UI.attOpen[tid] = true;
    const ext = n => (n.match(/\.[^.]+$/) || [''])[0].toLowerCase();
    const badFormat = picked.filter(f => !FORMATS.includes(ext(f.name))), tooBig = picked.filter(f => FORMATS.includes(ext(f.name)) && f.size > MAX_SIZE);
    const ok = picked.filter(f => !badFormat.includes(f) && !tooBig.includes(f));
    UI.fileErr[tid] = [badFormat.length ? `Format not permitted: ${badFormat.map(f => f.name).join(', ')}` : '', tooBig.length ? `Larger than 25 MB: ${tooBig.map(f => f.name).join(', ')}` : ''].filter(Boolean).join(' · ') || null;
    const added = ok.map(f => { const rec = { kind: 'file', name: f.name, size: fmtSize(f.size), by: 'J. Ortiz', org: 'supplier', at: '', status: 'uploading', pct: 0 }; t.files.push(rec); return rec; });
    render();
    added.forEach((rec, n) => {
      let pct = 0;
      const step = () => {
        pct = Math.min(100, pct + 20 + Math.round(Math.random() * 15)); rec.pct = pct;
        if (pct < 100) { render(); setTimeout(step, 140 + n * 40); return; }
        rec.status = 'done'; delete rec.pct; rec.at = log('J. Ortiz (Apex)', `Uploaded attachment ${rec.name} to ${tid}`, tid).slice(0, 10);
        if (added.every(r => r.status === 'done')) { commit(); toast(added.length > 1 ? `${added.length} files uploaded to ${tid}.` : `${rec.name} uploaded to ${tid}.`); } else render();
      };
      setTimeout(step, 120);
    });
  }
  function validUrl(v) { try { const u = new URL(v); return /^https?:$/.test(u.protocol) && /^[^.]+(\.[^.]+)*\.[a-z]{2,}$/i.test(u.hostname); } catch (e) { return false; } }
  function postComment(id, role) { const text = (UI.reply[id] || '').trim(); if (!text) return null; S.thread.push({ kind: 'msg', who: ME[role].name, org: ME[role].org, scope: id, text, at: day(tick()) }); UI.reply[id] = ''; return text; }

  const A = {
    toast: d => toast(d.msg),
    reset() { localStorage.removeItem(KEY); S = seed(); UI = freshUI(); lastRoute = ''; save(); go('#/buyer/QN-1042'); toast('Demo reset to its starting state.'); },
    'toggle-row': d => { UI.sel = UI.sel || {}; UI.sel[d.id] = !UI.sel[d.id]; render(); },
    'toggle-all'() { const r = route(); const ids = [...document.querySelectorAll('tbody [data-act="toggle-row"]')].map(b => b.dataset.id); UI.sel = UI.sel || {}; const on = !ids.every(id => UI.sel[id]); ids.forEach(id => { UI.sel[id] = on; }); render(); },
    'clear-sel': () => { UI.sel = {}; render(); },
    'open-qn': d => d.id === '1042' ? go(`#/${route().role}/QN-1042`) : toast('Only 1042 is built in this prototype.'),
    'open-task'(d) {
      const t = task(d.id); if (!t) return;
      UI.drawer = t.id; UI.errors = {};
      if (route().role === 'supplier' && editable(t)) { if (UI.editing !== t.id) startEdit(t); } else { UI.editing = null; UI.draft = null; }
      render(); const b = document.querySelector('.qn-drawer .drawer__body'); if (b) b.scrollTop = 0;
    },
    'close-drawer'() { UI.drawer = null; UI.editing = null; UI.draft = null; UI.errors = {}; render(); },
    'toggle-section'(d) {
      UI.sections[d.k] = !UI.sections[d.k];
      const root = document.querySelector(`[data-sec="${d.k}"]`); if (!root) { render(); return; }
      const open = UI.sections[d.k];
      root.querySelector('.collapser').classList.toggle('is-open', open); root.querySelector('.collapser').setAttribute('aria-expanded', String(open));
      root.querySelector('.att-collapse').classList.toggle('is-open', open); root.querySelector('.att-collapse').setAttribute('aria-hidden', String(!open));
    },
    comment(d) { const r = route().role; if (!postComment(d.id, r)) { UI.errors['reply-' + d.id] = 'Type a comment first.'; render(); return; } delete UI.errors['reply-' + d.id]; commit(); toast('Comment added.'); },
    // buyer
    accept(d) {
      const t = task(d.id); postComment(t.id, 'buyer');
      t.status = 'Closed'; if (t.versions[0]) t.versions[0].outcome = 'Accepted by ' + S.qn.reviewer;
      log(S.qn.reviewer, `Accepted ${t.id} · ${t.type}`, t.id);
      UI.drawer = null; commit(); toast(`${t.id} accepted.${allClosed() ? ' All tasks closed — waiting for the supplier to submit.' : ''}`);
    },
    'send-back'(d) {
      const t = task(d.id); const reason = postComment(t.id, 'buyer');
      if (!reason) { UI.errors['reply-' + t.id] = 'Add a comment — it becomes the reason the supplier sees.'; render(); document.getElementById('reply-' + t.id)?.focus(); return; }
      delete UI.errors['reply-' + t.id];
      t.status = 'Action Required'; t.sentBack = reason; if (t.versions[0]) t.versions[0].outcome = `Sent back by ${S.qn.reviewer}: “${reason}”`;
      log(S.qn.reviewer, `Sent back ${t.id} · ${t.type}`, t.id);
      UI.drawer = null; commit(); toast(`${t.id} sent back to Apex Exhaust Systems.`);
    },
    'close-qn': () => { UI.errors = {}; UI.modal = { type: 'closeQN', reason: '' }; render(); },
    'close-qn-confirm'() {
      if (!UI.modal.reason) { UI.errors = { reason: true }; render(); return; }
      S.qn.closed = true; S.qn.resolutionReason = UI.modal.reason; S.qn.closedAt = log(S.qn.reviewer, `Closed 1042 — ${UI.modal.reason}`, 'N');
      S.history.push({ who: 'System', text: 'Sent closure and task results to ERP (API callout)', at: S.qn.closedAt });
      UI.modal = null; commit(); toast('1042 closed.');
    },
    // supplier
    'edit-task': d => A['open-task'](d),
    'cancel-edit': () => A['close-drawer'](),
    'save-draft'() {
      const t = task(UI.editing); apply(t);
      if (t.status === 'Open') { t.status = 'In Progress'; log('J. Ortiz (Apex)', `Started ${t.id} · ${t.type}`, t.id); } else tick();
      UI.draft.savedAt = fmt(new Date(S.clockMs)).slice(11); commit(); toast('Draft saved — not visible to Acme Motors until you submit.');
    },
    'submit-task'() {
      const t = task(UI.editing), d = UI.draft, e = {};
      if (d.analysis.trim().length < 20) e.analysis = true;
      UI.errors = e; if (Object.keys(e).length) { render(); toast('Complete the required fields.'); return; }
      apply(t); postComment(t.id, 'supplier');
      const resub = t.status === 'Action Required', v = 'v' + (t.versions.length + 1);
      t.status = 'In Buyer Review'; t.sentBack = null;
      const at = log('J. Ortiz (Apex)', `${resub ? 'Resubmitted' : 'Submitted'} ${t.id} · ${t.type} (${v})`, t.id);
      t.versions.unshift({ v, at, note: resub ? 'Resubmitted after send-back.' : 'First submission.', outcome: null });
      UI.editing = null; UI.draft = null; UI.drawer = null; commit(); toast(`${t.id} submitted to Acme Motors for review.`);
    },
    'toggle-att'(d) {
      UI.attOpen[d.id] = !UI.attOpen[d.id];
      const root = document.querySelector(`[data-att="${d.id}"]`); if (!root) { render(); return; }
      const open = UI.attOpen[d.id];
      root.querySelector('.att-collapse').classList.toggle('is-open', open);
      root.querySelector('.att-collapse').setAttribute('aria-hidden', String(!open));
      root.querySelector('.att-sum__chev').classList.toggle('is-open', open);
      root.querySelectorAll('.att-sum [aria-expanded]').forEach(b => b.setAttribute('aria-expanded', String(open)));
    },
    'dismiss-file-err': d => { UI.fileErr[d.id] = null; render(); },
    'add-url'(d) {
      const t = task(d.id), raw = (UI.url[d.id] || '').trim();
      const v = raw && !/^https?:\/\//i.test(raw) ? 'https://' + raw : raw;
      if (!raw) { UI.urlErr[d.id] = 'Enter a URL.'; render(); return; }
      if (!validUrl(v)) { UI.urlErr[d.id] = 'Invalid URL'; render(); return; }
      if (t.files.some(f => f.kind === 'url' && f.url === v)) { UI.urlErr[d.id] = 'This link is already attached.'; render(); return; }
      const at = log('J. Ortiz (Apex)', `Added link ${v} to ${t.id}`, t.id);
      t.files.push({ kind: 'url', name: v.replace(/^https?:\/\//, ''), url: v, by: 'J. Ortiz', org: 'supplier', at: at.slice(0, 10), status: 'done' });
      UI.url[d.id] = ''; UI.urlErr[d.id] = null; UI.attOpen[d.id] = true; commit(); toast(`Link added to ${t.id}.`);
    },
    'delete-file': d => { const f = task(d.id).files[Number(d.i)]; UI.modal = { type: 'deleteFile', id: d.id, i: Number(d.i), name: f.name, kind: f.kind }; render(); },
    'delete-file-confirm'() {
      const { id, i, name, kind } = UI.modal, t = task(id);
      if (t.files[i] && t.files[i].name === name) t.files.splice(i, 1);
      log('J. Ortiz (Apex)', `${kind === 'url' ? 'Removed link' : 'Deleted attachment'} ${name} from ${id}`, id);
      UI.modal = null; commit(); toast(`${name} ${kind === 'url' ? 'removed' : 'deleted'}.`);
    },
    'add-rca': () => { UI.errors = {}; UI.modal = { type: 'addTask', scope: 'D1', title: '' }; render(); document.getElementById('m-title')?.focus(); },
    'add-rca-confirm'() {
      const m = UI.modal; if (!m.title.trim()) { UI.errors = { title: true }; render(); return; }
      const id = 'T' + (Math.max(...S.tasks.map(t => Number(t.id.slice(1)))) + 1);
      S.tasks.push({ id, type: 'Root Cause', scope: m.scope, title: m.title.trim(), addedBySupplier: true, assignee: 'J. Ortiz (Apex)', due: S.qn.due, status: 'Open', code: null, analysis: '', files: [], versions: [] });
      log('J. Ortiz (Apex)', `Added ${id} · Root Cause on ${m.scope === 'N' ? 'the notification' : defName(m.scope)}`, id);
      UI.modal = null; save(); A['edit-task']({ id }); toast(`${id} added — fill it in and submit when ready.`);
    },
    'submit-qn': () => { UI.errors = {}; UI.modal = { type: 'submitQN', summary: '' }; render(); document.getElementById('m-summary')?.focus(); },
    'submit-qn-confirm'() {
      const m = UI.modal; if (m.summary.trim().length < 10) { UI.errors = { summary: true }; render(); return; }
      S.qn.submitted = true; S.qn.resolutionSummary = m.summary.trim(); S.qn.submittedAt = log('J. Ortiz (Apex)', 'Submitted 1042 for final review', 'N');
      UI.modal = null; commit(); toast('1042 submitted to Acme Motors.');
    },
    'modal-cancel': () => { UI.modal = null; UI.errors = {}; render(); }
  };

  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act],[data-href],[data-toast],[data-ext]'); if (!el) return;
    if (el.matches('.modal-wrap') && ev.target !== el) return;
    if (el.dataset.ext) { window.open(el.dataset.ext, '_blank', 'noopener'); return; }
    if (el.dataset.toast && !el.dataset.act) { ev.preventDefault(); toast(el.dataset.toast); return; }
    if (el.dataset.href && !el.dataset.act) { ev.preventDefault(); go(el.dataset.href); return; }
    const fn = A[el.dataset.act]; if (fn) { if (el.tagName !== 'DIV') ev.preventDefault(); fn(Object.assign({}, el.dataset), ev); }
  });
  function setPath(path, value) { const p = path.split('.'); let o = UI; while (p.length > 1) o = o[p.shift()]; o[p[0]] = value; }
  document.addEventListener('input', ev => {
    const el = ev.target;
    if (el.dataset.bindReply) { UI.reply[el.dataset.bindReply] = el.value; return; }
    if (el.dataset.bindUrl) { UI.url[el.dataset.bindUrl] = el.value; if (UI.urlErr[el.dataset.bindUrl]) { UI.urlErr[el.dataset.bindUrl] = null; render(); } return; }
    const b = el.dataset.bind; if (!b || el.tagName === 'SELECT') return;
    setPath(b, el.value); if (b.startsWith('q.')) render();
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.upload) { uploadFiles(el.dataset.upload, [...el.files]); return; }
    if (el.dataset.actChange === 'view') { const r = route(); go(`#/${r.role}?v=${el.value}`); return; }
    const b = el.dataset.bind; if (!b || el.tagName !== 'SELECT') return;
    setPath(b, el.value); if (b === 'draft.group') { UI.draft.code = ''; UI.errors.group = false; } if (b === 'draft.code') UI.errors.code = false; render();
  });
  // Dropzone (CuiFileUploadField enableDragAndDrop)
  document.addEventListener('dragover', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (!z) return; ev.preventDefault(); if (UI.dragOver !== z.dataset.drop) { UI.dragOver = z.dataset.drop; z.classList.add('is-hover'); } });
  document.addEventListener('dragleave', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (z && !z.contains(ev.relatedTarget)) { UI.dragOver = null; z.classList.remove('is-hover'); } });
  document.addEventListener('drop', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (!z) return; ev.preventDefault(); UI.dragOver = null; uploadFiles(z.dataset.drop, [...ev.dataTransfer.files]); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.bindUrl) { ev.preventDefault(); A['add-url']({ id: ev.target.dataset.bindUrl }); return; } });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { if (UI.modal) A['modal-cancel'](); else if (UI.drawer) A['close-drawer'](); } });
  window.addEventListener('hashchange', render);
  window.addEventListener('storage', e => { if (e.key === KEY) { S = load(); render(); } });
  render();
})();
