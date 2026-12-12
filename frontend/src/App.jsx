import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
// AdminLayout is the shared app shell (sidebar + navbar). Its sidebar and navbar
// pick their content from the signed-in user's role, so Faculty and HOD reuse it.
import AdminLayout from './components/layout/AdminLayout';
import RequireRole from './components/layout/RequireRole';
import { homeFor } from './config/portals';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import UserManagement from './pages/UserManagement';
import RolesPermissions from './pages/RolesPermissions';
import NaacFramework from './pages/NaacFramework';
import AssignResponsibilities from './pages/AssignResponsibilities';
import AcademicYearSetup from './pages/AcademicYearSetup';
import Notifications from './pages/Notifications';
import WorkspacePending from './pages/WorkspacePending';

import FacultyDashboard from './pages/faculty/FacultyDashboard';
import ActivityForm from './pages/faculty/ActivityForm';
import MyActivities from './pages/faculty/MyActivities';
import FacultyActivityDetail from './pages/faculty/FacultyActivityDetail';
import TrackStatus from './pages/faculty/TrackStatus';
import ReturnedActivities from './pages/faculty/ReturnedActivities';
import NaacResponsibilities from './pages/faculty/NaacResponsibilities';
import DownloadReports from './pages/faculty/DownloadReports';
import KmiSubmissions from './pages/faculty/KmiSubmissions';
import KmiDetail from './pages/faculty/KmiDetail';

import HodDashboard from './pages/hod/HodDashboard';
import ReviewQueue from './pages/hod/ReviewQueue';
import ReviewActivity from './pages/hod/ReviewActivity';
import DepartmentActivities from './pages/hod/DepartmentActivities';
import HodActivityDetail from './pages/hod/HodActivityDetail';
import FacultyOverview from './pages/hod/FacultyOverview';
import ReviewHistory from './pages/hod/ReviewHistory';

// IQAC: activity review is shared; the rest belongs to one role each
import ActivityQueue from './pages/iqac/ActivityQueue';
import IqacActivityReview from './pages/iqac/ActivityReview';
import CentralRepository from './pages/iqac/CentralRepository';
import CoordinatorDashboard from './pages/iqac/CoordinatorDashboard';
import MetricReportReview from './pages/iqac/MetricReportReview';
import ReportsExport from './pages/iqac/ReportsExport';

import SubInchargeDashboard from './pages/subincharge/SubInchargeDashboard';
import KmiSubmissionsInbox from './pages/subincharge/KmiSubmissionsInbox';
import SubmissionDetail from './pages/subincharge/SubmissionDetail';
import VerifyCompileScreen from './pages/subincharge/VerifyCompileScreen';
import MetricReportBuilder from './pages/subincharge/MetricReportBuilder';
import ReturnedReports from './pages/subincharge/ReturnedReports';
import MyReportsHistory from './pages/subincharge/MyReportsHistory';
import SubInchargeExport from './pages/subincharge/SubInchargeExport';

const HomeRedirect = () => {
  const { user } = useAuth();
  return <Navigate to={homeFor(user?.role?.name)} replace />;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Route */}
          <Route path="/login" element={<Login />} />
          <Route path="/workspace-pending" element={<WorkspacePending />} />

          <Route path="/" element={<AdminLayout />}>
            <Route index element={<HomeRedirect />} />

            {/* Admin */}
            <Route element={<RequireRole roles={['Admin']} />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="users" element={<UserManagement />} />
              <Route path="roles" element={<RolesPermissions />} />
              <Route path="naac-framework" element={<NaacFramework />} />
              <Route path="assign-responsibilities" element={<AssignResponsibilities />} />
              <Route path="academic-year" element={<AcademicYearSetup />} />
            </Route>

            {/* Faculty */}
            <Route element={<RequireRole roles={['Faculty']} />}>
              <Route path="faculty/dashboard" element={<FacultyDashboard />} />
              <Route path="faculty/activities" element={<MyActivities />} />
              <Route path="faculty/activities/new" element={<ActivityForm />} />
              <Route path="faculty/activities/:id/edit" element={<ActivityForm />} />
              <Route path="faculty/activities/:id" element={<FacultyActivityDetail />} />
              <Route path="faculty/track" element={<TrackStatus />} />
              <Route path="faculty/returned" element={<ReturnedActivities />} />
              <Route path="faculty/responsibilities" element={<NaacResponsibilities />} />
              <Route path="faculty/kmi" element={<KmiSubmissions />} />
              <Route path="faculty/kmi/:id" element={<KmiDetail />} />
              <Route path="faculty/reports" element={<DownloadReports />} />
            </Route>

            {/* HOD */}
            <Route element={<RequireRole roles={['HOD']} />}>
              <Route path="hod/dashboard" element={<HodDashboard />} />
              <Route path="hod/reviews" element={<ReviewQueue />} />
              <Route path="hod/reviews/:id" element={<ReviewActivity />} />
              <Route path="hod/activities" element={<DepartmentActivities />} />
              <Route path="hod/activities/:id" element={<HodActivityDetail />} />
              <Route path="hod/faculty" element={<FacultyOverview />} />
              <Route path="hod/history" element={<ReviewHistory />} />
            </Route>

            {/* IQAC Sub-Incharge */}
            <Route element={<RequireRole roles={['IQAC Sub-Incharge']} />}>
              <Route path="subincharge/dashboard" element={<SubInchargeDashboard />} />
              <Route path="subincharge/activities" element={<ActivityQueue />} />
              <Route path="subincharge/activities/:id" element={<IqacActivityReview />} />
              <Route path="subincharge/kmis" element={<KmiSubmissionsInbox />} />
              <Route path="subincharge/kmis/:id" element={<SubmissionDetail />} />
              <Route path="subincharge/verify-compile" element={<VerifyCompileScreen />} />
              <Route path="subincharge/report-builder" element={<MetricReportBuilder />} />
              <Route path="subincharge/returned-reports" element={<ReturnedReports />} />
              <Route path="subincharge/my-reports" element={<MyReportsHistory />} />
              <Route path="subincharge/export" element={<SubInchargeExport />} />
            </Route>

            {/* IQAC Coordinator */}
            <Route element={<RequireRole roles={['IQAC Coordinator']} />}>
              <Route path="iqac/dashboard" element={<CoordinatorDashboard />} />
              <Route path="iqac/activities" element={<ActivityQueue />} />
              <Route path="iqac/activities/:id" element={<IqacActivityReview />} />
              <Route path="iqac/metrics" element={<MetricReportReview />} />
              <Route path="iqac/reports" element={<ReportsExport />} />
            </Route>

            {/* Repository: both IQAC roles read it, each under their own prefix */}
            <Route element={<RequireRole roles={['IQAC Sub-Incharge']} />}>
              <Route path="subincharge/repository" element={<CentralRepository />} />
            </Route>
            <Route element={<RequireRole roles={['IQAC Coordinator']} />}>
              <Route path="iqac/repository" element={<CentralRepository />} />
            </Route>

            {/* Shared */}
            <Route element={<RequireRole roles={['Faculty', 'HOD', 'IQAC Sub-Incharge', 'IQAC Coordinator']} />}>
              <Route path="notifications" element={<Notifications />} />
            </Route>
          </Route>

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
