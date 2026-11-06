# BIDGUARD — DESIGN SYSTEM & PRODUCT INTERFACE SPECIFICATION

**Document:** `DESIGN.md`  
**Product:** BIDGUARD — Tender Compliance & Evidence Intelligence Platform  
**Design direction:** Evidence Ledger  
**Version:** 1.0  
**Status:** Approved design direction; implementation specification  
**Primary platform:** Desktop-first, offline-first web application  
**Audience:** Indian MSMEs, tender consultants, bid analysts and compliance reviewers

---

## 0. Instruction to the implementation agent

Use this document as the design source of truth when redesigning BIDGUARD's existing user interface.

The approved direction is **Evidence Ledger: a precision document-review and compliance workbench**. The experience should feel calm, exact, credible and professionally crafted. It should look like software used by a serious tender consultant or compliance analyst—not a generic AI-generated SaaS dashboard.

### Your assignment

Redesign the entire existing BIDGUARD interface so that all implemented modules share one coherent visual language and interaction model. Audit the current application first, then update the design system, application shell, reusable components and every existing screen.

This is a UI/UX redesign of an existing product. It is **not** permission to rewrite working business logic or replace the application's architecture.

### Non-negotiable preservation requirements

Preserve the existing:

- React, TypeScript, Vite and Tailwind CSS v4 stack.
- Existing router and all working routes.
- Dexie.js / IndexedDB database, schema, migrations and repositories.
- Existing domain models and persisted field names.
- PDF.js, Mammoth.js and SheetJS document-processing services.
- Requirement extraction and requirement review logic.
- Deterministic compliance engine and all validation statuses.
- Evidence mappings and dependency relationships.
- Tender-version and corrigendum lifecycle.
- PDF report generation and audit trail.
- Offline service worker, manifest and offline indicator.
- Backup, restore and benchmark-data functionality.
- Existing test suite and test fixtures.

Do not change the business meaning of a status, threshold, financial calculation, requirement, version or evidence relationship to make the UI easier to design. Do not rename database fields or reset the database. Do not delete or modify official benchmark documents, synthetic evidence documents or ground-truth annotations.

Use existing dependencies and installed components wherever possible. Do not install a new component library, animation library, icon set or font package merely to implement this design. The environment may be offline and has limited memory. Do not introduce remote APIs, CDN dependencies, Google Fonts requests, remote images or external telemetry.

Before editing, inspect the current code and capture a baseline of the existing application. Identify the actual component and route names rather than assuming the file structure in this document is exact. Keep functional changes separate from visual refactoring. After each major screen group, run the relevant checks and preserve existing behaviour.

**Do not stop after writing a plan or redesigning only the dashboard. Implement the approved design across the complete product.**

---

# 1. Product identity and design philosophy

## 1.1 Product identity

**BIDGUARD — Evidence Ledger**

A precision document-review and tender-compliance workbench that helps professionals move from an official tender clause to an approved requirement, supporting evidence and an explainable verification decision.

The product's visual identity must express:

- **Trust:** important decisions are supported by visible source material.
- **Precision:** financial values, dates, thresholds and identifiers are easy to read and compare.
- **Traceability:** a user can follow a result back to the exact requirement, evidence document and source page.
- **Restraint:** the interface is composed, purposeful and free of decorative noise.
- **Operational clarity:** users can immediately tell what needs attention and what action is available.
- **Continuity:** tender, requirement, evidence and verification workflows feel like parts of one system.

## 1.2 The central product idea

The visual language should repeatedly reinforce this relationship:

**SOURCE → REQUIREMENT → EVIDENCE → DECISION**

This is BIDGUARD's product signature. It should be expressed through clear relationships, breadcrumbs, linked records, source references and inspection panels—not through a decorative flowchart on every page.

Every important verification result must answer four questions:

1. What condition is being checked?
2. Where did that condition come from?
3. Which evidence was used?
4. Why did the system produce this result?

## 1.3 Personality

| Attribute | Desired expression | Avoid |
|---|---|---|
| Trustworthy | Calm surfaces, clear provenance, explicit warnings | Overconfident claims, celebratory green everywhere |
| Precise | Aligned numbers, readable tables, clear units | Oversized metric tiles, loose number alignment |
| Professional | Quiet hierarchy, intentional whitespace, consistent controls | Marketing-page layouts inside the application |
| Modern | Refined typography, quick feedback, excellent details | Fashionable effects that do not improve work |
| Human | Plain-language explanations and recoverable errors | Robotic microcopy or unexplained system codes |

## 1.4 Voice and interface language

Use direct, specific language. Prefer:

- “3 requirements need review” over “Your compliance journey is almost there”.
- “Turnover differs between two source documents” over “AI detected an anomaly”.
- “Open source page 14” over “Explore insights”.
- “Confirm amendment” over “Apply magic”.
- “Not evaluated” over a blank status.

Do not market the product inside operational screens. Avoid the words “AI-powered”, “intelligent”, “revolutionary”, “seamless” and “magic” as decorative labels. Explain what the system actually did.

## 1.5 Brand mark and wordmark

Preserve an existing approved BIDGUARD logo if one exists. If no finished logo exists, use a typographic **BIDGUARD** wordmark with restrained letter spacing and a small, simple geometric document/ledger mark only if it improves recognition. Do not invent a glowing shield, robot, sparkle, neural network or generic AI emblem. Do not make a new logo the centre of the application shell.

---

# 2. Design research translated into product decisions

The following principles were extracted and adapted from the supplied skill repositories. They are design guidance, not a reason to copy another product's exact brand or assets.

### UI UX Pro Max

