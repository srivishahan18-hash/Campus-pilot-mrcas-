import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Plus,
  Edit2,
  CalendarCheck,
  Search,
  CheckCircle,
  X,
  Sliders,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Faculty } from '../types/index';

export const FacultyManagement: React.FC = () => {
  const { user } = useAuth();
  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Add/Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Department of Computer Science');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [maxPeriods, setMaxPeriods] = useState(20);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadFaculty = async () => {
    try {
      setLoading(true);
      const res = await api.getFacultyList();
      setFacultyList(res.faculty || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFaculty();
  }, []);

  const openAddModal = () => {
    setEditingFaculty(null);
    setCode('');
    setName('');
    setDepartment('Department of Computer Science');
    setEmail('');
    setPhone('');
    setMaxPeriods(20);
    setModalError(null);
    setShowModal(true);
  };

  const openEditModal = (f: Faculty) => {
    setEditingFaculty(f);
    setCode(f.code);
    setName(f.name);
    setDepartment(f.department);
    setEmail(f.email);
    setPhone(f.phone || '');
    setMaxPeriods(f.max_weekly_periods || 20);
    setModalError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    try {
      if (editingFaculty) {
        await api.editFaculty(editingFaculty.id, {
          name,
          department,
          email,
          phone,
          max_weekly_periods: maxPeriods,
        });
      } else {
        await api.addFaculty({
          code,
          name,
          department,
          email,
          phone,
          max_weekly_periods: maxPeriods,
        });
      }
      setShowModal(false);
      await loadFaculty();
    } catch (err: any) {
      setModalError(err.message || 'Operation failed');
    }
  };

  const filteredFaculty = facultyList.filter(
    (f) =>
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.code.toLowerCase().includes(search.toLowerCase()) ||
      f.department.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Academic Faculty Directory
            </span>
            <span className="text-xs font-semibold text-slate-500">{facultyList.length} Active Staff</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Faculty Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Maintain genuine faculty profiles, subject specializations, workload limits, and teaching allocations.
          </p>
        </div>

        {user?.role === 'Admin' && (
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Faculty Member</span>
          </button>
        )}
      </div>

      {/* Search and Table */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search faculty by name, code, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <Link
            to="/faculty-workload"
            className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Workload Radar & Limits</span>
          </Link>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading faculty directory...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 font-bold">Faculty</th>
                  <th className="py-3 px-4 font-bold">Department</th>
                  <th className="py-3 px-4 font-bold">Email / Phone</th>
                  <th className="py-3 px-4 font-bold">Mapped Subjects</th>
                  <th className="py-3 px-4 font-bold">Workload</th>
                  <th className="py-3 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFaculty.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-slate-900">{f.name}</div>
                      <div className="font-mono text-[10px] text-slate-400">{f.code}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{f.department}</td>
                    <td className="py-3 px-4 text-slate-500">
                      <div>{f.email}</div>
                      {f.phone && <div className="text-[10px] font-mono">{f.phone}</div>}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="text-slate-700 font-medium truncate" title={f.subjects}>
                        {f.subjects || 'General CS'}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold">
                      <span className="text-slate-900">{f.scheduled_periods || 0}</span>
                      <span className="text-slate-400"> / {f.max_weekly_periods} hrs</span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/my-schedule?id=${f.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="View 6-day teaching schedule"
                        >
                          <CalendarCheck className="w-4 h-4" />
                        </Link>
                        {user?.role === 'Admin' && (
                          <button
                            type="button"
                            onClick={() => openEditModal(f)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                            title="Edit faculty profile"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Faculty Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base">
                {editingFaculty ? `Edit Faculty: ${editingFaculty.name}` : 'Add Faculty Member'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="my-3 p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              {!editingFaculty && (
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Faculty Code</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. Dr.G.P or Prof.SB"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dr. G. Pandiaraj"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Department</label>
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="gp@mrcas.edu.in"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9842100101"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Max Weekly Teaching Periods</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={36}
                  value={maxPeriods}
                  onChange={(e) => setMaxPeriods(Number(e.target.value))}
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
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
