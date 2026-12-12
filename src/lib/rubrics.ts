import type {
  AuditItem,
  BriefData,
  CategoryReadiness,
  QuestionPriority,
  ScopeExclusionItem,
} from "@/types/clausegap";

/**
 * Supported project tracks for ClauseGap omission checklists.
 */
export type ProjectType =
  | "Auto-detect"
  | "Marketing Website"
  | "Web App"
  | "Design & Branding";

export const PROJECT_TYPES: ProjectType[] = [
  "Auto-detect",
  "Marketing Website",
  "Web App",
  "Design & Branding",
];

/**
 * Single checklist item evaluated against a client request to surface
 * missing scope, ownership, timeline, or acceptance details.
 */
export interface RubricChecklistItem {
  id: string;
  category: string;
  label: string;
  description: string;
  priority: QuestionPriority;
  defaultQuestion: string;
  whyItMatters: string;
}

type ChecklistOverride = Partial<Omit<RubricChecklistItem, "id">>;

const BASE_CHECKLIST: RubricChecklistItem[] = [
  {
    id: "page-screen-count",
    category: "Scope & Deliverables",
    label: "Page / screen count",
    description:
      "Exact number of pages, views, templates, or artboards included in scope.",
    priority: "high",
    defaultQuestion:
      "How many distinct pages, screens, or deliverables are included in this initial scope?",
    whyItMatters:
      "Unbounded page or screen counts are the most common source of quiet scope creep after kickoff.",
  },
  {
    id: "core-features",
    category: "Functional Scope",
    label: "Core features",
    description:
      "Concrete functional requirements, integrations, forms, or interactive flows.",
    priority: "high",
    defaultQuestion:
      "What specific features, user flows, or third-party integrations are mandatory for launch?",
    whyItMatters:
      "High-level descriptions hide technical complexity like auth, payments, CMS, or custom APIs.",
  },
  {
    id: "content-copy-ownership",
    category: "Client Dependencies",
    label: "Content & copy ownership",
    description:
      "Who writes, edits, and delivers final text, photography, and product data.",
    priority: "high",
    defaultQuestion:
      "Will you provide finalized copy and imagery before design/build, or do you need copywriting and content sourcing included?",
    whyItMatters:
      "Waiting on client copy stalls timelines and creates unbudgeted copywriting work.",
  },
  {
    id: "brand-assets",
    category: "Design Inputs",
    label: "Brand assets",
    description:
      "Availability of logo files, color palette, typography, and brand guidelines.",
    priority: "medium",
    defaultQuestion:
      "Do you have existing brand guidelines, vector logos, fonts, and visual assets ready to share?",
    whyItMatters:
      "Missing brand foundations can turn an implementation project into an unquoted branding engagement.",
  },
  {
    id: "target-deadline",
    category: "Timeline",
    label: "Target deadline",
    description:
      "Specific launch date, milestone dates, and client review turnaround expectations.",
    priority: "high",
    defaultQuestion:
      "What is your target launch date, and are there external milestones or review windows we need to align with?",
    whyItMatters:
      "Realistic scheduling requires a firm target date and mutual agreement on feedback turnaround.",
  },
  {
    id: "revision-rounds",
    category: "Commercial Terms",
    label: "Revision rounds",
    description:
      "Number of included feedback/revision cycles and how out-of-scope edits are billed.",
    priority: "medium",
    defaultQuestion:
      "How many rounds of revisions should be included per milestone, and who has final sign-off authority?",
    whyItMatters:
      "Unlimited or undefined revisions erode margins and delay final project sign-off.",
  },
  {
    id: "hosting-deployment",
    category: "Infrastructure & Handoff",
    label: "Hosting & deployment",
    description:
      "Where the solution will be hosted, domain/DNS access, and deployment ownership.",
    priority: "medium",
    defaultQuestion:
      "Where will this be hosted and deployed, and who owns the hosting, domain, and production accounts?",
    whyItMatters:
      "Account access, environment setup, and ongoing hosting costs must be clear before handoff.",
  },
  {
    id: "definition-of-done",
    category: "Acceptance Criteria",
    label: "Definition of done",
    description:
      "Objective criteria for final acceptance, testing, handoff, and project completion.",
    priority: "medium",
    defaultQuestion:
      "What specific acceptance criteria or deliverables must be met for us to consider the project complete?",
    whyItMatters:
      "Clear completion criteria prevent endless post-launch tweaks and ensure smooth final invoicing.",
  },
];

