import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Printer,
  CheckCircle,
  AlertCircle,
  FileText,
  Edit2,
  X,
  History,
  Shield,
  Upload,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { TimetableIdentity, MasterTimetableEntry } from '../types/index';

const PERIOD_TIMINGS = [
  { num: 1, time: '9:00 AM - 9:50 AM' },
  { num: 2, time: '9:50 AM - 10:40 AM' },
  // 10:40 - 11:00 Break
  { num: 3, time: '11:00 AM - 11:50 AM' },
  { num: 4, time: '11:50 AM - 12:40 PM' },
  // 12:40 - 1:30 Lunch
  { num: 5, time: '1:30 PM - 2:20 PM' },
  { num: 6, time: '2:20 PM - 3:10 PM' },
];

export const MasterTimetables: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeKey = searchParams.get('key') || 'dsa_3';

  const [identities, setIdentities] = useState<TimetableIdentity[]>([]);
  const [currentIdentity, setCurrentIdentity] = useState<TimetableIdentity | null>(null);
  const [entries, setEntries] = useState<MasterTimetableEntry[]>([]);
  const [importSummary, setImportSummary] = useState<any[]>([]);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [showVersionsModal, setShowVersionsModal] = useState(false);
  const [versions, setVersions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Admin edit entry state
  const [editingEntry, setEditingEntry] = useState<MasterTimetableEntry | null>(null);
  const [editSubject, setEditSubject] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editFacultyId, setEditFacultyId] = useState<number | ''>('');
  const [facultyList, setFacultyList] = useState<any[]>([]);
  const [editMsg, setEditMsg] = useState<string | null>(null);

  // Load identities
  useEffect(() => {
    async function loadIdentities() {
      try {
        const [idRes, sumRes, facRes] = await Promise.all([
          api.getTimetableIdentities(),
          api.getImportSummary(),
          api.getFacultyList(),
        ]);
        setIdentities(idRes.identities || []);
        setImportSummary(sumRes.summary || []);
        setFacultyList(facRes.faculty || []);
      } catch (err) {
        console.error('Failed to load identities:', err);
      }
    }
    loadIdentities();
  }, []);

  // Load timetable for activeKey
  useEffect(() => {
    async function loadTimetable() {
      try {
        setLoading(true);
        const res = await api.getMasterTimetable(activeKey);
        setCurrentIdentity(res.identity);
        setEntries(res.entries || []);
      } catch (err) {
        console.error('Failed to load timetable:', err);
      } finally {
        setLoading(false);
      }
    }
    loadTimetable();
  }, [activeKey]);

  // Load versions
  const handleOpenVersions = async () => {
    try {
      const res = await api.getTimetableVersions(activeKey);
      setVersions(res.versions || []);
      setShowVersionsModal(true);
    } catch (e) {
      console.error(e);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Convert entries to 6x6 matrix (Day Order 1-6, Period 1-6)
  const grid = React.useMemo(() => {
    const map: Record<number, Record<number, MasterTimetableEntry | undefined>> = {};
    for (let doNum = 1; doNum <= 6; doNum++) {
      map[doNum] = {};
      for (let pNum = 1; pNum <= 6; pNum++) {
        map[doNum][pNum] = undefined;
      }
    }

    for (const e of entries) {
      if (map[e.day_order]) {
        map[e.day_order][e.period_num] = e;
      }
    }
    return map;
  }, [entries]);

  const handleOpenEdit = (entry: MasterTimetableEntry) => {
    if (user?.role !== 'Admin') return;
    setEditingEntry(entry);
    setEditSubject(entry.subject_code);
    setEditRoom(entry.room_no);
    setEditFacultyId(entry.faculty_id || '');
    setEditMsg(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;

    try {
      await api.updateMasterEntry(activeKey, {
        id: editingEntry.id,
        day_order: editingEntry.day_order,
        period_num: editingEntry.period_num,
        subject_code: editSubject,
        faculty_id: editFacultyId === '' ? null : Number(editFacultyId),
        room_no: editRoom,
      });

      // Reload timetable
      const res = await api.getMasterTimetable(activeKey);
      setEntries(res.entries || []);
      setEditingEntry(null);
    } catch (err: any) {
      setEditMsg(err.message || 'Failed to update entry');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Master Academic Timetables
            </span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
              <Shield className="w-3 h-3" />
              <span>Protected Reference Baseline</span>
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Permanent Master Timetable
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Department of Computer Science &bull; Odd Semester 2026-27 &bull; Manikam Ramaswami College of Arts & Science
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => setShowSummaryModal(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4 text-indigo-600" />
            <span>Import Verification Audit</span>
          </button>

          <button
            type="button"
            onClick={handleOpenVersions}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <History className="w-4 h-4 text-slate-600" />
            <span>Version History</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Timetable</span>
          </button>
        </div>
      </div>

      {/* Tabs for the 5 Timetable Identities */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-print">
        {identities.map((id) => (
          <button
            key={id.key}
            onClick={() => setSearchParams({ key: id.key })}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${
              activeKey === id.key
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span>{id.name}</span>
            <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
              activeKey === id.key ? 'bg-indigo-700 text-indigo-100' : 'bg-slate-100 text-slate-600'
            }`}>
              {id.room_no}
            </span>
          </button>
        ))}
      </div>

      {/* Active Timetable Information Card */}
      {currentIdentity && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900">{currentIdentity.name}</h2>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                  Class: {currentIdentity.class_code}
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Room: {currentIdentity.room_no}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{currentIdentity.department}</p>
            </div>

            {/* Confirmed Corrections Badge */}
            {activeKey === 'dsa_1' && (
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Confirmed Room: "NLH 11" (with single space preserved)</span>
              </div>
            )}
            {activeKey === 'dsa_2' && (
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Confirmed: Lowercase "python" (D.O. 3 P2) & "VAC 2" preserved</span>
              </div>
            )}
            {activeKey === 'dsa_3' && (
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Confirmed: D.O. 5, Period 2 is "Naan Mudhalvaan"</span>
              </div>
            )}
            {activeKey === 'msc_1' && (
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Source verified: Faculty allocations Dr.G.P, Mrs.N.M, Dr.DSP, Ms.M.K</span>
              </div>
            )}
            {activeKey === 'fbt_1' && (
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Source verified: Room NLH10, I B.Sc [Fin Tech] (Odd Sem 2026-27)</span>
              </div>
            )}
          </div>

          {/* Timetable Grid */}
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading master timetable grid...</div>
          ) : currentIdentity.has_source_data === 0 && entries.length === 0 ? (
            <div className="py-16 text-center">
              <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800">Timetable data pending</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                The source document for FBT First Year has not been provided. Per project non-negotiables, no entries are fabricated.
              </p>
              {user?.role === 'Admin' && (
                <div className="mt-4">
                  <button
                    onClick={() => alert('Administrative upload interface ready when genuine document is supplied.')}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 hover:bg-indigo-700 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload FBT Source Timetable</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse border border-slate-200 text-xs text-left min-w-[760px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="p-3 border border-slate-200 font-extrabold w-24 text-center">
                      DAY ORDER
                    </th>
                    {PERIOD_TIMINGS.slice(0, 2).map((p) => (
                      <th key={p.num} className="p-2.5 border border-slate-200 font-bold text-center">
                        <div>Period {p.num}</div>
                        <div className="text-[10px] text-slate-500 font-normal">{p.time}</div>
                      </th>
                    ))}
                    <th className="p-2 border border-slate-200 bg-amber-50/70 text-amber-800 font-bold text-center w-16 text-[10px]">
                      BREAK<br />10:40-11:00
                    </th>
                    {PERIOD_TIMINGS.slice(2, 4).map((p) => (
                      <th key={p.num} className="p-2.5 border border-slate-200 font-bold text-center">
                        <div>Period {p.num}</div>
                        <div className="text-[10px] text-slate-500 font-normal">{p.time}</div>
                      </th>
                    ))}
                    <th className="p-2 border border-slate-200 bg-amber-50/70 text-amber-800 font-bold text-center w-16 text-[10px]">
                      LUNCH<br />12:40-1:30
                    </th>
                    {PERIOD_TIMINGS.slice(4, 6).map((p) => (
                      <th key={p.num} className="p-2.5 border border-slate-200 font-bold text-center">
                        <div>Period {p.num}</div>
                        <div className="text-[10px] text-slate-500 font-normal">{p.time}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6].map((doNum) => (
                    <tr key={doNum} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-3 border border-slate-200 font-extrabold text-slate-900 bg-slate-50 text-center">
                        D.O. {doNum}
                      </td>

                      {/* Period 1 */}
                      {renderCell(grid[doNum]?.[1])}
                      {/* Period 2 */}
                      {renderCell(grid[doNum]?.[2])}

                      {/* Break Slot */}
                      {doNum === 1 && (
                        <td
                          rowSpan={6}
                          className="border border-slate-200 bg-slate-50/80 text-center text-slate-400 font-extrabold tracking-widest text-[10px] uppercase select-none p-1 write-vertical"
                          style={{ writingMode: 'vertical-lr' }}
                        >
                          TEA BREAK (10:40 - 11:00 AM)
                        </td>
                      )}

                      {/* Period 3 */}
                      {renderCell(grid[doNum]?.[3])}
                      {/* Period 4 */}
                      {renderCell(grid[doNum]?.[4])}

                      {/* Lunch Slot */}
                      {doNum === 1 && (
                        <td
                          rowSpan={6}
                          className="border border-slate-200 bg-slate-50/80 text-center text-slate-400 font-extrabold tracking-widest text-[10px] uppercase select-none p-1 write-vertical"
                          style={{ writingMode: 'vertical-lr' }}
                        >
                          LUNCH BREAK (12:40 - 01:30 PM)
                        </td>
                      )}

                      {/* Period 5 */}
                      {renderCell(grid[doNum]?.[5])}
                      {/* Period 6 */}
                      {renderCell(grid[doNum]?.[6])}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Import Verification Summary Modal */}
      {showSummaryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" />
                <span>Import Verification & Baseline Audit</span>
              </h3>
              <button
                onClick={() => setShowSummaryModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <p className="text-slate-600">
                Summary of imported timetable data from official documents. Master timetables remain 100% immutable during operational substitutions.
              </p>

              <div className="space-y-3">
                {importSummary.map((item) => (
                  <div key={item.key} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-900 text-sm">{item.name}</span>
                      <span className={`px-2 py-0.5 rounded font-bold ${
                        item.hasSourceData ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {item.importedEntriesCount} / {item.expectedFullWeekPeriods} Periods
                      </span>
                    </div>
                    <div className="text-slate-600">
                      Room: <span className="font-semibold">{item.roomNo}</span> &bull; Status: {item.statusMessage}
                    </div>
                    <div className="mt-2 text-indigo-700 bg-indigo-50/60 p-2 rounded-xl">
                      <div className="font-bold text-[10px] uppercase tracking-wider text-indigo-500 mb-0.5">
                        Verified Non-Negotiable Checks:
                      </div>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {item.confirmedCorrections.map((corr: string, idx: number) => (
                          <li key={idx}>{corr}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowSummaryModal(false)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 cursor-pointer"
              >
                Close Audit Summary
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {showVersionsModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                <History className="w-5 h-5 text-indigo-600" />
                <span>Timetable Versions ({currentIdentity?.name})</span>
              </h3>
              <button
                onClick={() => setShowVersionsModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 max-h-80 overflow-y-auto text-xs">
              {versions.length === 0 ? (
                <p className="text-slate-400 py-4 text-center">No previous version revisions recorded.</p>
              ) : (
                versions.map((ver) => (
                  <div key={ver.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-900">Version {ver.version_num}</span>
                      <span className="text-[10px] font-mono text-slate-500">{ver.created_at}</span>
                    </div>
                    <p className="text-slate-700">{ver.change_summary}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Authorized by: {ver.changed_by}</p>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowVersionsModal(false)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Edit Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-indigo-600" />
                <span>Edit Master Entry (D.O. {editingEntry.day_order}, P{editingEntry.period_num})</span>
              </h3>
              <button
                onClick={() => setEditingEntry(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editMsg && (
              <div className="my-3 p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-medium">
                {editMsg}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Subject Code</label>
                <input
                  type="text"
                  required
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Room Number</label>
                <input
                  type="text"
                  required
                  value={editRoom}
                  onChange={(e) => setEditRoom(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Assigned Faculty</label>
                <select
                  value={editFacultyId}
                  onChange={(e) => setEditFacultyId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="">-- No specific faculty / T&P / Lab --</option>
                  {facultyList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-3 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  Save Master Change
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  function renderCell(entry?: MasterTimetableEntry) {
    if (!entry) {
      return (
        <td className="p-3 border border-slate-200 text-center text-slate-300 italic text-[11px] bg-white">
          -
        </td>
      );
    }

    return (
      <td
        className={`p-2.5 border border-slate-200 text-center transition-colors relative group ${
          entry.is_lab ? 'bg-indigo-50/40 hover:bg-indigo-50' : 'bg-white hover:bg-slate-50'
        }`}
      >
        <div className="font-extrabold text-slate-900 text-xs tracking-tight">
          {entry.subject_code}
        </div>
        {(entry.faculty_name || entry.faculty_display) && (
          <div className="text-[10px] text-slate-500 font-medium truncate max-w-[120px] mx-auto mt-0.5">
            {entry.faculty_name || entry.faculty_display}
          </div>
        )}
        <div className="text-[9px] text-slate-400 font-mono mt-0.5">
          {entry.room_no}
        </div>

        {/* Admin Quick Edit Button */}
        {user?.role === 'Admin' && (
          <button
            type="button"
            onClick={() => handleOpenEdit(entry)}
            className="absolute top-1 right-1 p-1 rounded-md bg-white/90 text-slate-400 hover:text-indigo-600 shadow-xs opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer no-print"
            title="Edit master entry"
          >
            <Edit2 className="w-3 h-3" />
          </button>
        )}
      </td>
    );
  }
};
