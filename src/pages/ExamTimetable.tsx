import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Clock,
  Plus,
  Trash2,
  X,
  FileText,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { TimetableIdentity } from '../types/index';

export const ExamTimetable: React.FC = () => {
  const { user } = useAuth();
  const [exams, setExams] = useState<any[]>([]);
  const [identities, setIdentities] = useState<TimetableIdentity[]>([]);
  const [filterKey, setFilterKey] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  // Add Exam Modal
  const [showModal, setShowModal] = useState(false);
  const [programKey, setProgramKey] = useState('dsa_3');
  const [examName, setExamName] = useState('I Model Examination');
  const [subjectCode, setSubjectCode] = useState('');
  const [examDate, setExamDate] = useState('2026-09-22');
  const [startTime, setStartTime] = useState('10:00 AM');
  const [endTime, setEndTime] = useState('01:00 PM');
  const [roomNo, setRoomNo] = useState('NLH09A');
  const [instructions, setInstructions] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadExams = async () => {
    try {
      setLoading(true);
      const [exRes, idRes] = await Promise.all([
        api.getExams(filterKey === 'All' ? undefined : filterKey),
        api.getTimetableIdentities(),
      ]);
      setExams(exRes.exams || []);
      setIdentities(idRes.identities || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExams();
  }, [filterKey]);

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await api.addExam({
        program_year_key: programKey,
        exam_name: examName,
        subject_code: subjectCode,
        exam_date: examDate,
        start_time: startTime,
        end_time: endTime,
        room_no: roomNo,
        instructions,
      });

      setShowModal(false);
      await loadExams();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error adding exam schedule');
    }
  };

  const handleDeleteExam = async (id: number) => {
    if (!confirm('Delete this examination schedule?')) return;
    try {
      await api.deleteExam(id);
      await loadExams();
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to delete exam schedule');
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
              Examination Schedules
            </span>
            <span className="text-xs font-semibold text-slate-500">Odd Semester 2026 Model Exams</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Examination Timetable
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Official model and semester examination sessions scheduled for DSA and M.Sc. cohorts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={filterKey}
            onChange={(e) => setFilterKey(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium bg-white"
          >
            <option value="All">All Cohorts</option>
            {identities.map((id) => (
              <option key={id.key} value={id.key}>
                {id.name}
              </option>
            ))}
          </select>

          {user?.role === 'Admin' && (
            <button
              type="button"
              onClick={() => {
                setSubjectCode('');
                setInstructions('Bring college ID card and hall ticket.');
                setErrorMsg(null);
                setShowModal(true);
              }}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule Exam</span>
            </button>
          )}
        </div>
      </div>

      {/* Exam Grid */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading exam timetable...</div>
        ) : exams.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">No examination sessions found.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {exams.map((ex) => (
              <div
                key={ex.id}
                className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-extrabold text-xs text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                      {ex.exam_name}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-800">
                      {ex.exam_date}
                    </span>
                  </div>

                  <div className="font-black text-slate-900 text-lg mt-1">
                    {ex.subject_code}
                  </div>
                  {ex.subject_name && (
                    <div className="text-xs text-slate-500 font-medium">{ex.subject_name}</div>
                  )}

                  <div className="mt-3 pt-3 border-t border-slate-200/60 text-xs space-y-1 text-slate-600">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{ex.start_time} - {ex.end_time}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-700">Venue:</span>
                      <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                        {ex.room_no}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Cohort: <span className="font-semibold">{ex.class_name}</span>
                    </div>
                  </div>

                  {ex.instructions && (
                    <p className="mt-3 text-[11px] text-slate-500 italic bg-white p-2.5 rounded-xl border border-slate-200">
                      "{ex.instructions}"
                    </p>
                  )}
                </div>

                {user?.role === 'Admin' && (
                  <div className="mt-4 pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDeleteExam(ex.id)}
                      className="text-xs font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Admin Add Exam Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Award className="w-4 h-4 text-indigo-600" />
                <span>Schedule Examination</span>
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="my-3 p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleAddExam} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Target Cohort</label>
                <select
                  value={programKey}
                  onChange={(e) => setProgramKey(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {identities.map((id) => (
                    <option key={id.key} value={id.key}>
                      {id.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Examination Title</label>
                <input
                  type="text"
                  required
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Subject Code</label>
                  <input
                    type="text"
                    required
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                    placeholder="e.g. DPV, Python"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Start Time</label>
                  <input
                    type="text"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">End Time</label>
                  <input
                    type="text"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Examination Hall / Room</label>
                <input
                  type="text"
                  required
                  value={roomNo}
                  onChange={(e) => setRoomNo(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Candidate Instructions</label>
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 cursor-pointer"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
