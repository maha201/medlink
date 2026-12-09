import { API_ENDPOINTS } from "@/lib/api/api";
import { apiJson, endpoint } from "@/lib/api/apiJson";

export interface ProfileSettings {
  clinicName: string;
  tagline: string;
  phone: string;
  altPhone: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  gstNumber: string;
  regNumber: string;
  logo: string | null;
}

export interface WorkingDay {
  day: string;
  active: boolean;
  open: string;
  close: string;
}

export interface Holiday {
  date: string;
  reason: string;
}

export interface ServiceFee {
  id: string;
  dept: string;
  serviceName: string;
  fee: number;
}

export interface WorkingHoursSettings {
  days: WorkingDay[];
  holidays: Holiday[];
  services: ServiceFee[];
}

export interface AppointmentSettings {
  slotDuration: string;
  advanceBookingDays: string;
  allowSameDay: boolean;
  minCancellationHours: string;
  allowRefund: boolean;
  autoConfirmWalkin: boolean;
  enableTokenSystem: boolean;
}

export interface BillingSettings {
  invoicePrefix: string;
  nextInvoiceNo: string;
  prescriptionPrefix: string;
  nextPrescriptionNo: string;
  showDoctorRegNo: boolean;
  showClinicLogoOnRx: boolean;
  rxFooterNote: string;
  invoiceFooterNote: string;
  medicineTaxPercent: number | string;
  paymentModes: { cash: boolean; upi: boolean; card: boolean; insurance: boolean };
}

export interface GeneralSettings {
  patientIdPrefix: string;
  nextPatientNo: string;
  language: string;
  smsAlerts: boolean;
  whatsappAlerts: boolean;
  emailAlerts: boolean;
  twoFactorAuth: boolean;
  sessionTimeout: string;
}

export interface ClinicSettings {
  profile: ProfileSettings;
  workingHours: WorkingHoursSettings;
  appointment: AppointmentSettings;
  billing: BillingSettings;
  general: GeneralSettings;
}

export type SettingsSection = "profile" | "working-hours" | "appointment" | "billing" | "general";

export async function fetchClinicSettings(): Promise<ClinicSettings> {
  const res = await apiJson<{ data: ClinicSettings }>(API_ENDPOINTS.hospitalSettings);
  return res.data;
}

export async function saveSettingsSection<T>(section: SettingsSection, payload: T): Promise<T> {
  const res = await apiJson<{ data: T }>(
    endpoint(API_ENDPOINTS.hospitalSettingsSection, { section }),
    { method: "PUT", body: JSON.stringify(payload) },
  );
  return res.data;
}
