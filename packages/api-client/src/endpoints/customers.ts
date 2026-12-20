import type {
  CustomerAddressCreateRequest,
  CustomerAddressDto,
  CustomerAddressListResponse,
  CustomerAddressUpdateRequest,
  CustomerAuthSessionResponse,
  CustomerEmailOtpSendRequest,
  CustomerEmailOtpVerifyRequest,
  CustomerEmailRegisterRequest,
  CustomerOtpSendRequest,
  CustomerOtpSendResponse,
  CustomerOtpVerifyRequest,
  CustomerPasswordLoginRequest,
  CustomerProfile,
  CustomerRefreshRequest,
  CustomerUpdateProfileRequest,
  WishlistAddRequest,
  WishlistItemDto,
  WishlistListQuery,
  WishlistPageResponse,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function sendCustomerOtp(
  config: ApiClientConfig,
  body: CustomerOtpSendRequest
): Promise<ApiResponse<CustomerOtpSendResponse>> {
  return apiRequest<CustomerOtpSendResponse>("/v1/auth/customer/otp/send", config, {
    method: "POST",
    body,
  });
}

export function verifyCustomerOtp(
  config: ApiClientConfig,
  body: CustomerOtpVerifyRequest
): Promise<ApiResponse<CustomerAuthSessionResponse>> {
  return apiRequest<CustomerAuthSessionResponse>(
    "/v1/auth/customer/otp/verify",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function loginCustomerWithPassword(
  config: ApiClientConfig,
  body: CustomerPasswordLoginRequest
): Promise<ApiResponse<CustomerAuthSessionResponse>> {
  return apiRequest<CustomerAuthSessionResponse>(
    "/v1/auth/customer/password/login",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function sendCustomerEmailOtp(
  config: ApiClientConfig,
  body: CustomerEmailOtpSendRequest
): Promise<ApiResponse<CustomerOtpSendResponse>> {
  return apiRequest<CustomerOtpSendResponse>(
    "/v1/auth/customer/email-otp/send",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function verifyCustomerEmailOtp(
  config: ApiClientConfig,
  body: CustomerEmailOtpVerifyRequest
): Promise<ApiResponse<CustomerAuthSessionResponse>> {
  return apiRequest<CustomerAuthSessionResponse>(
    "/v1/auth/customer/email-otp/verify",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function registerCustomerWithEmail(
  config: ApiClientConfig,
  body: CustomerEmailRegisterRequest
): Promise<ApiResponse<CustomerAuthSessionResponse>> {
  return apiRequest<CustomerAuthSessionResponse>(
    "/v1/auth/customer/register",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function refreshCustomerSession(
  config: ApiClientConfig,
  body: CustomerRefreshRequest = {}
): Promise<ApiResponse<CustomerAuthSessionResponse>> {
  return apiRequest<CustomerAuthSessionResponse>(
    "/v1/auth/customer/refresh",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function logoutCustomer(
  config: ApiClientConfig
): Promise<ApiResponse<{ loggedOut: true }>> {
  return apiRequest<{ loggedOut: true }>("/v1/auth/customer/logout", config, {
    method: "POST",
  });
}

export function getCustomerProfile(
  config: ApiClientConfig
): Promise<ApiResponse<CustomerProfile>> {
  return apiRequest<CustomerProfile>("/v1/customers/me", config);
}

export function updateCustomerProfile(
  config: ApiClientConfig,
  body: CustomerUpdateProfileRequest
): Promise<ApiResponse<CustomerProfile>> {
  return apiRequest<CustomerProfile>("/v1/customers/me", config, {
    method: "PATCH",
    body,
  });
}

export function listCustomerAddresses(
  config: ApiClientConfig
): Promise<ApiResponse<CustomerAddressListResponse>> {
  return apiRequest<CustomerAddressListResponse>("/v1/customers/me/addresses", config);
}

export function createCustomerAddress(
  config: ApiClientConfig,
  body: CustomerAddressCreateRequest
): Promise<ApiResponse<CustomerAddressDto>> {
  return apiRequest<CustomerAddressDto>("/v1/customers/me/addresses", config, {
    method: "POST",
    body,
  });
}

export function updateCustomerAddress(
  config: ApiClientConfig,
  addressId: string,
  body: CustomerAddressUpdateRequest
): Promise<ApiResponse<CustomerAddressDto>> {
  return apiRequest<CustomerAddressDto>(
    `/v1/customers/me/addresses/${encodeURIComponent(addressId)}`,
    config,
    {
      method: "PATCH",
      body,
    }
  );
}

export function deleteCustomerAddress(
  config: ApiClientConfig,
  addressId: string
): Promise<ApiResponse<{ deleted: true }>> {
  return apiRequest<{ deleted: true }>(
    `/v1/customers/me/addresses/${encodeURIComponent(addressId)}`,
    config,
    {
      method: "DELETE",
    }
  );
}

export function listWishlist(
  config: ApiClientConfig,
  query: Partial<WishlistListQuery> = {}
): Promise<ApiResponse<WishlistPageResponse>> {
  const params = new URLSearchParams();
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.cursor) params.set("cursor", query.cursor);
  const qs = params.toString();
  return apiRequest<WishlistPageResponse>(
    `/v1/customers/me/wishlist${qs ? `?${qs}` : ""}`,
    config
  );
}

export function addWishlistItem(
  config: ApiClientConfig,
  body: WishlistAddRequest
): Promise<ApiResponse<WishlistItemDto>> {
  return apiRequest<WishlistItemDto>("/v1/customers/me/wishlist", config, {
    method: "POST",
    body,
  });
}

export function removeWishlistItem(
  config: ApiClientConfig,
  productId: string
): Promise<ApiResponse<{ deleted: true }>> {
  return apiRequest<{ deleted: true }>(
    `/v1/customers/me/wishlist/${encodeURIComponent(productId)}`,
    config,
    {
      method: "DELETE",
    }
  );
}