function buildChecklist(
  overrides: Record<string, ChecklistOverride> = {}
): RubricChecklistItem[] {
  return BASE_CHECKLIST.map((item) => ({
    ...item,
    ...(overrides[item.id] ?? {}),
  }));
}

/**
 * Omission checklists keyed by project type so ClauseGap can flag missing
 * requirements tailored to the engagement track.
 */
export const OMISSION_RUBRICS: Record<ProjectType, RubricChecklistItem[]> = {
  "Auto-detect": buildChecklist(),
  "Marketing Website": buildChecklist({
    "page-screen-count": {
      label: "Page count & sitemap",
      description:
        "Confirmed list of marketing pages (e.g., Home, About, Services, Pricing, Contact) and CMS templates.",
      defaultQuestion:
        "Which exact pages and CMS collection templates (such as blog posts or case studies) need to be built?",
    },
    "core-features": {
      label: "Core website features",
      description:
        "Lead forms, CMS editing, analytics, SEO setup, booking embeds, or multilingual support.",
      defaultQuestion:
        "Beyond static pages, do you need a CMS, lead capture forms, CRM/analytics integrations, or booking widgets?",
    },
    "hosting-deployment": {
      label: "Hosting, domain & DNS",
      description:
        "Preferred hosting platform (e.g., Vercel, Webflow, Netlify), custom domain, and SSL/DNS setup.",
      defaultQuestion:
        "Which hosting platform and domain registrar are you using, and will we have DNS access for launch?",
    },
    "definition-of-done": {
      label: "Launch & QA criteria",
      description:
        "Responsive breakpoints, SEO metadata, form testing, and live production deployment.",
      defaultQuestion:
        "Does 'done' require live deployment on your custom domain with verified form submissions, SEO tags, and mobile QA?",
    },
  }),
  "Web App": buildChecklist({
    "page-screen-count": {
      label: "Screen & user-flow count",
      description:
        "Number of authenticated views, dashboards, modals, and role-based screens.",
      defaultQuestion:
        "How many distinct app screens, user roles, and core workflows are needed in this release?",
    },
    "core-features": {
      label: "Core app functionality",
      description:
        "Authentication, database persistence, APIs, payments, notifications, and admin tools.",
      defaultQuestion:
        "Which functional modules—such as auth, roles, database CRUD, billing, or external APIs—are in v1 scope?",
    },
    "content-copy-ownership": {
      label: "Copy, seed data & legal text",
      description:
        "Ownership of UI microcopy, onboarding text, sample/seed data, and privacy/terms pages.",
      defaultQuestion:
        "Who will supply UI copy, onboarding messaging, seed data, and any required legal/privacy copy?",
    },
    "hosting-deployment": {
      label: "Hosting, CI/CD & environments",
      description:
        "Cloud provider, database hosting, staging vs. production environments, and env secrets.",
      defaultQuestion:
        "Where will the app and database be hosted, and do you require separate staging and production environments?",
    },
    "definition-of-done": {
      label: "Testing & production acceptance",
      description:
        "Automated test coverage, UAT sign-off, error monitoring, and source repository handoff.",
      defaultQuestion:
        "What acceptance testing, bug-fix window, and repository/documentation handoff define completion?",
    },
  }),
  "Design & Branding": buildChecklist({
    "page-screen-count": {
      label: "Deliverable & screen count",
      description:
        "Exact number of logo concepts, brand collateral items, or Figma screens/components.",
      defaultQuestion:
        "How many logo concepts, collateral templates, or UI screens/artboards are included in the engagement?",
    },
    "core-features": {
      label: "Core brand deliverables",
      description:
        "Logo suite, typography/color system, brand book, social templates, or interactive prototype.",
      defaultQuestion:
        "Which specific deliverables do you need—logo suite, style guide, social/print templates, or clickable Figma prototypes?",
    },
    "content-copy-ownership": {
      label: "Messaging & brand copy",
      description:
        "Whether taglines, brand voice guidelines, and layout copy are client-provided or included.",
      defaultQuestion:
        "Are brand messaging, taglines, and placeholder copy provided by your team, or should copywriting be scoped separately?",
    },
    "brand-assets": {
      label: "Existing assets & references",
      description:
        "Current logos, product screenshots, moodboards, and competitor references to build from.",
      defaultQuestion:
        "Are there any existing brand elements we must retain, plus moodboards or visual references you admire?",
    },
    "hosting-deployment": {
      label: "Asset hosting & file handoff",
      description:
        "How source files, fonts, and brand kits are delivered and hosted (e.g., Figma, cloud drive, brand portal).",
      defaultQuestion:
        "In what formats and shared workspace (such as Figma, SVG/EPS/PDF packages, or a hosted brand portal) should final assets be delivered?",
    },
    "definition-of-done": {
      label: "Final file & license sign-off",
      description:
        "Approved master source files, export formats, font licensing clarity, and final stakeholder sign-off.",
      defaultQuestion:
        "Does completion mean final sign-off on the brand guide and delivery of editable source files and print/web exports?",
    },
  }),
};