- The design-system search for “enterprise compliance document review offline-first procurement dashboard” returned **Minimalism & Swiss Style** as the closest product style: clean, grid-based, functional, high-contrast and appropriate for enterprise applications.
- Prioritize accessibility, interaction feedback, performance, consistent style, responsive layouts, typography and colour semantics.
- Use SVG icons rather than emoji icons.
- Keep focus states visible, provide keyboard navigation, label form controls and avoid relying on colour alone.
- Reserve space for asynchronous content and avoid unnecessary list rendering costs.

### Design System skill

Use a three-layer token architecture:

1. **Primitive tokens:** raw colour, spacing, radius, typography and elevation values.
2. **Semantic tokens:** purpose-based aliases such as `surface-page`, `text-primary`, `border-subtle`, `status-pass` and `action-primary`.
3. **Component tokens:** component-level aliases such as button, table row, input, badge and navigation states.

Do not scatter raw hex values through page components.

### Oil UI workflow

- Establish and converge on one visual direction before implementation.
- Design both the important content hierarchy and the real interaction flow; do not polish only the default state.
- Use actual product-shaped content and real application records when reviewing screens.
- Inspect the running application at target viewport sizes.
- Independently review the result, fix defects and retain visual evidence of the final screens.

### Emil Kowalski / Design Engineering

- Unseen details compound: controls, feedback, transitions, spacing and edge cases must feel deliberate.
- Motion must have a reason and must not delay frequent work.
- Keyboard-initiated actions and very frequent interactions should not animate.
- Prefer CSS transitions for simple state changes; animate only the properties needed.
- Respect reduced-motion preferences and hover capability.
- Avoid `transition: all`, `scale(0)`, decorative entrance animations and motion that blocks interaction.
- Review actual behaviour at realistic content sizes and on the target hardware.

### Awesome Design MD reference analysis

Use only transferable patterns from enterprise and productivity products:

- IBM Carbon: disciplined enterprise component consistency and flat, data-oriented structure.
- Linear: efficient navigation, compact product surfaces and clear item states.
- Airtable: understandable structured records, filters and table behaviour.
- Stripe: careful numerical hierarchy and operational clarity in financial contexts.

These are references for principles, not templates. Do not clone a competitor's logo, exact page composition, distinctive colours, proprietary assets or typography.

---

# 3. Visual system

## 3.1 Overall visual direction

A light, warm-neutral working environment with deep ink text and restrained pine-green actions. The default interface should be quiet and content-led. Borders and spacing should establish structure more often than shadows or filled cards.

The sidebar and top bar should be visually integrated into the application shell. The primary workspace should feel like a professional document desk: stable, legible and easy to scan.

Do not turn every region into a card. Use page sections, aligned tables, dividers, headings and contextual panels. Reserve filled surfaces for selected states, important grouping and elevated overlays.

## 3.2 Colour tokens

The values below are the starting design tokens. Validate text/background contrast before shipping. Adjust a token when accessibility testing demonstrates a problem, but preserve the overall identity and document the change.

### Primitive palette

| Token | Value | Use |
|---|---:|---|
| `ink-950` | `#172A32` | Primary text, high-emphasis headings |
| `ink-800` | `#2F4147` | Secondary headings, dense content |
| `ink-650` | `#53635D` | Secondary text |
| `ink-500` | `#6F7C76` | Muted metadata; never use for essential low-contrast text |
| `pine-800` | `#1D4B45` | Primary action hover/pressed |
| `pine-700` | `#245A53` | Brand/action accent |
| `pine-100` | `#EAF1ED` | Selected navigation and soft brand surface |
| `pine-050` | `#F3F7F4` | Very subtle brand tint |
| `canvas` | `#F5F7F4` | App background |
| `surface-1` | `#FFFFFF` | Primary working surface |
| `surface-2` | `#F0F3F0` | Secondary surface |
| `surface-3` | `#E9EEEA` | Tertiary / disabled surface |
| `border-subtle` | `#E5EAE6` | Light separators |
| `border-default` | `#D7E0DA` | Inputs, panels and table dividers |
| `border-strong` | `#B9C7BF` | Strong boundaries and selected outlines |
| `focus-ring` | `#3C8277` | Visible focus indication |
| `white` | `#FFFFFF` | Text on dark/brand surfaces |

### Semantic aliases

| Semantic token | Default | Purpose |
|---|---|---|
| `color-page` | `canvas` | Main application background |
| `color-surface` | `surface-1` | Default content surface |
| `color-surface-muted` | `surface-2` | Secondary regions |
| `color-text-primary` | `ink-950` | Main text |
| `color-text-secondary` | `ink-650` | Supporting text |
| `color-text-muted` | `ink-500` | Non-essential metadata |
| `color-action-primary` | `pine-700` | Main action |
| `color-action-primary-hover` | `pine-800` | Main action hover |
| `color-action-subtle` | `pine-100` | Selected/quiet action |
| `color-border` | `border-default` | Standard border |
| `color-border-subtle` | `border-subtle` | Low-emphasis divider |
| `color-focus` | `focus-ring` | Keyboard focus |

### Compliance status colours

Status colours are semantically separate from the brand accent. Never communicate status by colour alone: include a visible label and, where appropriate, an icon.

| Status | Text | Background | Border |
|---|---:|---:|---:|
| `PASS` | `#176B4B` | `#EAF4EE` | `#C9E4D3` |
| `FAIL` | `#A33132` | `#FCEDEE` | `#F0C9CC` |
| `MISSING` | `#845A17` | `#FBF3E5` | `#EEDDB9` |
| `EXPIRED` | `#8C4F25` | `#FFF1E8` | `#F2D6C3` |
| `CONFLICT` | `#68499B` | `#F3EFFA` | `#DDD2F1` |
| `NEEDS_REVIEW` | `#315F86` | `#EDF4FA` | `#D1E1EF` |
| `NOT_EVALUATED` | `#58655F` | `#EFF2F0` | `#DCE3DE` |

