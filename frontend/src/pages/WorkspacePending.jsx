import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Hourglass, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { homeFor, PENDING_PATH } from '../config/portals';

const WorkspacePending = () => {
  const { user, logout, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  if (isLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (homeFor(user?.role?.name) !== PENDING_PATH) return <Navigate to={homeFor(user.role.name)} replace />;
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-brand-border rounded-2xl shadow-xl shadow-slate-200/50 p-8 text-center">
        <div className="w-14 h-14 mx-auto rounded-full bg-cyan-50 flex items-center justify-center">
          <Hourglass className="w-7 h-7 text-brand-cyan" />
        </div>
        <h1 className="mt-5 text-lg font-semibold text-slate-700">Your workspace is coming soon</h1>
        <p className="mt-2 text-sm text-slate-500">
          Signed in as <b>{user?.fullName}</b> ({user?.role?.name}). The {user?.role?.name} screens are not part of this release yet.
          Admin, Faculty, HOD and IQAC workspaces are available now.
        </p>
        <button
          onClick={() => { logout(); navigate('/login'); }}
          className="mt-6 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 rounded-lg"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>
    </div>
  );
};

export default WorkspacePending;
