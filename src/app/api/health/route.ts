import { NextResponse, connection } from "next/server";

export async function GET() {
  try {
    await connection();
  } catch (error) {
    // Re-throw Next.js prerender suspension errors during `next build`,
    // while allowing direct unit-test invocation outside a request scope.
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string"
    ) {
      throw error;
    }
  }

  return NextResponse.json(
    {
      status: "ok",
      service: "clausegap",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
