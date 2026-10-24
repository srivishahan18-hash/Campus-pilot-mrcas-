import React, { useEffect, useState } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  Calendar,
  Clock,
  ShieldCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Faculty, TimetableIdentity } from '../types/index';

export const CombinedClasses: React.FC = () => {
  const { user } = useAuth();
  const [combinedList, setCombinedList] = useState<any[]>([]);
  const [identities, setIdentities] = useState<TimetableIdentity[]>([]);
  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Modal
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [facultyId, setFacultyId] = useState<number>(1);
  const [roomNo, setRoomNo] = useState('');
  const [dayOrder, setDayOrder] = useState<number>(1);
  const [periodNum, setPeriodNum] = useState<number>(1);
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>(['dsa_1', 'dsa_2']);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [combRes, idRes, facRes] = await Promise.all([
        api.getCombinedClasses(),
        api.getTimetableIdentities(),
        api.getFacultyList(),
      ]);
      setCombinedList(combRes.combinedClasses || []);
      setIdentities(idRes.identities || []);
      setFacultyList(facRes.faculty || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleProgram = (key: string) => {
    if (selectedPrograms.includes(key)) {
      if (selectedPrograms.length > 2) {
        setSelectedPrograms(selectedPrograms.filter((k) => k !== key));
      }
    } else {
      setSelectedPrograms([...selectedPrograms, key]);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    try {
      await api.createCombinedClass({
        title,
        subject_code: subjectCode,
        faculty_id: facultyId,
        room_no: roomNo,
        day_order: dayOrder,
        period_num: periodNum,
        participating_programs: selectedPrograms,
        notes,
      });

      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create combined class.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Deactivate this combined class?')) return;
    try {
      await api.deleteCombinedClass(id);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to remove');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Shared Academic Instruction
            </span>
            <span className="text-xs font-semibold text-slate-500">Zero Workload Double-Count</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Combined Classes Management
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Configure joint courses shared across multiple academic years. System validates timetable conflicts for all participating cohorts.
          </p>
        </div>

        {user?.role === 'Admin' && (
          <button
            type="button"
            onClick={() => {
              setTitle('');
              setSubjectCode('T&P');
              setRoomNo('Seminar Hall 1');
              setErrorMsg(null);
              setShowModal(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Combined Class</span>
          </button>
        )}
      </div>

      {/* List of Combined Classes */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <span>Active Combined Courses ({combinedList.length})</span>
          </h2>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading combined classes...</div>
        ) : combinedList.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">No combined classes registered.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {combinedList.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="px-2 py-0.5 rounded font-extrabold text-xs bg-indigo-600 text-white">
                      D.O. {item.day_order} &bull; Period {item.period_num}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      Room {item.room_no}
                    </span>
                  </div>

                  <h3 className="font-extrabold text-slate-900 text-base mt-2">
                    {item.title}
                  </h3>
                  <div className="text-xs font-semibold text-indigo-700 mt-0.5">
                    Subject: {item.subject_code} &bull; Faculty: {item.faculty_name} ({item.faculty_code})
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-200/60">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Participating Cohorts:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {item.participatingProgramNames?.map((name: string, idx: number) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold">
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>

                  {item.notes && (
                    <p className="text-[11px] text-slate-500 mt-2 italic">
                      "{item.notes}"
                    </p>
                  )}
                </div>

                {user?.role === 'Admin' && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="text-xs font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Combined Class</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal for Creating Combined Class */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                <span>Create Combined Academic Class</span>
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

            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Session Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Common Placement Training Session"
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
                    placeholder="e.g. T&P, VAC 1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Room / Venue</label>
                  <input
                    type="text"
                    required
                    value={roomNo}
                    onChange={(e) => setRoomNo(e.target.value)}
                    placeholder="e.g. Seminar Hall 1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Assigned Faculty Member</label>
                <select
                  value={facultyId}
                  onChange={(e) => setFacultyId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {facultyList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Day Order</label>
                  <select
                    value={dayOrder}
                    onChange={(e) => setDayOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((doNum) => (
                      <option key={doNum} value={doNum}>
                        Day Order {doNum}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Period (P1 - P6)</label>
                  <select
                    value={periodNum}
                    onChange={(e) => setPeriodNum(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((pNum) => (
                      <option key={pNum} value={pNum}>
                        Period {pNum}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Participating Cohorts Checkboxes */}
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1.5">
                  Participating Cohorts (Select at least 2)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {identities.map((id) => {
                    const isChecked = selectedPrograms.includes(id.key);
                    return (
                      <label
                        key={id.key}
                        className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                          isChecked
                            ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 font-bold'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleProgram(id.key)}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="truncate">{id.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional details..."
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
                  Save & Validate Conflicts
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