/**
 * Resolves the checklist for a project type string, falling back to
 * `Auto-detect` when the value is unrecognized.
 */
export function getRubricForProjectType(
  projectType: string
): RubricChecklistItem[] {
  if (projectType in OMISSION_RUBRICS) {
    return OMISSION_RUBRICS[projectType as ProjectType];
  }
  return OMISSION_RUBRICS["Auto-detect"];
}

function resolveProjectTrack(projectType: string): ProjectType {
  if (projectType in OMISSION_RUBRICS) {
    return projectType as ProjectType;
  }
  return "Auto-detect";
}

/**
 * Groups audit items by rubric/commercial category and calculates per-category
 * readiness percentages (`Math.round((confirmed / total) * 100)`).
 */
export function computeCategoryReadiness(
  auditItems: AuditItem[],
  projectType: string
): CategoryReadiness[] {
  const rubric = getRubricForProjectType(projectType);
  const categoryOrder: string[] = [];
  const seenOrder = new Set<string>();

  for (const item of rubric) {
    if (!seenOrder.has(item.category)) {
      seenOrder.add(item.category);
      categoryOrder.push(item.category);
    }
  }

  const buckets = new Map<
    string,
    { confirmed: number; unclear: number; missing: number }
  >();

  for (const item of auditItems) {
    const category =
      typeof item.category === "string" && item.category.trim().length > 0
        ? item.category.trim()
        : "General";
    if (!seenOrder.has(category)) {
      seenOrder.add(category);
      categoryOrder.push(category);
    }
    const current = buckets.get(category) ?? {
      confirmed: 0,
      unclear: 0,
      missing: 0,
    };
    if (item.status === "confirmed") current.confirmed += 1;
    else if (item.status === "unclear") current.unclear += 1;
    else current.missing += 1;
    buckets.set(category, current);
  }

  const results: CategoryReadiness[] = [];
  for (const category of categoryOrder) {
    const counts = buckets.get(category);
    if (!counts) {
      continue;
    }
    const total = counts.confirmed + counts.unclear + counts.missing;
    if (total === 0) {
      continue;
    }
    results.push({
      category,
      confirmed: counts.confirmed,
      unclear: counts.unclear,
      missing: counts.missing,
      total,
      readinessPct: Math.round((counts.confirmed / total) * 100),
    });
  }

  return results;
}

const EXCLUSION_TEMPLATES: Record<
  string,
  Record<ProjectType, string>
