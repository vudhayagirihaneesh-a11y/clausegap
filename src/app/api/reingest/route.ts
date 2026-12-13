import { NextResponse } from "next/server";
import { reingestFollowUpReply, type ReingestResult } from "@/lib/reingest";
import { PROJECT_TYPES, type ProjectType } from "@/lib/rubrics";
import { TO_BE_CONFIRMED, type BriefData, type BriefField } from "@/types/clausegap";

const MAX_INPUT_CHARS = 8000;

const inFlightReingests = new Map<string, Promise<ReingestResult>>();

interface ReingestRequestBody {
  previousRawText?: unknown;
  previousBrief?: unknown;
  followUpReply?: unknown;
  projectType?: unknown;
  maskPii?: unknown;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function normalizeProjectType(value: unknown): ProjectType {
  if (typeof value !== "string") {
    return "Auto-detect";
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) {
    return "Auto-detect";
  }
  const match = PROJECT_TYPES.find(
    (track) => track.toLowerCase() === trimmed.toLowerCase()
  );
  return match ?? "Auto-detect";
}

function stripZeroWidth(text: string): string {
  return text.replace(/[\u200B-\u200D\uFEFF]/g, "");
}

function boundText(text: string): string {
  if (text.length <= MAX_INPUT_CHARS) {
    return text;
  }
  const sliced = text.slice(0, MAX_INPUT_CHARS);
  return stripZeroWidth(sliced).trim().length > 0
    ? sliced
    : stripZeroWidth(text).trim().slice(0, MAX_INPUT_CHARS);
}

function normalizeBriefField(raw: unknown): BriefField {
  if (!isPlainObject(raw)) {
    return { value: TO_BE_CONFIRMED, status: "to_be_confirmed", quote: null };
  }
  const value = typeof raw.value === "string" ? raw.value.trim() : "";
  const statusRaw =
    typeof raw.status === "string" ? raw.status.trim().toLowerCase() : "";
  const quote = typeof raw.quote === "string" && raw.quote.trim() ? raw.quote.trim() : null;

  if (
    statusRaw === "confirmed" &&
    value.length > 0 &&
    value.toLowerCase() !== TO_BE_CONFIRMED.toLowerCase()
  ) {
    return { value, status: "confirmed", quote };
  }
  return { value: TO_BE_CONFIRMED, status: "to_be_confirmed", quote: null };
}

function normalizePreviousBrief(
  raw: Record<string, unknown>,
  fallbackTrack: ProjectType
): BriefData {
  return {
    projectTitle: normalizeBriefField(raw.projectTitle),
    projectType: normalizeProjectType(raw.projectType ?? fallbackTrack),
    summary: normalizeBriefField(raw.summary),
    goals: normalizeBriefField(raw.goals),
    targetAudience: normalizeBriefField(raw.targetAudience),
    scopeIn: normalizeBriefField(raw.scopeIn),
    scopeOut: normalizeBriefField(raw.scopeOut),
    timeline: normalizeBriefField(raw.timeline),
    budget: normalizeBriefField(raw.budget),
    revisionsPolicy: normalizeBriefField(raw.revisionsPolicy),
    clientDependencies: normalizeBriefField(raw.clientDependencies),
  };
}

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!isPlainObject(rawBody)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const body = rawBody as ReingestRequestBody;
    if (
      typeof body.followUpReply !== "string" ||
      stripZeroWidth(body.followUpReply).trim().length === 0
    ) {
      return NextResponse.json(
        { error: "Follow-up reply text cannot be empty." },
        { status: 400 }
      );
    }

    if (!isPlainObject(body.previousBrief)) {
      return NextResponse.json(
        { error: "previousBrief must be a valid BriefData object." },
        { status: 400 }
      );
    }

    const followUpReply = boundText(body.followUpReply);
    const previousRawText =
      typeof body.previousRawText === "string"
        ? boundText(body.previousRawText)
        : "";
    const projectType = normalizeProjectType(body.projectType);
    const maskPii = typeof body.maskPii === "boolean" ? body.maskPii : false;
    const previousBrief = normalizePreviousBrief(
      body.previousBrief,
      projectType
    );

    const dedupeKey = `${projectType}|${maskPii}|${followUpReply}|${previousRawText}|${JSON.stringify(previousBrief)}`;
    let reingestPromise = inFlightReingests.get(dedupeKey);
    if (!reingestPromise) {
      reingestPromise = reingestFollowUpReply({
        previousRawText,
        previousBrief,
        followUpReply,
        projectType,
        maskPii,
      }).finally(() => {
        inFlightReingests.delete(dedupeKey);
      });
      inFlightReingests.set(dedupeKey, reingestPromise);
    }

    const result = await reingestPromise;
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to process follow-up reply payload." },
      { status: 400 }
    );
  }
}
