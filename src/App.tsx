import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './components/layout/AppLayout';

// Pages
import { Login } from './pages/Login';
import { AdminDashboard } from './pages/AdminDashboard';
import { FacultyDashboard } from './pages/FacultyDashboard';
import { CRDashboard } from './pages/CRDashboard';
import { StudentDashboard } from './pages/StudentDashboard';
import { MasterTimetables } from './pages/MasterTimetables';
import { OperationalTimetables } from './pages/OperationalTimetables';
import { IntelligentSubstitution } from './pages/IntelligentSubstitution';
import { WhatIfSimulator } from './pages/WhatIfSimulator';
import { SubstitutionHistory } from './pages/SubstitutionHistory';
import { FacultyTeachingSchedule } from './pages/FacultyTeachingSchedule';
import { FacultyLeaveRequest } from './pages/FacultyLeaveRequest';
import { LeaveApproval } from './pages/LeaveApproval';
import { FacultyManagement } from './pages/FacultyManagement';
import { FacultyWorkload } from './pages/FacultyWorkload';
import { CombinedClasses } from './pages/CombinedClasses';
import { AcademicCalendar } from './pages/AcademicCalendar';
import { ExamTimetable } from './pages/ExamTimetable';
import { EmergencyAlerts } from './pages/EmergencyAlerts';
import { Notifications } from './pages/Notifications';
import { Reports } from './pages/Reports';
import { AuditHistory } from './pages/AuditHistory';
import { SubjectManagement } from './pages/SubjectManagement';
import { UserManagement } from './pages/UserManagement';

// Role-based Dashboard Dispatcher
const DashboardDispatcher: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  switch (user.role) {
    case 'Admin':
      return <AdminDashboard />;
    case 'Faculty':
      return <FacultyDashboard />;
    case 'CR':
      return <CRDashboard />;
    case 'Student':
      return <StudentDashboard />;
    default:
      return <StudentDashboard />;
  }
};

// Protected Route Guard
const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: string[] }> = ({
  children,
  roles,
}) => {
  const { user, isLoading, backendError, retryConnection } = useAuth();

  if (backendError && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 shadow-2xl border border-rose-200 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xl">
            !
          </div>
          <h2 className="text-lg font-bold text-slate-900">Backend API Unavailable</h2>
          <p className="mt-2 text-xs text-rose-700 bg-rose-50 p-3 rounded-xl font-mono text-left break-words border border-rose-100">
            {backendError}
          </p>
          <button
            onClick={() => retryConnection()}
            className="mt-4 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-all cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-xs text-slate-500 font-bold">
        Loading CampusPilot...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <AppLayout>{children}</AppLayout>;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Core Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardDispatcher />
              </ProtectedRoute>
            }
          />

          <Route
            path="/master-timetables"
            element={
              <ProtectedRoute>
                <MasterTimetables />
              </ProtectedRoute>
            }
          />

          <Route
            path="/operational-timetable"
            element={
              <ProtectedRoute>
                <OperationalTimetables />
              </ProtectedRoute>
            }
          />

          {/* Intelligent Substitution Engine */}
          <Route
            path="/intelligent-substitution"
            element={
              <ProtectedRoute roles={['Admin']}>
                <IntelligentSubstitution />
              </ProtectedRoute>
            }
          />

          <Route
            path="/what-if-simulator"
            element={
              <ProtectedRoute roles={['Admin']}>
                <WhatIfSimulator />
              </ProtectedRoute>
            }
          />

          <Route
            path="/substitution-history"
            element={
              <ProtectedRoute roles={['Admin', 'Faculty']}>
                <SubstitutionHistory />
              </ProtectedRoute>
            }
          />

          {/* Faculty Routes */}
          <Route
            path="/my-schedule"
            element={
              <ProtectedRoute roles={['Faculty', 'Admin']}>
                <FacultyTeachingSchedule />
              </ProtectedRoute>
            }
          />

          <Route
            path="/leave-request"
            element={
              <ProtectedRoute roles={['Faculty', 'Admin']}>
                <FacultyLeaveRequest />
              </ProtectedRoute>
            }
          />

          <Route
            path="/leave-approvals"
            element={
              <ProtectedRoute roles={['Admin']}>
                <LeaveApproval />
              </ProtectedRoute>
            }
          />

          <Route
            path="/faculty-management"
            element={
              <ProtectedRoute roles={['Admin']}>
                <FacultyManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/faculty-workload"
            element={
              <ProtectedRoute roles={['Admin']}>
                <FacultyWorkload />
              </ProtectedRoute>
            }
          />

          <Route
            path="/combined-classes"
            element={
              <ProtectedRoute roles={['Admin']}>
                <CombinedClasses />
              </ProtectedRoute>
            }
          />

          {/* Academic Calendar & Exams */}
          <Route
            path="/academic-calendar"
            element={
              <ProtectedRoute>
                <AcademicCalendar />
              </ProtectedRoute>
            }
          />

          <Route
            path="/exam-timetable"
            element={
              <ProtectedRoute>
                <ExamTimetable />
              </ProtectedRoute>
            }
          />

          {/* Communication & Alerts */}
          <Route
            path="/emergency-alerts"
            element={
              <ProtectedRoute roles={['Admin', 'Faculty', 'CR']}>
                <EmergencyAlerts />
              </ProtectedRoute>
            }
          />

          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <Notifications />
              </ProtectedRoute>
            }
          />

          {/* Administration & Reporting */}
          <Route
            path="/reports"
            element={
              <ProtectedRoute roles={['Admin']}>
                <Reports />
              </ProtectedRoute>
            }
          />

          <Route
            path="/audit-history"
            element={
              <ProtectedRoute roles={['Admin']}>
                <AuditHistory />
              </ProtectedRoute>
            }
          />

          <Route
            path="/subjects-management"
            element={
              <ProtectedRoute roles={['Admin']}>
                <SubjectManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/user-management"
            element={
              <ProtectedRoute roles={['Admin']}>
                <UserManagement />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
