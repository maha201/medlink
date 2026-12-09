import { useEffect, useState } from "react";
import {
  Users,
  UserPlus,
  Calendar as CalendarIcon,
  TrendingUp,
  MoreHorizontal,
  Info,
  ChevronDown,
  DollarSign,
  Loader2,
  AlertCircle,
  Activity,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { API_ENDPOINTS, apiFetch } from "@/lib/api/api";

export default function DashboardPage() {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboardData, setDashboardData] = useState<any>(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await apiFetch(API_ENDPOINTS.hospitalDashboard);
        if (!response.ok) throw new Error(`Server Error: ${response.status}`);
        const result = await response.json();
        setDashboardData(result?.data || result);
      } catch (err: any) {
        setError(err.message || "Failed to load dashboard data.");
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  const stats = dashboardData?.stats;
  const revenueData = dashboardData?.revenueData || [];
  const reports = dashboardData?.reports || [];
  const patientAppointments = dashboardData?.patientAppointments || [];

  const statCards = [
    {
      label: "Overall Visitors",
      value: stats?.overallVisitors ?? "-",
      growth: stats?.visitorsGrowth ?? "0%",
      icon: Users,
    },
    {
      label: "Total Patients",
      value: stats?.totalPatients ?? "-",
      growth: stats?.patientsGrowth ?? "0%",
      icon: UserPlus,
    },
    {
      label: "Appointments",
      value: stats?.appointments ?? "-",
      growth: stats?.appointmentsGrowth ?? "0%",
      icon: CalendarIcon,
    },
    {
      label: "Revenue",
      value: stats?.revenue ?? "-",
      growth: stats?.revenueGrowth ?? "0%",
      icon: DollarSign,
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#2C8C89]" />
        <p className="text-sm font-medium">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-1 md:p-2 font-sans text-slate-800">
      {error && (
        <div className="max-w-[1600px] mx-auto mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2 text-sm">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="max-w-[1600px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT — 8 cols */}
        <div className="xl:col-span-8 flex flex-col gap-6">
          {/* 4 STAT CARDS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {statCards.map(({ label, value, growth, icon: Icon }) => (
              <div
                key={label}
                className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between"
              >
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 text-xs font-medium">{label}</span>
                  <div className="w-9 h-9 rounded-xl bg-[#0F393B] flex items-center justify-center text-white">
                    <Icon size={18} />
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 my-3">{value}</h3>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-full bg-[#EAF6F5] flex items-center justify-center text-[#2C8C89]">
                    <TrendingUp size={10} />
                  </div>
                  <span className="text-[#2C8C89] text-xs font-semibold">{growth}</span>
                </div>
              </div>
            ))}
          </div>

          {/* APPOINTMENTS TABLE */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-900 text-sm">Patient Appointments</h3>
              <button className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 text-slate-600 text-xs font-medium px-3 py-1.5 rounded-lg">
                This Week <ChevronDown size={14} />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="pb-3 pl-2 w-8">
                      <input type="checkbox" className="rounded text-[#2C8C89] focus:ring-0" />
                    </th>
                    <th className="pb-3">Name</th>
                    <th className="pb-3">Doctor</th>
                    <th className="pb-3">Type</th>
                    <th className="pb-3">Date & Time</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {patientAppointments.length > 0 ? (
                    patientAppointments.map((row: any, i: number) => (
                      <tr key={row.id || i} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 pl-2">
                          <input type="checkbox" className="rounded text-[#2C8C89] focus:ring-0" />
                        </td>
                        <td className="py-3.5 font-bold text-slate-900">
                          <div>{row.name}</div>
                          <div className="text-[11px] text-slate-400 font-normal">{row.id}</div>
                        </td>
                        <td className="py-3.5">
                          <div className="font-semibold text-slate-800">{row.doctor}</div>
                          <div className="text-[11px] text-slate-400">{row.dept}</div>
                        </td>
                        <td className="py-3.5 text-slate-600 font-medium">{row.type}</td>
                        <td className="py-3.5">
                          <div className="text-slate-800 font-medium">{row.date}</div>
                          <div className="text-[11px] text-slate-400">{row.time}</div>
                        </td>
                        <td className="py-3.5">
                          {row.status === "Completed" && (
                            <span className="px-2.5 py-1 bg-[#EAF6F5] text-[#2C8C89] text-[11px] font-semibold rounded-lg">Completed</span>
                          )}
                          {row.status === "Scheduled" && (
                            <span className="px-2.5 py-1 bg-blue-50 text-blue-600 text-[11px] font-semibold rounded-lg">Scheduled</span>
                          )}
                          {row.status === "Canceled" && (
                            <span className="px-2.5 py-1 bg-red-50 text-red-500 text-[11px] font-semibold rounded-lg">Canceled</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No patient appointments found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT — 4 cols */}
        <div className="xl:col-span-4 flex flex-col gap-6">
          {/* REVENUE CHART */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Revenue</h3>
                <div className="flex gap-4 mt-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#2C8C89]" />
                    <span className="text-xs font-medium text-slate-500">Income</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#0F393B]" />
                    <span className="text-xs font-medium text-slate-500">Expense</span>
                  </div>
                </div>
              </div>
              <button className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 text-slate-600 text-xs font-medium px-3 py-1.5 rounded-lg">
                Last Year <ChevronDown size={14} />
              </button>
            </div>

            <div className="w-full h-44 flex items-center justify-center">
              {revenueData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2C8C89" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#2C8C89" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0F393B" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#0F393B" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} tickFormatter={(v) => `${v / 1000}K`} />
                    <Tooltip contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }} />
                    <Area type="monotone" dataKey="expense" stroke="#0F393B" strokeWidth={2} fillOpacity={1} fill="url(#colorExpense)" />
                    <Area type="monotone" dataKey="income" stroke="#2C8C89" strokeWidth={2} fillOpacity={1} fill="url(#colorIncome)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-slate-400">No Revenue Data Available</p>
              )}
            </div>
          </div>

          {/* REPORTS */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-slate-900 text-sm">Reports</h3>
              <button className="text-slate-400 hover:text-slate-600">
                <MoreHorizontal size={18} />
              </button>
            </div>

            <div className="space-y-3">
              {reports.length > 0 ? (
                reports.map((report: any, i: number) => (
                  <div key={i} className="flex gap-3 items-start p-2 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className="w-6 h-6 rounded-full bg-[#EAF6F5] flex items-center justify-center text-[#2C8C89] shrink-0 mt-0.5">
                      <Info size={14} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-semibold text-slate-800 truncate">{report.title}</h4>
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-[11px] text-slate-400">{report.id || report.by}</span>
                        <button className="text-[11px] font-semibold text-[#2C8C89] hover:underline">Details &gt;</button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 py-4 text-center">No reports available</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