> = {
  "page-screen-count": {
    "Auto-detect":
      "Additional pages, screens, or layout variations beyond confirmed scope are not included until confirmed.",
    "Marketing Website":
      "Additional marketing pages, CMS templates, or landing variations beyond confirmed scope are not included until confirmed.",
    "Web App":
      "Additional authenticated screens, admin views, or multi-role workflows beyond confirmed scope are not included until confirmed.",
    "Design & Branding":
      "Additional logo concepts, collateral templates, or extra Figma artboards beyond confirmed scope are not included until confirmed.",
  },
  "core-features": {
    "Auto-detect":
      "Unconfirmed custom features, third-party integrations, auth flows, or interactive modules are not included until confirmed.",
    "Marketing Website":
      "Custom CMS editing, CRM/analytics integrations, booking embeds, and multilingual setup are not included until confirmed.",
    "Web App":
      "Authentication, role permissions, billing/Stripe integration, database persistence, and external APIs are not included until confirmed.",
    "Design & Branding":
      "Clickable prototypes, social/print templates, and motion or bespoke illustration suites are not included until confirmed.",
  },
  "content-copy-ownership": {
    "Auto-detect":
      "Copywriting, final text, and brand photography sourcing are not included until confirmed.",
    "Marketing Website":
      "Copywriting, final text, and brand photography sourcing are not included until confirmed.",
    "Web App":
      "UI microcopy, onboarding messaging, seed datasets, and legal/privacy copywriting are not included until confirmed.",
    "Design & Branding":
      "Brand messaging, taglines, voice guidelines, and final layout copywriting are not included until confirmed.",
  },
  "brand-assets": {
    "Auto-detect":
      "Custom logo design, brand style guides, typography systems, and stock asset licensing are not included until confirmed.",
    "Marketing Website":
      "Logo design, brand palette/typography creation, and paid stock photography licensing are not included until confirmed.",
    "Web App":
      "Custom brand identity design, icon sets, and UI visual system creation from scratch are not included until confirmed.",
    "Design & Branding":
      "Original brand identity extensions, custom illustration, and paid font/stock licensing are not included until confirmed.",
  },
  "target-deadline": {
    "Auto-detect":
      "Expedited rush turnaround or guaranteed milestone launch dates are not included until confirmed.",
    "Marketing Website":
      "Expedited rush launch or guaranteed event-date delivery is not included until confirmed.",
    "Web App":
      "Expedited sprint delivery or guaranteed demo/launch dates without phased milestones are not included until confirmed.",
    "Design & Branding":
      "Rush concept turnaround or guaranteed print/campaign launch dates are not included until confirmed.",
  },
  "revision-rounds": {
    "Auto-detect":
      "Unlimited or additional revision rounds beyond confirmed scope are not included until confirmed.",
    "Marketing Website":
      "Unlimited or additional revision rounds beyond confirmed scope are not included until confirmed.",
    "Web App":
      "Unlimited or additional revision rounds and post-feedback feature rewrites are not included until confirmed.",
    "Design & Branding":
      "Unlimited or additional revision rounds and extra concept directions are not included until confirmed.",
  },
  "hosting-deployment": {
    "Auto-detect":
      "Hosting setup, domain/DNS configuration, deployment pipelines, and ongoing maintenance are not included until confirmed.",
    "Marketing Website":
      "Hosting account setup, domain/DNS migration, SSL configuration, and ongoing maintenance are not included until confirmed.",
    "Web App":
      "Cloud infrastructure provisioning, database hosting, CI/CD pipelines, and staging/production ops are not included until confirmed.",
    "Design & Branding":
      "Paid font licensing, brand-portal hosting, and print-vendor production coordination are not included until confirmed.",
  },
  "definition-of-done": {
    "Auto-detect":
      "Post-launch support retainers, extended QA windows, and unspecified handoff deliverables are not included until confirmed.",
    "Marketing Website":
      "Post-launch SEO retainers, ongoing A/B testing, and post-handoff content updates are not included until confirmed.",
    "Web App":
      "Extended UAT bug-fix windows, load testing, and ongoing production SLA support are not included until confirmed.",
    "Design & Branding":
      "Post-sign-off file conversions, press checks, and ongoing brand retainer support are not included until confirmed.",
  },
  budget: {
    "Auto-detect":
      "Fixed pricing lock, milestone billing terms, and third-party tool/API fees are not included until confirmed.",
    "Marketing Website":
      "Fixed pricing lock, milestone billing terms, and paid CMS/plugin subscriptions are not included until confirmed.",
    "Web App":
      "Fixed pricing lock, milestone billing terms, and third-party SaaS/API usage costs are not included until confirmed.",
    "Design & Branding":
      "Fixed pricing lock, milestone billing terms, and commercial font/stock licensing fees are not included until confirmed.",
  },
};

const EXCLUSION_SLOT_MATCHERS: Record<
  string,
  {
    pattern: RegExp;
    isBriefConfirmed?: (brief: BriefData) => boolean;
  }
