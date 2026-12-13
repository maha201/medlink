import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PatientConsultationView from "./ConsultationView";

/** Route: /consultation/:id — opens one consultation by its id. */
export default function ConsultationViewRoute() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();

  return (
    <div className="animate-in fade-in duration-300">
      <button
        onClick={() => navigate("/consultation")}
        className="mb-3 flex items-center gap-2 px-3 py-1.5 bg-white border border-[#dde5e7] text-[#3a9898] hover:bg-[#eaf6f5] rounded-xl text-xs font-bold transition-all"
      >
        <ArrowLeft size={14} /> Back to Consultation List
      </button>
      {/* key: remount when navigating between consultations */}
      <PatientConsultationView
        key={id}
        patientId=""
        appointmentId={id}
        onClose={() => navigate("/consultation")}
      />
    </div>
  );
}
