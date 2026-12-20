import {
  createCustomerAddress,
  deleteCustomerAddress,
  listCustomerAddresses,
  updateCustomerAddress,
  updateCustomerProfile,
} from "@silver/api-client";
import type {
  CustomerAddressCreateRequest,
  CustomerAddressDto,
  CustomerAddressListResponse,
  CustomerAddressUpdateRequest,
  CustomerProfile,
  CustomerUpdateProfileRequest,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";
import { verifySession } from "../../auth/session";

export async function getAuthenticatedCustomer(): Promise<CustomerProfile | null> {
  const session = await verifySession();
  return session?.customer ?? null;
}

export async function updateAuthenticatedCustomer(
  body: CustomerUpdateProfileRequest
): Promise<CustomerProfile> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await updateCustomerProfile(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    body
  );
  return res.data;
}

export async function fetchAuthenticatedAddresses(): Promise<CustomerAddressListResponse> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await listCustomerAddresses(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" })
  );
  return res.data;
}

export async function createAuthenticatedAddress(
  body: CustomerAddressCreateRequest
): Promise<CustomerAddressDto> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await createCustomerAddress(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    body
  );
  return res.data;
}

export async function updateAuthenticatedAddress(
  addressId: string,
  body: CustomerAddressUpdateRequest
): Promise<CustomerAddressDto> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await updateCustomerAddress(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    addressId,
    body
  );
  return res.data;
}

export async function deleteAuthenticatedAddress(
  addressId: string
): Promise<{ deleted: true }> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await deleteCustomerAddress(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    addressId
  );
  return res.data;
}
