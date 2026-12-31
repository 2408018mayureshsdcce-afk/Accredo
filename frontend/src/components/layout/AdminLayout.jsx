import React, { useEffect, useId, useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import Modal from '../common/Modal';
import { useAuth } from '../../context/AuthContext';
import { ShieldAlert, CheckCircle2, AlertCircle } from 'lucide-react';

const AdminLayout = () => {
  const { isAuthenticated, isLoading, user, changePassword, dismissPasswordPrompt } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Password Modal
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [promptDismissedLocally, setPromptDismissedLocally] = useState(false);
  const [isDismissingPrompt, setIsDismissingPrompt] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const curPwdId = useId();
  const newPwdId = useId();
  const confPwdId = useId();

  useEffect(() => {
    setPromptDismissedLocally(false);
  }, [user?.id]);

  if (isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-brand-bg" role="status" aria-live="polite">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-[3px] border-brand-cyan border-t-transparent rounded-full animate-spin" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-700">Loading ACCREDO Academic Portal…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setIsUpdatingPassword(true);
    const res = await changePassword(currentPassword, newPassword);
    setIsUpdatingPassword(false);

    if (res.success) {
      setPasswordSuccess('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setIsPasswordModalOpen(false);
        setPasswordSuccess('');
      }, 1500);
    } else {
      setPasswordError(res.message);
    }
  };

  const handleKeepCurrentPassword = async () => {
    setIsDismissingPrompt(true);
    await dismissPasswordPrompt();
    setPromptDismissedLocally(true);
    setIsPasswordModalOpen(false);
    setIsDismissingPrompt(false);
  };

  const showOptionalPasswordPrompt = Boolean(user?.mustChangePassword) && !promptDismissedLocally && !isPasswordModalOpen;

  return (
    <div className="min-h-screen bg-brand-bg flex">
      {/* Skip link for keyboard & screen-reader users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-brand-cyan focus:text-white focus:rounded-lg focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Sidebar (fixed desktop + slide-over mobile drawer) */}
      <Sidebar
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
      />

      {/* Main Container */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          isCollapsed ? 'lg:ml-20' : 'lg:ml-72'
        }`}
      >
        {/* Top Navbar */}
        <Navbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenPasswordModal={() => {
            setPasswordError('');
            setPasswordSuccess('');
            setIsPasswordModalOpen(true);
          }}
        />

        {/* Optional Temporary Password Reminder Banner */}
        {Boolean(user?.mustChangePassword) && !promptDismissedLocally && (
          <div className="mx-4 sm:mx-6 mt-5 p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3" role="status">
            <div className="flex items-start sm:items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-amber-950">
                  Initial Password in Use (Optional Update)
                </p>
                <p className="text-xs text-amber-800">
                  Would you like to change your initial password, or keep using your current one?
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                disabled={isDismissingPrompt}
                onClick={handleKeepCurrentPassword}
                className="px-3 py-2 bg-white text-amber-900 border border-amber-300 rounded-lg text-xs font-semibold hover:bg-amber-100 transition-colors disabled:opacity-60"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={() => {
                  setPasswordError('');
                  setPasswordSuccess('');
                  setIsPasswordModalOpen(true);
                }}
                className="px-3.5 py-2 bg-amber-700 text-white rounded-lg text-xs font-semibold hover:bg-amber-800 transition-colors"
              >
                Change Password
              </button>
            </div>
          </div>
        )}

        {/* Main Content View */}
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 focus:outline-none">
          <div className="max-w-[1440px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Optional First-Login Password Choice Modal */}
      <Modal
        isOpen={showOptionalPasswordPrompt}
        onClose={handleKeepCurrentPassword}
        title="Would you like to change your password?"
        subtitle="Your account was set up with an initial password. Changing it is optional."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            You can set a new personal password now, or choose <strong>No, Keep Current Password</strong> to go straight to your portal. You can always change your password later from the top-right account menu.
          </p>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-brand-border">
            <button
              type="button"
              disabled={isDismissingPrompt}
              onClick={handleKeepCurrentPassword}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-brand-border rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60"
            >
              {isDismissingPrompt ? 'Saving…' : 'No, Keep Current Password'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPasswordError('');
                setPasswordSuccess('');
                setIsPasswordModalOpen(true);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors"
            >
              Yes, Change Password
            </button>
          </div>
        </div>
      </Modal>

      {/* Password Change Modal */}
      <Modal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        title="Update Account Password"
        subtitle="Ensure your account remains secured with institutional-grade credentials."
        maxWidth="max-w-md"
      >
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          {passwordError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{passwordError}</span>
            </div>
          )}

          {passwordSuccess && (
            <div role="status" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <div>
            <label htmlFor={curPwdId} className="block text-xs font-semibold text-slate-700 mb-1">
              Current Password
            </label>
            <input
              id={curPwdId}
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current or temporary password"
              className="w-full px-3 py-2 text-sm text-slate-900 rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label htmlFor={newPwdId} className="block text-xs font-semibold text-slate-700 mb-1">
              New Password
            </label>
            <input
              id={newPwdId}
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2 text-sm text-slate-900 rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div>
            <label htmlFor={confPwdId} className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New Password
            </label>
            <input
              id={confPwdId}
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
              className="w-full px-3 py-2 text-sm text-slate-900 rounded-lg border border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-brand-border">
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-brand-border rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingPassword}
              className="px-4 py-2 text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover rounded-lg transition-colors flex items-center disabled:opacity-60"
            >
              {isUpdatingPassword ? 'Updating…' : 'Save Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminLayout;
