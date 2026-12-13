import { NextResponse } from "next/server";
import { reingestFollowUpReply } from "@/lib/reingest";
import { PROJECT_TYPES, type ProjectType } from "@/lib/rubrics";
import type { BriefData } from "@/types/clausegap";

const MAX_INPUT_CHARS = 8000;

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
    : text.trim().slice(0, MAX_INPUT_CHARS);
}

export async function POST(request: Request) {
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

  try {
    const result = await reingestFollowUpReply({
      previousRawText,
      previousBrief: body.previousBrief as unknown as BriefData,
      followUpReply,
      projectType,
      maskPii,
    });
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to process follow-up reply." },
      { status: 400 }
    );
  }
}
