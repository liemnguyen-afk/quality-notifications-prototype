/* Quality Notifications — defect response, simple (a lighter take on the defect-response variant).
   One list: each defect is a row with Agree / Disagree; an accepted defect's tasks sit under it. Details open in the drawer.
   The supplier first accepts or rejects each defect. Accepted defects open their tasks; rejected defects
   need no tasks. Submit Notification unlocks once every defect is answered and every shown task is addressed.
   The buyer accepts or disputes each rejection, reviews the tasks, then closes.
   #/buyer[?v=…] · #/buyer/QN-1042 · #/supplier[?v=…] · #/supplier/QN-1042 */
(function () {
  'use strict';

  const KEY = 'qn-proto-defect-simple-v2';
  const REJECT_REASONS = ['Buyer Site Handling', 'Unpacking / Unloading Damage', 'Transit / Carrier Damage', 'Improper Buyer Storage'];
  const CAT = window.QN_CATALOG;
  const KIND = { 'Open': 'info', 'In Progress': 'primary', 'Action Required': 'critical', 'In Buyer Review': 'warning', 'Closed': 'positive' };
  const ME = { buyer: { name: 'Dana Lee', org: 'buyer' }, supplier: { name: 'J. Ortiz', org: 'supplier' } };
  const INSPECTION_URL = { buyer: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/buyer.html', supplier: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/index.html' };
  // Sub-nav "Inspections" tab → each side's Inspections list
  const INSPECTIONS_LIST_URL = { buyer: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/buyer-inspections.html', supplier: 'https://liemnguyen-afk.github.io/qc-collaboration-prototype/inspections.html' };

  // Three built notifications share the page: 1042 (Agree / Disagree each defect), 1031 (defects, tasks open
  // from the start) and 1028 (no defects, notification tasks only). S is the one on screen.
  let ALL = load(), S = ALL['1042'];
  let UI = freshUI();
  function freshUI() { return { q: { buyer: '', supplier: '' }, open: {}, editing: null, draft: null, errors: {}, reply: {}, sections: { summary: true }, modal: null, url: {}, urlErr: {}, fileErr: {}, dragOver: null, drawer: null, attOpen: {} }; }
  function seed() {
    const s = JSON.parse(JSON.stringify(window.QN_SEED)); s.v = 1; s.mode = 'respond'; s.clockMs = new Date(2026, 9, 21, 9, 0).getTime();
    // Variant start: the notification has just arrived. Each defect waits for the supplier to accept or reject it;
    // its tasks stay hidden until it is accepted.
    const D = {
      D1: { characteristic: 'C5 · Tailpipe sound level (SAE J1169)', spec: '≤ 95 dB(A) at 0.5 m, idle and 3,000 rpm', measured: '97 dB(A) on 2 of 5 sampled units (96.8 / 97.2)',
        affected: '2 EA failed · 38 EA on hold · 40 EA received', batch: 'Batch B-2610-17 · Lot L-88412', where: 'Incoming inspection QI-001, Detroit DC-02', code: 'Performance › Noise › N-03 Sound level above limit',
        severity: 'Major', requested: 'Root cause, corrective and preventive action', desc: 'Drive-by sound test on 5 sampled mufflers from batch B-2610-17. Units 2 and 4 exceeded the 95 dB(A) ceiling. Teardown of unit 2 showed the fibre packing compressed toward the inlet, which suggests low packing density.',
        evidence: ['Sound-level-J1169-C5.pdf', 'Teardown-unit-2-photos.zip'], short: '97 dB(A) measured vs ≤ 95 dB(A) spec · 2 of 5 units' },
      D2: { characteristic: 'C1 · Weld and visual', spec: 'No packing visible at seams (visual standard VS-12)', measured: 'Fibre packing protruding 2–3 mm at the outlet crimp',
        affected: '1 EA of 5 sampled', batch: 'Batch B-2610-17 · Lot L-88412', where: 'Incoming inspection QI-001, Detroit DC-02', code: 'Appearance › Assembly › A-12 Crimp gap out of tolerance',
        severity: 'Minor', requested: 'Root cause', desc: 'Visual check found fibre packing visible at the outlet seam of unit 4. The crimp looked open on one side; the unit passed the leak test.',
        evidence: ['Outlet-seam-photo.jpg'], short: 'Packing visible at the outlet seam · 1 of 5 units' }
    };
    s.defects.forEach(d => Object.assign(d, D[d.id], { response: 'pending', reason: '', note: '', files: [], respondedAt: null, buyer: null, buyerAt: null, dispute: '' }));
    s.tasks.forEach(t => Object.assign(t, { status: 'Open', analysis: '', files: [], versions: [], sentBack: null, addedBySupplier: false, code: null }));
    s.tasks.find(t => t.id === 'T5').title = 'Identify cause of open outlet crimp';
    s.thread = [{ kind: 'msg', who: 'Mark Chen', org: 'buyer', scope: 'N', text: 'Containment confirmed — 38 units on hold at DC-02, line stock replaced.', at: '10/21' }];
    s.history = s.history.slice(0, 2);
    s.headerFiles = defaultHeaderFiles();
    Object.assign(s.qn, { severity: 'Major', dueHint: 'In 10 days', refLabel: 'PO / Line', refMain: 'PO 5001 / Line 1', inspNote: 'Characteristic 5 failed · 10/20/2026', inspLink: true,
      summaryExtra: 'Remaining 38 units held at Detroit DC-02.',
      nd: { group: 'Performance › Noise', code: 'N-03 Sound level above limit', qty: '2', uom: 'EA', part: 'APX-MF-XR3 (supplier) / EX-4471', batch: 'B-2610-17' } });
    return orderTasks(normalizeFiles(s));
  }
  // Variant notifications, built from the 1042 seed so every rule and label behaves the same.
  function variant(cfg) {
    const s = seed(); s.mode = cfg.mode; s.clockMs = cfg.clockMs;
    Object.assign(s.qn, cfg.qn); s.qn.item = Object.assign({}, s.qn.item, cfg.item); s.qn.refs = Object.assign({}, s.qn.refs, cfg.refs);
    const blank = { response: cfg.mode === 'auto' ? 'accepted' : 'pending', reason: '', note: '', files: [], respondedAt: null, buyer: null, buyerAt: null, dispute: '' };
    s.defects = cfg.defects.map(d => Object.assign({}, blank, d));
    s.tasks = cfg.tasks.map(t => Object.assign({ status: 'Open', analysis: '', files: [], versions: [], sentBack: null, addedBySupplier: false, code: null, assignee: 'J. Ortiz (Apex)' }, t));
    s.thread = cfg.thread || []; s.history = cfg.history; s.headerFiles = cfg.headerFiles; s.files = [];
    return s;
  }
  function seedAll() {
    const ERP = (id, insp, at) => [{ who: 'System (ERP)', text: `Created QN-${id} from inspection ${insp} via API`, at }, { who: 'System', text: 'Emailed Quality Specialists at Apex Exhaust Systems', at }];
    const hf = (name, size, at) => ({ kind: 'file', name, size, by: 'System (ERP)', org: 'erp', at });
    const v1031 = variant({ mode: 'auto', clockMs: new Date(2026, 9, 14, 9, 0).getTime(),
      qn: { id: 'QN-1031', erp: '200001031', title: 'Paint adhesion failure (cross-hatch)', discovery: '10/13/2026', request: '10/14/2026', created: '10/14/2026', due: '10/30/2026', dueIn: 'Overdue 3 days',
        description: 'Cross-hatch tape test (ASTM D3359) on 6 sampled brackets rated 2B–3B against a 4B minimum. Coating lifts at the edges of the cut grid.',
        additional: '120 brackets held at Detroit DC-02; line fed from the previous lot.', severity: 'Major', dueHint: 'Overdue 3 days', refLabel: 'ASN / Line', refMain: 'ASN-77412 / Line 1',
        inspNote: 'Characteristic 2 failed · 10/13/2026', inspLink: false, summaryExtra: 'Tasks opened with the notification.',
        nd: { group: 'Appearance › Coating', code: 'C-07 Paint adhesion below rating', qty: '6', uom: 'EA', part: 'APX-BK-212 (supplier) / BK-0212', batch: 'B-2610-09' } },
      item: { name: 'Mounting Bracket BK-212', id: 'BK-0212', spn: 'APX-BK-212', mpn: 'BK212-PC', batch: 'B-2610-09', lot: 'L-88371', complaintQty: '120 EA' },
      refs: { po: 'PO 4902 / Line 1', asn: 'ASN-77412 / Line 1', inspection: 'QI-014', inspectedOn: '10/13/2026' },
      defects: [{ id: 'D1', title: 'Cross-hatch adhesion rated 2B–3B (min 4B)', detail: '6 of 6 sampled brackets below 4B', qty: '6 EA', found: '10/13/2026', assigned: 'Apex Exhaust Systems', ref: 'ERP 0010 · APX-D-7804',
        characteristic: 'C2 · Paint adhesion (ASTM D3359 B)', spec: '≥ 4B', measured: '2B–3B on 6 of 6 sampled brackets', affected: '6 EA failed · 120 EA on hold', batch: 'Batch B-2610-09 · Lot L-88371',
        where: 'Incoming inspection QI-014, Detroit DC-02', code: 'Appearance › Coating › C-07 Paint adhesion below rating', severity: 'Major', requested: 'Root cause and corrective action',
        desc: 'Tape pulled off 15–35% of the cut grid on all six samples. Flaking starts at the cut edges, which points to poor pretreatment before powder coat.',
        evidence: ['Cross-hatch-D3359-photos.zip'], short: '2B–3B measured vs ≥ 4B spec · 6 of 6 units' }],
      tasks: [{ id: 'T1', scope: 'N', type: 'Generic', title: 'Containment: sort and hold coated stock', assignee: 'K. Brandt (Apex)', due: '10/17/2026' },
        { id: 'T2', scope: 'D1', type: 'Root Cause', title: 'Identify cause of poor paint adhesion', due: '10/24/2026' },
        { id: 'T3', scope: 'D1', type: 'Corrective', title: 'Fix pretreatment and re-qualify coating', assignee: 'K. Brandt (Apex)', due: '10/30/2026' }],
      history: ERP('1031', 'QI-014', '10/14/2026 8:15 AM'), headerFiles: [hf('Inspection-QI-014-report.pdf', '980 KB', '10/14/2026')] });
    const v1028 = variant({ mode: 'notif', clockMs: new Date(2026, 9, 27, 9, 0).getTime(),
      qn: { id: 'QN-1028', erp: '200001028', title: 'Gasket hardness below 70 Shore A', discovery: '10/26/2026', request: '10/27/2026', created: '10/27/2026', due: '11/20/2026', dueIn: 'Due in 18 days',
        description: 'Durometer readings on 10 sampled gaskets averaged 64 Shore A against a 70 ± 5 Shore A spec.',
        additional: 'Gaskets still in use on the line; extra torque check added at assembly.', severity: 'Minor', dueHint: 'In 18 days', refLabel: 'PO / Line', refMain: 'PO 4877 / Line 4',
        inspNote: 'Hardness check failed · 10/26/2026', inspLink: false, summaryExtra: 'No defects recorded — the tasks apply to the whole notification.',
        nd: { group: 'Material › Elastomer', code: 'M-04 Hardness out of tolerance', qty: '10', uom: 'EA', part: 'APX-GS-58 (supplier) / GS-0058', batch: 'B-2610-21' } },
      item: { name: 'Exhaust Gasket GS-58', id: 'GS-0058', spn: 'APX-GS-58', mpn: 'GS58-EPDM', batch: 'B-2610-21', lot: 'L-88455', complaintQty: '500 EA' },
      refs: { po: 'PO 4877 / Line 4', asn: 'ASN-77901 / Line 1', inspection: 'QI-019', inspectedOn: '10/26/2026' },
      defects: [],
      tasks: [{ id: 'T1', scope: 'N', type: 'Generic', title: 'Containment: check hardness on stock at DC-02', assignee: 'K. Brandt (Apex)', due: '10/31/2026' },
        { id: 'T2', scope: 'N', type: 'Root Cause', title: 'Identify cause of low gasket hardness', due: '11/10/2026' },
        { id: 'T3', scope: 'N', type: 'Corrective', title: 'Adjust cure cycle and re-qualify', assignee: 'K. Brandt (Apex)', due: '11/20/2026' }],
      history: ERP('1028', 'QI-019', '10/27/2026 7:40 AM'), headerFiles: [hf('Inspection-QI-019-report.pdf', '760 KB', '10/27/2026'), hf('Durometer-readings-GS58.xlsx', '36 KB', '10/27/2026')] });
    return { v: 2, '1042': seed(), '1031': v1031, '1028': v1028 };
  }
  const BUILT = ['1042', '1031', '1028'];
  const qid = () => S.qn.id.replace(/^QN-/, '');
  // Task attachments are records here ({ name, size, by, org, at }) so the supplier can manage their own uploads.
  function normalizeFiles(s) {
    const sizes = { 'Containment-log-DC02.xlsx': '48 KB', 'Fixture-calibration-ST3.pdf': '1.2 MB', 'Torque-log-B2610.xlsx': '84 KB', 'Density-test-photos.zip': '6.4 MB' };
    for (const t of s.tasks) t.files = t.files.map(f => typeof f !== 'string' ? f : { name: f, size: sizes[f] || '—', by: t.assignee.replace(' (Apex)', ''), org: 'supplier', at: t.versions.length ? t.versions[t.versions.length - 1].at.slice(0, 10) : '10/29/2026' })
      .map(f => Object.assign({ kind: 'file' }, f, { status: 'done' })); // an upload interrupted by a reload counts as finished
    return s;
  }
  function load() { try { const a = JSON.parse(localStorage.getItem(KEY)); if (a && a.v === 2 && BUILT.every(k => a[k])) { BUILT.forEach(k => { normalizeFiles(a[k]); if (k === '1042') orderTasks(a[k]); }); return a; } } catch (e) { /* reseed */ } return seedAll(); }
  function save() { localStorage.setItem(KEY, JSON.stringify(ALL)); }

  // ---------- clock + helpers ----------
  const pad = n => String(n).padStart(2, '0');
  function fmt(d) { let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()} ${h}:${pad(d.getMinutes())} ${ap}`; }
  function tick() { const d = new Date(S.clockMs); d.setMinutes(d.getMinutes() + 7); S.clockMs = d.getTime(); return fmt(d); }
  const day = s => s.slice(0, 5), date = s => s.slice(0, 10);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n, alt = '') => `<img src="../assets/icons/${n}.svg" alt="${esc(alt)}">`;
  const chip = (label, kind = 'default', o = {}) => `<span class="chip chip--${kind} chip--o${o.md ? ' chip--md' : ''}">${esc(label)}${o.x ? `<button class="x" type="button" data-act="${o.x.act}" data-i="${o.x.i}" aria-label="Remove ${esc(label)}">×</button>` : ''}</span>`;
  // 'Open' is shown as 'Not Started' (the stored status stays 'Open').
  const status = (st, md) => chip(st === 'Open' ? 'Not Started' : st, KIND[st], { md });
  function btn(label, act, o = {}) {
    const data = Object.entries(o.data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
    return `<button class="btn btn--${o.kind || 'primary'}${o.size ? ' btn--' + o.size : ''}" type="button" data-act="${act}"${data}${o.disabled ? ' disabled' : ''}>${esc(label)}</button>`;
  }
  const task = id => S.tasks.find(t => t.id === id);
  // Task names follow their scope: "Task D1.2" = Defect 1, task 2; notification-level tasks are "Task N1.1".
  const tn = t => { const same = S.tasks.filter(x => x.scope === t.scope); return `Task ${t.scope === 'N' ? 'N1' : t.scope}.${same.indexOf(t) + 1}`; };
  // Display order inside a defect (sets the number): corrective, preventive, then root cause (Figma 324:236).
  function orderTasks(s) {
    if (s.mode && s.mode !== 'respond') return s;
    const ORDER = { T1: 1, T3: 2, T4: 3, T2: 4, T5: 5 }, rank = t => ORDER[t.id] || 100 + Number(t.id.slice(1));
    s.tasks.sort((x, y) => rank(x) - rank(y)); return s;
  }
  // Defect IDs read as words in the UI: D1 → "Defect 1". Task IDs (T1…) stay short.
  const defName = id => String(id).replace(/^D(\d+)$/, 'Defect $1');
  const defText = s => String(s).replace(/\bD(\d+)\b(?!\.\d)/g, 'Defect $1'); // leaves task names (D1.3) alone
  const who = (n, role) => role === 'supplier' ? n.replace(' (Apex)', '') : n;
  const verb = t => ({ 'Root Cause': 'Root cause analysis', 'Corrective': 'Corrective action', 'Preventive': 'Preventive action', 'Generic': 'Response' }[t.type]);
  const fileIcon = n => /\.pdf$/i.test(n) ? 'file-pdf-outline' : /\.(jpe?g|png)$/i.test(n) ? 'image-outline' : 'page-blank';

  // ---------- status model (PROPOSAL.md §3) ----------
  const pending = () => S.defects.filter(d => d.response === 'pending');
  const accepted = () => S.defects.filter(d => d.response === 'accepted');
  const rejected = () => S.defects.filter(d => d.response === 'rejected');
  const defect = id => S.defects.find(d => d.id === id);
  // A defect's tasks exist for the supplier only once it is accepted. Notification-level tasks (containment)
  // apply as soon as any defect is accepted.
  // 1031 and 1028 need no Agree / Disagree: their tasks are open from the start.
  const responds = () => S.mode === 'respond';
  const notifTasksOn = () => !responds() || accepted().length > 0;
  // The Notification has no Agree / Disagree, so its tasks are open from the start; a defect's tasks wait for Agree.
  const visibleTasks = () => S.tasks.filter(t => t.scope === 'N' ? true : (defect(t.scope) || {}).response === 'accepted');
  const addressed = t => ['In Buyer Review', 'Closed'].includes(t.status);
  const canSubmit = () => !S.qn.submitted && !S.qn.closed && !pending().length && visibleTasks().every(addressed);
  const canClose = () => S.qn.submitted && !S.qn.closed && rejected().every(d => d.buyer === 'accepted') && visibleTasks().every(t => t.status === 'Closed');
  function qnStatus() {
    if (S.qn.closed) return 'Closed';
    if (S.qn.submitted) return 'In Buyer Review';
    if (pending().some(d => d.dispute) || visibleTasks().some(t => t.status === 'Action Required')) return 'Action Required';
    if (responds() ? S.defects.every(d => d.response === 'pending') : visibleTasks().every(t => t.status === 'Open')) return 'Open';
    return 'In Progress';
  }
  const closedCount = () => visibleTasks().filter(t => t.status === 'Closed').length;
  const allClosed = () => visibleTasks().every(t => t.status === 'Closed');
  const buyerTurn = () => !S.qn.closed && (S.qn.submitted || visibleTasks().some(t => t.status === 'In Buyer Review') || rejected().some(d => !d.buyer));
  const supplierTurn = () => !S.qn.closed && !S.qn.submitted && (pending().length > 0 || canSubmit() || visibleTasks().some(t => ['Open', 'In Progress', 'Action Required'].includes(t.status)));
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
        <button class="semi" type="button" data-toast="Notifications are out of scope for this prototype.">Notifications · 3</button>
        <span class="avatar" title="J. Ortiz, Quality Specialist">JO</span></div>
      <nav class="csp-nav">${links.map(l => l === 'Quality' ? `<button class="is-active" type="button" data-href="#/supplier">Quality</button>`
        : `<button type="button" data-toast="${esc(l)} is out of scope for this prototype.">${esc(l)}</button>`).join('')}</nav></header>`;
  }
  // CSP: "Select customer" sits under the sub-nav on every supplier screen (as in the Coupa Supplier Portal).
  const custBar = () => `<div class="cust-bar"><label for="cust-select">Select customer</label><div class="cust-select"><select id="cust-select" data-customer="1">${['Acme Motors', 'Northwind Trucks'].map(c => `<option${c === 'Acme Motors' ? ' selected' : ''}>${c}</option>`).join('')}</select></div></div>`;
  const subnav = role => `<div class="subnav"><button type="button" data-ext="${INSPECTIONS_LIST_URL[role]}">Inspections</button><button class="is-active" type="button" data-href="#/${role}">Defect Notifications</button></div>`;
  const footer = () => `<footer class="footer">${icon('footer-logo', 'Coupa')}<div>Business Spend Management  •  English  •  Accessibility  •  Coupa Cares</div></footer>`;
  function viewAs(role) {
    return `<div class="viewas" aria-label="Switch between supplier and buyer">
      <button type="button" class="${role === 'supplier' ? 'is-active' : ''}" data-href="#/supplier${route().id ? '/' + route().id : ''}">Supplier</button>
      <button type="button" class="${role === 'buyer' ? 'is-active' : ''}" data-href="#/buyer${route().id ? '/' + route().id : ''}">Buyer</button>
      <button type="button" data-act="reset" title="Reset the demo to its starting state">↺ Reset</button></div>`;
  }

  // ======================================================================
  // 01 / 01a–d / 04b — list with view tabs
  // ======================================================================
  function rows() {
    const liveRow = s => { const prev = S; S = s; try { return liveOf(); } finally { S = prev; } };
    const liveOf = () => ({ id: qid(), live: true, title: S.qn.title, supplier: S.qn.supplier, customer: S.qn.customer, item: S.qn.item.name, insp: S.qn.refs.inspection, inspLink: S.qn.inspLink, po: '5001 / 1', defects: S.defects.length, tasks: visibleTasks().length,
      status: qnStatus(), withBuyer: !S.qn.closed, // 1042, 1031 and 1028 stay in the buyer's Needs My Review until closed
      withSupplier: supplierTurn(), due: S.qn.due, reviewer: S.qn.reviewer, overdue: qid() === '1031' && !S.qn.closed });
    // List-only fields: request date, reference document (PO or ASN line) and priority.
    const LIST = {
      '1042': { request: S.qn.request, ref: 'PO 5001 / 1', priority: 'Major' },
      '1039': { request: '10/24/2026', ref: 'ASN-77630 / 2', priority: 'Minor', insp: '' },
      '1036': { request: '10/18/2026', ref: 'PO 4950 / 2', priority: 'Critical', insp: 'QI-022' },
      '1031': { request: '10/14/2026', ref: 'ASN-77412 / 1', priority: 'Major' },
      '1028': { request: '10/27/2026', ref: 'PO 4877 / 4', priority: 'Minor' },
      '1024': { request: '10/12/2026', ref: 'ASN-77208 / 1', priority: 'Critical', insp: '' },
      '1019': { request: '09/30/2026', ref: 'PO 4801 / 2', priority: 'Minor', insp: 'QI-008' }
    };
    const others = ALL['1042'].others.map(o => { const id = o.id.replace(/^QN-/, ''); return BUILT.includes(id) ? liveRow(ALL[id]) : Object.assign({}, o, { id, tasks: o.total }); });
    return [liveRow(ALL['1042']), ...others.filter(r => r.id !== '1042')].map(r => Object.assign(r, LIST[r.id] || {}));
  }
  // Local today as YYYY-MM-DD (date inputs' value format) — Add task's Due by defaults to it and can't go earlier.
  function todayISO() { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; }
  const VIEWS = {
    buyer: [['open', 'All Open', r => r.status !== 'Closed'], ['review', 'Needs My Review', r => r.withBuyer], ['overdue', 'Overdue', r => r.overdue && r.status !== 'Closed'], ['ar', 'Action Required', r => r.status === 'Action Required'], ['closed', 'Closed', r => r.status === 'Closed']],
    supplier: [['open', 'All Open', r => r.status !== 'Closed'], ['mine', 'Needs My Action', r => r.withSupplier], ['overdue', 'Overdue', r => r.overdue && r.status !== 'Closed'], ['ar', 'Action Required', r => r.status === 'Action Required'], ['closed', 'Closed', r => r.status === 'Closed']]
  };
  // Items in the catalog link to the item record; external items (not in the catalog) are plain text.
  const EXTERNAL_ITEMS = ['1031', '1024', '1019'];
  // Inspection ID: QI-001 opens the inspection prototype; other IDs are placeholders; notifications raised without an inspection show None.
  const inspCell = (r, role) => !r.insp ? '<span class="muted">None</span>' : r.inspLink ? `<a class="id-link" href="${INSPECTION_URL[role]}" target="_blank" rel="noopener">${esc(r.insp)}</a>` : `<a class="id-link" href="#" data-toast="Only inspection QI-001 is built in the inspection prototype.">${esc(r.insp)}</a>`;
  const itemCell = r => EXTERNAL_ITEMS.includes(r.id) ? esc(r.item) : `<a class="id-link id-link--name" href="#" data-toast="Item records are out of scope for this prototype.">${esc(r.item)}</a>`;
  function listPage(role, v) {
    const buyer = role === 'buyer', all = rows(), views = VIEWS[role];
    // The list opens on the view that needs this side: Needs My Review (buyer) / Needs My Action (supplier).
    const DEFAULT_VIEW = { buyer: 'review', supplier: 'mine' };
    const view = views.find(x => x[0] === v) || views.find(x => x[0] === DEFAULT_VIEW[role]);
    const q = UI.q[role].trim().toLowerCase();
    const shown = all.filter(view[2]).filter(r => !q || [r.id, r.title, r.supplier, r.item, r.insp, r.ref, r.priority].join(' ').toLowerCase().includes(q));
    // The list shows three statuses; the tabs and the notification page keep the detailed ones.
    const listStatus = st => st === 'Closed' ? ['Completed', 'positive'] : st === 'Open' ? ['Not Started', 'info'] : ['In-Progress', 'primary'];
    const PRIORITY = { Critical: 'critical', Major: 'warning', Minor: 'default' };
    // Table structure follows the Clarity data table in Figma (247:77239): titled card, search + filter on the right,
    // rows-per-page footer (no row selection, no Actions column).
    const body = shown.map(r => `<tr data-id="${r.id}">
        <td><a class="id-link" href="#/${role}/QN-${r.id}" data-act="open-qn" data-id="${r.id}">${r.id}</a></td><td>${esc(r.title)}</td><td>${itemCell(r)}</td><td>${inspCell(r, role)}</td>${buyer ? `<td><a class="id-link id-link--name" href="#" data-toast="Supplier 360 is out of scope for this prototype.">${esc(r.supplier)}</a></td>` : ''}
        <td>${chip(r.priority, PRIORITY[r.priority])}</td><td>${r.request}</td><td>${r.due}</td><td class="dt2-status">${chip(...listStatus(r.status))}</td>
        <td><a class="id-link" href="#" data-toast="${r.ref.startsWith('ASN') ? 'Advance ship notices' : 'Purchase orders'} are out of scope for this prototype.">${esc(r.ref)}</a></td>
        <td class="dt2-num">${r.defects}</td><td class="dt2-num">${r.tasks}</td></tr>`).join('');
    return `<div class="page">${buyer ? buyerHeader() : cspHeader()}${subnav(role)}${buyer ? '' : custBar()}
      <main class="body"><h1>Defect Notifications</h1>${UI.listBanner && UI.listBanner.role === role ? `<section class="alert alert--positive alert--lg list-banner" role="status"><span class="alert__icon">✓</span><div class="alert__text"><div class="alert__title">Successfully submitted</div><div class="alert__desc">Quality Notification #${UI.listBanner.id} was sent to ${role === 'buyer' ? 'Apex' : 'Acme Motors'} for final review.</div></div></section>` : ''}
        <div class="view-tabs" role="tablist">${views.map(([k, l, f]) => `<button type="button" role="tab" aria-selected="${k === view[0]}" class="view-tab${k === view[0] ? ' is-active' : ''}" data-href="#/${role}?v=${k}">${l}<span class="badge">${all.filter(f).length}</span></button>`).join('')}</div>
        <section class="dt2">
          <div class="dt2__head"><h2>${esc(view[1])}</h2></div>
          <div class="dt2__tools">
            <label class="dt2-search sl-search">${icon('global-search')}<input id="q-${role}" data-bind="q.${role}" value="${esc(UI.q[role])}" placeholder="Search notifications" aria-label="Search ID, supplier, item, reference"></label>
            <button class="btn btn--outline sl-filter" type="button" data-toast="Filters are out of scope for this prototype.">${sicon('filter-list')}Filter</button>
            <div class="sl-more"><button class="dt2-iconbtn" type="button" data-act="list-more" aria-haspopup="menu" aria-expanded="${!!UI.listMore}" aria-label="More actions" title="More actions">${sicon('more-vert')}</button>${UI.listMore ? `<div class="sl-menu" role="menu"><button type="button" role="menuitem" data-act="list-menu" data-k="Export notifications (CSV)">Export notifications (CSV)</button><button type="button" role="menuitem" data-act="list-menu" data-k="Print">Print</button></div>` : ''}</div></div>
          <div class="dt2-grid"><table><thead><tr><th>ID</th><th>Description</th><th>Item</th><th>Inspection ID</th>${buyer ? '<th>Supplier</th>' : ''}<th>Priority</th><th>Request Date</th><th>Due Date</th><th>Status</th><th>Reference</th><th class="dt2-num">Defects</th><th class="dt2-num">Tasks</th></tr></thead>
            <tbody>${body || `<tr><td colspan="${buyer ? 12 : 11}" class="empty">No notifications in this view.</td></tr>`}</tbody></table></div>
          <div class="dt2-foot"><span class="dt2-rpp">Rows per page: <b>10${sicon('arrow-dropdown')}</b></span><span>${shown.length ? 1 : 0}-${shown.length} of ${shown.length}</span>
            <span class="dt2-nav"><button class="cui-icon-btn" type="button" disabled aria-label="Previous page">${sicon('chev-left')}</button><button class="cui-icon-btn" type="button" disabled aria-label="Next page">${sicon('chev-right')}</button></span></div>
        </section></main>${footer()}</div>`;
  }

  // ======================================================================
  // 02b / 05b — simplified detail
  // ======================================================================
  function banner(role) {
    const q = S.qn, vt = visibleTasks(), rev = vt.filter(t => t.status === 'In Buyer Review'), ar = vt.filter(t => t.status === 'Action Required'), pd = pending(), rj = rejected();
    const a = (style, title, desc, o = {}) => `<section class="alert alert--${style} alert--lg" role="status"><span class="alert__icon">${style === 'positive' ? '✓' : '!'}</span><div class="alert__text"><div class="alert__title">${esc(title)}</div>${desc ? `<div class="alert__desc">${esc(desc)}</div>` : ''}</div>${o.open ? `<button class="link" type="button" data-act="${o.open[2] || 'open-task'}" data-id="${o.open[1]}">${esc(o.open[0])}</button>` : ''}</section>`;
    if (q.closed) return a('positive', `Closed ${date(q.closedAt)}`, q.resolutionReason);
    if (role === 'buyer') {
      const undecided = rj.filter(d => !d.buyer);
      if (undecided.length) return a('warning', `Apex disagreed with ${undecided.map(d => defName(d.id)).join(' and ')}`, 'Accept the disagreement or dispute it.', { open: ['Review', undecided[0].id, 'open-defect'] });
      if (rev.length) return a('warning', `${rev.length} task${rev.length > 1 ? 's' : ''} to review`, '', { open: [`Review ${tn(rev[0])}`, rev[0].id] });
      if (canClose()) return a('warning', 'Ready to close', '');
      return a('info', 'Waiting on Apex', pd.length ? `${pd.length} defect${pd.length > 1 ? 's' : ''} not answered yet.` : `${vt.filter(t => !addressed(t)).length} task${vt.filter(t => !addressed(t)).length === 1 ? '' : 's'} in progress.`);
    }
    if (q.submitted) return a('positive', 'Successfully submitted', `Waiting for ${q.reviewer} to close it.`);
    const disputed = pd.find(d => d.dispute);
    if (disputed) return a('critical', `${q.reviewer} disputed ${defName(disputed.id)}`, `“${disputed.dispute}”`, { open: ['Review', disputed.id, 'open-defect'] });
    if (pd.length) return a('warning', `Agree or disagree with ${pd.length} defect${pd.length > 1 ? 's' : ''}`, 'Tasks open for the defects you agree with.');
    if (ar.length) return a('critical', `${tn(ar[0])} was sent back`, `“${ar[0].sentBack}”`, { open: [`Open ${tn(ar[0])}`, ar[0].id] });
    const todo = vt.filter(t => !addressed(t));
    if (todo.length) return a('warning', `Complete ${todo.length} task${todo.length > 1 ? 's' : ''}`, 'Then submit the notification.');
    return a('info', 'Ready to submit', '');
  }

  // Defect response labels per side: [label, chip kind]
  function defectStatus(d, role) {
    if (d.response === 'pending') return d.dispute ? (role === 'buyer' ? ['Disputed', 'warning'] : ['Disputed by Acme', 'critical']) : role === 'buyer' ? ['Awaiting Supplier', 'info'] : ['Response Needed', 'critical'];
    if (d.response === 'accepted') {
      // Once agreed, the defect follows its tasks' progress like the Notification row does.
      const ts = S.tasks.filter(t => t.scope === d.id);
      if (ts.length && ts.every(t => t.status === 'Closed')) return ['Completed', 'positive'];
      if (ts.some(t => t.status === 'Action Required')) return ['Action Required', 'critical'];
      if (ts.length && ts.every(addressed)) return ['In Buyer Review', 'warning'];
      if (!ts.length || ts.every(t => t.status === 'Open')) return ['Not Started', 'info'];
      return ['In Progress', 'primary'];
    }
    if (d.buyer === 'accepted') return ['Disagreement Accepted', 'default'];
    return [role === 'buyer' ? 'Disagreed by Supplier' : 'Disagreed', 'critical'];
  }
  const fileBtn = n => `<button class="dfile" type="button" data-toast="File preview is out of scope for this prototype.">${icon(fileIcon(n))}<span>${esc(n)}</span></button>`;
  function defectsCard(role) {
    const buyer = role === 'buyer', locked = S.qn.submitted || S.qn.closed;
    const need = buyer ? rejected().filter(d => !d.buyer).length : pending().length;
    const f = (l, v) => `<div><div class="fact__label">${esc(l)}</div><div class="dval">${esc(v)}</div></div>`;
    const block = d => {
      const [sl, sk] = defectStatus(d, role), ts = S.tasks.filter(t => t.scope === d.id);
      const started = ts.some(t => t.status !== 'Open');
      const resp = d.response === 'pending' ? '' : `<div class="dresp dresp--${d.response}">
          <div class="dresp__title">${d.response === 'accepted' ? '✓' : '✕'} ${buyer ? 'Apex' : 'You'} ${d.response === 'accepted' ? 'agreed' : 'disagreed'} with this defect<span class="cap muted"> · J. Ortiz · ${esc(d.respondedAt)}</span></div>
          ${d.response === 'rejected' ? `<div><span class="semi">Reason:</span> ${esc(d.reason)}</div><div class="prewrap">${esc(d.note)}</div>${d.files.length ? `<div class="dfiles">${d.files.map(fileBtn).join('')}</div>` : ''}`
            : `<div>${ts.length} task${ts.length === 1 ? '' : 's'} opened in Tasks below${accepted().length === 1 ? ', plus the notification’s containment task' : ''}.</div>`}</div>`;
      let decision;
      if (!buyer) {
        if (d.response === 'pending') decision = `<div class="ddecide">${d.dispute ? `<div class="ddispute"><span class="semi">${esc(S.qn.reviewer)} disputed your disagreement:</span> “${esc(d.dispute)}”</div>` : ''}
          <div class="ddecide__row"><div><div class="semi">Do you agree with this defect?</div><div class="cap muted">Agree to open its ${ts.length} task${ts.length === 1 ? '' : 's'}. Disagree with a reason and evidence — no tasks are needed.</div></div><span class="spacer"></span>
          ${btn('Disagree', 'reject-defect', { kind: 'outline', data: { id: d.id }, disabled: locked })}${btn('Agree', 'accept-defect', { data: { id: d.id }, disabled: locked })}</div></div>`;
        else decision = resp + (!locked && d.buyer !== 'accepted' && !started ? `<div><button class="link" type="button" data-act="change-response" data-id="${d.id}">Change response</button></div>` : '');
      } else {
        if (d.response === 'pending') decision = `<div class="dresp dresp--pending"><div class="dresp__title">Waiting for Apex to agree or disagree with this defect</div>${d.dispute ? `<div class="prewrap">You disputed their disagreement: “${esc(d.dispute)}”</div>` : ''}</div>`;
        else if (d.response === 'rejected' && !d.buyer && !S.qn.closed) decision = resp + `<div class="ddecide ddecide--buyer"><div class="ddecide__row"><div><div class="semi">Do you agree this defect isn’t Apex’s responsibility?</div><div class="cap muted">Accept the disagreement to close ${defName(d.id)} with no tasks. Dispute it to send it back to Apex with your comment.</div></div><span class="spacer"></span>
          ${btn('Dispute', 'dispute-defect', { kind: 'outline', data: { id: d.id } })}${btn('Accept disagreement', 'accept-rejection', { data: { id: d.id } })}</div></div>`;
        else decision = resp + (d.buyer === 'accepted' ? `<div class="cap muted">You accepted the disagreement on ${esc(d.buyerAt)} — ${defName(d.id)} is closed with no tasks.</div>` : '');
      }
      return `<div class="defect" id="defect-${d.id}"><div class="defect__head"><h4>${defName(d.id)} · ${esc(d.title)}</h4>${chip(sl, sk, { md: true })}<span class="spacer"></span>${chip(d.severity + ' severity', d.severity === 'Major' ? 'warning' : 'default')}<span class="cap muted">${esc(d.ref)}</span></div>
        <div class="defect__grid">${f('Characteristic', d.characteristic)}${f('Specification', d.spec)}${f('Measured', d.measured)}${f('Quantity', d.affected)}${f('Found', `${d.found} · ${d.where}`)}${f('Batch / lot', d.batch)}${f('Defect code', d.code)}${f('Requested from supplier', d.requested)}</div>
        <div class="defect__desc">${esc(d.desc)}</div>
        <div class="dfiles"><span class="fact__label" style="margin:0">Evidence from Acme Motors</span>${d.evidence.map(fileBtn).join('')}</div>
        ${decision}</div>`;
    };
    const done = S.defects.length - pending().length;
    return `<section class="card" style="overflow:hidden"><div class="tasks__head"><h3>Defects</h3>${need ? chip(buyer ? `${need} need${need > 1 ? '' : 's'} your decision` : `${need} need${need > 1 ? '' : 's'} your response`, buyer ? 'warning' : 'critical') : ''}
      <span class="spacer"></span><span class="semi" style="color:var(--t2)">${done} of ${S.defects.length} answered</span><div class="progress" style="width:160px;margin:0"><i style="width:${Math.round(100 * done / S.defects.length)}%"></i></div></div>${S.defects.map(block).join('')}</section>`;
  }

  function facts(role) {
    const q = S.qn, i = q.item, buyer = role === 'buyer';
    const f = (label, value, sub, o = {}) => `<div${o.row2 ? ' class="fact--row2"' : ''}><div class="fact__label">${label}</div><div class="fact__value">${value}</div>${sub ? `<div class="fact__sub${o.crit ? ' crit' : ''}">${esc(sub)}</div>` : ''}</div>`;
    const L = (t, msg) => `<a href="#" data-toast="${esc(msg)}">${esc(t)}</a>`;
    const meta = `${buyer ? q.supplier : q.customer} · ${i.name} · Due ${q.due}`;
    const refL = L(q.refMain, `${q.refMain.startsWith('ASN') ? 'Advance ship notices' : 'Purchase orders'} are out of scope for this prototype.`);
    const insp = q.inspLink ? `<a href="${INSPECTION_URL[role]}" target="_blank" rel="noopener">${q.refs.inspection}</a>` : L(q.refs.inspection, 'Only inspection QI-001 is built in the inspection prototype.');
    // Priority matches the list's Priority column (Critical / Major / Minor).
    const PRI = { '1042': 'Major', '1031': 'Major', '1028': 'Minor' }, priority = PRI[qid()] || 'Major';
    const pri = f('Priority', chip(priority, { Critical: 'critical', Major: 'warning', Minor: 'default' }[priority]));
    // Buyer: who on the supplier side owns the open tasks.
    const taskOwners = [...new Set(visibleTasks().map(t => who(t.assignee, 'supplier')))].join(', ') || '—';
    const due = f('Due date', q.due, q.closed ? 'Closed ' + date(q.closedAt) : q.dueHint, { crit: !q.closed && /^Overdue/.test(q.dueHint) });
    // Summary (both sides): the other party and their contact side by side, then Item, Reference, Inspection ID;
    // row 2: Complaint Qty, Priority, Requested by, Requested Date, Due date; row 3: Assigned to (+ Task assigned to for the buyer).
    return collapsible('summary', 'Summary', meta, `<div class="summary-body"><div class="facts">
      ${buyer ? `${f('Supplier', L(q.supplier, 'Supplier 360 is out of scope for this prototype.'))}
        ${f('Supplier contact', L('J. Ortiz', 'j.ortiz@apexexhaust.com'), 'j.ortiz@apexexhaust.com')}
        ${f('Item', esc(i.name))}
        ${f('Reference', refL)}
        ${f('Inspection ID', insp)}
        ${f('Complaint Qty', esc(String(i.complaintQty).replace(/\s*[A-Za-z]+$/, '')), '', { row2: true })}
        ${pri}
        ${f('Requested by', esc(q.requestedBy))}
        ${f('Requested Date', esc(q.request))}
        ${due}
        ${f('Assigned to', L(q.assignedTo || q.reviewer, 'Reassigning is out of scope here — see the full prototype.'), '', { row2: true })}
        ${f('Task assigned to', esc(taskOwners))}`
      : `${f('Customer', L(q.customer, 'Customer profile is out of scope for this prototype.'))}
        ${f('Contact person', L(q.reviewer, q.contactEmail), q.contactEmail)}
        ${f('Item', esc(i.name))}
        ${f('Reference', refL)}
        ${f('Inspection ID', insp)}
        ${f('Complaint Qty', esc(String(i.complaintQty).replace(/\s*[A-Za-z]+$/, '')), '', { row2: true })}
        ${pri}
        ${f('Requested by', esc(q.requestedBy))}
        ${f('Requested Date', esc(q.request))}
        ${due}
        ${f('Assigned to', esc(q.assignedTo || q.reviewer), '', { row2: true })}`}
    </div>
    </div>`);
  }

  function taskMeta(t, role) {
    const v = t.versions[0], a = who(t.assignee, role);
    switch (t.status) {
      case 'Closed': return [`${a} · ${role === 'buyer' ? 'Closed' : 'Accepted by Acme'} ${v ? date(v.at) : t.due}`];
      case 'In Buyer Review': return role === 'buyer' ? [`${a} · Due ${t.due} · ${v && v.v !== 'v1' ? 'Resubmitted' : 'Submitted'} ${day(v.at)} (${v.v})`] : [`${a} · Submitted ${day(v.at)} (${v.v}) · with Acme Motors for review`];
      case 'Action Required': { const sb = S.history.slice().reverse().find(h => h.text.startsWith(`Sent back ${tn(t)} `));
        return [`${role === 'buyer' ? '' : a + ' · Due ' + t.due + ' · '}Sent back${sb ? ' ' + day(sb.at) : ''} — “${t.sentBack}”`, 'crit']; }
      case 'In Progress': return [`${a} · Due ${t.due} · ${role === 'buyer' ? 'Supplier working' : 'Draft saved'}`];
      default: return [`${a} · Due ${t.due} · Not started`];
    }
  }


  // Read-only response (buyer view, or after submit): labelled with who answered and when it was submitted.
  function response(t) {
    const v = t.versions[0], prev = t.versions.find(x => x.outcome && /^Sent back/.test(x.outcome));
    const by = who(t.assignee, route().role === 'buyer' ? 'buyer' : 'supplier');
    const when = v ? histAt(v.at) : '';
    return `<div class="resp"><div class="resp__head"><span class="fact__label">${route().role !== 'buyer' ? 'My Response' : `Response from ${esc(v ? by : who(t.assignee, 'supplier'))}`}</span>${v ? `<span class="resp__at">Submitted ${when} · ${esc(v.v)}</span>` : ''}</div>
      <div class="prewrap resp__text">${t.analysis ? esc(t.analysis) : '<span class="muted">No response yet.</span>'}</div>
      ${prev && prev !== v ? `<div class="cap muted">${esc(prev.v)} ${esc(prev.outcome.replace(/^Sent back by [^:]+/, 'sent back ' + day(prev.at)))}</div>` : ''}</div>${buyerReplies(t)}`;
  }
  // The buyer's written responses on a task (one per Accept / Send back), newest first — both sides see them.
  function buyerReplies(t) {
    const buyer = route().role === 'buyer';
    return (t.buyerReplies || []).slice().reverse().map(r => `<div class="resp"><div class="resp__head"><span class="fact__label">Response from ${esc(r.who)}${buyer ? ' (you)' : ' (Acme Motors)'}</span><span class="resp__at">${esc(r.outcome)} ${histAt(r.at)}</span></div>
      <div class="prewrap resp__text">${esc(r.text)}</div></div>`).join('');
  }
  // Buyer's reply box while reviewing a submitted task; required for Accept and Send back.
  function buyerEditor(t) {
    const err = UI.errors['b-resp-' + t.id];
    return `<div class="ctl${err ? ' has-error' : ''}"><label for="b-resp">My Response <span class="req">*</span></label>
      <textarea id="b-resp" data-bind-breply="${t.id}" maxlength="2000">${esc((UI.breply || {})[t.id] || '')}</textarea>${err ? `<span class="help">${esc(err)}</span>` : ''}</div>`;
  }


  // Task-level attachments. The supplier uploads and deletes their own files on any task that is still open;
  // closed tasks, a submitted/closed notification, and files from Acme or the ERP are read-only.
  // Mirrors Clarity UI CuiFileUploadField (variant="card", multiple, maxSize, supportedFormats, readonly)
  // and CuiUrlField — Figma: 222-Clarity "File Upload" / "File-item" / "Text Field".
  // Both sides can add and remove their own task attachments: the supplier until they submit, the buyer until closed.
  const roleNow = () => route().role === 'buyer' ? 'buyer' : 'supplier';
  const canManageFiles = (t, role = roleNow()) => !S.qn.closed && t.status !== 'Closed' && (role === 'buyer' || !S.qn.submitted);
  const actor = role => role === 'buyer' ? { name: S.qn.reviewer, org: 'buyer', log: S.qn.reviewer } : { name: 'J. Ortiz', org: 'supplier', log: 'J. Ortiz (Apex)' };
  const MAX_SIZE = 25 * 1048576;
  const FORMATS = ['.pdf', '.xlsx', '.xls', '.csv', '.docx', '.jpg', '.jpeg', '.png', '.zip'];
  const sicon = (n, alt = '') => `<img src="icons/${n}.svg" alt="${esc(alt)}">`;
  const itemIcon = f => f.kind === 'url' ? icon('link-outline') : /\.(xlsx?|csv)$/i.test(f.name) ? sicon('file-xls') : icon(fileIcon(f.name));
  function fileItem(t, f, i, role, manage) {
    const mine = f.org === ME[role].org, canDelete = manage && mine && f.status !== 'uploading';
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
    return `<div class="att-sum"><span class="att-sum__label">Attachments (related to task):</span>${lnk(`${nf} ${nf === 1 ? 'File' : 'Files'}`)}<span class="att-sum__sep">|</span>${lnk(`${nu} ${nu === 1 ? 'URL' : 'URLs'}`)}
      <button class="att-sum__chev${open ? ' is-open' : ''}" type="button" data-act="toggle-att" data-id="${t.id}" aria-label="${open ? 'Collapse' : 'Expand'} attachments">${icon('chevron-down')}</button></div>`;
  }
  function attachments(t, role) {
    const manage = canManageFiles(t, role);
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
      <div class="cui-field__help">Files and links are shared with ${role === 'buyer' ? 'Apex' : 'Acme Motors'} as soon as they’re added. You can delete what you added until the task is closed.</div>`);
  }

  function editor(t) {
    // No Catalog type / Group / Code picker in the drawer: the supplier only writes the response.
    const d = UI.draft, e = UI.errors;
    return `${t.status === 'Action Required' ? `<section class="alert alert--critical alert--standard alert--small"><span class="alert__icon">!</span><div class="alert__text"><span class="strong">Sent back by ${esc(S.qn.reviewer)} —</span> “${esc(t.sentBack)}”</div></section>` : ''}
      <div class="ctl${e.analysis ? ' has-error' : ''}"><label for="f-analysis">My Response <span class="req">*</span></label>
        <textarea id="f-analysis" data-bind="draft.analysis" maxlength="2000" placeholder="Describe what you found, the evidence, and the affected material…">${esc(d.analysis)}</textarea>
        ${e.analysis ? '<span class="help">Add your response.</span>' : ''}</div>
`;
  }

  // Right-side task drawer: the task's detail or editor in the body, its actions pinned to the footer.

  // Comments block for the Notification and Defect drawers (after details + attachments), modelled on the Coupa
  // comments panel: count bubble, Mute Comments, collapse; "Enter Comment" box with Add File | URL inside;
  // @name help text; Comment stays disabled until there's text. Newest comment first, with its files / links.
  function drawerComments(id, role) {
    const ms = S.thread.filter(m => m.kind === 'msg' && m.scope === id);
    const open = !(UI.dcClosed || {})[id], muted = !!(S.muted || {})[id];
    const att = (UI.dcAtt || {})[id] || { files: [], urls: [] }, urlOpen = (UI.dcUrl || {})[id];
    const name = m => m.who === ME[role].name ? `${m.who} (you)` : m.org === 'supplier' ? `${m.who} · Apex` : `${m.who} · Acme Motors`;
    const mention = t => esc(t).replace(/@([A-Za-z][\w.]*)/g, '<span class="dc-at">@$1</span>');
    const list = ms.length ? `<div class="dc-list">${ms.slice().reverse().map(m => `<div class="dc-item"><div class="dc-item__head"><span class="semi">${esc(name(m))}</span><span class="cap muted">${esc(m.at)}</span></div>
        <div class="prewrap">${mention(m.text)}</div>${(m.files || []).length || (m.urls || []).length ? `<div class="dc-att">${(m.files || []).map(fileBtn).join('')}${(m.urls || []).map(u => `<a class="link" href="#" data-toast="Links open in a new tab in the product.">${esc(u)}</a>`).join('')}</div>` : ''}</div>`).join('')}</div>` : '';
    const text = UI.reply[id] || '';
    const pending = att.files.length || att.urls.length ? `<div class="dc-pending">${att.files.map((n, i) => chip(n, 'default', { x: { act: 'dc-rm-file', i: id + '|' + i } })).join('')}${att.urls.map((u, i) => chip(u, 'default', { x: { act: 'dc-rm-url', i: id + '|' + i } })).join('')}</div>` : '';
    const body = S.qn.closed ? '' : `<label class="dc-label" for="dc-${id}">Enter Comment</label>
      <div class="dc-box${UI.errors['reply-' + id] ? ' has-error' : ''}"><textarea id="dc-${id}" rows="3" data-bind-reply="${id}" data-dc="${id}">${esc(text)}</textarea>
        <div class="dc-add">Add <button class="link" type="button" data-act="dc-file" data-id="${id}">File</button><span class="dc-sep"></span><button class="link" type="button" data-act="dc-url" data-id="${id}">URL</button>
          <input type="file" id="dcf-${id}" data-dc-files="${id}" multiple hidden></div></div>
      ${urlOpen ? `<div class="dc-urlrow"><input type="url" id="dcu-${id}" placeholder="https://" value="${esc(UI.dcUrlVal?.[id] || '')}" data-dc-urlval="${id}">${btn('Add link', 'dc-url-add', { kind: 'outline', size: 'sm', data: { id } })}</div>` : ''}
      ${pending}${UI.errors['reply-' + id] ? `<div class="dc-err">${esc(UI.errors['reply-' + id])}</div>` : ''}
      <div class="dc-help">Send Comment notification to a user by typing @name (ex. @JohnSmith)</div>
      <div class="tactions"><span class="spacer"></span><button class="btn btn--outline" type="button" data-act="dc-post" data-id="${id}" id="dcb-${id}"${text.trim() ? '' : ' disabled'}>Comment</button></div>`;
    return `<section class="dsec dc"><div class="dc-head"><h4>Comments</h4><span class="spacer"></span>
        <button class="link" type="button" data-act="dc-mute" data-id="${id}">${muted ? 'Unmute Comments' : 'Mute Comments'}</button>
        <button class="dc-toggle${open ? ' is-open' : ''}" type="button" data-act="dc-toggle" data-id="${id}" aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} comments">${icon('chevron-down')}</button></div>
      ${open ? body + list : ''}</section>`;
  }
  function notifDrawer(role) {
    const q = S.qn, nd = q.nd;
    const f = (lab, v) => `<div class="sd-f"><div class="fact__label">${esc(lab)}</div><div class="semi">${esc(v)}</div></div>`;
    const body = `<section class="dsec"><div class="sd-grid">${f('Group', nd.group)}${f('Code', nd.code)}
        ${f('Defect Quantity', `${nd.qty} ${nd.uom}`)}<div></div>
        ${f('Requested by', q.requestedBy)}${f('Due Date', q.due)}
        ${f('Additional Info', q.additional)}${f('Completed On', q.closed ? date(q.closedAt) : '—')}${f('Part Number', nd.part)}${f('Batch Number', nd.batch)}</div>
        <div class="dfiles">${S.headerFiles.filter(x => x.kind !== 'url').map(x => fileBtn(x.name)).join('')}</div></section>${drawerComments('N', role)}`;
    return `<div class="scrim" data-act="close-drawer"></div>
    <aside class="drawer qn-drawer${UI.drawerShown === 'N' ? ' is-static' : ''}" role="dialog" aria-modal="true" aria-label="Notification">
      <div class="drawer__head"><div class="drawer__title"><h3>Notification</h3><button class="drawer__close" type="button" data-act="close-drawer" aria-label="Close">${icon('close-outline')}</button></div>
        <div class="qn-drawer__task">${esc(q.title)}</div></div>
      <div class="drawer__body">${body}</div>
      <div class="drawer__foot"><div class="editor__actions"><span class="spacer"></span>${btn('Close', 'close-drawer', { kind: 'outline' })}</div></div></aside>`;
  }
  function drawer(role) {
    if (UI.drawer === 'N') return notifDrawer(role);
    if (UI.drawer && defect(UI.drawer)) return defectDrawer(role);
    const t = UI.drawer && task(UI.drawer); if (!t) return '';
    const buyer = role === 'buyer', editing = !buyer && UI.editing === t.id;
    const d = S.defects.find(x => x.id === t.scope);
    // The sent-back reason is shown in the editor's banner, so the header keeps to who/when.
    const [meta, cls] = t.status === 'Action Required' ? [`${who(t.assignee, role)} · Due ${t.due} · Sent back`, 'crit'] : taskMeta(t, role);
    // Three separated sections: the response (or editor fields), comments, then attachments & links.
    const sec = (cls, html) => `<section class="dsec ${cls}">${html}</section>`;
    // Task details first, formatted like the Notification drawer (two columns, label over value).
    const q = S.qn, fi = (lab, v) => `<div class="sd-f"><div class="fact__label">${esc(lab)}</div><div class="semi">${esc(v)}</div></div>`;
    const info = `<div class="sd-grid">${fi('Group', q.nd.group)}${fi('Description', t.desc || (t.scope === 'N' ? q.description : d.desc))}
        ${fi('Notification Code', q.nd.code)}${fi('Task Title', t.title)}
        ${buyer ? fi('Requested by', t.addedByBuyer ? q.reviewer : q.requestedBy) : fi('Assigned to', who(t.assignee, role))}${fi('Due Date', t.due)}
        ${fi('Additional Task Info', q.additional)}</div>`;
    // Comments: the same panel as the Notification and Defect drawers, after the response and attachments (both sides).
    const body = sec('dsec--info', info) + sec('dsec--main', `<div class="resp-head"><h4>Responses</h4><span class="spacer"></span><button class="dc-toggle${(UI.respClosed || {})[t.id] ? '' : ' is-open'}" type="button" data-act="resp-toggle" data-id="${t.id}" aria-expanded="${!(UI.respClosed || {})[t.id]}" aria-label="${(UI.respClosed || {})[t.id] ? 'Expand' : 'Collapse'} responses">${icon('chevron-down')}</button></div>${(UI.respClosed || {})[t.id] ? '' : editing ? editor(t) : response(t) + (buyer && t.status === 'In Buyer Review' && !S.qn.closed ? buyerEditor(t) : '')}`) + sec('dsec--att', attachments(t, editing ? 'supplier' : role)) + drawerComments(t.id, role);
    let foot;
    if (editing) foot = `<span class="cap muted spacer">${UI.draft.savedAt ? 'Draft saved ' + UI.draft.savedAt + '.' : ''}</span>
      ${btn('Cancel', 'close-drawer', { kind: 'text' })}${btn('Save draft', 'save-draft', { kind: 'outline' })}${btn('Submit for review', 'submit-task')}`;
    else if (buyer && t.status === 'In Buyer Review') foot = `<span class="spacer"></span>
      ${btn('Send back', 'send-back', { kind: 'outline', data: { id: t.id } })}${btn('Accept', 'accept', { data: { id: t.id } })}`;
    else {
      foot = `<span class="spacer"></span>${btn('Close', 'close-drawer', { kind: 'outline' })}`; // no help text next to the buttons
    }
    return `<div class="scrim" data-act="close-drawer"></div>
    <aside class="drawer qn-drawer${UI.drawerShown === t.id ? ' is-static' : ''}" role="dialog" aria-modal="true" aria-label="${esc(t.title)}">
      <div class="drawer__head"><div class="drawer__title"><h3>${esc(t.title)}</h3><button class="drawer__close" type="button" data-act="close-drawer" aria-label="Close">${icon('close-outline')}</button></div></div>
      <div class="drawer__body">${body}</div>
      <div class="drawer__foot"><div class="editor__actions">${foot}</div></div>
    </aside>`;
  }

  function tasksCard() { return ''; }
  function defectsList(role) {
    // Notification Details (Figma 1024:6053): Clarity-style parent table — Type · Description · Status · Action — where
    // one parent at a time expands its grey child table of tasks; toolbar on top, pagination at the bottom.
    const buyer = role === 'buyer', locked = S.qn.submitted || S.qn.closed;
    const shortDate = d => d.replace(/^(\d\d\/\d\d\/)\d\d(\d\d)$/, '$1$2');
    const tq = (UI.q.task || '').trim().toLowerCase();
    const matches = t => !tq || [t.title, t.type, who(t.assignee, role), tn(t)].join(' ').toLowerCase().includes(tq);
    const taskRow = t => `<div class="sl-task${UI.drawer === t.id ? ' is-selected' : ''}" id="task-${t.id}" data-act="open-task" data-id="${t.id}" role="button" title="${esc(tn(t) + ' · ' + t.type)}">
        <span class="sl-num">${tn(t).split('.').pop()}</span><span class="sl-task__title"><span class="sl-task__name">${esc(t.title)}</span></span>
        <span class="sl-col">${esc(t.type)}</span><span class="sl-col">${esc(who(t.assignee, role))}</span><span class="sl-st">${status(t.status)}</span><span class="sl-col">${shortDate(t.due)}</span><span class="sl-chev">${icon('chevron-down')}</span></div>`;
    const expanded = UI.expanded === undefined ? 'N' : UI.expanded;
    const panel = (key, list, empty) => {
      const rows = list.filter(matches), open = expanded === key;
      const body = rows.length ? `<div class="sl-thead"><span>ID</span><span>Task</span><span>Type</span><span>Assigned to</span><span>Status</span><span>Due date</span><span></span></div>${rows.map(taskRow).join('')}`
        : `<div class="sl-empty">${esc(tq && list.length ? `No tasks match “${UI.q.task}”.` : empty)}</div>`;
      return `<div class="sl-child${open ? '' : ' is-collapsed'}"${open ? '' : ' aria-hidden="true"'}><div class="sl-panel">${body}</div></div>`;
    };
    const addTask = scope => buyer && !S.qn.closed ? `<button class="link sl-add" type="button" data-act="add-rca" data-scope="${scope}">+ Add task</button>` : '';
    const action = d => {
      if (responds() && !buyer && d.response === 'pending' && !locked) return btn('Disagree', 'reject-defect', { kind: 'outline', size: 'sm', data: { id: d.id } }) + btn('Agree', 'accept-defect', { size: 'sm', data: { id: d.id } });
      if (responds() && buyer && d.response === 'rejected' && !d.buyer && !S.qn.closed) return btn('Dispute', 'dispute-defect', { kind: 'outline', size: 'sm', data: { id: d.id } }) + btn('Accept disagreement', 'accept-rejection', { size: 'sm', data: { id: d.id } });
      return d.response === 'accepted' ? addTask(d.id) : '';
    };
    const desc = d => d.response === 'rejected' ? `<span class="crit">Disagreed — ${esc(d.reason)}</span>`
      : d.dispute && d.response === 'pending' ? `<span class="crit">Disputed: “${esc(d.dispute)}”</span>` : esc(d.short);
    const caret = key => `<button class="sl-caret${expanded === key ? ' is-open' : ''}" type="button" data-act="toggle-parent" data-k="${key}" aria-expanded="${expanded === key}" aria-label="${expanded === key ? 'Collapse' : 'Expand'} tasks">${sicon('arrow-dropdown')}</button>`;
    const parent = (key, id, title, titleAct, description, st, act) => `<div class="sl-prow${expanded === key ? ' is-open' : ''}" id="${id}">
        ${caret(key)}<span class="sl-ptype"><button class="sl-defect__title" type="button" ${titleAct}>${title}</button></span>
        <span class="sl-pdesc">${description}</span><span class="sl-pst">${st}</span><span class="sl-pact">${act}</span></div>`;
    const notifTasks = visibleTasks().filter(t => t.scope === 'N');
    // Each row's Status shows its own task progress (rows with no open tasks keep their response chip).
    const rowProg = list => { const d = list.filter(addressed).length; return `<span class="sl-rprog"><span>${d} of ${list.length} ${list.length === 1 ? 'task' : 'tasks'} completed</span><span class="progress"><i style="width:${list.length ? Math.round(100 * d / list.length) : 0}%"></i></span></span>`; };
    const rows = [parent('N', 'notif-row', 'Notification', 'data-act="open-notif"', esc(S.qn.title), !notifTasks.length ? status(qnStatus()) : rowProg(notifTasks), addTask('N'))
      + panel('N', notifTasks, 'No notification tasks yet.')];
    for (const d of S.defects) {
      const [l, k] = defectStatus(d, role);
      const ts = d.response === 'accepted' ? S.tasks.filter(t => t.scope === d.id) : [];
      const empty = d.response === 'rejected' ? `No tasks — ${buyer ? 'Apex' : 'you'} disagreed with this defect.` : buyer ? 'Tasks open once Apex agrees with this defect.' : 'Agree with this defect to open its tasks.';
      rows.push(parent(d.id, `defect-${d.id}`, `${defName(d.id)} · ${esc(d.title)}`, `data-act="open-defect" data-id="${d.id}"`, desc(d), !ts.length ? chip(l, k) : rowProg(ts), action(d)) + panel(d.id, ts, empty));
    }
    const more = UI.tasksMore ? `<div class="sl-menu" role="menu"><button type="button" role="menuitem" data-act="tasks-menu" data-k="Export tasks (CSV)">Export tasks (CSV)</button><button type="button" role="menuitem" data-act="tasks-menu" data-k="Print">Print</button></div>` : '';
    const tools = `<div class="sl-tools"><label class="dt2-search sl-search">${icon('global-search')}<input id="q-task" data-bind="q.task" value="${esc(UI.q.task || '')}" placeholder="Search tasks" aria-label="Search tasks"></label>
      <button class="btn btn--outline sl-filter" type="button" data-toast="Filters are out of scope for this prototype.">${sicon('filter-list')}Filter</button>
      <div class="sl-more"><button class="dt2-iconbtn" type="button" data-act="tasks-more" aria-haspopup="menu" aria-expanded="${!!UI.tasksMore}" aria-label="More actions" title="More actions">${sicon('more-vert')}</button>${more}</div></div>`;
    const n = rows.length;
    const pager = `<div class="sl-foot"><span class="sl-foot__count">Showing 1 - ${n} out of ${n}<button class="dt2-iconbtn sl-refresh" type="button" data-toast="Refreshed." aria-label="Refresh" title="Refresh">${sicon('retry')}</button></span>
      <span class="sl-pages"><button class="cui-icon-btn" type="button" disabled aria-label="First page">${sicon('page-first')}</button><button class="cui-icon-btn" type="button" disabled aria-label="Previous page">${sicon('chev-left')}</button>
        <span>Page</span><span class="sl-pagebox">1</span><span>of 1</span>
        <button class="cui-icon-btn" type="button" disabled aria-label="Next page">${sicon('chev-right')}</button><button class="cui-icon-btn" type="button" disabled aria-label="Last page">${sicon('page-last')}</button></span>
      <span class="sl-rpp">Rows per page: <button class="sl-rppbox" type="button" data-toast="Changing rows per page is out of scope for this prototype.">10${sicon('arrow-dropdown')}</button></span></div>`;
    return `<section class="card sl"><div class="sl__head"><h3>Notification Details</h3></div>${tools}
      <div class="sl-table"><div class="sl-phead"><span></span><span>Type</span><span>Description</span><span>Status</span><span class="sl-pact">Action</span></div>${rows.join('')}</div>${pager}</section>`;
  }


  // Defect details in the drawer, so the page stays a short list.
  function defectDrawer(role) {
    const d = defect(UI.drawer), buyer = role === 'buyer', [l, k] = defectStatus(d, role), locked = S.qn.submitted || S.qn.closed;
    const f = (lab, v) => `<div class="sd-f"><div class="fact__label">${esc(lab)}</div><div>${esc(v)}</div></div>`;
    const resp = d.response === 'rejected' ? `<section class="dsec"><div class="cap2" style="color:var(--t2)">${buyer ? 'Apex’s' : 'Your'} disagreement · ${esc(d.respondedAt)}</div><div class="semi">${esc(d.reason)}</div><div class="prewrap">${esc(d.note)}</div>${d.files.length ? `<div class="dfiles">${d.files.map(fileBtn).join('')}</div>` : ''}</section>` : '';
    const disp = d.dispute && d.response === 'pending' ? `<section class="dsec"><div class="cap2" style="color:var(--t2)">${buyer ? 'Your dispute' : esc(S.qn.reviewer) + ' disputed your disagreement'}</div><div class="prewrap">“${esc(d.dispute)}”</div></section>` : '';
    const body = `<section class="dsec"><div class="sd-grid">${f('Measured', d.measured)}${f('Specification', d.spec)}${f('Quantity', d.affected)}${f('Characteristic', d.characteristic)}${f('Batch / lot', d.batch)}${f('Defect code', d.code)}${f('Found', `${d.found} · ${d.where}`)}${f('Requested', d.requested)}</div>
        <div style="color:var(--t2)">${esc(d.desc)}</div><div class="dfiles">${d.evidence.map(fileBtn).join('')}</div></section>${disp}${resp}${drawerComments(d.id, role)}`;
    let foot;
    if (!buyer && d.response === 'pending' && !locked) foot = `<span class="spacer"></span>${btn('Disagree', 'reject-defect', { kind: 'outline', data: { id: d.id } })}${btn('Agree', 'accept-defect', { data: { id: d.id } })}`;
    else if (buyer && d.response === 'rejected' && !d.buyer && !S.qn.closed) foot = `<span class="spacer"></span>${btn('Dispute', 'dispute-defect', { kind: 'outline', data: { id: d.id } })}${btn('Accept disagreement', 'accept-rejection', { data: { id: d.id } })}`;
    else foot = `<span class="spacer"></span>${responds() && !buyer && !locked && d.response !== 'pending' && d.buyer !== 'accepted' && !S.tasks.some(t => t.scope === d.id && t.status !== 'Open') ? btn('Change response', 'change-response', { kind: 'text', data: { id: d.id } }) : ''}${btn('Close', 'close-drawer', { kind: 'outline' })}`;
    return `<div class="scrim" data-act="close-drawer"></div>
    <aside class="drawer qn-drawer${UI.drawerShown === d.id ? ' is-static' : ''}" role="dialog" aria-modal="true" aria-label="${defName(d.id)}">
      <div class="drawer__head"><div class="drawer__title"><h3>${defName(d.id)}</h3>${chip(l, k, { md: true })}<button class="drawer__close" type="button" data-act="close-drawer" aria-label="Close">${icon('close-outline')}</button></div>
        <div class="qn-drawer__task">${esc(d.title)}</div></div>
      <div class="drawer__body">${body}</div>
      <div class="drawer__foot"><div class="editor__actions">${foot}</div></div></aside>`;
  }

  // ---------- Attachments library (Figma 247:84005): collapsed summary, Header / Defects tabs, file list, preview ----------
  function defaultHeaderFiles() { return [
    { kind: 'file', name: 'Inspection-QI-001-report.pdf', size: '1.4 MB', by: 'System (ERP)', org: 'erp', at: '10/21/2026' },
    { kind: 'file', name: 'Supplier-quality-agreement.docx', size: '220 KB', by: 'Dana Lee', org: 'buyer', at: '10/21/2026' },
    { kind: 'url', name: 'acme-motors.com/quality/specs/EX-4471', url: 'https://acme-motors.com/quality/specs/EX-4471', by: 'Dana Lee', org: 'buyer', at: '10/21/2026' }
  ]; }
  function libDefectFiles() {
    return S.defects.map(d => ({ d, files: [
      ...d.evidence.map(n => ({ kind: 'file', name: n, size: '', by: 'Acme Motors', org: 'erp', at: d.found })),
      ...d.files.map(n => ({ kind: 'file', name: n, size: '', by: 'J. Ortiz', org: 'supplier', at: d.respondedAt || '', own: true }))
    ] }));
  }
  // Tasks tab: each open task's attachments and links (uploads still in progress are left out).
  function libTaskFiles() {
    return visibleTasks().map(t => ({ t, files: t.files.map((f, i) => ({ f, i })).filter(x => !x.f.status || x.f.status === 'done') })).filter(x => x.files.length);
  }
  function libFile(key) {
    if (!key) return null;
    const p = key.split(':');
    if (p[0] === 'h') return S.headerFiles[Number(p[1])] || null;
    if (p[0] === 't') { const t = task(p[1]); return t ? t.files[Number(p[2])] || null : null; }
    const g = libDefectFiles().find(x => x.d.id === p[1]); return g ? g.files[Number(p[2])] || null : null;
  }
  function attLibrary(role) {
    const open = !!UI.sections.att, tab = UI.libTab || 'header', locked = S.qn.closed;
    const hf = S.headerFiles, df = libDefectFiles(), tf = libTaskFiles(), all = [...hf, ...df.flatMap(x => x.files), ...tf.flatMap(x => x.files.map(y => y.f))];
    const nF = all.filter(f => f.kind !== 'url').length, nU = all.filter(f => f.kind === 'url').length;
    const fileIco = f => f.kind === 'url' ? icon('link-outline') : icon(/\.docx?$/i.test(f.name) ? 'file-word-outline' : fileIcon(f.name));
    const canDelete = (f, key) => !locked && f.org === ME[role].org && (!key || !key.startsWith('t:') || canManageFiles(task(key.split(':')[1])));
    const row = (f, key) => `<div class="lib-row${UI.libSel === key ? ' is-sel' : ''}" data-act="lib-select" data-k="${key}" role="button" tabindex="0">
        <span class="lib-row__name">${fileIco(f)}<span>${esc(f.name)}</span></span>
        <span class="lib-row__act">${f.kind === 'url'
          ? `<a class="lib-ic" href="${esc(f.url)}" target="_blank" rel="noopener" title="Open link" aria-label="Open ${esc(f.name)}">${icon('open-external-outline', 'Open')}</a>`
          : `<button class="lib-ic" type="button" data-toast="Downloading ${esc(f.name)} is out of scope for this prototype." title="Download" aria-label="Download ${esc(f.name)}">${icon('download-outline', 'Download')}</button>`}
          ${canDelete(f, key) ? `<button class="lib-ic" type="button" data-act="lib-delete" data-k="${key}" title="Delete" aria-label="Delete ${esc(f.name)}">${icon('trash-outline', 'Delete')}</button>` : ''}</span></div>`;
    const tabs = [['header', 'Header', hf.length], ['defects', 'Defects', df.reduce((n, x) => n + x.files.length, 0)], ['tasks', 'Tasks', tf.reduce((n, x) => n + x.files.length, 0)]]
      .map(([k, l, n]) => `<button class="lib-tab${tab === k ? ' is-active' : ''}" type="button" data-act="lib-tab" data-k="${k}">${l}<span class="lib-badge">${n}</span></button>`).join('');
    const add = locked ? '' : `<div class="lib-add">Add <label class="link" for="lib-up">File</label><input type="file" id="lib-up" data-lib-upload="1" multiple hidden><span>|</span><button class="link" type="button" data-act="lib-url">URL</button></div>
      ${UI.libUrl ? `<div class="lib-url ctl${UI.libUrlErr ? ' has-error' : ''}"><div class="cui-url"><div class="cui-input">${sicon('globe')}<input type="url" id="lib-url" data-bind="libUrlVal" value="${esc(UI.libUrlVal || '')}" placeholder="https://" aria-label="Link URL"></div>${btn('Add link', 'lib-add-url', { kind: 'outline' })}</div>${UI.libUrlErr ? `<span class="cui-field__help">${esc(UI.libUrlErr)}</span>` : ''}</div>` : ''}`;
    const list = tab === 'header'
      ? (hf.map((f, i) => row(f, 'h:' + i)).join('') || '<div class="lib-empty">No header attachments yet.</div>') + add
      : tab === 'defects' ? df.map(x => `<div class="lib-group">${defName(x.d.id)} · ${esc(x.d.title)}</div>${x.files.map((f, i) => row(f, `d:${x.d.id}:${i}`)).join('') || '<div class="lib-empty">No files.</div>'}`).join('') || '<div class="lib-empty">No defects on this notification.</div>'
      : tf.map(x => `<div class="lib-group">${tn(x.t)} · ${esc(x.t.title)}</div>${x.files.map(y => row(y.f, `t:${x.t.id}:${y.i}`)).join('')}`).join('') || '<div class="lib-empty">No task attachments yet. Files and links added to a task show here.</div>';
    const sel = libFile(UI.libSel);
    const preview = sel
      ? `<div class="lib-prev lib-prev--file"><div class="lib-prev__title">${esc(sel.name)}</div><div class="lib-prev__sub">${sel.kind === 'url' ? 'Link' : esc(sel.size || 'File')} · added by ${esc(who(sel.by, role))}${sel.at ? ' · ' + esc(sel.at) : ''}</div>
          <div class="lib-page">${fileIco(sel)}<span>${sel.kind === 'url' ? 'Opens in a new tab.' : 'Preview isn’t available in this prototype.'}</span></div></div>`
      : `<div class="lib-prev"><div class="lib-prev__title">Document preview</div><div class="lib-prev__sub">Select a document from list to view here</div></div>`;
    const sumLink = label => `<button class="link" type="button" data-act="toggle-section" data-k="att">${label}</button>`;
    return `<section class="card lib" data-sec="att">
      <div class="collapser lib__head${open ? ' is-open' : ''}" data-act="toggle-section" data-k="att" role="button" aria-expanded="${open}"><h3>Attachments</h3><span class="spacer"></span><span class="chev">${icon('chevron-down')}</span></div>
      <div class="lib__sum">Attachments: ${sumLink(`${nF} ${nF === 1 ? 'File' : 'Files'}`)} <span>|</span> ${sumLink(`${nU} ${nU === 1 ? 'URL' : 'URLs'}`)}</div>
      <div class="att-collapse${open ? ' is-open' : ''}" aria-hidden="${!open}"><div class="att-collapse__inner"><div class="lib__body">
        <div class="lib-tabs" role="tablist">${tabs}</div>
        <div class="lib-grid"><div class="lib-list">${list}</div>${preview}</div></div></div></div></section>`;
  }

  // History entries (as in the Coupa history log): name, "on MM/DD/YYYY at hh:mm AM" on the right, and the change with
  // its key terms in bold — tasks, defects, IDs, file names, links and the reason after a dash.
  function histAt(at) { const m = String(at).match(/^(\d\d\/\d\d\/\d{4}) (\d{1,2}):(\d\d) ([AP]M)$/); return m ? `on ${m[1]} at ${m[2].padStart(2, '0')}:${m[3]} ${m[4]}` : esc(at); }
  function histText(text) {
    let t = esc(defText(text));
    const [main, ...rest] = t.split(' — ');
    let out = main.replace(/(Task [DN]\d+\.\d+|Defect \d+|QN-\d+|QI-\d+|\b\d{4}\b(?= )|[\w.-]+\.(?:pdf|xlsx?|csv|docx?|jpe?g|png|zip)\b|https?:\/\/\S+|Apex Exhaust Systems|ERP)/g, '<b>$1</b>');
    return out + (rest.length ? ` — <b>${rest.join(' — ')}</b>` : '');
  }
  // Notification-level Comments, collapsed by default, above History: messages in the History-log layout + a reply box.
  function notifComments(role) {
    const ms = S.thread.filter(m => m.kind === 'msg' && m.scope === 'N');
    const name = m => role === 'buyer' ? (m.org === 'supplier' ? `${m.who} · Apex` : m.who) : (m.org === 'supplier' ? `${m.who} (you)` : `${m.who} · Acme Motors`);
    const err = UI.errors['reply-N'];
    const list = ms.length ? `<div class="hist">${ms.slice().reverse().map(m => `<div class="hist__row"><div class="hist__head"><span class="hist__who">${esc(name(m))}</span><span class="hist__at">on ${esc(m.at)}</span></div><div class="hist__text">${esc(m.text)}</div></div>`).join('')}</div>` : '<div class="cap muted">No comments yet.</div>';
    const reply = S.qn.closed ? '' : `<div class="ctl${err ? ' has-error' : ''}" style="margin-top:16px"><label for="reply-N">Add a comment</label>
        <textarea id="reply-N" rows="3" data-bind-reply="N" placeholder="Comment for ${role === 'buyer' ? 'Apex' : 'Acme Motors'}…">${esc(UI.reply.N || '')}</textarea>${err ? `<span class="help">${esc(err)}</span>` : ''}</div>
      <div class="tactions" style="margin-top:12px"><span class="spacer"></span>${btn('Comment', 'comment', { kind: 'outline', data: { id: 'N' } })}</div>`;
    return collapsible('comments', 'Comments', '', list + reply);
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
        `<div class="hist">${S.history.slice().reverse().map(h => `<div class="hist__row"><div class="hist__head"><span class="hist__who">${esc(who(h.who, role))}</span><span class="hist__at">${histAt(h.at)}</span></div><div class="hist__text">${histText(h.text)}</div></div>`).join('')}</div>`]
    ];
    return list.filter(([k]) => !only || only.includes(k)).map(([k, title, meta, content]) => collapsible(k, title, meta, content)).join('');
  }
  // Collapsible card used by Summary, Notification details, Attachments and History.
  function collapsible(k, title, meta, content) {
    // No subtext next to the section titles (Summary, Notification details, History).
    const open = !!UI.sections[k];
    return `<section class="card" data-sec="${k}"><div class="collapser${open ? ' is-open' : ''}" data-act="toggle-section" data-k="${k}" role="button" aria-expanded="${open}">
        <h3>${title}</h3><span class="spacer"></span><span class="chev">${icon('chevron-down')}</span></div>
      <div class="att-collapse${open ? ' is-open' : ''}" aria-hidden="${!open}"><div class="att-collapse__inner"><div class="collapse-body">${content}</div></div></div></section>`;
  }

  // Sticky bottom action bar, as in the full prototype: View All on the left, the notification-level action on the right.
  function actionBar(role) {
    const q = S.qn, vt = visibleTasks(), done = vt.filter(addressed).length, nd = S.defects.length, pd = pending().length;
    const back = `<button class="btn btn--outline" type="button" data-href="#/${role}">View All Notifications</button>`;
    const bar = (note, label, act, ok) => `<div class="action-bar">${back}<span class="spacer"></span>${note ? `<span class="cap muted">${esc(note)}</span>` : ''}${btn(label, act, { disabled: !ok })}</div>`;
    if (role === 'buyer') return bar(q.closed ? '' : canClose() ? '' : !q.submitted ? 'Available after Apex submits' : rejected().some(d => !d.buyer) ? 'Decide on the disagreement first' : `Accept all tasks first (${closedCount()} of ${vt.length})`, 'Close Notification', 'close-qn', canClose());
    return bar(q.closed || q.submitted ? '' : pd ? `Answer all defects first (${nd - pd} of ${nd})` : canSubmit() ? '' : `Complete all tasks first (${done} of ${vt.length})`, 'Submit Notification', 'submit-qn', canSubmit());
  }

  function detailPage(role) {
    const buyer = role === 'buyer', q = S.qn;
    return `<div class="page">${buyer ? buyerHeader() : cspHeader()}${subnav(role)}${buyer ? '' : custBar()}
      <main class="body">
        <div class="page-heading"><h1>Quality Notification #${qid()} · ${esc(q.title)}</h1>${status(qnStatus(), true)}</div>
        ${banner(role)}${facts(role)}${defectsList(role)}${attLibrary(role)}${notifComments(role)}${sections(role, ['hist'])}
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
      // The row's "+ Add task" sets the scope, so the title names it and there is no "Applies to" picker.
      title = `Add task for ${m.scope === 'N' ? 'Notification' : defName(m.scope)}`;
      body = `<div class="ctl${UI.errors.title ? ' has-error' : ''}"><label for="m-title">Title <span class="req">*</span></label><input type="text" id="m-title" data-bind="modal.title" value="${esc(m.title)}" placeholder="e.g. Audit packing density on the next 3 lots">${UI.errors.title ? '<span class="help">Add a task title.</span>' : ''}</div>
        <div class="ctl${UI.errors.type ? ' has-error' : ''}"><label for="m-type">Type <span class="req">*</span></label><select id="m-type" data-bind="modal.type2"><option value="">Select</option>${['Root Cause', 'Corrective', 'Preventive'].map(x => `<option${m.type2 === x ? ' selected' : ''}>${x}</option>`).join('')}</select>${UI.errors.type ? '<span class="help">Select a task type.</span>' : ''}</div>
        <div class="ctl${UI.errors.desc ? ' has-error' : ''}"><label for="m-desc">Description <span class="req">*</span></label><textarea id="m-desc" rows="3" data-bind="modal.desc" placeholder="Provide task details">${esc(m.desc || '')}</textarea>${UI.errors.desc ? '<span class="help">Describe the task.</span>' : ''}</div>
        <div class="ctl${UI.errors.due ? ' has-error' : ''}"><label for="m-due">Due by <span class="req">*</span></label><input type="date" id="m-due" class="date-ph" data-bind="modal.due" min="${todayISO()}" value="${esc(m.due)}" required>${UI.errors.due ? `<span class="help">${UI.errors.due === 'past' ? 'Pick today or a later date.' : 'Pick a due date.'}</span>` : ''}</div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Add task', 'add-rca-confirm');
    } else if (m.type === 'submitQN') {
      const vt = visibleTasks();
      title = 'Submit notification to Acme Motors';
      body = `<div style="color:var(--t2)">Submitting sends your response on ${qid()} to ${esc(S.qn.reviewer)}.</div>
        <div class="msum">${S.defects.map(d => { const [l, k] = defectStatus(d, 'supplier'); return `<div class="msum__row"><span class="semi">${defName(d.id)}</span><span>${esc(d.title)}</span><span class="spacer"></span>${chip(l, k)}</div>`; }).join('')}
          <div class="cap muted">${vt.length ? `${vt.length} task${vt.length > 1 ? 's' : ''} addressed — ${vt.filter(t => t.status === 'Closed').length} accepted by Acme, ${vt.filter(t => t.status === 'In Buyer Review').length} in review.` : 'No tasks — you disagreed with every defect.'}</div></div>
        <div class="ctl${UI.errors.summary ? ' has-error' : ''}"><label for="m-summary">${vt.length ? 'Resolution summary' : 'Response summary'} <span class="req">*</span></label><textarea id="m-summary" data-bind="modal.summary" placeholder="${vt.length ? 'Root cause, fix, and how recurrence is prevented…' : 'Why the defects aren’t caused by your parts or process…'}">${esc(m.summary)}</textarea><span class="help">${UI.errors.summary ? 'Add a short summary (at least 10 characters).' : 'Shown to Acme Motors on the notification.'}</span></div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Submit Notification', 'submit-qn-confirm');
    } else if (m.type === 'rejectDefect') {
      // Disagree popup (mockup): Reason Code + Description, both required.
      const d = defect(m.id);
      title = `Disagree ${defName(d.id)}`;
      body = `<div class="ctl${UI.errors.reason ? ' has-error' : ''}"><label for="m-reason">Reason Code <span class="req">*</span></label><select id="m-reason" data-bind="modal.reason"><option value="">Select</option>${REJECT_REASONS.map(r => `<option${r === m.reason ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>${UI.errors.reason ? '<span class="help">Select a reason code.</span>' : ''}</div>
        <div class="ctl${UI.errors.note ? ' has-error' : ''}"><label for="m-note">Description <span class="req">*</span></label><textarea id="m-note" data-bind="modal.note" placeholder="Provide disagreement details">${esc(m.note)}</textarea>${UI.errors.note ? '<span class="help">Add a description.</span>' : ''}</div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Disagree', 'reject-defect-confirm', { kind: 'critical' });
    } else if (m.type === 'disputeDefect') {
      const d = defect(m.id);
      title = `Dispute the disagreement on ${defName(d.id)}`;
      body = `<div style="color:var(--t2)">Apex disagreed — <span class="semi">${esc(d.reason)}</span>: “${esc(d.note)}” Disputing sends ${defName(d.id)} back to Apex to agree or disagree again.</div>
        <div class="ctl${UI.errors.note ? ' has-error' : ''}"><label for="m-note">Your comment <span class="req">*</span></label><textarea id="m-note" data-bind="modal.note" placeholder="Why you don’t agree, and what evidence you need…">${esc(m.note)}</textarea><span class="help">${UI.errors.note ? 'Add a comment (at least 10 characters).' : 'Apex sees this as the reason.'}</span></div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn('Send dispute', 'dispute-defect-confirm');
    } else if (m.type === 'deleteLib') {
      title = m.kind === 'url' ? 'Remove link?' : 'Delete attachment?';
      body = `<div style="color:var(--t2)"><span class="strong" style="color:var(--t1)">${esc(m.name)}</span> will be removed from ${qid()} for both Acme Motors and Apex. This can’t be undone.</div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn(m.kind === 'url' ? 'Remove' : 'Delete', 'lib-delete-confirm', { kind: 'critical' });
    } else if (m.type === 'deleteFile') {
      title = m.kind === 'url' ? 'Remove link?' : 'Delete attachment?';
      body = `<div style="color:var(--t2)"><span class="strong" style="color:var(--t1)">${esc(m.name)}</span> will be removed from ${tn(task(m.id))}. ${roleNow() === 'buyer' ? 'Apex' : 'Acme Motors'} will no longer see it. This can’t be undone.</div>`;
      foot = btn('Cancel', 'modal-cancel', { kind: 'outline' }) + btn(m.kind === 'url' ? 'Remove' : 'Delete', 'delete-file-confirm', { kind: 'critical' });
    } else {
      title = `Close ${qid()}`;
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
  function route() { const [path, qs] = location.hash.replace(/^#\/?/, '').split('?'); const p = path.split('/'); return { role: p[0] || 'supplier', id: p[1], v: new URLSearchParams(qs || '').get('v') }; }
  function defaultsFor(role) {
    // Open the task that needs this side's attention, as frames 02b / 05b show.
    // Nothing opens on arrival; the banner links to the task that needs this side's attention.
    UI.open = {}; UI.editing = null; UI.draft = null; UI.errors = {}; UI.sections = { summary: true }; UI.drawer = null; UI.expanded = undefined; // Notification row starts expanded
  }
  let lastRoute = '';
  function render() {
    const r = route();
    if (!['buyer', 'supplier'].includes(r.role)) { location.hash = '#/supplier'; return; }
    if (r.id) { const n = r.id.replace(/^QN-/, ''); if (!ALL[n] || n === 'v') { location.hash = '#/' + r.role; return; } S = ALL[n]; }
    const key = r.role + '/' + (r.id || '');
    if (key !== lastRoute) { if (r.id) { defaultsFor(r.role); UI.listBanner = null; } lastRoute = key; }
    const focus = document.activeElement && document.activeElement.id, caret = focus && document.activeElement.selectionStart;
    const prevBody = document.querySelector('.qn-drawer .drawer__body');
    UI.drawerShown = prevBody ? UI.drawer : null; const prevScroll = prevBody ? prevBody.scrollTop : 0;
    app.innerHTML = (r.id ? detailPage(r.role) : listPage(r.role, r.v)) + modal() + viewAs(r.role);
    const nextBody = document.querySelector('.qn-drawer.is-static .drawer__body'); if (nextBody) nextBody.scrollTop = prevScroll;
    // While a drawer or modal is open the page behind it doesn't scroll.
    document.documentElement.classList.toggle('scroll-locked', !!(r.id && (UI.drawer || UI.modal)));
    document.title = `${r.id ? qid() + ' · ' : ''}Defect Notifications (${r.role === 'buyer' ? 'Buyer' : 'Supplier'}) — Defect response, simple`;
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
    const t = task(tid), me = actor(roleNow()); if (!t || !canManageFiles(t) || !picked.length) return;
    UI.attOpen[tid] = true;
    const ext = n => (n.match(/\.[^.]+$/) || [''])[0].toLowerCase();
    const badFormat = picked.filter(f => !FORMATS.includes(ext(f.name))), tooBig = picked.filter(f => FORMATS.includes(ext(f.name)) && f.size > MAX_SIZE);
    const ok = picked.filter(f => !badFormat.includes(f) && !tooBig.includes(f));
    UI.fileErr[tid] = [badFormat.length ? `Format not permitted: ${badFormat.map(f => f.name).join(', ')}` : '', tooBig.length ? `Larger than 25 MB: ${tooBig.map(f => f.name).join(', ')}` : ''].filter(Boolean).join(' · ') || null;
    const added = ok.map(f => { const rec = { kind: 'file', name: f.name, size: fmtSize(f.size), by: me.name, org: me.org, at: '', status: 'uploading', pct: 0 }; t.files.push(rec); return rec; });
    render();
    added.forEach((rec, n) => {
      let pct = 0;
      const step = () => {
        pct = Math.min(100, pct + 20 + Math.round(Math.random() * 15)); rec.pct = pct;
        if (pct < 100) { render(); setTimeout(step, 140 + n * 40); return; }
        rec.status = 'done'; delete rec.pct; rec.at = log(me.log, `Uploaded attachment ${rec.name} to ${tn(t)}`, tid).slice(0, 10);
        if (added.every(r => r.status === 'done')) { commit(); toast(added.length > 1 ? `${added.length} files uploaded to ${tn(t)}.` : `${rec.name} uploaded to ${tn(t)}.`); } else render();
      };
      setTimeout(step, 120);
    });
  }
  function validUrl(v) { try { const u = new URL(v); return /^https?:$/.test(u.protocol) && /^[^.]+(\.[^.]+)*\.[a-z]{2,}$/i.test(u.hostname); } catch (e) { return false; } }
  // Reads the buyer's My Response for a task; flags the box if it's empty, otherwise records it and returns the text.
  function takeBuyerReply(t, outcome) {
    const text = ((UI.breply || {})[t.id] || '').trim();
    if (!text) { UI.errors['b-resp-' + t.id] = outcome === 'Accepted' ? 'Add your response before accepting.' : 'Add your response — it becomes the reason the supplier sees.'; render(); document.getElementById('b-resp')?.focus(); return null; }
    delete UI.errors['b-resp-' + t.id]; UI.breply[t.id] = '';
    (t.buyerReplies || (t.buyerReplies = [])).push({ who: S.qn.reviewer, text, outcome, at: tick() });
    return text;
  }
  function dcAtt(id) { UI.dcAtt = UI.dcAtt || {}; return UI.dcAtt[id] || (UI.dcAtt[id] = { files: [], urls: [] }); }
  function postComment(id, role) { const text = (UI.reply[id] || '').trim(); if (!text) return null; S.thread.push({ kind: 'msg', who: ME[role].name, org: ME[role].org, scope: id, text, at: day(tick()) }); UI.reply[id] = ''; return text; }

  const A = {
    toast: d => toast(d.msg),
    reset() { localStorage.removeItem(KEY); ALL = seedAll(); S = ALL['1042']; UI = freshUI(); lastRoute = ''; save(); go('#/supplier'); toast('Demo reset to its starting state.'); },
    'lib-tab': d => { UI.libTab = d.k; UI.libSel = null; UI.libUrl = false; render(); },
    'lib-select': d => { UI.libSel = UI.libSel === d.k ? null : d.k; render(); },
    'lib-url': () => { UI.libUrl = !UI.libUrl; UI.libUrlErr = null; render(); if (UI.libUrl) document.getElementById('lib-url')?.focus(); },
    'lib-add-url'() {
      const role = route().role, raw = (UI.libUrlVal || '').trim(), v = raw && !/^https?:\/\//i.test(raw) ? 'https://' + raw : raw;
      if (!raw) { UI.libUrlErr = 'Enter a URL.'; render(); return; }
      if (!validUrl(v)) { UI.libUrlErr = 'Invalid URL'; render(); return; }
      if (S.headerFiles.some(f => f.kind === 'url' && f.url === v)) { UI.libUrlErr = 'This link is already attached.'; render(); return; }
      const at = log(role === 'buyer' ? S.qn.reviewer : 'J. Ortiz (Apex)', `Added link ${v} to the notification`, 'N');
      S.headerFiles.push({ kind: 'url', name: v.replace(/^https?:\/\//, ''), url: v, by: ME[role].name, org: ME[role].org, at: date(at) });
      UI.libUrl = false; UI.libUrlVal = ''; UI.libUrlErr = null; UI.libSel = 'h:' + (S.headerFiles.length - 1); commit(); toast('Link added to the notification.');
    },
    'lib-delete': d => { const f = libFile(d.k); if (!f) return; UI.modal = { type: 'deleteLib', k: d.k, name: f.name, kind: f.kind }; render(); },
    'lib-delete-confirm'() {
      const { k, name, kind } = UI.modal, p = k.split(':'), role = route().role;
      if (p[0] === 'h') S.headerFiles.splice(Number(p[1]), 1);
      else if (p[0] === 't') task(p[1]).files.splice(Number(p[2]), 1);
      else { const d = defect(p[1]); const i = Number(p[2]) - d.evidence.length; if (i >= 0) d.files.splice(i, 1); }
      log(role === 'buyer' ? S.qn.reviewer : 'J. Ortiz (Apex)', `${kind === 'url' ? 'Removed link' : 'Deleted attachment'} ${name}`, 'N');
      if (UI.libSel === k) UI.libSel = null; UI.modal = null; commit(); toast(`${name} ${kind === 'url' ? 'removed' : 'deleted'}.`);
    },
    'open-qn': d => BUILT.includes(d.id) ? go(`#/${route().role}/QN-${d.id}`) : toast('Only 1042, 1031 and 1028 are built in this prototype.'),
    'open-task'(d) {
      const t = task(d.id); if (!t) return;
      UI.expanded = t.scope; UI.drawer = t.id; UI.errors = {}; UI.sessionCmt = {};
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
    'resp-toggle'(d) { UI.respClosed = UI.respClosed || {}; UI.respClosed[d.id] = !UI.respClosed[d.id]; render(); },
    'dc-toggle'(d) { UI.dcClosed = UI.dcClosed || {}; UI.dcClosed[d.id] = !UI.dcClosed[d.id]; render(); },
    'dc-mute'(d) { S.muted = S.muted || {}; S.muted[d.id] = !S.muted[d.id]; commit(); toast(S.muted[d.id] ? 'Comments muted — you won’t get notifications for this thread.' : 'Comments unmuted.'); },
    'dc-file'(d) { document.getElementById('dcf-' + d.id)?.click(); },
    'dc-url'(d) { UI.dcUrl = UI.dcUrl || {}; UI.dcUrl[d.id] = !UI.dcUrl[d.id]; render(); if (UI.dcUrl[d.id]) document.getElementById('dcu-' + d.id)?.focus(); },
    'dc-url-add'(d) { const v = (UI.dcUrlVal?.[d.id] || '').trim(); if (!/^https?:\/\/\S+\.\S+/.test(v)) { toast('Enter a full link, e.g. https://example.com'); return; }
      const a = dcAtt(d.id); a.urls.push(v.replace(/^https?:\/\//, '')); UI.dcUrlVal[d.id] = ''; UI.dcUrl[d.id] = false; render(); },
    'dc-rm-file'(d) { const [id, i] = d.i.split('|'); dcAtt(id).files.splice(+i, 1); render(); },
    'dc-rm-url'(d) { const [id, i] = d.i.split('|'); dcAtt(id).urls.splice(+i, 1); render(); },
    'dc-post'(d) { const role = route().role, text = (UI.reply[d.id] || '').trim(); if (!text) return; const a = dcAtt(d.id);
      S.thread.push({ kind: 'msg', who: ME[role].name, org: ME[role].org, scope: d.id, text, files: a.files.slice(), urls: a.urls.slice(), at: day(tick()) });
      UI.reply[d.id] = ''; UI.dcAtt[d.id] = { files: [], urls: [] }; (UI.sessionCmt || (UI.sessionCmt = {}))[d.id] = text; delete UI.errors['reply-' + d.id]; const at = (text.match(/@[A-Za-z][\w.]*/g) || []);
      commit(); toast(at.length ? `Comment added — ${at.join(', ')} notified.` : 'Comment added.'); },
    comment(d) { const r = route().role, text = postComment(d.id, r); if (text) (UI.sessionCmt || (UI.sessionCmt = {}))[d.id] = text; if (!text) { UI.errors['reply-' + d.id] = 'Type a comment first.'; render(); return; } delete UI.errors['reply-' + d.id]; commit(); toast('Comment added.'); },
    // buyer
    accept(d) {
      const t = task(d.id), reply = takeBuyerReply(t, 'Accepted'); if (!reply) return;
      t.status = 'Closed'; if (t.versions[0]) t.versions[0].outcome = 'Accepted by ' + S.qn.reviewer;
      log(S.qn.reviewer, `Accepted ${tn(t)} · ${t.type}`, t.id);
      UI.drawer = null; commit(); toast(`${tn(t)} accepted.${canClose() ? ' Ready to close.' : ''}`);
    },
    'send-back'(d) {
      // The reason is what's in the reply box, or else the comment the buyer already posted while this drawer was open.
      const t = task(d.id), reason = takeBuyerReply(t, 'Sent back'); if (!reason) return;
      t.status = 'Action Required'; t.sentBack = reason; S.qn.submitted = false; if (t.versions[0]) t.versions[0].outcome = `Sent back by ${S.qn.reviewer}: “${reason}”`;
      log(S.qn.reviewer, `Sent back ${tn(t)} · ${t.type}`, t.id);
      UI.drawer = null; commit(); toast(`${tn(t)} sent back to Apex Exhaust Systems.`);
    },
    'close-qn': () => { UI.errors = {}; UI.modal = { type: 'closeQN', reason: '' }; render(); },
    'close-qn-confirm'() {
      if (!UI.modal.reason) { UI.errors = { reason: true }; render(); return; }
      S.qn.closed = true; S.qn.resolutionReason = UI.modal.reason; S.qn.closedAt = log(S.qn.reviewer, `Closed ${qid()} — ${UI.modal.reason}`, 'N');
      S.history.push({ who: 'System', text: 'Sent closure and task results to ERP (API callout)', at: S.qn.closedAt });
      UI.modal = null; commit(); toast(`${qid()} closed.`);
    },
    // supplier
    'edit-task': d => A['open-task'](d),
    'cancel-edit': () => A['close-drawer'](),
    'save-draft'() {
      const t = task(UI.editing); apply(t);
      if (t.status === 'Open') { t.status = 'In Progress'; log('J. Ortiz (Apex)', `Started ${tn(t)} · ${t.type}`, t.id); } else tick();
      // Saving closes the drawer; reopening the task picks the draft back up.
      UI.drawer = null; UI.editing = null; UI.draft = null; commit(); toast(`Draft saved for ${tn(t)} — not visible to Acme Motors until you submit.`);
    },
    'submit-task'() {
      const t = task(UI.editing), d = UI.draft, e = {};
      if (!d.analysis.trim()) e.analysis = true; // any response is enough
      UI.errors = e; if (Object.keys(e).length) { render(); toast('Complete the required fields.'); return; }
      apply(t); postComment(t.id, 'supplier');
      const resub = t.status === 'Action Required', v = 'v' + (t.versions.length + 1);
      t.status = 'In Buyer Review'; t.sentBack = null;
      const at = log('J. Ortiz (Apex)', `${resub ? 'Resubmitted' : 'Submitted'} ${tn(t)} · ${t.type} (${v})`, t.id);
      t.versions.unshift({ v, at, note: resub ? 'Resubmitted after send-back.' : 'First submission.', outcome: null });
      UI.editing = null; UI.draft = null; UI.drawer = null; commit(); toast(`${tn(t)} submitted to Acme Motors for review.`);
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
      if (!canManageFiles(t)) return; const me = actor(roleNow());
      const at = log(me.log, `Added link ${v} to ${tn(t)}`, t.id);
      t.files.push({ kind: 'url', name: v.replace(/^https?:\/\//, ''), url: v, by: me.name, org: me.org, at: at.slice(0, 10), status: 'done' });
      UI.url[d.id] = ''; UI.urlErr[d.id] = null; UI.attOpen[d.id] = true; commit(); toast(`Link added to ${tn(t)}.`);
    },
    'delete-file': d => { const f = task(d.id).files[Number(d.i)]; UI.modal = { type: 'deleteFile', id: d.id, i: Number(d.i), name: f.name, kind: f.kind }; render(); },
    'delete-file-confirm'() {
      const { id, i, name, kind } = UI.modal, t = task(id);
      if (t.files[i] && t.files[i].name === name) t.files.splice(i, 1);
      log(actor(roleNow()).log, `${kind === 'url' ? 'Removed link' : 'Deleted attachment'} ${name} from ${tn(t)}`, id);
      UI.modal = null; commit(); toast(`${name} ${kind === 'url' ? 'removed' : 'deleted'}.`);
    },
    'add-rca': d => { UI.errors = {}; // Due by starts empty (MM/DD/YYYY placeholder); past days can't be picked.
      UI.modal = { type: 'addTask', scope: d.scope || (accepted()[0] || { id: 'N' }).id, title: '', type2: '', desc: '', due: '' }; render(); document.getElementById('m-title')?.focus(); },
    'add-rca-confirm'() {
      const m = UI.modal, e = {}; if (!m.title.trim()) e.title = true; if (!m.type2) e.type = true; if (!(m.desc || '').trim()) e.desc = true; if (!m.due) e.due = true; else if (m.due < todayISO()) e.due = 'past'; // the calendar blocks past days; typed dates are checked here
      if (Object.keys(e).length) { UI.errors = e; render(); return; }
      const [yy, mm, dd] = m.due.split('-');
      const id = 'T' + (Math.max(...S.tasks.map(t => Number(t.id.slice(1)))) + 1);
      S.tasks.push({ id, type: m.type2, scope: m.scope, title: m.title.trim(), desc: m.desc.trim(), addedByBuyer: true, assignee: 'J. Ortiz (Apex)', due: `${mm}/${dd}/${yy}`, status: 'Open', code: null, analysis: '', files: [], versions: [] });
      log(S.qn.reviewer, `Added ${tn(task(id))} · ${m.type2} on ${m.scope === 'N' ? 'the notification' : defName(m.scope)}`, id);
      // A new task goes to Apex; if the notification was already submitted it comes back to them.
      const reopened = S.qn.submitted; if (reopened) S.qn.submitted = false;
      UI.modal = null; commit(); toast(`${tn(task(id))} added for Apex${reopened ? ' — the notification is back with them to complete it' : ''}.`);
    },
    // Submit Notification sends it straight away (no confirmation popup) and returns the supplier to the list,
    // where a green banner confirms it. The banner clears once they open a notification.
    'submit-qn': () => { if (!canSubmit()) return; UI.errors = {};
      S.qn.submitted = true; S.qn.submittedAt = log('J. Ortiz (Apex)', `Submitted ${qid()} for final review`, 'N');
      UI.listBanner = { role: route().role, id: qid() }; commit(); go('#/' + route().role); },
    'submit-qn-confirm'() {
      const m = UI.modal; if (m.summary.trim().length < 10) { UI.errors = { summary: true }; render(); return; }
      S.qn.submitted = true; S.qn.resolutionSummary = m.summary.trim(); S.qn.submittedAt = log('J. Ortiz (Apex)', `Submitted ${qid()} for final review`, 'N');
      UI.modal = null; commit(); toast(`${qid()} submitted to Acme Motors.`);
    },
    // defect responses (supplier) and decisions on rejections (buyer)
    'toggle-parent'(d) { const cur = UI.expanded === undefined ? 'N' : UI.expanded; UI.expanded = cur === d.k ? null : d.k; render(); },
    'list-more'() { UI.listMore = !UI.listMore; render(); },
    'list-menu'(d) { UI.listMore = false; render(); toast(`${d.k} is out of scope for this prototype.`); },
    'tasks-more'() { UI.tasksMore = !UI.tasksMore; render(); },
    'tasks-menu'(d) { UI.tasksMore = false; render(); toast(`${d.k} is out of scope for this prototype.`); },
    'open-notif'() { UI.drawer = 'N'; UI.editing = null; UI.draft = null; UI.errors = {}; render(); },
    'open-defect'(d) { UI.drawer = d.id; UI.editing = null; UI.draft = null; UI.errors = {}; render(); },
    'goto-defect'(d) { const el = document.getElementById('defect-' + d.id); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
    'accept-defect'(d) {
      const x = defect(d.id); UI.expanded = x.id; Object.assign(x, { response: 'accepted', reason: '', note: '', files: [], dispute: '', buyer: null });
      x.respondedAt = date(log('J. Ortiz (Apex)', `Agreed with ${defName(x.id)} · ${x.title}`, x.id));
      if (UI.drawer === x.id) UI.drawer = null; commit(); toast(`Agreed with ${defName(x.id)} — ${S.tasks.filter(t => t.scope === x.id).length} task${S.tasks.filter(t => t.scope === x.id).length === 1 ? '' : 's'} opened.`);
    },
    'reject-defect': d => { UI.errors = {}; UI.modal = { type: 'rejectDefect', id: d.id, reason: '', note: '', files: [] }; render(); },
    'reject-defect-confirm'() {
      const m = UI.modal, e = {}; if (!m.reason) e.reason = true; if (!m.note.trim()) e.note = true; // Description just needs some text
      UI.errors = e; if (Object.keys(e).length) { render(); return; }
      const x = defect(m.id); Object.assign(x, { response: 'rejected', reason: m.reason, note: m.note.trim(), files: m.files.slice(), dispute: '', buyer: null });
      x.respondedAt = date(log('J. Ortiz (Apex)', `Disagreed with ${defName(x.id)} — ${m.reason}`, x.id));
      UI.modal = null; if (UI.drawer === x.id) UI.drawer = null; commit(); toast(`Disagreed with ${defName(x.id)}.`);
    },
    'change-response'(d) { const x = defect(d.id); UI.drawer = null; x.response = 'pending'; x.respondedAt = null; log('J. Ortiz (Apex)', `Reopened the response on ${defName(x.id)}`, x.id); commit(); toast(`${defName(x.id)} reopened — agree or disagree again.`); },
    'accept-rejection'(d) { const x = defect(d.id); x.buyer = 'accepted'; x.buyerAt = date(log(S.qn.reviewer, `Accepted the disagreement on ${defName(x.id)}`, x.id)); if (UI.drawer === x.id) UI.drawer = null; commit(); toast(`Disagreement accepted — ${defName(x.id)} closed with no tasks.`); },
    'dispute-defect': d => { UI.errors = {}; UI.modal = { type: 'disputeDefect', id: d.id, note: '' }; render(); document.getElementById('m-note')?.focus(); },
    'dispute-defect-confirm'() {
      const m = UI.modal; if (m.note.trim().length < 10) { UI.errors = { note: true }; render(); return; }
      const x = defect(m.id); Object.assign(x, { response: 'pending', dispute: m.note.trim(), buyer: null, respondedAt: null }); S.qn.submitted = false;
      log(S.qn.reviewer, `Disputed the disagreement on ${defName(x.id)}`, x.id);
      UI.modal = null; if (UI.drawer === x.id) UI.drawer = null; commit(); toast(`Dispute sent — ${defName(x.id)} is back with Apex.`);
    },
    'modal-cancel': () => { UI.modal = null; UI.errors = {}; render(); }
  };

  // Clicking anywhere in a date field opens its calendar (not just the calendar icon).
  document.addEventListener('click', ev => { const el = ev.target.closest && ev.target.closest('input[type="date"]'); if (el && el.showPicker) { try { el.showPicker(); } catch (e) {} } });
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
    if (el.dataset.bindReply) { UI.reply[el.dataset.bindReply] = el.value; if (el.dataset.dc) { const b = document.getElementById('dcb-' + el.dataset.dc); if (b) b.disabled = !el.value.trim(); } return; }
    if (el.dataset.bindBreply) { (UI.breply || (UI.breply = {}))[el.dataset.bindBreply] = el.value; if (UI.errors['b-resp-' + el.dataset.bindBreply]) { delete UI.errors['b-resp-' + el.dataset.bindBreply]; el.closest('.ctl')?.classList.remove('has-error'); el.parentNode.querySelector('.help')?.remove(); } return; }
    if (el.dataset.dcUrlval) { (UI.dcUrlVal || (UI.dcUrlVal = {}))[el.dataset.dcUrlval] = el.value; return; }
    if (el.dataset.bindUrl) { UI.url[el.dataset.bindUrl] = el.value; if (UI.urlErr[el.dataset.bindUrl]) { UI.urlErr[el.dataset.bindUrl] = null; render(); } return; }
    const b = el.dataset.bind; if (!b || el.tagName === 'SELECT') return;
    setPath(b, el.value); if (b.startsWith('q.')) render();
  });
  document.addEventListener('change', ev => {
    if (ev.target.dataset && ev.target.dataset.customer) { const sel = ev.target; if (sel.value !== 'Acme Motors') { toast(`Only Acme Motors is built in this prototype — ${sel.value} is out of scope.`); sel.value = 'Acme Motors'; } return; }
    const el = ev.target;
    if (el.dataset.upload) { uploadFiles(el.dataset.upload, [...el.files]); return; }
    if (el.dataset.dcFiles) { dcAtt(el.dataset.dcFiles).files.push(...[...el.files].map(f => f.name)); render(); return; }
    if (el.dataset.libUpload) { const role = route().role, picked = [...el.files]; if (!picked.length) return;
      picked.forEach(f => { const at = log(role === 'buyer' ? S.qn.reviewer : 'J. Ortiz (Apex)', `Uploaded attachment ${f.name} to the notification`, 'N'); S.headerFiles.push({ kind: 'file', name: f.name, size: fmtSize(f.size), by: ME[role].name, org: ME[role].org, at: date(at) }); });
      UI.libTab = 'header'; UI.libSel = 'h:' + (S.headerFiles.length - 1); commit(); toast(picked.length > 1 ? `${picked.length} files added to the notification.` : `${picked[0].name} added to the notification.`); return; }
    if (el.dataset.modalFiles && UI.modal) { UI.modal.files.push(...[...el.files].map(f => f.name)); render(); return; }
    if (el.dataset.actChange === 'view') { const r = route(); go(`#/${r.role}?v=${el.value}`); return; }
    const b = el.dataset.bind; if (!b || el.tagName !== 'SELECT') return;
    setPath(b, el.value); if (b === 'draft.group') { UI.draft.code = ''; UI.errors.group = false; } if (b === 'draft.code') UI.errors.code = false; render();
  });
  // Dropzone (CuiFileUploadField enableDragAndDrop)
  document.addEventListener('dragover', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (!z) return; ev.preventDefault(); if (UI.dragOver !== z.dataset.drop) { UI.dragOver = z.dataset.drop; z.classList.add('is-hover'); } });
  document.addEventListener('dragleave', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (z && !z.contains(ev.relatedTarget)) { UI.dragOver = null; z.classList.remove('is-hover'); } });
  document.addEventListener('drop', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (!z) return; ev.preventDefault(); UI.dragOver = null; uploadFiles(z.dataset.drop, [...ev.dataTransfer.files]); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'lib-url') { ev.preventDefault(); A['lib-add-url'](); return; } if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.bindUrl) { ev.preventDefault(); A['add-url']({ id: ev.target.dataset.bindUrl }); return; } });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { if (UI.modal) A['modal-cancel'](); else if (UI.drawer) A['close-drawer'](); } });
  window.addEventListener('hashchange', render);
  window.addEventListener('storage', e => { if (e.key === KEY) { ALL = load(); S = ALL[(route().id || 'QN-1042').replace(/^QN-/, '')] || ALL['1042']; render(); } });
  render();
})();
