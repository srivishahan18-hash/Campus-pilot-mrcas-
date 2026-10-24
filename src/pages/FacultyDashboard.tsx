import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Calendar,
  Clock,
  FilePlus,
  Bell,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export const FacultyDashboard: React.FC = () => {
  const { user, sharedDate } = useAuth();
  const [scheduleData, setScheduleData] = useState<any>(null);
  const [myLeaves, setMyLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadFacultyData() {
      if (!user?.faculty_id) return;
      try {
        setLoading(true);
        const [schedRes, leavesRes] = await Promise.all([
          api.getFacultySchedule(user.faculty_id),
          api.getLeaves(),
        ]);
        setScheduleData(schedRes);
        setMyLeaves(leavesRes.leaves || []);
      } catch (err) {
        console.error('Failed to load faculty schedule:', err);
      } finally {
        setLoading(false);
      }
    }
    loadFacultyData();
  }, [user]);

  // Group schedule entries by Day Order (1 to 6)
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

  const activeTodayDO = sharedDate?.dayOrder || 6;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                Faculty Portal
              </span>
              <span className="text-xs font-semibold text-slate-500">Academic Year 2026-27</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Welcome, {user?.full_name}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {scheduleData?.faculty?.department || 'Department of Computer Science'} &bull; Code: {scheduleData?.faculty?.code}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/leave-request"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all"
            >
              <FilePlus className="w-4 h-4" />
              <span>Apply for Leave</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Scheduled Teaching Load</span>
            <CalendarCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {scheduleData?.totalScheduledPeriods || 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Weekly periods across Odd Semester
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Active Operational Substitutions</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {scheduleData?.operationalSubstitutions?.length || 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Approved substitute classes assigned to you
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Today's Day Order</span>
            <Calendar className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            D.O. {activeTodayDO}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {scheduleByDayOrder[activeTodayDO]?.length || 0} teaching sessions today
          </div>
        </div>
      </div>

      {/* Today's Teaching Schedule Spotlight */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600" />
            <h2 className="font-extrabold text-slate-900 text-lg">
              Today's Classes (D.O. {activeTodayDO})
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
              {sharedDate?.currentDate}
            </span>
          </div>
          <Link to="/my-schedule" className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
            <span>Full 6-Day Schedule</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading schedule...</div>
        ) : scheduleByDayOrder[activeTodayDO]?.length === 0 ? (
          <div className="py-8 text-center">
            <CalendarCheck className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No scheduled classes for today</p>
            <p className="text-xs text-slate-400 mt-0.5">Free from instructional periods on D.O. {activeTodayDO}.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {scheduleByDayOrder[activeTodayDO]?.map((slot: any) => (
              <div
                key={slot.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-indigo-600 text-white">
                    Period {slot.period_num}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 font-mono">
                    Room {slot.room_no}
                  </span>
                </div>
                <div className="font-extrabold text-slate-900 text-base">{slot.subject_code}</div>
                <div className="text-xs text-slate-600 mt-0.5">{slot.class_name}</div>
                {slot.is_lab === 1 && (
                  <span className="inline-block mt-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    Laboratory Session
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Two Column Layout: Operational Substitutions Assigned & Leave Request History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Operational Substitutions Assigned to Faculty */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>Assigned Substitutions</span>
            </h3>
          </div>

          {scheduleData?.operationalSubstitutions?.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              No operational substitutions assigned to you currently.
            </p>
          ) : (
            <div className="space-y-3">
              {scheduleData?.operationalSubstitutions?.map((sub: any) => (
                <div key={sub.id} className="p-3.5 rounded-2xl border border-blue-200 bg-blue-50/40 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-blue-900">
                      {sub.class_name} &bull; Period {sub.period_num}
                    </span>
                    <span className="font-mono text-[11px] text-blue-700 font-semibold">{sub.date}</span>
                  </div>
                  <div className="text-slate-700">
                    Subject: <span className="font-bold">{sub.subject_code}</span> (Room {sub.room_no})
                  </div>
                  <div className="text-slate-500 mt-1 italic">
                    Substituting for {sub.original_faculty_name || 'Absent Faculty'} &bull; Reason: {sub.reason}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Leave Requests Status */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <FilePlus className="w-4 h-4 text-indigo-600" />
              <span>My Leave Requests</span>
            </h3>
            <Link to="/leave-request" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
              New Request
            </Link>
          </div>

          {myLeaves.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              No leave requests submitted this semester.
            </p>
          ) : (
            <div className="space-y-3">
              {myLeaves.slice(0, 3).map((leave: any) => (
                <div key={leave.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-900">{leave.leave_date} (D.O. {leave.day_order})</span>
                    <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                      leave.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                      leave.status === 'Rejected' ? 'bg-rose-100 text-rose-800' :
                      'bg-amber-100 text-amber-800'
                    }`}>
                      {leave.status}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    Type: <span className="font-semibold">{leave.leave_type}</span> {leave.period_num ? `(Period ${leave.period_num})` : '(Full Day)'}
                  </div>
                  <div className="text-slate-500 mt-0.5 italic">
                    "{leave.reason}"
                  </div>
                  {leave.review_comment && (
                    <div className="mt-1 pt-1 border-t border-slate-200 text-slate-700 font-medium">
                      Admin comment: {leave.review_comment}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
