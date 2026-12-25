import { NextRequest, NextResponse } from "next/server";
import { adminServerFetch } from "@/lib/config/api";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { verifySession } from "@/lib/server/auth/session";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const ALLOWED_PURPOSES = new Set([
  "PRODUCT_MEDIA",
  "COLLECTION_HERO",
  "HALLMARK_CERT",
  "DISPATCH_PROOF",
  "RETURN_UNBOXING",
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const session = await verifySession();
    if (!session) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Staff login required." } },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Image file is required." } },
        { status: 400 }
      );
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Only JPEG, PNG, WebP, and AVIF images are supported.",
          },
        },
        { status: 400 }
      );
    }
    if (file.size < 1 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Image must be between 1 byte and 5 MB.",
          },
        },
        { status: 400 }
      );
    }

    const rawPurpose = req.nextUrl.searchParams.get("purpose") ?? "PRODUCT_MEDIA";
    const purpose = ALLOWED_PURPOSES.has(rawPurpose) ? rawPurpose : "PRODUCT_MEDIA";
    const buffer = await file.arrayBuffer();

    const upstream = await adminServerFetch(
      `/v1/admin/media/upload?purpose=${purpose}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "X-Surface": "admin",
          "Content-Type": file.type,
        },
        body: buffer,
        cache: "no-store",
      }
    );

    const payload = await upstream.json();
    return NextResponse.json(payload, { status: upstream.status });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
