import type { QuestionPriority } from "@/types/clausegap";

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
