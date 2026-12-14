import {
  TO_BE_CONFIRMED,
  type BriefData,
  type BriefField,
  type Deliverable,
  type Question,
  type ScopeExclusionItem,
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

const SHA256_ROUND_CONSTANTS = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function sha256Fallback(sourceText: string): string {
  const bytes = new TextEncoder().encode(sourceText);
  const bitLength = bytes.length * 8;
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000), false);
  view.setUint32(paddedLength - 4, bitLength % 0x100000000, false);

  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const words = new Uint32Array(64);
  const rotateRight = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let index = 0; index < 16; index += 1) {
      words[index] = view.getUint32(offset + index * 4, false);
    }
    for (let index = 16; index < 64; index += 1) {
      const previous15 = words[index - 15];
      const previous2 = words[index - 2];
      const sigma0 =
        rotateRight(previous15, 7) ^
        rotateRight(previous15, 18) ^
        (previous15 >>> 3);
      const sigma1 =
        rotateRight(previous2, 17) ^
        rotateRight(previous2, 19) ^
        (previous2 >>> 10);
      words[index] =
        (words[index - 16] +
          sigma0 +
          words[index - 7] +
          sigma1) >>>
        0;
    }

    let a = hash[0];
    let b = hash[1];
    let c = hash[2];
    let d = hash[3];
    let e = hash[4];
    let f = hash[5];
    let g = hash[6];
    let h = hash[7];

    for (let index = 0; index < 64; index += 1) {
      const upperSigma1 =
        rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choice = (e & f) ^ (~e & g);
      const temp1 =
        (h +
          upperSigma1 +
          choice +
          SHA256_ROUND_CONSTANTS[index] +
          words[index]) >>>
        0;
      const upperSigma0 =
        rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (upperSigma0 + majority) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }

  return Array.from(hash, (word) => word.toString(16).padStart(8, "0")).join("");
}

export async function computeSha256Fingerprint(
  sourceText: string
): Promise<string> {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    try {
      const digest = await window.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(sourceText)
      );
      return Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0")
      ).join("");
    } catch {
      return sha256Fallback(sourceText);
    }
  }
  return sha256Fallback(sourceText);
}

function formatExclusionsMarkdown(
  exclusions: ScopeExclusionItem[] | undefined
): string[] {
  if (!exclusions?.length) {
    return ["- None listed."];
  }
  return exclusions.map(
    (item) =>
      `- **${item.label.trim()}** (${item.category.trim()}): ${item.reason.trim()}`
  );
}

