import React, { useEffect, useState } from 'react';
import {
  History,
  RotateCcw,
  Calendar,
  Clock,
  CheckCircle,
  Filter,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const SubstitutionHistory: React.FC = () => {
  const { user } = useAuth();
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const res = await api.getSubstitutionHistory();
      setHistory(res.history || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleUndo = async (id: number) => {
    if (!confirm('Revert this substitution and restore master timetable schedule?')) return;
    try {
      await api.undoSubstitution(id);
      setStatusMsg('Substitution reverted. Master schedule restored.');
      await loadHistory();
    } catch (err: any) {
      alert(err.message || 'Failed to revert substitution');
    }
  };

  const filteredHistory = history.filter((h) => {
    if (filterStatus === 'All') return true;
    return h.status === filterStatus;
  });

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Audit & Operational Accountability
            </span>
            <span className="text-xs font-semibold text-slate-500">Odd Semester 2026</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Substitution History & Audit Trail
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Complete record of every temporary substitution executed in the operational timetable, including approvals, reasons, and restorations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-500 uppercase">Filter Status:</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-medium bg-white"
          >
            <option value="All">All Records</option>
            <option value="Approved">Approved / Active</option>
            <option value="Reverted">Reverted / Restored</option>
          </select>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-medium flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="font-bold cursor-pointer">×</button>
        </div>
      )}

      {/* History Table */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading history records...</div>
        ) : filteredHistory.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">No substitution records found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 font-bold">Date & Period</th>
                  <th className="py-3 px-4 font-bold">Class & Subject</th>
                  <th className="py-3 px-4 font-bold">Original Faculty</th>
                  <th className="py-3 px-4 font-bold">Substitute Assigned</th>
                  <th className="py-3 px-4 font-bold">Reason</th>
                  <th className="py-3 px-4 font-bold text-center">Status</th>
                  <th className="py-3 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-900">{h.date}</div>
                      <div className="text-[10px] text-slate-500 font-mono">D.O. {h.day_order} &bull; Period {h.period_num}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-800">{h.subject_code}</div>
                      <div className="text-[11px] text-slate-500">{h.class_name} (Room {h.room_no})</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {h.original_faculty_name || 'Scheduled Staff'}
                    </td>
                    <td className="py-3.5 px-4 font-bold">
                      {h.is_free_hour ? (
                        <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded">Free Hour</span>
                      ) : h.is_library_hour ? (
                        <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded">Library Hour</span>
                      ) : (
                        <span className="text-indigo-900">{h.substitute_faculty_name}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 italic max-w-xs truncate" title={h.reason}>
                      "{h.reason}"
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        h.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                        h.status === 'Reverted' ? 'bg-slate-100 text-slate-600' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {h.status === 'Approved' ? 'Active' : h.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {user?.role === 'Admin' && h.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => handleUndo(h.id)}
                          className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title="Revert substitution and restore master timetable"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Revert</span>
                        </button>
                      )}
                      {h.status === 'Reverted' && (
                        <span className="text-[10px] text-slate-400 font-mono">
                          Restored {h.restored_at?.substring(0, 10)}
                        </span>
                      )}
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
