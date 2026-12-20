import type {
  CartAddItemRequest,
  CartUpdateItemRequest,
  CartUpdateMetaRequest,
  CartViewResponse,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function getCart(
  config: ApiClientConfig
): Promise<ApiResponse<CartViewResponse>> {
  return apiRequest<CartViewResponse>("/v1/cart", config);
}

export function getCartById(
  config: ApiClientConfig,
  cartId: string
): Promise<ApiResponse<CartViewResponse>> {
  return apiRequest<CartViewResponse>(
    `/v1/carts/${encodeURIComponent(cartId)}`,
    config
  );
}

export function addCartItem(
  config: ApiClientConfig,
  body: CartAddItemRequest
): Promise<ApiResponse<CartViewResponse>> {
  return apiRequest<CartViewResponse>("/v1/cart/items", config, {
    method: "POST",
    body,
  });
}

export function updateCartItem(
  config: ApiClientConfig,
  itemId: string,
  body: CartUpdateItemRequest
): Promise<ApiResponse<CartViewResponse>> {
  return apiRequest<CartViewResponse>(
    `/v1/cart/items/${encodeURIComponent(itemId)}`,
    config,
    {
      method: "PATCH",
      body,
    }
  );
}

export function removeCartItem(
  config: ApiClientConfig,
  itemId: string
): Promise<ApiResponse<CartViewResponse>> {
  return apiRequest<CartViewResponse>(
    `/v1/cart/items/${encodeURIComponent(itemId)}`,
    config,
    {
      method: "DELETE",
    }
  );
}

export function updateCartMeta(
  config: ApiClientConfig,
  body: CartUpdateMetaRequest
): Promise<ApiResponse<CartViewResponse>> {
  return apiRequest<CartViewResponse>("/v1/cart", config, {
    method: "PATCH",
    body,
  });
}
