import {
  TO_BE_CONFIRMED,
  type BriefData,
  type BriefField,
  type Deliverable,
  type Question,
} from "@/types/clausegap";

export type QuestionTheme =
  | "Scope & Deliverables"
  | "Content & Assets"
  | "Timeline & Sign-Off";

export const QUESTION_THEMES: QuestionTheme[] = [
  "Scope & Deliverables",
  "Content & Assets",
  "Timeline & Sign-Off",
];

export const BRIEF_FIELD_META: Array<{
  key: Exclude<keyof BriefData, "projectType">;
  label: string;
  multiline?: boolean;
}> = [
  { key: "projectTitle", label: "Project Title" },
  { key: "summary", label: "Summary", multiline: true },
  { key: "goals", label: "Goals", multiline: true },
  { key: "targetAudience", label: "Target Audience" },
  { key: "scopeIn", label: "In Scope", multiline: true },
  { key: "scopeOut", label: "Out of Scope", multiline: true },
  { key: "timeline", label: "Timeline" },
  { key: "budget", label: "Budget" },
  { key: "revisionsPolicy", label: "Revisions Policy" },
  { key: "clientDependencies", label: "Client Dependencies", multiline: true },
];

export function isFieldUnsettled(field: BriefField): boolean {
  const normalized = field.value.trim().toLowerCase();
  return (
    field.status === "to_be_confirmed" ||
    normalized.length === 0 ||
    normalized === TO_BE_CONFIRMED.toLowerCase()
  );
}

export function classifyQuestionTheme(question: Question): QuestionTheme {
  const combined = `${question.category} ${question.question}`.toLowerCase();

  if (
    /timeline|deadline|launch date|turnaround|revision|sign-off|signoff|acceptance|commercial|hosting|deployment|handoff|dns|staging/.test(
      combined
    )
  ) {
    return "Timeline & Sign-Off";
  }

  if (
    /content|copy|copywriting|asset|brand|logo|imagery|photography|messaging|dependencies/.test(
      combined
    )
  ) {
    return "Content & Assets";
  }

  return "Scope & Deliverables";
}

export function groupQuestionsByTheme(
  questions: Question[]
): Record<QuestionTheme, Question[]> {
  const grouped: Record<QuestionTheme, Question[]> = {
    "Scope & Deliverables": [],
    "Content & Assets": [],
    "Timeline & Sign-Off": [],
  };

  for (const question of questions) {
    const theme = classifyQuestionTheme(question);
    grouped[theme].push(question);
  }

  return grouped;
}

export function formatChecklistMarkdown(deliverables: Deliverable[]): string {
  if (deliverables.length === 0) {
    return "## Confirmed Deliverables Checklist\n\n- [ ] To be confirmed";
  }

  const lines = deliverables.map((item) => {
    const mark = item.checked ? "x" : " ";
    const desc = item.description.trim() ? ` — ${item.description.trim()}` : "";
    return `- [${mark}] ${item.title.trim() || "Untitled deliverable"}${desc}`;
  });

  return ["## Confirmed Deliverables Checklist", "", ...lines].join("\n");
}

export function formatMarkdownBrief(
  brief: BriefData,
  deliverables: Deliverable[]
): string {
  const title = isFieldUnsettled(brief.projectTitle)
    ? "Project Brief (Draft — To Be Confirmed)"
    : brief.projectTitle.value.trim();

  const fieldLines = BRIEF_FIELD_META.filter(
    ({ key }) => key !== "projectTitle"
  ).map(({ key, label }) => {
    const field = brief[key];
    const value = field.value.trim() || TO_BE_CONFIRMED;
    const tag = isFieldUnsettled(field) ? " _(To be confirmed)_" : "";
    return `- **${label}:** ${value}${tag}`;
  });

  return [
    `# ${title}`,
    "",
    `- **Project Type:** ${brief.projectType || "Auto-detect"}`,
    ...fieldLines,
    "",
    formatChecklistMarkdown(deliverables),
  ].join("\n");
}

export function formatClientReply(questions: Question[]): string {
  const grouped = groupQuestionsByTheme(questions);
  const sections: string[] = [
    "Thanks for sharing the details! Before I lock in a quote and timeline, could you please confirm a few quick points?",
  ];

  for (const theme of QUESTION_THEMES) {
    const items = grouped[theme];
    if (items.length === 0) continue;
    sections.push("");
    sections.push(`**${theme}**`);
    items.forEach((item, index) => {
      sections.push(`${index + 1}. ${item.question.trim()}`);
    });
  }

  sections.push("");
  sections.push(
    "Once you confirm these items, I can send over a clear scope breakdown and quote."
  );

  return sections.join("\n");
}
