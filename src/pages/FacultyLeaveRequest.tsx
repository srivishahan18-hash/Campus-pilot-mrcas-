import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FilePlus,
  Calendar,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const FacultyLeaveRequest: React.FC = () => {
  const { user, sharedDate } = useAuth();
  const navigate = useNavigate();

  const [leaveDate, setLeaveDate] = useState<string>(sharedDate?.currentDate || '2026-10-22');
  const [leaveType, setLeaveType] = useState<'Full-Day' | 'Period-Specific'>('Full-Day');
  const [dayOrder, setDayOrder] = useState<number>(sharedDate?.dayOrder || 6);
  const [periodNum, setPeriodNum] = useState<number>(1);
  const [subjectCode, setSubjectCode] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // My scheduled classes to help pick period & subject
  const [mySchedule, setMySchedule] = useState<any[]>([]);

  useEffect(() => {
    async function loadSchedule() {
      if (!user?.faculty_id) return;
      try {
        const res = await api.getFacultySchedule(user.faculty_id);
        setMySchedule(res.schedule || []);
      } catch (e) {
        console.error(e);
      }
    }
    loadSchedule();
  }, [user]);

  // Affected classes preview for selected Day Order
  const affectedClassesPreview = React.useMemo(() => {
    if (leaveType === 'Period-Specific') {
      return mySchedule.filter((s) => s.day_order === dayOrder && s.period_num === periodNum);
    }
    return mySchedule.filter((s) => s.day_order === dayOrder);
  }, [mySchedule, dayOrder, periodNum, leaveType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      await api.submitLeave({
        faculty_id: user?.faculty_id || undefined,
        leave_date: leaveDate,
        leave_type: leaveType,
        day_order: dayOrder,
        period_num: leaveType === 'Period-Specific' ? periodNum : undefined,
        subject_code: subjectCode || (affectedClassesPreview[0]?.subject_code) || undefined,
        reason,
        additional_notes: notes || undefined,
      });

      setSuccessMsg('Your leave request has been submitted to the academic administration.');
      setTimeout(() => {
        navigate('/dashboard');
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit leave request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            Faculty Absence Management
          </span>
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Submit Leave Request
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Apply for full-day or period-specific absence. Affected timetable slots will be identified for administrative substitution analysis.
        </p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2 shadow-xs">
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-center gap-2 shadow-xs">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5 text-xs">
        {/* Faculty identity from authenticated session */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Authenticated Faculty Profile</div>
            <div className="font-extrabold text-slate-900 text-sm">{user?.full_name}</div>
          </div>
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            Secure Authentication Verified
          </span>
        </div>

        {/* Leave Type Toggle */}
        <div>
          <label className="block font-bold text-slate-700 uppercase mb-2">Leave Duration Type</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setLeaveType('Full-Day')}
              className={`p-3.5 rounded-2xl border font-bold text-left transition-all cursor-pointer ${
                leaveType === 'Full-Day'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="text-sm">Full-Day Leave</div>
              <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                All teaching periods on this Day Order will require substitution
              </div>
            </button>

            <button
              type="button"
              onClick={() => setLeaveType('Period-Specific')}
              className={`p-3.5 rounded-2xl border font-bold text-left transition-all cursor-pointer ${
                leaveType === 'Period-Specific'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="text-sm">Period-Specific Leave</div>
              <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                Specify exact period (P1 - P6) requiring a substitute
              </div>
            </button>
          </div>
        </div>

        {/* Date and Day Order */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-bold text-slate-700 uppercase mb-1.5">Leave Date</label>
            <input
              type="date"
              required
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-medium bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 uppercase mb-1.5">Day Order (D.O. 1 to D.O. 6)</label>
            <select
              value={dayOrder}
              onChange={(e) => setDayOrder(Number(e.target.value))}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-medium bg-white"
            >
              {[1, 2, 3, 4, 5, 6].map((doNum) => (
                <option key={doNum} value={doNum}>
                  Day Order {doNum}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Period Selection (If Period-Specific) */}
        {leaveType === 'Period-Specific' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 uppercase mb-1.5">Select Period (P1 - P6)</label>
              <select
                value={periodNum}
                onChange={(e) => setPeriodNum(Number(e.target.value))}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-medium bg-white"
              >
                {[1, 2, 3, 4, 5, 6].map((pNum) => (
                  <option key={pNum} value={pNum}>
                    Period {pNum}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 uppercase mb-1.5">Subject Code (Optional)</label>
              <input
                type="text"
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                placeholder="e.g. DPV, Python, SE"
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-medium bg-white"
              />
            </div>
          </div>
        )}

        {/* Affected Slots Preview */}
        <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200">
          <div className="text-xs font-bold text-amber-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>Affected Timetable Slots on D.O. {dayOrder}:</span>
          </div>
          {affectedClassesPreview.length === 0 ? (
            <p className="text-slate-500 italic">No scheduled teaching periods found for you on D.O. {dayOrder}.</p>
          ) : (
            <div className="space-y-1.5">
              {affectedClassesPreview.map((slot) => (
                <div key={slot.id} className="flex items-center justify-between text-slate-800 bg-white p-2.5 rounded-xl border border-amber-200/60">
                  <span className="font-bold">Period {slot.period_num}: {slot.subject_code}</span>
                  <span className="text-slate-500">{slot.class_name} (Room {slot.room_no})</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reason for Leave */}
        <div>
          <label className="block font-bold text-slate-700 uppercase mb-1.5">Reason for Absence</label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. University evaluation duty, medical emergency, conference presentation"
            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-medium bg-white"
          />
        </div>

        {/* Additional Notes */}
        <div>
          <label className="block font-bold text-slate-700 uppercase mb-1.5">Additional Notes (Optional)</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Special instructions or lab material locations..."
            className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium bg-white"
          />
        </div>

        {/* Submit Button */}
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-md shadow-indigo-200 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <FilePlus className="w-4 h-4" />
            <span>{submitting ? 'Submitting Leave Request...' : 'Submit Leave Request'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
