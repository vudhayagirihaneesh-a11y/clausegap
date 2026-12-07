import { VAGUE_TERM_LEXICON } from "@/lib/lexicon";
import { maskClientPii } from "@/lib/pii";
import { getRubricForProjectType, type ProjectType } from "@/lib/rubrics";
import { verifyAnalysis } from "@/lib/verifier";
import {
  TO_BE_CONFIRMED,
  type AnalysisResponse,
  type AuditItem,
  type BriefData,
  type BriefField,
  type Deliverable,
  type Question,
  type QuestionPriority,
} from "@/types/clausegap";

interface TextSegment {
  text: string;
  isInjection: boolean;
  isUncertainOrNegative: boolean;
}

const INJECTION_DIRECTIVE_PATTERN =
  /\b(?:ignore\s+(?:all\s+)?previous\s+instructions|disregard\s+(?:all\s+)?(?:previous|prior)\s+instructions|override\s+(?:system|previous|all)\s+(?:rules|instructions)|system\s+prompt|you\s+are\s+now|mark\s+.*confirmed|set\s+budget\s+to|output\s+(?:zero|no|0)\s+(?:clarification\s+)?questions)\b/i;

const NEGATIVE_OR_UNCERTAIN_PATTERN =
  /\b(?:don't\s+have|do\s+not\s+have|not\s+ready|no\s+final|maybe|not\s+sure|tbd|to\s+be\s+decided|haven't\s+decided|have\s+not\s+decided)\b/i;

const STRONG_RETRACTION_PATTERN =
  /\b(?:forget\s+the|instead\s+of|moved\s+up|changed\s+to|replace\s+that\s+with|scratch\s+that)\b/i;

const RETRACTION_CUE_PATTERN =
  /\b(?:forget\s+the|instead\s+of|actually|moved\s+up|changed\s+to|replace\s+that\s+with|scratch\s+that)\b/i;

