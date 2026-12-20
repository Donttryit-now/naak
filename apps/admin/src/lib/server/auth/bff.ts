import { NextResponse } from "next/server";
import { ApiClientError } from "@silver/api-client";

export function adminBffErrorResponse(error: unknown): NextResponse {
  if (error instanceof ApiClientError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          requestId: error.requestId,
          issues: error.issues,
        },
      },
      { status: error.status }
    );
  }
  if (error instanceof Error && error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Staff login required." } },
      { status: 401 }
    );
  }
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "Unexpected server error." } },
    { status: 500 }
  );
}
