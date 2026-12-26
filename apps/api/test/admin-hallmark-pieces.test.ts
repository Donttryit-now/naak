import {
  createExecutionContext,
  waitOnExecutionContext
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { StaffAuthSessionResponseSchema } from "@silver/api-contracts";
import worker from "../src/index";
import type { TestEnvBindings } from "./apply-migrations";
import { applyDeterministicSeeds } from "./seed-helper";

const testEnv = env as unknown as TestEnvBindings;

async function callWorker(
  urlOrPath: string,
  init?: RequestInit
): Promise<Response> {
  const fullUrl = urlOrPath.startsWith("http")
    ? urlOrPath
    : `https://api.silverstore.in${urlOrPath}`;
  const ctx = createExecutionContext();
  const res = await worker.fetch(new Request(fullUrl, init), testEnv, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

async function loginStaffToken(email: string, password: string): Promise<string> {
  const res = await callWorker("/v1/auth/staff/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  expect(res.status).toBe(200);
  return StaffAuthSessionResponseSchema.parse(await res.json()).accessToken;
}

describe("Admin BIS Hallmarks & Tagged Pieces — Registration, Certificates, Transfer & Status", () => {
  beforeAll(async () => {
    await applyDeterministicSeeds(testEnv);
  });

  it("enforces strict contracts, inline hallmarking, certificate streaming, store transfer, write-off, and sold guard", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const cashierToken = await loginStaffToken(
      "cashier.blr@silverstore.in",
      "CashierSilver#2026!"
    );
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    };

    // Fetch live overview to inspect seeded variants, stores, hallmarkPolicy & pieceStats
    const overviewRes = await callWorker("/v1/admin/inventory/overview", {
      headers
    });
    expect(overviewRes.status).toBe(200);
    const overview = (await overviewRes.json()) as {
      variants: Array<{
        id: string;
        inventory_mode: string;
        purity: "925" | "990" | "999";
      }>;
      stores: Array<{ id: string; is_active: number }>;
      pieces: Array<{ id: string; status: string; barcode_tag: string }>;
      hallmarkPolicy: { policy: string; mandatoryWeightMg: number };
      pieceStats: { total: number; available: number; hallmarked: number };
    };
    expect(overview.hallmarkPolicy.mandatoryWeightMg).toBeGreaterThan(0);
    expect(overview.pieceStats.total).toBeGreaterThan(0);

    const taggedVariant = overview.variants.find(
      (v) => v.inventory_mode === "TAGGED_PIECE"
    )!;
    const skuVariant = overview.variants.find(
      (v) => v.inventory_mode === "SKU_QUANTITY"
    )!;
    const activeStores = overview.stores.filter((s) => s.is_active === 1);
    expect(taggedVariant).toBeTruthy();
    expect(skuVariant).toBeTruthy();
    expect(activeStores.length).toBeGreaterThanOrEqual(2);

    const storeA = activeStores[0]!.id;
    const storeB = activeStores[1]!.id;

    // 1. SKU_QUANTITY variant rejected with 422
    const skuReject = await callWorker("/v1/admin/inventory/pieces", {
      method: "POST",
      headers,
      body: JSON.stringify({
        barcodeTag: "TAG-925-SKUERR",
        variantId: skuVariant.id,
        storeId: storeA,
        purity: skuVariant.purity,
        weight: { grossMg: 1500, lessMg: 0, netMg: 1500 },
        supplierCostPaise: 0
      })
    });
    expect(skuReject.status).toBe(422);

    // 2. Heavy piece without mandatory hallmark rejected with 422
    const missingHm = await callWorker("/v1/admin/inventory/pieces", {
      method: "POST",
      headers,
      body: JSON.stringify({
        barcodeTag: "TAG-925-NOHM01",
        variantId: taggedVariant.id,
        storeId: storeA,
        purity: taggedVariant.purity,
        weight: { grossMg: 12000, lessMg: 1000, netMg: 11000 },
        supplierCostPaise: 50000
      })
    });
    expect(missingHm.status).toBe(422);

    // 3. Heavy piece WITH inline hallmark succeeds (201) — exact contract (no productId, uses hallmarkedAt)
    const regInlineRes = await callWorker("/v1/admin/inventory/pieces", {
      method: "POST",
      headers,
      body: JSON.stringify({
        barcodeTag: "TAG-925-HMINL1",
        variantId: taggedVariant.id,
        storeId: storeA,
        purity: taggedVariant.purity,
        weight: { grossMg: 12000, lessMg: 1000, netMg: 11000 },
        supplierCostPaise: 50000,
        warehouseBinCode: "VAULT-B1",
        hallmark: {
          huidCode: "TESTHM1",
          bisAssayCentreName: "BIS Bengaluru Assay Centre",
          bisLicenceNo: "CM/L-9250099",
          certifiedPurity: taggedVariant.purity,
          certificateR2Key: null,
          hallmarkedAt: new Date().toISOString()
        }
      })
    });
    expect(regInlineRes.status).toBe(201);
    const registeredInline = (await regInlineRes.json()) as {
      pieceId: string;
      huidCode: string | null;
    };
    expect(registeredInline.huidCode).toBe("TESTHM1");

    // 4. Transfer available piece from storeA -> storeB and update bin
    const transferRes = await callWorker(
      `/v1/admin/inventory/pieces/${registeredInline.pieceId}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          storeId: storeB,
          warehouseBinCode: "SHOW-C2"
        })
      }
    );
    expect(transferRes.status).toBe(200);
    const transferred = (await transferRes.json()) as {
      storeId: string;
      warehouseBinCode: string;
      status: string;
    };
    expect(transferred.storeId).toBe(storeB);
    expect(transferred.warehouseBinCode).toBe("SHOW-C2");
    expect(transferred.status).toBe("available");

    // 5. Write off the piece
    const writeOffRes = await callWorker(
      `/v1/admin/inventory/pieces/${registeredInline.pieceId}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ status: "written_off" })
      }
    );
    expect(writeOffRes.status).toBe(200);
    expect(((await writeOffRes.json()) as { status: string }).status).toBe(
      "written_off"
    );

    // 6. Lightweight piece (< 2g) without hallmark, then attach HUID + private R2 cert and stream it
    const lightRes = await callWorker("/v1/admin/inventory/pieces", {
      method: "POST",
      headers,
      body: JSON.stringify({
        barcodeTag: "TAG-925-LIGHT1",
        variantId: taggedVariant.id,
        storeId: storeA,
        purity: taggedVariant.purity,
        weight: { grossMg: 1500, lessMg: 0, netMg: 1500 },
        supplierCostPaise: 10000
      })
    });
    expect(lightRes.status).toBe(201);
    const lightPiece = (await lightRes.json()) as { pieceId: string };

    const certKey = "hallmarks/test-cert-light1.txt";
    await testEnv.MEDIA_BUCKET.put(certKey, "BIS-CERT-BYTES", {
      httpMetadata: { contentType: "text/plain" }
    });

    const attachRes = await callWorker(
      `/v1/admin/inventory/pieces/${lightPiece.pieceId}/hallmark`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          huidCode: "LGTHM1",
          bisAssayCentreName: "BIS Test Centre",
          bisLicenceNo: "CM/L-123456",
          certifiedPurity: taggedVariant.purity,
          certificateR2Key: certKey,
          hallmarkedAt: new Date().toISOString()
        })
      }
    );
    expect(attachRes.status).toBe(201);

    // Stream cert as OWNER -> 200
    const certRes = await callWorker(
      `/v1/admin/inventory/pieces/${lightPiece.pieceId}/hallmark/certificate`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    expect(certRes.status).toBe(200);
    expect(certRes.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await certRes.text()).toBe("BIS-CERT-BYTES");

    // Stream cert as CASHIER -> 403
    const certForbidden = await callWorker(
      `/v1/admin/inventory/pieces/${lightPiece.pieceId}/hallmark/certificate`,
      { headers: { Authorization: `Bearer ${cashierToken}` } }
    );
    expect(certForbidden.status).toBe(403);

    // 7. Modifying a sold piece is blocked with 409
    const soldPiece = overview.pieces.find((p) => p.status === "sold");
    if (soldPiece) {
      const soldPatch = await callWorker(
        `/v1/admin/inventory/pieces/${soldPiece.id}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({ warehouseBinCode: "NOPE" })
        }
      );
      expect(soldPatch.status).toBe(409);
    }
  });
});
