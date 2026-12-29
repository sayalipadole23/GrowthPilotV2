import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../api/client';

export default function AccountActivationPage() {
  const { pendingActivationToken, activateAccount } = useAuth();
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
  const [submitting, setSubmitting] = useState(false);

  if (!pendingActivationToken) {
    return <Navigate to="/login" replace />;
  }

  const set = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return toast.warning('Password must be at least 8 characters.');
    if (form.password !== form.confirmPassword) return toast.warning('Passwords do not match.');

    setSubmitting(true);
    try {
      await activateAccount({
        activationToken: pendingActivationToken,
        fullName: form.fullName.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        department: form.department.trim(),
        designation: form.designation.trim(),
        password: form.password,
      });
      toast.success('Your individual GROWTHPILOT account is activated!');
      navigate('/');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101010] hero-grid-bg flex items-center justify-center p-5 py-10">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-xl">
        <div className="flex justify-center mb-6">
          <Logo size="lg" dark subtitle="First-Time Account Activation" />
        </div>

        <div className="bg-white rounded-3xl p-7 sm:p-9 shadow-2xl border border-black/10">
          <div className="flex items-start gap-3 mb-6">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF3E8] text-[#FF6B00] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-[#101010]">Set Up Your Personal Account</h2>
              <p className="text-sm text-black/55 mt-0.5">
                Temporary credentials verified! To protect individual activity tracking, please choose your own permanent username and password.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="gp-label">Full Name</label>
                <input required value={form.fullName} onChange={set('fullName')} placeholder="Your full name" className="gp-input" />
              </div>
              <div>
                <label className="gp-label">Personal Username</label>
                <input required value={form.username} onChange={set('username')} placeholder="e.g. rahul.k" className="gp-input" />
              </div>
            </div>

            <div>
              <label className="gp-label">Work Email Address</label>
              <input required type="email" value={form.email} onChange={set('email')} placeholder="you@agency.com" className="gp-input" />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="gp-label">Department</label>
                <input value={form.department} onChange={set('department')} className="gp-input" />
              </div>
              <div>
                <label className="gp-label">Designation</label>
                <input value={form.designation} onChange={set('designation')} className="gp-input" />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="gp-label">New Password</label>
                <input required type="password" value={form.password} onChange={set('password')} placeholder="Min. 8 characters" className="gp-input" />
              </div>
              <div>
                <label className="gp-label">Confirm New Password</label>
                <input required type="password" value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="Confirm password" className="gp-input" />
              </div>
            </div>

            <div className="rounded-xl bg-[#101010] text-white px-4 py-3 flex items-center gap-2.5 text-xs">
              <Sparkles className="w-4 h-4 text-[#FF8C32] shrink-0" />
              <span>Your unique User ID and personal folders (Reels, Videos, Client Projects, Creatives) will be created automatically.</span>
            </div>

            <button type="submit" disabled={submitting} className="btn-orange w-full py-3">
              {submitting ? 'Activating...' : 'Activate Individual Account'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
