/* Quality Notifications prototype — one page, hash-routed.
   #/buyer · #/buyer/QN-1042 · #/buyer/QN-1042/T2 (drawer)
   #/supplier · #/supplier/QN-1042 · #/supplier/QN-1042/T2 (read-only drawer)
   #/email/<n>
   State lives in localStorage so buyer and supplier see each other's actions. */
(function () {
  'use strict';

  const KEY = 'qn-proto-v1';
  const CAT = window.QN_CATALOG;
  const ME = { buyer: { name: 'Dana Lee', org: 'buyer' }, supplier: { name: 'J. Ortiz', org: 'supplier' } };
  const TASK_KIND = { 'Open': 'info', 'In Progress': 'primary', 'Action Required': 'critical', 'In Buyer Review': 'warning', 'Closed': 'positive' };
  const INSPECTION_URL = { buyer: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/buyer.html', supplier: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/index.html' };

  let S = load();
  let UI = freshUI();

  function freshUI() {
    return { view: { buyer: 'all', supplier: 'mine' }, q: { buyer: '', supplier: '' }, scope: 'All', editing: null, draft: null,
             errors: {}, sendback: false, sendbackReason: '', modal: null, open: { att: false, hist: false }, editReviewer: false, composer: '' };
  }
  function seed() { const s = JSON.parse(JSON.stringify(window.QN_SEED)); s.v = 1; s.clockMs = new Date(2026, 9, 29, 9, 0).getTime(); return s; }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch (e) { /* fall through */ } return seed(); }
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  // ---------- clock: every action moves the demo clock forward 7 minutes ----------
  const pad = n => String(n).padStart(2, '0');
  function fmt(d) { let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()} ${h}:${pad(d.getMinutes())} ${ap}`; }
  function tick() { const d = new Date(S.clockMs); d.setMinutes(d.getMinutes() + 7); S.clockMs = d.getTime(); return fmt(d); }
  const day = stamp => stamp.slice(0, 5);
  const date = stamp => stamp.slice(0, 10);

  // ---------- helpers ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n, alt = '') => `<img src="assets/icons/${n}.svg" alt="${esc(alt)}">`;
  const chip = (label, kind = 'default', o = {}) => `<span class="chip chip--${kind}${o.outlined ? ' chip--o' : ''}${o.md ? ' chip--md' : ''}">${esc(label)}</span>`;
  const statusChip = (st, md) => chip(st, TASK_KIND[st], { md });
  function btn(label, act, o = {}) {
    const cls = `btn btn--${o.kind || 'primary'}${o.size ? ' btn--' + o.size : ''}`;
    const data = Object.entries(o.data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
    return `<button class="${cls}" type="button" data-act="${act}"${data}${o.disabled ? ' disabled' : ''}>${esc(label)}</button>`;
  }
  const field = (label, value, sub, o = {}) => `<div class="field"><div class="field__label">${esc(label)}</div><div class="${o.cls || ''}">${o.html ? value : esc(value)}</div>${sub ? `<div class="field__sub${o.subCls ? ' ' + o.subCls : ''}">${esc(sub)}</div>` : ''}</div>`;
  const fileIcon = name => /\.pdf$/i.test(name) ? 'file-pdf-outline' : /\.(jpe?g|png)$/i.test(name) ? 'image-outline' : 'page-blank';
  const task = id => S.tasks.find(t => t.id === id);
  const scopeLabel = sc => sc === 'N' ? 'Notification level' : `Defect ${sc} · ${S.defects.find(d => d.id === sc).title}`;
  const verb = t => ({ 'Root Cause': 'Root cause analysis', 'Corrective': 'Corrective action', 'Preventive': 'Preventive action', 'Generic': 'Response' }[t.type]);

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
  function taskWith(t) { return t.status === 'In Buyer Review' ? 'buyer' : t.status === 'Closed' ? null : 'supplier'; }
  function withLabel(role, b, s) {
    if (role === 'buyer') return b && s ? 'Buyer · Supplier' : b ? 'Buyer' : s ? 'Supplier' : '—';
    return b && s ? 'You · Acme' : b ? 'Acme' : s ? 'You' : '—';
  }
  function withCell(role, b, s) {
    const label = withLabel(role, b, s);
    if (label === '—') return '—';
    const mine = role === 'buyer' ? b : s;
    return `<span class="with"><i class="dot dot--${mine ? 'warning' : 'info'}"></i>${esc(label)}</span>`;
  }

  // ---------- event log ----------
  function log(who, text, scope) {
    const at = tick();
    S.history.push({ who, text, at });
    S.thread.push({ kind: 'sys', text: `${who.replace(' (Apex)', '')} ${text.charAt(0).toLowerCase() + text.slice(1)}`, scope, at: day(at) });
    return at;
  }
  function mail(to, kind, extra = {}) { S.emails.push(Object.assign({ to, kind, at: fmt(new Date(S.clockMs)) }, extra)); }

  // ======================================================================
  // Chrome
  // ======================================================================
  function buyerHeader() {
    const links = ['Travel & Expenses', 'Requests', 'Orders', 'Inventory', 'Quality', 'Invoices', 'Payments', 'Suppliers', 'Setup'];
    return `<header class="coupa-header">
      <div class="coupa-header__bar">
        <span class="coupa-header__logo">${icon('coupa-logo', 'Coupa')}</span>
        <button class="coupa-search" type="button" data-toast="Global search is out of scope for this prototype.">${icon('global-search')} What do you need?</button>
        <div class="coupa-header__actions">
          <button class="pill pill--avatar" type="button" data-toast="Signed in as Dana Lee (Quality Owner).">DL</button>
          <button class="pill" type="button" data-href="#/email">${icon('bell', 'Notifications')}</button>
          <button class="pill" type="button" data-toast="Cart is empty.">${icon('cart', 'Cart')}</button>
          <button class="pill" type="button" data-toast="Help is out of scope for this prototype.">${icon('help', 'Help')}</button>
        </div>
      </div>
      <nav class="coupa-nav"><button class="home" type="button" data-toast="Home">${icon('home', 'Home')}</button>${links.map(l => l === 'Quality'
        ? `<button class="is-active" type="button" data-href="#/buyer">Quality</button>`
        : `<button type="button" data-toast="${esc(l)} is out of scope for this prototype.">${esc(l)}</button>`).join('')}</nav>
    </header>`;
  }
  function cspHeader() {
    const links = ['Home', 'Profile', 'Orders', 'Service/Time Sheets', 'ASN', 'Invoices', 'Catalogs', 'Business Performance', 'Sourcing', 'Add-ons', 'Quality', 'Setup'];
    const unread = S.emails.filter(e => e.to === 'supplier').length;
    return `<header class="csp-header">
      <div class="csp-header__bar">
        <span class="logo">${icon('csp-logo', 'Coupa')}</span><span class="portal">Supplier Portal</span>
        <span class="spacer"></span>
        <span class="cap muted">Customer:</span><button class="link" type="button" data-toast="Customer switching is out of scope — this demo is Acme Motors.">Acme Motors ▾</button>
        <button class="semi" type="button" data-href="#/email">Notifications · ${unread}</button>
        <span class="avatar" title="J. Ortiz, Quality Specialist">JO</span>
      </div>
      <nav class="csp-nav">${links.map(l => l === 'Quality'
        ? `<button class="is-active" type="button" data-href="#/supplier">Quality</button>`
        : `<button type="button" data-toast="${esc(l)} is out of scope for this prototype.">${esc(l)}</button>`).join('')}</nav>
    </header>`;
  }
  function subnav(role) {
    const first = role === 'buyer' ? 'Defect Notifications' : 'Quality Notifications';
    return `<div class="subnav"><button class="is-active" type="button" data-href="#/${role}">${first}</button>
      <button type="button" data-ext="${INSPECTION_URL[role]}">Inspections</button></div>`;
  }
  const footer = () => `<footer class="footer">${icon('footer-logo', 'Coupa')}<div>Business Spend Management  •  English  •  Accessibility  •  Coupa Cares</div></footer>`;
  function viewAs(active) {
    const items = [['email', 'Email', '#/email'], ['supplier', 'Supplier', '#/supplier/QN-1042'], ['buyer', 'Buyer', '#/buyer/QN-1042']];
    return `<div class="viewas"><span>View as</span>${items.map(([k, l, h]) => `<button type="button" class="${k === active ? 'is-active' : ''}" data-href="${h}">${l}</button>`).join('')}
      <button type="button" data-act="reset" title="Reset the demo to its starting state">↺ Reset</button></div>`;
  }

  // ======================================================================
  // 01 / 04 — lists
  // ======================================================================
  function rows() {
    const live = { id: S.qn.id, erp: S.qn.erp, title: S.qn.title, supplier: S.qn.supplier, customer: S.qn.customer, item: S.qn.item.name, itemId: S.qn.item.id,
      po: '5001 / 1', defects: S.defects.length, closed: closedCount(), total: S.tasks.length, status: qnStatus(), withBuyer: buyerTurn(), withSupplier: supplierTurn(),
      due: S.qn.due, health: S.qn.closed ? 'Closed ' + day(S.qn.closedAt) : 'Due in 10 d', reviewer: S.qn.reviewer, live: true };
    return [live, ...S.others];
  }
  const VIEWS = {
    buyer: [['review', 'Needs my review', r => r.withBuyer], ['all', 'All open', r => r.status !== 'Closed'], ['overdue', 'Overdue', r => r.overdue], ['ar', 'Action Required', r => r.status === 'Action Required'], ['closed', 'Closed', r => r.status === 'Closed']],
    supplier: [['mine', 'Needs my action', r => r.withSupplier], ['all', 'All open', r => r.status !== 'Closed'], ['overdue', 'Overdue', r => r.overdue], ['sent', 'Sent back', r => r.status === 'Action Required'], ['closed', 'Closed', r => r.status === 'Closed']]
  };
  function listPage(role) {
    const all = rows();
    const views = VIEWS[role];
    const view = views.find(v => v[0] === UI.view[role]) || views[0];
    const q = UI.q[role].trim().toLowerCase();
    const shown = all.filter(view[2]).filter(r => !q || [r.id, r.title, r.supplier, r.customer, r.item, r.itemId, r.po].join(' ').toLowerCase().includes(q));
    const buyer = role === 'buyer';
    const title = buyer ? 'Defect Notifications' : 'Quality Notifications';
    const lead = buyer ? 'Quality notifications raised in your ERP / QMS against supplier deliveries. Review supplier responses and close resolved notifications.'
                       : 'Quality issues your customer found in material you supplied. Respond to each task with root cause and corrective action by its due date.';
    const body = shown.map(r => `<tr class="row-link" data-act="open-qn" data-id="${r.id}">
        <td><div class="link">${r.id}</div><div class="cell-sub">ERP ${r.erp}</div></td>
        <td style="width:200px">${esc(r.title)}</td>
        <td>${esc(buyer ? r.supplier : r.customer)}</td>
        <td><div>${esc(r.item)}</div><div class="cell-sub">${r.itemId}</div></td>
        <td class="link">${r.po}</td>
        <td>${r.defects}</td>
        <td style="width:110px"><div>${r.closed} of ${r.total} closed</div><div class="progress"><i style="width:${Math.round(100 * r.closed / r.total)}%"></i></div></td>
        <td>${statusChip(r.status)}</td>
        <td>${withCell(role, r.withBuyer, r.withSupplier)}</td>
        <td><div>${r.due}</div><div class="cell-sub${r.overdue ? ' crit' : ''}">${r.health}</div></td>
        <td>${esc(r.reviewer)}</td>
      </tr>`).join('');
    return `<div class="page">${buyer ? buyerHeader() : cspHeader()}${subnav(role)}
      <main class="body">
        <div class="page-heading"><div class="spacer"><h1>${title}</h1><div class="lead">${lead}</div></div>
          ${btn(buyer ? 'Export' : 'Download CSV', 'toast', { kind: 'outline', data: { msg: 'Export is out of scope for this prototype.' } })}</div>
        <div class="chips"><span class="semi" style="color:var(--t2)">Views</span>${views.map(([k, l, f]) => {
          const n = all.filter(f).length; const on = k === view[0];
          return `<button type="button" class="chip chip--md ${on ? 'chip--primary' : 'chip--default chip--o'}" data-act="set-view" data-role="${role}" data-view="${k}">${l}${k === 'closed' ? '' : ' · ' + n}</button>`; }).join('')}</div>
        <section class="card">
          <div class="table-toolbar"><h3>${view[1]}</h3><span class="spacer"></span>
            <label class="search">${icon('global-search')}<input id="q-${role}" data-bind="q.${role}" value="${esc(UI.q[role])}" placeholder="Search QN, ${buyer ? 'supplier' : 'customer'}, item, PO"></label>
            ${btn('Filters', 'toast', { kind: 'outline', data: { msg: 'Advanced filters are out of scope for this prototype.' } })}</div>
          <table><thead><tr><th>QN ID</th><th>Description</th><th>${buyer ? 'Supplier' : 'Customer'}</th><th>Item</th><th>PO / Line</th><th>Defects</th><th>Tasks</th><th>Status</th><th>Action with</th><th>Due ↕</th><th>${buyer ? 'Reviewer' : 'Contact'}</th></tr></thead>
            <tbody>${body || `<tr><td colspan="11" class="empty">No notifications in this view.</td></tr>`}</tbody></table>
          <div class="table-foot">Showing ${shown.length} of ${all.length}${buyer ? '' : ' · Customers: Acme Motors, Northwind Trucks'} · Only QN-1042 opens in this prototype</div>
        </section>
      </main>${footer()}</div>`;
  }

  // ======================================================================
  // 02 / 05 — notification detail
  // ======================================================================
  function alertFor(role) {
    const q = S.qn; const ar = S.tasks.filter(t => t.status === 'Action Required'); const rev = S.tasks.filter(t => t.status === 'In Buyer Review');
    const a = (style, title, desc, action, o = {}) => `<section class="alert alert--${style}${o.standard ? ' alert--standard' : ''}${o.small ? ' alert--small' : ''}" role="status">
      <span class="alert__icon">${style === 'positive' ? '✓' : '!'}</span><div class="alert__text"><div class="alert__title">${esc(title)}</div>${desc ? `<div>${esc(desc)}</div>` : ''}</div>${action || ''}</section>`;
    const link = (label, act, data = {}) => `<button class="link" type="button" data-act="${act}"${Object.entries(data).map(([k, v]) => ` data-${k}="${v}"`).join('')}>${esc(label)}</button>`;
    if (q.closed) return a('positive', `Closed on ${date(q.closedAt)}`, `Resolution: ${q.resolutionReason}.`, '', { standard: true });
    if (role === 'buyer') {
      if (q.submitted) return a('warning', 'Ready for your final review', `Apex Exhaust Systems submitted the notification on ${date(q.submittedAt)}: “${q.resolutionSummary}”`, link('Close notification', 'close-qn'));
      if (rev.length) { const t = rev[0]; const v = t.versions[0]; return a('warning', 'Your review is required', `Apex Exhaust Systems ${v && v.v !== 'v1' ? 'resubmitted' : 'submitted'} ${t.id} · ${t.type} (${v ? v.v : 'v1'}) on ${v ? v.at.slice(0, 10) : ''}.${rev.length > 1 ? ` ${rev.length - 1} more task${rev.length > 2 ? 's' : ''} waiting.` : ''}${ar.length ? ` ${ar.map(x => x.id).join(', ')} ${ar.length > 1 ? 'are' : 'is'} back with the supplier.` : ''}`, link(`Review ${t.id}`, 'open-task', { id: t.id })); }
      if (allClosed()) return a('info', 'All tasks accepted', 'Waiting for Apex Exhaust Systems to submit the notification.');
      return a('info', 'Waiting on Apex Exhaust Systems', `${S.tasks.length - closedCount()} of ${S.tasks.length} tasks are open with the supplier.`);
    }
    if (q.submitted) return a('info', 'Submitted to Acme Motors', `Waiting for ${q.reviewer} to review and close the notification.`);
    if (allClosed()) return a('positive', 'All tasks accepted', 'Submit the notification so Acme Motors can close it.', link('Submit notification', 'submit-qn'), { standard: true });
    const todo = S.tasks.filter(t => ['Open', 'Action Required'].includes(t.status));
    if (ar.length) return a('critical', `${todo.length} task${todo.length > 1 ? 's' : ''} need${todo.length > 1 ? '' : 's'} your input`, `${ar[0].id} was sent back by ${q.reviewer}: “${ar[0].sentBack}”${todo.length > ar.length ? ` ${todo.filter(t => t.status === 'Open').map(t => t.id).join(', ')} not started.` : ''}`, link(`Go to ${ar[0].id}`, 'edit-task', { id: ar[0].id }));
    if (todo.length) return a('warning', `${todo.length} task${todo.length > 1 ? 's' : ''} not started`, `Start ${todo.map(t => t.id).join(', ')} to respond to Acme Motors.`, link(`Start ${todo[0].id}`, 'edit-task', { id: todo[0].id }));
    return a('info', 'Waiting on Acme Motors', `${rev.length} task${rev.length === 1 ? ' is' : 's are'} in review.`);
  }

  function summaryCard(role) {
    const q = S.qn; const buyer = role === 'buyer';
    const reviewer = buyer
      ? (UI.editReviewer
          ? `<select class="reviewer-select" data-bind="reviewer" autofocus>${['Dana Lee', 'Raj Patel', 'Mark Chen'].map(n => `<option${n === q.reviewer ? ' selected' : ''}>${n}</option>`).join('')}</select>`
          : `<button class="link" type="button" data-act="edit-reviewer">${esc(q.reviewer)} ✎</button>`)
      : esc(q.reviewer);
    return `<section class="card"><div class="card__pad">
      <div class="card__head"><h3>Summary</h3><span class="spacer"></span>${q.closed ? chip('Closed ' + date(q.closedAt), 'positive', { outlined: true }) : chip('Due in 10 d', 'default', { outlined: true })}</div>
      <div class="grid">
        ${field('Notification ID', q.id)}${field('ERP Notification ID', q.erp)}${field('Status', statusChip(qnStatus()), '', { html: true })}${field('Due Date', q.due, q.dueIn)}
        ${field(buyer ? 'Reviewer' : 'Customer Contact', reviewer, buyer ? 'Editable in Coupa' : q.contactEmail, { html: true })}
        ${field('Supplier', buyer ? `<a href="#" data-toast="Supplier 360 is out of scope for this prototype.">${q.supplier}</a>` : q.supplier + ' (you)', '', { html: true })}
        ${field('Supplier Site', q.site)}${field('Category', q.category)}${field('Requested By', q.requestedBy)}
        ${buyer ? field('Decision Owner', q.decisionOwner, 'Setup › Quality Collaboration') : field('Customer', q.customer)}
        ${field('Discovery Date', q.discovery)}${field('Request Date', q.request)}${field('Created Date', q.created)}
        ${field('Resolution Reason', q.resolutionReason || '—')}${field('Last Updated', S.history[S.history.length - 1].at.slice(0, 10) + ' · ' + S.history[S.history.length - 1].who.replace(' (Apex)', ''))}
      </div>
      <div class="grid grid--2">${field('Description', q.description)}${field('Additional Details', q.additional)}</div>
      ${q.submitted ? `<div class="grid grid--2">${field('Supplier resolution summary', q.resolutionSummary, 'Submitted ' + q.submittedAt)}</div>` : ''}
    </div></section>`;
  }

  function itemCard(role) {
    const i = S.qn.item, r = S.qn.refs;
    const L = (t, msg) => `<a href="#" data-toast="${msg}">${esc(t)}</a>`;
    return `<section class="card"><div class="card__pad">
      <div class="card__head"><h3>Item &amp; References</h3></div>
      <div class="grid">
        ${field('Item', L(i.name, 'The item record is out of scope for this prototype.'), '', { html: true })}${field('Item ID / Number', i.id)}${field('Supplier Part #', i.spn)}${field('Manufacturer Part #', i.mpn)}${field('Warehouse', i.warehouse)}
        ${field('Batch', i.batch)}${field('Lot / Serial', i.lot)}${field('Complaint Qty', i.complaintQty)}${field('Return Qty', i.returnQty, 'Return date ' + i.returnDate)}${field('Return Authorization', i.rma)}
      </div>
      <div class="divider"></div><div class="strong">References</div>
      <div class="grid">
        ${field('Purchase Order', L(r.po, 'Purchase orders are out of scope for this prototype.'), '', { html: true })}
        ${field('Advance Ship Notice', L(r.asn, 'ASNs are out of scope for this prototype.'), '', { html: true })}
        ${field('Goods Receipt', L(r.gr, 'Goods receipts are out of scope for this prototype.'), '', { html: true })}
        ${field('Quality Inspection', `<a href="${INSPECTION_URL[role]}" target="_blank" rel="noopener">${r.inspection} · Open inspection ↗</a>`, `Inspected ${r.inspectedOn} · Characteristic 5 failed`, { html: true, subCls: 'crit' })}
        <div></div>
      </div>
    </div></section>`;
  }

  function defectsCard() {
    const count = id => S.tasks.filter(t => t.scope === id).length;
    return `<section class="card card--flush"><div class="card__head"><h3>Defects (${S.defects.length})</h3></div>
      <table><thead><tr><th>#</th><th>Defect</th><th>Qty</th><th>Found on</th><th>Assigned to</th><th>ERP / Supplier ref</th><th>Tasks</th></tr></thead><tbody>
      ${S.defects.map(d => `<tr><td class="semi">${d.id}</td><td style="width:320px"><div class="semi">${esc(d.title)}</div><div class="cell-sub">${esc(d.detail)}</div></td>
        <td>${d.qty}</td><td>${d.found}</td><td>${esc(d.assigned)}</td><td>${esc(d.ref)}</td>
        <td><button class="link" type="button" data-act="set-scope" data-scope="${d.id}">${count(d.id)}</button></td></tr>`).join('')}
      </tbody></table></section>`;
  }

  function tasksCard(role) {
    const buyer = role === 'buyer';
    const n = S.tasks.length, c = closedCount();
    const rowAction = t => {
      if (buyer) return `<button class="link" type="button" data-act="open-task" data-id="${t.id}">${t.status === 'In Buyer Review' ? 'Review' : 'View'}</button>`;
      if (UI.editing === t.id) return `<span class="semi" style="color:var(--t3)">Editing</span>`;
      if (['Open', 'In Progress', 'Action Required'].includes(t.status) && !S.qn.submitted)
        return `<button class="link" type="button" data-act="edit-task" data-id="${t.id}">${{ 'Open': 'Start', 'In Progress': 'Edit', 'Action Required': 'Respond' }[t.status]}</button>`;
      return `<button class="link" type="button" data-act="open-task" data-id="${t.id}">View</button>`;
    };
    const tr = t => {
      const w = taskWith(t);
      const sel = buyer ? t.status === 'In Buyer Review' && location.hash.endsWith('/' + t.id) : UI.editing === t.id;
      return `<tr class="${sel ? 'is-selected' : ''}" id="task-${t.id}"><td class="semi">${t.id}</td><td>${chip(t.type, 'default', { outlined: true })}</td>
        <td style="width:260px"><div>${esc(t.title)}${t.addedBySupplier ? ' <span class="cell-sub">(added by supplier)</span>' : ''}</div><div class="cell-sub">${t.code ? `${t.type} › ${esc(t.code.group)} › ${esc(t.code.code)}` : t.status === 'Open' ? 'Not started' : t.type === 'Generic' ? 'No catalog code' : 'Code not selected'}</div></td>
        <td>${esc(t.assignee)}</td><td>${t.due}</td><td>${statusChip(t.status)}</td>
        <td>${withCell(role, w === 'buyer', w === 'supplier')}</td><td>${rowAction(t)}</td></tr>
        ${!buyer && UI.editing === t.id ? `<tr class="editor"><td colspan="8">${editor(t)}</td></tr>` : ''}`;
    };
    const groups = ['N', ...S.defects.map(d => d.id)].map(sc => {
      const ts = S.tasks.filter(t => t.scope === sc); if (!ts.length) return '';
      return `<tr class="group"><td colspan="8">${esc(scopeLabel(sc))}</td></tr>${ts.map(tr).join('')}`;
    }).join('');
    const foot = buyer ? `<div class="table-foot">Suppliers can add Root Cause tasks. Buyers accept or send back each submitted task.</div>`
      : `<div class="table-toolbar">${btn('+ Add Root Cause task', 'add-rca', { kind: 'outline', size: 'sm', disabled: S.qn.submitted || S.qn.closed })}<span class="cap muted">You can add Root Cause tasks to the notification or to a defect.</span></div>`;
    return `<section class="card card--flush"><div class="card__head"><h3>Tasks (${n})</h3><span class="spacer"></span><span class="semi" style="color:var(--t2)">${c} of ${n} closed</span><div class="progress" style="width:160px;margin:0"><i style="width:${Math.round(100 * c / n)}%"></i></div></div>
      <table><thead><tr><th>ID</th><th>Type</th><th>Task</th><th>Assignee</th><th>Due</th><th>Status</th><th>Action with</th><th></th></tr></thead><tbody>${groups}</tbody></table>${foot}</section>`;
  }

  function editor(t) {
    const d = UI.draft, e = UI.errors;
    const coded = t.type !== 'Generic';
    const groups = coded ? Object.keys(CAT[t.type]) : [];
    const codes = coded && d.group ? CAT[t.type][d.group] : [];
    const opt = (list, val, ph) => `<option value="">${ph}</option>` + list.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('');
    return `<div class="editor__body">
      <div class="editor__head"><span class="strong">Respond to ${t.id} · ${t.type}</span>${statusChip(t.status)}<span class="spacer"></span><span class="cap muted">${d.savedAt ? 'Draft saved ' + d.savedAt : 'Not saved yet'}</span></div>
      ${t.status === 'Action Required' ? `<section class="alert alert--critical alert--standard alert--small"><span class="alert__icon">!</span><div class="alert__text"><span class="strong">Sent back by ${esc(S.qn.reviewer)} —</span> “${esc(t.sentBack)}”</div></section>` : ''}
      <div class="ctl" style="max-width:none"><span class="cap muted">${esc(t.title)} · ${esc(scopeLabel(t.scope))}</span></div>
      ${coded ? `<div class="form-row">
        <div class="ctl"><label>Catalog type <span class="req">*</span></label><select disabled><option>${t.type}</option></select></div>
        <div class="ctl${e.group ? ' has-error' : ''}"><label for="f-group">Group <span class="req">*</span></label><select id="f-group" data-bind="draft.group">${opt(groups, d.group, 'Select a group')}</select>${e.group ? '<span class="help">Select a group.</span>' : ''}</div>
        <div class="ctl${e.code ? ' has-error' : ''}"><label for="f-code">Code <span class="req">*</span></label><select id="f-code" data-bind="draft.code"${d.group ? '' : ' disabled'}>${opt(codes, d.code, d.group ? 'Select a code' : 'Select a group first')}</select>${e.code ? '<span class="help">Select a code.</span>' : ''}</div>
      </div>` : ''}
      <div class="ctl${e.analysis ? ' has-error' : ''}"><label for="f-analysis">${verb(t)} <span class="req">*</span></label>
        <textarea id="f-analysis" data-bind="draft.analysis" maxlength="2000" placeholder="Describe what you found, the evidence, and the scope of affected material…">${esc(d.analysis)}</textarea>
        <span class="help" id="f-analysis-help">${e.analysis ? 'Add at least 20 characters so Acme Motors can review it.' : `Visible to Acme Motors once you submit. ${d.analysis.length} / 2000 characters.`}</span></div>
      <div class="chips chips--sm"><span class="semi" style="color:var(--t2)">Attachments</span>
        ${d.files.map((f, i) => `<span class="chip chip--default chip--o">${esc(f)}<button class="x" type="button" data-act="remove-file" data-i="${i}" aria-label="Remove ${esc(f)}">×</button></span>`).join('')}
        <label class="link" for="file-input">+ Add file</label><input type="file" id="file-input" multiple hidden></div>
      <div class="editor__actions"><span class="cap muted spacer">Submitting sends ${t.id} to Acme Motors for review (status → In Buyer Review).</span>
        ${btn('Cancel', 'cancel-edit', { kind: 'text' })}${btn('Save draft', 'save-draft', { kind: 'outline' })}${btn('Submit for review', 'submit-task')}</div>
    </div>`;
  }

  function libraryCards() {
    const files = [...S.files, ...S.tasks.flatMap(t => t.files.map(f => ({ name: f, scope: t.id, from: t.id === 'T1' ? 'K. Brandt' : 'J. Ortiz' })))];
    const att = `<section class="card"><div class="card__pad"><div class="card__head"><h3>Attachments Library</h3><span class="spacer"></span><button class="link" type="button" data-act="toggle" data-k="att">${UI.open.att ? 'Collapse' : 'Expand'}</button></div>
      <div style="color:var(--t2)">Attachments: ${files.length} files · ${['Notification', ...S.defects.map(d => d.id), ...S.tasks.map(t => t.id)].map(sc => `${sc === 'Notification' ? 'Notification' : sc} ${files.filter(f => f.scope === sc).length}`).join(' · ')}</div>
      ${UI.open.att ? `<div>${files.map(f => `<div class="file">${icon(fileIcon(f.name))}<a href="#" data-toast="File preview is out of scope for this prototype.">${esc(f.name)}</a><span class="spacer"></span>${chip(f.scope, 'default', { outlined: true })}<span class="cap muted">from ${esc(f.from)}</span></div>`).join('')}</div>` : ''}
      </div></section>`;
    const hist = `<section class="card"><div class="card__pad"><div class="card__head"><h3>History</h3><span class="spacer"></span><button class="link" type="button" data-act="toggle" data-k="hist">${UI.open.hist ? 'Collapse' : 'Expand'}</button></div>
      <div style="color:var(--t2)">${S.history.length} events · last update ${S.history[S.history.length - 1].at} by ${esc(S.history[S.history.length - 1].who)}</div>
      ${UI.open.hist ? `<table><tbody>${S.history.slice().reverse().map(h => `<tr><td class="cap muted" style="width:170px">${h.at}</td><td class="semi" style="width:170px">${esc(h.who)}</td><td>${esc(h.text)}</td></tr>`).join('')}</tbody></table>` : ''}
      </div></section>`;
    return att + hist;
  }

  function collab(role) {
    const scopes = ['All', 'N', ...S.defects.map(d => d.id), ...S.tasks.map(t => t.id)];
    const label = sc => sc === 'All' ? 'All' : sc === 'N' ? 'Notification' : task(sc) ? `${sc} ${task(sc).type}` : sc;
    const scopeOf = m => m.scope || ((m.text.match(/\bT\d+\b/) || [])[0]) || 'N';
    const items = S.thread.filter(m => UI.scope === 'All' || scopeOf(m) === UI.scope);
    const name = m => {
      if (role === 'buyer') return m.who === 'Dana Lee' ? 'Dana Lee (you)' : m.org === 'supplier' ? `${m.who} · Apex` : m.who;
      return m.org === 'supplier' ? `${m.who} (you)` : `${m.who} · Acme`;
    };
    const initials = w => w.split(' ').map(p => p[0]).join('').replace('.', '').slice(0, 2).toUpperCase();
    const target = UI.scope === 'All' ? 'N' : UI.scope;
    return `<section class="card side"><div class="card__pad">
      <div class="card__head"><h3>Collaboration</h3><span class="spacer"></span><span class="semi muted">${S.thread.filter(m => m.kind === 'msg').length}</span></div>
      <div class="chips chips--sm">${scopes.map(sc => `<button type="button" class="chip ${UI.scope === sc ? 'chip--primary' : 'chip--default chip--o'}" data-act="set-scope" data-scope="${sc}">${esc(label(sc))}</button>`).join('')}</div>
      <div class="thread" id="thread">${items.length ? items.map(m => m.kind === 'sys'
        ? `<div class="sys"><span class="spacer">${esc(m.text)}</span><span>${m.at}</span></div>`
        : `<div class="msg"><span class="avatar">${initials(m.who)}</span><div class="bubble${m.who === ME[role].name ? ' bubble--mine' : ''}">
            <div class="bubble__meta"><span class="strong">${esc(name(m))}</span>${chip(label(m.scope), 'default', { outlined: true })}<span class="spacer"></span><span class="cap muted">${m.at}</span></div>
            <div class="prewrap">${esc(m.text)}</div></div></div>`).join('') : `<div class="empty">No comments on ${esc(label(UI.scope))} yet.</div>`}</div>
      <div class="composer"><div class="field__label">Add a comment</div>
        <textarea id="composer" data-bind="composer" placeholder="Type a message to ${role === 'buyer' ? 'Apex Exhaust Systems' : 'Acme Motors'}…">${esc(UI.composer)}</textarea>
        <div class="composer__row"><span class="cap muted spacer">Posting to: ${esc(label(target))}</span>${btn('Add Comment', 'post-comment', { kind: 'soft', size: 'sm' })}</div></div>
    </div></section>`;
  }

  function actionBar(role) {
    const q = S.qn;
    if (role === 'buyer') {
      const note = q.closed ? `Closed ${q.closedAt} · ${q.resolutionReason}` : q.submitted ? 'The supplier submitted this notification — you can close it.' : 'Close is available once the supplier submits the notification';
      return `<div class="action-bar">${btn('View All Notifications', 'nav', { kind: 'outline', data: { href: '#/buyer' } })}<span class="spacer"></span><span class="cap muted">${esc(note)}</span>${btn('Close Notification', 'close-qn', { disabled: !q.submitted || q.closed })}</div>`;
    }
    const note = q.closed ? `Closed by ${q.reviewer} on ${date(q.closedAt)}` : q.submitted ? `Submitted ${q.submittedAt} — waiting for Acme Motors` : allClosed() ? 'All tasks accepted — ready to submit' : `Submit when all ${S.tasks.length} tasks are closed (${closedCount()} of ${S.tasks.length} closed)`;
    return `<div class="action-bar">${btn('Back to Quality Notifications', 'nav', { kind: 'outline', data: { href: '#/supplier' } })}<span class="spacer"></span><span class="cap muted">${esc(note)}</span>${btn('Submit Notification', 'submit-qn', { disabled: !allClosed() || q.submitted || q.closed })}</div>`;
  }

  function detailPage(role, taskId) {
    const buyer = role === 'buyer';
    const st = qnStatus();
    const b = buyerTurn(), s = supplierTurn();
    const withText = buyer ? (b || s ? `Action with: ${withLabel('buyer', b, s)}` : 'No action pending') : (s ? 'Your action is needed' : b ? 'Waiting on Acme Motors' : 'No action pending');
    return `<div class="page">${buyer ? buyerHeader() : cspHeader()}${subnav(role)}
      <main class="body">
        <div class="crumbs"><a href="#/${role}">${buyer ? 'Defect Notifications' : 'Quality Notifications'}</a><span>/</span><span>${S.qn.id}</span></div>
        <div class="page-heading"><h1>${S.qn.id} · ${esc(S.qn.title)}</h1>${statusChip(st, true)}<span class="with semi" style="color:var(--t2)">${b || s ? `<i class="dot dot--${(buyer ? b : s) ? 'warning' : 'info'}"></i>` : ''}${esc(withText)}</span></div>
        ${alertFor(role)}
        <div class="columns"><div class="stack">${summaryCard(role)}${itemCard(role)}${defectsCard()}${tasksCard(role)}${libraryCards()}</div>${collab(role)}</div>
      </main>${actionBar(role)}${footer()}</div>${taskId && task(taskId) ? drawer(role, task(taskId)) : ''}`;
  }

  // ======================================================================
  // 03 — task drawer
  // ======================================================================
  function drawer(role, t) {
    const buyer = role === 'buyer';
    const v = t.versions[0];
    const w = taskWith(t);
    const review = buyer && t.status === 'In Buyer Review';
    const comments = S.thread.filter(m => m.kind === 'msg' && m.scope === t.id).length;
    const vchip = x => !x.outcome ? chip(`${x.v} · ${day(x.at)}`, 'warning', { outlined: true }) : /^Accepted/.test(x.outcome) ? chip(`${x.v} · ${day(x.at)}`, 'positive', { outlined: true }) : chip(`${x.v} · ${day(x.at)}`, 'critical', { outlined: true });
    let foot;
    if (review && UI.sendback) {
      foot = `<div class="ctl${UI.errors.reason ? ' has-error' : ''}"><label for="f-reason">Reason for sending back <span class="req">*</span></label>
          <textarea id="f-reason" data-bind="sendbackReason" placeholder="Tell the supplier what is missing or needs to change…">${esc(UI.sendbackReason)}</textarea>
          <span class="help">${UI.errors.reason ? 'A reason is required — the supplier sees it on the task.' : `Shown to the supplier on the task and posted to the ${t.id} thread.`}</span></div>
        <div class="editor__actions"><span class="cap muted spacer">${t.id} returns to Action Required; the supplier is notified by email.</span>${btn('Cancel', 'sendback-cancel', { kind: 'outline' })}${btn('Send back to supplier', 'sendback-confirm')}</div>`;
    } else if (review) {
      foot = `<div class="editor__actions"><span class="cap muted spacer">Accept closes ${t.id}. Send back returns it to the supplier with your reason.</span>${btn('Send back', 'sendback-start', { kind: 'outline' })}${btn('Accept', 'accept-task')}</div>`;
    } else {
      const msg = t.status === 'Closed' ? `Accepted${v && v.outcome ? ' — ' + v.outcome.replace(/^Accepted by /, 'by ') : ''}.` : t.status === 'In Buyer Review' ? 'Acme Motors is reviewing this task.' : buyer ? 'Waiting on the supplier — nothing to review yet.' : `This task is yours to complete.`;
      foot = `<div class="editor__actions"><span class="cap muted spacer">${esc(msg)}</span>${!buyer && ['Open', 'In Progress', 'Action Required'].includes(t.status) && !S.qn.submitted ? btn('Edit task', 'edit-task', { data: { id: t.id } }) : btn('Close', 'close-drawer', { kind: 'outline' })}</div>`;
    }
    return `<div class="scrim" data-act="close-drawer"></div>
    <aside class="drawer" role="dialog" aria-label="${t.id} ${t.type}">
      <div class="drawer__head"><div class="drawer__title"><h3>${t.id} · ${t.type}</h3>${statusChip(t.status, true)}<button class="drawer__close" type="button" data-act="close-drawer" aria-label="Close">${icon('close-outline')}</button></div>
        <div class="cap muted">${S.qn.id} · ${esc(scopeLabel(t.scope))}</div></div>
      <div class="drawer__body">
        <div class="cap muted" style="margin-bottom:-12px">${esc(t.title)}</div>
        <div class="grid grid--4">${field('Assignee', t.assignee)}${field('Due', t.due)}${field('Submitted', v ? `${v.at.slice(0, 10)} · ${v.v}` : '—')}${field('Action with', withCell(role, w === 'buyer', w === 'supplier'), '', { html: true })}</div>
        ${t.type !== 'Generic' ? `<div><div class="section-title">${t.type === 'Root Cause' ? 'Root cause code' : 'Catalog code'}</div>${t.code
          ? `<div class="path">${chip(t.type, 'default', { outlined: true })}›${chip(t.code.group, 'default', { outlined: true })}›${chip(t.code.code, 'primary', { outlined: true })}</div>` : '<span class="muted">Not selected yet</span>'}</div>` : ''}
        <div><div class="section-title">${verb(t)} (supplier response)</div><div class="prewrap">${t.analysis ? esc(t.analysis) : '<span class="muted">No response yet.</span>'}</div></div>
        ${t.versions.length ? `<div class="versions"><div class="strong">Submission history</div>${t.versions.map(x => `<div class="version">${vchip(x)}<div>${esc(x.note)}${x.outcome ? `<div class="cap muted">${esc(x.outcome)}</div>` : ''}</div></div>`).join('')}</div>` : ''}
        <div><div class="section-title">Attachments (${t.files.length})</div>${t.files.length ? t.files.map(f => `<div class="file">${icon(fileIcon(f))}<a href="#" data-toast="File preview is out of scope for this prototype.">${esc(f)}</a></div>`).join('') : '<span class="muted">No attachments.</span>'}</div>
        <div><span style="color:var(--t2)">${comments} comment${comments === 1 ? '' : 's'} on this task</span> <button class="link" type="button" data-act="drawer-thread" data-id="${t.id}">Open in Collaboration</button></div>
      </div>
      <div class="drawer__foot">${foot}</div>
    </aside>`;
  }

  // ======================================================================
  // Modals
  // ======================================================================
  function modal() {
    const m = UI.modal; if (!m) return '';
    let title, body, foot;
    if (m.type === 'addTask') {
      title = 'Add Root Cause task';
      body = `<div class="ctl"><label for="m-scope">Applies to <span class="req">*</span></label><select id="m-scope" data-bind="modal.scope">${['N', ...S.defects.map(d => d.id)].map(sc => `<option value="${sc}"${m.scope === sc ? ' selected' : ''}>${esc(scopeLabel(sc))}</option>`).join('')}</select></div>
        <div class="ctl${UI.errors.title ? ' has-error' : ''}"><label for="m-title">Task description <span class="req">*</span></label><input type="text" id="m-title" data-bind="modal.title" value="${esc(m.title)}" placeholder="e.g. Shell weld seam porosity"><span class="help">${UI.errors.title ? 'Describe the task.' : 'Acme Motors sees it as “added by supplier”.'}</span></div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Add task', 'add-rca-confirm');
    } else if (m.type === 'submitQN') {
      title = 'Submit notification to Acme Motors';
      body = `<div style="color:var(--t2)">All ${S.tasks.length} tasks are accepted. Submitting sends ${S.qn.id} to ${esc(S.qn.reviewer)} for final review and closure.</div>
        <div>${S.tasks.map(t => `<div class="with" style="margin:2px 12px 2px 0">${statusChip('Closed')} ${t.id} · ${t.type}</div>`).join('')}</div>
        <div class="ctl${UI.errors.summary ? ' has-error' : ''}"><label for="m-summary">Resolution summary <span class="req">*</span></label><textarea id="m-summary" data-bind="modal.summary" placeholder="Summarise the root cause, the fix and how recurrence is prevented…">${esc(m.summary)}</textarea><span class="help">${UI.errors.summary ? 'Add a short summary (at least 10 characters).' : 'Shown on the notification Summary.'}</span></div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Submit Notification', 'submit-qn-confirm');
    } else if (m.type === 'closeQN') {
      title = `Close ${S.qn.id}`;
      body = `<div style="color:var(--t2)">Closing records the resolution and sends the result back to your ERP.</div>
        <div class="ctl${UI.errors.reason ? ' has-error' : ''}"><label for="m-reason">Resolution reason <span class="req">*</span></label><select id="m-reason" data-bind="modal.reason"><option value="">Select a reason</option>${window.QN_RESOLUTION_REASONS.map(r => `<option${r === m.reason ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>${UI.errors.reason ? '<span class="help">Select a resolution reason.</span>' : ''}</div>
        <div class="ctl"><label for="m-note">Note to supplier</label><textarea id="m-note" data-bind="modal.note" placeholder="Optional">${esc(m.note)}</textarea></div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Close Notification', 'close-qn-confirm');
    }
    return `<div class="modal-wrap" data-act="modal-cancel"><div class="modal" role="dialog" aria-label="${esc(title)}" data-stop>
      <div class="modal__head"><h3>${esc(title)}</h3><button class="drawer__close" type="button" data-act="modal-cancel" aria-label="Close">${icon('close-outline')}</button></div>
      <div class="modal__body">${body}</div><div class="modal__foot">${foot}</div></div></div>`;
  }

  // ======================================================================
  // 06 — emails
  // ======================================================================
  function emailContent(e) {
    const q = S.qn; const t = e.task && task(e.task);
    const base = [['Notification', `${q.id} · ${q.title}`]];
    const sup = { toLine: 'Quality Specialists · Apex Exhaust Systems', href: '#/supplier/QN-1042' };
    const buy = { toLine: `${q.reviewer} · Acme Motors (Quality Owner)`, href: '#/buyer/QN-1042' };
    switch (e.kind) {
      case 'new': return Object.assign({}, sup, { subject: `New quality notification ${q.id} · ${q.item.name}`, eyebrow: ['New quality notification', 'info'],
        headline: `Acme Motors raised a quality notification on PO 5001 / Line 1`, lead: `2 of 5 sampled units failed the tailpipe sound-level test. Please review the defects and respond to the assigned tasks by ${q.due}.`,
        rows: [...base, ['PO / Line', 'PO 5001 / Line 1'], ['Requested by', `${q.requestedBy} · Acme Motors`], ['Supplier', `${q.supplier} (${q.site})`], ['Material', `${q.item.name} · ${q.item.id}`], ['Supplier / Mfr part #', `${q.item.spn} · ${q.item.mpn}`], ['Tasks', '1 Root Cause · 1 Corrective · 1 Preventive · 1 Generic'], ['Due', q.due]], cta: 'View notification' });
      case 'sentback': return Object.assign({}, sup, { subject: `Action required on ${q.id} · ${e.task} was sent back`, eyebrow: ['Action required', 'critical'], headline: `${q.reviewer} sent back ${e.task} · ${t ? t.type : ''}`,
        lead: `“${e.reason}” Update the task and resubmit it for review.`, rows: [...base, ['Task', t ? `${t.id} · ${t.type} — ${t.title}` : e.task], ['Sent back by', `${q.reviewer} · Acme Motors · ${e.at.slice(0, 10)}`], ['Task due', t ? t.due : '']], cta: `Update ${e.task}` });
      case 'accepted': return Object.assign({}, sup, { subject: `${e.task} accepted on ${q.id}`, eyebrow: ['Task accepted', 'positive'], headline: `${q.reviewer} accepted ${e.task} · ${t ? t.type : ''}`,
        lead: `${closedCount()} of ${S.tasks.length} tasks are now closed.`, rows: [...base, ['Task', t ? `${t.id} · ${t.title}` : e.task], ['Accepted', e.at]], cta: 'View notification' });
      case 'submitted': return Object.assign({}, buy, { href: `#/buyer/QN-1042/${e.task}`, subject: `Apex submitted ${e.task} for review · ${q.id}`, eyebrow: ['Review required', 'warning'], headline: `Apex Exhaust Systems submitted ${e.task} · ${t ? t.type : ''}`,
        lead: 'Review the response and accept it or send it back.', rows: [...base, ['Task', t ? `${t.id} · ${t.title}` : e.task], ['Submitted', e.at], ['Code', t && t.code ? `${t.type} › ${t.code.group} › ${t.code.code}` : '—']], cta: `Review ${e.task}` });
      case 'qnSubmitted': return Object.assign({}, buy, { subject: `${q.id} is ready for your final review`, eyebrow: ['Ready to close', 'warning'], headline: `Apex Exhaust Systems submitted ${q.id}`,
        lead: `“${q.resolutionSummary}”`, rows: [...base, ['Tasks', `${S.tasks.length} of ${S.tasks.length} closed`], ['Submitted', e.at]], cta: 'Review and close' });
      case 'closed': return Object.assign({}, sup, { subject: `${q.id} closed · ${q.resolutionReason}`, eyebrow: ['Closed', 'positive'], headline: `Acme Motors closed ${q.id}`,
        lead: q.closeNote ? `“${q.closeNote}”` : 'Thank you — no further action is needed.', rows: [...base, ['Resolution', q.resolutionReason], ['Closed', e.at]], cta: 'View notification' });
    }
    return null;
  }
  function emailPage(idx) {
    const list = S.emails.map((e, i) => ({ e, i, c: emailContent(e) })).reverse();
    const sel = list.find(x => x.i === idx) || list[0];
    const c = sel.c;
    return `<div class="page"><div class="csp-header__bar" style="background:var(--s1)"><span class="strong">✉︎ Mail</span><span class="muted">Demo inbox — every email this notification has sent, newest first</span><span class="spacer"></span>
        ${btn('Open as buyer', 'nav', { kind: 'outline', size: 'sm', data: { href: '#/buyer/QN-1042' } })}${btn('Open as supplier', 'nav', { kind: 'outline', size: 'sm', data: { href: '#/supplier/QN-1042' } })}</div>
      <div class="mail"><div class="mail__list">${list.map(x => `<button type="button" class="mail__item${x === sel ? ' is-active' : ''}" data-href="#/email/${x.i}">
          <div class="cap muted">${x.e.to === 'buyer' ? 'To buyer' : 'To supplier'} · ${x.e.at}</div><div class="subj">${esc(x.c.subject)}</div><div class="cap muted">${esc(x.c.headline)}</div></button>`).join('')}</div>
        <div class="mail__view"><div class="envelope"><div class="cap muted">From: Coupa &lt;no-reply@coupa.com&gt; · To: ${esc(c.toLine)} · ${sel.e.at}</div><div class="strong">Subject: ${esc(c.subject)}</div></div>
          <div class="email"><div class="email__brand">${icon('coupa-logo', 'Coupa')}</div><div class="email__body">
            <div>${chip(c.eyebrow[0], c.eyebrow[1])}</div><h3>${esc(c.headline)}</h3><div style="color:var(--t2)">${esc(c.lead)}</div>
            <div class="email__table">${c.rows.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>
            <div><button class="btn btn--primary btn--lg" type="button" data-href="${c.href}">${esc(c.cta)}</button></div>
            <div class="cap muted">You received this because you are ${sel.e.to === 'buyer' ? 'the reviewer for this notification' : 'a Quality Specialist for Apex Exhaust Systems'} on Coupa. Reply in the notification — replies to this email are not monitored.</div>
          </div></div></div></div></div>`;
  }

  // ======================================================================
  // Render
  // ======================================================================
  const app = document.getElementById('app');
  function route() { const p = location.hash.replace(/^#\/?/, '').split('/'); return { role: p[0] || 'buyer', id: p[1], task: p[2] }; }
  function render() {
    const r = route();
    const focus = document.activeElement && document.activeElement.id; const caret = focus && document.activeElement.selectionStart;
    const threadAtBottom = (() => { const t = document.getElementById('thread'); return !t || t.scrollTop + t.clientHeight >= t.scrollHeight - 8; })();
    let html;
    if (r.role === 'email') html = emailPage(r.id ? Number(r.id) : -1);
    else if (r.role === 'buyer' || r.role === 'supplier') html = r.id ? detailPage(r.role, r.task) : listPage(r.role);
    else { location.hash = '#/buyer'; return; }
    app.innerHTML = html + modal() + viewAs(r.role);
    document.title = r.role === 'email' ? 'Mail — Quality Notifications' : `${r.id ? S.qn.id + ' · ' : ''}${r.role === 'buyer' ? 'Defect Notifications (Buyer)' : 'Quality Notifications (Supplier)'}`;
    const th = document.getElementById('thread'); if (th && threadAtBottom) th.scrollTop = th.scrollHeight;
    if (focus) { const el = document.getElementById(focus); if (el) { el.focus(); if (caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch (e) { /* select */ } } }
    const auto = app.querySelector('[autofocus]'); if (auto) auto.focus();
  }
  function commit() { save(); render(); }

  let toastTimer;
  function toast(msg) {
    let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 2600);
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  function scrollToTask(id) { requestAnimationFrame(() => { const el = document.getElementById('task-' + id); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); }

  // ---------- actions ----------
  const A = {
    nav: d => go(d.href),
    toast: d => toast(d.msg),
    reset() { localStorage.removeItem(KEY); S = seed(); UI = freshUI(); save(); go('#/buyer/QN-1042'); toast('Demo reset to its starting state.'); },
    'set-view': d => { UI.view[d.role] = d.view; render(); },
    'open-qn': d => d.id === S.qn.id ? go(`#/${route().role}/${d.id}`) : toast(`Only ${S.qn.id} is built in this prototype.`),
    'set-scope': d => { UI.scope = d.scope; render(); },
    toggle: d => { UI.open[d.k] = !UI.open[d.k]; render(); },
    'edit-reviewer': () => { UI.editReviewer = true; render(); },
    'open-task': d => { UI.sendback = false; UI.sendbackReason = ''; UI.errors = {}; go(`#/${route().role}/${S.qn.id}/${d.id}`); },
    'close-drawer': () => { UI.sendback = false; UI.errors = {}; go(`#/${route().role}/${S.qn.id}`); },
    'drawer-thread': d => { UI.scope = d.id; A['close-drawer'](); },
    'post-comment'() {
      const text = UI.composer.trim(); if (!text) { toast('Type a comment first.'); return; }
      const r = route().role; const scope = UI.scope === 'All' ? 'N' : UI.scope;
      S.thread.push({ kind: 'msg', who: ME[r].name, org: ME[r].org, scope, text, at: day(tick()) });
      UI.composer = ''; commit(); toast('Comment added.');
    },
    // buyer
    'accept-task'() {
      const t = task(route().task); t.status = 'Closed'; if (t.versions[0]) t.versions[0].outcome = 'Accepted by ' + S.qn.reviewer;
      log(S.qn.reviewer, `Accepted ${t.id} · ${t.type}`, t.id); mail('supplier', 'accepted', { task: t.id });
      save(); A['close-drawer'](); toast(`${t.id} accepted.${allClosed() ? ' All tasks are closed — waiting for the supplier to submit.' : ''}`);
    },
    'sendback-start': () => { UI.sendback = true; UI.errors = {}; render(); const el = document.getElementById('f-reason'); if (el) el.focus(); },
    'sendback-cancel': () => { UI.sendback = false; UI.errors = {}; render(); },
    'sendback-confirm'() {
      const reason = UI.sendbackReason.trim(); if (!reason) { UI.errors = { reason: true }; render(); return; }
      const t = task(route().task); t.status = 'Action Required'; t.sentBack = reason; if (t.versions[0]) t.versions[0].outcome = `Sent back by ${S.qn.reviewer}: “${reason}”`;
      S.thread.push({ kind: 'msg', who: S.qn.reviewer, org: 'buyer', scope: t.id, text: reason, at: day(tick()) });
      log(S.qn.reviewer, `Sent back ${t.id} · ${t.type}`, t.id); mail('supplier', 'sentback', { task: t.id, reason });
      UI.sendbackReason = ''; save(); A['close-drawer'](); toast(`${t.id} sent back to Apex Exhaust Systems.`);
    },
    'close-qn': () => { if (!S.qn.submitted) { toast('The supplier has not submitted the notification yet.'); return; } UI.errors = {}; UI.modal = { type: 'closeQN', reason: '', note: '' }; render(); },
    'close-qn-confirm'() {
      const m = UI.modal; if (!m.reason) { UI.errors = { reason: true }; render(); return; }
      S.qn.closed = true; S.qn.resolutionReason = m.reason; S.qn.closeNote = m.note.trim();
      S.qn.closedAt = log(S.qn.reviewer, `Closed ${S.qn.id} — ${m.reason}`, 'N');
      S.history.push({ who: 'System', text: 'Sent closure and task results to ERP (API callout)', at: S.qn.closedAt });
      mail('supplier', 'closed'); UI.modal = null; UI.errors = {}; commit(); toast(`${S.qn.id} closed.`);
    },
    // supplier
    'edit-task'(d) {
      const t = task(d.id); if (!t) return;
      UI.editing = t.id; UI.errors = {};
      UI.draft = { group: t.code ? t.code.group : '', code: t.code ? t.code.code : '', analysis: t.status === 'Action Required' ? t.analysis : t.analysis || '', files: t.files.slice(), savedAt: null };
      if (route().task) { go(`#/supplier/${S.qn.id}`); } else render();
      scrollToTask(t.id);
    },
    'cancel-edit': () => { UI.editing = null; UI.draft = null; UI.errors = {}; render(); },
    'save-draft'() {
      const t = task(UI.editing); apply(t);
      if (t.status === 'Open') { t.status = 'In Progress'; log('J. Ortiz (Apex)', `Started ${t.id} · ${t.type}`, t.id); } else tick();
      UI.draft.savedAt = fmt(new Date(S.clockMs)).slice(11); commit(); toast('Draft saved — not visible to Acme Motors until you submit.');
    },
    'submit-task'() {
      const t = task(UI.editing); const d = UI.draft; const e = {};
      if (t.type !== 'Generic') { if (!d.group) e.group = true; if (!d.code) e.code = true; }
      if (d.analysis.trim().length < 20) e.analysis = true;
      UI.errors = e; if (Object.keys(e).length) { render(); toast('Complete the required fields.'); return; }
      apply(t); const resub = t.status === 'Action Required';
      const v = 'v' + (t.versions.length + 1);
      t.status = 'In Buyer Review'; t.sentBack = null;
      const at = log('J. Ortiz (Apex)', `${resub ? 'Resubmitted' : 'Submitted'} ${t.id} · ${t.type} (${v})`, t.id);
      t.versions.unshift({ v, at, note: resub ? 'Resubmitted after send-back.' : 'First submission.', outcome: null });
      mail('buyer', 'submitted', { task: t.id });
      UI.editing = null; UI.draft = null; commit(); toast(`${t.id} submitted to Acme Motors for review.`);
    },
    'remove-file': d => { UI.draft.files.splice(Number(d.i), 1); render(); },
    'add-rca': () => { UI.errors = {}; UI.modal = { type: 'addTask', scope: 'D1', title: '' }; render(); const el = document.getElementById('m-title'); if (el) el.focus(); },
    'add-rca-confirm'() {
      const m = UI.modal; if (!m.title.trim()) { UI.errors = { title: true }; render(); return; }
      const id = 'T' + (Math.max(...S.tasks.map(t => Number(t.id.slice(1)))) + 1);
      S.tasks.push({ id, type: 'Root Cause', scope: m.scope, title: m.title.trim(), addedBySupplier: true, assignee: 'J. Ortiz (Apex)', due: S.qn.due, status: 'Open', code: null, analysis: '', files: [], versions: [] });
      log('J. Ortiz (Apex)', `Added ${id} · Root Cause on ${m.scope === 'N' ? 'the notification' : m.scope}`, id);
      UI.modal = null; save(); A['edit-task']({ id }); toast(`${id} added — fill it in and submit when ready.`);
    },
    'submit-qn': () => { if (!allClosed()) { toast('All tasks must be closed first.'); return; } UI.errors = {}; UI.modal = { type: 'submitQN', summary: '' }; render(); const el = document.getElementById('m-summary'); if (el) el.focus(); },
    'submit-qn-confirm'() {
      const m = UI.modal; if (m.summary.trim().length < 10) { UI.errors = { summary: true }; render(); return; }
      S.qn.submitted = true; S.qn.resolutionSummary = m.summary.trim();
      S.qn.submittedAt = log('J. Ortiz (Apex)', `Submitted ${S.qn.id} for final review`, 'N');
      mail('buyer', 'qnSubmitted'); UI.modal = null; commit(); toast(`${S.qn.id} submitted to Acme Motors.`);
    },
    'modal-cancel': () => { UI.modal = null; UI.errors = {}; render(); }
  };
  function apply(t) {
    const d = UI.draft;
    t.code = t.type !== 'Generic' && d.group && d.code ? { group: d.group, code: d.code } : null;
    t.analysis = d.analysis.trim(); t.files = d.files.slice();
  }

  // ---------- delegated events ----------
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act],[data-href],[data-toast],[data-ext]');
    if (!el) return;
    if (el.matches('.modal-wrap') && ev.target !== el) return; // clicks inside the dialog don't dismiss it
    if (el.dataset.ext) { window.open(el.dataset.ext, '_blank', 'noopener'); return; }
    if (el.dataset.toast && !el.dataset.act) { ev.preventDefault(); toast(el.dataset.toast); return; }
    if (el.dataset.href && !el.dataset.act) { ev.preventDefault(); go(el.dataset.href); return; }
    const fn = A[el.dataset.act]; if (fn) { ev.preventDefault(); fn(Object.assign({}, el.dataset)); }
  });
  function setPath(path, value) { const p = path.split('.'); let o = UI; while (p.length > 1) o = o[p.shift()]; o[p[0]] = value; }
  document.addEventListener('input', ev => {
    const b = ev.target.dataset && ev.target.dataset.bind; if (!b || ev.target.tagName === 'SELECT') return;
    setPath(b, ev.target.value);
    if (b.startsWith('q.')) render();
    if (b === 'draft.analysis') { const h = document.getElementById('f-analysis-help'); if (h && !UI.errors.analysis) h.textContent = `Visible to Acme Motors once you submit. ${ev.target.value.length} / 2000 characters.`; }
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.id === 'file-input') { [...el.files].forEach(f => UI.draft.files.push(f.name)); render(); return; }
    const b = el.dataset && el.dataset.bind; if (!b || el.tagName !== 'SELECT') return;
    if (b === 'reviewer') { const prev = S.qn.reviewer; S.qn.reviewer = el.value; UI.editReviewer = false; if (prev !== el.value) log(prev, `Changed reviewer to ${el.value}`, 'N'); commit(); toast(`Reviewer set to ${el.value}.`); return; }
    setPath(b, el.value);
    if (b === 'draft.group') { UI.draft.code = ''; UI.errors.group = false; }
    if (b === 'draft.code') UI.errors.code = false;
    render();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape') return;
    if (UI.modal) A['modal-cancel']();
    else if (UI.editReviewer) { UI.editReviewer = false; render(); }
    else if (route().task) A['close-drawer']();
    else if (UI.editing) A['cancel-edit']();
  });
  window.addEventListener('hashchange', () => { UI.editReviewer = false; render(); if (!route().task) window.scrollTo({ top: window.scrollY }); });
  window.addEventListener('storage', e => { if (e.key === KEY) { S = load(); render(); } });

  render();
})();
