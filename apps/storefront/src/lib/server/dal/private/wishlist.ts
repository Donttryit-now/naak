import {
  addWishlistItem,
  listWishlist,
  removeWishlistItem,
} from "@silver/api-client";
import type {
  WishlistItemDto,
  WishlistListQuery,
  WishlistPageResponse,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";
import { verifySession } from "../../auth/session";

export async function fetchAuthenticatedWishlist(
  query: Partial<WishlistListQuery> = {}
): Promise<WishlistPageResponse | null> {
  const session = await verifySession();
  if (!session) {
    return null;
  }
  const res = await listWishlist(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    query
  );
  return res.data;
}

export async function addAuthenticatedWishlistItem(
  productId: string
): Promise<WishlistItemDto> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await addWishlistItem(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    { productId }
  );
  return res.data;
}

export async function removeAuthenticatedWishlistItem(
  productId: string
): Promise<{ deleted: true }> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await removeWishlistItem(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    productId
  );
  return res.data;
}
