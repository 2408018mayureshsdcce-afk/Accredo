import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AdminLayout from './components/layout/AdminLayout';
import RequireRole from './components/layout/RequireRole';
import { homeFor } from './config/portals';

// Eagerly load Login so the initial sign-in screen renders without an extra round-trip.
import Login from './pages/Login';

// Route-level code splitting: each portal only downloads the pages for the signed-in role.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const UserManagement = lazy(() => import('./pages/UserManagement'));
const RolesPermissions = lazy(() => import('./pages/RolesPermissions'));
const NaacFramework = lazy(() => import('./pages/NaacFramework'));
const AssignResponsibilities = lazy(() => import('./pages/AssignResponsibilities'));
const AcademicYearSetup = lazy(() => import('./pages/AcademicYearSetup'));
const Notifications = lazy(() => import('./pages/Notifications'));
const WorkspacePending = lazy(() => import('./pages/WorkspacePending'));

const FacultyDashboard = lazy(() => import('./pages/faculty/FacultyDashboard'));
const ActivityForm = lazy(() => import('./pages/faculty/ActivityForm'));
const MyActivities = lazy(() => import('./pages/faculty/MyActivities'));
const FacultyActivityDetail = lazy(() => import('./pages/faculty/FacultyActivityDetail'));
const TrackStatus = lazy(() => import('./pages/faculty/TrackStatus'));
const ReturnedActivities = lazy(() => import('./pages/faculty/ReturnedActivities'));
const NaacResponsibilities = lazy(() => import('./pages/faculty/NaacResponsibilities'));
const DownloadReports = lazy(() => import('./pages/faculty/DownloadReports'));
const KmiSubmissions = lazy(() => import('./pages/faculty/KmiSubmissions'));
const KmiDetail = lazy(() => import('./pages/faculty/KmiDetail'));

const HodDashboard = lazy(() => import('./pages/hod/HodDashboard'));
const ReviewQueue = lazy(() => import('./pages/hod/ReviewQueue'));
const ReviewActivity = lazy(() => import('./pages/hod/ReviewActivity'));
const DepartmentActivities = lazy(() => import('./pages/hod/DepartmentActivities'));
const HodActivityDetail = lazy(() => import('./pages/hod/HodActivityDetail'));
const FacultyOverview = lazy(() => import('./pages/hod/FacultyOverview'));
const ReviewHistory = lazy(() => import('./pages/hod/ReviewHistory'));

const ActivityQueue = lazy(() => import('./pages/iqac/ActivityQueue'));
const IqacActivityReview = lazy(() => import('./pages/iqac/ActivityReview'));
const CentralRepository = lazy(() => import('./pages/iqac/CentralRepository'));
const CoordinatorDashboard = lazy(() => import('./pages/iqac/CoordinatorDashboard'));
const MetricReportReview = lazy(() => import('./pages/iqac/MetricReportReview'));
const ReportsExport = lazy(() => import('./pages/iqac/ReportsExport'));

const SubInchargeDashboard = lazy(() => import('./pages/subincharge/SubInchargeDashboard'));
const KmiSubmissionsInbox = lazy(() => import('./pages/subincharge/KmiSubmissionsInbox'));
const SubmissionDetail = lazy(() => import('./pages/subincharge/SubmissionDetail'));
const VerifyCompileScreen = lazy(() => import('./pages/subincharge/VerifyCompileScreen'));
const MetricReportBuilder = lazy(() => import('./pages/subincharge/MetricReportBuilder'));
const ReturnedReports = lazy(() => import('./pages/subincharge/ReturnedReports'));
const MyReportsHistory = lazy(() => import('./pages/subincharge/MyReportsHistory'));
const SubInchargeExport = lazy(() => import('./pages/subincharge/SubInchargeExport'));

const RouteLoader = () => (
  <div className="flex flex-col items-center justify-center py-20 gap-3" role="status" aria-live="polite">
    <div className="w-8 h-8 border-[3px] border-brand-cyan border-t-transparent rounded-full animate-spin" aria-hidden="true" />
    <span className="text-xs font-medium text-brand-muted">Loading portal view…</span>
  </div>
);

const HomeRedirect = () => {
  const { user } = useAuth();
  return <Navigate to={homeFor(user?.role?.name)} replace />;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoader />}>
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
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
