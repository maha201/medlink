import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Activity,
  CalendarDays,
  ClipboardList,
  Droplet,
  HeartPulse,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Pill,
  Printer,
  RefreshCw,
  X,
  Stethoscope,
  User,
} from "lucide-react";
import { API_ENDPOINTS } from "@/lib/api/api";
import { apiJson, ApiError, endpoint, formatDate } from "@/lib/api/apiJson";
import {
  ClinicalReportDocument,
  REPORT_PRINT_CSS,
  genderLabel,
  toRxLines,
  type ClinicalConsultation,
} from "@/pages/reports/ClinicalReportDocument";
import { fetchClinicSettings, type ProfileSettings } from "@/components/settings/settingsApi";

/* ── Types: GET hospital/patients/{id}/overview ─────────────────────────── */

interface OverviewPatient {
  id: number | string;
  mrn?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  maritalStatus?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  cityPostalCode?: string | null;
  emergencyContactName?: string | null;
  relationship?: string | null;
  emergencyContactPhone?: string | null;
  allergies?: unknown;
  chronicConditions?: string | null;
  photoUrl?: string | null;
  status?: string | null;
  createdAt?: string | null;
}

interface OverviewConsultation {
  id: number;
  appointmentId?: number | string | null;
  chiefComplaint?: string | null;
  diagnosis?: string | null;
  conditions?: string | null;
  allergies?: string | null;
  bodyWeight?: string | null;
  bodyHeight?: string | null;
  bloodPressure?: string | null;
  bloodSugar?: string | null;
  heartRate?: string | null;
  followUpDate?: string | null;
  diagnosedBy?: string | null;
  patientNote?: string | null;
  prescriptions?: unknown;
  status?: string | null;
  createdAt?: string | null;
}

interface OverviewAppointment {
  id: number | string;
  appointmentDate?: string | null;
  timeSlot?: string | null;
  appointmentType?: string | null;
  status?: string | null;
  symptoms?: string | null;
  doctorName?: string | null;
  departmentName?: string | null;
}

interface OverviewFollowUp {
  id: number | string;
  consultationId?: number | string | null;
  doctorName?: string | null;
  followUpDate?: string | null;
  followUpTime?: string | null;
  reason?: string | null;
  status?: string | null;
}

interface PatientOverview {
  patient: OverviewPatient;
  appointments: OverviewAppointment[];
  consultations: OverviewConsultation[];
  followUps: OverviewFollowUp[];
  summary: {
    totalAppointments: number;
    totalConsultations: number;
    lastVisit: string | null;
  };
}

/* ── Helpers ───────────────────────────────────────────────────────────── */

const txt = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());

function ageFrom(dob?: string | null): string {
  if (!dob) return "";
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 ? `${age} yrs` : "";
}

function allergyList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => txt(v)).filter(Boolean);
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => txt(v)).filter(Boolean);
    } catch {
      /* plain text */
    }
    return value.split(/[,;\n]/).map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

const STATUS_STYLES: Record<string, string> = {
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  draft: "bg-amber-50 text-amber-700 border-amber-200",
  in_progress: "bg-[#eaf6f5] text-[#3a9898] border-[#c4e4e0]",
  scheduled: "bg-sky-50 text-sky-700 border-sky-200",
  confirmed: "bg-sky-50 text-sky-700 border-sky-200",
  cancelled: "bg-rose-50 text-rose-600 border-rose-200",
  no_show: "bg-slate-50 text-slate-600 border-slate-200",
  "due soon": "bg-amber-50 text-amber-700 border-amber-200",
  missed: "bg-rose-50 text-rose-600 border-rose-200",
};

function statusLabel(s?: string | null): string {
  const v = txt(s).toLowerCase();
  if (v === "draft") return "In Progress";
  if (v === "in_progress") return "In Treatment";
  if (v === "no_show") return "No Show";
  return v ? v.charAt(0).toUpperCase() + v.slice(1) : "—";
}

