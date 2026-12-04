import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../../appwrite/Auth';
import {
  User,
  Phone,
  Hash,
  Mail,
  Lock,
  ArrowRight,
  Building2,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  GraduationCap,
  BookOpen,
  Users,
  ShieldCheck,
  Ghost,
} from 'lucide-react';
import logo from '../../assets/icons/logo.png';

type UserRole =
  | 'student'
  | 'lecturer'
  | 'community_student'
  | 'community_tutor';

interface RoleOption {
  value: UserRole;
  label: string;
  hint: string;
  icon: typeof GraduationCap;
}

const roles: RoleOption[] = [
  {
    value: 'student',
    label: 'Student',
    hint: 'Campus courses & slides',
    icon: GraduationCap,
  },
  {
    value: 'lecturer',
    label: 'Lecturer',
    hint: 'Classes & student rosters',
    icon: BookOpen,
  },
  {
    value: 'community_student',
    label: 'Community Learner',
    hint: 'Open learning cohorts',
    icon: Users,
  },
  {
    value: 'community_tutor',
    label: 'Community Tutor',
    hint: 'Host community tracks',
    icon: ShieldCheck,
  },
];

export default function Signup() {
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>('student');
  const [formData, setFormData] = useState({
    university: 'Mountain Top University (MTU)',
    name: '',
    phone: '',
    campusId: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const isCommunity =
    role === 'community_student' || role === 'community_tutor';
  const activeRole = roles.find((item) => item.value === role);

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    setFormData((prev) => ({ ...prev, campusId: '' }));
    setError('');
  };

  const handleSignup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (formData.password.length < 8) {
      setError('Password should be at least 8 characters long.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      await auth.register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        pass: formData.password,
        phone: formData.phone.trim(),
        campusId: isCommunity
          ? formData.phone.trim()
          : formData.campusId.trim(),
        university: isCommunity
          ? 'Global Community'
          : formData.university,
        role,
      });

      navigate('/admin');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to create account.'
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full rounded-2xl border border-slate-200/80 bg-slate-50/60 py-3 pl-10 pr-4 text-[13px] font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300/90 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10';

  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400';

  const labelClass =
    'mb-1.5 block text-[11px] font-semibold tracking-wide text-slate-600';

  return (
    <div className="relative min-h-screen bg-[#fbfbfc] font-['Poppins'] text-slate-800 antialiased selection:bg-indigo-100 selection:text-indigo-900 lg:grid lg:grid-cols-[0.88fr_1.12fr]">
      {/* Soft ambient background accents */}
      <div className="pointer-events-none fixed right-10 top-10 h-72 w-72 rounded-full bg-indigo-500/5 blur-3xl" />

      {/* Left Brand Panel */}
      <aside className="relative hidden overflow-hidden bg-[#101426] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-indigo-500/20 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-[380px] w-[380px] rounded-full bg-indigo-400/10 blur-[120px]" />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src={logo}
            alt="LectCore"
            className="h-10 w-10 rounded-2xl border border-white/10 object-cover shadow-md"
          />
          <div>
            <span className="block text-base font-semibold tracking-tight">
              LectCore
            </span>
            <span className="block text-[10px] uppercase tracking-[0.2em] text-indigo-300/75">
              Learning Workspace
            </span>
          </div>
        </div>

        <div className="relative z-10 my-auto max-w-md py-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3.5 py-1.5 text-[11px] font-medium text-indigo-300">
            <Ghost size={12} />
            <span>Calm, connected spaces</span>
          </div>

          <h1 className="text-4xl font-semibold leading-[1.15] tracking-tight xl:text-[44px]">
            Learning, made{' '}
            <span className="text-indigo-400">simpler.</span>
          </h1>

          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            Organize course materials, assignments, announcements, and learning
            cohorts in one clean interface.
          </p>

          <div className="mt-8 space-y-3 border-t border-white/10 pt-6 text-xs text-slate-300/90">
            <div className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              <span>Institutional courses and open community tracks</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              <span>Real-time updates and easy roster management</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} LectCore</span>
          <span>Learn. Connect. Grow.</span>
        </div>
      </aside>

      {/* Right Signup Column */}
      <main className="relative z-10 flex min-h-screen items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-[450px] space-y-4">
          {/* Mobile Brand Strip */}
          <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200/75 bg-white/90 px-4 py-2.5 shadow-2xs backdrop-blur-xl lg:hidden">
            <img
              src={logo}
              alt="LectCore"
              className="h-8 w-8 rounded-xl border border-slate-200/80 object-cover"
            />
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              LectCore
            </span>
          </div>

          {/* Contained Header Card */}
          <div className="rounded-3xl border border-slate-200/75 bg-white/95 px-5 py-4 shadow-[0_8px_28px_rgba(15,23,42,0.03)] backdrop-blur-xl sm:px-6 sm:py-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-indigo-600">
              Create account
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Join LectCore
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Pick your account role and enter your details to get started.
            </p>
          </div>

          {/* Contained Access Role Box */}
          <div className="rounded-3xl border border-slate-200/75 bg-white/95 p-4 shadow-[0_8px_28px_rgba(15,23,42,0.03)] backdrop-blur-xl sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-wide text-slate-700">
                Access role
              </span>
              {activeRole && (
                <span className="rounded-full border border-indigo-100 bg-indigo-50/80 px-2.5 py-0.5 text-[10px] font-medium text-indigo-600">
                  {activeRole.hint}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {roles.map(({ value, label, icon: Icon }) => {
                const active = role === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handleRoleChange(value)}
                    aria-pressed={active}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all ${
                      active
                        ? 'border-indigo-300/90 bg-indigo-50/85 text-indigo-700 shadow-2xs ring-3 ring-indigo-500/10'
                        : 'border-slate-200/75 bg-slate-50/50 text-slate-600 hover:border-indigo-200/90 hover:bg-indigo-50/35'
                    }`}
                  >
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200/70 bg-white text-slate-500'
                      }`}
                    >
                      <Icon size={14} />
                    </div>
                    <span className="truncate text-[11px] font-semibold">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Soft Frosted Form Card */}
          <div className="rounded-[2rem] border border-slate-200/75 bg-white/95 p-5 shadow-[0_12px_36px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:p-7">
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-2xl border border-rose-200/80 bg-rose-50/90 px-4 py-3 text-xs font-medium text-rose-600"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSignup} className="space-y-4">
              {!isCommunity && (
                <div>
                  <label className={labelClass}>Institution</label>
                  <div className="relative">
                    <Building2 size={16} className={iconClass} />
                    <select
                      name="university"
                      value={formData.university}
                      onChange={handleChange}
                      className={`${inputClass} cursor-pointer appearance-none pr-10`}
                    >
                      <option value="Mountain Top University (MTU)">
                        Mountain Top University (MTU)
                      </option>
                    </select>
                    <ChevronDown
                      size={15}
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className={labelClass}>Full name</label>
                <div className="relative">
                  <User size={16} className={iconClass} />
                  <input
                    type="text"
                    name="name"
                    required
                    autoComplete="name"
                    value={formData.name}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Your full name"
                  />
                </div>
              </div>

              <div
                className={`grid gap-3 ${
                  isCommunity ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {!isCommunity && (
                  <div className="min-w-0">
                    <label className={labelClass}>
                      {role === 'student' ? 'Matric ID' : 'Lecturer ID'}
                    </label>
                    <div className="relative">
                      <Hash size={16} className={iconClass} />
                      <input
                        type="text"
                        name="campusId"
                        required
                        value={formData.campusId}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder={
                          role === 'student' ? 'MAT/22/...' : 'LEC/001'
                        }
                      />
                    </div>
                  </div>
                )}

                <div className="min-w-0">
                  <label className={labelClass}>Phone number</label>
                  <div className="relative">
                    <Phone size={16} className={iconClass} />
                    <input
                      type="tel"
                      name="phone"
                      required
                      autoComplete="tel"
                      value={formData.phone}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="080..."
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClass}>Email address</label>
                <div className="relative">
                  <Mail size={16} className={iconClass} />
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Password</label>
                <div className="relative">
                  <Lock size={16} className={iconClass} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    required
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={handleChange}
                    className={`${inputClass} pr-11`}
                    placeholder="At least 8 characters"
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

              <div>
                <label className={labelClass}>Confirm password</label>
                <div className="relative">
                  <Lock size={16} className={iconClass} />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    required
                    autoComplete="new-password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className={`${inputClass} pr-11`}
                    placeholder="Re-enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:text-slate-700"
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all hover:bg-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <span>Create account</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-5 text-center">
              <p className="text-xs text-slate-500">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="cursor-pointer font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  Sign in
                </button>
              </p>
            </div>
          </div>

          <p className="pt-1 text-center text-[10px] text-slate-400">
            © {new Date().getFullYear()} LectCore
          </p>
        </div>
      </main>
    </div>
  );
}