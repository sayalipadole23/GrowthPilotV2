import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { KeyRound, ArrowLeft, CheckCircle2 } from 'lucide-react';
import Logo from '../../components/common/Logo';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) return toast.warning('Enter your username or email.');
    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { identifier: identifier.trim() });
      setSubmitted(true);
      toast.success('Reset request submitted securely.');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101010] hero-grid-bg flex items-center justify-center p-5">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="flex justify-center mb-7">
          <Logo size="lg" dark subtitle="Account Recovery" />
        </div>

        <div className="bg-white rounded-3xl p-7 sm:p-8 shadow-2xl">
          {submitted ? (
            <div className="text-center space-y-4 py-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-extrabold text-[#101010]">Request Sent to Superadmin</h2>
              <p className="text-sm text-black/60 leading-relaxed">
                If an account matches <strong>{identifier}</strong>, your agency Superadmin has been notified to securely issue you a temporary password reset.
              </p>
              <Link to="/login" className="btn-orange w-full py-2.5">
                Back to Login
              </Link>
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-2xl bg-[#FFF3E8] text-[#FF6B00] flex items-center justify-center mb-4">
                <KeyRound className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-extrabold text-[#101010]">Forgot Password?</h2>
              <p className="text-sm text-black/55 mt-1 mb-6">
                Enter your username or email. For internal agency security, password resets are verified by your Superadmin.
              </p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="gp-label">Email or Username</label>
                  <input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@agency.com or username"
                    className="gp-input"
                  />
                </div>
                <button type="submit" disabled={submitting} className="btn-orange w-full py-3">
                  {submitting ? 'Submitting...' : 'Request Password Reset'}
                </button>
              </form>
              <div className="mt-6 text-center">
                <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-black/60 hover:text-[#FF6B00]">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
                </Link>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