function StatusBadge({ status }: { status?: string | null }) {
  const key = txt(status).toLowerCase();
  return (
    <span
      className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10.5px] font-bold ${
        STATUS_STYLES[key] ?? "bg-slate-50 text-slate-600 border-slate-200"
      }`}
    >
      {statusLabel(status)}
    </span>
  );
}

/** Overview visit (camelCase) + patient → the shape the clinical report document renders. */
function toClinical(v: OverviewConsultation, p: OverviewPatient): ClinicalConsultation {
  const age = ageFrom(p.dateOfBirth);
  return {
    id: v.id,
    patient_id: p.id,
    appointment_id: v.appointmentId ?? null,
    patientName: `${txt(p.firstName)} ${txt(p.lastName)}`.trim() || null,
    mrn: p.mrn ?? null,
    phone: p.phone ?? null,
    gender: p.gender ?? null,
    age: age ? parseInt(age, 10) : null,
    dateOfBirth: p.dateOfBirth ?? null,
    bloodGroup: p.bloodGroup ?? null,
    chief_complaint: v.chiefComplaint ?? null,
    diagnosis: v.diagnosis ?? null,
    conditions: v.conditions ?? null,
    allergies: v.allergies ?? null,
    body_weight: v.bodyWeight ?? null,
    body_height: v.bodyHeight ?? null,
    blood_pressure: v.bloodPressure ?? null,
    blood_sugar: v.bloodSugar ?? null,
    heart_rate: v.heartRate ?? null,
    follow_up_date: v.followUpDate ?? null,
    diagnosed_by: v.diagnosedBy ?? null,
    patient_note: v.patientNote ?? null,
    prescriptions: v.prescriptions,
    status: v.status ?? null,
    created_at: v.createdAt ?? null,
  };
}

/* ── Page ──────────────────────────────────────────────────────────────── */

export default function PatientDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<PatientOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Visit shown in the side canvas (instead of leaving the page)
  const [openVisit, setOpenVisit] = useState<OverviewConsultation | null>(null);
  const [clinic, setClinic] = useState<ProfileSettings | null>(null);

  // Clinic header for the canvas / printed report (optional)
  useEffect(() => {
    fetchClinicSettings()
      .then((s) => setClinic(s.profile))
      .catch(() => setClinic(null));
  }, []);

  // Esc closes the canvas
  useEffect(() => {
    if (!openVisit) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenVisit(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openVisit]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiJson<{ data: PatientOverview }>(
        endpoint(API_ENDPOINTS.hospitalPatientOverview, { id }),
      );
      setData(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load patient details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Visits: newest first
  const visits = useMemo(
    () =>
      [...(data?.consultations ?? [])].sort((a, b) =>
        txt(b.createdAt).localeCompare(txt(a.createdAt)),
      ),
    [data],
  );

  const nextFollowUp = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return (data?.followUps ?? [])
      .filter((f) => txt(f.status).toLowerCase() !== "completed" && txt(f.followUpDate) >= today)
      .sort((a, b) => txt(a.followUpDate).localeCompare(txt(b.followUpDate)))[0];
  }, [data]);

  if (loading) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center gap-3 text-[#3a9898]">
        <Loader2 size={30} className="animate-spin" />
        <p className="text-xs font-bold">Loading patient details...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center gap-3 text-center">
        <AlertCircle size={28} className="text-rose-500" />
        <p className="text-sm text-[#5a6a76]">{error || "Patient not found."}</p>
        <div className="flex gap-2">
          <button
            onClick={() => navigate("/patients")}
            className="px-4 py-2 border border-[#dde5e7] text-[#5a6a76] text-xs font-bold rounded-full"
          >
            Back to Patients
          </button>
          <button
            onClick={load}
            className="px-4 py-2 bg-[#3a9898] text-white text-xs font-bold rounded-full flex items-center gap-1.5"
          >
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      </div>
    );
  }

  const p = data.patient;
  const fullName = `${txt(p.firstName)} ${txt(p.lastName)}`.trim() || "Patient";
  const allergies = allergyList(p.allergies);
  const address = [txt(p.address), txt(p.cityPostalCode)].filter(Boolean).join(", ");

  return (
    <div className="space-y-4 animate-in fade-in duration-300 pb-6">
      <style>{REPORT_PRINT_CSS}</style>

      {/* ── Visit canvas (side drawer) ── */}
      {openVisit &&
        createPortal(
          <div className="print-host fixed inset-0 z-50 flex justify-end">
            <div
              className="no-print absolute inset-0 bg-black/40 backdrop-blur-[1px]"
              onClick={() => setOpenVisit(null)}
            />
            <div className="relative w-full max-w-[920px] h-full bg-[#f0f4f5] shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
              <div className="no-print bg-white border-b border-[#dde5e7] px-5 py-3 flex items-center justify-between shrink-0">
                <div>
                  <p className="text-sm font-bold text-[#1a2632]">
                    Visit on {formatDate(openVisit.createdAt)}
                  </p>
                  <p className="text-[11px] text-[#8b9bae]">
                    {txt(openVisit.diagnosedBy) || "Doctor not recorded"} • {statusLabel(openVisit.status)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-2 bg-[#3a9898] hover:bg-[#2b6e6e] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
                  >
                    <Printer size={14} /> Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenVisit(null)}
                    className="w-8 h-8 rounded-lg hover:bg-[#f0f4f5] flex items-center justify-center text-[#8b9bae] hover:text-[#1a2632]"
                    title="Close"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="print-root flex-1 overflow-y-auto p-5">
                <div className="report-page">
                  <ClinicalReportDocument
                    consultation={toClinical(openVisit, data.patient)}
                    clinic={clinic}
                  />
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
      <button
        onClick={() => navigate("/patients")}
        className="flex items-center gap-2 px-3 py-1.5 bg-white border border-[#dde5e7] text-[#3a9898] hover:bg-[#eaf6f5] rounded-xl text-xs font-bold transition-all"
      >
        <ArrowLeft size={14} /> Back to Patients
      </button>

      {/* ── Profile header ── */}
      <div className="bg-white border border-[#dde5e7] rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-5 lg:items-start justify-between">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#c8d8dc] overflow-hidden shrink-0 flex items-center justify-center text-white text-2xl font-bold">
              {p.photoUrl ? (
                <img src={p.photoUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                fullName.charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-[#1a2632]">{fullName}</h1>
                <StatusBadge status={p.status} />
              </div>
              <p className="text-xs text-[#8b9bae] mt-0.5">
                MRN: <span className="font-semibold text-[#5a6a76]">{txt(p.mrn) || `#${p.id}`}</span>
                {" • "}Registered {formatDate(p.createdAt)}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2.5 text-xs text-[#5a6a76]">
                <span className="flex items-center gap-1.5">
                  <User size={13} className="text-[#3a9898]" />
                  {[ageFrom(p.dateOfBirth), genderLabel(p.gender)].filter(Boolean).join(" / ") || "—"}
                </span>
                <span className="flex items-center gap-1.5">
                  <Droplet size={13} className="text-[#3a9898]" /> {txt(p.bloodGroup) || "—"}
                </span>
                <span className="flex items-center gap-1.5">
                  <Phone size={13} className="text-[#3a9898]" /> {txt(p.phone) || "—"}
                </span>
                {p.email && (
                  <span className="flex items-center gap-1.5">
                    <Mail size={13} className="text-[#3a9898]" /> {p.email}
                  </span>
                )}
                {address && (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={13} className="text-[#3a9898]" /> {address}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 lg:min-w-[460px]">
            <SummaryTile label="Total Visits" value={String(data.summary?.totalConsultations ?? visits.length)} />
            <SummaryTile label="Appointments" value={String(data.summary?.totalAppointments ?? data.appointments.length)} />
            <SummaryTile label="Last Visit" value={data.summary?.lastVisit ? formatDate(data.summary.lastVisit) : "—"} />
            <SummaryTile
              label="Next Follow-up"
              value={nextFollowUp ? formatDate(nextFollowUp.followUpDate) : "—"}
              tone={nextFollowUp ? "text-[#3a9898]" : undefined}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5 pt-4 border-t border-[#eef3f5]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae] mb-1.5">Known Allergies</p>
            {allergies.length ? (
              <div className="flex flex-wrap gap-1.5">
                {allergies.map((a) => (
                  <span key={a} className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-600 text-[11px] font-semibold border border-rose-100">
                    {a}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#5a6a76]">None recorded</p>
            )}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae] mb-1.5">Chronic Conditions</p>
            <p className="text-xs text-[#5a6a76]">{txt(p.chronicConditions) || "None recorded"}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae] mb-1.5">Emergency Contact</p>
            <p className="text-xs text-[#5a6a76]">
              {txt(p.emergencyContactName)
                ? `${p.emergencyContactName}${p.relationship ? ` (${p.relationship})` : ""}${p.emergencyContactPhone ? ` • ${p.emergencyContactPhone}` : ""}`
                : "—"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* ── Visit history timeline ── */}
        <div className="xl:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2632] flex items-center gap-2">
              <ClipboardList size={16} className="text-[#3a9898]" /> Visit History & Diagnosis
            </h2>
            <span className="text-[11px] text-[#8b9bae]">{visits.length} visit(s)</span>
          </div>

          {visits.length === 0 ? (
            <div className="bg-white border border-[#dde5e7] rounded-2xl p-10 text-center">
              <Stethoscope size={26} className="mx-auto text-[#b0bec8]" />
              <p className="text-sm font-bold text-[#1a2632] mt-2">No consultations yet</p>
              <p className="text-xs text-[#8b9bae]">Visits appear here after the patient is consulted.</p>
            </div>
          ) : (
            <ol className="border-l-2 border-[#dde5e7] ml-3 space-y-4">
              {visits.map((v) => (
                <VisitCard key={v.id} visit={v} onOpen={() => setOpenVisit(v)} />
              ))}
            </ol>
          )}
        </div>

        {/* ── Appointments & follow-ups ── */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-white border border-[#dde5e7] rounded-2xl p-4">
            <h3 className="text-sm font-bold text-[#1a2632] flex items-center gap-2 mb-3">
              <CalendarDays size={15} className="text-[#3a9898]" /> Appointments
            </h3>
            {data.appointments.length === 0 ? (
              <p className="text-xs text-[#8b9bae]">No appointments.</p>
            ) : (
              <ul className="divide-y divide-[#eef3f5] max-h-[420px] overflow-y-auto">
                {data.appointments.map((a) => (
                  <li key={a.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#1a2632]">
                        {formatDate(a.appointmentDate)}
                        {a.timeSlot ? <span className="text-[#8b9bae] font-semibold"> • {a.timeSlot}</span> : null}
                      </p>
                      <p className="text-[11px] text-[#5a6a76]">
                        {txt(a.doctorName) || "—"}
                        {a.appointmentType ? ` • ${txt(a.appointmentType).replace(/_/g, " ")}` : ""}
                      </p>
                      {a.symptoms && <p className="text-[11px] text-[#8b9bae] line-clamp-1">{a.symptoms}</p>}
                    </div>
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-[#dde5e7] rounded-2xl p-4">
            <h3 className="text-sm font-bold text-[#1a2632] flex items-center gap-2 mb-3">
              <Activity size={15} className="text-[#3a9898]" /> Follow-ups
            </h3>
            {data.followUps.length === 0 ? (
              <p className="text-xs text-[#8b9bae]">No follow-ups scheduled.</p>
            ) : (
              <ul className="divide-y divide-[#eef3f5] max-h-[320px] overflow-y-auto">
                {data.followUps.map((f) => (
                  <li key={f.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#1a2632]">
                        {formatDate(f.followUpDate)}
                        {f.followUpTime ? <span className="text-[#8b9bae] font-semibold"> • {f.followUpTime}</span> : null}
                      </p>
                      <p className="text-[11px] text-[#5a6a76]">{txt(f.doctorName) || "—"}</p>
                      {f.reason && <p className="text-[11px] text-[#8b9bae] line-clamp-1">{f.reason}</p>}
                    </div>
                    <StatusBadge status={f.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryTile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="bg-[#f8fafb] border border-[#e8edf2] rounded-xl px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae]">{label}</p>
      <p className={`text-sm font-bold mt-0.5 ${tone ?? "text-[#1a2632]"}`}>{value}</p>
    </div>
  );
}

function VisitCard({ visit: v, onOpen }: { visit: OverviewConsultation; onOpen: () => void }) {
  const rx = toRxLines(v.prescriptions);
  const vitals: [string, string][] = [
    ["BP", txt(v.bloodPressure)],
    ["Sugar", txt(v.bloodSugar)],
    ["Heart Rate", txt(v.heartRate)],
    ["Weight", txt(v.bodyWeight)],
    ["Height", txt(v.bodyHeight)],
  ].filter(([, val]) => val) as [string, string][];

  return (
    <li className="relative ml-5">
      <span className="absolute -left-[27px] top-4 w-4 h-4 rounded-full bg-white border-[3px] border-[#3a9898]" />
      <div className="bg-white border border-[#dde5e7] rounded-2xl p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#eef3f5]">
          <div>
            <p className="text-sm font-bold text-[#1a2632]">{formatDate(v.createdAt)}</p>
            <p className="text-[11px] text-[#8b9bae]">
              <Stethoscope size={11} className="inline mr-1 -mt-0.5" />
              {txt(v.diagnosedBy) || "Doctor not recorded"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={v.status} />
            <button
              type="button"
              onClick={onOpen}
              className="px-3 py-1 rounded-full border border-[#dde5e7] text-[11px] font-semibold text-[#5a6a76] hover:text-[#3a9898] hover:border-[#3a9898]"
            >
              Open
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5 pt-3">
          <Detail label="Chief Complaint" value={txt(v.chiefComplaint)} />
          <Detail label="Diagnosis" value={txt(v.diagnosis)} strong />
          {v.conditions && <Detail label="Conditions" value={txt(v.conditions)} />}
          {v.allergies && <Detail label="Allergies" value={txt(v.allergies)} />}
        </div>

        {vitals.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {vitals.map(([label, value]) => (
              <span key={label} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f8fafb] border border-[#e8edf2] text-[11px]">
                <HeartPulse size={11} className="text-[#3a9898]" />
                <span className="text-[#8b9bae]">{label}:</span>
                <span className="font-bold text-[#1a2632]">{value}</span>
              </span>
            ))}
          </div>
        )}

        {rx.length > 0 && (
          <div className="mt-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae] mb-1.5 flex items-center gap-1">
              <Pill size={11} /> Prescription
            </p>
            <ul className="space-y-1">
              {rx.map((line, i) => (
                <li key={i} className="text-xs text-[#1a2632]">
                  <span className="font-bold">{line.name}</span>
                  <span className="text-[#5a6a76]">
                    {[line.dosage, line.frequency, line.duration, line.food].filter(Boolean).length
                      ? ` — ${[line.dosage, line.frequency, line.duration, line.food].filter(Boolean).join(" • ")}`
                      : ""}
                    {line.instructions ? ` (${line.instructions})` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(v.patientNote || v.followUpDate) && (
          <div className="mt-3 pt-3 border-t border-[#eef3f5] grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2">
            {v.patientNote && <Detail label="Doctor Notes" value={txt(v.patientNote)} />}
            {v.followUpDate && <Detail label="Follow-up" value={formatDate(v.followUpDate)} />}
          </div>
        )}
      </div>
    </li>
  );
}

function Detail({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae]">{label}</p>
      <p className={`text-xs mt-0.5 whitespace-pre-wrap ${strong ? "font-bold text-[#1a2632]" : "text-[#5a6a76]"}`}>
        {value || "—"}
      </p>
    </div>
  );
}
