import { getOrderDetail, listOrders } from "@silver/api-client";
import type {
  OrderDetailResponse,
  OrderListQuery,
  OrderPageResponse,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";
import { verifySession } from "../../auth/session";

export async function fetchAuthenticatedOrders(
  query: Partial<OrderListQuery> = {}
): Promise<OrderPageResponse | null> {
  const session = await verifySession();
  if (!session) {
    return null;
  }
  const res = await listOrders(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    query
  );
  return res.data;
}

export async function fetchAuthenticatedOrderDetail(
  orderId: string
): Promise<OrderDetailResponse | null> {
  const session = await verifySession();
  if (!session) {
    return null;
  }
  const res = await getOrderDetail(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    orderId
  );
  return res.data;
}
