import { useState, useRef, useEffect } from "react";
import {
  X,
  User,
  UserPlus,
  Clock,
  ShieldCheck,
  Upload,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { apiFetch, API_ENDPOINTS } from "@/lib/api/api";

const visitorTypes = [
  { id: "family", label: "Family / Relative" },
  { id: "vendor", label: "Vendor / Guest" },
  { id: "official", label: "Official Work" },
  { id: "other", label: "Other" },
];

const purposeOptions = [
  "Patient Visit / General Care",
  "Medical Consultation",
  "Official Business / Delivery",
  "Hospital Staff Guest",
];

/** "10:15 AM" | "10:15" | "-" -> "10:15" (value for <input type="time">) */
function toTimeInput(value?: string): string {
  if (!value) return "";
  const m = value.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!m) return "";
  let h = Number(m[1]);
  const meridiem = m[3]?.toUpperCase();
  if (meridiem === "PM" && h < 12) h += 12;
  if (meridiem === "AM" && h === 12) h = 0;
  if (h > 23) return "";
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/** "14:05" -> "02:05 PM" (stored format, same as quick check-out) */
function toDisplayTime(value: string): string {
  if (!value) return "";
  const [hh, mm] = value.split(":");
  const h = Number(hh);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${mm} ${suffix}`;
}

function nowTimeInput(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Resize the picked photo to a small JPEG data URL so it can be saved with the visitor. */
function compressImage(file: File, maxSize = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Image processing not supported."));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export interface VisitorData {
  id?: string;
  name: string;
  mobile: string;
  visitorType: string;
  whomToVisit: string;
  purpose: string;
  checkIn: string;
  checkOut: string;
  remarks: string;
  photoUrl?: string;
}

interface Props {
  isOpen?: boolean;
  initialData?: VisitorData | null;
  onClose?: () => void;
  onSuccess?: () => void;
}

export default function AddVisitorModal({
  isOpen = true,
  initialData,
  onClose = () => {},
  onSuccess = () => {},
}: Props) {
  const [visitorType, setVisitorType] = useState("family");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<Omit<VisitorData, "id">>({
    name: "",
    mobile: "",
    visitorType: "family",
    whomToVisit: "",
    purpose: "Patient Visit / General Care",
    checkIn: "",
    checkOut: "",
    remarks: "",
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || "",
        mobile: initialData.mobile || "",
        visitorType: initialData.visitorType || "family",
        whomToVisit: initialData.whomToVisit || "",
        purpose: initialData.purpose || "Patient Visit / General Care",
        checkIn: toTimeInput(initialData.checkIn),
        checkOut: toTimeInput(initialData.checkOut),
        remarks: initialData.remarks || "",
      });
      setVisitorType(initialData.visitorType || "family");
      setPhotoPreview(initialData.photoUrl || null);
    } else {
      setFormData({
        name: "",
        mobile: "",
        visitorType: "family",
        whomToVisit: "",
        purpose: "Patient Visit / General Care",
        checkIn: nowTimeInput(),
        checkOut: "",
        remarks: "",
      });
      setVisitorType("family");
      setPhotoPreview(null);
    }
    setError(null);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPG / PNG).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Photo must be 2MB or smaller.");
      return;
    }
    try {
      setPhotoPreview(await compressImage(file));
      setError(null);
    } catch (err: any) {
      setError(err.message || "Could not process the photo.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const isEdit = Boolean(initialData?.id);
    const endpoint = isEdit
      ? API_ENDPOINTS.hospitalVisitorById.replace("{id}", initialData!.id!)
      : API_ENDPOINTS.hospitalVisitors;

    const method = isEdit ? "PUT" : "POST";

    try {
      const payload = {
        ...formData,
        visitorType,
        checkIn: toDisplayTime(formData.checkIn),
        checkOut: toDisplayTime(formData.checkOut),
        photo_url: photoPreview || null,
      };

      const response = await apiFetch(endpoint, {
        method,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.message ||
            `Failed to ${isEdit ? "update" : "create"} visitor pass.`,
        );
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Something went wrong while saving.");
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    "w-full bg-[#f8fafb] border border-[#e2e8ed] rounded-[9px] px-3.5 py-2.5 text-[13px] text-[#1a2632] focus:outline-none focus:border-[#3a9898] focus:ring-1 focus:ring-[#3a9898]/20 transition-all placeholder:text-[#b0bec8]";
  const labelCls = "block text-[11.5px] font-semibold text-[#5a6a76] mb-1.5";
  const reqStar = <span className="text-red-500 ml-0.5">*</span>;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white w-full max-w-[900px] max-h-[92vh] rounded-[20px] shadow-2xl flex flex-col border border-[#e2e8ed] animate-in fade-in duration-200">
        {/* ── Header ── */}
        <div className="px-7 py-5 flex items-start justify-between shrink-0 border-b border-[#f0f4f5]">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#eaf6f5] flex items-center justify-center shrink-0">
              <UserPlus size={18} className="text-[#3a9898]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-[16px] font-bold text-[#1a2632]">
                  {initialData?.id
                    ? "Edit Visitor Pass"
                    : "Add New Visitor Entry"}
                </h2>
                <span className="text-[10.5px] font-bold bg-[#eaf6f5] text-[#3a9898] border border-[#c4e4e0] px-2.5 py-1 rounded-full">
                  {initialData?.id ? `ID: ${initialData.id}` : "New Entry"}
                </span>
              </div>
              <p className="text-[12px] text-[#8b9bae] mt-0.5">
                Enter visitor credentials and generate gate pass & security
                check-in.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-lg hover:bg-[#f0f4f5] flex items-center justify-center text-[#8b9bae] hover:text-[#1a2632] transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Scrollable Body ── */}
        <form
          id="visitor-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-7 py-5 space-y-5"
        >
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs font-semibold">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          {/* Section 1: Basic Information */}
          <div className="border border-[#e8edf2] rounded-[14px] p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-md bg-[#eaf6f5] flex items-center justify-center">
                <User size={13} className="text-[#3a9898]" />
              </div>
              <h3 className="text-[13px] font-bold text-[#1a2632]">
                1. Visitor Personal Details
              </h3>
            </div>

            <div className="flex gap-5">
              {/* Visitor Photo Upload */}
              <div className="flex flex-col items-center gap-2.5 shrink-0">
                <div
                  onClick={() => fileRef.current?.click()}
                  className="w-[88px] h-[88px] rounded-full bg-[#f0f4f5] border-2 border-dashed border-[#c8d4dc] flex items-center justify-center cursor-pointer hover:border-[#3a9898] transition-colors overflow-hidden"
                >
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Visitor"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={28} className="text-[#b0bec8]" />
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhoto}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#3a9898] hover:text-[#2b6e6e] transition-colors"
                >
                  <Upload size={11} /> Upload Photo
                </button>
                <p className="text-[10px] text-[#b0bec8] text-center">
                  JPG, PNG max 2MB
                </p>
              </div>

              {/* Input Fields */}
              <div className="flex-1 grid grid-cols-2 gap-x-4 gap-y-3.5">
                <div>
                  <label className={labelCls}>Visitor Full Name{reqStar}</label>
                  <input
                    required
                    className={inputCls}
                    placeholder="e.g. Sarah Jenkins"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelCls}>Mobile Number{reqStar}</label>
                  <input
                    required
                    className={inputCls}
                    placeholder="+91 98450 23145"
                    value={formData.mobile}
                    onChange={(e) =>
                      setFormData({ ...formData, mobile: e.target.value })
                    }
                  />
                </div>

                <div className="col-span-2">
                  <label className={labelCls}>
                    Visitor Category / Type{reqStar}
                  </label>
                  <div className="grid grid-cols-4 gap-2.5">
                    {visitorTypes.map((t) => {
                      const active = visitorType === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setVisitorType(t.id)}
                          className={`px-3 py-2 rounded-[9px] border text-xs font-semibold transition-all ${
                            active
                              ? "border-[#3a9898] bg-[#eaf6f5] text-[#3a9898]"
                              : "border-[#e2e8ed] bg-[#f8fafb] text-[#5a6a76] hover:border-[#c4d4dc]"
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Visit Target & Purpose */}
          <div className="border border-[#e8edf2] rounded-[14px] p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-md bg-[#eaf6f5] flex items-center justify-center">
                <ShieldCheck size={13} className="text-[#3a9898]" />
              </div>
              <h3 className="text-[13px] font-bold text-[#1a2632]">
                2. Visit Destination & Clearance
              </h3>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>
                    Whom to Visit (Patient / Staff Name){reqStar}
                  </label>
                  <input
                    required
                    className={inputCls}
                    placeholder="e.g. Daniel Wong (Room 402B)"
                    value={formData.whomToVisit}
                    onChange={(e) =>
                      setFormData({ ...formData, whomToVisit: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelCls}>Purpose of Visit{reqStar}</label>
                  <select
                    className={inputCls}
                    value={formData.purpose}
                    onChange={(e) =>
                      setFormData({ ...formData, purpose: e.target.value })
                    }
                  >
                    {formData.purpose &&
                      !purposeOptions.includes(formData.purpose) && (
                        <option value={formData.purpose}>
                          {formData.purpose}
                        </option>
                      )}
                    {purposeOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Time & Remarks */}
          <div className="border border-[#e8edf2] rounded-[14px] p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-md bg-[#eaf6f5] flex items-center justify-center">
                <Clock size={13} className="text-[#3a9898]" />
              </div>
              <h3 className="text-[13px] font-bold text-[#1a2632]">
                3. Gate Timing & Security Remarks
              </h3>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Check-In Time{reqStar}</label>
                  <input
                    required
                    type="time"
                    className={inputCls}
                    value={formData.checkIn}
                    onChange={(e) =>
                      setFormData({ ...formData, checkIn: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Expected Check-out Time{reqStar}
                  </label>
                  <input
                    required
                    type="time"
                    className={inputCls}
                    value={formData.checkOut}
                    onChange={(e) =>
                      setFormData({ ...formData, checkOut: e.target.value })
                    }
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Remarks & Security Notes</label>
                <textarea
                  rows={2}
                  className={`${inputCls} resize-none`}
                  placeholder="Enter badge RFID number, thermal scan result or items carried..."
                  value={formData.remarks}
                  onChange={(e) =>
                    setFormData({ ...formData, remarks: e.target.value })
                  }
                />
              </div>
            </div>
          </div>
        </form>

        {/* ── Sticky Footer ── */}
        <div className="px-7 py-4 border-t border-[#f0f4f5] flex items-center justify-between shrink-0 bg-white rounded-b-[20px]">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="text-[12.5px] font-semibold text-[#8b9bae] hover:text-[#e11d48] transition-colors px-4 py-2.5 rounded-xl hover:bg-red-50 disabled:opacity-50"
          >
            Cancel
          </button>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              form="visitor-form"
              disabled={loading}
              className="flex items-center gap-2 bg-[#3a9898] hover:bg-[#2b6e6e] text-white text-[12.5px] font-bold px-5 py-2.5 rounded-xl transition-all shadow-sm shadow-[#3a9898]/20 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <CheckCircle2 size={15} />
              )}
              {loading
                ? "Saving Pass..."
                : initialData?.id
                  ? "Update Visitor Pass"
                  : "Check-In & Generate Visitor Pass"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
