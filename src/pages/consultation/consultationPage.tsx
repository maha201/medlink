import { useState, useEffect, useCallback } from "react";
import {
  UserPlus,
  ChevronDown,
  Play,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  Eye,
} from "lucide-react";
import AddConsultationModal from "./AddConsultationModal";
import PatientConsultationView from "./ConsultationView"; // View component import
import { apiFetch, API_ENDPOINTS } from "@/lib/api/api";
import { useNavigate } from "react-router-dom";
import RegisterPatientModal from "../patients/AddPatientPage";

interface Patient {
  id: number;
  mrn?: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
  phone?: string;
  appointmentDate?: string;
  status?: string;
  photoUrl?: string | null;
  [key: string]: any;
}

export interface ConsultationRecord {
  id: string;
  name: string;
  patientId: string;
  gender: "female" | "male";
  age: number;
  reason: string;
  doctor: string;
  specialty: string;
  patientType: "OPD" | "Follow Up" | "Emergency" | "Appointment";
  time: string;
  location: string;
  status: "Start" | "In Treatment" | "Completed";
  highlight?: boolean;
}

export default function ConsultationPage() {
  const navigate = useNavigate();
  const [records, setRecords] = useState<ConsultationRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [, setError] = useState<string | null>(null);

  // VIEW SCREEN CONNECTIVITY STATE
  const [selectedConsultation, setSelectedConsultation] =
    useState<ConsultationRecord | null>(null);

  // Pagination states
  const [currentPage] = useState<number>(1);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(records.map((r) => r.id));
    } else {
      setSelectedIds([]);
    }
  };
  const [patients, setPatients] = useState<Patient[]>([]);
  const [totalEntries, setTotalEntries] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const fetchConsultationsList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rawResponse = await apiFetch(
        `${API_ENDPOINTS.hospitalConsultations}?page=${currentPage}&limit=10`,
        { method: "GET" },
      );

      const res =
        typeof rawResponse.json === "function"
          ? await rawResponse.json()
          : rawResponse;

      const dataList = Array.isArray(res) ? res : res?.data || [];

      const formattedRecords: ConsultationRecord[] = dataList.map(
        (item: any, index: number) => ({
          id: String(item.id || item._id || index + 1),
          name:
            item.patientName ||
            item.name ||
            `${item.patient?.firstName || ""} ${item.patient?.lastName || ""}`.trim() ||
            "Unknown",
          patientId:
            item.patientId ||
            item.patient_id ||
            item.mrn ||
            item.patient?.mrn ||
            String(item.id),
          gender:
            (item.gender || item.patient?.gender)?.toLowerCase() === "female"
              ? "female"
              : "male",
          age: Number(item.age || item.patient?.age) || 0,
          reason:
            item.reason ||
            item.reasonForVisit ||
            item.reason_for_visit ||
            item.chief_complaint ||
            "General Consultation",
          doctor:
            item.doctorName ||
            item.doctor_name ||
            (item.doctor
              ? `Dr. ${item.doctor.firstName || ""} ${item.doctor.lastName || ""}`.trim()
              : "Unassigned"),
          specialty:
            item.specialty ||
            item.doctorSpecialty ||
            item.doctor?.specialty ||
            "",
          patientType:
            item.patientType ||
            item.patient_type ||
            item.consultationType ||
            "OPD",
          time:
            item.time ||
            item.appointmentTime ||
            item.appointment_time ||
            item.created_at?.split("T")[1]?.slice(0, 5) ||
            "",
          location: item.location || item.room || item.room_no || "",
          status:
            String(item.status || "").toLowerCase() === "completed"
              ? "Completed"
              : "Start",
          highlight: item.highlight || false,
        }),
      );

      // Completed consultations stay listed with a "Completed" status (nothing is deleted)
      setRecords(formattedRecords);
      setPatients(dataList);

      const totalCount = res?.meta?.total ?? res?.total ?? dataList.length;
      const totalPagesCount =
        (res?.meta?.last_page ??
          res?.totalPages ??
          Math.ceil(totalCount / 10)) ||
        1;

      setTotalEntries(totalCount);
      setTotalPages(totalPagesCount);
    } catch (err: any) {
      console.error("Fetch Consultations Error:", err);
      setError(err?.message || "Consultations data-vai load seyyavillai.");
    } finally {
      setLoading(false);
    }
  }, [currentPage]);

  useEffect(() => {
    fetchConsultationsList();
  }, [fetchConsultationsList]);

  const handleSelectRow = (
    id: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    e.stopPropagation(); // Stop row click navigation
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const isAllSelected =
    records.length > 0 && records.every((r) => selectedIds.includes(r.id));

  // 1. IF A PATIENT IS SELECTED, SHOW THE PATIENT CONSULTATION VIEW SCREEN
  if (selectedConsultation) {
    return (
      <div className="animate-in fade-in duration-300">
        <button
          onClick={() => setSelectedConsultation(null)}
          className="mb-3 flex items-center gap-2 px-3 py-1.5 bg-white border border-[#dde5e7] text-[#3a9898] hover:bg-[#eaf6f5] rounded-xl text-xs font-bold transition-all"
        >
          <ArrowLeft size={14} /> Back to Consultation List
        </button>
        <PatientConsultationView
          patientId={selectedConsultation.patientId}
          appointmentId={selectedConsultation.id}
          onClose={() => setSelectedConsultation(null)}
        />
      </div>
    );
  }

  // 2. DEFAULT CONSULTATION LIST SCREEN
  return (
    <div className="animate-in fade-in duration-500">
      {/* {showModal && (
        <AddConsultationModal
          onClose={() => setShowModal(false)}
          onAddConsultation={() => fetchConsultations()}
        />
      )} */}
      {showModal && (
        <RegisterPatientModal
          initialData={() => {}}
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            fetchConsultationsList();
            setShowModal(false);
          }}
        />
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-[#dde5e7] overflow-hidden">
        {/* Top Header Bar */}
        <div className="p-6 border-b border-[#dde5e7] flex justify-between items-center bg-white flex-col sm:flex-row gap-4">
          <h2 className="text-2xl font-bold text-[#1a2632]">Consultation</h2>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#3a9898] hover:bg-[#2b6e6e] text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-[#3a9898]/20 ml-2"
            >
              <UserPlus size={15} strokeWidth={2.5} />
              Register Patient
            </button>
          </div>
        </div>

        {/* Consultation Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8fafb] border-b border-[#dde5e7]">
                <th className="py-4 pl-6 pr-4 w-12">
                  <input
                    type="checkbox"
                    onChange={handleSelectAll}
                    checked={isAllSelected}
                    disabled={records.length === 0}
                    className="w-4 h-4 rounded border-[#dde5e7] text-[#3a9898] accent-[#3a9898]"
                  />
                </th>
                <th className="py-4 px-4 text-xs font-medium text-[#8b9bae]">
                  Name
                </th>
                <th className="py-4 px-4 text-xs font-medium text-[#8b9bae]">
                  Gender / Age
                </th>
                <th className="py-4 px-4 text-xs font-medium text-[#8b9bae]">
                  Reason
                </th>
                <th className="py-4 px-4 text-xs font-medium text-[#8b9bae]">
                  Doctor
                </th>
                <th className="py-4 px-4 text-xs font-medium text-[#8b9bae]">
                  Patient Type
                </th>
                <th className="py-4 px-4 text-xs font-medium text-[#8b9bae]">
                  Time
                </th>
                <th className="py-4 px-4 text-xs font-medium text-[#8b9bae]">
                  Location
                </th>
                <th className="py-4 px-6 text-xs font-medium text-[#8b9bae] text-center">
                  Action
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#eef3f5]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#8b9bae]">
                    <div className="flex items-center justify-center gap-2 text-sm font-medium">
                      <Loader2
                        className="animate-spin text-[#3a9898]"
                        size={20}
                      />
                      Loading consultation records...
                    </div>
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#8b9bae]">
                    No consultation records found.
                  </td>
                </tr>
              ) : (
                records.map((row) => {
                  const isSelected = selectedIds.includes(row.id);
                  return (
                    <tr
                      key={row.id}
                      onClick={() => navigate(`/consultation/${row.id}`)} // Open consultation route
                      className="transition-colors hover:bg-[#f0f8f7] cursor-pointer"
                    >
                      <td className="py-4 pl-6 pr-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => handleSelectRow(row.id, e)}
                          className="w-4 h-4 rounded border-[#dde5e7] text-[#3a9898] accent-[#3a9898]"
                        />
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#c8d8dc] shrink-0 flex items-center justify-center text-white text-xs font-bold">
                            {row.name ? row.name.charAt(0).toUpperCase() : "?"}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#1a2632] hover:underline">
                              {row.name}
                            </div>
                            <div className="text-xs text-[#8b9bae]">
                              #{row.patientId}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 text-xs font-bold text-[#3a9898]">
                        {row.gender === "female" ? "♀" : "♂"} / {row.age}
                      </td>

                      <td className="py-4 px-4 text-xs font-bold text-[#3a9898]">
                        {row.reason}
                      </td>
                      <td className="py-4 px-4 text-xs font-bold text-[#1a2632]">
                        {row.doctor}
                      </td>
                      <td className="py-4 px-4 text-xs font-semibold text-[#1a2632]">
                        {row.patientType}
                      </td>
                      <td className="py-4 px-4 text-xs font-semibold text-[#1a2632]">
                        {row.time}
                      </td>
                      <td className="py-4 px-4 text-xs font-semibold text-[#1a2632]">
                        {row.location}
                      </td>

                      <td className="py-4 px-6 text-center">
                        {row.status === "Completed" ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 size={12} /> Completed
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/consultation/${row.id}`);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border border-[#dde5e7] text-[#5a6a76] hover:text-[#3a9898] hover:border-[#3a9898]"
                            >
                              <Eye size={12} /> View
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/consultation/${row.id}`); // Open consultation route
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-[#3a9898] text-white hover:bg-[#2b6e6e]"
                          >
                            <Play size={10} fill="currentColor" />
                            View / Start
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