If the domain code uses a slightly different enum spelling such as `NEEDS-REVIEW`, map the display label to the existing enum. Do not change persisted or domain values solely for styling.

## 3.3 Typography

### Font strategy

Preferred visual character: IBM Plex Sans—precise, neutral and highly readable. Use it only if a licensed local font asset is already present or can be added from an approved local source. The app must not request fonts from Google Fonts or any remote CDN.

If no local font is available, use the operating-system stack:

```css
font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
```

For technical identifiers only, use a local monospace font fallback:

```css
font-family: "Cascadia Code", "Consolas", ui-monospace, monospace;
```

Do not use monospace for normal body copy or entire tables. Do not introduce additional font dependencies just for styling.

### Type scale

| Token | Size | Weight | Line height | Use |
|---|---:|---:|---:|---|
| `type-xs` | 12px | 400–500 | 1.45 | Non-essential metadata, timestamps |
| `type-sm` | 13px | 400–500 | 1.45 | Table supporting labels, helper text |
| `type-ui` | 14px | 400–600 | 1.4 | Controls, navigation, dense table cells |
| `type-body` | 15px | 400 | 1.55 | Default product body copy |
| `type-body-lg` | 16px | 400 | 1.55 | Explanations and longer reading |
| `type-h3` | 18px | 600 | 1.3 | Panel and subsection headings |
| `type-h2` | 21px | 600 | 1.25 | Page section titles |
| `type-h1` | 25px | 600 | 1.2 | Page title |
| `type-display` | 30px | 600 | 1.15 | Rare, high-level workspace title only |

Use tabular numerals for financial values, counts, dates and table columns (`font-variant-numeric: tabular-nums`). Avoid oversized hero typography in the operational application. Essential body text must remain comfortably readable; do not shrink text to fit a dense layout.

## 3.4 Spacing system

Use a 4px base scale with 8px as the common rhythm.

| Token | Value | Common use |
|---|---:|---|
| `space-1` | 4px | Icon/text gap, micro spacing |
| `space-2` | 8px | Compact control gap |
| `space-3` | 12px | Input internals, compact rows |
| `space-4` | 16px | Standard component spacing |
| `space-5` | 20px | Related content groups |
| `space-6` | 24px | Section and panel spacing |
| `space-8` | 32px | Page content padding |
| `space-10` | 40px | Major section separation |
| `space-12` | 48px | Rare spacious separation |

Do not add arbitrary one-off spacing unless a component clearly needs it. Avoid excessive whitespace that pushes operational information below the fold.

## 3.5 Shape and borders

| Token | Value | Use |
|---|---:|---|
| `radius-xs` | 4px | Small chips and compact controls |
| `radius-sm` | 6px | Inputs, buttons, small popovers |
| `radius-md` | 8px | Standard panels and menus |
| `radius-lg` | 10px | Dialogs and larger inspectors |
| `radius-pill` | 999px | Small semantic status pills only |

Use mostly square-edged, understated components. Do not make every card, button, input and panel pill-shaped. Do not use 20–30px radii throughout the application.

Borders should be thin and quiet. Use `border-subtle` for dividers and `border-default` for controls. Strong borders are reserved for focus, selection or important boundaries.

## 3.6 Elevation and shadows

The interface is primarily flat. Prefer borders, surface changes and spacing to establish hierarchy.

- Main content panels: no prominent shadow.
- Table rows: no shadow.
- Sidebar and header: separated by a subtle border.
- Dropdowns, popovers and menus: one restrained shadow layer.
- Modal dialogs: slightly stronger shadow to establish elevation.
- Avoid shadow-on-shadow compositions.
- Never animate shadows on frequently scanned table rows.

## 3.7 Iconography

Use the existing Lucide React dependency and a consistent stroke style. Default icon size is 16–18px for controls and 18–20px for primary navigation. Use 1.75–2px stroke width consistently.

Use icons to clarify actions, not to decorate every heading. Every icon-only interactive control must have an accessible name and tooltip. Do not use emoji as interface icons.

---

# 4. Application shell and global layout

## 4.1 Desktop-first shell

Design and validate the full product first at 1440×900. It must also work at 1280×720 without clipping important content.

Recommended desktop shell:

- Persistent left sidebar: approximately 232–248px wide.
- Top application bar: approximately 60–64px high.
- Main content horizontal padding: 28–32px at wide desktop.
- Main content vertical padding: 24–28px.
- Standard section gap: 24px.
- Page title row: compact and aligned with page content.

These are starting dimensions, not immutable pixel constraints. Use flex/grid layouts and allow the content area to adapt.

### Sidebar

The sidebar should be quiet, light and clearly separated from the working canvas by a fine border. It should not be a dramatic dark marketing panel.

Structure:

1. BIDGUARD wordmark and workspace identity.
2. Workspace navigation.
3. Company/data navigation grouping.
4. Reports and activity grouping.
5. Settings at the bottom.
6. A compact local/offline status area where useful.

Use short, clear labels. Keep icons aligned and active navigation obvious through a pale pine surface, stronger text and a narrow accent indicator. Do not rely on colour alone to indicate the current route.

Preserve access to every existing route. A logical grouping may change the visual organization, but not route availability or browser navigation behaviour.

Suggested navigation grouping:

- **Workspace:** Overview, Tenders, Requirements, Verification.
- **Company records:** Companies, Evidence Vault, Project Experience.
- **Output & history:** Reports, Activity & Integrity.
- **Preferences:** Settings.

If a feature is contextually available inside a tender workspace, it may also be linked there, but do not remove its existing route.

### Top bar

Use a compact top bar with:

- Breadcrumbs or current page context.
- Optional global search only if it has a real working search implementation.
- Current workspace/company context when relevant.
- Offline/online status indicator.
- Contextual primary action on pages where it is appropriate.

