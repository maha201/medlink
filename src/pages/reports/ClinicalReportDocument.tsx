import type { ReactNode } from "react";
import type { ProfileSettings } from "@/components/settings/settingsApi";
import { formatDate } from "@/lib/api/apiJson";

/** Consultation row from GET hospital/consultations (c.* + patient fields). */
export interface ClinicalConsultation {
  id: number | string;
  patient_id: number | string;
  appointment_id?: number | string | null;
  patientName?: string | null;
  mrn?: string | null;
  phone?: string | null;
  gender?: string | null;
  age?: number | null;
  dateOfBirth?: string | null;
  bloodGroup?: string | null;
  chief_complaint?: string | null;
  diagnosis?: string | null;
  conditions?: string | null;
  allergies?: string | null;
  body_weight?: string | null;
  body_height?: string | null;
  blood_pressure?: string | null;
  blood_sugar?: string | null;
  heart_rate?: string | null;
  follow_up_date?: string | null;
  diagnosed_by?: string | null;
  patient_note?: string | null;
  prescriptions?: unknown;
  status?: string | null;
  created_at?: string | null;
}

/** One medicine line as shown on the clinical report (no pricing). */
export interface RxLine {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  food: string;
  instructions: string;
}

const str = (v: unknown): string =>
  v === null || v === undefined ? "" : String(v).trim();

/** Normalise stored prescription JSON (new structured items or older {name, detail}) without any price fields. */
export function toRxLines(raw: unknown): RxLine[] {
  let list: unknown = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      list = [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const r = item as Record<string, unknown>;
      const qty = str(r.quantity);
      const unit = str(r.unit);
      return {
        name: str(r.name ?? r.medicine ?? r.medicineName),
        dosage: str(r.dosage),
        frequency: str(r.frequency),
        duration: str(r.duration),
        quantity: qty ? `${qty}${unit ? ` ${unit}` : ""}` : "",
        food: str(r.foodRelation ?? r.food_relation),
        // Older records only have a free-text "detail"
        instructions: str(r.instructions) || (r.dosage || r.frequency ? "" : str(r.detail)),
      };
    })
    .filter((l) => l.name);
}

export function genderLabel(g?: string | null): string {
  const v = str(g).toLowerCase();
  if (v === "male" || v === "m") return "Male";
  if (v === "female" || v === "f") return "Female";
  if (v === "other" || v === "o") return "Other";
  return "";
}

function bmi(weight?: string | null, height?: string | null): string {
  const w = parseFloat(str(weight));
  const hCm = parseFloat(str(height));
  if (!(w > 0) || !(hCm > 0)) return "";
  const h = hCm > 3 ? hCm / 100 : hCm; // accept cm or m
  const value = w / (h * h);
  return Number.isFinite(value) && value > 5 && value < 100 ? value.toFixed(1) : "";
}

