import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, BookOpen, Globe } from 'lucide-react';
import AdminHeader from '../../Components/AdminHeader';
import { databases, appwriteConfig, account } from '../../appwrite/Client';




const ComTutorEditCourse = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [courseCode, setCourseCode] = useState<string>('');
  const [courseTitle, setCourseTitle] = useState<string>('');
  const [department, setDepartment] = useState<string>('');
  const [level, setLevel] = useState<string>('100');

  const [loading, setLoading] = useState<boolean>(true);
  const [updating, setUpdating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      fetchCourseData();
    }
  }, [id]);

  const fetchCourseData = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await databases.getDocument(
        appwriteConfig.databaseId,
        appwriteConfig.courseId,
        id!
      );

      setCourseCode(response.courseCode || '');
      setCourseTitle(response.courseTitle || '');
      setDepartment(response.department || '');
      setLevel(response.level || '100');
    } catch (err) {
      console.error('Failed to fetch course:', err);
      setError('Could not load course details.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseTitle.trim() || !department.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    try {
      setUpdating(true);
      setError(null);

      const user = await account.get();
      if (!user) throw new Error('Unauthorized');

      await databases.updateDocument(
        appwriteConfig.databaseId,
        appwriteConfig.courseId,
        id!,
        {
          courseCode: courseCode.trim().toUpperCase(),
          courseTitle: courseTitle.trim(),
          department: department.trim(),
          level,
          university: 'Global Community',
          accessScope: 'community',
          lecturerId: user.$id,
        }
      );

      navigate('/community_tutor/courses');
    } catch (err: any) {
      console.error('Failed to update course:', err);
      setError(err?.message || 'Failed to update course.');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#fbfbfc] px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
        <div className="relative mx-auto w-full max-w-4xl">
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-[#fbfbfc] px-4 py-6 text-slate-800 antialiased selection:bg-indigo-50 selection:text-indigo-900 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute -top-10 left-1/3 h-80 w-80 rounded-full bg-indigo-500/5 blur-3xl" />

      <div className="relative mx-auto w-full max-w-4xl">
        <div className="mb-4">
          <button
            type="button"
            onClick={() => navigate('/community_tutor/courses')}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-500 transition-colors hover:text-indigo-600"
          >
            <ArrowLeft size={16} />
            <span>Back to Community Courses</span>
          </button>
        </div>

        <AdminHeader
          title="Edit Community Course"
          description="Update course details, track level, and department for your community learners."
          icon={<BookOpen size={20} />}
        />

        {error ? (
          <div className="mt-6 rounded-xl border border-rose-200/70 bg-rose-50/80 p-4 text-xs font-medium text-rose-600">
            {error}
          </div>
        ) : (
          <div className="mt-6 rounded-[2rem] border border-slate-200/70 bg-white/90 p-5 shadow-[0_4px_20px_rgb(0,0,0,0.02)] backdrop-blur-xl sm:p-8">
            <form onSubmit={handleUpdate} className="space-y-5">
              <div className="flex items-start gap-3 rounded-2xl border border-indigo-200/60 bg-indigo-50/60 p-4 sm:items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
                  <Globe size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">
                    Global Community Scope
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    Community courses are automatically scoped to{' '}
                    <span className="font-semibold text-indigo-600">community</span>{' '}
                    access for open community learners.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold tracking-wide text-slate-700">
                    Course Code
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. COM 201"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 uppercase"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold tracking-wide text-slate-700">
                    Academic / Track Level
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="100">100 Level</option>
                    <option value="200">200 Level</option>
                    <option value="300">300 Level</option>
                    <option value="400">400 Level</option>
                    <option value="500">500 Level</option>
                    <option value="General">General / Open</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold tracking-wide text-slate-700">
                  Course Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Practical Web Engineering"
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold tracking-wide text-slate-700">
                    Workspace Scope Label
                  </label>
                  <input
                    type="text"
                    required
                    disabled
                    value="Global Community"
                    className="w-full cursor-not-allowed rounded-xl border border-slate-200/80 bg-slate-100 px-4 py-3 text-xs font-semibold text-indigo-600 transition-all"
                  />
                  <p className="text-[10px] text-slate-400">
                    Automatically set to Global Community for community tutors.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold tracking-wide text-slate-700">
                    Department / Track
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Software Engineering"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse items-center justify-end gap-3 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={() => navigate('/community_tutor/courses')}
                  className="w-full cursor-pointer rounded-xl bg-slate-100 px-6 py-3 text-center text-xs font-semibold text-slate-600 transition-all hover:bg-slate-200 sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-xs font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all hover:bg-indigo-700 active:scale-[0.97] disabled:opacity-50 sm:w-auto"
                >
                  {updating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default ComTutorEditCourse;