import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Loader2,
  Printer,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { API_ENDPOINTS } from "@/lib/api/api";
import { apiJson, ApiError, endpoint, formatDate, formatINR } from "@/lib/api/apiJson";

export interface InvoiceItem {
  id: number;
  lineType: "consultation" | "procedure" | "medicine" | "other";
  inventoryItemId: number | null;
  description: string;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
  taxAmount: number;
  amount: number;
  priceSource: "fee" | "inventory" | "manual" | "unpriced";
}

export interface InvoiceDetail {
  id: number;
  invoiceNo: string;
  invoiceDate: string;
  consultationId: number | null;
  appointmentId: number | null;
  consultationDate: string | null;
  doctorName: string | null;
  consultationFee: number;
  otherCharges: number;
  medicineSubtotal: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  paymentMethod: string | null;
  unpricedItems: number;
  notes: string | null;
  patient: {
    id: number;
    mrn: string;
    name: string;
    gender: string | null;
    age: number | null;
    phone: string | null;
    email: string | null;
    address: string | null;
  } | null;
  items: InvoiceItem[];
  payments: { id: number; amount: number; method: string; reference: string | null; paidAt: string }[];
  clinic: {
    name: string;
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
    footerNote: string;
  };
  allowedPaymentModes: string[];
}

const METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  insurance: "Insurance",
  multiple: "Split (Multiple)",
};

const STATUS_STYLES: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial: "bg-amber-50 text-amber-700 border-amber-200",
  unpaid: "bg-rose-50 text-rose-600 border-rose-200",
};