Do not fill the top bar with decorative icons. The offline indicator must be understandable and must not be the only way users can learn that local work remains available.

### Page header

Every page should have:

- One clear H1 title.
- One short explanatory sentence only when it improves orientation.
- Primary action aligned consistently.
- Filters and view controls placed with the relevant data, not scattered randomly.

Avoid marketing hero sections, oversized headings, large decorative illustrations and repeated explanatory paragraphs.

## 4.2 Content width and density

Use the full available width for operational tables and document workspaces. Do not constrain important tables to a narrow marketing-style max-width.

For forms and long explanatory content, use a narrower readable column of approximately 760–900px.

Use density intentionally:

- Default table rows: approximately 48–56px.
- Compact metadata rows: 36–44px where appropriate.
- Comfortable form fields: 40–44px high.
- Main buttons: 36–40px high on desktop; increase touch targets on touch devices.

Never compress essential content merely to fit more data on screen.

---

# 5. Component specifications

Every reusable component must use the central tokens and have explicit states. Avoid page-specific one-off styles that drift from the system.

## 5.1 Buttons

Variants:

- **Primary:** pine fill, white label; used for one main action per page or dialog.
- **Secondary:** white/transparent surface with standard border and ink text.
- **Tertiary/Ghost:** no strong container; for lower-emphasis actions.
- **Destructive:** restrained red treatment and explicit confirmation for irreversible actions.
- **Icon button:** compact, accessible name, tooltip where necessary.

States:

- Default.
- Hover (only when hover is supported).
- Focus-visible.
- Active/pressed.
- Disabled.
- Loading.

Do not place several visually equal primary buttons next to each other. A page should establish a clear action hierarchy. Loading state must prevent duplicate submission without making the interface unresponsive.

## 5.2 Inputs and forms

- Every field has a persistent visible label.
- Placeholder text is an example, not a replacement for a label.
- Place helper text near the relevant field.
- Place validation errors near the field and associate them programmatically.
- Preserve user-entered values when a recoverable validation error occurs.
- Use correct input types and appropriate input modes.
- Identify required fields clearly.
- Group related fields under meaningful section labels.
- Avoid very long, uninterrupted forms; use progressive disclosure for secondary metadata.
- Show unsaved changes when leaving a complex editing surface, where required.

## 5.3 Data tables

Tables are a first-class component in BIDGUARD. They must feel precise and efficient.

- Use a subtle header surface or typography distinction, not a heavy coloured band.
- Keep column labels concise and left-aligned unless the data type dictates otherwise.
- Right-align numeric and financial columns.
- Use tabular numerals.
- Use consistent row heights and vertical alignment.
- Use quiet row separators.
- Use a restrained hover state; do not lift or scale table rows.
- Make row actions visible on focus and easy to find; do not hide essential actions behind hover only.
- Make sorting state explicit and accessible.
- Filters must visibly show active selections and provide a clear reset.
- Empty, loading, error and populated states must all be designed.
- Use pagination or virtualization for genuinely large datasets; preserve table semantics and keyboard access.
- On narrow viewports, prioritize columns and move secondary data into a row detail view. Do not cause whole-page horizontal scrolling.

## 5.4 Status badges

Use small, readable labels with a soft semantic background and a clear text label. An icon may be included when useful. Badges must not become oversized pills or the only signal of state.

Use the existing domain statuses exactly:

- `PASS`
- `FAIL`
- `MISSING`
- `EXPIRED`
- `CONFLICT`
- `NEEDS_REVIEW`
- `NOT_EVALUATED`

Display `NEEDS_REVIEW` as “Needs review” and `NOT_EVALUATED` as “Not evaluated” unless a technical context requires the enum spelling.

Never present `NOT_EVALUATED` as a pass, and never merge `MISSING`, `FAIL` and `NEEDS_REVIEW` into one generic warning state.

## 5.5 Cards and panels

Cards are for meaningful grouped content, not for every metric or line of text.

- Use white surfaces on the page canvas.
- Use subtle borders.
- Use 8px radius by default.
- Use consistent padding (16–24px according to content density).
- Avoid decorative icons in every card heading.
- Avoid gradients and oversized metric numerals.
- Do not nest cards inside cards without a strong information-architecture reason.

Prefer a heading and divider over another bordered box when the content is part of the same section.

## 5.6 Drawers and dialogs

Use a drawer/side inspector for contextual details that users may open and close while retaining their current list or document context.

Use dialogs for:

- Confirming destructive actions.
- Confirming an amendment.
- Confirming a high-impact operation.
- Short, focused data entry that does not require navigation.

Do not use a modal as the primary way to navigate between core product modules. Dialogs must have a clear title, clear consequence, a safe cancel action, keyboard focus handling and a predictable Escape behaviour where appropriate.

## 5.7 Tabs and segmented navigation

Use tabs only for related views within one entity or workspace, such as a tender's Documents, Requirements, Evidence, Verification, Amendments and History.

- Make the selected tab obvious.
- Keep tab order consistent.
- Preserve relevant page context when switching tabs.
- Do not mix multiple competing tab systems at the same hierarchy level.

## 5.8 Tooltips and toasts

Tooltips are for clarifying icon-only or unfamiliar actions; do not use them to hide essential instructions.

Toasts should confirm completed actions or report non-blocking errors. They must not steal focus, must be announced politely to assistive technology and must offer a recovery action when useful. Persistent or critical errors belong inline on the relevant screen, not only in a disappearing toast.

## 5.9 Upload and extraction feedback

File upload surfaces should be clear and functional, not oversized decorative drop zones.

Show:

- Accepted formats.
- File name and size.
- Upload/processing state.
- Extraction status.
- Page count when known.
- Clear failure reason.
- OCR/manual-review warning for scanned or text-empty PDFs.

