import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle,
  AlertCircle,
  Filter,
  FileText,
  Search,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CalendarDay } from '../types/index';

export const AcademicCalendar: React.FC = () => {
  const { sharedDate } = useAuth();
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
  const [workingSaturdays, setWorkingSaturdays] = useState<CalendarDay[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>('All');
  const [filterType, setFilterType] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCalendar() {
      try {
        setLoading(true);
        const [calRes, satRes] = await Promise.all([
          api.getCalendar(),
          api.getWorkingSaturdays(),
        ]);
        setCalendarDays(calRes.calendar || []);
        setWorkingSaturdays(satRes.workingSaturdays || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadCalendar();
  }, []);

  const filteredDays = calendarDays.filter((d) => {
    // Month filter
    if (selectedMonth !== 'All' && !d.calendar_date.startsWith(selectedMonth)) {
      return false;
    }
    // Type filter
    if (filterType === 'Holidays' && d.is_holiday !== 1) return false;
    if (filterType === 'WorkingSaturdays' && d.is_working_saturday !== 1) return false;
    if (filterType === 'Exams' && !(d.event_name && d.event_name.toLowerCase().includes('exam'))) return false;

    // Search
    if (search) {
      const q = search.toLowerCase();
      const matchEvent = d.event_name?.toLowerCase().includes(q);
      const matchDate = d.calendar_date.includes(q);
      const matchDay = d.day_name.toLowerCase().includes(q);
      if (!matchEvent && !matchDate && !matchDay) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Official Academic Source of Truth
            </span>
            <span className="text-xs font-semibold text-slate-500">Odd Semester 2026 (June - Nov 2026)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Academic Calendar 2026
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Transcribed directly from the official MRCAS Odd Semester 2026 Calendar PDF. Covers 123 instructional days, Day Orders 1 to 6, holidays, and confirmed working Saturdays.
          </p>
        </div>

        <a
          href="/assets/aistudio/Academic_Calendar-_2026_4066dab7.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors self-start md:self-auto cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          <span>View Source PDF</span>
        </a>
      </div>

      {/* Verified Working Saturdays Highlight Card */}
      <div className="bg-amber-50/60 border border-amber-200 rounded-3xl p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-amber-700" />
            <h2 className="font-extrabold text-amber-950 text-sm">
              Confirmed Working Saturdays ({workingSaturdays.length})
            </h2>
          </div>
          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
            Only Officially Documented Dates
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          {workingSaturdays.map((sat) => (
            <div
              key={sat.id}
              className="p-2.5 rounded-xl bg-white border border-amber-200 text-slate-800 flex flex-col justify-between"
            >
              <div className="font-bold text-indigo-900">{sat.calendar_date}</div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                Day {sat.day_count} &bull; {sat.event_name ? sat.event_name.replace('Working Day - ', '') : 'Working Day'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Filter Month</label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-medium bg-white"
              >
                <option value="All">All Months (June - Nov)</option>
                <option value="2026-06">June 2026</option>
                <option value="2026-07">July 2026</option>
                <option value="2026-08">August 2026</option>
                <option value="2026-09">September 2026</option>
                <option value="2026-10">October 2026</option>
                <option value="2026-11">November 2026</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Event Category</label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-medium bg-white"
              >
                <option value="All">All Days</option>
                <option value="Holidays">Official Holidays Only</option>
                <option value="WorkingSaturdays">Working Saturdays Only</option>
                <option value="Exams">Internal & Model Exams</option>
              </select>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search events, holidays..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>
        </div>

        {/* Days Table */}
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading academic calendar...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 font-bold">Date</th>
                  <th className="py-3 px-4 font-bold">Day</th>
                  <th className="py-3 px-4 font-bold text-center">Day Order</th>
                  <th className="py-3 px-4 font-bold">Academic Event / Holiday Description</th>
                  <th className="py-3 px-4 font-bold text-center">Day Count</th>
                  <th className="py-3 px-4 font-bold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDays.map((d) => {
                  const isCurrent = sharedDate?.currentDate === d.calendar_date;
                  return (
                    <tr
                      key={d.id}
                      className={`transition-colors ${
                        isCurrent
                          ? 'bg-indigo-50/80 font-semibold'
                          : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        <div className="flex items-center gap-1.5">
                          {isCurrent && <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>}
                          <span>{d.calendar_date}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{d.day_name}</td>
                      <td className="py-3 px-4 text-center">
                        {d.day_order ? (
                          <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white font-extrabold text-[10px]">
                            D.O. {d.day_order}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {d.event_name ? (
                          <span className={d.is_holiday ? 'text-rose-700 font-bold' : 'font-medium'}>
                            {d.event_name}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Regular Academic Instruction</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-slate-500">
                        {d.day_count ? `Day ${d.day_count}` : '-'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {d.is_holiday ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                            Holiday
                          </span>
                        ) : d.is_working_saturday ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                            Working Sat
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Working Day
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