export function formatMarkdownBriefWithProof(
  brief: BriefData,
  deliverables: Deliverable[],
  exclusions: ScopeExclusionItem[] | undefined,
  fingerprint: string
): string {
  return [
    formatMarkdownBrief(brief, deliverables),
    "",
    "## Not Included Until Confirmed",
    "",
    ...formatExclusionsMarkdown(exclusions),
    "",
    "## Source Verification",
    "",
    `SHA-256 Source Fingerprint: ${fingerprint}`,
  ].join("\n");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export function buildPrintableBriefHtml(
  brief: BriefData,
  deliverables: Deliverable[],
  exclusions: ScopeExclusionItem[] | undefined,
  fingerprint: string
): string {
  const title = isFieldUnsettled(brief.projectTitle)
    ? "Project Brief (Draft — To Be Confirmed)"
    : brief.projectTitle.value.trim();
  const fields = BRIEF_FIELD_META.filter(
    ({ key }) => key !== "projectTitle"
  )
    .map(({ key, label }) => {
      const field = brief[key];
      const value = field.value.trim() || TO_BE_CONFIRMED;
      const status = isFieldUnsettled(field) ? "To be confirmed" : "Confirmed";
      return `<section class="field"><h2>${escapeHtml(label)} <small>${status}</small></h2><p>${escapeHtml(value)}</p></section>`;
    })
    .join("");
  const checklist = deliverables.length
    ? deliverables
        .map(
          (item) =>
            `<li>${item.checked ? "&#9745;" : "&#9744;"} <strong>${escapeHtml(item.title.trim() || "Untitled deliverable")}</strong>${item.description.trim() ? ` — ${escapeHtml(item.description.trim())}` : ""}</li>`
        )
        .join("")
    : "<li>To be confirmed</li>";
  const exclusionItems = exclusions?.length
    ? exclusions
        .map(
          (item) =>
            `<li><strong>${escapeHtml(item.label.trim())}</strong> (${escapeHtml(item.category.trim())}): ${escapeHtml(item.reason.trim())}</li>`
        )
        .join("")
    : "<li>None listed.</li>";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light; font-family: Arial, Helvetica, sans-serif; color: #162a45; background: #fff; }
    body { margin: 0; padding: 32px; }
    main { max-width: 760px; margin: 0 auto; }
    h1 { margin: 0 0 8px; font-size: 24px; }
    h2 { margin: 0 0 6px; font-size: 13px; text-transform: uppercase; letter-spacing: .06em; }
    p, li { font-size: 13px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
    .type, .proof { color: #475569; font-size: 12px; }
    .fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 22px 0; }
    .field { border: 1px solid #cbd5e1; padding: 12px; break-inside: avoid; }
    .field p { margin: 0; }
    small { color: #64748b; font-size: 9px; font-weight: normal; }
    section { break-inside: avoid; }
    ul { margin: 0; padding-left: 18px; }
    .block { margin: 22px 0; }
    .proof { border-top: 1px solid #cbd5e1; margin-top: 28px; padding-top: 12px; overflow-wrap: anywhere; }
    @media (max-width: 560px) { body { padding: 18px; } .fields { grid-template-columns: 1fr; } }
    @media print { body { padding: 0; } main { max-width: none; } }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${escapeHtml(title)}</h1>
      <p class="type"><strong>Project Type:</strong> ${escapeHtml(brief.projectType || "Auto-detect")}</p>
    </header>
    <div class="fields">${fields}</div>
    <section class="block">
      <h2>Confirmed Deliverables Checklist</h2>
      <ul>${checklist}</ul>
    </section>
    <section class="block">
      <h2>Not Included Until Confirmed</h2>
      <ul>${exclusionItems}</ul>
    </section>
    <footer class="proof">
      <strong>Source Verification</strong><br>
      SHA-256 Source Fingerprint: ${escapeHtml(fingerprint)}
    </footer>
  </main>
</body>
</html>`;
}

export interface ExportPdfOptions {
  brief: BriefData;
  deliverables: Deliverable[];
  exclusions?: ScopeExclusionItem[];
  sourceText: string;
}

function printViaHiddenIframe(html: string): void {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.append(iframe);

  try {
    const iframeWindow = iframe.contentWindow;
    const iframeDocument = iframe.contentDocument ?? iframeWindow?.document;
    if (!iframeWindow || !iframeDocument) {
      throw new Error("Printable iframe context unavailable.");
    }

    iframeDocument.open();
    iframeDocument.write(html);
    iframeDocument.close();

    iframeWindow.focus();
    iframeWindow.print();
  } catch (error) {
    iframe.remove();
    throw error;
  }

  window.setTimeout(() => {
    iframe.remove();
  }, 1500);
}

/**
 * Generates a SHA-256 source-verified printable brief and opens the browser
 * print dialog synchronously from the user gesture, falling back to a hidden
 * iframe when pop-up windows are blocked.
 */
export async function exportBriefToPdf({
  brief,
  deliverables,
  exclusions,
  sourceText,
}: ExportPdfOptions): Promise<string> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("PDF export is only available in the browser.");
  }

  const printWindow = window.open("", "_blank");
  if (printWindow) {
    printWindow.opener = null;
  }

  const fingerprint = await computeSha256Fingerprint(sourceText);
  const html = buildPrintableBriefHtml(
    brief,
    deliverables,
    exclusions,
    fingerprint
  );

  if (printWindow && !printWindow.closed) {
    try {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      return fingerprint;
    } catch {
      if (!printWindow.closed) {
        printWindow.close();
      }
      printViaHiddenIframe(html);
      return fingerprint;
    }
  }

  printViaHiddenIframe(html);
  return fingerprint;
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
