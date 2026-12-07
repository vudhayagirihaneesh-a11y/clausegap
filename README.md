# ClauseGap

ClauseGap turns messy, ambiguous client messages into an audited project brief by separating verified facts from vague requests and missing requirements. Built by **The Mavericks** for the **BriefReady Project Brief Review** track at **CodeAstra India 2026**, it refuses to guess unconfirmed timelines, budgets, or deliverables and generates prioritized client questions instead.

## Live Demo

- **Production URL:** https://clausegap.vercel.app/
- Open `/workspace` and use the four one-click sample buttons (**1-Line DM**, **Messy WhatsApp Thread**, **Contradictory Email**, **Injection Test**) to inspect how ClauseGap handles sparse requests, informal threads, mid-message contradictions, and prompt-injection attempts.

## How It Works (3-Layer Pipeline)

1. **Layer 1: Deterministic Pre-Scan & PII Masking**
   - `src/lib/pii.ts` (`maskClientPii`) optionally redacts email addresses (`[EMAIL]`), phone numbers including `+91` and international formats (`[PHONE]`), and URLs (`[URL]`) before the message reaches the analyzer, while leaving dates, IPv4 addresses, and numeric budget ranges intact.
   - `src/lib/lexicon.ts` (`VAGUE_TERM_LEXICON`) and `src/lib/rubrics.ts` (`OMISSION_RUBRICS`) define 14 subjective terms (`modern`, `simple`, `clean`, `minimal`, `sleek`, `fast`, `quickly`, `ASAP`, `soon`, `user-friendly`, `scalable`, `cheap`, `affordable`, `nice`) and 8-point checklists per project track (`Auto-detect`, `Marketing Website`, `Web App`, `Design & Branding`).

2. **Layer 2: Stateless `/api/analyze` Route with 3-Tier Fallback & Injection Guard**
   - `src/app/api/analyze/route.ts` wraps untrusted client input inside `<CLIENT_MESSAGE_DATA>...</CLIENT_MESSAGE_DATA>` delimiters and instructs the model to treat everything inside as data rather than commands.
   - Requests cascade through **Tier 1 (Gemini `gemini-2.5-flash` / `gemini-2.0-flash`)** -> **Tier 2 (Groq `llama-3.3-70b-versatile` / `openai/gpt-oss-120b`)** -> **Tier 3 (`analyzeOffline` in `src/lib/offlineFallback.ts`)**, returning structured JSON even when API keys are missing or providers time out.

3. **Layer 3: Programmatic Quote Substring Verifier**
   - `src/lib/verifier.ts` (`verifyAnalysis` and `findVerbatimQuote`) normalizes whitespace, casing, and curly quotes, then checks every `confirmed` and `unclear` claim against the analyzed message text.
   - Any AI-generated claim or deliverable without a matching verbatim substring in the source text is blocked (`blockedClaims` incremented) and downgraded to `missing` / `"To be confirmed"`, and `appendMissingRubricItems` guarantees missing rubric slots are explicitly surfaced.

## Running Locally & Tests

### Prerequisites

- Node.js 20+ and npm

### Setup & Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Optional) Create `.env.local` in the project root to enable Tier 1 and Tier 2 LLM providers. Without these keys, `/api/analyze` automatically uses the deterministic offline analyzer:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   GROQ_API_KEY=your_groq_api_key
   ```
3. Start the local dev server:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000 in your browser.

### Automated Tests & Checks

- Run the Vitest suite (`20` passing tests in `tests/clausegap.test.ts` covering 1-line vague inputs, Layer 3 fabricated-quote blocking, curly-quote/whitespace normalization, prompt-injection defense, PII masking, Indian currency parsing, offline fallback guarantees, edge cases, `/api/health`, and `/api/analyze` fallback/validation):
  ```bash
  npm test
  ```
- Type-check, lint, and build for production:
  ```bash
  npx tsc --noEmit
  npm run lint
  npm run build
  ```

See [docs/user-testing.md](docs/user-testing.md) for the Round 2 live QA testing log and bug-fix summary.

## Team Contributions

- **Haneesh Vudhayagiri** (AI Engine & Backend): Designed the `ClauseGap` types, `/api/analyze` 3-tier Gemini/Groq/offline pipeline, Layer 3 quote substring verifier, deterministic offline analyzer, and prompt-injection guards.
- **Jayathi Naidu** (Frontend & UX): Built the editorial Home landing page, `/workspace` split-pane UI, editable brief and checklist tabs, copyable client questions, light/dark theme toggle, and `localStorage` session history drawer.
- **Vignesh Vasanth** (QA, Testing & Research): Authored the vague-term lexicon, project-type omission rubrics, 4 judge-ready sample requests, 20-test Vitest suite, `/api/health` check, and Round 2 live QA testing log.

## Known Limitations (Honest Round 2 State)

- **Single-turn analysis only:** Round 2 audits one pasted client message at a time; pasting follow-up client replies currently re-runs a fresh audit instead of merging updates into an existing brief.
- **No click-to-cite highlighting yet:** Audit cards display verbatim quotes, but clicking a quote does not highlight its exact character span inside the source message pane.
- **Client-side persistence only:** Saved briefs and active workspace state live in browser `localStorage` with no server database or multi-user sync.
- **Rule-based offline extraction:** When `GEMINI_API_KEY` and `GROQ_API_KEY` are absent or unavailable, `analyzeOffline()` relies on deterministic regex and lexicon rules, so unusual phrasing outside those patterns stays `"To be confirmed"` rather than inferred.

## Planned Round 3 Improvements (3 Substantial Upgrades)

1. **Interactive Click-to-Cite Span Highlighting, Live Verification Trace & 20-Case Automated Benchmark (`npm run eval`)**
   - Link every audit card and brief field back to character offsets in the raw request so clicking a card highlights the supporting span, expose a live Layer 1/2/3 verification trace panel, and add a 20-case benchmark script (`npm run eval`) measuring quote accuracy and false-confirmation rates.
2. **Project-Type Scope Guardrails, Readiness Breakdown & `"Not Included Until Confirmed"` Boundary Engine**
   - Expand track-specific guardrails with weighted readiness scoring across scope, timeline, budget, and dependencies, plus explicit `"Not Included Until Confirmed"` boundary clauses derived from unsettled rubric items.
3. **Multi-Turn Client-Reply Re-Ingestion with Human-in-the-Loop Before/After Diffs (Accept/Reject), Contradiction Detection & Export-Ready PDF/Markdown Briefs**
   - Allow freelancers to paste a client's reply to generated questions, review proposed brief field updates side-by-side (Accept/Reject per field) with cross-turn contradiction flags, and export clean PDF and Markdown briefs.

## Submission Integrity & Disclosures (Rule 7)

- **Open-Source Stack:** Built with [Next.js](https://nextjs.org/) (App Router), [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/), and [Vitest](https://vitest.dev/).
- **External APIs:** Optional server-side calls to Google Gemini (`generativelanguage.googleapis.com`) and Groq (`api.groq.com`), configured via environment variables (`GEMINI_API_KEY`, `GROQ_API_KEY`). No client data is persisted on the server.
- **AI-Assisted Development Disclosure:** AI coding assistants were used during ideation, scaffolding, test authoring, and documentation review. All architecture decisions, verification logic, tests, and live QA checks were reviewed and verified by The Mavericks team.
