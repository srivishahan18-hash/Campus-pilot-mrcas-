import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FileCheck2,
  CheckCircle,
  XCircle,
  Clock,
  Sparkles,
  ArrowRight,
  UserCheck,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../services/api';
import { LeaveRequest } from '../types/index';

export const LeaveApproval: React.FC = () => {
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get('id');

  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequest | null>(null);
  const [affectedSlots, setAffectedSlots] = useState<any[]>([]);
  const [reviewComment, setReviewComment] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadLeaves = async () => {
    try {
      setLoading(true);
      const res = await api.getLeaves();
      setLeaves(res.leaves || []);

      if (highlightId) {
        const found = res.leaves.find((l) => l.id === Number(highlightId));
        if (found) {
          inspectLeave(found);
        }
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaves();
  }, []);

  const inspectLeave = async (leave: LeaveRequest) => {
    setSelectedLeave(leave);
    setReviewComment('');
    try {
      const res = await api.getLeaveAffectedSlots(leave.id);
      setAffectedSlots(res.affectedSlots || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDecision = async (decision: 'Approved' | 'Rejected') => {
    if (!selectedLeave) return;
    try {
      setActionLoading(true);
      await api.reviewLeave(selectedLeave.id, decision, reviewComment);
      setStatusMsg(`Leave request #${selectedLeave.id} has been marked as ${decision}.`);
      await loadLeaves();
      setSelectedLeave(null);
    } catch (err: any) {
      alert(err.message || 'Failed to process decision');
    } finally {
      setActionLoading(false);
    }
  };

  const pendingCount = leaves.filter((l) => l.status === 'Pending').length;

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                Administrative Leave Approval
              </span>
              <span className="text-xs font-semibold text-slate-500">{pendingCount} Pending</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Faculty Leave Approvals & Substitution Gateway
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
              Inspect teaching commitments for absent faculty, review reasons, and trigger deterministic substitution rankings.
            </p>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-medium flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="font-bold cursor-pointer">×</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: List of Leave Requests */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-indigo-600" />
              <span>Leave Requests ({leaves.length})</span>
            </h2>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading requests...</div>
          ) : leaves.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No leave requests recorded.</div>
          ) : (
            <div className="space-y-3">
              {leaves.map((leave) => {
                const isSelected = selectedLeave?.id === leave.id;
                return (
                  <div
                    key={leave.id}
                    onClick={() => inspectLeave(leave)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 bg-slate-50/40 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{leave.faculty_name}</span>
                        <span className="text-xs text-slate-400 font-mono">({leave.faculty_code})</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        leave.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                        leave.status === 'Rejected' ? 'bg-rose-100 text-rose-800' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {leave.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600">
                      Date: <strong className="text-slate-900">{leave.leave_date}</strong> (D.O. {leave.day_order}
                      {leave.period_num ? `, Period ${leave.period_num}` : ', Full Day'})
                      &bull; {leave.department}
                    </div>

                    <div className="text-xs text-slate-500 mt-1 italic">
                      "{leave.reason}"
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Inspection & Action Drawer */}
        <div className="space-y-6">
          {selectedLeave ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs text-xs space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Selected Request Details</span>
                <h3 className="font-extrabold text-slate-900 text-base mt-0.5">
                  {selectedLeave.faculty_name}
                </h3>
                <p className="text-slate-500 mt-0.5">
                  {selectedLeave.leave_type} on {selectedLeave.leave_date} (D.O. {selectedLeave.day_order})
                </p>
              </div>

              {/* Affected Teaching Periods */}
              <div>
                <span className="block font-bold text-slate-700 uppercase mb-1.5">
                  Affected Teaching Periods ({affectedSlots.length}):
                </span>
                {affectedSlots.length === 0 ? (
                  <p className="text-slate-400 italic">No scheduled teaching commitments on this date.</p>
                ) : (
                  <div className="space-y-1.5">
                    {affectedSlots.map((slot) => (
                      <div key={slot.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-900">Period {slot.period_num}: {slot.subject_code}</span>
                          <div className="text-[10px] text-slate-500">{slot.class_name} (Room {slot.room_no})</div>
                        </div>

                        {/* Quick link to Substitution Engine for this slot */}
                        <Link
                          to={`/intelligent-substitution?date=${selectedLeave.leave_date}&key=${slot.program_year_key}&do=${slot.day_order}&p=${slot.period_num}&sub=${slot.subject_code}&fac=${selectedLeave.faculty_id}&leaveId=${selectedLeave.id}`}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-xs"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Substitute</span>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Review Comment */}
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Administrative Comment / Notes
                </label>
                <textarea
                  rows={2}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Optional rejection or approval notes..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Action Buttons */}
              {selectedLeave.status === 'Pending' && (
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleDecision('Approved')}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>Approve Leave</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleDecision('Rejected')}
                    className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject Leave</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs text-center text-xs text-slate-400">
              <FileCheck2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p>Select any leave request from the list to inspect affected slots and make an approval decision.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
