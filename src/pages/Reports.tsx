import React, { useEffect, useState } from 'react';
import {
  FileText,
  Download,
  Calendar,
  Sliders,
  Printer,
  History,
} from 'lucide-react';
import { api } from '../services/api';

export const Reports: React.FC = () => {
  const [workloadReport, setWorkloadReport] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const res = await api.getWorkloadReport();
        setWorkloadReport(res.report || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleDownloadWorkloadCSV = () => {
    window.open('/api/reports/workload?format=csv', '_blank');
  };

  const handleDownloadAuditCSV = () => {
    window.open('/api/reports/audit?format=csv', '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Institutional Reporting & Analytics
            </span>
            <span className="text-xs font-semibold text-slate-500">Odd Semester 2026</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Academic & Workload Reports
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Export official documentation for faculty teaching allocations, operational substitution audit logs, and compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadWorkloadCSV}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Workload CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadAuditCSV}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Audit CSV</span>
          </button>
        </div>
      </div>

      {/* Workload Report Table */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>Faculty Workload Summary Table</span>
          </h2>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading reports...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 font-bold">Faculty Name</th>
                  <th className="py-3 px-4 font-bold">Code</th>
                  <th className="py-3 px-4 font-bold">Department</th>
                  <th className="py-3 px-4 font-bold text-center">Scheduled Periods</th>
                  <th className="py-3 px-4 font-bold text-center">Substitution Periods</th>
                  <th className="py-3 px-4 font-bold text-center">Total Periods</th>
                  <th className="py-3 px-4 font-bold text-center">Max Limit</th>
                  <th className="py-3 px-4 font-bold text-center">Utilization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workloadReport.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900">{row.faculty_name}</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{row.faculty_code}</td>
                    <td className="py-3 px-4 text-slate-600">{row.department}</td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-800">{row.scheduled_periods}</td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-blue-600">+{row.substitution_periods}</td>
                    <td className="py-3 px-4 text-center font-mono font-extrabold text-slate-900">{row.total_periods}</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-500">{row.max_weekly_periods} hrs</td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-indigo-700">{row.utilization}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
