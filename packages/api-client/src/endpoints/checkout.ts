import type {
  CheckoutSessionResponse,
  CheckoutSessionStatusResponse,
  CreateCheckoutSessionRequest,
  InitiateCheckoutPaymentResponse,
  UpdateCheckoutSessionRequest,
  VerifyRazorpayPaymentRequest,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function createCheckoutSession(
  config: ApiClientConfig,
  body: CreateCheckoutSessionRequest = {}
): Promise<ApiResponse<CheckoutSessionResponse>> {
  return apiRequest<CheckoutSessionResponse>("/v1/checkout/sessions", config, {
    method: "POST",
    body,
  });
}

export function getCheckoutSession(
  config: ApiClientConfig,
  sessionId: string
): Promise<ApiResponse<CheckoutSessionResponse>> {
  return apiRequest<CheckoutSessionResponse>(
    `/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    config
  );
}

export function updateCheckoutSession(
  config: ApiClientConfig,
  sessionId: string,
  body: UpdateCheckoutSessionRequest
): Promise<ApiResponse<CheckoutSessionResponse>> {
  return apiRequest<CheckoutSessionResponse>(
    `/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    config,
    {
      method: "PUT",
      body,
    }
  );
}

export function initiateCheckoutPayment(
  config: ApiClientConfig,
  sessionId: string,
  idempotencyKey: string
): Promise<ApiResponse<InitiateCheckoutPaymentResponse>> {
  return apiRequest<InitiateCheckoutPaymentResponse>(
    `/v1/checkout/sessions/${encodeURIComponent(sessionId)}/pay`,
    { ...config, idempotencyKey },
    {
      method: "POST",
    }
  );
}

export function getCheckoutSessionStatus(
  config: ApiClientConfig,
  sessionId: string
): Promise<ApiResponse<CheckoutSessionStatusResponse>> {
  return apiRequest<CheckoutSessionStatusResponse>(
    `/v1/checkout/sessions/${encodeURIComponent(sessionId)}/status`,
    config
  );
}

export function verifyRazorpayCheckoutPayment(
  config: ApiClientConfig,
  sessionId: string,
  body: VerifyRazorpayPaymentRequest
): Promise<ApiResponse<CheckoutSessionStatusResponse>> {
  return apiRequest<CheckoutSessionStatusResponse>(
    `/v1/checkout/sessions/${encodeURIComponent(sessionId)}/verify-razorpay`,
    config,
    {
      method: "POST",
      body,
    }
  );
}