Use progress only when the operation has measurable progress. Never invent a percentage. If progress is indeterminate, use a restrained indeterminate indicator and explanatory text.

---

# 6. Screen-by-screen design specification

Redesign every existing screen. The exact existing routes and component names must be discovered from the repository and preserved.

## 6.1 Dashboard — Workspace overview

**Primary user question:** What needs my attention, and which tenders are currently active?

Recommended layout:

1. Page title: **Workspace overview**.
2. Short subheading: “Tender work and verification activity.”
3. Primary action: **New tender**. Secondary action: import/upload if supported.
4. A compact **Needs attention** section near the top.
5. A compact row of meaningful KPIs.
6. Active tenders table.
7. Recent verification activity and recent audit activity.
8. Upcoming deadlines / expiring evidence when real data exists.

The Needs attention section should prioritize actionable records such as:

- Requirements awaiting approval.
- Requirements marked missing or conflicting.
- Evidence approaching expiry.
- Tender deadlines approaching.
- Corrigendum changes awaiting human confirmation.

KPI values must come from actual database records. Recommended metrics are Active tenders, Requirements needing review, Missing evidence and Conflicts. Do not show all metrics as large, separate cards. Use a compact aligned strip or small grouped blocks.

Do not add decorative pie charts, fake progress rings, invented percentages or trend arrows without genuine historical data. If the workspace is empty, show a useful onboarding/empty state with clear next actions and no fabricated activity.

## 6.2 Tenders — Tender register

**Primary user question:** Which tenders am I working on, and what is their current state?

Use a searchable, filterable table with columns such as:

- Tender ID / title.
- Issuing organization.
- Associated company.
- Submission deadline.
- Current workflow status.
- Last verification date or result, when available.
- Row actions.

Keep tender ID visually distinct and readable. Do not reduce the title to an unexplained code. Make filters for status, organization, company and deadline accessible. The row should open the tender detail workspace through normal navigation.

The create/edit tender form should group identity fields, issuing organization, dates and optional commercial data logically. Show validation inline and preserve user input on error.

## 6.3 Tender detail — Core workbench

**This is the flagship BIDGUARD screen.** It should receive the most design attention and the most visual QA.

Top identity block:

- Tender title.
- Official tender ID.
- Issuing organization.
- Submission deadline and reference date where configured.
- Associated bidding company.
- Current tender version.
- Current verification state.
- One clear primary action based on the actual workflow.

Use consistent contextual tabs for the existing capabilities, for example:

- Documents & extraction.
- Requirements.
- Evidence mapping.
- Verification.
- Corrigenda & amendments.
- History/activity.

Preserve current application behaviour and route semantics. Do not remove existing sub-workflows.

### Documents & extraction workspace

Create a focused document workbench:

- A document list or page navigator.
- A large central source/document viewing area.
- A contextual inspector for extracted text, metadata and extraction status.
- Clear source filename and page number.
- A visible indication when text extraction is incomplete or scanned OCR is required.

Use only as many panes as the viewport supports. On a wide screen, the document and inspector may be side by side. On smaller screens, collapse the inspector into a drawer or a sequential panel. Do not make three tiny columns that force the document text to become unreadable.

### Tender-level quick facts

Keep secondary details in a compact metadata row or definition list. Do not turn every fact into an independent metric card.

## 6.4 Requirements — Clause review and normalization

**Primary user question:** What does the tender require, and have I confirmed the system's interpretation?

Use an operational two-part layout:

- Main list of requirement candidates/approved requirements.
- Contextual details inspector or expanded detail area.

Show category, short title, mandatory/optional classification, review state, source document and page. Make candidate and approved items visually distinct without overusing colour.

On selecting a requirement, show:

1. Original source text (preserved verbatim).
2. Source filename and page reference.
3. Suggested normalized interpretation.
4. Configured threshold, financial years, operator or experience alternatives where applicable.
5. Required evidence category.
6. Review state and actions to approve, edit or reject.
7. A clear note when human interpretation is required.

Users must be able to reach the source location from the requirement. Do not display a generated interpretation as though it were the original tender wording.

Manual requirement creation should use a structured form, not a large unstructured JSON-like editor.

## 6.5 Companies — Company register

Present company profiles in a professional table or compact list with:

- Company/legal name.
- Business type.
- PAN/GST availability indicators (mask sensitive identifiers where appropriate in list views).
- Number of linked tenders.
- Evidence record count.
- Last updated.

Company detail should organize company identity, statutory identifiers, address and contact details into well-labelled sections. Never expose sensitive identifiers unnecessarily in an overview table. Keep edit actions discoverable.

## 6.6 Evidence Vault — Document repository

**Primary user question:** What evidence do I have, which company does it belong to, and is it current?

This should feel like a professional records repository, not a gallery of PDF cards.

Default presentation: searchable table.

Suggested columns:

- Document name.
- Category.
- Company.
- Financial year.
- Issue / expiry date.
- Validity or review state.
- Linked requirements count.
- Updated date.
- Actions.

Provide filters for company, category, financial year, validity and review state. Use clear format labels/icons and human-readable file sizes.

Opening a document should show a contextual inspector with:

- Preview or extracted content where available.
- Original filename and file metadata.
- SHA-256 information where appropriate.
- Category and company.
- Financial year and reported value if available.
- Issue/expiry dates.
- Linked requirements/tenders.
- Document history when supported.

Expired or conflicting evidence should be conspicuous but not alarmist. The evidence list must distinguish a document being present from it being accepted as sufficient evidence.

## 6.7 Project Experience — Track record

Use a structured project register with:

