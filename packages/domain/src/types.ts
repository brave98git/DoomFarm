export const cataloguePages = [
  "Farmers",
  "Farm & crops",
  "Equipment",
  "Rental marketplace",
  "Bookings",
  "Government schemes",
  "Transactions",
] as const;

export type CataloguePage = (typeof cataloguePages)[number];
export type RecordKind =
  | Exclude<CataloguePage, "Rental marketplace">
  | "Applications"
  | "Notifications";
export type Route =
  | CataloguePage
  | "Dashboard"
  | "Reports"
  | "Login"
  | "Register"
  | "Profile"
  | "Admin panel"
  | "Help & support"
  | "Notifications";
export type Role =
  | "Farmer"
  | "Equipment owner"
  | "Rental operator"
  | "Administrator";

export interface Attachment {
  name: string;
  mime?: string;
  uri?: string;
  path?: string;
  pending?: string;
}

export interface Payment {
  date: string;
  method: string;
  amount: number;
}

export interface FarmRecord {
  id: string;
  name: string;
  _owner?: string | null;
  _version?: number;
  _updatedAt?: string;
  _listing?: boolean;
  action?: string;
  timestamp?: string;
  recordKind?: RecordKind | string;
  recordId?: string;
  category?: string;
  state?: string;
  village?: string;
  owner?: string;
  district?: string;
  phone?: string;
  address?: string;
  location?: string;
  condition?: string;
  unit?: string;
  rate?: number;
  listed?: boolean;
  lat?: number | string;
  lng?: number | string;
  model?: string;
  registration?: string;
  service?: string;
  history?: string;
  fuel?: number | string;
  maintenance?: number | string;
  maintenanceDate?: string;
  season?: string;
  crop?: string;
  area?: number | string;
  farmer?: string;
  irrigation?: string;
  activity?: string;
  quantity?: number | string;
  notes?: string;
  equipment?: string;
  customer?: string;
  start?: string;
  end?: string;
  status?: string;
  total?: number;
  paid?: number;
  paymentDate?: string;
  method?: string;
  date?: string;
  type?: string;
  amount?: number;
  deposit?: number;
  delivery?: number;
  units?: number;
  department?: string;
  benefit?: string;
  eligibility?: string;
  documents?: string;
  verified?: string;
  details?: string;
  source?: string;
  link?: string;
  deadline?: string;
  scheme?: string;
  bookmark?: boolean;
  read?: boolean;
  files?: Attachment[];
  payments?: Payment[];
}

export type Draft = Partial<FarmRecord> & { [key: string]: any };
export type Workspace = Record<RecordKind, FarmRecord[]> & {
  reservations?: Array<{
    equipment: string;
    start_date: string;
    end_date: string;
    status: string;
  }>;
};

export interface Profile {
  id?: string;
  phone?: string;
  name: string;
  role: Role;
  language: number;
  sms?: boolean;
  whatsapp?: boolean;
  updatedAt?: string;
}

export interface SyncStatus {
  state: "idle" | "syncing" | "synced" | "offline";
  revision: number;
  lastSyncedAt?: string;
  url?: string;
  error?: string;
}

export interface AuditEntry {
  actor?: string;
  actorName?: string;
  recordId?: string;
  recordName?: string;
  kind: string;
  action: "Created" | "Updated" | "Deleted" | string;
  created_at: string;
}

export interface RecordActions {
  d: Workspace;
  uid: string;
  role: Role;
  edit: (kind: RecordKind, initial?: Draft) => void;
  detail: (kind: RecordKind, record: FarmRecord) => void;
  notify: (message: string) => void;
}
