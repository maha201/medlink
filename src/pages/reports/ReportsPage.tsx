import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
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
import { apiJson, ApiError, endpoint, formatDate, formatINR } from "@/lib/api/apiJson";
import {
  InvoiceDocument,
  PRINT_CSS,
  type InvoiceDetail,
} from "@/pages/billing/InvoicePage";

/** Row from GET hospital/invoices */
interface InvoiceRow {
  id: number;
  invoiceNo: string;
  consultationId: number | null;
  patientId: number;
  patientName: string | null;
  mrn: string | null;
  doctorName: string | null;
  invoiceDate: string;
  consultationDate: string | null;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  paymentMethod: string | null;
  unpricedItems: number;
}

interface ListResponse {
  data: InvoiceRow[];
  meta: { current_page: number; per_page: number; total: number; last_page: number };
}

const PER_PAGE = 50;
const MAX_PRINT = 50;

const STATUS_STYLES: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial: "bg-amber-50 text-amber-700 border-amber-200",
  unpaid: "bg-rose-50 text-rose-600 border-rose-200",
};

export default function ReportsPage(): React.ReactElement {
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [meta, setMeta] = useState<ListResponse["meta"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [patient, setPatient] = useState<{ id: number; name: string } | null>(null);
  const [page, setPage] = useState(1);

  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const [preview, setPreview] = useState<InvoiceDetail[] | null>(null);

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
    const q = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
    if (search) q.set("search", search);
    if (status) q.set("status", status);
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    if (patient) q.set("patient_id", String(patient.id));
    try {
      const res = await apiJson<ListResponse>(`${API_ENDPOINTS.hospitalInvoices}?${q.toString()}`);
      setRows(res.data ?? []);
      setMeta(res.meta ?? null);
      setSelectedRows([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load billing report.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, from, to, patient]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          billed: acc.billed + r.grandTotal,
          paid: acc.paid + r.amountPaid,
          due: acc.due + r.balanceDue,
        }),
        { billed: 0, paid: 0, due: 0 },
      ),
    [rows],
  );

  const toggleSelectAll = (e: React.ChangeEvent<HTMLInputElement>): void => {
    setSelectedRows(e.target.checked ? rows.map((r) => r.id) : []);
  };

  const toggleSelectRow = (id: number): void => {
    setSelectedRows((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  /** Rows the export applies to: the selection, otherwise everything currently listed. */
  const exportRows = selectedRows.length
    ? rows.filter((r) => selectedRows.includes(r.id))
    : rows;

  const handleExportCsv = (): void => {
    if (!exportRows.length) return;
    const header = [
      "Invoice No", "Invoice Date", "Patient", "Patient ID", "Doctor", "Consultation Date",
      "Grand Total", "Amount Paid", "Balance Due", "Payment Status", "Payment Method",
    ];
    const lines = exportRows.map((r) => [
      r.invoiceNo, r.invoiceDate, r.patientName ?? "", r.mrn ?? "", r.doctorName ?? "",
      r.consultationDate ?? "", r.grandTotal.toFixed(2), r.amountPaid.toFixed(2),
      r.balanceDue.toFixed(2), r.paymentStatus, r.paymentMethod ?? "",
    ]);
    const csv = [header, ...lines]
      .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `billing-report${patient ? `-${patient.name.replace(/\s+/g, "_")}` : ""}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /** Loads full invoice details and opens the printable invoice preview. */
  const handlePrintInvoices = async (): Promise<void> => {
    setPrintError(null);
    const targets = exportRows.slice(0, MAX_PRINT);
    if (!targets.length) return;
    setPreparing(true);
    try {
      const details = await Promise.all(
        targets.map((r) =>
          apiJson<{ data: InvoiceDetail }>(endpoint(API_ENDPOINTS.hospitalInvoiceById, { id: r.id })).then(
            (res) => res.data,
          ),
        ),
      );
      setPreview(details);
    } catch (err) {
      setPrintError(err instanceof ApiError ? err.message : "Failed to prepare invoices for printing.");
    } finally {
      setPreparing(false);
    }
  };

  const filterByPatient = (row: InvoiceRow) => {
    setPatient({ id: row.patientId, name: row.patientName || row.mrn || `Patient ${row.patientId}` });
    setPage(1);
  };

  const exportLabel = selectedRows.length
    ? `${selectedRows.length} selected`
    : patient
      ? `all of ${patient.name}`
      : `${rows.length} listed`;

  const inputCls =
    "px-3 py-2 bg-[#f5f7f8] border border-[#dde5e7] rounded-full text-xs text-[#1a2632] focus:outline-none focus:border-[#3a9898]";

  return (
    <div className="animate-in fade-in duration-500 space-y-4">
      <style>{PRINT_CSS}</style>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard label="Total Billed" value={formatINR(totals.billed)} />
        <SummaryCard label="Collected" value={formatINR(totals.paid)} tone="text-emerald-600" />
        <SummaryCard label="Outstanding" value={formatINR(totals.due)} tone="text-rose-600" />
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-[#dde5e7] overflow-hidden">
        {/* Header & Filter Controls */}
        <div className="p-6 border-b border-[#dde5e7] bg-white space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#1a2632]">Billing Report</h2>
              <p className="text-xs text-[#8b9bae] mt-0.5">
                Consultation invoices by patient. Select rows or filter a patient, then export.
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
                onClick={handlePrintInvoices}
                disabled={!rows.length || preparing}
                type="button"
                className="flex items-center gap-2 px-5 py-2 bg-[#3a9898] hover:bg-[#2b6e6e] disabled:opacity-50 text-white text-xs font-bold rounded-full transition-all shadow-sm shadow-[#3a9898]/20"
                title={`Print ${exportLabel} as invoices`}
              >
                {preparing ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} strokeWidth={2} />}
                Print Invoices ({exportLabel})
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
                placeholder="Patient name, ID, phone, invoice no..."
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
              <option value="">All Payment Status</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partially Paid</option>
              <option value="paid">Paid</option>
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
          {printError && (
            <p className="text-xs font-semibold text-rose-600 flex items-center gap-1.5">
              <AlertCircle size={14} /> {printError}
            </p>
          )}
          {exportRows.length > MAX_PRINT && (
            <p className="text-[11px] text-amber-700">
              Only the first {MAX_PRINT} invoices are printed at once. Narrow the filter to print the rest.
            </p>
          )}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[#8b9bae]">
              <Loader2 size={24} className="animate-spin text-[#3a9898]" />
              <span className="text-xs font-semibold">Loading billing report...</span>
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
              <p className="text-sm font-bold text-[#1a2632]">No invoices found</p>
              <p className="text-xs text-[#8b9bae]">
                Bills appear here after a completed consultation is billed ("Generate / View Bill").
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
                  {["Patient", "Invoice", "Doctor", "Consultation", "Total", "Paid", "Balance", "Status", ""].map((h) => (
                    <th key={h} className="py-4 px-4 text-xs font-medium text-[#8b9bae] whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dde5e7]">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#f5f7f8] transition-colors">
                    <td className="py-4 pl-6 pr-4">
                      <input
                        type="checkbox"
                        checked={selectedRows.includes(row.id)}
                        onChange={() => toggleSelectRow(row.id)}
                        className="w-4 h-4 rounded border-[#dde5e7] text-[#3a9898] focus:ring-[#3a9898] bg-[#f5f7f8] cursor-pointer"
                      />
                    </td>
                    <td className="py-4 px-4">
                      <button
                        type="button"
                        onClick={() => filterByPatient(row)}
                        className="text-sm font-bold text-[#1a2632] hover:text-[#3a9898] text-left"
                        title="Show only this patient's invoices"
                      >
                        {row.patientName || "—"}
                      </button>
                      <div className="text-xs text-[#8b9bae]">#{row.mrn || row.patientId}</div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="text-sm font-semibold text-[#1a2632]">{row.invoiceNo}</div>
                      <div className="text-xs text-[#8b9bae]">{formatDate(row.invoiceDate)}</div>
                    </td>
                    <td className="py-4 px-4 text-sm text-[#5a6a76]">{row.doctorName || "—"}</td>
                    <td className="py-4 px-4 text-sm text-[#5a6a76] whitespace-nowrap">
                      {formatDate(row.consultationDate)}
                    </td>
                    <td className="py-4 px-4 text-sm font-bold text-[#1a2632] tabular-nums whitespace-nowrap">
                      {formatINR(row.grandTotal)}
                    </td>
                    <td className="py-4 px-4 text-sm text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatINR(row.amountPaid)}
                    </td>
                    <td className="py-4 px-4 text-sm text-rose-600 tabular-nums whitespace-nowrap">
                      {formatINR(row.balanceDue)}
                    </td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex px-3 py-1 rounded-full border text-xs font-semibold capitalize ${STATUS_STYLES[row.paymentStatus]}`}>
                        {row.paymentStatus}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <Link
                        to={`/billing/invoices/${row.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#dde5e7] text-[#5a6a76] hover:text-[#3a9898] hover:border-[#3a9898] text-xs font-semibold"
                      >
                        <Eye size={13} /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {meta && meta.last_page > 1 && (
          <div className="px-6 py-3 border-t border-[#dde5e7] flex items-center justify-between text-xs text-[#5a6a76]">
            <span>
              Page {meta.current_page} of {meta.last_page} • {meta.total} invoices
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

      {/* Printable invoice preview (portal to <body> so print positioning is not affected by the app layout) */}
      {preview && createPortal(
        <div className="print-host fixed inset-0 z-50 bg-black/50 flex flex-col">
          <div className="no-print bg-white border-b border-[#dde5e7] px-6 py-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[#1a2632]">Invoice Print Preview</p>
              <p className="text-[11px] text-[#8b9bae]">{preview.length} invoice(s) • each prints on its own A4 page</p>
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
            {preview.map((inv) => (
              <div key={inv.id} className="invoice-page max-w-[900px] mx-auto">
                <InvoiceDocument invoice={inv} />
              </div>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

function SummaryCard({ label, value, tone = "text-[#1a2632]" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-[#dde5e7] p-4">
      <p className="text-[11.5px] font-semibold text-[#8b9bae]">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${tone}`}>{value}</p>
      <p className="text-[10.5px] text-[#8b9bae] mt-0.5">Invoices in current view</p>
    </div>
  );
}
