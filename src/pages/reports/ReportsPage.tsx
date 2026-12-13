import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { API_ENDPOINTS } from "@/lib/api/api";
import { apiJson, ApiError, formatDate } from "@/lib/api/apiJson";
import { fetchClinicSettings, type ProfileSettings } from "@/components/settings/settingsApi";
import {
  ClinicalReportDocument,
  REPORT_PRINT_CSS,
  genderLabel,
  toRxLines,
  type ClinicalConsultation,
} from "./ClinicalReportDocument";

interface ListResponse {
  data: ClinicalConsultation[];
  meta: { current_page: number; per_page: number; total: number; last_page: number };
}

const PER_PAGE = 50;
const MAX_PRINT = 50;

const STATUS_STYLES: Record<string, string> = {
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  draft: "bg-amber-50 text-amber-700 border-amber-200",
};

export default function ReportsPage(): React.ReactElement {
  const [rows, setRows] = useState<ClinicalConsultation[]>([]);
  const [meta, setMeta] = useState<ListResponse["meta"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clinic, setClinic] = useState<ProfileSettings | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("completed");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [patient, setPatient] = useState<{ id: string; name: string } | null>(null);
  const [page, setPage] = useState(1);

  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [preview, setPreview] = useState<ClinicalConsultation[] | null>(null);

  // Clinic header for the printed report (optional: report still prints without it)
  useEffect(() => {
    fetchClinicSettings()
      .then((s) => setClinic(s.profile))
      .catch(() => setClinic(null));
  }, []);

  // Debounce the search box
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const q = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE), status });
    if (search) q.set("search", search);
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    if (patient) q.set("patient_id", patient.id);
    try {
      const res = await apiJson<ListResponse>(`${API_ENDPOINTS.hospitalConsultations}?${q.toString()}`);
      setRows(res.data ?? []);
      setMeta(res.meta ?? null);
      setSelectedRows([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load patient reports.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, from, to, patient]);

  useEffect(() => {
    load();
  }, [load]);

  const rowKey = (r: ClinicalConsultation) => String(r.id);

  const toggleSelectAll = (e: React.ChangeEvent<HTMLInputElement>): void => {
    setSelectedRows(e.target.checked ? rows.map(rowKey) : []);
  };

  const toggleSelectRow = (id: string): void => {
    setSelectedRows((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  /** Rows the export applies to: the selection, otherwise everything currently listed. */
  const exportRows = selectedRows.length
    ? rows.filter((r) => selectedRows.includes(rowKey(r)))
    : rows;

  const handleExportCsv = (): void => {
    if (!exportRows.length) return;
    const header = [
      "Report No", "Visit Date", "Patient", "Patient ID", "Age", "Gender", "Phone", "Doctor",
      "Chief Complaint", "Diagnosis", "Conditions", "Allergies",
      "Blood Pressure", "Blood Sugar", "Heart Rate", "Weight", "Height",
      "Prescription", "Doctor Notes", "Follow-up Date", "Status",
    ];
    const lines = exportRows.map((r) => [
      `CR-${String(r.id).padStart(5, "0")}`,
      r.created_at?.slice(0, 10) ?? "",
      r.patientName ?? "",
      r.mrn ?? String(r.patient_id),
      r.age ?? "",
      genderLabel(r.gender),
      r.phone ?? "",
      r.diagnosed_by ?? "",
      r.chief_complaint ?? "",
      r.diagnosis ?? "",
      r.conditions ?? "",
      r.allergies ?? "",
      r.blood_pressure ?? "",
      r.blood_sugar ?? "",
      r.heart_rate ?? "",
      r.body_weight ?? "",
      r.body_height ?? "",
      toRxLines(r.prescriptions)
        .map((l) => [l.name, l.dosage, l.frequency, l.duration, l.food].filter(Boolean).join(" "))
        .join(" | "),
      r.patient_note ?? "",
      r.follow_up_date ?? "",
      r.status ?? "",
    ]);
    const csv = [header, ...lines]
      .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `patient-report${patient ? `-${patient.name.replace(/\s+/g, "_")}` : ""}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /** Patient-wise reports print oldest visit first. */
  const openPrintPreview = (list: ClinicalConsultation[]) => {
    const sorted = [...list.slice(0, MAX_PRINT)].sort((a, b) =>
      String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")),
    );
    if (sorted.length) setPreview(sorted);
  };

  const filterByPatient = (row: ClinicalConsultation) => {
    setPatient({
      id: String(row.patient_id),
      name: row.patientName || row.mrn || `Patient ${row.patient_id}`,
    });
    setPage(1);
  };

  const exportLabel = selectedRows.length
    ? `${selectedRows.length} selected`
    : patient
      ? `all of ${patient.name}`
      : `${rows.length} listed`;

  const inputCls =
    "px-3 py-2 bg-[#f5f7f8] border border-[#dde5e7] rounded-full text-xs text-[#1a2632] focus:outline-none focus:border-[#3a9898]";

  const uniquePatients = new Set(rows.map((r) => String(r.patient_id))).size;
  const withFollowUp = rows.filter((r) => r.follow_up_date).length;

  return (
    <div className="animate-in fade-in duration-500 space-y-4">
      <style>{REPORT_PRINT_CSS}</style>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard label="Consultations" value={String(meta?.total ?? rows.length)} hint="Matching the current filter" />
        <SummaryCard label="Patients" value={String(uniquePatients)} hint="On this page" />
        <SummaryCard label="Follow-ups Scheduled" value={String(withFollowUp)} hint="On this page" tone="text-[#3a9898]" />
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-[#dde5e7] overflow-hidden">
        {/* Header & Filter Controls */}
        <div className="p-6 border-b border-[#dde5e7] bg-white space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#1a2632]">Patient Clinical Report</h2>
              <p className="text-xs text-[#8b9bae] mt-0.5">
                Consultation details, vitals, diagnosis and prescription by patient. Click a patient name for a patient-wise report.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCsv}
                disabled={!rows.length}
                type="button"
                className="flex items-center gap-2 px-4 py-2 bg-white border border-[#3a9898] text-[#3a9898] hover:bg-[#eaf6f5] disabled:opacity-50 text-xs font-bold rounded-full transition-all"
                title={`Export ${exportLabel} as CSV`}
              >
                <Download size={15} strokeWidth={2} /> Export CSV
              </button>
              <button
                onClick={() => openPrintPreview(exportRows)}
                disabled={!rows.length}
                type="button"
                className="flex items-center gap-2 px-5 py-2 bg-[#3a9898] hover:bg-[#2b6e6e] disabled:opacity-50 text-white text-xs font-bold rounded-full transition-all shadow-sm shadow-[#3a9898]/20"
                title={`Print ${exportLabel}`}
              >
                <Printer size={15} strokeWidth={2} />
                Print Reports ({exportLabel})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8b9bae]" size={14} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Patient name, MRN, phone, diagnosis..."
                className={`${inputCls} pl-9 w-72`}
              />
            </div>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className={inputCls}
            >
              <option value="completed">Completed Consultations</option>
              <option value="draft">Drafts / In Progress</option>
              <option value="all">All Consultations</option>
            </select>
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8b9bae]">
              From
              <input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={inputCls} />
            </label>
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8b9bae]">
              To
              <input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={inputCls} />
            </label>
            {patient && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 bg-[#eaf6f5] border border-[#c4e4e0] text-[#3a9898] text-xs font-bold rounded-full">
                Patient: {patient.name}
                <button type="button" onClick={() => { setPatient(null); setPage(1); }} title="Clear patient filter">
                  <X size={13} />
                </button>
              </span>
            )}
          </div>
          {exportRows.length > MAX_PRINT && (
            <p className="text-[11px] text-amber-700">
              Only the first {MAX_PRINT} reports are printed at once. Narrow the filter to print the rest.
            </p>
          )}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[#8b9bae]">
              <Loader2 size={24} className="animate-spin text-[#3a9898]" />
              <span className="text-xs font-semibold">Loading patient reports...</span>
            </div>
          ) : error ? (
            <div className="py-20 flex flex-col items-center gap-3 text-center">
              <AlertCircle size={26} className="text-rose-500" />
              <p className="text-xs text-[#5a6a76]">{error}</p>
              <button onClick={load} className="px-4 py-2 bg-[#3a9898] text-white text-xs font-bold rounded-full flex items-center gap-1.5">
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          ) : rows.length === 0 ? (
            <div className="py-20 flex flex-col items-center gap-2 text-center">
              <FileText size={26} className="text-[#b0bec8]" />
              <p className="text-sm font-bold text-[#1a2632]">No consultations found</p>
              <p className="text-xs text-[#8b9bae]">
                Reports appear here once a consultation is finalized. Change the filter to see drafts.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white border-b border-[#dde5e7]">
                  <th className="py-4 pl-6 pr-4 w-12">
                    <input
                      type="checkbox"
                      onChange={toggleSelectAll}
                      checked={selectedRows.length === rows.length && rows.length > 0}
                      className="w-4 h-4 rounded border-[#dde5e7] text-[#3a9898] focus:ring-[#3a9898] bg-[#f5f7f8] cursor-pointer"
                    />
                  </th>
                  {["Patient", "Visit Date", "Doctor", "Chief Complaint", "Diagnosis", "Rx", "Follow-up", "Status", ""].map((h) => (
                    <th key={h} className="py-4 px-4 text-xs font-medium text-[#8b9bae] whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dde5e7]">
                {rows.map((row) => {
                  const key = rowKey(row);
                  const rxCount = toRxLines(row.prescriptions).length;
                  const st = String(row.status ?? "").toLowerCase();
                  return (
                    <tr key={key} className="hover:bg-[#f5f7f8] transition-colors">
                      <td className="py-4 pl-6 pr-4">
                        <input
                          type="checkbox"
                          checked={selectedRows.includes(key)}
                          onChange={() => toggleSelectRow(key)}
                          className="w-4 h-4 rounded border-[#dde5e7] text-[#3a9898] focus:ring-[#3a9898] bg-[#f5f7f8] cursor-pointer"
                        />
                      </td>
                      <td className="py-4 px-4">
                        <button
                          type="button"
                          onClick={() => filterByPatient(row)}
                          className="text-sm font-bold text-[#1a2632] hover:text-[#3a9898] text-left"
                          title="Show only this patient's consultations"
                        >
                          {row.patientName || "—"}
                        </button>
                        <div className="text-xs text-[#8b9bae]">
                          #{row.mrn || row.patient_id}
                          {row.age != null || row.gender ? ` • ${[row.age != null ? `${row.age}y` : "", genderLabel(row.gender)].filter(Boolean).join(" / ")}` : ""}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-sm text-[#5a6a76] whitespace-nowrap">{formatDate(row.created_at)}</td>
                      <td className="py-4 px-4 text-sm text-[#5a6a76]">{row.diagnosed_by || "—"}</td>
                      <td className="py-4 px-4 text-sm text-[#5a6a76] max-w-[220px]">
                        <p className="truncate" title={row.chief_complaint ?? ""}>{row.chief_complaint || "—"}</p>
                      </td>
                      <td className="py-4 px-4 text-sm font-semibold text-[#1a2632] max-w-[200px]">
                        <p className="truncate" title={row.diagnosis ?? ""}>{row.diagnosis || "—"}</p>
                      </td>
                      <td className="py-4 px-4 text-sm text-[#5a6a76] whitespace-nowrap">
                        {rxCount ? `${rxCount} item${rxCount > 1 ? "s" : ""}` : "—"}
                      </td>
                      <td className="py-4 px-4 text-sm text-[#5a6a76] whitespace-nowrap">
                        {row.follow_up_date ? formatDate(row.follow_up_date) : "—"}
                      </td>
                      <td className="py-4 px-4">
                        <span className={`inline-flex px-3 py-1 rounded-full border text-xs font-semibold capitalize ${STATUS_STYLES[st] ?? "bg-slate-50 text-slate-600 border-slate-200"}`}>
                          {st || "—"}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openPrintPreview([row])}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#dde5e7] text-[#5a6a76] hover:text-[#3a9898] hover:border-[#3a9898] text-xs font-semibold"
                        >
                          <Eye size={13} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {meta && meta.last_page > 1 && (
          <div className="px-6 py-3 border-t border-[#dde5e7] flex items-center justify-between text-xs text-[#5a6a76]">
            <span>
              Page {meta.current_page} of {meta.last_page} • {meta.total} consultations
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="p-1.5 rounded-lg border border-[#dde5e7] disabled:opacity-40">
                <ChevronLeft size={14} />
              </button>
              <button disabled={page >= meta.last_page} onClick={() => setPage((p) => p + 1)} className="p-1.5 rounded-lg border border-[#dde5e7] disabled:opacity-40">
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Printable report preview (portal to <body> so print positioning is not affected by the app layout) */}
      {preview && createPortal(
        <div className="print-host fixed inset-0 z-50 bg-black/50 flex flex-col">
          <div className="no-print bg-white border-b border-[#dde5e7] px-6 py-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[#1a2632]">Patient Report Preview</p>
              <p className="text-[11px] text-[#8b9bae]">
                {preview.length} report(s) • each prints on its own A4 page
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPreview(null)}
                className="px-4 py-2 border border-[#dde5e7] text-[#5a6a76] text-xs font-bold rounded-xl"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-[#3a9898] hover:bg-[#2b6e6e] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Printer size={14} /> Print / Save as PDF
              </button>
            </div>
          </div>
          <div className="print-root flex-1 overflow-y-auto p-6 space-y-6 bg-[#f0f4f5]">
            {preview.map((c) => (
              <div key={String(c.id)} className="report-page">
                <ClinicalReportDocument consultation={c} clinic={clinic} />
              </div>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  tone = "text-[#1a2632]",
}: {
  label: string;
  value: string;
  hint: string;
  tone?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#dde5e7] p-4">
      <p className="text-[11.5px] font-semibold text-[#8b9bae]">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${tone}`}>{value}</p>
      <p className="text-[10.5px] text-[#8b9bae] mt-0.5">{hint}</p>
    </div>
  );
}
