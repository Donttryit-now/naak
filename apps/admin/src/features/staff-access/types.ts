export type StaffRole =
  | "OWNER"
  | "ADMIN"
  | "CATALOGUE_MANAGER"
  | "STORE_MANAGER"
  | "CASHIER"
  | "DISPATCH_STAFF"
  | "AUDITOR";

export interface StaffMemberRow {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  assignedStoreId: string | null;
  isActive: boolean;
  activeSessions: number;
  lastStepUpAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffDirectoryResponse {
  items: StaffMemberRow[];
  canManageStaff: boolean;
  currentStaffId: string;
}

export interface StaffStoreOption {
  id: string;
  code: string;
  name: string;
  isOnlineWarehouse: boolean;
  isActive: boolean;
}

export interface CurrentStaffProfile {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  assignedStoreId?: string | null;
}
