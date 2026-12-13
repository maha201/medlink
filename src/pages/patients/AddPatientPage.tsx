import {
  useState,
  useRef,
  KeyboardEvent,
  ChangeEvent,
  FormEvent,
  useEffect,
} from "react";
import {
  X,
  User,
  UserPlus,
  MapPin,
  Stethoscope,
  Upload,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { apiFetch, API_ENDPOINTS } from "@/lib/api/api";

/** API may return allergies as an array, a JSON string, a comma-separated string or null. */
function normalizeAllergies(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((v) =>
        typeof v === "string"
          ? v
          : v && typeof v === "object"
            ? String((v as any).name ?? (v as any).label ?? "")
            : String(v ?? ""),
      )
      .map((v) => v.trim())
      .filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return normalizeAllergies(parsed);
    } catch {
      /* plain text */
    }
    return value
      .split(/[,;\n]/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}


const availableTimeSlots = [
  "09:00 AM",
  "09:30 AM",
  "10:15 AM",
  "11:00 AM",
  "02:00 PM",
  "03:30 PM",
];

interface Props {
  initialData?: any; // Edit seyyavendum enral indha data use aagum
  onClose?: () => void;
  onSuccess?: () => void;
}

export default function RegisterPatientModal({
  initialData,
  onClose = () => {},
  onSuccess,
}: Props) {
  const isEditing = Boolean(initialData && initialData.id);

  // Form State
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    dob: "",
    gender: "Female",
    bloodGroup: "O+",
    maritalStatus: "Single",
    phone: "",
    email: "",
    nationalId: "",
    streetAddress: "",
    cityPostalCode: "",
    emergencyContactName: "",
    emergencyRelationship: "Spouse",
    emergencyPhone: "",
    attendingDoctor: "Dr. Rizky Pratama — General Medicine",
    reasonForVisit: "Tooth Sensitivity",
    type: "In-Clinic",
    source: "Walk-In",
  });

  const [intake, setIntake] = useState("consultation");
  const [allergies, setAllergies] = useState<string[]>([]);
  const [allergyInput, setAllergyInput] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // Date & Time Slot state
  const [appointmentDate, setAppointmentDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("09:30 AM");
  const [fees, setFees] = useState("");

  // Loading & Error States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  // InitialData irunthal, athai form-il load seyyum (Edit mode)
  useEffect(() => {
    if (initialData) {
      setFormData({
        firstName:
          initialData.firstName || initialData.name?.split(" ")[0] || "",
        lastName:
          initialData.lastName ||
          initialData.name?.split(" ").slice(1).join(" ") ||
          "",
        dob: initialData.dateOfBirth || initialData.dob || "",
        // Backend stores gender lowercase ("female"); the select options are capitalised.
        gender: initialData.gender
          ? String(initialData.gender).charAt(0).toUpperCase() +
            String(initialData.gender).slice(1).toLowerCase()
          : "Female",
        bloodGroup: initialData.bloodGroup || "O+",
        maritalStatus: initialData.maritalStatus || "Single",
        phone: initialData.phone || "",
        email: initialData.email || "",
        nationalId: initialData.nationalId || "",
        // API field names: address / relationship / emergencyContactPhone
        streetAddress: initialData.address || initialData.streetAddress || "",
        cityPostalCode: initialData.cityPostalCode || "",
        emergencyContactName: initialData.emergencyContactName || "",
        emergencyRelationship:
          initialData.relationship || initialData.emergencyRelationship || "Spouse",
        emergencyPhone:
          initialData.emergencyContactPhone || initialData.emergencyPhone || "",
        attendingDoctor:
          initialData.attendingDoctor || "Dr. Rizky Pratama — General Medicine",
        reasonForVisit: initialData.reasonForVisit || "Tooth Sensitivity",
        type: initialData.type || "In-Clinic",
        source: initialData.source || "Walk-In",
      });
      setIntake(initialData.intakeType || "consultation");
      setAllergies(normalizeAllergies(initialData.allergies));
      setAllergyInput("");
      setPhotoPreview(initialData.photoUrl || initialData.photo || null);
      setAppointmentDate(initialData.appointmentDate || "");
      setSelectedSlot(initialData.selectedSlot || "09:30 AM");
      setFees(initialData.fees || "");
    }
  }, [initialData]);

  const handleInputChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAllergyKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && allergyInput.trim()) {
      e.preventDefault();
      setAllergies((p) => [...p, allergyInput.trim()]);
      setAllergyInput("");
    }
  };

  const removeAllergy = (i: number) =>
    setAllergies((p) => p.filter((_, idx) => idx !== i));

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { dob, ...restFormData } = formData;

    const payload = {
      ...restFormData,
      dateOfBirth: dob,
      // Field names the backend saves
      address: restFormData.streetAddress,
      relationship: restFormData.emergencyRelationship,
      emergencyContactPhone: restFormData.emergencyPhone,
      photoUrl: photoPreview,
      intakeType: intake,
      // Include a typed allergy even if Enter was not pressed
      allergies:
        allergyInput.trim() && !allergies.includes(allergyInput.trim())
          ? [...allergies, allergyInput.trim()]
          : allergies,
      photo: photoPreview,
      appointmentDate,
      selectedSlot,
      fees,
    };

    try {
      const endpoint = isEditing
        ? `${API_ENDPOINTS.hospitalPatients}/${initialData.id}`
        : API_ENDPOINTS.hospitalPatients;

      const method = isEditing ? "PUT" : "POST";

      const response = await apiFetch(endpoint, {
        method,
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.success === false) {
        const fieldError = result?.errors
          ? (Object.values(result.errors)[0] as string[] | undefined)?.[0]
          : undefined;
        throw new Error(
          fieldError ||
            result?.message ||
            (isEditing ? "Patient update failed." : "Patient registration failed."),
        );
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(
        err?.message ||
          (isEditing
            ? "Patient update failed."
            : "Patient registration failed."),
      );
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    "w-full bg-[#f8fafb] border border-[#e2e8ed] rounded-[9px] px-3.5 py-2.5 text-[13px] text-[#1a2632] focus:outline-none focus:border-[#3a9898] focus:ring-1 focus:ring-[#3a9898]/20 transition-all placeholder:text-[#b0bec8]";
  const labelCls = "block text-[11.5px] font-semibold text-[#5a6a76] mb-1.5";
  const reqStar = <span className="text-red-500 ml-0.5">*</span>;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 font-sans">
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-[1000px] max-h-[92vh] rounded-[20px] shadow-2xl flex flex-col border border-[#e2e8ed]"
      >
        {/* ── Header ── */}
        <div className="px-7 py-5 flex items-start justify-between shrink-0 border-b border-[#f0f4f5]">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#eaf6f5] flex items-center justify-center shrink-0">
              <UserPlus size={18} className="text-[#3a9898]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-[16px] font-bold text-[#1a2632]">
                  {isEditing ? "Edit Patient Record" : "Register New Patient"}
                </h2>
                <span className="text-[10.5px] font-bold bg-[#eaf6f5] text-[#3a9898] border border-[#c4e4e0] px-2.5 py-1 rounded-full">
                  {isEditing
                    ? `MRN: #${initialData.mrn || initialData.id}`
                    : `New MRN: #PT-2026-${String(Math.floor(1000 + Math.random() * 9000))}`}
                </span>
              </div>
              <p className="text-[12px] text-[#8b9bae] mt-0.5">
                {isEditing
                  ? "Update electronic medical record (EMR / MRN) details."
                  : "Create a new electronic medical record (EMR / MRN) for hospital intake and care tracking."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[#f0f4f5] flex items-center justify-center text-[#8b9bae] hover:text-[#1a2632] transition-colors shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Scrollable Body ── */}
        <div className="flex-1 overflow-y-auto px-7 py-5 space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-[13px] p-3 rounded-xl">
              {error}
            </div>
          )}

          {/* Section 1 */}
          <div className="border border-[#e8edf2] rounded-[14px] p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-md bg-[#eaf6f5] flex items-center justify-center">
                <User size={13} className="text-[#3a9898]" />
              </div>
              <h3 className="text-[13px] font-bold text-[#1a2632]">
                1. Demographics & Personal Information
              </h3>
            </div>

            <div className="flex gap-5">
              {/* Photo Upload */}
              <div className="flex flex-col items-center gap-2.5 shrink-0">
                <div
                  onClick={() => fileRef.current?.click()}
                  className="w-[88px] h-[88px] rounded-full bg-[#f0f4f5] border-2 border-dashed border-[#c8d4dc] flex items-center justify-center cursor-pointer hover:border-[#3a9898] transition-colors overflow-hidden"
                >
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      className="w-full h-full object-cover"
                      alt="Patient Preview"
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
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#3a9898] hover:text-[#2b6e6e] transition-colors cursor-pointer"
                >
                  <Upload size={11} /> Upload Photo
                </button>
                <p className="text-[10px] text-[#b0bec8] text-center">
                  JPG, PNG max 2MB
                </p>
              </div>

              {/* Fields */}
              <div className="flex-1 grid grid-cols-2 gap-x-4 gap-y-3.5">
                <div>
                  <label className={labelCls}>First Name{reqStar}</label>
                  <input
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="e.g. Riya"
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>Last Name{reqStar}</label>
                  <input
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="e.g. Sharma"
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>Date of Birth{reqStar}</label>
                  <input
                    type="date"
                    name="dob"
                    value={formData.dob}
                    onChange={handleInputChange}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>Gender{reqStar}</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option>Female</option>
                    <option>Male</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Blood Group</label>
                  <select
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option>O+</option>
                    <option>O-</option>
                    <option>A+</option>
                    <option>A-</option>
                    <option>B+</option>
                    <option>B-</option>
                    <option>AB+</option>
                    <option>AB-</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Marital Status</label>
                  <select
                    name="maritalStatus"
                    value={formData.maritalStatus}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option>Single</option>
                    <option>Married</option>
                    <option>Divorced</option>
                    <option>Widowed</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2 */}
          <div className="border border-[#e8edf2] rounded-[14px] p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-md bg-[#eaf6f5] flex items-center justify-center">
                <MapPin size={13} className="text-[#3a9898]" />
              </div>
              <h3 className="text-[13px] font-bold text-[#1a2632]">
                2. Contact & Identity Identification
              </h3>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Phone Number{reqStar}</label>
                  <input
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="+91 98765 43210"
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>Email Address</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="riya@email.com"
                  />
                </div>
                <div>
                  <label className={labelCls}>National ID / SSN</label>
                  <input
                    name="nationalId"
                    value={formData.nationalId}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="XXXX-XXXX-XXXX"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Street Address</label>
                  <input
                    name="streetAddress"
                    value={formData.streetAddress}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="12, MG Road, Anna Nagar"
                  />
                </div>
                <div>
                  <label className={labelCls}>City & Postal Code</label>
                  <input
                    name="cityPostalCode"
                    value={formData.cityPostalCode}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="Chennai - 600040"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Emergency Contact Name</label>
                  <input
                    name="emergencyContactName"
                    value={formData.emergencyContactName}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="e.g. Arjun Sharma"
                  />
                </div>
                <div>
                  <label className={labelCls}>Relationship</label>
                  <select
                    name="emergencyRelationship"
                    value={formData.emergencyRelationship}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option>Spouse</option>
                    <option>Parent</option>
                    <option>Sibling</option>
                    <option>Friend</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Emergency Phone</label>
                  <input
                    name="emergencyPhone"
                    value={formData.emergencyPhone}
                    onChange={handleInputChange}
                    className={inputCls}
                    placeholder="+91 87654 32109"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3 */}
          <div className="border border-[#e8edf2] rounded-[14px] p-6 bg-white">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-6 h-6 rounded-md bg-[#eaf6f5] flex items-center justify-center shrink-0">
                <Stethoscope size={13} className="text-[#3a9898]" />
              </div>
              <h3 className="text-[14px] font-bold text-[#1a2632]">
                3. Clinical Intake & Care Classification
              </h3>
            </div>

            {/* Reason for Visit */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className={labelCls}>Reason for visit</label>
                <select
                  name="reasonForVisit"
                  value={formData.reasonForVisit}
                  onChange={handleInputChange}
                  className={inputCls}
                >
                  <option>Tooth Sensitivity</option>
                  <option>Routine Checkup</option>
                  <option>Fever & Cold</option>
                  <option>Follow-up Visit</option>
                </select>
              </div>
            </div>

            {/* Type & Source */}
            <div className="grid grid-cols-2 gap-4 mb-5">
              <div>
                <label className={labelCls}>Type{reqStar}</label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleInputChange}
                  className={inputCls}
                >
                  <option>In-Clinic</option>
                  <option>Online Consultation</option>
                  <option>Home Visit</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Source{reqStar}</label>
                <select
                  name="source"
                  value={formData.source}
                  onChange={handleInputChange}
                  className={inputCls}
                >
                  <option>Walk-In</option>
                  <option>Online Booking</option>
                  <option>Referral</option>
                </select>
              </div>
            </div>

            {/* Known Allergies */}
            <div>
              <label className={labelCls}>
                Known Allergies & Chronic Notes
              </label>
              <div className="min-h-[46px] bg-[#f8fafb] border border-[#e2e8ed] rounded-[10px] px-3 py-2 flex flex-wrap gap-2 items-center focus-within:border-[#3a9898] focus-within:bg-white focus-within:ring-1 focus-within:ring-[#3a9898]/20 transition-all">
                {allergies.map((a, i) => (
                  <span
                    key={i}
                    className={`flex items-center gap-1.5 text-[12px] font-medium px-2.5 py-1 rounded-md ${
                      a.toLowerCase().includes("penicillin")
                        ? "bg-red-100 text-red-600"
                        : "bg-cyan-100/70 text-cyan-700"
                    }`}
                  >
                    {a}
                    <button
                      type="button"
                      onClick={() => removeAllergy(i)}
                      className="hover:opacity-75 transition-opacity cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
                <input
                  value={allergyInput}
                  onChange={(e) => setAllergyInput(e.target.value)}
                  onKeyDown={handleAllergyKey}
                  placeholder="Type allergy / tag and hit Enter..."
                  className="flex-1 min-w-[180px] bg-transparent text-[12.5px] text-[#1a2632] focus:outline-none placeholder:text-[#94a3b8]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Sticky Footer ── */}
        <div className="px-7 py-4 border-t border-[#f0f4f5] flex items-center justify-between shrink-0 bg-white rounded-b-[20px]">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="text-[12.5px] font-semibold text-[#8b9bae] hover:text-[#e11d48] transition-colors px-4 py-2.5 rounded-xl hover:bg-red-50 disabled:opacity-50 cursor-pointer"
          >
            Discard / Cancel
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={loading}
              className="text-[12.5px] font-semibold text-[#5a6a76] border border-[#e2e8ed] hover:border-[#3a9898] hover:text-[#3a9898] px-5 py-2.5 rounded-xl transition-all bg-white disabled:opacity-50 cursor-pointer"
            >
              Save as Draft
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 bg-[#3a9898] hover:bg-[#2b6e6e] text-white text-[12.5px] font-bold px-5 py-2.5 rounded-xl transition-all shadow-sm shadow-[#3a9898]/20 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <CheckCircle2 size={15} />
              )}
              {loading
                ? isEditing
                  ? "Updating..."
                  : "Registering..."
                : isEditing
                  ? "Update Patient Record"
                  : "Complete Registration & Create EMR"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
