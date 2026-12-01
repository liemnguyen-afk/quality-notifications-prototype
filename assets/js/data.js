/* Seed data for the Quality Notifications prototype.
   QN-1042 is the live notification; its starting state matches Figma frames 02 and 05:
   T1 Closed · T2 In Buyer Review (v2) · T3 In Progress · T4 Open · T5 Action Required. */

window.QN_CATALOG = {
  'Root Cause': {
    'MACHINE': ['M-01 Spindle wear', 'M-04 Packing-density fixture wear', 'M-07 Die misalignment'],
    'ASSEMBLY UNIT': ['A-03 Missing fastener', 'A-12 Crimp gap out of tolerance'],
    'OPERATOR': ['O-02 Work instruction not followed', 'O-05 Training gap'],
    'MATERIAL': ['MT-01 Incoming material out of spec', 'MT-04 Packing fibre lot variation']
  },
  'Corrective': {
    'CORRECTIVE MEASURE': ['CM-01 Rework affected stock', 'CM-02 Repair or replace tooling', 'CM-04 Update work instruction']
  },
  'Preventive': {
    'PREVENTIVE ACTION': ['PA-01 Add in-process check', 'PA-03 Update control plan', 'PA-05 Error-proof fixture']
  }
};

window.QN_RESOLUTION_REASONS = [
  'Supplier corrective action verified',
  'Material reworked and accepted',
  'Material returned to supplier',
  'Accepted under deviation',
  'No defect found'
];