- Project name.
- Client organization.
- Project value (right aligned, tabular numerals, INR unit clear).
- Completion date.
- Completion status.
- Work category.
- Supporting certificate availability.
- Review status.

Project detail should show work order and completion certificate links, description, dates and evidence. Make the criteria “similar work” review explicit; the UI must not imply that every project automatically qualifies for every tender.

## 6.8 Evidence Mapping — Requirement/evidence relationship

**Primary user question:** Which documents support which tender conditions, and what is still uncovered?

Use a structured mapping workbench, not a node graph as the main everyday UI.

Recommended desktop layout:

- Left: requirement list grouped by category/status.
- Centre: selected requirement detail and required evidence categories.
- Right: available company evidence and current mappings.

If width is insufficient, use two panes and a details drawer.

Show mapping state clearly: mapped, partially mapped, missing, conflict or needs review. Allow the user to map/unmap evidence with visible confirmation feedback. Provide a clear explanation that a mapping is not itself a compliance pass.

A visual dependency graph may be offered as a secondary technical inspection view if it already exists or is practical, but it must not replace the clear list-based workflow.

## 6.9 Verification — Compliance review desk

**Primary user question:** What passed, what failed, what is unresolved, and why?

This is a high-trust screen. It should resemble a professional audit/review register.

At the top, show a compact verification summary with counts by status. Do not turn the status counts into a misleading single eligibility percentage.

Below, show a filterable requirement result table with:

- Requirement / condition.
- Category.
- Result status.
- Short explanation.
- Evidence references.
- Last evaluated.
- Action to inspect.

Sort unresolved/high-attention findings ahead of passed records by default, without hiding passed results. Provide status and category filters. Allow a user to select a result and inspect:

- Original requirement and version.
- Source document/page.
- Configured criteria.
- Values used.
- Calculation/alternative breakdown.
- Evidence files.
- Warnings and assumptions.
- Human review state.

For financial results, align amounts, show units and years, and display the exact calculation. For experience, show each alternative condition and which projects qualify. A result should never be visually more confident than its underlying evidence.

## 6.10 Corrigenda & amendments — Version comparison

**Primary user question:** What changed, which requirements are affected, and what must be reviewed again?

Use a version timeline or selector showing Original RFP and later addenda/corrigenda. Keep the active version unmistakable.

For an amendment review, show original and revised text side by side on desktop. Use restrained semantic highlights:

- Added text: muted green highlight with an “Added” label.
- Removed text: muted red highlight with a “Removed” label.
- Changed text: clearly paired old/new clauses.
- Uncertain match: “Review comparison” warning, not a confident automatic classification.

Show source filename/page for both sides. Beneath the comparison, list affected requirements and whether their validation result is stale or requires revalidation. The confirmation action must be explicit and explain that it creates a new requirement version. Keep the original version accessible.

Do not auto-apply an amendment just because text differs. The user must confirm the interpretation.

## 6.11 Reports — Verification output

Use a clean register of generated reports with:

- Report name.
- Tender ID/title.
- Company.
- Tender/requirement version.
- Generated date.
- Verification run.
- Download/open action.

A report preview should show a formal, editorial document layout: clear title, metadata, executive summary, status breakdown, requirement-wise evidence and calculation detail, provenance, limitations and disclaimer. Avoid decorative cover pages that waste space. The PDF should be readable when printed and must not omit critical warnings.

## 6.12 Activity & Integrity — Audit history

Present audit events chronologically in a readable table/timeline with:

- Timestamp.
- Event type.
- Entity affected.
- Short plain-language details.
- Integrity state where verified.

Selecting an event should show the full details and hash references where appropriate. Use precise language such as “Hash chain verified” or “Integrity check failed”. Do not call the local audit trail legally immutable or tamper-proof.

## 6.13 Settings — Workspace and local storage

Use clear settings sections rather than many independent cards:

- Workspace preferences.
- Date/currency display.
- Local storage usage.
- Backup/export.
- Restore/import.
- Application/offline information.
- Destructive data management, visually separated from routine settings.

Backup and restore flows must be reassuring and explicit. Explain what is included, what will be added/replaced and what happens if validation fails. Destructive actions require a confirmation dialog that describes the consequence in plain language.

---

# 7. Interaction design and motion

## 7.1 Interaction principles

- Every action must have a visible response.
- Users must not have to guess whether an upload, save, verification or export is still running.
- Preserve user context when opening and closing inspectors.
- Do not clear forms or filters unexpectedly.
- Make destructive actions deliberate and reversible where practical.
- Never rely only on hover to reveal an essential control.
- Keep frequent operations fast and direct.

## 7.2 Motion policy

Motion is used only when it communicates feedback, spatial continuity or a state change. BIDGUARD is a frequent-use operational tool, so motion must be restrained.

| Interaction | Motion policy |
|---|---|
| Main navigation / route changes | No page entrance animation; change content promptly |
| Frequent tabs and segmented controls | Immediate state change or subtle colour/underline transition only |
| Button hover/press | Colour/border feedback; very short and unobtrusive |
| Dropdown/popover | Short opacity/transform entrance, anchored to trigger |
| Drawer | Short spatial transition only if it materially aids orientation |
| Dialog | Brief entrance/exit; do not block input longer than necessary |
| Toast | Quick, clear entrance and exit; never steal focus |
| Tables, financial numbers and charts | No decorative entrance/count-up animation |
| File extraction progress | Actual progress/indeterminate feedback only |
| Confetti, glow, pulse or looping decoration | Do not use |

Guidelines:

- Keep ordinary UI motion under 300ms; most micro-interactions should be approximately 120–180ms.
- Use `transform` and `opacity` for motion when motion is needed.
- Never use `transition: all`.
- Avoid animating width, height, top, left, margin or layout-affecting properties.
- Never use `scale(0)` for entrances.
- Do not animate keyboard shortcuts, command actions, frequent list navigation or other high-frequency interactions.
- Every animation must be interruptible and must not block user input.
- Gate hover-specific effects behind `@media (hover: hover) and (pointer: fine)`.
- Respect `prefers-reduced-motion`; remove spatial movement and retain only essential state feedback.

