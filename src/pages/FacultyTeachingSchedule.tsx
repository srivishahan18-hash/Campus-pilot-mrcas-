import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarCheck,
  Calendar,
  Clock,
  Printer,
  Shield,
  Layers,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Faculty } from '../types/index';

export const FacultyTeachingSchedule: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedFacultyId = searchParams.get('id') || (user?.faculty_id ? user.faculty_id.toString() : '1');

  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [scheduleData, setScheduleData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Load faculty list for admin selector
  useEffect(() => {
    async function loadFacultyList() {
      try {
        const res = await api.getFacultyList();
        setFacultyList(res.faculty || []);
      } catch (e) {
        console.error(e);
      }
    }
    loadFacultyList();
  }, []);

  // Load schedule for target faculty
  useEffect(() => {
    async function loadSchedule() {
      try {
        setLoading(true);
        const res = await api.getFacultySchedule(Number(selectedFacultyId));
        setScheduleData(res);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadSchedule();
  }, [selectedFacultyId]);

  // Group by Day Order strictly (1 to 6)
  const scheduleByDayOrder = React.useMemo(() => {
    if (!scheduleData?.schedule) return {};
    const map: Record<number, any[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const item of scheduleData.schedule) {
      if (map[item.day_order]) {
        map[item.day_order].push(item);
      }
    }
    return map;
  }, [scheduleData]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Teaching Schedule Reference
            </span>
            <span className="text-xs font-semibold text-slate-500">6 Day Orders &bull; Verified Timetable Join</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {scheduleData?.faculty?.name || 'Faculty Teaching Schedule'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {scheduleData?.faculty?.department} &bull; Code: {scheduleData?.faculty?.code} &bull; Total Scheduled Periods: {scheduleData?.totalScheduledPeriods || 0}
          </p>
        </div>

        <div className="flex items-center gap-2 no-print">
          {user?.role === 'Admin' && (
            <select
              value={selectedFacultyId}
              onChange={(e) => setSearchParams({ id: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium bg-white"
            >
              {facultyList.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.code})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Schedule</span>
          </button>
        </div>
      </div>

      {/* 6-Day Order Cards */}
      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">Loading teaching schedule...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((doNum) => {
            const periods = scheduleByDayOrder[doNum] || [];
            return (
              <div
                key={doNum}
                className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                    <span className="font-extrabold text-slate-900 text-sm">Day Order {doNum}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                      {periods.length} {periods.length === 1 ? 'Period' : 'Periods'}
                    </span>
                  </div>

                  {periods.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 italic">
                      No teaching sessions scheduled on D.O. {doNum}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {periods.map((slot: any) => (
                        <div
                          key={slot.id}
                          className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white transition-all text-xs"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-bold text-[10px]">
                              Period {slot.period_num}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 font-semibold">
                              Room {slot.room_no}
                            </span>
                          </div>
                          <div className="font-extrabold text-slate-900 text-sm">{slot.subject_code}</div>
                          <div className="text-slate-500 text-[11px] mt-0.5">{slot.class_name}</div>
                          {slot.is_lab === 1 && (
                            <span className="inline-block mt-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-100 text-indigo-800">
                              Lab Session
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
