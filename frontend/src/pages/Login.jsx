import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Lock, Mail, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { homeFor } from '../config/portals';

// Seeded demo accounts, one per role.
const DEMO_ACCOUNTS = [
  { label: 'System Administrator', email: 'admin@accredo.edu', password: 'Admin@123' },
  { label: 'Faculty (CSE)', email: 'p.sharma@accredo.edu', password: 'Faculty@123' },
  { label: 'Head of Department (CSE)', email: 'hod.cse@accredo.edu', password: 'Faculty@123' },
  { label: 'IQAC Sub-Incharge', email: 'iqac.sub@accredo.edu', password: 'Faculty@123' },
  { label: 'IQAC Coordinator', email: 'iqac.coord@accredo.edu', password: 'Faculty@123' }
];

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const res = await login(email, password);
    setIsLoading(false);

    if (res.success) {
      navigate(homeFor(res.user?.role?.name), { replace: true });
    } else {
      setError(res.message);
    }
  };

  const handleFillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="min-h-screen bg-brand-bg flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Top Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-cyan to-cyan-800 flex items-center justify-center text-white shadow-xl shadow-cyan-900/10 mb-4">
          <Award className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          ACCREDO
        </h2>
        <p className="mt-1 text-xs text-brand-muted font-medium">
          Institutional Quality and Evidence Tracking System
        </p>
        <span className="inline-block mt-2 px-2.5 py-0.5 text-[11px] font-semibold text-brand-cyan bg-cyan-50 rounded-full border border-cyan-100">
          Secure Sign-In
        </span>
      </div>

      {/* Login Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl shadow-slate-200/50 sm:rounded-2xl sm:px-10 border border-brand-border">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Institutional Email
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@accredo.edu"
                  className="block w-full pl-9 pr-3 py-2.5 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-9 pr-3 py-2.5 text-xs rounded-lg border border-brand-border bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center py-2.5 px-4 rounded-lg shadow-sm text-xs font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-cyan transition-colors disabled:opacity-50"
            >
              {isLoading ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
              ) : (
                <ArrowRight className="w-4 h-4 mr-1.5" />
              )}
              {isLoading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          {/* Quick Demo Credentials */}
          <div className="mt-6 pt-5 border-t border-brand-border">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center mb-3">
              One-Click Evaluation Credentials
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => handleFillDemo(d.email, d.password)}
                  className="w-full text-left px-3 py-2 bg-slate-50 hover:bg-cyan-50/60 rounded-lg border border-slate-200 text-xs transition-colors flex items-center justify-between group"
                >
                  <div>
                    <span className="font-medium text-slate-600 group-hover:text-brand-cyan">{d.label}</span>
                    <p className="text-[10px] text-slate-500 font-mono">{d.email} / {d.password}</p>
                  </div>
                  <span className="text-[10px] font-medium text-brand-cyan">Auto-fill</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Security badge */}
        <div className="mt-6 text-center flex items-center justify-center space-x-1.5 text-xs text-brand-muted">
          <ShieldCheck className="w-4 h-4 text-brand-cyan" />
          <span>Role-Based Access Control & Encrypted JWT Security</span>
        </div>
      </div>
    </div>
  );
};

export default Login;
