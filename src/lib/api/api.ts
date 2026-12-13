const DEFAULT_API_BASE_URL = "http://localhost:8000/api/v1";
const AUTH_STORAGE_KEY = "medlink_auth";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL
).replace(/\/$/, "");

export const API_ENDPOINTS = {
  // Authentication
  authMe: "auth/me",

  // Appointments Management
  hospitalAppointments: "hospital/appointments",
  hospitalAppointmentsKpi: "hospital/appointments/kpi",
  hospitalAppointmentAvailableSlots: "hospital/appointments/available-slots",
  hospitalTodayOpd: "hospital/appointments/",
  hospitalAppointmentById: "hospital/appointments/{id}",
  updateHospitalAppointmentStatus: "hospital/appointments/{id}/status",

  // Consultations & Follow-Ups
  hospitalConsultations: "hospital/consultations",
  hospitalFollowUps: "hospital/follow-ups",

  // Consultation Billing (Invoices)
  hospitalConsultationInvoice: "hospital/consultations/{id}/invoice",
  hospitalInvoices: "hospital/invoices",
  hospitalInvoiceById: "hospital/invoices/{id}",
  hospitalInvoicePayments: "hospital/invoices/{id}/payments",

  // Patient Details
  hospitalPatientOverview: "hospital/patients/{id}/overview",

  // Clinic Settings
  hospitalSettings: "hospital/settings",
  hospitalSettingsSection: "hospital/settings/{section}",

  // Finance Module
  hospitalFinanceExpenses: "hospital/finance/expenses",
  hospitalFinanceLedger: "hospital/finance/ledger",
  hospitalFinanceOverview: "hospital/finance/overview",

  // Staff Management Module
  hospitalStaffAttendance: "hospital/staff/attendance",

  // Hospital APIs
  hospitalDashboard: "hospital/dashboard",
  hospitalPatients: "hospital/patients",
  hospitalPatientById: "hospital/patients/{id}",
  hospitalInventoryItems: "hospital/inventory/items",
  hospitalStockTransaction: "hospital/inventory/stock-transaction",
  hospitalDoctorProfile: "hospital/doctor-profile", // Added
  hospitalDoctorProfiles: "hospital/doctor-profiles",
  hospitalDoctorProfileById: "hospital/doctor-profiles/{id}",
  hospitalDoctorSchedule: "hospital/doctor-schedule", // Added
  // TODO: Confirm the backend endpoint for creating hospital staff accounts.

  // Visitors Management
  hospitalVisitors: "hospital/visitors",
  hospitalVisitorById: "hospital/visitors/{id}",

  createHospitalStaff: "hospital/team-access",
  getTeamAccess: "hospital/team-access",
  createTeamAccess: "hospital/team-access",
  getTeamAccessById: "hospital/team-access/{id}",
  updateTeamAccess: "hospital/team-access/{id}",
  updateTeamAccessStatus: "hospital/team-access/{id}/status",
  deleteTeamAccess: "hospital/team-access/{id}",

  // Master Hospital APIs
  Dashboard: "master/dashboard",
  hospitalList: "master/hospitals",
  createHospital: "master/hospitals",
  hospitalDetails: "master/hospitals/{id}",
  updateHospital: "master/hospitals/{id}",
  updateHospitalStatus: "master/hospitals/{id}/status",

  // Hospital Setup
  hospitalSetup: "master/hospitals/{id}/setup",
  updateHospitalSetup: "master/hospitals/{id}/setup",

  // Modules
  modules: "master/modules",
  hospitalModules: "master/hospitals/{id}/modules",
  updateHospitalModules: "master/hospitals/{id}/modules",

  // Plans and Subscriptions
  plans: "master/plans",
  subscriptions: "master/subscriptions",
  hospitalSubscription: "master/hospitals/{id}/subscription",
  updateHospitalSubscription: "master/hospitals/{id}/subscription",

  // Admin Users
  users: "master/users",
  createUser: "master/users",
  updateUserStatus: "master/users/{id}/status",
  deleteUser: "master/users/{id}",

  // Hospital Treatment Plans
  hospitalTreatmentPlans: "hospital/treatment-plans",
  hospitalTreatmentPlanById: "hospital/treatment-plans/{id}",

  // Audit Logs
  auditLogs: "master/audit-logs",
} as const;

const getAuthToken = () => {
  if (typeof window === "undefined") return null;

  try {
    const auth = JSON.parse(
      window.localStorage.getItem(AUTH_STORAGE_KEY) ?? "null",
    ) as { token?: string | null } | null;

    return auth?.token ?? null;
  } catch {
    return null;
  }
};

export const apiFetch = (endpoint: string, init?: RequestInit) => {
  const token = getAuthToken();

  return fetch(`${API_BASE_URL}/${endpoint.replace(/^\/+/, "")}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
};
