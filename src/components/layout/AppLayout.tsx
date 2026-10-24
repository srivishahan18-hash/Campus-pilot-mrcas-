import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  LayoutDashboard,
  CalendarCheck,
  UserCheck,
  Users,
  FileSpreadsheet,
  AlertTriangle,
  Bell,
  LogOut,
  Layers,
  Sparkles,
  BookOpen,
  Award,
  Shield,
  HelpCircle,
  Menu,
  X,
  History,
  FileText,
  Sliders,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  roles: Array<'Admin' | 'Faculty' | 'CR' | 'Student'>;
}

const NAV_ITEMS: NavItem[] = [
  // Dashboards
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['Admin', 'Faculty', 'CR', 'Student'] },

  // Timetable Operations
  { name: 'Master Timetables (5)', path: '/master-timetables', icon: Calendar, roles: ['Admin', 'Faculty', 'CR', 'Student'] },
  { name: 'Operational Timetable', path: '/operational-timetable', icon: Clock, roles: ['Admin', 'Faculty', 'CR', 'Student'] },
  
  // Faculty Substitution Engine
  { name: 'Intelligent Substitution', path: '/intelligent-substitution', icon: Sparkles, badge: 'AI Engine', roles: ['Admin'] },
  { name: 'What-If Simulation', path: '/what-if-simulator', icon: HelpCircle, roles: ['Admin'] },
  { name: 'Substitution History', path: '/substitution-history', icon: History, roles: ['Admin', 'Faculty'] },

  // Faculty Specific
  { name: 'My Teaching Schedule', path: '/my-schedule', icon: CalendarCheck, roles: ['Faculty'] },
  { name: 'Submit Leave Request', path: '/leave-request', icon: FileSpreadsheet, roles: ['Faculty'] },
  { name: 'Leave Approvals', path: '/leave-approvals', icon: UserCheck, roles: ['Admin'] },

  // Faculty Management & Workload
  { name: 'Faculty Directory', path: '/faculty-management', icon: Users, roles: ['Admin'] },
  { name: 'Faculty Workload', path: '/faculty-workload', icon: Sliders, roles: ['Admin'] },
  { name: 'Combined Classes', path: '/combined-classes', icon: Layers, roles: ['Admin'] },

  // Academic Calendar & Exams
  { name: 'Academic Calendar 2026', path: '/academic-calendar', icon: Calendar, roles: ['Admin', 'Faculty', 'CR', 'Student'] },
  { name: 'Exam Timetable', path: '/exam-timetable', icon: Award, roles: ['Admin', 'Faculty', 'CR', 'Student'] },

  // Communication & Alerts
  { name: 'Emergency Alerts', path: '/emergency-alerts', icon: AlertTriangle, roles: ['Admin', 'Faculty', 'CR'] },
  { name: 'Notifications', path: '/notifications', icon: Bell, roles: ['Admin', 'Faculty', 'CR', 'Student'] },

  // Reports & Administration
  { name: 'Reports & Export', path: '/reports', icon: FileText, roles: ['Admin'] },
  { name: 'Audit History', path: '/audit-history', icon: Shield, roles: ['Admin'] },
  { name: 'Subject Mappings', path: '/subjects-management', icon: BookOpen, roles: ['Admin'] },
  { name: 'User Accounts', path: '/user-management', icon: Users, roles: ['Admin'] },
];

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, sharedDate, setSimulatedDate, unreadCount } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSimModal, setShowSimModal] = useState(false);
  const [simDateInput, setSimDateInput] = useState('');

  if (!user) return null;

  const allowedNavItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleApplySimDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (simDateInput) {
      await setSimulatedDate(simDateInput);
      setShowSimModal(false);
    }
  };

  const handleResetSimDate = async () => {
    await setSimulatedDate(null);
    setShowSimModal(false);
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'Admin':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'Faculty':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'CR':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'Student':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Left: Mobile hamburger & Logo */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-hidden"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>

              <Link to="/dashboard" className="flex items-center gap-3 group">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-200 group-hover:scale-105 transition-transform">
                  CP
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900 text-lg tracking-tight">CampusPilot</span>
                    <span className="hidden sm:inline-block px-2 py-0.5 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">
                      Odd Sem 2026
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium hidden sm:block truncate max-w-[280px]">
                    Manikam Ramaswami College of Arts & Science
                  </p>
                </div>
              </Link>
            </div>

            {/* Middle: Shared Date Status (Asia/Kolkata Service) */}
            {sharedDate && (
              <div className="hidden lg:flex items-center gap-3 bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{sharedDate.currentDate} ({sharedDate.dayName})</span>
                </div>

                <span className="text-slate-300">|</span>

                {sharedDate.isHoliday ? (
                  <span className="px-2 py-0.5 rounded-md font-bold bg-rose-100 text-rose-800">
                    Holiday: {sharedDate.eventName}
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md font-bold bg-indigo-600 text-white shadow-xs">
                      D.O. {sharedDate.dayOrder}
                    </span>
                    <span className="text-slate-500">Day {sharedDate.dayCount}</span>
                    {sharedDate.isWorkingSaturday && (
                      <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded font-medium">
                        Working Sat
                      </span>
                    )}
                  </div>
                )}

                {user.role === 'Admin' && (
                  <button
                    onClick={() => setShowSimModal(true)}
                    className="ml-1 text-indigo-600 hover:text-indigo-800 font-medium underline flex items-center gap-1 cursor-pointer"
                    title="Simulate any date in Odd Semester 2026"
                  >
                    {sharedDate.isSimulated ? '(Simulated)' : 'Change Date'}
                  </button>
                )}
              </div>
            )}

            {/* Right: Notifications, User Profile & Logout */}
            <div className="flex items-center gap-3">
              {/* Notifications Link */}
              <Link
                to="/notifications"
                className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                aria-label={`Notifications: ${unreadCount} unread`}
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              {/* User Pill */}
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-bold text-slate-800 truncate max-w-[140px]">
                    {user.full_name}
                  </div>
                  <span className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-bold uppercase tracking-wider border ${getRoleBadgeColor(user.role)}`}>
                    {user.role}
                  </span>
                </div>

                <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold text-sm border border-indigo-200">
                  {user.full_name.charAt(0)}
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Sign out of CampusPilot"
                  aria-label="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full flex-1 flex gap-6">
        {/* Desktop Sidebar Navigation */}
        <aside className="w-64 shrink-0 hidden md:block">
          <nav className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs sticky top-24 space-y-1">
            <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {user.role} Portal
            </div>

            {allowedNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                      isActive ? 'bg-indigo-700 text-white' : 'bg-indigo-50 text-indigo-600'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Sidebar Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 md:hidden bg-slate-900/40 backdrop-blur-xs flex">
            <div className="w-72 bg-white h-full shadow-2xl p-4 flex flex-col justify-between overflow-y-auto">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">
                      CP
                    </div>
                    <span className="font-bold text-slate-900">CampusPilot</span>
                  </div>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  {allowedNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium ${
                          isActive
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.name}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)}></div>
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Admin Simulate Date Modal */}
      {showSimModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                <span>Simulate Academic Calendar Date</span>
              </h3>
              <button
                onClick={() => setShowSimModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 mt-3">
              Set the system-wide active date for all roles (Admin, Faculty, CR, Student) to test substitutions, Day Orders (1-6), and model exams in Odd Semester 2026.
            </p>

            <form onSubmit={handleApplySimDate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Select Date (Between 2026-06-18 and 2026-11-30)
                </label>
                <input
                  type="date"
                  min="2026-06-18"
                  max="2026-11-30"
                  value={simDateInput || sharedDate?.currentDate || '2026-10-22'}
                  onChange={(e) => setSimDateInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  required
                />
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <span>Quick tests:</span>
                <button
                  type="button"
                  onClick={() => setSimDateInput('2026-10-22')}
                  className="px-2 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Oct 22 (D.O. 6)
                </button>
                <button
                  type="button"
                  onClick={() => setSimDateInput('2026-09-05')}
                  className="px-2 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Working Sat
                </button>
                <button
                  type="button"
                  onClick={() => setSimDateInput('2026-10-02')}
                  className="px-2 py-1 bg-white border border-slate-300 rounded hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Gandhi Jayanti
                </button>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleResetSimDate}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Natural Date</span>
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 transition-colors shadow-sm cursor-pointer"
                >
                  Apply System Date
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
