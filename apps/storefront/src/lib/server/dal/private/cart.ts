import {
  addCartItem,
  getCart,
  removeCartItem,
  updateCartItem,
  updateCartMeta,
} from "@silver/api-client";
import type {
  CartAddItemRequest,
  CartUpdateItemRequest,
  CartUpdateMetaRequest,
  CartViewResponse,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";
import { getGuestCartToken, verifySession } from "../../auth/session";

async function resolveCartConfig() {
  const session = await verifySession();
  if (session) {
    return createPublicApiConfig({
      accessToken: session.accessToken,
      cache: "no-store",
    });
  }
  const guestCartToken = await getGuestCartToken();
  return createPublicApiConfig({
    guestCartToken,
    cache: "no-store",
  });
}

export async function fetchActiveCart(): Promise<{
  cart: CartViewResponse;
  guestCartToken: string | null;
}> {
  const config = await resolveCartConfig();
  const res = await getCart(config);
  return { cart: res.data, guestCartToken: res.guestCartToken };
}

export async function addCartLineItem(body: CartAddItemRequest): Promise<{
  cart: CartViewResponse;
  guestCartToken: string | null;
}> {
  const config = await resolveCartConfig();
  const res = await addCartItem(config, body);
  return { cart: res.data, guestCartToken: res.guestCartToken };
}

export async function updateCartLineItem(
  itemId: string,
  body: CartUpdateItemRequest
): Promise<{
  cart: CartViewResponse;
  guestCartToken: string | null;
}> {
  const config = await resolveCartConfig();
  const res = await updateCartItem(config, itemId, body);
  return { cart: res.data, guestCartToken: res.guestCartToken };
}

export async function deleteCartLineItem(itemId: string): Promise<{
  cart: CartViewResponse;
  guestCartToken: string | null;
}> {
  const config = await resolveCartConfig();
  const res = await removeCartItem(config, itemId);
  return { cart: res.data, guestCartToken: res.guestCartToken };
}

export async function patchCartMeta(body: CartUpdateMetaRequest): Promise<{
  cart: CartViewResponse;
  guestCartToken: string | null;
}> {
  const config = await resolveCartConfig();
  const res = await updateCartMeta(config, body);
  return { cart: res.data, guestCartToken: res.guestCartToken };
}