Do not add a new animation library. Prefer CSS for simple transitions. Keep the animation code small and consistent.

---

# 8. Responsive behaviour

BIDGUARD is desktop-first because tender review involves long documents, dense tables and multi-part evidence workflows. It must still remain usable on tablet and mobile.

## 8.1 Target viewports

Validate at a minimum:

- 1440×900 — primary design target.
- 1280×720 — compact desktop/laptop.
- 1024×768 — small desktop/tablet landscape.
- 768×1024 — tablet portrait.
- 390×844 — common mobile viewport.
- 375×812 — narrow mobile viewport.

## 8.2 Breakpoint behaviour

Use the existing Tailwind/CSS breakpoint conventions where possible. Do not create multiple competing breakpoint systems.

- **Wide desktop (≥1280px):** full sidebar and rich document workbench; use up to three panes only when each pane remains readable.
- **Desktop (1024–1279px):** full or slightly narrower sidebar; reduce non-essential table columns; allow contextual inspectors to collapse.
- **Tablet (768–1023px):** sidebar becomes a controlled drawer or compact rail; workspaces become two-pane/sequential; toolbars wrap intentionally.
- **Mobile (<768px):** navigation becomes a drawer; tables prioritize essential fields and expose secondary details through row expansion/detail screens; document review becomes sequential tabs/panels rather than cramped columns.

No viewport may create whole-page horizontal scrolling. A table or code-like source excerpt may use its own bounded horizontal scroll only if there is no readable alternative and keyboard access remains available.

Do not shrink body text or controls excessively to force the desktop layout onto a phone.

---

# 9. Accessibility and inclusive interaction

Accessibility is a release requirement, not a visual afterthought.

- Meet WCAG AA contrast targets: 4.5:1 for normal text and 3:1 for large text and relevant non-text UI boundaries.
- Never communicate status with colour alone; show text and/or icon.
- All interactive controls must be keyboard reachable in a logical order.
- Show an obvious `:focus-visible` indicator (approximately 2px, with sufficient contrast and offset).
- Provide a skip-to-content link.
- Use semantic headings, navigation, main, tables and form labels.
- Icon-only buttons need accessible names and appropriate tooltip text.
- Dialogs must manage focus and return focus to the trigger when closed.
- Errors must be associated with their input and explain how to recover.
- Toasts must use a polite live region when appropriate and must not steal focus.
- Respect browser zoom; do not disable pinch zoom.
- Avoid touch targets smaller than 44×44px on touch layouts where practical.
- Do not use hover as the only way to reveal important information.
- Ensure sticky headers and drawers do not obscure keyboard focus.
- Respect reduced-motion settings.
- Ensure the interface remains understandable at 200% zoom.

---

# 10. Data integrity and content rules for the UI

The visual layer must reflect the underlying product truth.

1. A requirement candidate is not an approved requirement. Show the distinction clearly.
2. A mapped evidence file is not automatically sufficient evidence. Show mapping and verification as separate concepts.
3. `NOT_EVALUATED` is not a failure and not a pass.
4. `NEEDS_REVIEW` is an explicit unresolved state, not a hidden warning.
5. `CONFLICT` must identify both conflicting sources and values when available.
6. Financial values must show currency and unit consistently. Never display “3.8” without clarifying whether it is rupees, lakh or crore.
7. Every important requirement/result must retain visible source provenance: document name, version and page where available.
8. Original and amended requirement versions must remain distinguishable.
9. A stale result after a corrigendum or evidence change must be visibly marked stale/pending revalidation; do not display the old result as current.
10. Synthetic benchmark records must be clearly labelled as synthetic/demo data. Never present them as real customer or procurement records.
11. Empty states must not invent counts, records or activity.
12. Do not expose full PAN/GST identifiers in broad lists when masking is more appropriate.
13. Document extraction failure must be communicated as failure or OCR/manual review required—not as successful extraction.
14. An offline badge must communicate connection state accurately and must not imply cloud synchronization exists.
15. The UI must not state that local storage is encrypted or legally tamper-proof unless the underlying implementation actually establishes that claim.

---

# 11. Implementation plan

The implementation agent should carry out the redesign in the following order. Work autonomously; do not stop after presenting the plan.

## Stage 1 — Baseline audit

1. Inspect the current branch and Git status.
2. Run the existing test suite, lint and production build before UI changes.
3. Inspect all current routes and screens.
4. Inspect current CSS, Tailwind configuration, reusable components and responsive behaviour.
5. Capture screenshots of the current application at 1440×900 and 390×844 if browser tooling is available.
6. List existing interactions and ensure they are preserved.
7. Identify styles that are duplicated, hardcoded or inconsistent.

Do not reset the database, remove benchmark data or change the business logic.

## Stage 2 — Token foundation

1. Implement primitive, semantic and component-level tokens using CSS variables.
2. Integrate them with the current Tailwind CSS v4 setup without replacing the existing build pipeline.
3. Establish typography, spacing, radius, border, elevation and focus tokens.
4. Confirm that existing screens still compile.
5. Avoid new runtime dependencies.

Suggested token file: use the existing global stylesheet or a clearly named design-token stylesheet consistent with the project structure. Do not create a competing token source.

## Stage 3 — Application shell and primitives

Redesign and validate:

- Sidebar and navigation.
- Top bar and breadcrumbs.
- Page header.
- Buttons.
- Inputs and form feedback.
- Status badges.
- Tables.
- Cards/panels.
- Dialogs/drawers.
- Tabs.
- Toasts.
- Empty/loading/error states.

