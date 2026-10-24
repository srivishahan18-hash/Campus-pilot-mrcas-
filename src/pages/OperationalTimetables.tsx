import React, { useEffect, useState } from 'react';
import {
  Clock,
  Calendar,
  AlertCircle,
  RotateCcw,
  ShieldCheck,
  CheckCircle,
  Search,
  Filter,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { TimetableIdentity, OperationalTimetableEntry } from '../types/index';

export const OperationalTimetables: React.FC = () => {
  const { user, sharedDate } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>(sharedDate?.currentDate || '2026-10-22');
  const [selectedKey, setSelectedKey] = useState<string>('dsa_3');
  const [identities, setIdentities] = useState<TimetableIdentity[]>([]);
  const [opData, setOpData] = useState<{
    identity: TimetableIdentity;
    date: string;
    dayOrder: number | null;
    eventName: string | null;
    isHoliday: boolean;
    entries: OperationalTimetableEntry[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Load identities
  useEffect(() => {
    async function loadIdentities() {
      try {
        const res = await api.getTimetableIdentities();
        setIdentities(res.identities || []);
      } catch (e) {
        console.error(e);
      }
    }
    loadIdentities();
  }, []);

  // Sync selectedDate with sharedDate on startup
  useEffect(() => {
    if (sharedDate?.currentDate) {
      setSelectedDate(sharedDate.currentDate);
    }
  }, [sharedDate]);

  // Load operational schedule
  const loadSchedule = async () => {
    try {
      setLoading(true);
      setStatusMsg(null);
      const res = await api.getOperationalTimetable(selectedDate, selectedKey);
      setOpData(res);
    } catch (err: any) {
      console.error(err);
      setStatusMsg(err.message || 'Failed to load operational timetable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, [selectedDate, selectedKey]);

  // Admin Undo / Restore
  const handleUndoSubstitution = async (subId: number) => {
    if (user?.role !== 'Admin') return;
    if (!confirm('Are you sure you want to revert this operational substitution and restore the original master timetable schedule?')) {
      return;
    }

    try {
      await api.undoSubstitution(subId);
      setStatusMsg('Substitution reverted successfully. Master timetable schedule restored.');
      await loadSchedule();
    } catch (err: any) {
      setStatusMsg(err.message || 'Failed to undo substitution');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
              Operational Timetable
            </span>
            <span className="text-xs font-medium text-slate-500">Live Daily Academic Operations</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Daily Operational Schedule
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Reflects approved temporary substitutions for specific dates while preserving master timetables intact.
          </p>
        </div>

        {/* Filter Controls: Date Picker & Program Selector */}
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Select Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden bg-white"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Timetable Identity
            </label>
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden bg-white"
            >
              {identities.map((id) => (
                <option key={id.key} value={id.key}>
                  {id.name} ({id.room_no})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-medium flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="font-bold cursor-pointer">×</button>
        </div>
      )}

      {/* Date Information Bar */}
      {opData && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <span className="font-bold text-slate-900">{opData.date}</span>
            <span className="text-slate-400">&bull;</span>
            <span className="font-bold text-slate-700">{opData.identity?.name}</span>
            <span className="px-2 py-0.5 rounded bg-slate-100 font-mono font-semibold text-slate-600">
              Room {opData.identity?.room_no}
            </span>
          </div>

          <div>
            {opData.isHoliday ? (
              <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-bold">
                Holiday: {opData.eventName || 'Non-Instructional Day'}
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold">
                  Day Order {opData.dayOrder}
                </span>
                <span className="text-slate-500">{opData.eventName || 'Instructional Day'}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Operational Periods List */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600" />
            <span>Periods Breakdown for {selectedDate}</span>
          </h2>
          <span className="text-xs text-slate-400">
            6 Official Instruction Periods
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading daily schedule...</div>
        ) : opData?.isHoliday ? (
          <div className="py-12 text-center">
            <Calendar className="w-10 h-10 text-rose-400 mx-auto mb-2" />
            <p className="text-base font-bold text-slate-800">College Holiday / No Classes Scheduled</p>
            <p className="text-xs text-slate-500 mt-1">{opData.eventName}</p>
          </div>
        ) : opData?.entries?.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No timetable entries found for this class and day order.
          </div>
        ) : (
          <div className="space-y-3">
            {opData?.entries?.map((entry) => (
              <div
                key={entry.period_num}
                className={`p-4 rounded-2xl border transition-all ${
                  entry.is_operational_change
                    ? 'border-amber-300 bg-amber-50/40 shadow-xs'
                    : 'border-slate-200 bg-slate-50/40'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3">
                    <span className="px-3 py-1.5 rounded-xl font-extrabold text-xs bg-slate-900 text-white shrink-0">
                      P{entry.period_num}
                    </span>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900 text-sm">
                          {entry.active_subject}
                        </span>
                        {entry.is_operational_change ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                            Operational Substitution Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                            Regular Master Schedule
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-2">
                        <span>
                          Instructor: <strong className="text-slate-800">{entry.active_faculty}</strong>
                        </span>
                        <span className="text-slate-300">&bull;</span>
                        <span className="font-mono text-slate-500">Room: {entry.room_no}</span>
                      </div>

                      {/* Substitution details if modified */}
                      {entry.is_operational_change && (
                        <div className="mt-2 pt-2 border-t border-amber-200/60 text-xs text-amber-900">
                          <span className="font-bold">Original:</span> {entry.master_subject} (Scheduled: {entry.master_faculty}) &bull;{' '}
                          <span className="font-bold">Reason:</span> <em>"{entry.reason}"</em>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Admin Undo Button */}
                  {user?.role === 'Admin' && entry.is_operational_change && entry.substitution_id && (
                    <button
                      type="button"
                      onClick={() => handleUndoSubstitution(entry.substitution_id!)}
                      className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
                      title="Undo substitution and restore original master timetable schedule"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Revert / Restore</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
