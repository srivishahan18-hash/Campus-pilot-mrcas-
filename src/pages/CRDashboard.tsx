import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  AlertTriangle,
  Award,
  PlusCircle,
  ArrowRight,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { EmergencyAlert } from '../types/index';

export const CRDashboard: React.FC = () => {
  const { user, sharedDate } = useAuth();
  const [myAlerts, setMyAlerts] = useState<EmergencyAlert[]>([]);
  const [identities, setIdentities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCRData() {
      try {
        setLoading(true);
        const [alertsRes, idRes] = await Promise.all([
          api.getAlerts(),
          api.getTimetableIdentities(),
        ]);
        setMyAlerts(alertsRes.alerts || []);
        setIdentities(idRes.identities || []);
      } catch (err) {
        console.error('Failed to load CR data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadCRData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                Class Representative (CR) Portal
              </span>
              <span className="text-xs font-semibold text-slate-500">Odd Semester 2026</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Hello, {user?.full_name}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Representing student concerns, monitoring academic timetables, and reporting classroom maintenance incidents.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/emergency-alerts"
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Raise Classroom Alert</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Grid of Key Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/master-timetables"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-indigo-300 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Master Timetables</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">All 5 Classes</div>
          <div className="text-xs text-indigo-600 font-semibold mt-1 flex items-center gap-1">
            <span>Explore full weekly grids</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </Link>

        <Link
          to="/operational-timetable"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-indigo-300 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Today's Schedule</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            D.O. {sharedDate?.dayOrder || 6}
          </div>
          <div className="text-xs text-blue-600 font-semibold mt-1 flex items-center gap-1">
            <span>View live operational changes</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </Link>

        <Link
          to="/emergency-alerts"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-rose-300 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Classroom Alerts</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {myAlerts.length} Total
          </div>
          <div className="text-xs text-rose-600 font-semibold mt-1 flex items-center gap-1">
            <span>Monitor incident status</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </Link>

        <Link
          to="/exam-timetable"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Model Examinations</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">Odd Sem '26</div>
          <div className="text-xs text-emerald-600 font-semibold mt-1 flex items-center gap-1">
            <span>Official exam schedule</span>
            <ArrowRight className="w-3 h-3" />
          </div>
        </Link>
      </div>

      {/* Emergency Alerts Tracking */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <h2 className="font-extrabold text-slate-900 text-lg">Classroom Emergency Reports</h2>
          </div>
          <Link to="/emergency-alerts" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
            View Thread History
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading alerts...</div>
        ) : myAlerts.length === 0 ? (
          <div className="py-8 text-center">
            <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No active incidents</p>
            <p className="text-xs text-slate-400 mt-0.5">Use the 'Raise Classroom Alert' button if equipment or maintenance issues arise.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {myAlerts.map((alert) => (
              <div key={alert.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      alert.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' :
                      alert.status === 'In Progress' ? 'bg-blue-100 text-blue-800' :
                      'bg-rose-100 text-rose-800'
                    }`}>
                      {alert.status}
                    </span>
                    <span className="font-bold text-sm text-slate-900">{alert.title}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Room: <span className="font-semibold">{alert.room_no}</span> &bull; Program: {alert.class_name} &bull; Created: {alert.created_at}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 italic">
                    "{alert.message}"
                  </p>
                </div>

                <Link
                  to={`/emergency-alerts?id=${alert.id}`}
                  className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors text-center whitespace-nowrap"
                >
                  View Discussion ({alert.reply_count || 0})
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