window.QN_SEED = {
  clock: '10/29/2026 9:00 AM',
  qn: {
    id: 'QN-1042', erp: '200001042',
    title: 'Tailpipe sound level above spec',
    customer: 'Acme Motors', supplier: 'Apex Exhaust Systems', site: 'Toledo, OH',
    category: 'Supplier', requestedBy: 'Mark Chen', reviewer: 'Dana Lee', contactEmail: 'dana.lee@acmemotors.com',
    discovery: '10/20/2026', request: '10/21/2026', created: '10/21/2026', due: '11/12/2026', dueIn: 'Due in 10 days',
    decisionOwner: 'Coupa',
    description: '2 of 5 sampled units measured 97 dB(A) tailpipe sound level (SAE J1169) against a 95 dB(A) ceiling. Suspected low packing density.',
    additional: 'Remaining 38 units held at Detroit DC-02 pending root cause. Line-side stock replaced from safety stock.',
    item: { name: 'Performance Muffler XR-3', id: 'EX-4471', spn: 'APX-MF-XR3', mpn: 'XR3-409-30', warehouse: 'Detroit DC-02',
            batch: 'B-2610-17', lot: 'L-88412', complaintQty: '40 EA', returnQty: '12 EA', returnDate: '10/30/2026', rma: 'RMA-55120' },
    refs: { po: 'PO 5001 / Line 1', asn: 'ASN-77821 / Line 1', gr: 'GR-30418 / Line 1', inspection: 'QI-001', inspectedOn: '10/20/2026' },
    submitted: false, submittedAt: null, resolutionSummary: '',
    closed: false, closedAt: null, resolutionReason: ''
  },
  defects: [
    { id: 'D1', title: 'Tailpipe sound level above 95 dB(A)', detail: '2 of 5 sampled units at 97 dB(A); SAE J1169 drive-by test', qty: '2 EA', found: '10/20/2026', assigned: 'Apex Exhaust Systems', ref: 'ERP 0010 · APX-D-7781' },
    { id: 'D2', title: 'Packing material visible at outlet seam', detail: 'Fibre packing protruding 2–3 mm at the outlet crimp on 1 unit', qty: '1 EA', found: '10/20/2026', assigned: 'Apex Exhaust Systems', ref: 'ERP 0020 · —' }
  ],
  tasks: [
    { id: 'T1', type: 'Generic', scope: 'N', title: 'Containment: quarantine remaining stock', assignee: 'K. Brandt (Apex)', due: '10/24/2026',
      status: 'Closed', code: null, analysis: 'All 38 units at DC-02 quarantined and 100% sound tested; 3 more failures found and tagged for return.',
      files: ['Containment-log-DC02.xlsx'], versions: [{ v: 'v1', at: '10/23/2026', note: 'Submitted containment log.', outcome: 'Accepted by Dana Lee' }] },
    { id: 'T2', type: 'Root Cause', scope: 'D1', title: 'Identify cause of low packing density', assignee: 'J. Ortiz (Apex)', due: '11/05/2026',
      status: 'In Buyer Review', code: { group: 'MACHINE', code: 'M-04 Packing-density fixture wear' },
      analysis: 'Station 3 packing fixture wore 0.8 mm beyond tolerance after the 09/30 die change, cutting packing density to 72 g/L against an 85 g/L spec. Lower density lets shell noise through — consistent with the 97 dB(A) readings on 2 of 5 units from batch B-2610-17. All units packed on station 3 between 09/30 and 10/17 are affected (est. 410 units).',
      files: ['Fixture-calibration-ST3.pdf', 'Torque-log-B2610.xlsx', 'Density-test-photos.zip'],
      versions: [
        { v: 'v2', at: '10/28/2026', note: 'Added Fixture-calibration-ST3.pdf and Torque-log-B2610.xlsx. Analysis expanded with density measurement.', outcome: null },
        { v: 'v1', at: '10/24/2026', note: 'First submission.', outcome: 'Sent back by Dana Lee: “Please attach the fixture calibration record so we can verify the wear claim.”' }
      ] },
    { id: 'T3', type: 'Corrective', scope: 'D1', title: 'Correct packing fixture and re-qualify', assignee: 'K. Brandt (Apex)', due: '11/08/2026',
      status: 'In Progress', code: { group: 'CORRECTIVE MEASURE', code: 'CM-02 Repair or replace tooling' },
      analysis: 'Replacement fixture ordered; interim shim installed on station 3.', files: [], versions: [] },
    { id: 'T4', type: 'Preventive', scope: 'D1', title: 'Add packing-weight check to control plan', assignee: 'K. Brandt (Apex)', due: '11/10/2026',
      status: 'Open', code: null, analysis: '', files: [], versions: [] },
    { id: 'T5', type: 'Root Cause', scope: 'D2', title: 'Seam crimp gap at outlet', addedBySupplier: true, assignee: 'J. Ortiz (Apex)', due: '11/05/2026',
      status: 'Action Required', code: { group: 'ASSEMBLY UNIT', code: 'A-12 Crimp gap out of tolerance' },
      analysis: 'Crimp gap on the failed unit measured 1.9 mm against a 1.5 mm nominal.',
      sentBack: 'Show the crimp-gap measurement for the full batch, not just the failed unit.',
      files: [], versions: [{ v: 'v1', at: '10/26/2026', note: 'First submission.', outcome: 'Sent back by Dana Lee: “Show the crimp-gap measurement for the full batch, not just the failed unit.”' }] }
  ],
  thread: [
    { kind: 'msg', who: 'Mark Chen', org: 'buyer', scope: 'N', text: 'Containment confirmed — 38 units on hold at DC-02, line stock replaced.', at: '10/22' },
    { kind: 'sys', text: 'J. Ortiz submitted T2 · Root Cause (v1)', at: '10/24' },
    { kind: 'msg', who: 'Dana Lee', org: 'buyer', scope: 'T2', text: 'Please attach the fixture calibration record so we can verify the wear claim.', at: '10/25' },
    { kind: 'sys', text: 'Dana Lee sent back T2 · Root Cause', at: '10/25' },
    { kind: 'sys', text: 'Dana Lee sent back T5 · Root Cause', at: '10/27' },
    { kind: 'msg', who: 'J. Ortiz', org: 'supplier', scope: 'T2', text: 'Calibration record and torque log attached. Station 3 fixture was 0.8 mm beyond tolerance; packing density 72 g/L vs 85 g/L spec.', at: '10/28' },
    { kind: 'sys', text: 'J. Ortiz resubmitted T2 · Root Cause (v2)', at: '10/28' }
  ],
  history: [
    { who: 'System (ERP)', text: 'Created QN-1042 from inspection QI-001 via API', at: '10/21/2026 8:02 AM' },
    { who: 'System', text: 'Emailed Quality Specialists at Apex Exhaust Systems', at: '10/21/2026 8:02 AM' },
    { who: 'K. Brandt (Apex)', text: 'Submitted T1 · Generic', at: '10/23/2026 3:40 PM' },
    { who: 'Dana Lee', text: 'Accepted T1 · Generic', at: '10/24/2026 9:15 AM' },
    { who: 'J. Ortiz (Apex)', text: 'Submitted T2 · Root Cause (v1)', at: '10/24/2026 4:05 PM' },
    { who: 'Dana Lee', text: 'Sent back T2 · Root Cause', at: '10/25/2026 10:30 AM' },
    { who: 'J. Ortiz (Apex)', text: 'Added T5 · Root Cause on D2 and submitted it', at: '10/26/2026 1:12 PM' },
    { who: 'Dana Lee', text: 'Sent back T5 · Root Cause', at: '10/27/2026 11:48 AM' },
    { who: 'J. Ortiz (Apex)', text: 'Resubmitted T2 · Root Cause (v2)', at: '10/28/2026 2:20 PM' }
  ],
  files: [
    { name: 'Inspection-QI-001-report.pdf', scope: 'Notification', from: 'ERP' },
    { name: 'Sound-level-J1169-C5.pdf', scope: 'D1', from: 'ERP' },
    { name: 'Outlet-seam-photo.jpg', scope: 'D2', from: 'ERP' }
  ],
  emails: [
    { to: 'supplier', kind: 'new', at: '10/21/2026 8:02 AM' },
    { to: 'supplier', kind: 'sentback', task: 'T5', reason: 'Show the crimp-gap measurement for the full batch, not just the failed unit.', at: '10/27/2026 11:48 AM' },
    { to: 'buyer', kind: 'submitted', task: 'T2', at: '10/28/2026 2:20 PM' }
  ],
  // Static rows that fill out both lists around the live QN-1042.
  others: [
    { id: 'QN-1039', erp: '200001039', title: 'Weld porosity on inlet flange', supplier: 'Apex Exhaust Systems', customer: 'Acme Motors', item: 'Resonator RZ-2', itemId: 'EX-3310', po: '4988 / 3', defects: 1, closed: 2, total: 3, status: 'In Progress', withBuyer: true, withSupplier: false, due: '11/08/2026', health: 'Due in 6 d', reviewer: 'Dana Lee' },
    { id: 'QN-1036', erp: '200001036', title: 'Caliper bore out of tolerance', supplier: 'Northfield Castings', customer: 'Northwind Trucks', item: 'Caliper Housing CH-90', itemId: 'BR-0090', po: '4950 / 2', defects: 3, closed: 4, total: 4, status: 'In Buyer Review', withBuyer: true, withSupplier: false, due: '11/03/2026', health: 'Due in 1 d', reviewer: 'Dana Lee' },
    { id: 'QN-1031', erp: '200001031', title: 'Paint adhesion failure (cross-hatch)', supplier: 'Lumen Coatings Inc.', customer: 'Acme Motors', item: 'Mounting Bracket BK-212', itemId: 'BK-0212', po: '4902 / 1', defects: 1, closed: 0, total: 2, status: 'Open', withBuyer: false, withSupplier: true, due: '10/30/2026', health: 'Overdue 3 d', overdue: true, reviewer: 'Raj Patel' },
    { id: 'QN-1028', erp: '200001028', title: 'Gasket hardness below 70 Shore A', supplier: 'Polymer Seal Co.', customer: 'Acme Motors', item: 'Exhaust Gasket GS-58', itemId: 'GS-0058', po: '4877 / 4', defects: 2, closed: 1, total: 3, status: 'In Progress', withBuyer: false, withSupplier: true, due: '11/20/2026', health: 'Due in 18 d', reviewer: 'Raj Patel' },
    { id: 'QN-1024', erp: '200001024', title: 'Missing heat-treat certificate', supplier: 'Northfield Castings', customer: 'Northwind Trucks', item: 'Drive Shaft SH-14', itemId: 'SH-0014', po: '4860 / 1', defects: 1, closed: 1, total: 2, status: 'Action Required', withBuyer: false, withSupplier: true, due: '10/31/2026', health: 'Overdue 2 d', overdue: true, reviewer: 'Dana Lee' },
    { id: 'QN-1019', erp: '200001019', title: 'Label mismatch on carton', supplier: 'Apex Exhaust Systems', customer: 'Acme Motors', item: 'Band Clamp CL-3', itemId: 'CL-0003', po: '4801 / 2', defects: 1, closed: 2, total: 2, status: 'Closed', withBuyer: false, withSupplier: false, due: '10/15/2026', health: 'Closed 10/14', reviewer: 'Dana Lee' }
  ]
};