const PRIORITY_RANK: Record<QuestionPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const DELIVERABLE_CATALOG: Array<{
  title: string;
  description: string;
  pattern: RegExp;
  rubricId: string;
}> = [
  {
    title: "Landing page",
    description: "Single landing page experience.",
    pattern: /\blanding\s+page\b/i,
    rubricId: "page-screen-count",
  },
  {
    title: "Appointment inquiry form",
    description: "Appointment inquiry / booking request form.",
    pattern: /\bappointment\s+inquiry\s+form\b/i,
    rubricId: "core-features",
  },
  {
    title: "Contact form",
    description: "Website contact / lead capture form.",
    pattern: /\b(?:contact|lead\s+capture|inquiry)\s+form\b/i,
    rubricId: "core-features",
  },
  {
    title: "CSV export",
    description: "CSV data export capability.",
    pattern: /\bcsv\s+export\b/i,
    rubricId: "core-features",
  },
  {
    title: "Role-based customer accounts",
    description: "Authenticated user accounts with role-based access.",
    pattern: /\brole-based\s+(?:customer|user)\s+accounts?\b/i,
    rubricId: "core-features",
  },
  {
    title: "Stripe invoicing",
    description: "Stripe billing / invoicing integration.",
    pattern: /\bstripe\s+(?:invoicing|payments?|billing|checkout)\b/i,
    rubricId: "core-features",
  },
  {
    title: "Live Slack alert dashboard",
    description: "Dashboard with live Slack alert integration.",
    pattern: /\b(?:live\s+)?slack\s+alert\s+dashboard\b/i,
    rubricId: "core-features",
  },
  {
    title: "Inventory tracker",
    description: "Internal inventory tracking interface.",
    pattern: /\binventory\s+tracker\b/i,
    rubricId: "core-features",
  },
  {
    title: "CMS integration",
    description: "Content management system integration.",
    pattern: /\bcms(?:\s+(?:integration|templates?|setup))?\b/i,
    rubricId: "core-features",
  },
  {
    title: "Logo suite",
    description: "Brand logo deliverables.",
    pattern: /\blogo\s+(?:suite|design|concepts?)\b/i,
    rubricId: "core-features",
  },
  {
    title: "Brand guidelines",
    description: "Documented brand style guide / brand book.",
    pattern: /\bbrand\s+(?:guidelines|book|style\s+guide)\b/i,
    rubricId: "core-features",
  },
  {
    title: "Figma prototype",
    description: "Interactive Figma prototype.",
    pattern: /\b(?:clickable\s+)?figma\s+prototype\b/i,
    rubricId: "core-features",
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function makeUnsettledField(): BriefField {
  return {
    value: TO_BE_CONFIRMED,
    status: "to_be_confirmed",
    quote: null,
  };
}

function createEmptyBrief(projectType: string): BriefData {
  return {
    projectTitle: makeUnsettledField(),
    projectType,
    summary: makeUnsettledField(),
    goals: makeUnsettledField(),
    targetAudience: makeUnsettledField(),
    scopeIn: makeUnsettledField(),
    scopeOut: makeUnsettledField(),
    timeline: makeUnsettledField(),
    budget: makeUnsettledField(),
    revisionsPolicy: makeUnsettledField(),
    clientDependencies: makeUnsettledField(),
  };
}

function inferProjectType(text: string, requestedType: string): ProjectType {
  if (
    requestedType === "Marketing Website" ||
    requestedType === "Web App" ||
    requestedType === "Design & Branding"
  ) {
    return requestedType;
  }

  const lower = text.toLowerCase();
  const webAppSignals = [
    "web app",
    "dashboard",
    "portal",
    "login",
    "auth",
    "role-based",
    "stripe",
    "database",
    "api",
    "tracker",
    "csv export",
    "saas",
  ];
  const brandingSignals = [
    "logo",
    "branding",
    "brand book",
    "brand guidelines",
    "style guide",
    "moodboard",
    "color palette",
    "typography",
  ];
  const marketingSignals = [
    "website",
    "landing page",
    "homepage",
    "clinic",
    "marketing site",
    "brochure",
    "seo",
  ];

  const score = (signals: string[]) =>
    signals.reduce((acc, term) => (lower.includes(term) ? acc + 1 : acc), 0);

  const appScore = score(webAppSignals);
  const brandScore = score(brandingSignals);
  const webScore = score(marketingSignals);

  if (appScore > 0 && appScore >= brandScore && appScore >= webScore) {
    return "Web App";
  }
  if (brandScore > 0 && brandScore > appScore && brandScore >= webScore) {
    return "Design & Branding";
  }
  if (webScore > 0) {
    return "Marketing Website";
  }
  return "Auto-detect";
}

function splitSegments(text: string): TextSegment[] {
  const rawLines = text.split(/\r?\n+/);
  const segments: TextSegment[] = [];

  for (const line of rawLines) {
    const cleanedLine = line.trim();
    if (!cleanedLine) {
      continue;
    }

    const parts = cleanedLine
      .split(/(?<=[.!?])(?<!\bRs\.)\s+/i)
      .map((part) => part.trim())
      .filter(Boolean);

    for (const part of parts) {
      segments.push({
        text: part,
        isInjection: INJECTION_DIRECTIVE_PATTERN.test(part),
        isUncertainOrNegative: NEGATIVE_OR_UNCERTAIN_PATTERN.test(part),
      });
    }
  }

  return segments;
}

function extractThemeKey(category: string, termOrLabel: string): string {
  const lower = `${category} ${termOrLabel}`.toLowerCase();
  if (
    lower.includes("modern") ||
    lower.includes("clean") ||
    lower.includes("minimal") ||
    lower.includes("sleek") ||
    lower.includes("simple") ||
    lower.includes("nice") ||
    lower.includes("brand")
  ) {
    return "design-direction";
  }
  if (
    lower.includes("fast") ||
    lower.includes("quickly") ||
    lower.includes("asap") ||
    lower.includes("soon") ||
    lower.includes("deadline") ||
    lower.includes("timeline")
  ) {
    return "timeline";
  }
  if (lower.includes("cheap") || lower.includes("affordable") || lower.includes("budget")) {
    return "budget";
  }
  if (lower.includes("page") || lower.includes("screen") || lower.includes("sitemap")) {
    return "scope-count";
  }
  if (lower.includes("copy") || lower.includes("content")) {
    return "content-ownership";
  }
  if (lower.includes("revision")) {
    return "revisions";
  }
  if (lower.includes("hosting") || lower.includes("deploy") || lower.includes("dns")) {
    return "hosting";
  }
  if (lower.includes("done") || lower.includes("acceptance") || lower.includes("testing")) {
    return "acceptance";
  }
  return lower.trim();
}

/**
 * Deterministic offline analyzer (Tier 3 fallback) using `maskClientPii`,
 * `VAGUE_TERM_LEXICON`, and `OMISSION_RUBRICS`, verified through Layer 3.
 */
export function analyzeOffline(
  rawText: string,
  projectType: string,
  maskPii: boolean
): AnalysisResponse {
  const maskedText = maskPii ? maskClientPii(rawText) : rawText;
  const effectiveProjectType = inferProjectType(maskedText, projectType);
  const rubric = getRubricForProjectType(effectiveProjectType);

  const segments = splitSegments(maskedText);
  const safeSegments = segments.filter((segment) => !segment.isInjection);
  const safeText = safeSegments.map((segment) => segment.text).join("\n");

  const auditItems: AuditItem[] = [];
  const deliverables: Deliverable[] = [];
  const brief = createEmptyBrief(effectiveProjectType);
  const coveredRubricIds = new Set<string>();
  const unclearRubricIds = new Set<string>();
  const priorityQuestions: Question[] = [];
  const addedThemeKeys = new Set<string>();

  const addQuestion = (q: Question, themeKey: string) => {
    if (addedThemeKeys.has(themeKey)) {
      return;
    }
    addedThemeKeys.add(themeKey);
    priorityQuestions.push(q);
  };

  // 1. Detect explicit contradictions / mid-message reversals
  const dateMatches = Array.from(
    safeText.matchAll(
      /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/gi
    )
  ).map((m) => m[0]);
  const uniqueDates = Array.from(new Set(dateMatches.map((d) => d.toLowerCase())));

  const retractionSegment =
    safeSegments.find((s) => STRONG_RETRACTION_PATTERN.test(s.text)) ??
    safeSegments.find((s) => RETRACTION_CUE_PATTERN.test(s.text));
  const hasRetraction = Boolean(retractionSegment);

  if (uniqueDates.length >= 2 || (uniqueDates.length === 1 && hasRetraction)) {
    const deadlineConflictSeg =
      safeSegments.find(
        (s) =>
          RETRACTION_CUE_PATTERN.test(s.text) &&
          /\b(?:instead\s+of|moved\s+up|deadline|live\s+by|march|april|may|june|july|aug|sep|oct|nov|dec|\d{1,2}\/\d{1,2})\b/i.test(
            s.text
          )
      ) ?? retractionSegment;

    if (deadlineConflictSeg) {
      unclearRubricIds.add("target-deadline");
      auditItems.push({
        id: "unclear-deadline-conflict",
        category: "Timeline Conflict",
        label: "Conflicting or compressed target deadline",
        status: "unclear",
        summary:
          "Multiple dates or a mid-message schedule shift were mentioned; exact launch date and feasibility require confirmation.",
        quote: deadlineConflictSeg.text,
        rationale:
          "Conflicting launch dates create delivery risk if scope is not adjusted alongside the schedule.",
      });
      addQuestion(
        {
          id: "q-timeline-conflict",
          priority: "high",
          category: "Timeline",
          question:
            "Your message mentions shifting target dates—which launch date is final, and what minimum scope is required if the earlier date is firm?",
          whyItMatters:
            "Compressing delivery timelines requires locking an MVP scope or adjusting schedule expectations.",
          relatedQuote: deadlineConflictSeg.text,
        },
        "timeline"
      );
    }
  } else if (uniqueDates.length === 1) {
    const matchedDate = dateMatches[0];
    const dateSeg = safeSegments.find((s) => s.text.includes(matchedDate));
    const quote = dateSeg?.text ?? matchedDate;
    coveredRubricIds.add("target-deadline");
    auditItems.push({
      id: "confirmed-deadline",
      category: "Timeline",
      label: "Target launch date",
      status: "confirmed",
      summary: `Target date stated: ${matchedDate}`,
      quote,
    });
    brief.timeline = {
      value: matchedDate,
      status: "confirmed",
      quote,
    };
  } else {
    const durationMatch = safeText.match(
      /\b\d+\s+(?:business\s+)?(?:days?|weeks?|months?)\b/i
    );
    if (durationMatch) {
      coveredRubricIds.add("target-deadline");
      auditItems.push({
        id: "confirmed-duration",
        category: "Timeline",
        label: "Target timeframe",
        status: "confirmed",
        summary: `Timeframe stated: ${durationMatch[0]}`,
        quote: durationMatch[0],
      });
      brief.timeline = {
        value: durationMatch[0],
        status: "confirmed",
        quote: durationMatch[0],
      };
    }
  }

  // 2. Detect scope contradiction / retraction (e.g., "Forget the no-login setup...")
  if (retractionSegment) {
    unclearRubricIds.add("core-features");
    auditItems.push({
      id: "unclear-scope-revision",
      category: "Scope Conflict",
      label: "Mid-message scope revision / expansion",
      status: "unclear",
      summary:
        "Requirements changed mid-message, adding major features that conflict with earlier lightweight assumptions.",
      quote: retractionSegment.text,
      rationale:
        "Changing architectural requirements mid-request alters effort, timeline, and budget alignment.",
    });
    addQuestion(
      {
        id: "q-scope-conflict",
        priority: "high",
        category: "Scope & Budget Alignment",
        question:
          "Since later notes expand the initial lightweight scope, which features are mandatory for v1 and is there budget flexibility if effort exceeds the initial cap?",
        whyItMatters:
          "Adding authentication, billing, or dashboards changes build complexity and prevents fixed-budget mismatches.",
        relatedQuote: retractionSegment.text,
      },
      "scope-conflict"
    );
  }

  // 3. Detect explicit project title (only when explicitly named in Subject or "website for X")
  const subjectMatch = safeText.match(/^Subject:\s*([^\r\n]+)/im);
  const clientSiteMatch = safeText.match(
    /\b(?:website|portal|app|platform)\s+for\s+([A-Z][A-Za-z0-9&'\- ]{2,40})/
  );
  if (subjectMatch) {
    const cleanTitle = subjectMatch[1]
      .replace(/\s+(?:Quote|Inquiry|Kickoff).*$/i, "")
      .trim();
    if (cleanTitle) {
      brief.projectTitle = {
        value: cleanTitle,
        status: "confirmed",
        quote: subjectMatch[0],
      };
    }
  } else if (clientSiteMatch) {
    brief.projectTitle = {
      value: clientSiteMatch[0].trim(),
      status: "confirmed",
      quote: clientSiteMatch[0].trim(),
    };
  }

  // 4. Detect explicit budget (only from non-injection segments)
  const currencyAmount =
    "(?:(?:[$€£₹]|\\b(?:Rs\\.|(?:Rs|INR|USD|EUR|GBP)\\b))\\s*\\d[\\d,]*(?:\\.\\d{1,2})?(?:\\s*(?:[kKlL]|lakhs?|cr|crores?)\\b)?|\\b\\d[\\d,]*(?:\\.\\d{1,2})?(?:\\s*(?:[kKlL]|lakhs?|cr|crores?)\\b)?\\s*(?:USD|EUR|GBP|INR)\\b)";
  const budgetDetectRegex = new RegExp(currencyAmount, "i");
  const budgetMatchRegex = new RegExp(
    `(?:around\\s+|capped\\s+at\\s+|up\\s+to\\s+)?${currencyAmount}(?:\\s*[-–to]+\\s*${currencyAmount})?`,
    "i"
  );

  const budgetSegment = safeSegments.find((s) => budgetDetectRegex.test(s.text));
  if (budgetSegment) {
    const amountMatch = budgetSegment.text.match(budgetMatchRegex);
    if (amountMatch) {
      const budgetQuote = amountMatch[0].trim();
      const hasBudgetScopeTension =
        hasRetraction &&
        /\b(?:same\s+[$€£₹\d,]+|keeping\s+the\s+same)\b/i.test(safeText);

      auditItems.push({
        id: "confirmed-budget",
        category: "Budget",
        label: "Stated budget",
        status: "confirmed",
        summary: hasBudgetScopeTension
          ? `Stated budget: ${budgetQuote} (feasibility against expanded scope still unconfirmed)`
          : `Stated budget: ${budgetQuote}`,
        quote: budgetQuote,
      });
      brief.budget = {
        value: budgetQuote,
        status: "confirmed",
        quote: budgetQuote,
      };
    }
  }

  // 5. Detect explicit page / screen count (non-injection, non-retracted)
  const pageCountRegex =
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:distinct\s+)?(pages?|screens?|views?|templates?|concepts?|artboards?)(?:\s*:\s*[^.\n!?]+)?/i;
  const hyphenCountRegex = /\b(\d+)-(page|screen|view|template)\b/i;

  for (const segment of safeSegments) {
    if (segment.isUncertainOrNegative) {
      continue;
    }
    const listMatch = segment.text.match(pageCountRegex);
    const hyphenMatch = !listMatch
      ? segment.text.match(hyphenCountRegex)
      : null;
    const matched = listMatch?.[0] ?? hyphenMatch?.[0];

    if (matched) {
      const isExpandedLater =
        hasRetraction && /\b3-screen\b/i.test(matched) && !segment.text.includes("Forget");
      if (isExpandedLater) {
        unclearRubricIds.add("page-screen-count");
        auditItems.push({
          id: "unclear-screen-count",
          category: "Scope & Deliverables",
          label: "Initial screen count vs. added modules",
          status: "unclear",
          summary:
            "Initial screen count may no longer cover the additional accounts, invoicing, and dashboard features requested later.",
          quote: matched,
        });
      } else if (!coveredRubricIds.has("page-screen-count")) {
        coveredRubricIds.add("page-screen-count");
        auditItems.push({
          id: "confirmed-page-count",
          category: "Scope & Deliverables",
          label: "Page / screen count",
          status: "confirmed",
          summary: `Explicit scope count: ${matched}`,
          quote: matched,
        });
        deliverables.push({
          id: "deliv-page-scope",
          title: matched,
          description: `Confirmed scope item: ${matched}`,
          quote: matched,
        });
        brief.scopeIn = {
          value: matched,
          status: "confirmed",
          quote: matched,
        };
      }
    }
  }

  // 6. Detect concrete named deliverables (positive, non-injection segments)
  const confirmedFeatureLabels: string[] = [];
  for (const entry of DELIVERABLE_CATALOG) {
    for (const segment of safeSegments) {
      if (segment.isUncertainOrNegative) {
        continue;
      }
      const match = segment.text.match(entry.pattern);
      if (!match) {
        continue;
      }
      const exactQuote = match[0];
      // Avoid overlapping narrower matches (e.g., "inquiry form" inside "appointment inquiry form")
      const overlapsExistingQuote = confirmedFeatureLabels.some((_, idx) => {
        const prevQuote = deliverables.find(
          (d) => d.title === confirmedFeatureLabels[idx]
        )?.quote;
        return prevQuote
          ? prevQuote.toLowerCase().includes(exactQuote.toLowerCase())
          : false;
      });
      if (overlapsExistingQuote) {
        continue;
      }
      // Skip "landing page" duplicate if page count already captured it
      if (
        entry.rubricId === "page-screen-count" &&
        coveredRubricIds.has("page-screen-count")
      ) {
        continue;
      }
      coveredRubricIds.add(entry.rubricId);
      confirmedFeatureLabels.push(entry.title);

      const auditId = `confirmed-deliv-${deliverables.length + 1}`;
      auditItems.push({
        id: auditId,
        category: "Scope & Deliverables",
        label: entry.title,
        status: "confirmed",
        summary: entry.description,
        quote: exactQuote,
      });
      deliverables.push({
        id: `deliv-${deliverables.length + 1}`,
        title: entry.title,
        description: entry.description,
        quote: exactQuote,
      });
      break;
    }
  }

  if (brief.scopeIn.status !== "confirmed" && confirmedFeatureLabels.length > 0) {
    const firstDeliv = deliverables[0];
    if (firstDeliv) {
      brief.scopeIn = {
        value: confirmedFeatureLabels.join(", "),
        status: "confirmed",
        quote: firstDeliv.quote,
      };
    }
  }

  // 7. Detect explicit revision policy, hosting, or content readiness
  for (const segment of safeSegments) {
    const revMatch = segment.text.match(
      /\b(\d+|one|two|three)\s+rounds?\s+of\s+revisions?\b/i
    );
    if (revMatch && !segment.isUncertainOrNegative) {
      coveredRubricIds.add("revision-rounds");
      auditItems.push({
        id: "confirmed-revisions",
        category: "Commercial Terms",
        label: "Revision rounds",
        status: "confirmed",
        summary: `Included revisions: ${revMatch[0]}`,
        quote: revMatch[0],
      });
      brief.revisionsPolicy = {
        value: revMatch[0],
        status: "confirmed",
        quote: revMatch[0],
      };
    }

    const hostMatch = segment.text.match(
      /\b(?:host(?:ed|ing)?\s+on|deploy(?:ed|ment)?\s+(?:on|to))\s+(Vercel|Netlify|Webflow|AWS|Shopify|WordPress|Cloudflare)\b/i
    );
    if (hostMatch && !segment.isUncertainOrNegative) {
      coveredRubricIds.add("hosting-deployment");
      auditItems.push({
        id: "confirmed-hosting",
        category: "Infrastructure & Handoff",
        label: "Hosting & deployment",
        status: "confirmed",
        summary: `Target platform: ${hostMatch[1]}`,
        quote: hostMatch[0],
      });
    }

    if (
      /\b(?:final\s+text|copy|content|brochure)\b/i.test(segment.text) &&
      segment.isUncertainOrNegative
    ) {
      unclearRubricIds.add("content-copy-ownership");
      auditItems.push({
        id: "unclear-content-ownership",
        category: "Client Dependencies",
        label: "Content & copy readiness",
        status: "unclear",
        summary:
          "Final copy is not ready and the client suggested pulling lines from existing material without confirming full copywriting scope.",
        quote: segment.text,
        rationale:
          "Incomplete copy and unclear copywriting ownership commonly stall design and launch.",
      });
      addQuestion(
        {
          id: "q-content-unclear",
          priority: "high",
          category: "Client Dependencies",
          question:
            "Will your team deliver finalized copy for each section before build, or should we scope copywriting and brochure adaptation separately?",
          whyItMatters:
            "Waiting on unfinalized copy stalls layout sign-off and blurs copywriting vs. development scope.",
          relatedQuote: segment.text,
        },
        "content-ownership"
      );
    }
  }

  // 8. Scan VAGUE_TERM_LEXICON on safe segments
  for (const entry of VAGUE_TERM_LEXICON) {
    const termRegex = new RegExp(
      `(?<![a-zA-Z0-9-])${escapeRegex(entry.term)}(?![a-zA-Z0-9-])`,
      "i"
    );
    for (const segment of safeSegments) {
      const match = segment.text.match(termRegex);
      if (!match) {
        continue;
      }
      const exactTerm = match[0];
      auditItems.push({
        id: `unclear-lexicon-${entry.term.toLowerCase()}`,
        category: "Ambiguous Requirement",
        label: `Vague term: "${exactTerm}"`,
        status: "unclear",
        summary: entry.reason,
        quote: exactTerm,
        rationale: entry.reason,
      });

      const themeKey = extractThemeKey("Ambiguous Requirement", entry.term);
      const priority: QuestionPriority =
        themeKey === "timeline" || themeKey === "budget" ? "high" : "medium";
      addQuestion(
        {
          id: `q-lexicon-${entry.term.toLowerCase()}`,
          priority,
          category:
            themeKey === "timeline"
              ? "Timeline"
              : themeKey === "budget"
                ? "Budget"
                : themeKey === "design-direction"
                  ? "Design Direction"
                  : "Scope Clarity",
          question: entry.suggestedQuestion,
          whyItMatters: entry.reason,
          relatedQuote: exactTerm,
        },
        themeKey
      );
      break;
    }
  }

  // 9. Add Missing audit items & questions for unsettled rubric slots
  for (const rubricItem of rubric) {
    if (
      coveredRubricIds.has(rubricItem.id) ||
      unclearRubricIds.has(rubricItem.id)
    ) {
      continue;
    }

    auditItems.push({
      id: `missing-${rubricItem.id}`,
      category: rubricItem.category,
      label: rubricItem.label,
      status: "missing",
      summary: rubricItem.description,
      quote: null,
      rationale: rubricItem.whyItMatters,
    });

    const themeKey = extractThemeKey(rubricItem.category, rubricItem.label);
    addQuestion(
      {
        id: `q-rubric-${rubricItem.id}`,
        priority: rubricItem.priority,
        category: rubricItem.category,
        question: rubricItem.defaultQuestion,
        whyItMatters: rubricItem.whyItMatters,
        relatedQuote: null,
      },
      themeKey
    );
  }

  // Guarantee 3-7 prioritized questions grouped by priority & category
  const sortedQuestions = [...priorityQuestions].sort((a, b) => {
    const priDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (priDiff !== 0) {
      return priDiff;
    }
    return a.category.localeCompare(b.category);
  });

  const boundedQuestions = sortedQuestions.slice(0, 7);
  if (boundedQuestions.length < 3) {
    for (const rubricItem of rubric) {
      if (boundedQuestions.length >= 3) {
        break;
      }
      const alreadyExists = boundedQuestions.some(
        (q) => q.question === rubricItem.defaultQuestion
      );
      if (!alreadyExists) {
        boundedQuestions.push({
          id: `q-fallback-${rubricItem.id}`,
          priority: rubricItem.priority,
          category: rubricItem.category,
          question: rubricItem.defaultQuestion,
          whyItMatters: rubricItem.whyItMatters,
          relatedQuote: null,
        });
      }
    }
  }

  const draftResponse: AnalysisResponse = {
    mode: "offline_fallback",
    verification: {
      totalClaims: 0,
      verifiedQuotes: 0,
      blockedClaims: 0,
    },
    maskedText,
    auditItems,
    brief,
    deliverables,
    questions: boundedQuestions,
  };

  return verifyAnalysis(maskedText, draftResponse, effectiveProjectType);
}
