import React, { useEffect, useState } from 'react';
import {
  Sliders,
  AlertTriangle,
  CheckCircle,
  FileSpreadsheet,
  Download,
  Info,
} from 'lucide-react';
import { api } from '../services/api';

export const FacultyWorkload: React.FC = () => {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadWorkload() {
      try {
        setLoading(true);
        const res = await api.getFacultyWorkloadOverview();
        setReports(res.reports || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadWorkload();
  }, []);

  const handleExportCSV = () => {
    window.open('/api/reports/workload?format=csv', '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Workload Management & Compliance
            </span>
            <span className="text-xs font-semibold text-slate-500">Odd Semester 2026</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Faculty Teaching Workload
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Calculated strictly from master timetable assignments and active substitutions. Combined classes are unified to prevent double-counting.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Workload CSV</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Instructional Staff</span>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">{reports.length}</div>
          <div className="text-xs text-slate-500 mt-1">Active faculty members</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Overloaded Faculty</span>
          <div className="text-3xl font-extrabold text-rose-600 mt-2">
            {reports.filter((r) => r.isOverloaded).length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Exceeding configured limit</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Average Utilization</span>
          <div className="text-3xl font-extrabold text-indigo-600 mt-2">
            {reports.length > 0
              ? Math.round(reports.reduce((acc, r) => acc + r.utilizationPercentage, 0) / reports.length)
              : 0}%
          </div>
          <div className="text-xs text-slate-500 mt-1">Across computer science & allied departments</div>
        </div>
      </div>

      {/* Detailed Workload Table */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>Faculty Workload Breakdown</span>
          </h2>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading workload calculations...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 font-bold">Faculty</th>
                  <th className="py-3 px-4 font-bold">Department</th>
                  <th className="py-3 px-4 font-bold text-center">Master Periods</th>
                  <th className="py-3 px-4 font-bold text-center">Active Substitutions</th>
                  <th className="py-3 px-4 font-bold text-center">Total Load</th>
                  <th className="py-3 px-4 font-bold text-center">Max Weekly Limit</th>
                  <th className="py-3 px-4 font-bold text-center">Utilization</th>
                  <th className="py-3 px-4 font-bold text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div>{r.name}</div>
                      <div className="font-mono text-[10px] text-slate-400 font-normal">{r.code}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{r.department}</td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-800">
                      {r.master_periods}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-blue-600">
                      +{r.substitution_periods}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-extrabold text-slate-900 text-sm">
                      {r.totalPeriods}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-slate-500">
                      {r.max_weekly_periods || 20} hrs
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-16 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              r.isOverloaded
                                ? 'bg-rose-500'
                                : r.utilizationPercentage >= 80
                                ? 'bg-amber-500'
                                : 'bg-indigo-600'
                            }`}
                            style={{ width: `${Math.min(r.utilizationPercentage, 100)}%` }}
                          ></div>
                        </div>
                        <span className="font-mono font-bold">{r.utilizationPercentage}%</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        r.status === 'Overloaded' ? 'bg-rose-100 text-rose-800' :
                        r.status === 'Heavy' ? 'bg-amber-100 text-amber-800' :
                        'bg-emerald-100 text-emerald-800'
                      }`}>
                        {r.status}
                      </span>
                    </td>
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