export const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 12mm; }
  body * { visibility: hidden !important; }
  .print-root, .print-root * { visibility: visible !important; }
  .print-root { position: absolute !important; left: 0; top: 0; width: 100%; overflow: visible !important; max-height: none !important; height: auto !important; background: #fff !important; padding: 0 !important; margin: 0 !important; }
  .invoice-sheet { box-shadow: none !important; border: none !important; margin: 0 !important; padding: 0 !important; border-radius: 0 !important; }
  .invoice-page + .invoice-page { page-break-before: always; break-before: page; }
  .print-host { position: static !important; inset: auto !important; display: block !important; background: none !important; }
  .no-print { display: none !important; }
  .invoice-sheet tr { page-break-inside: avoid; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

export default function InvoicePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiJson<{ data: InvoiceDetail }>(
        endpoint(API_ENDPOINTS.hospitalInvoiceById, { id }),
      );
      setInvoice(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load invoice.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#8b9bae]">
        <Loader2 size={26} className="animate-spin text-[#3a9898]" />
        <span className="text-xs font-semibold">Loading invoice...</span>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-center">
        <AlertCircle size={28} className="text-rose-500" />
        <p className="text-sm font-bold text-[#1a2632]">Invoice unavailable</p>
        <p className="text-xs text-[#8b9bae]">{error}</p>
        <div className="flex gap-2">
          <button
            onClick={() => navigate(-1)}
            className="px-4 py-2 border border-[#dde5e7] text-[#5a6a76] text-xs font-bold rounded-xl"
          >
            Go Back
          </button>
          <button
            onClick={load}
            className="px-4 py-2 bg-[#3a9898] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
          >
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-500 space-y-4">
      <style>{PRINT_CSS}</style>

      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-xs font-bold text-[#5a6a76] hover:text-[#3a9898]"
        >
          <ArrowLeft size={15} /> Back
        </button>
        <div className="flex items-center gap-2">
          {invoice.patient && (
            <Link
              to={`/patients/${invoice.patient.id}`}
              className="px-4 py-2 bg-white border border-[#dde5e7] text-[#5a6a76] hover:text-[#3a9898] text-xs font-bold rounded-xl"
            >
              Patient Details
            </Link>
          )}
          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-[#3a9898] hover:bg-[#2b6e6e] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
          >
            <Printer size={14} /> Print Invoice
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 print-root">
          <InvoiceDocument invoice={invoice} />
        </div>
        <div className="xl:col-span-4 space-y-4 no-print">
          <PaymentPanel invoice={invoice} onUpdated={setInvoice} />
        </div>
      </div>
    </div>
  );
}

export function InvoiceDocument({ invoice }: { invoice: InvoiceDetail }) {
  const { clinic, patient } = invoice;
  const medicines = invoice.items.filter((i) => i.lineType === "medicine");
  const charges = invoice.items.filter((i) => i.lineType !== "medicine");
  const showTax = invoice.taxAmount > 0;
  const address = [
    clinic.addressLine1,
    clinic.addressLine2,
    [clinic.city, clinic.state].filter(Boolean).join(", "),
    clinic.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div
      className="invoice-sheet bg-white border border-[#dde5e7] rounded-2xl shadow-sm p-8 text-[#1a2632] text-[12px] leading-relaxed"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-6 pb-5 border-b-2 border-[#0b5c54]">
        <div className="flex items-start gap-4">
          {clinic.logo ? (
            <img src={clinic.logo} alt="Clinic logo" className="w-16 h-16 object-contain" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-[#eaf6f5] border border-[#c4e4e0] flex items-center justify-center text-[#0b5c54]">
              <Building2 size={28} />
            </div>
          )}
          <div>
            <h1 className="text-xl font-extrabold text-[#0b5c54] leading-tight">{clinic.name}</h1>
            {clinic.tagline && <p className="text-[11px] text-[#5a6a76]">{clinic.tagline}</p>}
            {address && <p className="text-[11px] text-[#5a6a76] mt-1 max-w-md">{address}</p>}
            <p className="text-[11px] text-[#5a6a76]">
              {[clinic.phone && `Ph: ${clinic.phone}`, clinic.altPhone, clinic.email]
                .filter(Boolean)
                .join(" • ")}
            </p>
            {(clinic.regNumber || clinic.gstNumber) && (
              <p className="text-[10.5px] text-[#5a6a76] mt-0.5">
                {[clinic.regNumber && `Reg. No: ${clinic.regNumber}`, clinic.gstNumber && `GSTIN: ${clinic.gstNumber}`]
                  .filter(Boolean)
                  .join("   |   ")}
              </p>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg font-extrabold tracking-widest text-[#1a2632]">INVOICE</p>
          <p className="text-[11px] text-[#5a6a76] mt-1">
            Invoice No: <span className="font-bold text-[#1a2632]">{invoice.invoiceNo}</span>
          </p>
          <p className="text-[11px] text-[#5a6a76]">
            Date: <span className="font-bold text-[#1a2632]">{formatDate(invoice.invoiceDate)}</span>
          </p>
          <span
            className={`inline-block mt-2 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${STATUS_STYLES[invoice.paymentStatus]}`}
          >
            {invoice.paymentStatus}
          </span>
        </div>
      </div>

      {/* Patient & Visit */}
      <div className="grid grid-cols-2 gap-6 py-5 border-b border-[#e8edf2]">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae] mb-1.5">Billed To</p>
          <p className="text-sm font-bold">{patient?.name ?? "—"}</p>
          <p>Patient ID: <span className="font-semibold">{patient?.mrn ?? "—"}</span></p>
          {(patient?.age != null || patient?.gender) && (
            <p>
              {[patient?.age != null ? `${patient.age} yrs` : null, patient?.gender ? capitalize(patient.gender) : null]
                .filter(Boolean)
                .join(" / ")}
            </p>
          )}
          {patient?.phone && <p>Phone: {patient.phone}</p>}
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae] mb-1.5">Consultation</p>
          <p>Doctor: <span className="font-bold">{invoice.doctorName || "—"}</span></p>
          <p>Consultation Date: <span className="font-semibold">{formatDate(invoice.consultationDate)}</span></p>
          <p>
            Visit Ref: <span className="font-semibold">
              {invoice.consultationId ? `CONS-${invoice.consultationId}` : "—"}
              {invoice.appointmentId ? ` / APT-${invoice.appointmentId}` : ""}
            </span>
          </p>
        </div>
      </div>

      {/* Charges */}
      {charges.length > 0 && (
        <div className="pt-5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae] mb-2">Consultation & Procedure Charges</p>
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#f2faf9] text-[10.5px] text-[#5a6a76]">
                <th className="text-left py-2 px-2 w-10">S.No</th>
                <th className="text-left py-2 px-2">Description</th>
                <th className="text-right py-2 px-2 w-32">Amount</th>
              </tr>
            </thead>
            <tbody>
              {charges.map((c, i) => (
                <tr key={c.id} className="border-b border-[#eef3f5]">
                  <td className="py-2 px-2">{i + 1}</td>
                  <td className="py-2 px-2">{c.description}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{formatINR(c.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Medicines */}
      <div className="pt-5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b9bae] mb-2">Prescribed Medicines</p>
        {medicines.length === 0 ? (
          <p className="text-[11px] text-[#8b9bae] py-2">No medicines were prescribed in this consultation.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#f2faf9] text-[10.5px] text-[#5a6a76]">
                <th className="text-left py-2 px-2 w-10">S.No</th>
                <th className="text-left py-2 px-2">Medicine Name</th>
                <th className="text-left py-2 px-2">Dosage</th>
                <th className="text-left py-2 px-2">Frequency</th>
                <th className="text-left py-2 px-2">Duration</th>
                <th className="text-right py-2 px-2">Qty</th>
                <th className="text-right py-2 px-2">Unit Price</th>
                {showTax && <th className="text-right py-2 px-2">GST</th>}
                <th className="text-right py-2 px-2">Amount</th>
              </tr>
            </thead>
            <tbody>
              {medicines.map((m, i) => (
                <tr key={m.id} className="border-b border-[#eef3f5] align-top">
                  <td className="py-2 px-2">{i + 1}</td>
                  <td className="py-2 px-2 font-semibold">
                    {m.description}
                    {m.priceSource === "unpriced" && (
                      <span className="block text-[9.5px] font-bold text-amber-600">Price not available — not billed</span>
                    )}
                  </td>
                  <td className="py-2 px-2">{m.dosage || "—"}</td>
                  <td className="py-2 px-2">{m.frequency || "—"}</td>
                  <td className="py-2 px-2">{m.duration || "—"}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{m.quantity > 0 ? trimQty(m.quantity) : "—"}</td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    {m.priceSource === "unpriced" ? "—" : formatINR(m.unitPrice)}
                  </td>
                  {showTax && (
                    <td className="py-2 px-2 text-right tabular-nums">
                      {m.taxAmount > 0 ? `${formatINR(m.taxAmount)} (${m.taxPercent}%)` : "—"}
                    </td>
                  )}
                  <td className="py-2 px-2 text-right tabular-nums font-semibold">
                    {m.priceSource === "unpriced" ? "—" : formatINR(m.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Summary */}
      <div className="flex justify-end pt-5">
        <table className="w-72 text-[12px]">
          <tbody>
            <SummaryRow label="Consultation Fee" value={invoice.consultationFee} />
            {invoice.otherCharges > 0 && <SummaryRow label="Other Charges" value={invoice.otherCharges} />}
            <SummaryRow label="Medicine Subtotal" value={invoice.medicineSubtotal} />
            {invoice.discountAmount > 0 && <SummaryRow label="Discount" value={-invoice.discountAmount} />}
            {invoice.taxAmount > 0 && <SummaryRow label="GST" value={invoice.taxAmount} />}
            <tr className="border-t-2 border-[#0b5c54]">
              <td className="pt-2 font-extrabold text-sm">Grand Total</td>
              <td className="pt-2 text-right font-extrabold text-sm tabular-nums text-[#0b5c54]">
                {formatINR(invoice.grandTotal)}
              </td>
            </tr>
            <SummaryRow label="Amount Paid" value={invoice.amountPaid} />
            <tr>
              <td className="py-1 font-bold">Balance Due</td>
              <td className={`py-1 text-right font-bold tabular-nums ${invoice.balanceDue > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                {formatINR(invoice.balanceDue)}
              </td>
            </tr>
            <tr>
              <td className="py-1 text-[#5a6a76]">Payment Method</td>
              <td className="py-1 text-right">{invoice.paymentMethod ? METHOD_LABELS[invoice.paymentMethod] ?? invoice.paymentMethod : "—"}</td>
            </tr>
            <tr>
              <td className="py-1 text-[#5a6a76]">Payment Status</td>
              <td className="py-1 text-right font-bold uppercase">{invoice.paymentStatus}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {invoice.unpricedItems > 0 && (
        <p className="mt-4 text-[10.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {invoice.unpricedItems} prescribed medicine(s) had no price in inventory or on the prescription and were not billed.
        </p>
      )}
      {invoice.notes && <p className="mt-3 text-[11px] text-[#5a6a76]">Note: {invoice.notes}</p>}

      {/* Signature */}
      <div className="flex justify-between items-end pt-14">
        <p className="text-[10.5px] text-[#8b9bae] max-w-xs">
          This is a computer generated invoice. Medicines are billed as prescribed; dispensing is recorded separately.
        </p>
        <div className="text-center">
          <div className="w-48 border-t border-[#1a2632] pt-1 text-[11px] font-semibold">Authorised Signatory</div>
          <p className="text-[10px] text-[#8b9bae]">{clinic.name}</p>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 pt-3 border-t border-[#e8edf2] text-center text-[10.5px] text-[#5a6a76]">
        {clinic.footerNote && <p className="mb-1">{clinic.footerNote}</p>}
        <p>
          {[clinic.name, clinic.phone, clinic.email].filter(Boolean).join(" • ")}
        </p>
      </div>
    </div>
  );
}

function PaymentPanel({
  invoice,
  onUpdated,
}: {
  invoice: InvoiceDetail;
  onUpdated: (inv: InvoiceDetail) => void;
}) {
  const modes = invoice.allowedPaymentModes.length ? invoice.allowedPaymentModes : ["cash"];
  type PayRow = { amount: string; method: string; reference: string };
  const [rows, setRows] = useState<PayRow[]>([{ amount: "", method: modes[0], reference: "" }]);
  const updateRow = (i: number, patch: Partial<PayRow>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const rowsTotal = rows.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);
  const addSplitRow = () =>
    setRows((prev) => {
      const used = new Set(prev.map((r) => r.method));
      const nextMethod = modes.find((m) => !used.has(m)) ?? modes[0];
      const remaining = Math.max(0, invoice.balanceDue - prev.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0));
      return [...prev, { amount: remaining > 0 ? remaining.toFixed(2) : "", method: nextMethod, reference: "" }];
    });
  const removeRow = (i: number) => setRows((prev) => prev.filter((_, idx) => idx !== i));
  const [discount, setDiscount] = useState(String(invoice.discountAmount || ""));
  const [busy, setBusy] = useState<"pay" | "discount" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setRows([{ amount: invoice.balanceDue > 0 ? invoice.balanceDue.toFixed(2) : "", method: modes[0], reference: "" }]);
    setDiscount(String(invoice.discountAmount || ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice.balanceDue, invoice.discountAmount]);

  const recordPayment = async () => {
    setMessage(null);
    const entries = rows.map((r) => ({ ...r, value: parseFloat(r.amount) }));
    if (entries.some((e) => !(e.value > 0))) {
      setMessage({ ok: false, text: "Every payment row needs an amount greater than zero." });
      return;
    }
    const total = entries.reduce((sum, e) => sum + e.value, 0);
    if (total > invoice.balanceDue + 0.001) {
      setMessage({ ok: false, text: `Total ${formatINR(total)} cannot exceed the balance of ${formatINR(invoice.balanceDue)}.` });
      return;
    }
    setBusy("pay");
    let latest: InvoiceDetail | null = null;
    let done = 0;
    try {
      // Each split part is recorded as its own payment (backend marks the invoice method as "multiple").
      for (const e of entries) {
        const res = await apiJson<{ data: InvoiceDetail }>(
          endpoint(API_ENDPOINTS.hospitalInvoicePayments, { id: invoice.id }),
          { method: "POST", body: JSON.stringify({ amount: e.value, method: e.method, reference: e.reference }) },
        );
        latest = res.data;
        done += 1;
      }
      setMessage({ ok: true, text: entries.length > 1 ? `Split payment recorded (${entries.length} parts).` : "Payment recorded." });
    } catch (err) {
      const detail = err instanceof ApiError ? err.detail : "Failed to record payment.";
      setMessage({
        ok: false,
        text: done > 0 ? `${done} of ${entries.length} parts recorded; the rest failed: ${detail}` : detail,
      });
    } finally {
      if (latest) onUpdated(latest);
      setBusy(null);
    }
  };

  const applyDiscount = async () => {
    setMessage(null);
    const value = discount.trim() === "" ? 0 : parseFloat(discount);
    if (!(value >= 0)) {
      setMessage({ ok: false, text: "Discount must be zero or a positive amount." });
      return;
    }
    setBusy("discount");
    try {
      const res = await apiJson<{ data: InvoiceDetail }>(
        endpoint(API_ENDPOINTS.hospitalInvoiceById, { id: invoice.id }),
        { method: "PATCH", body: JSON.stringify({ discountAmount: value }) },
      );
      onUpdated(res.data);
      setMessage({ ok: true, text: "Discount updated." });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.detail : "Failed to update discount." });
    } finally {
      setBusy(null);
    }
  };

  const inputCls =
    "w-full bg-[#f8fafb] border border-[#e2e8ed] rounded-[10px] px-3 py-2 text-xs text-[#1a2632] focus:outline-none focus:border-[#3a9898]";

  return (
    <>
      <div className="bg-white border border-[#dde5e7] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#1a2632] flex items-center gap-2">
          <Wallet size={16} className="text-[#3a9898]" /> Payment
        </h3>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Total" value={formatINR(invoice.grandTotal)} />
          <Stat label="Paid" value={formatINR(invoice.amountPaid)} />
          <Stat label="Balance" value={formatINR(invoice.balanceDue)} danger={invoice.balanceDue > 0} />
        </div>

        {invoice.balanceDue > 0 ? (
          <div className="space-y-2 pt-1">
            {rows.map((row, i) => (
              <div key={i} className={rows.length > 1 ? "border border-[#eef3f5] rounded-xl p-2.5 space-y-2" : "space-y-2"}>
                {rows.length > 1 && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-bold text-[#3a9898]">Part {i + 1}</span>
                    <button type="button" onClick={() => removeRow(i)} className="text-[10.5px] font-semibold text-rose-500 hover:text-rose-700">
                      Remove
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#5a6a76] mb-1">Amount (₹)</label>
                    <input type="number" min={0} step="0.01" value={row.amount} onChange={(e) => updateRow(i, { amount: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#5a6a76] mb-1">Method</label>
                    <select value={row.method} onChange={(e) => updateRow(i, { method: e.target.value })} className={inputCls}>
                      {modes.map((m) => (
                        <option key={m} value={m}>{METHOD_LABELS[m] ?? m}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#5a6a76] mb-1">Reference (UPI / card txn, optional)</label>
                  <input value={row.reference} onChange={(e) => updateRow(i, { reference: e.target.value })} className={inputCls} maxLength={100} />
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={addSplitRow}
                disabled={busy !== null}
                className="font-bold text-[#3a9898] hover:text-[#2b6e6e] disabled:opacity-60"
              >
                + Split Payment
              </button>
              {rows.length > 1 && (
                <span className={rowsTotal > invoice.balanceDue + 0.001 ? "font-bold text-rose-600" : "font-semibold text-[#5a6a76]"}>
                  Total {formatINR(rowsTotal)} / Balance {formatINR(invoice.balanceDue)}
                </span>
              )}
            </div>
            <button
              onClick={recordPayment}
              disabled={busy !== null}
              className="w-full py-2.5 bg-[#0b5c54] hover:bg-[#084842] disabled:opacity-60 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2"
            >
              {busy === "pay" && <Loader2 size={14} className="animate-spin" />} Record Payment
            </button>
          </div>
        ) : (
          <p className="text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            This invoice is fully paid.
          </p>
        )}

        {invoice.amountPaid === 0 && invoice.grandTotal + invoice.discountAmount > 0 && (
          <div className="pt-3 border-t border-[#eef3f5] space-y-2">
            <label className="block text-[10.5px] font-semibold text-[#5a6a76]">Discount (₹) — editable until first payment</label>
            <div className="flex gap-2">
              <input type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} className={inputCls} />
              <button
                onClick={applyDiscount}
                disabled={busy !== null}
                className="px-3 py-2 border border-[#3a9898] text-[#3a9898] hover:bg-[#eaf6f5] disabled:opacity-60 text-xs font-bold rounded-xl whitespace-nowrap"
              >
                {busy === "discount" ? "Saving..." : "Apply"}
              </button>
            </div>
          </div>
        )}

        {message && (
          <p className={`text-[11px] font-semibold ${message.ok ? "text-emerald-600" : "text-rose-600"}`}>{message.text}</p>
        )}
      </div>

      <div className="bg-white border border-[#dde5e7] rounded-2xl p-5">
        <h3 className="text-sm font-bold text-[#1a2632] mb-3">Payment History</h3>
        {invoice.payments.length === 0 ? (
          <p className="text-xs text-[#8b9bae]">No payments recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#eef3f5]">
            {invoice.payments.map((p) => (
              <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-[#1a2632]">{METHOD_LABELS[p.method] ?? p.method}</p>
                  <p className="text-[10.5px] text-[#8b9bae]">
                    {formatDate(p.paidAt)}{p.reference ? ` • ${p.reference}` : ""}
                  </p>
                </div>
                <span className="font-bold tabular-nums">{formatINR(p.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function SummaryRow({ label, value }: { label: string; value: number }) {
  return (
    <tr>
      <td className="py-1 text-[#5a6a76]">{label}</td>
      <td className="py-1 text-right tabular-nums">
        {value < 0 ? `− ${formatINR(-value)}` : formatINR(value)}
      </td>
    </tr>
  );
}

function Stat({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="bg-[#f8fafb] border border-[#e8edf2] rounded-xl p-2">
      <p className="text-[10px] font-semibold text-[#8b9bae]">{label}</p>
      <p className={`text-xs font-extrabold ${danger ? "text-rose-600" : "text-[#1a2632]"}`}>{value}</p>
    </div>
  );
}

function capitalize(v: string) {
  return v.charAt(0).toUpperCase() + v.slice(1);
}

function trimQty(q: number) {
  return Number.isInteger(q) ? String(q) : q.toFixed(2);
}
