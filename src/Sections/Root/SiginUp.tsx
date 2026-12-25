
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../../appwrite/Auth';
import {
  User, Phone, Hash, Mail, Lock, ArrowRight, Building2,
  ChevronDown, Eye, EyeOff, Loader2, GraduationCap,
  BookOpen, Users, ShieldCheck, Ghost, CheckCircle2, Info,
} from 'lucide-react';
import logo from '../../assets/icons/logo.png';

type UserRole = 'student' | 'lecturer' | 'community_student' | 'community_tutor';

interface RoleOption {
  value: UserRole;
  label: string;
  hint: string;
  icon: typeof GraduationCap;
}

const roles: RoleOption[] = [
  { value: 'student', label: 'Student', hint: 'Campus learning', icon: GraduationCap },
  { value: 'lecturer', label: 'Lecturer', hint: 'Manage classes', icon: BookOpen },
  { value: 'community_student', label: 'Community Learner', hint: 'Open learning', icon: Users },
  { value: 'community_tutor', label: 'Community Tutor', hint: 'Host learning tracks', icon: ShieldCheck },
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

  const isCommunity = role === 'community_student' || role === 'community_tutor';
  const activeRole = roles.find((item) => item.value === role);

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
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
        campusId: isCommunity ? formData.phone.trim() : formData.campusId.trim(),
        university: isCommunity ? 'Global Community' : formData.university,
        role,
      });

      navigate('/admin');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create account.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-4 text-[12px] text-slate-800 outline-none transition-all placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/[0.07]';
  const iconClass = 'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400';
  const labelClass = 'mb-1.5 block text-[11px] font-medium text-slate-600';

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f8f9fc] font-['Poppins'] text-slate-800 antialiased selection:bg-indigo-100 selection:text-indigo-900 lg:grid lg:grid-cols-[0.9fr_1.1fr]">
      <div className="pointer-events-none fixed -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-indigo-400/[0.07] blur-[110px]" />
      <div className="pointer-events-none fixed -bottom-40 left-1/3 h-[400px] w-[400px] rounded-full bg-violet-400/[0.05] blur-[110px]" />

      <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-[#11152a] px-12 py-10 text-white lg:flex xl:px-16">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[500px] w-[500px] rounded-full bg-indigo-500/20 blur-[130px]" />
        <div className="pointer-events-none absolute -bottom-40 -left-40 h-[450px] w-[450px] rounded-full bg-violet-500/10 blur-[130px]" />

        <div className="relative z-10 flex items-center gap-3">
          <img src={logo} alt="LectCore" className="h-10 w-10 rounded-xl border border-white/10 object-cover" />
          <div>
            <h1 className="text-base font-semibold tracking-tight">LectCore</h1>
            <p className="mt-0.5 text-[9px] uppercase tracking-[0.2em] text-indigo-300/70">Learning Workspace</p>
          </div>
        </div>

        <div className="relative z-10 my-auto max-w-md py-12">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1.5 text-[10px] font-medium text-indigo-200">
            <Ghost size={13} /> A better way to learn
          </div>

          <h2 className="text-[42px] font-semibold leading-[1.18] tracking-tight xl:text-[50px]">
            Everything you need to <span className="text-indigo-400">learn and grow.</span>
          </h2>

          <p className="mt-5 max-w-sm text-[13px] leading-7 text-slate-400">
            Your learning space for courses, assignments, announcements and meaningful connections.
          </p>

          <div className="mt-9 space-y-4 border-t border-white/[0.08] pt-6">
            {['Organized learning materials', 'Connected learning communities', 'Simple course and class management'].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <CheckCircle2 size={16} className="shrink-0 text-indigo-400" />
                <span className="text-[11px] text-slate-300">{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/[0.08] pt-5 text-[10px] text-slate-500">
          <span>© {new Date().getFullYear()} LectCore</span>
          <span>Learn. Connect. Grow.</span>
        </div>
      </aside>

      <main className="relative z-10 flex min-h-screen items-center justify-center px-4 py-8 sm:px-8 lg:px-10">
        <div className="w-full max-w-[460px]">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <img src={logo} alt="LectCore" className="h-9 w-9 rounded-xl border border-slate-200 bg-white object-cover" />
            <div>
              <h1 className="text-sm font-semibold text-slate-900">LectCore</h1>
              <p className="text-[10px] text-slate-400">Learning Workspace</p>
            </div>
          </div>

          <div className="mb-5">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-[10px] font-medium text-indigo-600">
              <Ghost size={12} /> GET STARTED
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">Create your account</h2>
            <p className="mt-1.5 text-[12px] text-slate-500">Join LectCore and set up your learning workspace.</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-700">Account type</label>
                  <span className="text-[10px] text-slate-400">Choose your role</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {roles.map(({ value, label, hint, icon: Icon }) => {
                    const active = role === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => handleRoleChange(value)}
                        aria-pressed={active}
                        className={`flex min-h-[66px] cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all duration-200 ${
                          active
                            ? 'border-indigo-300 bg-indigo-50/70 ring-2 ring-indigo-500/[0.06]'
                            : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          <Icon size={15} />
                        </span>
                        <span className="min-w-0">
                          <span className={`block truncate text-[10px] font-semibold ${active ? 'text-indigo-700' : 'text-slate-700'}`}>{label}</span>
                          <span className="mt-0.5 block truncate text-[9px] text-slate-400">{hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isCommunity && (
                <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-3">
                  <Info size={15} className="mt-0.5 shrink-0 text-indigo-600" />
                  <p className="text-[10px] leading-relaxed text-indigo-700">
                    <span className="font-semibold">Quick reminder:</span> When you're signing in as a community learner or community tutor, your phone number will be used as your campus ID.
                  </p>
                </div>
              )}

              {activeRole && (
                <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
                  <activeRole.icon size={13} className="text-indigo-600" />
                  <span className="text-[10px] text-slate-600">Registering as <span className="font-semibold text-slate-800">{activeRole.label}</span></span>
                </div>
              )}

              <div className="border-t border-slate-100" />

              {!isCommunity && (
                <div>
                  <label className={labelClass}>Institution</label>
                  <div className="relative">
                    <Building2 size={15} className={iconClass} />
                    <select name="university" value={formData.university} onChange={handleChange} className={`${inputClass} cursor-pointer appearance-none pr-10`}>
                      <option value="Mountain Top University (MTU)">Mountain Top University (MTU)</option>
                    </select>
                    <ChevronDown size={14} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>
              )}

              <div>
                <label className={labelClass}>Full name</label>
                <div className="relative">
                  <User size={15} className={iconClass} />
                  <input type="text" name="name" required autoComplete="name" value={formData.name} onChange={handleChange} className={inputClass} placeholder="Enter your full name" />
                </div>
              </div>

              <div className={`grid gap-3 ${isCommunity ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {!isCommunity && (
                  <div className="min-w-0">
                    <label className={labelClass}>{role === 'student' ? 'Matriculation ID' : 'Lecturer ID'}</label>
                    <div className="relative">
                      <Hash size={15} className={iconClass} />
                      <input type="text" name="campusId" required value={formData.campusId} onChange={handleChange} className={inputClass} placeholder={role === 'student' ? 'MAT/22/...' : 'LEC/001'} />
                    </div>
                  </div>
                )}

                <div className="min-w-0">
                  <label className={labelClass}>Phone number</label>
                  <div className="relative">
                    <Phone size={15} className={iconClass} />
                    <input type="tel" name="phone" required autoComplete="tel" value={formData.phone} onChange={handleChange} className={inputClass} placeholder="080..." />
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClass}>Email address</label>
                <div className="relative">
                  <Mail size={15} className={iconClass} />
                  <input type="email" name="email" required autoComplete="email" value={formData.email} onChange={handleChange} className={inputClass} placeholder="you@example.com" />
                </div>
              </div>

              <div>
                <label className={labelClass}>Password</label>
                <div className="relative">
                  <Lock size={15} className={iconClass} />
                  <input type={showPassword ? 'text' : 'password'} name="password" required autoComplete="new-password" value={formData.password} onChange={handleChange} className={`${inputClass} pr-11`} placeholder="At least 8 characters" />
                  <button type="button" onClick={() => setShowPassword((prev) => !prev)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label className={labelClass}>Confirm password</label>
                <div className="relative">
                  <Lock size={15} className={iconClass} />
                  <input type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword" required autoComplete="new-password" value={formData.confirmPassword} onChange={handleChange} className={`${inputClass} pr-11`} placeholder="Re-enter your password" />
                  <button type="button" onClick={() => setShowConfirmPassword((prev) => !prev)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {error && (
                <div role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-3 text-[11px] leading-relaxed text-rose-600">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 text-[12px] font-semibold text-white shadow-md shadow-indigo-600/15 transition-all  hover:bg-indigo-700 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60">
                {loading ? <><Loader2 size={16} className="animate-spin" /> Creating account...</> : <>Create account <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></>}
              </button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4 text-center">
              <p className="text-[11px] text-slate-500">
                Already have an account?{' '}
                <button type="button" onClick={() => navigate('/login')} className="cursor-pointer font-semibold text-indigo-600 hover:text-indigo-700">
                  Sign in
                </button>
              </p>
            </div>
          </div>

          <p className="mt-4 text-center text-[10px] text-slate-400">
            © {new Date().getFullYear()} LectCore. All rights reserved.
          </p>
        </div>
      </main>
    </div>
  );
}
