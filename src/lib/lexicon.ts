/**
 * Represents an ambiguous or subjective term commonly found in client briefs
 * along with why it creates scope risk and a clarification question to ask.
 */
export interface VagueTermEntry {
  term: string;
  reason: string;
  suggestedQuestion: string;
}

/**
 * Curated lexicon of vague, subjective, or unquantified terms that require
 * concrete follow-up before quoting or locking project scope.
 */
export const VAGUE_TERM_LEXICON: VagueTermEntry[] = [
  {
    term: "modern",
    reason:
      "Design taste is subjective; 'modern' can mean editorial minimalism, bold gradients, motion-heavy SaaS, or brutalist layouts.",
    suggestedQuestion:
      "Can you share 2–3 reference sites or examples that capture the 'modern' look you have in mind?",
  },
  {
    term: "simple",
    reason:
      "Clients often say 'simple' to mean visually uncluttered while still expecting complex backend flows, integrations, or edge cases.",
    suggestedQuestion:
      "Which specific pages and user actions should be included in v1, and what features can be left out to keep it simple?",
  },
  {
    term: "clean",
    reason:
      "'Clean' describes visual spacing or restraint rather than concrete layout density, typography, or component requirements.",
    suggestedQuestion:
      "Do you already have brand guidelines or a layout style guide for the 'clean' aesthetic you want?",
  },
  {
    term: "minimal",
    reason:
      "Minimalist interfaces still require deliberate content hierarchy, responsive states, and brand polish that affect effort.",
    suggestedQuestion:
      "What essential content and calls-to-action must remain on each screen in a minimal layout?",
  },
  {
    term: "sleek",
    reason:
      "'Sleek' frequently implies custom micro-interactions, animations, or bespoke visuals that add design and engineering hours.",
    suggestedQuestion:
      "Are you expecting custom animations or transitions, or mostly static responsive layouts?",
  },
  {
    term: "fast",
    reason:
      "'Fast' could refer to delivery turnaround time, page load performance targets, or real-time backend responsiveness.",
    suggestedQuestion:
      "When you say 'fast', are you referring to the project delivery timeline, page load performance targets, or both?",
  },
  {
    term: "quickly",
    reason:
      "'Quickly' does not specify an actual launch date, review turnaround SLA, or whether rush fees apply.",
    suggestedQuestion:
      "What exact target launch date are you aiming for, and how quickly can your team review drafts and provide feedback?",
  },
  {
    term: "ASAP",
    reason:
      "'ASAP' creates unspoken urgency without defining a concrete deadline, kickoff date, or minimum viable scope.",
    suggestedQuestion:
      "What is the hard deadline or business event driving the ASAP timeline, and what is the minimum scope needed by then?",
  },
  {
    term: "soon",
    reason:
      "'Soon' is open-ended and can mean days to one person and months to another, making scheduling unreliable.",
    suggestedQuestion:
      "Which calendar week or target date would you consider 'soon' enough for kickoff and final delivery?",
  },
  {
    term: "user-friendly",
    reason:
      "Usability depends on who the users are, their technical comfort, accessibility needs, and the workflows they must complete.",
    suggestedQuestion:
      "Who are the primary users, and are there specific usability, onboarding, or accessibility standards (such as WCAG) we must meet?",
  },
  {
    term: "scalable",
    reason:
      "'Scalable' has vastly different architectural costs depending on whether it means 500 monthly visits or multi-tenant high concurrency.",
    suggestedQuestion:
      "What traffic volume, user count, or future feature growth should the initial architecture support over the next 12 months?",
  },
  {
    term: "cheap",
    reason:
      "'Cheap' signals budget sensitivity without stating a price ceiling, making it unclear which features or quality tiers fit.",
    suggestedQuestion:
      "What is your target budget range so we can recommend the right scope and trade-offs?",
  },
  {
    term: "affordable",
    reason:
      "Affordability varies widely by organization size and ROI expectations; without numbers, proposals easily miss the mark.",
    suggestedQuestion:
      "What budget range feels comfortable for this phase, and is there flexibility to phase non-essential features later?",
  },
  {
    term: "nice",
    reason:
      "'Nice' gives zero actionable direction on visual polish, tone, photography, or interactive quality.",
    suggestedQuestion:
      "What specific outcomes or visual references would make the finished deliverable feel 'nice' to you and your stakeholders?",
  },
];
