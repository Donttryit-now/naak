import { NextResponse } from "next/server";
import { ApiClientError } from "@silver/api-client";

export function bffErrorResponse(error: unknown): NextResponse {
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
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Please sign in to continue.",
        },
      },
      { status: 401 }
    );
  }

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred. Please try again.",
      },
    },
    { status: 500 }
  );
}