export const REPORT_PRINT_CSS = `
@media print {
  @page { size: A4; margin: 12mm; }
  body * { visibility: hidden !important; }
  .print-root, .print-root * { visibility: visible !important; }
  .print-root { position: absolute !important; left: 0; top: 0; width: 100%; overflow: visible !important; max-height: none !important; height: auto !important; background: #fff !important; padding: 0 !important; margin: 0 !important; }
  .report-sheet { box-shadow: none !important; border: none !important; margin: 0 !important; padding: 0 !important; border-radius: 0 !important; max-width: none !important; }
  .report-page + .report-page { page-break-before: always; break-before: page; }
  .print-host { position: static !important; inset: auto !important; display: block !important; background: none !important; }
  .no-print { display: none !important; }
  .report-sheet tr, .report-block { page-break-inside: avoid; break-inside: avoid; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#8b9bae]">{label}</p>
      <p className="text-[12px] font-semibold text-[#1a2632] mt-0.5 break-words">{value || "—"}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="report-block mt-5">
      <h3 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#0b5c54] border-b border-[#cfe3e0] pb-1.5 mb-2.5">
        {title}
      </h3>
      {children}
    </div>
  );
}

function TextBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="report-block">
      <p className="text-[10px] font-bold text-[#5a6a76]">{label}</p>
      <p className="text-[12px] text-[#1a2632] mt-0.5 whitespace-pre-wrap leading-relaxed">{value || "—"}</p>
    </div>
  );
}

/** A4 patient consultation report: clinical details + prescription, no amounts. */
export function ClinicalReportDocument({
  consultation: c,
  clinic,
}: {
  consultation: ClinicalConsultation;
  clinic: ProfileSettings | null;
}) {
  const rx = toRxLines(c.prescriptions);
  const visitDate = formatDate(c.created_at);
  const ageGender = [c.age != null ? `${c.age} yrs` : "", genderLabel(c.gender)]
    .filter(Boolean)
    .join(" / ");
  const bmiValue = bmi(c.body_weight, c.body_height);
  const clinicAddress = clinic
    ? [clinic.addressLine1, clinic.addressLine2, [clinic.city, clinic.state].filter(Boolean).join(", "), clinic.pincode]
        .map(str)
        .filter(Boolean)
        .join(", ")
    : "";
  const vitals: [string, string][] = [
    ["Blood Pressure", c.blood_pressure ? `${str(c.blood_pressure)}${/mm/i.test(str(c.blood_pressure)) ? "" : " mmHg"}` : ""],
    ["Blood Sugar", c.blood_sugar ? `${str(c.blood_sugar)}${/mg/i.test(str(c.blood_sugar)) ? "" : " mg/dL"}` : ""],
    ["Heart Rate", c.heart_rate ? `${str(c.heart_rate)}${/bpm/i.test(str(c.heart_rate)) ? "" : " bpm"}` : ""],
    ["Weight", c.body_weight ? `${str(c.body_weight)}${/kg/i.test(str(c.body_weight)) ? "" : " kg"}` : ""],
    ["Height", c.body_height ? `${str(c.body_height)}${/cm|m$/i.test(str(c.body_height)) ? "" : " cm"}` : ""],
    ["BMI", bmiValue],
  ];

  return (
    <div className="report-sheet bg-white rounded-2xl border border-[#dde5e7] shadow-sm p-8 max-w-[860px] mx-auto text-[#1a2632]">
      {/* Clinic header */}
      <div className="flex items-start justify-between gap-6 pb-4 border-b-2 border-[#0b5c54]">
        <div className="flex items-center gap-3.5">
          {clinic?.logo ? (
            <img src={clinic.logo} alt="" className="w-14 h-14 object-contain rounded-lg" />
          ) : (
            <div className="w-14 h-14 rounded-lg bg-[#eaf6f5] flex items-center justify-center text-[#0b5c54] text-xl font-bold">
              {(clinic?.clinicName || "C").charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-lg font-bold text-[#0b5c54] leading-tight">{clinic?.clinicName || "Clinic"}</p>
            {clinic?.tagline && <p className="text-[11px] text-[#5a6a76]">{clinic.tagline}</p>}
            {clinicAddress && <p className="text-[10.5px] text-[#5a6a76] mt-0.5">{clinicAddress}</p>}
            <p className="text-[10.5px] text-[#5a6a76]">
              {[clinic?.phone && `Ph: ${clinic.phone}`, clinic?.email].filter(Boolean).join("  •  ")}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[15px] font-bold tracking-wide text-[#1a2632]">CONSULTATION REPORT</p>
          <p className="text-[10.5px] text-[#5a6a76] mt-1">Report No: CR-{String(c.id).padStart(5, "0")}</p>
          <p className="text-[10.5px] text-[#5a6a76]">Visit Date: {visitDate}</p>
          {clinic?.regNumber && <p className="text-[10.5px] text-[#5a6a76]">Reg. No: {clinic.regNumber}</p>}
        </div>
      </div>

      {/* Patient & doctor */}
      <Section title="Patient Information">
        <div className="grid grid-cols-4 gap-x-5 gap-y-3 bg-[#f8fafb] border border-[#e8edf2] rounded-xl p-3.5">
          <Field label="Patient Name" value={str(c.patientName)} />
          <Field label="Patient ID / MRN" value={str(c.mrn) || `#${str(c.patient_id)}`} />
          <Field label="Age / Gender" value={ageGender} />
          <Field label="Phone" value={str(c.phone)} />
          <Field label="Blood Group" value={str(c.bloodGroup)} />
          <Field label="Consulting Doctor" value={str(c.diagnosed_by)} />
          <Field label="Visit Date" value={visitDate} />
          <Field label="Next Follow-up" value={c.follow_up_date ? formatDate(c.follow_up_date) : ""} />
        </div>
      </Section>

      {/* Vitals */}
      <Section title="Vitals">
        <div className="grid grid-cols-6 gap-2">
          {vitals.map(([label, value]) => (
            <div key={label} className="border border-[#e8edf2] rounded-lg px-2.5 py-2 text-center">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#8b9bae]">{label}</p>
              <p className="text-[12.5px] font-bold text-[#1a2632] mt-0.5">{value || "—"}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Clinical findings */}
      <Section title="Clinical Assessment">
        <div className="grid grid-cols-2 gap-x-6 gap-y-3">
          <TextBlock label="Chief Complaint" value={str(c.chief_complaint)} />
          <TextBlock label="Diagnosis" value={str(c.diagnosis)} />
          <TextBlock label="Existing Conditions" value={str(c.conditions)} />
          <TextBlock label="Allergies" value={str(c.allergies)} />
        </div>
      </Section>

      {/* Prescription (no amounts) */}
      <Section title="Prescription (Rx)">
        {rx.length === 0 ? (
          <p className="text-[12px] text-[#8b9bae]">No medicines prescribed.</p>
        ) : (
          <table className="w-full text-left border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-[#eaf6f5] text-[#0b5c54]">
                {["#", "Medicine", "Dosage", "Frequency", "Duration", "Qty", "Food", "Instructions"].map((h) => (
                  <th key={h} className="py-2 px-2 font-bold text-[10px] uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rx.map((line, i) => (
                <tr key={i} className="border-b border-[#eef3f5] align-top">
                  <td className="py-2 px-2 text-[#8b9bae]">{i + 1}</td>
                  <td className="py-2 px-2 font-bold">{line.name}</td>
                  <td className="py-2 px-2">{line.dosage || "—"}</td>
                  <td className="py-2 px-2">{line.frequency || "—"}</td>
                  <td className="py-2 px-2">{line.duration || "—"}</td>
                  <td className="py-2 px-2">{line.quantity || "—"}</td>
                  <td className="py-2 px-2">{line.food || "—"}</td>
                  <td className="py-2 px-2">{line.instructions || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      {/* Notes */}
      <Section title="Doctor's Notes & Advice">
        <TextBlock label="Notes" value={str(c.patient_note)} />
        {c.follow_up_date && (
          <p className="mt-2.5 text-[12px]">
            <span className="font-bold text-[#0b5c54]">Follow-up:</span> Please revisit on{" "}
            <span className="font-bold">{formatDate(c.follow_up_date)}</span>.
          </p>
        )}
      </Section>

      {/* Signature */}
      <div className="report-block mt-10 flex items-end justify-between">
        <p className="text-[10px] text-[#8b9bae]">
          Generated on {formatDate(new Date().toISOString())}
          {str(c.status).toLowerCase() === "draft" ? "  •  DRAFT – consultation not finalised" : ""}
        </p>
        <div className="text-center">
          <div className="w-48 border-t border-[#1a2632] pt-1.5">
            <p className="text-[11.5px] font-bold">{str(c.diagnosed_by) || "Doctor"}</p>
            <p className="text-[10px] text-[#8b9bae]">Doctor's Signature</p>
          </div>
        </div>
      </div>
    </div>
  );
}
