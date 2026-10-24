import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  AlertTriangle,
  FileCheck2,
  Sparkles,
  Users,
  Clock,
  ArrowRight,
  TrendingUp,
  CheckCircle,
  XCircle,
  Shield,
  Layers,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { LeaveRequest, EmergencyAlert } from '../types/index';

export const AdminDashboard: React.FC = () => {
  const { sharedDate } = useAuth();
  const [pendingLeaves, setPendingLeaves] = useState<LeaveRequest[]>([]);
  const [activeAlerts, setActiveAlerts] = useState<EmergencyAlert[]>([]);
  const [workloadOverview, setWorkloadOverview] = useState<any[]>([]);
  const [substitutionsToday, setSubstitutionsToday] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [leavesRes, alertsRes, workloadRes, subHistRes] = await Promise.all([
          api.getLeaves(),
          api.getAlerts(),
          api.getFacultyWorkloadOverview(),
          api.getSubstitutionHistory(),
        ]);

        setPendingLeaves(leavesRes.leaves.filter((l) => l.status === 'Pending'));
        setActiveAlerts(alertsRes.alerts.filter((a) => a.status !== 'Resolved'));
        setWorkloadOverview(workloadRes.reports || []);
        
        // Filter substitutions for current date if available
        const curDate = sharedDate?.currentDate || '2026-10-22';
        setSubstitutionsToday(subHistRes.history.filter((s: any) => s.date === curDate && s.status === 'Approved'));
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [sharedDate]);

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                Daily Operations Center
              </span>
              <span className="text-xs font-semibold text-slate-500">Odd Semester 2026</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Administrative Control Hub
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
              Monitor faculty absences, execute explainable substitution rankings, review classroom alerts, and protect permanent master timetables.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/intelligent-substitution"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>Substitution Engine</span>
            </Link>
            <Link
              to="/operational-timetable"
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-2 transition-all"
            >
              <Clock className="w-4 h-4" />
              <span>Daily Timetable</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Pending Leaves</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">{pendingLeaves.length}</div>
          <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
            {pendingLeaves.length > 0 ? (
              <span className="text-amber-600 font-semibold">Requires admin decision</span>
            ) : (
              <span className="text-emerald-600 font-semibold">All requests reviewed</span>
            )}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Emergency Alerts</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">{activeAlerts.length}</div>
          <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
            {activeAlerts.length > 0 ? (
              <span className="text-rose-600 font-semibold">{activeAlerts.length} open classroom reports</span>
            ) : (
              <span className="text-slate-400">No active incidents</span>
            )}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Substitutions Today</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">{substitutionsToday.length}</div>
          <div className="text-xs text-slate-500 mt-1">
            <span className="text-indigo-600 font-semibold">Active operational changes</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Master Timetables</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">5</div>
          <div className="text-xs text-emerald-600 font-semibold mt-1">
            100% Protected Master Baseline
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Pending Leaves & Emergency Alerts */}
        <div className="lg:col-span-2 space-y-6">
          {/* Pending Leave Requests */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-indigo-600" />
                <h2 className="font-extrabold text-slate-900 text-lg">Pending Leave Requests</h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                  {pendingLeaves.length}
                </span>
              </div>
              <Link to="/leave-approvals" className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading leave requests...</div>
            ) : pendingLeaves.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No pending leave requests</p>
                <p className="text-xs text-slate-400 mt-0.5">Faculty schedules are currently fully staffed.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingLeaves.slice(0, 3).map((leave) => (
                  <div key={leave.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{leave.faculty_name}</span>
                        <span className="text-xs text-slate-400 font-mono">({leave.faculty_code})</span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                          {leave.leave_type}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        <span className="font-semibold text-slate-700">Date:</span> {leave.leave_date} (D.O. {leave.day_order}
                        {leave.period_num ? `, Period ${leave.period_num}` : ', Full Day'})
                        &bull; <span className="text-slate-500 italic">"{leave.reason}"</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/leave-approvals?id=${leave.id}`}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Review & Substitute
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active Emergency Classroom Alerts */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h2 className="font-extrabold text-slate-900 text-lg">Active Emergency Alerts</h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                  {activeAlerts.length}
                </span>
              </div>
              <Link to="/emergency-alerts" className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
                <span>Alerts Hub</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading alerts...</div>
            ) : activeAlerts.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No active emergency alerts</p>
                <p className="text-xs text-slate-400 mt-0.5">All classrooms reporting normal operational conditions.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeAlerts.map((alert) => (
                  <div key={alert.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          alert.priority === 'Critical' ? 'bg-rose-100 text-rose-800 border border-rose-300' :
                          alert.priority === 'High' ? 'bg-orange-100 text-orange-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {alert.priority}
                        </span>
                        <span className="font-bold text-sm text-slate-900">{alert.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        <span className="font-semibold text-slate-700">Classroom:</span> {alert.room_no} ({alert.class_name}) &bull; Raised by {alert.creator_name} ({alert.creator_role})
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 italic line-clamp-1">
                        "{alert.message}"
                      </p>
                    </div>

                    <Link
                      to={`/emergency-alerts?id=${alert.id}`}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors text-center"
                    >
                      Open Thread ({alert.reply_count || 0})
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Workload Snapshot & Quick Actions */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider mb-4">
              Quick Administrative Actions
            </h3>
            <div className="space-y-2 text-xs font-bold">
              <Link
                to="/intelligent-substitution"
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>Run Substitution Analysis</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
              </Link>

              <Link
                to="/what-if-simulator"
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-purple-50 hover:bg-purple-100 text-purple-900 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-purple-600" />
                  <span>Simulate Faculty Absence</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-purple-500" />
              </Link>

              <Link
                to="/master-timetables"
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-slate-600" />
                  <span>Inspect 5 Master Timetables</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </Link>

              <Link
                to="/combined-classes"
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-slate-600" />
                  <span>Manage Combined Classes</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </Link>
            </div>
          </div>

          {/* Faculty Workload Radar */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                <span>Faculty Workload Radar</span>
              </h3>
              <Link to="/faculty-workload" className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800">
                View All
              </Link>
            </div>

            <div className="space-y-3">
              {workloadOverview.slice(0, 5).map((f) => (
                <div key={f.id} className="text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-800 truncate max-w-[150px]">{f.name}</span>
                    <span className={`font-mono font-bold ${
                      f.isOverloaded ? 'text-rose-600' : 'text-slate-600'
                    }`}>
                      {f.totalPeriods} / {f.max_weekly_periods || 20} hrs
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        f.isOverloaded
                          ? 'bg-rose-500'
                          : f.utilizationPercentage >= 80
                          ? 'bg-amber-500'
                          : 'bg-indigo-600'
                      }`}
                      style={{ width: `${Math.min(f.utilizationPercentage, 100)}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
