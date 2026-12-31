import React, { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Layers,
  ClipboardCheck,
  Archive
} from 'lucide-react';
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
  const [showPassword, setShowPassword] = useState(false);
  const [showDemo, setShowDemo] = useState(true);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();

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
    <div className="min-h-screen bg-brand-bg flex flex-col lg:flex-row">
      {/* Left Institutional Academic Panel */}
      <aside className="lg:w-[46%] xl:w-[44%] bg-brand-navy text-white px-6 py-10 sm:px-12 lg:px-14 lg:py-16 flex flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 2px 2px, #ffffff 1px, transparent 0)',
            backgroundSize: '28px 28px'
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-brand-accent/20 blur-3xl"
        />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-300 shadow-sm">
              <Award className="w-7 h-7" aria-hidden="true" />
            </div>
            <div>
              <span className="block font-serif text-2xl font-bold tracking-tight text-white">
                ACCREDO
              </span>
              <span className="block text-[11px] uppercase tracking-[0.16em] text-slate-300 font-medium">
                NAAC Accreditation Portal
              </span>
            </div>
          </div>

          <div className="mt-10 lg:mt-16 max-w-md">
            <div className="h-0.5 w-12 bg-amber-400/90 mb-5" aria-hidden="true" />
            <h1 className="font-serif text-2xl sm:text-3xl font-bold leading-snug tracking-tight text-white">
              Institutional Quality and Evidence Tracking System
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              A unified academic governance workspace for documenting departmental activities,
              verifying Key Metric Indicators (KMI), and maintaining an audit-ready NAAC
              Central Repository.
            </p>
          </div>

          <dl className="mt-10 space-y-4 max-w-md hidden sm:block">
            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center flex-shrink-0 text-amber-300 mt-0.5">
                <Layers className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <dt className="text-xs font-semibold text-white">NAAC Criteria 1–10 Alignment</dt>
                <dd className="text-xs text-slate-300 mt-0.5">
                  Structured mapping from Criterion to Key Indicator, Metric, and Sub-Metric.
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center flex-shrink-0 text-amber-300 mt-0.5">
                <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <dt className="text-xs font-semibold text-white">Multi-Stage Academic Review</dt>
                <dd className="text-xs text-slate-300 mt-0.5">
                  Traceable verification across Faculty, HOD, IQAC Sub-Incharge, Coordinator, and Principal.
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center flex-shrink-0 text-amber-300 mt-0.5">
                <Archive className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <dt className="text-xs font-semibold text-white">Central Evidence Repository</dt>
                <dd className="text-xs text-slate-300 mt-0.5">
                  Role-controlled institutional archive supporting AQAR and SSR submissions.
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-white/10 flex items-center gap-2 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-amber-300 flex-shrink-0" aria-hidden="true" />
          <span>Role-Based Access Control &amp; Encrypted JWT Authentication</span>
        </div>
      </aside>

      {/* Right Sign-In Form Area */}
      <main className="flex-1 flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-14">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-6">
            <span className="inline-flex items-center px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-cyan bg-brand-cyanLight border border-brand-border rounded-md">
              Authorized Institutional Access
            </span>
            <h2 className="mt-3 font-serif text-2xl font-bold text-slate-900 tracking-tight">
              Sign in to your portal
            </h2>
            <p className="mt-1 text-sm text-brand-muted">
              Enter your institutional email address and password to continue.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-brand-border shadow-academic-md p-6 sm:p-8">
            {error && (
              <div
                id={errorId}
                role="alert"
                className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor={emailId} className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Institutional Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <input
                    id={emailId}
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                    placeholder="name@accredo.edu"
                    className="block w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 rounded-lg border border-brand-border bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-colors"
                  />
                </div>
              </div>

              <div>
                <label htmlFor={passwordId} className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <input
                    id={passwordId}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                    placeholder="Enter your password"
                    className="block w-full pl-10 pr-10 py-2.5 text-sm text-slate-900 rounded-lg border border-brand-border bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 focus:border-brand-cyan transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg shadow-sm text-sm font-semibold text-white bg-brand-cyan hover:bg-brand-cyanHover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-cyan transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                    <span>Authenticating…</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Demo Credentials */}
            <div className="mt-6 pt-5 border-t border-brand-border">
              <button
                type="button"
                onClick={() => setShowDemo((v) => !v)}
                aria-expanded={showDemo}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-600 hover:text-brand-cyan transition-colors"
              >
                <span className="uppercase tracking-wider text-[11px]">Evaluation Credentials</span>
                {showDemo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showDemo && (
                <div className="mt-3 space-y-2">
                  {DEMO_ACCOUNTS.map((d) => (
                    <button
                      key={d.email}
                      type="button"
                      onClick={() => handleFillDemo(d.email, d.password)}
                      className="w-full text-left px-3 py-2 bg-slate-50 hover:bg-brand-cyanLight rounded-lg border border-brand-border text-xs transition-colors flex items-center justify-between gap-2 group"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800 group-hover:text-brand-cyan block truncate">
                          {d.label}
                        </span>
                        <span className="text-[11px] text-brand-muted font-mono block truncate">
                          {d.email} / {d.password}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-brand-cyan flex-shrink-0">
                        Auto-fill
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Login;
