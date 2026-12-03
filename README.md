# Quality Notifications

Design for Quality Collaboration › Quality (Defect) Notifications, R48–R50.

- Requirements: [Confluence 16502325249](https://coupadev.atlassian.net/wiki/spaces/PM/pages/16502325249)
- Proposal (flow, status models, UI): [PROPOSAL.md](PROPOSAL.md)
- Figma: [Quality-Notifications](https://www.figma.com/design/wVXqRMddpXSl3FXmfU0XaQ/Quality-Notifications) — page *QC Notifications* (`0:1`)

## Live prototypes (GitHub Pages)

| Prototype | Link |
|---|---|
| Defect response, simple (current, matches Figma *QC Notifications v4*) | https://liemnguyen-afk.github.io/quality-notifications-prototype/defect-simple/ |
| Defect response | https://liemnguyen-afk.github.io/quality-notifications-prototype/defect-response/ |
| Simplified | https://liemnguyen-afk.github.io/quality-notifications-prototype/simplified/ |
| Full version | https://liemnguyen-afk.github.io/quality-notifications-prototype/ |

Each prototype keeps its own state in the browser. Use **↺ Reset** in the bottom-left pill to start over.

## Simplified variant prototype — `simplified/`

A second prototype of the simplified variant on Figma page *QC Notifications* (`22:2972`). It sits next to
the first prototype rather than replacing it. Open `http://localhost:8000/simplified/` with the server below.

| Route | Frame |
|---|---|
| `#/buyer` · `?v=review` · `?v=overdue` · `?v=ar` · `?v=closed` | 01 / 01a–d · Buyer list with view tabs |
| `#/buyer/QN-1042` | 02b · Buyer detail (simplified) |
| `#/supplier` · `?v=mine` · … | 04b · Supplier list |
| `#/supplier/QN-1042` | 05b · Supplier detail (simplified) |

- **One column, tasks first.** Tasks are grouped by defect. Clicking a row opens that task in a
  **right-side drawer**, with the task's actions pinned to the drawer footer. The page banner links
  to the task that needs the current side ("Review T2", "Respond to T5"). Esc, the ✕ or clicking
  outside closes the drawer.
- **Buyer:** the drawer shows the supplier's response, attachments and the task's comments, with
  **Send back / Accept** in the footer. Send back uses the comment typed in the reply box as the
  reason, and is blocked if the box is empty. Accepting or sending back closes the drawer.
- **Supplier:** for a task still to work on, the drawer is the editor: Type → Group → Code, the
  response, attachments and comments, with **Cancel / Save draft / Submit for review** in the
  footer. In-review and closed tasks open read-only with **Close**. **+ Add Root Cause task** adds a
  task and opens it in the drawer.
- **Notification actions** sit in a sticky bottom bar: **View All Notifications**, plus Close
  Notification (buyer, enabled after the supplier submits) or Submit Notification (supplier,
  enabled once all tasks are closed).
- **Task attachments (supplier):** built as Clarity UI **CuiFileUploadField** (card variant) and
  **CuiUrlField**, matched to the 222-Clarity *File Upload*, *File-item* and *Text Field* components.
  Every task that isn't closed has a drag-and-drop zone with **Browse**, multiple files allowed. Each
  file shows *Loading file…* with progress, then *File loaded*, plus preview and delete. Accepted types
  are PDF, XLSX, XLS, CSV, DOCX, JPG, PNG and ZIP, up to 25 MB. Anything else shows the Clarity error
  alert ("Format not permitted" or "Larger than 25 MB"). **Add a link** takes a URL; https:// is added
  if missing, invalid or duplicate URLs show the field's error text, and Enter also adds it. Files and
  links save to the task straight away. The supplier can delete only what they added, after a
  confirmation step. Closed tasks and a submitted or closed notification switch to the read-only
  field. Every change is recorded in History, and the buyer sees the read-only field.
- **View tabs and the Views dropdown** filter the list. The badges are live counts. All Open
  excludes closed notifications.
- **Notification details, Attachments and History** start collapsed.
- **Shared and separate parts.** It uses the same seed data, tokens and icons as the first
  prototype (`../assets`). It keeps its own state under its own `localStorage` key, so the two never
  affect each other. The pill at the bottom left switches
  between **Supplier** and **Buyer**, and **↺ Reset** restores the start state.

### E2E mockups of the simplified prototype

Figma page *QC Notifications v2* (`139:36283`, since renamed v3) held two sections captured from this prototype as editable layers
(html_to_figma, Nunito Sans): **Buyer — E2E** (`140:2`, 11 steps: review T2 → send back / accept → review T5 →
close → Closed view) and **Supplier — E2E** (`140:3`, 13 steps: respond to sent-back T5 → attachments & link →
required-field error → Add Root Cause task → submit notification → Closed). Each frame is labelled with its step and
a note. To re-capture, run `/tmp/qn-test/capture-e2e.js` (serve the folder first).

## Defect-response variant — `defect-response/`

A third prototype (`http://localhost:8000/defect-response/`) built on the simplified one, with its own state
(`qn-proto-defect-response-v1`). The notification starts fresh, with both defects waiting for the supplier.

- **Defects card** (after Summary): what failed (characteristic, spec, measured, quantity, batch, defect code,
  description, Acme's evidence). The supplier **accepts** or **rejects** each defect. Rejecting needs a reason and
  an explanation, and evidence is optional. *Change response* is available until a task on that defect is started.
- **Tasks** show only for accepted defects. The notification-level containment task (T1) shows once any defect is
  accepted. Rejected defects show no tasks, and a note says why.
- **Submit Notification** is enabled once every defect is answered and every task shown is addressed (submitted
  or closed). If every defect is rejected, Submit is enabled straight away.
- **Buyer:** sees *Accepted by Supplier* / *Rejected by Supplier* on each defect. A rejection gets **Dispute**
  (a comment is required, and the defect goes back to the supplier, Action Required) or **Accept rejection** (the
  defect closes with no tasks). Tasks are reviewed as before. **Close Notification** is enabled once the notification
  is submitted, every rejection is decided and every task is closed.
- Figma: page *QC Notifications v3*, sections `172:2` (Supplier, 10 steps) and `172:3` (Buyer, 10 steps),
  captured with `/tmp/qn-test/capture-dr.js`.

## Defect response, simple — `defect-simple/`

A lighter version of the defect-response variant, with the same rules (`http://localhost:8000/defect-simple/`, state
`qn-proto-defect-simple-v1`). The aim is less on screen and shorter copy:
- **Page (Figma 324:236).** No breadcrumb; the heading reads "Quality Notification #1042 · title". The banner is the
  Clarity Alert (outlined, large): bold title with the description underneath.
- **Notification Details** (was Defects) shows "n of n completed" with a progress bar on the right. The first row,
  **Notification**, opens an info-only drawer (Figma 343:86068): group, code, requested by, defect quantity and UoM,
  period, additional info, completed on, part and batch number, description and header files. The old Notification
  details card is gone. Tasks are named by scope: **Task D1.2** = Defect 1, task 2; notification tasks are **Task N1.x**.
- **Three built notifications.** **1042** — the supplier agrees or disagrees with each defect, as below. **1031** —
  one defect, but no Agree / Disagree: its tasks (and the notification's containment task) are open from the start.
  **1028** — no defects, only the Notification row with three notification-level tasks (Task N1.1–N1.3). Each keeps its
  own state (`qn-proto-defect-simple-v2`); open them from the list ID links. All three sit in the buyer's
  Needs My Review until closed; on 1031 and 1028 the buyer can add tasks, review, send back and close.
- **One Defects list.** Each defect is a single row: its title, what failed in one line, and **Disagree / Agree** on the
  right. When the supplier agrees with a defect, its tasks appear indented under it. Each task row shows the task, assignee, due
  date and status, and the whole row opens the task drawer. A disagreed row shows only "Disagreed — reason". The
  Notification row has no Agree / Disagree, so its tasks (containment) are open from the start. **+ Add task** is the
  buyer's: on the Notification and on each agreed defect, until closed. Task attachments work for both sides: each
  can add files and links and delete their own (supplier until submit, buyer until closed). A task added after submit sends the
  notification back to Apex.
- **Defect details in the drawer.** Clicking a defect title opens the measured value, spec, quantity, batch, defect
  code, description, evidence and any disagreement or dispute. The decision buttons are in the drawer footer.
- **Short copy.** Banners are one line ("Agree or disagree with 2 defects"), and the sticky bar shows one short hint
  ("Answer all defects first (1 of 2)"). There are no severity chips, ERP references, progress bars or notes.
- **List (step 1 of each flow):** the same list as the simplified prototype. It opens on Needs My Review / Needs My Action
  and has blue ID and Reference links, no Views dropdown, and the columns ID · Description · Item · Supplier · Request
  Date · Status (Not Started / In-Progress / Completed) · Reference · Defect Priority · Due Date. The page background is white.
- Figma: page *QC Notifications v4* (`237:55666`), Supplier and Buyer sections with 12 steps each. The flow script is
  `tools/flow-ds.js`; `tools/compare-ds.js` replays it and dumps each step's text so it can be compared with Figma.

## Clickable prototype (full version)

Static HTML/CSS/JS with no build step. Serve the folder and open it:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

One page (`index.html`) with hash routes, one per Figma frame:

| Route | Frame |
|---|---|
| `#/buyer` | 01 · Buyer list |
| `#/buyer/QN-1042` | 02 · Buyer detail |
| `#/buyer/QN-1042/T2` | 03 · Task review drawer (any task id) |
| `#/supplier` | 04 · Supplier list |
| `#/supplier/QN-1042` | 05 · Supplier detail (the task editor opens inline) |
| `#/email` | 06 · Every email the notification has sent, newest first |

The **View as** pill (bottom-left) switches between Email, Supplier and Buyer. **↺ Reset** restores
the starting state. Neither is part of the Figma design.

**The whole flow runs, and the status model in PROPOSAL.md §3 drives it.** State is kept in
`localStorage`, so what one side does shows up on the other side (and in another tab):

1. **Buyer** opens QN-1042 → **Review T2** → *Send back* (a reason is required; it's posted to the
   T2 thread) or *Accept* (T2 → Closed).
2. **Supplier** responds to T5 (*Respond*), starts T4 (*Start*) and finishes T3 (*Edit*). The editor
   has a Type → Group → Code picker filtered by the catalog in `data.js`, the response text, and
   file attachments. *Save draft* moves Open → In Progress. *Submit for review* checks the required
   fields and moves the task to In Buyer Review, recording a new version (v2, v3…).
3. **+ Add Root Cause task** (supplier) adds T6 to the notification or a defect and opens its editor.
4. When every task is Closed, the supplier's **Submit Notification** is enabled. It asks for a
   resolution summary and moves the QN to In Buyer Review.
5. The buyer's **Close Notification** (enabled only after that) requires a resolution reason. It
   closes the QN and logs the ERP callout.

Things that update on every action:
- The QN status (worked out from the tasks), "Action with", the page banner for each side, and both lists.
- The Collaboration thread. Scope chips filter it, and new comments are posted to the selected scope.
- History, and the email inbox (one email per event, per the proposal's event table).
- A demo clock, which moves forward 7 minutes per action.

Other details:
- **Inspections** in the sub-nav and **QI-001 · Open inspection** link to the published Quality
  Inspection prototype.
- The **Reviewer** field is editable on the buyer side.
- `Esc` closes a modal, then the drawer, then the editor.
- Anything outside this flow (other notifications, POs, global nav) shows a toast instead.

## Figma frames

| Frame | Node | What it shows |
|---|---|---|
| 00 · Overview | `14:3135` | Swimlanes (ERP / Coupa buyer / CSP), task + QN status models, open questions |
| 01 · Buyer — Defect Notifications | `6:6971` | Quality › Defect Notifications list, saved views, status + "Action with" + due health |
| 02 · Buyer — QN-1042 | `8:1165` | Summary, Item & References (links to QI-001), Defects, Tasks by scope, Collaboration panel, action bar |
| 03 · Buyer — Review task T2 | `9:1448` | Task review drawer: catalog code path, analysis, v1/v2 history, attachments, Send back / Accept |
| 03b · Buyer — Send back T2 | `9:2088` | Same drawer with the required reason field |
| 04 · Supplier (CSP) — list | `11:2030` | "Needs my action" view, customer column |
| 05 · Supplier (CSP) — QN-1042 | `12:2725` | Sent-back banner, inline T5 editor (Type → Group → Code, analysis, files), Add Root Cause task, Submit Notification |
| 06 · Email | `14:2889` | New-QN and sent-back emails + event → recipient → headline table |
| ⚙︎ Local components | `6:6855` | `QN List / Row` (`6:6857`), `QN Detail / Task Row` (`8:1025`), `CSP / Header` (`11:1960`) |

## Build notes

- Clarity 2 (`222-Clarity Ai-DLS-C2L`) components, Nunito Sans text styles, `200-Tokens` Core variables.
- Coupa buyer header is the `Header` component from R43 Supplier 360. The CSP header is a local
  stand-in because the one in *187 Quality Collaboration* is file-local.
- Stated gaps: the drawer shadow colour is a literal (only its blur is tokenized), and there's no
  `Secondary Nav Bar` text API, so the sub-tabs are hand-built from tokens.