> = {
  "page-screen-count": {
    pattern:
      /\b(page[\s/-]*screen[\s/-]*count|page\s*count|screen\s*count|user-flow\s*count|deliverable\s*&\s*screen\s*count|sitemap|number\s*of\s*pages|pages?\s*&\s*sitemap|page\s*or\s*screen|pages?\s*\/\s*screens?|page\s*list)\b/i,
    isBriefConfirmed: (brief) =>
      brief.scopeIn.status === "confirmed" &&
      /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|landing\s*page|pages?|screens?)\b/i.test(
        brief.scopeIn.value
      ),
  },
  "core-features": {
    pattern:
      /\b(core\s*(?:website\s*|app\s*|brand\s*)?(?:features?|functionality|deliverables?)|functional\s*scope|features?\s*(?:&|and)\s*integrations?|required\s*features?|feature\s*list|key\s*features?)\b/i,
  },
  "content-copy-ownership": {
    pattern:
      /\b(content\s*(?:&|and)?\s*copy|copy\s*ownership|content\s*ownership|copywriting|seed\s*data|messaging\s*(?:&|and)?\s*brand\s*copy|final\s*text|copy\s*(?:&|and)\s*imagery)\b/i,
    isBriefConfirmed: (brief) =>
      brief.clientDependencies.status === "confirmed" &&
      /\b(copy|content|text|copywriting)\b/i.test(
        brief.clientDependencies.value
      ),
  },
  "brand-assets": {
    pattern:
      /\b(brand\s*(?:assets?|guidelines?|kit)|existing\s*assets?|visual\s*assets?|design\s*inputs?|logo\s*files?|design\s*assets?)\b/i,
    isBriefConfirmed: (brief) =>
      brief.clientDependencies.status === "confirmed" &&
      /\b(brand|logo|assets?|fonts?|guidelines)\b/i.test(
        brief.clientDependencies.value
      ),
  },
  "target-deadline": {
    pattern:
      /\b(target\s*deadline|launch\s*date|deadline|timeline|target\s*timeframe|schedule|delivery\s*date)\b/i,
    isBriefConfirmed: (brief) => brief.timeline.status === "confirmed",
  },
  "revision-rounds": {
    pattern:
      /\b(revision\s*rounds?|revisions?|feedback\s*cycles?|revision\s*policy)\b/i,
    isBriefConfirmed: (brief) => brief.revisionsPolicy.status === "confirmed",
  },
  "hosting-deployment": {
    pattern:
      /\b(hosting|deployment|domain\s*(?:&|and)?\s*dns|ci\/cd|asset\s*hosting|file\s*handoff)\b/i,
  },
  "definition-of-done": {
    pattern:
      /\b(definition\s*of\s*done|launch\s*&\s*qa|qa\s*criteria|acceptance\s*criteria|production\s*acceptance|license\s*sign-off)\b/i,
  },
  budget: {
    pattern: /\b(budget|pricing|price\s*range|price|cost|fee|cap)\b/i,
    isBriefConfirmed: (brief) => brief.budget.status === "confirmed",
  },
};

/**
 * Generates deterministic `"Not Included Until Confirmed"` boundary statements
 * for every `missing` or `unclear` rubric/commercial item, tailored by track.
 */
export function generateScopeExclusions(
  auditItems: AuditItem[],
  brief: BriefData,
  projectType: string
): ScopeExclusionItem[] {
  const track = resolveProjectTrack(projectType);
  const rubric = getRubricForProjectType(track);

  const slots: Array<{ id: string; category: string; label: string }> = [
    ...rubric.map((item) => ({
      id: item.id,
      category: item.category,
      label: item.label,
    })),
    {
      id: "budget",
      category: "Commercial Terms",
      label: "Budget & pricing range",
    },
  ];

  const exclusions: ScopeExclusionItem[] = [];

  for (const slot of slots) {
    const matcher = EXCLUSION_SLOT_MATCHERS[slot.id];
    const matchingItems = auditItems.filter((item) => {
      const haystack = `${item.id} ${item.category} ${item.label}`;
      return (
        item.id.includes(slot.id) ||
        (matcher ? matcher.pattern.test(haystack) : false)
      );
    });

    const hasUnclearOrMissing = matchingItems.some(
      (item) => item.status === "unclear" || item.status === "missing"
    );
    const hasConfirmedAudit = matchingItems.some(
      (item) => item.status === "confirmed"
    );
    const isConfirmedInBrief = matcher?.isBriefConfirmed?.(brief) ?? false;

    if (!hasUnclearOrMissing && (hasConfirmedAudit || isConfirmedInBrief)) {
      continue;
    }

    const reason =
      EXCLUSION_TEMPLATES[slot.id]?.[track] ??
      EXCLUSION_TEMPLATES[slot.id]?.["Auto-detect"] ??
      `${slot.label} is not included until confirmed.`;

    exclusions.push({
      id: `excl-${slot.id}`,
      category: slot.category,
      label: slot.label,
      reason,
      status: "excluded_until_confirmed",
    });
  }

  return exclusions;
}
