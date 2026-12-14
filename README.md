# ClauseGap

ClauseGap turns messy, ambiguous client messages into an audited, quote-verified project brief by separating verified facts from vague traps and missing requirements. Built by **The Mavericks** for the **BriefReady Project Brief Review** track, it refuses to guess unconfirmed timelines, budgets, or deliverables—keeping unsettled fields strictly `"To be confirmed"` and generating prioritized client questions instead.

---

## Live App & 20-Second Judge Walkthrough

- **Live App:** https://clausegap.vercel.app/
- **Walkthrough (`/workspace`):**
  1. Click **1-Line DM** or **Contradictory Email**, then click **Audit Request** to see the Scope Readiness Ring, `Confirmed` / `Unclear` / `Missing` audit cards, and vague-term conflict-risk badges.
  2. Test **Click-to-Cite & `Trace (N)`**: click any `VERBATIM_QUOTE` in Tab 1 (`Audit & Gaps`) to highlight and scroll directly to its exact character span inside the source request, and open **`Trace (N)`** to inspect `exact`, `normalized`, `rejected`, or `none` verification records.
  3. Open **Tab 2 (`Editable Brief & Checklist`)**: review per-category readiness bars (`computeCategoryReadiness`) and **`Not Included Until Confirmed`** boundary exclusions alongside inline-editable brief fields and deliverables.
  4. Test Multi-Turn Diffs: in the **Follow-Up Client Reply** panel, click **`Load Contradictory Reply`** → **`Re-Ingest Reply`**, inspect cross-turn contradiction warnings, and click **`Accept`** or **`Reject`** on individual Before/After field diffs.
  5. Export cleanly: click **`Download .md`** or **`Export PDF`** to generate a brief + exclusions package stamped with a client-side **SHA-256** source fingerprint (`Export PDF` opens the print window synchronously and falls back to a hidden `<iframe>` when pop-ups are blocked, so pop-up permissions are not required).

---

## Round 3 Improvements Delivered

All three Round 2 commitments are implemented and verified in `main`:

1. **Interactive Click-to-Cite Span Highlighting, Verification Trace & 20-Case Benchmark (`npm run eval`)**
   - `findVerbatimQuoteWithSpan()` (`src/lib/verifier.ts`) computes exact `start`/`end` character spans for every verified claim, enabling one-click scroll-to-span highlighting in `RequestInputPane` and a live **`Trace (N)`** verification drawer in `AuditResultsPane`.
   - Added a 20-case benchmark suite in `eval/cases.json` and `eval/run-eval.test.ts` runnable via `npm run eval`.
2. **Project-Type Scope Guardrails, Category Readiness & `"Not Included Until Confirmed"` Boundary Engine**
   - Added track-specific `computeCategoryReadiness()` bars and deterministic `generateScopeExclusions()` (`src/lib/rubrics.ts`) surfaced on Tab 2 (`EditableBriefTab`) and included in brief exports.
3. **Multi-Turn Follow-Up Reply Re-Ingestion, Before/After Diffs & SHA-256 Exports**
   - Added `POST /api/reingest` (`src/app/api/reingest/route.ts`) and `reingestFollowUpReply()` (`src/lib/reingest.ts`) with cross-turn contradiction detection, per-field **`Accept` / `Reject`** diff controls persisted in `localStorage`, and `Download .md` / `Export PDF` with SHA-256 source fingerprints (`src/lib/exportBrief.ts`).

---

## 3-Layer Anti-Hallucination Architecture

1. **Layer 1 — Deterministic Pre-Scan & Client/Server PII Masking**
   - `src/lib/pii.ts` (`maskClientPii`) optionally redacts emails (`[EMAIL]`), phone numbers including `+91` and international formats (`[PHONE]`), and URLs (`[URL]`) while preserving dates, IPv4 addresses, and budget ranges.
   - `src/lib/lexicon.ts` (`VAGUE_TERM_LEXICON`) attaches static conflict-risk notes to 14 subjective scope terms (`modern`, `ASAP`, `simple`, `clean`, `quickly`, `user-friendly`, `scalable`, `cheap`, etc.), and `src/lib/rubrics.ts` (`OMISSION_RUBRICS`) supplies track-specific 8-point omission checklists.
