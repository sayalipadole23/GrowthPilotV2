import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, UserPlus, CheckCircle2 } from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../api/client';

export default function SignupPage() {
  const { signup } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    department: 'Digital Marketing',
    designation: 'Team Member',
    password: '',
    confirmPassword: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const set = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) {
      return toast.warning('Password must be at least 8 characters.');
    }
    if (form.password !== form.confirmPassword) {
      return toast.warning('Passwords do not match.');
    }

    setSubmitting(true);
    try {
      await signup({
        fullName: form.fullName.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        department: form.department.trim(),
        designation: form.designation.trim(),
        password: form.password,
      });
      toast.success('Account created! Your personal folders are ready.');
      navigate('/');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101010] hero-grid-bg flex items-center justify-center p-5 py-10">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl"
      >
        <div className="flex justify-center mb-7">
          <Logo size="lg" dark subtitle="Individual Team Registration" />
        </div>

        <div className="bg-white rounded-3xl p-7 sm:p-9 shadow-2xl border border-black/10">
          <div className="mb-6">
            <h2 className="text-2xl font-extrabold text-[#101010]">Create Your Team Account</h2>
            <p className="text-sm text-black/55 mt-1">
              Every team member receives a unique User ID and private workspace folders.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="gp-label">Full Name</label>
                <input required value={form.fullName} onChange={set('fullName')} placeholder="Sayali Deshmukh" className="gp-input" />
              </div>
              <div>
                <label className="gp-label">Username</label>
                <input required value={form.username} onChange={set('username')} placeholder="sayali.d" className="gp-input" />
              </div>
            </div>

            <div>
              <label className="gp-label">Email Address</label>
              <input required type="email" value={form.email} onChange={set('email')} placeholder="sayali@agency.com" className="gp-input" />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="gp-label">Department</label>
                <input value={form.department} onChange={set('department')} placeholder="Social Media / Video" className="gp-input" />
              </div>
              <div>
                <label className="gp-label">Designation</label>
                <input value={form.designation} onChange={set('designation')} placeholder="Content Editor" className="gp-input" />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="gp-label">Password</label>
                <div className="relative">
                  <input
                    required
                    type={showPw ? 'text' : 'password'}
                    value={form.password}
                    onChange={set('password')}
                    placeholder="Min. 8 characters"
                    className="gp-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-black/40 hover:text-black"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="gp-label">Confirm Password</label>
                <input
                  required
                  type={showPw ? 'text' : 'password'}
                  value={form.confirmPassword}
                  onChange={set('confirmPassword')}
                  placeholder="Re-enter password"
                  className="gp-input"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#FFF3E8] border border-orange-200 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#E85D04]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Standard team member (<strong>Admin</strong>) accounts auto-create folders for Instagram Reels, YouTube Videos, Client Projects, and Social Media Creatives. Superadmin accounts cannot be created via public signup.
              </span>
            </div>

            <button type="submit" disabled={submitting} className="btn-orange w-full py-3 mt-1">
              <UserPlus className="w-4 h-4" />
              {submitting ? 'Creating Account...' : 'Create Account & Launch Workspace'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-black/60">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-[#FF6B00] hover:text-[#E85D04]">
              Sign in here
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