Ensure all existing routes remain reachable and the offline indicator remains functional.

## Stage 4 — Screen implementation

Implement the screen-by-screen specifications in Section 6. Do not polish only the dashboard. The tender detail workspace, requirement review, evidence vault and verification desk deserve special attention.

Use realistic records from the existing benchmark data when reviewing the visual layout. Clearly label synthetic records. Do not hardcode those records into production UI components.

## Stage 5 — Responsive and accessibility pass

Test all target viewport sizes. Check keyboard navigation, focus visibility, contrast, form labels, error states and zoom behaviour. Fix layout overflow and unreadable table/workspace states.

## Stage 6 — Visual QA and product regression

1. Open the running application in the browser.
2. Inspect every route in its populated and empty states where practical.
3. Inspect the main workflow with benchmark data.
4. Verify that buttons and links still work.
5. Verify create/edit/delete-confirmation flows.
6. Verify file upload and document extraction feedback.
7. Verify requirement review, evidence mapping and verification results.
8. Verify corrigendum comparison and confirmation.
9. Verify report download and audit inspection.
10. Verify data persists after reload.
11. Verify core operation in offline mode.
12. Compare screenshots across all target viewport sizes.

If browser automation/screenshot tooling is unavailable, state that limitation and perform the strongest available manual/build checks. Do not claim visual verification that was not performed.

## Stage 7 — Final audit

Run the project's existing checks (use the actual package scripts):

- TypeScript/build.
- Lint.
- Unit tests.
- Production build.

Compare results with the baseline. Fix regressions introduced by the redesign. Do not silence failing tests or alter benchmark expected results to make the checks pass.

Create or update `docs/DESIGN_QA.md` containing:

- Screens reviewed.
- Viewports reviewed.
- Components reviewed.
- Accessibility checks performed.
- Test/build commands and actual results.
- Known visual or functional gaps.
- Screenshots/paths if the tooling produced them.

---

# 12. Explicit anti-patterns

These are prohibited unless there is a strong, documented product reason:

- Generic AI SaaS look: purple/blue gradients, glowing orbs, floating sparkles, AI-branded decoration.
- Gradient backgrounds on operational pages.
- Excessive glassmorphism or translucent floating panels.
- Huge hero headings inside the authenticated product.
- Every metric placed in its own large rounded card.
- A card nested inside another card without clear information-architecture need.
- Overuse of pill-shaped buttons, tabs and badges.
- Excessive shadows, blur, borders or ornamental separators.
- Random icon styles, emojis or emoji-based status icons.
- Fake charts, fake trends, fake progress and fabricated activity.
- Fake AI confidence scores or unsupported eligibility percentages.
- Count-up animation on financial numbers.
- Continuous pulse/shimmer/glow decoration.
- Scroll-triggered entrance animations on operational content.
- Hover-only actions.
- `transition: all`.
- Remote fonts, CDNs, remote document processing or external image dependencies.
- Replacing tables with card grids when tabular comparison is the user's actual task.
- Hiding source references behind an AI summary.
- Changing a status colour without preserving its semantic label.
- Changing domain logic, database schema or records as part of a visual redesign.

---

# 13. Definition of done

The redesign is complete only when all conditions below are met:

### Visual system

- [ ] One coherent Evidence Ledger design language exists across the product.
- [ ] Primitive, semantic and component tokens are centralized.
- [ ] Typography, spacing, colour, borders, radii and elevation are consistent.
- [ ] No generic AI-dashboard styling remains.
- [ ] Real content and realistic record density have been used to review layouts.

### Product screens

- [ ] Dashboard redesigned.
- [ ] Tender register redesigned.
- [ ] Tender detail/document workbench redesigned.
- [ ] Requirements review redesigned.
- [ ] Company management redesigned.
- [ ] Evidence Vault redesigned.
- [ ] Project Experience redesigned.
- [ ] Evidence Mapping redesigned.
- [ ] Verification desk redesigned.
- [ ] Corrigendum comparison redesigned.
- [ ] Reports redesigned.
- [ ] Audit history redesigned.
- [ ] Settings and backup/restore redesigned.

### Interaction and accessibility

- [ ] All routes remain reachable.
- [ ] Primary actions still work.
- [ ] Forms have persistent labels and useful errors.
- [ ] Loading, empty, error and disabled states are designed.
- [ ] Keyboard navigation and focus indicators work.
- [ ] Colour is not the sole means of communicating status.
- [ ] Reduced motion is respected.
- [ ] No essential action relies on hover only.

### Regression protection

- [ ] Database schema and persisted records are unchanged by the redesign.
- [ ] Document-processing behaviour is preserved.
- [ ] Deterministic compliance logic is unchanged.
- [ ] Evidence mappings and dependency relationships remain correct.
- [ ] Corrigendum version history is preserved.
- [ ] PDF reporting and audit trail continue to work.
- [ ] Offline service worker and local functionality are preserved.
- [ ] Existing tests pass or any pre-existing failure is clearly documented.
- [ ] Lint and production build results are documented.
- [ ] Visual QA report exists.

---

# 14. Final implementation instruction

Build BIDGUARD as **Evidence Ledger**: a calm, precise, trustworthy document-review and compliance workbench.

The quality bar is not “looks modern”. The quality bar is that a professional can work through a complex tender with confidence, understand every requirement, locate every supporting source, spot every unresolved issue and trust the interface to preserve context and history.

Keep the visual system quiet so the information can be exact. Make every interaction deliberate. Make every important result traceable. Make the complete product feel like one carefully designed instrument.

**Redesign the existing BIDGUARD UI completely, but preserve the product's working logic, data, offline behaviour and workflows. Inspect, implement, run, review and correct—not merely describe.**