2. **Layer 2 — Guarded `/api/analyze` & `/api/reingest` 3-Tier Pipeline**
   - Wraps untrusted client text inside `<CLIENT_MESSAGE_DATA>...</CLIENT_MESSAGE_DATA>` injection guards with in-flight request deduplication and `8,000`-char input bounding.
   - Cascades **Tier 1 (Gemini `gemini-2.5-flash` / `gemini-2.0-flash`)** → **Tier 2 (Groq `llama-3.3-70b-versatile` / `openai/gpt-oss-120b`)** → **Tier 3 (`analyzeOffline` in `src/lib/offlineFallback.ts`)**.
3. **Layer 3 — Programmatic Quote Substring Verifier**
   - `src/lib/verifier.ts` (`verifyAnalysis`, `findVerbatimQuoteWithSpan`) verifies every `confirmed` and `unclear` claim against the source text, strips unbacked deliverables, downgrades ungrounded claims to `"To be confirmed"`, and guarantees missing rubric slots are surfaced.

---

## Verification & Eval Results

Measured from `npx vitest run` and `npm run eval`:

- **Unit & Integration Tests (`npx vitest run`):** `2 passed (2)` test files, **`40 passed (40)`** tests (`39` specs in `tests/clausegap.test.ts` + `1` 20-case benchmark suite in `eval/run-eval.test.ts`).
- **20-Case Automated Benchmark (`npm run eval`):**

| Metric | Result |
| --- | --- |
| Total Cases | `20/20` |
| Passed Cases | `20/20` |
| Field Precision | `100.0%` |
| Field Recall | `100.0%` |
| Quote Verbatim Rate | `100.0%` |
| Hallucination Rate | `0.0%` |
| Missing-Slot Recall | `100.0%` |
| Vague-Term Detection Rate | `100.0%` |
| Contradiction Detection Rate | `100.0%` |

See [docs/user-testing.md](docs/user-testing.md) for the full Round 2 & Round 3 QA log and bugfix history.

---

## Clone & Run Locally

### Prerequisites
- Node.js 20+ and npm

### Setup
1. Clone and install dependencies:
   ```bash
   git clone https://github.com/vudhayagirihaneesh-a11y/clausegap.git
   cd clausegap
   npm install
   ```
2. *(Optional)* Create `.env.local` to enable Tier 1 (Gemini) and Tier 2 (Groq). **Zero API keys are required to run or evaluate ClauseGap**—when keys are absent, `/api/analyze` and `/api/reingest` automatically run on the deterministic offline engine:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   GROQ_API_KEY=your_groq_api_key
   ```
3. Start the local app:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000 (and http://localhost:3000/workspace).

### Commands
```bash
npx tsc --noEmit   # TypeScript type-check
npx vitest run     # Full Vitest suite (40 tests across tests/ and eval/)
npm run eval       # 20-case anti-hallucination benchmark
npm run build      # Production Next.js build
```

---

## Team — The Mavericks

- **Haneesh Vudhayagiri** — AI Engine & Backend (`/api/analyze`, `/api/reingest`, 3-tier Gemini/Groq/offline pipeline, Layer 3 span verifier, prompt-injection guards)
- **Jayathi Naidu** — Frontend & UX (editorial drafting-paper landing page, `/workspace` split-pane studio, Click-to-Cite UI, Light/Dark mode, `localStorage` persistence & history drawer)
- **Vignesh Vasanth** — QA, Testing & Research (vague-term lexicon, project-type omission rubrics, 20-case benchmark `npm run eval`, 39-spec Vitest suite, `/api/health`, Round 2 & Round 3 QA log)

---

## Submission Integrity & Disclosures

- **Open-Source Stack:** [Next.js](https://nextjs.org/) (App Router), [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/), and [Vitest](https://vitest.dev/).
- **Data Privacy:** Client requests, follow-up diffs, and Saved Briefs remain in browser `localStorage`; no server database stores client text.
- **AI-Assisted Development Disclosure:** AI coding assistants were used during ideation, scaffolding, test authoring, and documentation review. All architecture, verification rules, tests, and QA checks were reviewed and verified by The Mavericks.
