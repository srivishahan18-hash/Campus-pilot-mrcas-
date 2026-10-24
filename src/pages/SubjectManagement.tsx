import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Plus,
  Network,
  CheckCircle,
  X,
  Search,
} from 'lucide-react';
import { api } from '../services/api';

export const SubjectManagement: React.FC = () => {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [compatibilities, setCompatibilities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Subject Modal
  const [showSubModal, setShowSubModal] = useState(false);
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subDept, setSubDept] = useState('Department of Computer Science');
  const [isLab, setIsLab] = useState(false);

  // Add Compatibility Modal
  const [showCompModal, setShowCompModal] = useState(false);
  const [compA, setCompA] = useState('');
  const [compB, setCompB] = useState('');
  const [compType, setCompType] = useState('Direct');
  const [compNotes, setCompNotes] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [subRes, compRes] = await Promise.all([
        api.getSubjects(),
        api.getSubjectCompatibility(),
      ]);
      setSubjects(subRes.subjects || []);
      setCompatibilities(compRes.compatibilities || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.addSubject({
        code: subCode,
        name: subName,
        department: subDept,
        is_lab: isLab,
      });
      setShowSubModal(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to add subject');
    }
  };

  const handleAddCompatibility = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.addSubjectCompatibility({
        subject_a: compA,
        subject_b: compB,
        compatibility_type: compType,
        notes: compNotes,
      });
      setShowCompModal(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to add compatibility rule');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Curriculum & Substitution Mapping
            </span>
            <span className="text-xs font-semibold text-slate-500">{subjects.length} Subjects</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Subjects & Compatibility Rules
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Preserve exact abbreviations from official source documents and configure verified relationships for Intelligent Substitution ranking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSubCode('');
              setSubName('');
              setShowSubModal(true);
            }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Subject</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCompA(subjects[0]?.code || 'Python');
              setCompB(subjects[1]?.code || 'Python Lab');
              setCompNotes('');
              setShowCompModal(true);
            }}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Network className="w-4 h-4" />
            <span>Add Compatibility Rule</span>
          </button>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subjects List */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>Official Subjects Directory</span>
            </h2>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading subjects...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3 font-bold">Code</th>
                    <th className="py-2.5 px-3 font-bold">Official Name</th>
                    <th className="py-2.5 px-3 font-bold">Department</th>
                    <th className="py-2.5 px-3 font-bold">Assigned Faculty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((s) => (
                    <tr key={s.code} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                        {s.code}
                        {s.is_lab === 1 && (
                          <span className="ml-1.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-50 text-indigo-700">
                            Lab
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{s.name}</td>
                      <td className="py-2.5 px-3 text-slate-500">{s.department}</td>
                      <td className="py-2.5 px-3 text-slate-600 truncate max-w-xs" title={s.assigned_faculty}>
                        {s.assigned_faculty || 'General Pool'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Compatibility Rules List */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <Network className="w-4 h-4 text-indigo-600" />
              <span>Substitution Rules ({compatibilities.length})</span>
            </h2>
          </div>

          <p className="text-xs text-slate-500">
            Defines which faculty specializations can cover related courses without guessing.
          </p>

          <div className="space-y-2.5">
            {compatibilities.map((c) => (
              <div key={c.id} className="p-3 rounded-2xl border border-slate-200 bg-slate-50/50 text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">
                    {c.subject_a} &harr; {c.subject_b}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    c.compatibility_type === 'Direct' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                  }`}>
                    {c.compatibility_type} Match
                  </span>
                </div>
                {c.notes && (
                  <p className="text-[11px] text-slate-500 italic mt-0.5">
                    "{c.notes}"
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add Subject Modal */}
      {showSubModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base">Add Subject</h3>
              <button onClick={() => setShowSubModal(false)} className="text-slate-400 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubject} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Subject Code / Abbreviation</label>
                <input
                  type="text"
                  required
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  placeholder="e.g. DPV or Python"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="e.g. Data Processing and Visualization"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Department</label>
                <input
                  type="text"
                  required
                  value={subDept}
                  onChange={(e) => setSubDept(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isLab}
                  onChange={(e) => setIsLab(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-bold text-slate-800">This is a laboratory practical course</span>
              </label>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSubModal(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 cursor-pointer"
                >
                  Add Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Compatibility Modal */}
      {showCompModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base">Define Subject Compatibility</h3>
              <button onClick={() => setShowCompModal(false)} className="text-slate-400 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCompatibility} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Subject A</label>
                  <select
                    value={compA}
                    onChange={(e) => setCompA(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Subject B</label>
                  <select
                    value={compB}
                    onChange={(e) => setCompB(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Compatibility Type</label>
                <select
                  value={compType}
                  onChange={(e) => setCompType(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="Direct">Direct Match (Priority 1)</option>
                  <option value="Related">Related Match (Priority 1)</option>
                  <option value="General_CS">General CS Allied (Priority 2)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Explanation / Notes</label>
                <input
                  type="text"
                  value={compNotes}
                  onChange={(e) => setCompNotes(e.target.value)}
                  placeholder="e.g. Direct theory and lab correlation"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCompModal(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 cursor-pointer"
                >
                  Save Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
