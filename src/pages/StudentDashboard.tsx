import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Award,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  CheckCircle,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { TimetableIdentity } from '../types/index';

export const StudentDashboard: React.FC = () => {
  const { user, sharedDate } = useAuth();
  const [identities, setIdentities] = useState<TimetableIdentity[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStudentData() {
      try {
        setLoading(true);
        const [idRes, examsRes] = await Promise.all([
          api.getTimetableIdentities(),
          api.getExams(),
        ]);
        setIdentities(idRes.identities || []);
        setUpcomingExams(examsRes.exams || []);
      } catch (err) {
        console.error('Failed to load student dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStudentData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Student Academic Portal
              </span>
              <span className="text-xs font-semibold text-slate-500">Odd Semester 2026</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Welcome, {user?.full_name}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Official academic timetable reference for Manikam Ramaswami College of Arts & Science.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/master-timetables"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all"
            >
              <Calendar className="w-4 h-4" />
              <span>View All 5 Timetables</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Date & Today's Schedule Card */}
      <div className="bg-gradient-to-r from-indigo-900 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              Today's Session Status
            </div>
            <div className="text-3xl sm:text-4xl font-black mt-1">
              {sharedDate?.isHoliday ? (
                <span className="text-rose-300">Holiday ({sharedDate.eventName})</span>
              ) : (
                <span>Day Order {sharedDate?.dayOrder || 6} &bull; Day {sharedDate?.dayCount || 93}</span>
              )}
            </div>
            <p className="text-xs text-indigo-200 mt-2 font-medium">
              {sharedDate?.currentDate} ({sharedDate?.dayName}) &bull; {sharedDate?.eventName || 'Instructional Day'}
            </p>
          </div>

          <Link
            to="/operational-timetable"
            className="px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold backdrop-blur-md border border-white/20 transition-all flex items-center gap-2 self-start sm:self-auto cursor-pointer"
          >
            <Clock className="w-4 h-4 text-indigo-300" />
            <span>Check Today's Operational Substitutions</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Five Timetable Identities (Accessible to All Students) */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div>
            <h2 className="font-extrabold text-slate-900 text-lg">
              Official Master Timetables (All 5 Identities)
            </h2>
            <p className="text-xs text-slate-500">
              Per college policy, students can freely inspect all five department timetables.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {identities.map((item) => (
            <Link
              key={item.key}
              to={`/master-timetables?key=${item.key}`}
              className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-400 hover:shadow-lg transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-500 font-mono">
                    {item.class_code}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    item.has_source_data ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {item.has_source_data ? 'Active Master' : 'Data Pending'}
                  </span>
                </div>

                <div className="font-extrabold text-slate-900 text-base group-hover:text-indigo-600 transition-colors">
                  {item.name}
                </div>

                <div className="text-xs text-slate-600 mt-2 flex items-center gap-2">
                  <span className="font-semibold text-slate-700">Room:</span>
                  <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                    {item.room_no}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 mt-2 italic">
                  {item.status_message}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs font-bold text-indigo-600">
                <span>View Full 6-Period Grid</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Upcoming Model Examinations */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-indigo-600" />
            <h2 className="font-extrabold text-slate-900 text-lg">Upcoming Model Examinations</h2>
          </div>
          <Link to="/exam-timetable" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
            View Full Exam Schedule
          </Link>
        </div>

        {upcomingExams.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No upcoming examination sessions scheduled.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingExams.slice(0, 3).map((exam) => (
              <div key={exam.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-indigo-900">{exam.exam_name}</span>
                  <span className="font-mono text-[10px] text-slate-500">{exam.exam_date}</span>
                </div>
                <div className="font-extrabold text-slate-900 text-sm mt-1">{exam.subject_code}</div>
                <div className="text-slate-600 mt-1">
                  Time: {exam.start_time} - {exam.end_time} &bull; Room: <span className="font-semibold">{exam.room_no}</span>
                </div>
                {exam.instructions && (
                  <div className="text-slate-400 mt-1 italic line-clamp-1">
                    "{exam.instructions}"
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
