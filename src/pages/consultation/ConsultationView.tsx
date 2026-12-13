import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  Printer,
  Check,
  Phone,
  Trash2,
  MoreHorizontal,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { apiFetch, API_ENDPOINTS } from "@/lib/api/api";
import { apiJson, ApiError, endpoint, formatINR } from "@/lib/api/apiJson";
import { useNavigate } from "react-router-dom";

/** Inventory item as returned by GET hospital/inventory/items */
interface InventoryMedicine {
  id: number;
  sku: string;
  name: string;
  itemType: string;
  unit: string;
  stockQuantity: number;
  sellingPrice: string | number;
}

interface PatientConsultationViewProps {
  patientId?: string;
  appointmentId?: string;
  onClose?: () => void;
}

export default function PatientConsultationView({
  patientId = "APT-2035-078",
  appointmentId,
  onClose,
}: PatientConsultationViewProps) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("");
  const [successModal, setSuccessModal] = useState<{
    open: boolean;
    isDraft: boolean;
    consultationId?: number;
  }>({ open: false, isDraft: false });
  const [billing, setBilling] = useState(false);
  const [billError, setBillError] = useState<string | null>(null);

  // Patient info from API
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientGender, setPatientGender] = useState("");
  const [patientAge, setPatientAge] = useState<number | null>(null);
  const [patientDob, setPatientDob] = useState("");
  const [patientBloodGroup, setPatientBloodGroup] = useState("");
  const [patientMrn, setPatientMrn] = useState("");
  // Real patient id from the loaded consultation (the route only knows the consultation id)
  const [loadedPatientId, setLoadedPatientId] = useState<string>("");
  const [historyTabs, setHistoryTabs] = useState<any[]>([]);
  // Consultation currently shown in the form (changes when a date tab is clicked)
  const [viewedConsultationId, setViewedConsultationId] = useState<string>(appointmentId || "");

  // Clinical Record States
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [conditions, setConditions] = useState("");
  const [allergies, setAllergies] = useState("");
  const [bodyWeight, setBodyWeight] = useState("");
  const [bodyHeight, setBodyHeight] = useState("");
  const [pressure, setPressure] = useState("");
  const [bloodSugar, setBloodSugar] = useState("");
  const [heartRate, setHeartRate] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [diagnosedBy, setDiagnosedBy] = useState("");
  const [patientNote, setPatientNote] = useState("");

  // Prescription Builder States
  const [medSearch, setMedSearch] = useState("");
  const [selectedMed, setSelectedMed] = useState<InventoryMedicine | null>(
    null,
  );
  const [medSuggestions, setMedSuggestions] = useState<InventoryMedicine[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("Once Daily (1x / 24h)");
  const [duration, setDuration] = useState("5 Days");
  const [dispenseQty, setDispenseQty] = useState("");
  const [dispensePack, setDispensePack] = useState("");
  const [estPrice, setEstPrice] = useState("");
  const [foodRelation, setFoodRelation] = useState("After Meals (PC)");
  const [sigNotes, setSigNotes] = useState("");

  // Fee Details States
  const [doctorFee, setDoctorFee] = useState("");
  const [treatmentFee, setTreatmentFee] = useState("");
  // Treatment / procedure chosen from Treatment Plans (amount auto-fills, stays editable)
  const [treatmentPlans, setTreatmentPlans] = useState<
    { id: string; name: string; price: number }[]
  >([]);
  const [treatmentPlansError, setTreatmentPlansError] = useState<string | null>(null);
  const [treatmentPlanId, setTreatmentPlanId] = useState("");
  const [treatmentName, setTreatmentName] = useState("");

  // Prescribed Medication List
  const [prescriptions, setPrescriptions] = useState<any[]>([]);

  // Medicine suggestions from the clinic inventory (debounced)
  useEffect(() => {
    const term = medSearch.trim();
    if (term.length < 2 || selectedMed?.name === medSearch) {
      setMedSuggestions([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res = await apiJson<{ data: InventoryMedicine[] }>(
          `hospital/inventory/items?per_page=8&search=${encodeURIComponent(term)}`,
        );
        setMedSuggestions(Array.isArray(res.data) ? res.data : []);
      } catch {
        setMedSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [medSearch, selectedMed]);

  const qtyNumber = parseFloat(dispenseQty);
  const selectedUnitPrice = selectedMed
    ? Number(selectedMed.sellingPrice) || 0
    : 0;
  const inventoryLineAmount =
    selectedMed && selectedUnitPrice > 0 && qtyNumber > 0
      ? Math.round(selectedUnitPrice * qtyNumber * 100) / 100
      : null;

  const resetMedicationForm = () => {
    setMedSearch("");
    setSelectedMed(null);
    setMedSuggestions([]);
    setDosage("");
    setDispenseQty("");
    setDispensePack("");
    setEstPrice("");
    setSigNotes("");
  };

  const handleAddMedication = () => {
    if (!medSearch.trim()) {
      alert("Please enter medication name!");
      return;
    }
    if (dispenseQty.trim() !== "" && !(qtyNumber > 0)) {
      alert("Dispense quantity must be a positive number.");
      return;
    }
    if (selectedMed && !(qtyNumber > 0)) {
      alert("Enter the dispense quantity for this inventory medicine.");
      return;
    }
    if (
      !selectedMed &&
      estPrice.trim() !== "" &&
      !(parseFloat(estPrice) >= 0)
    ) {
      alert("Price must be a valid amount.");
      return;
    }

    const linePrice = selectedMed
      ? (inventoryLineAmount ?? 0).toFixed(2)
      : estPrice.trim() !== ""
        ? (parseFloat(estPrice) || 0).toFixed(2)
        : "0.00";

    const newItem = {
      id: Date.now().toString(),
      name: selectedMed ? selectedMed.name : medSearch.trim(),
      inventoryItemId: selectedMed ? selectedMed.id : null,
      dosage: dosage.trim() || null,
      frequency,
      duration: duration.trim() || null,
      quantity: qtyNumber > 0 ? qtyNumber : null,
      unit: dispensePack.trim() || selectedMed?.unit || null,
      foodRelation,
      instructions: sigNotes.trim() || null,
      unitPrice: selectedMed ? selectedUnitPrice : null,
      // Legacy fields kept for existing screens: line total + summary text
      price: linePrice,
      detail: `Qty: ${dispenseQty || "-"}${dispensePack ? ` ${dispensePack}` : ""} • ${frequency}`,
    };

    setPrescriptions((prev) => [newItem, ...prev]);
    resetMedicationForm();
  };

  const handleGenerateBill = async (consultationId?: number) => {
    if (!consultationId) return;
    setBilling(true);
    setBillError(null);
    try {
      const res = await apiJson<{ data: { id: number } }>(
        endpoint(API_ENDPOINTS.hospitalConsultationInvoice, {
          id: consultationId,
        }),
        { method: "POST", body: JSON.stringify({}) },
      );
      navigate(`/billing/invoices/${res.data.id}`);
    } catch (err) {
      setBillError(
        err instanceof ApiError ? err.detail : "Failed to generate the bill.",
      );
    } finally {
      setBilling(false);
    }
  };

  const handleDeleteMedication = (id: string) => {
    setPrescriptions((prev) => prev.filter((item) => item.id !== id));
  };

  const totalRxPrice = prescriptions.reduce(
    (sum, item) => sum + (parseFloat(item.price) || 0),
    0,
  );

  const totalPayable = (
    (parseFloat(doctorFee) || 0) +
    (parseFloat(treatmentFee) || 0) +
    totalRxPrice
  ).toFixed(2);

  const handleSaveConsultation = async (
    saveMode: "draft" | "completed" = "completed",
  ) => {
    setSaving(true);
    try {
      const payload = {
        patientId: loadedPatientId || patientId,
        // Save into the visit being viewed (the backend updates that consultation record)
        appointmentId: viewedConsultationId || appointmentId,
        chiefComplaint,
        diagnosis,
        conditions,
        allergies,
        bodyWeight,
        bodyHeight,
        pressure,
        bloodSugar,
        heartRate,
        followUpDate,
        diagnosedBy,
        patientNote,
        prescriptions,
        doctorFee: parseFloat(doctorFee) || 0,
        treatmentFee: parseFloat(treatmentFee) || 0,
        treatmentPlanId: treatmentPlanId ? Number(treatmentPlanId) : null,
        treatmentName: treatmentName || null,
        totalRxPrice,
        totalPayable: parseFloat(totalPayable) || 0,
        status: saveMode,
      };

      const res = await apiFetch(API_ENDPOINTS.hospitalConsultations, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const data = typeof res?.json === "function" ? await res.json() : res;

      if (data?.success || res?.ok) {
        const savedId = Number(data?.data?.id ?? data?.id);
        setBillError(null);
        setSuccessModal({
          open: true,
          isDraft: saveMode === "draft",
          consultationId:
            Number.isFinite(savedId) && savedId > 0 ? savedId : undefined,
        });
      } else {
        alert(data?.message || "Failed to save consultation.");
      }
    } catch (err: any) {
      console.error("Save Consultation Error:", err);
      alert(err?.message || "Failed to save consultation.");
    } finally {
      setSaving(false);
    }
  };

  // Active treatment plans for the Treatment / Procedure dropdown
  useEffect(() => {
    let cancelled = false;
    apiFetch(`${API_ENDPOINTS.hospitalTreatmentPlans}?is_active=1&per_page=100&sort_by=name&sort_order=asc`, {
      method: "GET",
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.message || "Failed to load treatment plans.");
        const list = (Array.isArray(json?.data) ? json.data : []).map((t: any) => ({
          id: String(t.id),
          name: String(t.name ?? "Treatment"),
          price: Number(t.price) || 0,
        }));
        if (!cancelled) {
          setTreatmentPlans(list);
          setTreatmentPlansError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setTreatmentPlansError(err?.message || "Failed to load treatment plans.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTreatmentPlanChange = (planId: string) => {
    setTreatmentPlanId(planId);
    if (!planId) {
      setTreatmentName("");
      setTreatmentFee("");
      return;
    }
    const plan = treatmentPlans.find((t) => t.id === planId);
    if (plan) {
      setTreatmentName(plan.name);
      setTreatmentFee(plan.price ? String(plan.price) : ""); // auto-fill, still editable
    }
  };

  /**
   * Loads one consultation into the form. The first load (the consultation that was opened)
   * also marks its appointment "In Treatment"; clicking a date tab loads that visit's record.
   */
  const loadConsultation = useCallback(
    async (targetId: string, isInitial: boolean) => {
      if (!targetId) return;
      setLoading(true);
      try {
        const res = await apiFetch(
          `${API_ENDPOINTS.hospitalConsultations}/${targetId}`,
          { method: "GET" },
        );
        const json = typeof res?.json === "function" ? await res.json() : res;
        if (!res.ok) throw new Error(json?.message || "Failed to load consultation.");
        const d = json?.data || json;
        if (!d) return;

        setPatientName(d.patientName || "");
        setPatientPhone(d.phone || "");
        setPatientGender(d.gender || "");
        setPatientAge(d.age ?? null);
        setPatientDob(d.dateOfBirth || "");
        setPatientBloodGroup(d.bloodGroup || "");
        setPatientMrn(d.mrn || "");
        setLoadedPatientId(
          d.patient_id != null ? String(d.patient_id) : d.patientId != null ? String(d.patientId) : "",
        );
        setHistoryTabs(d.history || []);

        // Clinical record of the selected visit (empty fields are cleared, not carried over)
        setChiefComplaint(d.chief_complaint || "");
        setDiagnosis(d.diagnosis || "");
        setConditions(d.conditions || "");
        setAllergies(d.allergies || "");
        setBodyWeight(d.body_weight || "");
        setBodyHeight(d.body_height || "");
        setPressure(d.blood_pressure || "");
        setBloodSugar(d.blood_sugar || "");
        setHeartRate(d.heart_rate || "");
        setFollowUpDate(d.follow_up_date || "");
        setDiagnosedBy(d.diagnosed_by || "");
        setPatientNote(d.patient_note || "");
        setDoctorFee(d.doctor_fee || "");
        setTreatmentFee(d.treatment_fee || "");
        setTreatmentPlanId(d.treatment_plan_id != null ? String(d.treatment_plan_id) : "");
        setTreatmentName(d.treatment_name || "");
        setPrescriptions(Array.isArray(d.prescriptions) ? d.prescriptions : []);
        setActiveTab(d.created_at?.split(" ")[0] || "");
        setViewedConsultationId(String(d.id ?? targetId));

        // Mark the linked appointment as "In Treatment" once the consultation is opened.
        if (isInitial && String(d.status || "").toLowerCase() !== "completed") {
          apiFetch(
            `${API_ENDPOINTS.hospitalConsultations}/${targetId}/start`,
            { method: "POST" },
          ).catch((err) =>
            console.error("Failed to mark appointment in treatment:", err),
          );
        }
      } catch (err) {
        console.error("Error fetching consultation details:", err);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const fetchConsultationDetails = useCallback(async () => {
    const id = appointmentId || patientId;
    if (!id) return;
    await loadConsultation(id, true);
  }, [patientId, appointmentId, loadConsultation]);

  useEffect(() => {
    fetchConsultationDetails();
  }, [fetchConsultationDetails]);

  return (
    <div className="bg-[#f0f4f5] min-h-screen p-4 md:p-6 text-[#1a2632] font-sans">
      {/* ── SUCCESS MODAL ── */}
      {successModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm flex flex-col items-center gap-4 border border-[#dde5e7]">
            <div className="w-16 h-16 rounded-full bg-[#eaf6f5] flex items-center justify-center">
              <CheckCircle2 size={36} className="text-[#0b5c54]" />
            </div>
            <h2 className="text-base font-bold text-[#1a2632]">
              {successModal.isDraft ? "Draft Saved" : "Consultation Complete"}
            </h2>
            <p className="text-xs text-[#5a6a76] text-center">
              {successModal.isDraft
                ? "Consultation has been saved as a draft. You can continue editing anytime."
                : `Consultation for ${patientName || patientMrn || patientId} has been finalized${followUpDate ? ` and the follow-up has been scheduled for ${followUpDate}` : ""}.`}
            </p>
            {!successModal.isDraft && successModal.consultationId && (
              <button
                type="button"
                disabled={billing}
                onClick={() => handleGenerateBill(successModal.consultationId)}
                className="mt-2 w-full py-2.5 bg-white border border-[#0b5c54] text-[#0b5c54] hover:bg-[#eaf6f5] disabled:opacity-60 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all"
              >
                <Printer size={14} />{" "}
                {billing ? "Generating Bill..." : "Generate / View Bill"}
              </button>
            )}
            {billError && (
              <p className="text-[11px] font-semibold text-rose-600 text-center">
                {billError}
              </p>
            )}
            <button
              onClick={() => {
                setSuccessModal({ open: false, isDraft: false });
                navigate("/consultation");
              }}
              className="w-full py-2.5 bg-[#0b5c54] hover:bg-[#084842] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all"
            >
              <Check size={14} /> Go to Consultations
            </button>
          </div>
        </div>
      )}
      {/* ── 1. PATIENT HEADER BANNER ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        {/* Profile Card */}
        <div className="lg:col-span-9 bg-white rounded-2xl p-5 border border-[#dde5e7] shadow-xs flex flex-col justify-between">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-[#eef3f5] pb-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#c8d8dc] shrink-0 flex items-center justify-center text-white font-bold text-xl">
                {patientName?.charAt(0).toUpperCase() || "P"}
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-xl font-bold text-[#1a2632]">
                    {patientName || "—"}
                  </h1>
                  <span className="px-2.5 py-0.5 bg-[#f0f4f5] text-[#3a9898] font-bold text-xs rounded-md border border-[#dde5e7]">
                    {patientMrn || (patientId ? `#${patientId}` : "—")}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6e8294] mt-1.5 font-medium">
                  {patientPhone && (
                    <span className="flex items-center gap-1">
                      <Phone size={12} /> {patientPhone}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button className="text-[#8b9bae] hover:text-[#1a2632]">
              <MoreHorizontal size={18} />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 pt-4 text-xs">
            <div>
              <p className="text-[#8b9bae] font-semibold">Age & Gender</p>
              <p className="font-bold text-[#1a2632] mt-0.5 capitalize">
                {patientAge ?? "—"} / {patientGender || "—"}
              </p>
            </div>
            <div>
              <p className="text-[#8b9bae] font-semibold">DOB</p>
              <p className="font-bold text-[#1a2632] mt-0.5">
                {patientDob || "—"}
              </p>
            </div>
            <div>
              <p className="text-[#8b9bae] font-semibold">Blood Type</p>
              <p className="font-bold text-[#1a2632] mt-0.5">
                {patientBloodGroup || "—"}
              </p>
            </div>
            <div>
              <p className="text-[#8b9bae] font-semibold">Status</p>
              <p className="font-bold text-[#1a2632] mt-0.5 capitalize">
                {"active"}
              </p>
            </div>
          </div>
        </div>

        {/* Allergies Card */}
        <div className="lg:col-span-3 bg-white rounded-2xl p-5 border border-[#dde5e7] shadow-xs flex flex-col justify-between">
          <h2 className="text-xs font-bold text-[#1a2632] mb-2">Allergies</h2>
          <div className="flex flex-wrap gap-2">
            {allergies ? (
              allergies.split(",").map((a, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#5a6a76]"
                >
                  <span className="w-2 h-2 rounded-full bg-[#0b5c54]"></span>
                  {a.trim()}
                </span>
              ))
            ) : (
              <span className="text-xs text-[#8b9bae]">
                No allergies recorded
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── 2. DATE TABS ── */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        {historyTabs.length > 0 ? (
          historyTabs.map((h, idx) => {
            const date = h.createdAt?.split(" ")[0] || "";
            // Two visits on the same day: add the time so the tabs can be told apart
            const sameDay = historyTabs.filter(
              (o) => (o.createdAt?.split(" ")[0] || "") === date,
            ).length > 1;
            const label = date
              ? sameDay
                ? `${date} ${String(h.createdAt).split(" ")[1]?.slice(0, 5) ?? ""}`
                : date
              : `Visit ${idx + 1}`;
            const isActive = String(h.id) === viewedConsultationId;
            return (
              <button
                key={h.id}
                type="button"
                disabled={loading}
                onClick={() => {
                  if (!isActive) loadConsultation(String(h.id), false);
                }}
                title={h.diagnosis ? `Diagnosis: ${h.diagnosis}` : undefined}
                className={`px-5 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-60 ${
                  isActive
                    ? "bg-[#0b5c54] text-white shadow-sm"
                    : "bg-white text-[#0b5c54] border border-[#dde5e7] hover:bg-[#eaf6f5]"
                }`}
              >
                {label}
                {String(h.status).toLowerCase() === "draft" && (
                  <span className={`ml-1.5 text-[9px] ${isActive ? "text-white/80" : "text-amber-600"}`}>
                    • Draft
                  </span>
                )}
              </button>
            );
          })
        ) : activeTab ? (
          <button className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0b5c54] text-white shadow-sm">
            {activeTab}
          </button>
        ) : null}
      </div>

      {/* ── 3. MAIN SPLIT SECTION ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: Clinical Record */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-6 border border-[#dde5e7] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1a2632]">
                Patient Clinical Record & Prescription
              </h2>
              <p className="text-[10.5px] text-[#8b9bae] mt-0.5">
                Reference Frame: 974 • Electronic Medical Record Entry
              </p>
            </div>
            <span className="px-3 py-1 bg-[#eaf6f5] text-[#3a9898] border border-[#c4e4e0] text-[11px] font-bold rounded-full flex items-center gap-1">
              • Active Encounter
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1a2632] mb-1">
              Chief Complaint/ Symptoms
            </label>
            <input
              type="text"
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-[#dde5e7] rounded-lg bg-[#fcfdfe] focus:outline-none focus:border-[#3a9898]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1a2632] mb-1">
              Diagnosis
            </label>
            <input
              type="text"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-[#dde5e7] rounded-lg bg-[#fcfdfe] focus:outline-none focus:border-[#3a9898]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1a2632] mb-1">
              Conditions
            </label>
            <input
              type="text"
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-[#dde5e7] rounded-lg bg-[#fcfdfe] focus:outline-none focus:border-[#3a9898]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1a2632] mb-1">
              Allergies
            </label>
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-2.5 text-[#8b9bae]"
              />
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#dde5e7] rounded-lg bg-[#fcfdfe] focus:outline-none focus:border-[#3a9898]"
              />
            </div>
          </div>

          {/* Vitals */}
          <div className="grid grid-cols-5 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                Body Weight
              </label>
              <input
                type="text"
                value={bodyWeight}
                onChange={(e) => setBodyWeight(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg text-center font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                Body Height
              </label>
              <input
                type="text"
                value={bodyHeight}
                onChange={(e) => setBodyHeight(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg text-center font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                Pressure
              </label>
              <input
                type="text"
                value={pressure}
                onChange={(e) => setPressure(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg text-center font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                Blood Sugar
              </label>
              <input
                type="text"
                value={bloodSugar}
                onChange={(e) => setBloodSugar(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg text-center font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                Heart Rate
              </label>
              <input
                type="text"
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg text-center font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1a2632] mb-1">
              Follow-Up-Date
            </label>
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-[#dde5e7] rounded-lg bg-[#fcfdfe] focus:outline-none focus:border-[#3a9898]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1a2632] mb-1">
              Diagnosed By
            </label>
            <input
              type="text"
              value={diagnosedBy}
              onChange={(e) => setDiagnosedBy(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-[#dde5e7] rounded-lg bg-[#fcfdfe]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1a2632] mb-1">
              Doctor Note
            </label>
            <textarea
              rows={3}
              value={patientNote}
              onChange={(e) => setPatientNote(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-[#dde5e7] rounded-lg bg-[#fcfdfe] resize-none focus:outline-none focus:border-[#3a9898]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1a2632] mb-1">
              Upload / Scan & Xray Reports
            </label>
            <div className="flex items-center gap-3">
              <label className="px-3 py-1.5 bg-[#f0f4f5] border border-[#dde5e7] text-[#1a2632] text-xs font-semibold rounded-md cursor-pointer hover:bg-[#e4ebed]">
                Choose file
                <input type="file" className="hidden" />
              </label>
              <span className="text-xs text-[#8b9bae]">No file Chosen</span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#dde5e7] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveConsultation("draft")}
                disabled={saving}
                className="px-3 py-1.5 text-[#5a6a76] hover:text-[#1a2632] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save as Draft"}
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-[#5a6a76] hover:text-[#1a2632] text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Printer size={12} /> Print Rx Preview
              </button>
            </div>
            <div className="flex gap-2">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 bg-white border border-[#dde5e7] text-[#5a6a76] rounded-lg text-xs font-bold hover:bg-[#f8fafb] cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveConsultation("completed")}
                disabled={saving}
                className="px-4 py-1.5 bg-[#0b5c54] text-white rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-[#084842] cursor-pointer disabled:opacity-50"
              >
                <Check size={14} />{" "}
                {saving ? "Saving..." : "Save & Schedule Follow-Up"}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Prescription Builder & Billing */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white rounded-2xl p-6 border border-[#dde5e7] shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#eef3f5] pb-3">
              <h2 className="text-sm font-bold text-[#1a2632]">Prescription</h2>
              <button
                type="button"
                onClick={handleAddMedication}
                className="px-3 py-1.5 bg-[#0b5c54] text-white rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-[#084842]"
              >
                <Plus size={14} /> ADD Medication
              </button>
            </div>

            <div className="p-4 border border-[#dde5e7] rounded-xl bg-[#fcfdfe] space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#1a2632] mb-1">
                  Medication / Clinical Formulation Search
                </label>
                <div className="relative">
                  <Search
                    className="absolute left-3 top-2.5 text-[#8b9bae]"
                    size={14}
                  />
                  <input
                    type="text"
                    placeholder="Search clinic inventory or type a medication name..."
                    value={medSearch}
                    onChange={(e) => {
                      setMedSearch(e.target.value);
                      if (selectedMed && e.target.value !== selectedMed.name) {
                        setSelectedMed(null);
                      }
                      setShowSuggestions(true);
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() =>
                      setTimeout(() => setShowSuggestions(false), 150)
                    }
                    className="w-full pl-8 pr-20 py-2 text-xs border border-[#dde5e7] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#3a9898]"
                  />
                  <span
                    className={`absolute right-3 top-2 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      selectedMed
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-[#f0f4f5] text-[#8b9bae]"
                    }`}
                  >
                    {selectedMed ? "Inventory" : "Rx Only"}
                  </span>
                  {showSuggestions && medSuggestions.length > 0 && (
                    <div className="absolute z-20 mt-1 w-full bg-white border border-[#dde5e7] rounded-lg shadow-lg max-h-56 overflow-y-auto">
                      {medSuggestions.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setSelectedMed(m);
                            setMedSearch(m.name);
                            setDispensePack(m.unit || "");
                            setMedSuggestions([]);
                            setShowSuggestions(false);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-[#eaf6f5] flex items-center justify-between gap-2"
                        >
                          <span>
                            <span className="block text-xs font-bold text-[#1a2632]">
                              {m.name}
                            </span>
                            <span className="block text-[10px] text-[#8b9bae]">
                              {m.sku} • Stock: {m.stockQuantity} {m.unit}
                            </span>
                          </span>
                          <span className="text-[11px] font-bold text-[#0b5c54] whitespace-nowrap">
                            {Number(m.sellingPrice) > 0
                              ? `${formatINR(m.sellingPrice)} / ${m.unit}`
                              : "No price set"}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                  Dosage / Strength
                </label>
                <input
                  type="text"
                  placeholder="e.g. 500 mg • 1 tablet"
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                    Frequency
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg bg-white"
                  >
                    <option>Once Daily (1x / 24h)</option>
                    <option>Twice Daily (2x / 24h)</option>
                    <option>Thrice Daily (3x / 24h)</option>
                    <option>Four Times Daily (4x / 24h)</option>
                    <option>At Bedtime (HS)</option>
                    <option>As Needed (SOS)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg text-center"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                    Dispense Qty
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      min={0}
                      placeholder="Qty"
                      value={dispenseQty}
                      onChange={(e) => setDispenseQty(e.target.value)}
                      className="w-1/2 px-1 py-1.5 text-[11px] border border-[#dde5e7] rounded-lg text-center"
                    />
                    <input
                      type="text"
                      placeholder="Unit"
                      value={dispensePack}
                      onChange={(e) => setDispensePack(e.target.value)}
                      className="w-1/2 px-1 py-1.5 text-[10px] border border-[#dde5e7] rounded-lg text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#1a2632] mb-1">
                    {selectedMed
                      ? `Price (${selectedUnitPrice > 0 ? `${formatINR(selectedUnitPrice)}/${selectedMed.unit}` : "not set"})`
                      : "Est. Line Price (₹)"}
                  </label>
                  {selectedMed ? (
                    <div className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg text-center font-bold bg-[#f8fafb]">
                      {inventoryLineAmount !== null
                        ? formatINR(inventoryLineAmount)
                        : selectedUnitPrice > 0
                          ? "Enter qty"
                          : "Unpriced"}
                    </div>
                  ) : (
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="0.00"
                      value={estPrice}
                      onChange={(e) => setEstPrice(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-[#dde5e7] rounded-lg text-center font-bold"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#1a2632] mb-1">
                  Food Relation & Administration Timing
                </label>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setFoodRelation("Before Meals (AC)")}
                    className={`py-1.5 border rounded-lg font-semibold ${
                      foodRelation === "Before Meals (AC)"
                        ? "bg-[#7bf2e2] border-[#3a9898] text-[#1a2632]"
                        : "bg-white border-[#dde5e7] text-[#8b9bae]"
                    }`}
                  >
                    Before Meals (AC)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFoodRelation("After Meals (PC)")}
                    className={`py-1.5 border rounded-lg font-semibold ${
                      foodRelation === "After Meals (PC)"
                        ? "bg-[#7bf2e2] border-[#3a9898] text-[#1a2632]"
                        : "bg-white border-[#dde5e7] text-[#8b9bae]"
                    }`}
                  >
                    After Meals (PC)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFoodRelation("With Food")}
                    className={`py-1.5 border rounded-lg font-semibold ${
                      foodRelation === "With Food"
                        ? "bg-[#7bf2e2] border-[#3a9898] text-[#1a2632]"
                        : "bg-white border-[#dde5e7] text-[#8b9bae]"
                    }`}
                  >
                    With Food
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#1a2632] mb-1">
                  Patient Instructions / SIG Notes
                </label>
                <textarea
                  rows={2}
                  value={sigNotes}
                  onChange={(e) => setSigNotes(e.target.value)}
                  className="w-full p-2 text-xs border border-[#dde5e7] rounded-lg resize-none bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetMedicationForm}
                  className="px-3 py-1.5 bg-white border border-[#dde5e7] text-[#5a6a76] rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddMedication}
                  className="px-4 py-1.5 bg-[#0b5c54] text-white rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-[#084842]"
                >
                  <Check size={14} /> Confirm & Add to Rx
                </button>
              </div>
            </div>

            {/* Prescribed List */}
            <div className="space-y-2">
              {prescriptions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 border border-[#dde5e7] rounded-xl bg-white text-xs"
                >
                  <div>
                    <p className="font-bold text-[#1a2632] flex items-center gap-1.5">
                      {item.name}
                      {item.inventoryItemId && (
                        <span className="text-[9px] font-bold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">
                          Inventory
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-[#8b9bae]">
                      {[item.dosage, item.detail, item.duration]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-[#1a2632]">
                      {parseFloat(item.price) > 0
                        ? formatINR(item.price)
                        : "Unpriced"}
                    </span>
                    <button
                      onClick={() => handleDeleteMedication(item.id)}
                      className="text-[#8b9bae] hover:text-red-500"
                      title="Remove medication"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-[#8b9bae] text-right font-semibold pt-1">
                Prescribed Medications Total:{" "}
                <span className="font-bold text-[#1a2632]">
                  {formatINR(totalRxPrice)}
                </span>
              </p>
              <p className="text-[10px] text-[#8b9bae] text-right">
                Estimate only. Final bill amounts are calculated by the billing
                system.
              </p>
            </div>
          </div>

          {/* Consultation & Treatment Fees */}
          <div className="bg-[#eaf6f5] rounded-2xl p-5 border border-[#c4e4e0] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#1a2632] flex items-center gap-1.5">
                <span className="p-1 bg-[#0b5c54] text-white rounded">
                  <FileText size={12} />
                </span>
                Consultation & Treatment Fees
              </h3>
              <span className="px-2 py-0.5 bg-white text-[#3a9898] text-[10px] font-bold rounded">
                Billing Summary
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-[#5a6a76] mb-1">
                  Doctor Consultation Fee
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-bold text-[#5a6a76]">
                    ₹
                  </span>
                  <input
                    type="text"
                    value={doctorFee}
                    onChange={(e) => setDoctorFee(e.target.value)}
                    className="w-full pl-6 pr-3 py-1.5 text-xs border border-[#c4e4e0] rounded-lg font-bold bg-white"
                  />
                  {diagnosedBy && (
                    <span className="absolute right-3 top-2 text-[10px] text-[#8b9bae] max-w-[45%] truncate">
                      {diagnosedBy}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#5a6a76] mb-1">
                  Treatment / Procedure
                </label>
                <select
                  value={treatmentPlanId}
                  onChange={(e) => handleTreatmentPlanChange(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-[#c4e4e0] rounded-lg font-semibold bg-white mb-1.5"
                >
                  <option value="">— No treatment / procedure —</option>
                  {/* Keep a saved plan selectable even if it is no longer active */}
                  {treatmentPlanId &&
                    !treatmentPlans.some((t) => t.id === treatmentPlanId) && (
                      <option value={treatmentPlanId}>
                        {treatmentName || `Plan #${treatmentPlanId}`}
                      </option>
                    )}
                  {treatmentPlans.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({formatINR(t.price)})
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-bold text-[#5a6a76]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={treatmentFee}
                    onChange={(e) => setTreatmentFee(e.target.value)}
                    placeholder="0.00"
                    title="Auto-filled from the treatment plan; you can edit the amount"
                    className="w-full pl-6 pr-14 py-1.5 text-xs border border-[#c4e4e0] rounded-lg font-bold bg-white"
                  />
                  <span className="absolute right-3 top-2 text-[10px] text-[#8b9bae]">
                    Editable
                  </span>
                </div>
                {treatmentPlansError && (
                  <p className="text-[10px] text-rose-600 mt-1">{treatmentPlansError}</p>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-[#c4e4e0] text-xs flex justify-between items-center">
              <span className="text-[#5a6a76]">
                Consultation: {formatINR(doctorFee || 0)} •{" "}
                {treatmentName ? `${treatmentName}:` : "Treatment:"}{" "}
                {formatINR(treatmentFee || 0)} • Prescribed Medicines:{" "}
                {formatINR(totalRxPrice)}
              </span>
              <span className="font-bold text-[#1a2632]">
                Total Payable:{" "}
                <span className="text-sm font-black text-[#0b5c54]">
                  {formatINR(totalPayable)}
                </span>
              </span>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => handleSaveConsultation("completed")}
                disabled={saving}
                className="w-full sm:w-auto px-5 py-2.5 bg-[#0b5c54] hover:bg-[#084842] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                <Check size={16} />
                {saving
                  ? "Saving Consultation..."
                  : "Complete & Finalize Consultation"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
