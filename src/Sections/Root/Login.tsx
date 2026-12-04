import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../../appwrite/Auth';
import {
  Hash,
  Lock,
  ArrowRight,
  BookOpen,
  Users,
  Eye,
  EyeOff,
  Loader2,
  Ghost
} from 'lucide-react';
import logo from '../../assets/icons/logo.png';

export default function Login() {
  const [campusId, setCampusId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await auth.loginWithCampusId(campusId.trim(), password);
      navigate('/admin');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#fbfbfc] font-['Poppins'] text-slate-800 antialiased selection:bg-indigo-100 selection:text-indigo-900 lg:grid lg:grid-cols-12">
      {/* Soft ambient background accent */}
      <div className="pointer-events-none fixed right-12 top-12 h-72 w-72 rounded-full bg-indigo-500/5 blur-3xl" />

      {/* Branding Panel */}
      <section className="relative hidden overflow-hidden bg-[#101426] p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-500/20 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-indigo-400/10 blur-[120px]" />

        <div className="relative z-10">
          <div className="mb-14 flex items-center gap-3">
            <img
              src={logo}
              alt="LectCore logo"
              className="h-10 w-10 rounded-2xl border border-white/10 object-cover shadow-md"
            />
            <div>
              <span className="block text-base font-semibold tracking-tight text-white">
                LectCore
              </span>
            
              <span className="block text-[10px] uppercase tracking-[0.2em] text-indigo-300/75">
                Learning Workspace
              </span>
            </div>
          </div>

          <div className="max-w-md">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
             <Ghost size={12} className="text-indigo-400" />
              Course &amp; cohort portal
            </span>

            <h1 className="text-3xl font-semibold leading-[1.2] tracking-tight text-white xl:text-4xl">
              Welcome back to{' '}
              <span className="text-indigo-400">your workspace.</span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Pick up right where you left off with your courses, materials, and
              enrolled learners.
            </p>
          </div>
        </div>

        <div className="relative z-10 space-y-4 border-t border-white/10 pt-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-400/15 bg-indigo-500/10 text-indigo-300">
              <BookOpen size={16} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-200">
                Materials &amp; assignments
              </p>
              <p className="text-[11px] text-slate-400">
                Slides, deadlines, and submissions in one place
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-400/15 bg-indigo-500/10 text-indigo-300">
              <Users size={16} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-200">
                Classes &amp; community cohorts
              </p>
              <p className="text-[11px] text-slate-400">
                Stay aligned with students and learners
              </p>
            </div>
          </div>

          <p className="pt-3 text-[10px] text-slate-500">
            © {new Date().getFullYear()} LectCore. All rights reserved.
          </p>
        </div>
      </section>

      {/* Login Form Section */}
      <main className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7 lg:px-12">
        <div className="w-full max-w-[420px]">
          {/* Mobile Header */}
          <div className="ml-2 mb-5 flex items-center gap-2.5 lg:hidden">
            <img
              src={logo}
              alt="LectCore logo"
              className="h-9 w-9 rounded-xl border border-slate-200/80 object-cover shadow-2xs"
            />
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              LectCore
            </span>
              
          </div>

          <div className="rounded-[2rem] border border-slate-200/75 bg-white/95 p-6 shadow-[0_12px_36px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:p-8">
            <div className="mb-7">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50/80 text-indigo-600">
                <Lock size={18} />
              </div>

              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                Sign in
              </h2>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 sm:text-[13px]">
                Enter your ID and password to access your account.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-2xl border border-rose-200/80 bg-rose-50/90 px-4 py-3 text-xs font-medium leading-relaxed text-rose-600"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="campusId"
                  className="mb-1.5 block text-[11px] font-semibold tracking-wide text-slate-600"
                >
                  Campus / Account ID
                </label>

                <div className="relative">
                  <Hash
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    id="campusId"
                    type="text"
                    required
                    autoComplete="username"
                    value={campusId}
                    onChange={(e) => {
                      setCampusId(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Matric / Lecturer ID or phone"
                    className="w-full rounded-2xl border border-slate-200/80 bg-slate-50/60 py-3 pl-10 pr-4 text-[13px] font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300/90 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>

                <p className="mt-1.5 text-[10px] text-slate-400">
                  Example: MAT/22/1234, LEC/001, or your registered ID
                </p>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-[11px] font-semibold tracking-wide text-slate-600"
                >
                  Password
                </label>

                <div className="relative">
                  <Lock
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Enter your password"
                    className="w-full rounded-2xl border border-slate-200/80 bg-slate-50/60 py-3 pl-10 pr-11 text-[13px] font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300/90 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all hover:bg-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5 text-center">
              <p className="text-xs text-slate-500">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/sign-up')}
                  className="cursor-pointer font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  Create account
                </button>
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-[10px] text-slate-400">
            Secure sign-in for LectCore accounts
          </p>
        </div>
      </main>
    </div>
  );
}