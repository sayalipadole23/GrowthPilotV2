import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ArrowRight, ShieldCheck, FolderKanban, Sparkles, Lock } from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../api/client';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      return toast.warning('Please enter your email/username and password.');
    }
    setSubmitting(true);
    try {
      const result = await login({ identifier: identifier.trim(), password, rememberMe });
      if (result.requiresActivation) {
        toast.info('First-time login detected! Create your personal team account.');
        navigate('/activate');
      } else {
        toast.success(`Welcome back, ${result.user.fullName}!`);
        navigate('/');
      }
    } catch (err) {
      toast.error(getApiError(err, 'Login failed. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#101010]">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 hero-grid-bg relative flex-col justify-between p-12 text-white overflow-hidden">
        <div>
          <Logo size="lg" dark subtitle="Internal Agency Operating System" />
        </div>

        <div className="max-w-xl space-y-6 my-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.07] border border-white/10 text-xs font-semibold text-[#FF8C32]">
            <Sparkles className="w-3.5 h-3.5" /> Built for Modern Digital Marketing Teams
          </div>
          <h1 className="text-4xl xl:text-5xl font-extrabold leading-[1.1] tracking-tight">
            One Hub for Every <span className="orange-gradient-text">Reel, Campaign & Creative.</span>
          </h1>
          <p className="text-white/65 text-base leading-relaxed">
            Organize team projects in structured folders, track shared activity in real time, categorize deliveries automatically month-by-month, and keep every asset protected with role-based security.
          </p>

          <div className="grid sm:grid-cols-3 gap-4 pt-4">
            {[
              { icon: FolderKanban, title: 'Smart Folders', desc: 'Personal & shared hierarchy' },
              { icon: ShieldCheck, title: 'Audit Security', desc: 'Immutable backend logs' },
              { icon: Sparkles, title: 'GrowthPilot AI', desc: 'Built-in platform help' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
                  <div className="w-9 h-9 rounded-xl bg-[#FF6B00]/20 text-[#FF8C32] flex items-center justify-center mb-3">
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="text-sm font-bold text-white">{item.title}</p>
                  <p className="text-xs text-white/50 mt-0.5">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-white/35">
          © {new Date().getFullYear()} GROWTHPILOT Internal Workspace • Encrypted JWT & HttpOnly Session Protection
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-6 xl:col-span-5 bg-[#F7F7F7] flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-md"
        >
          <div className="lg:hidden mb-8 flex justify-center">
            <Logo size="lg" dark={false} subtitle="Digital Agency Workspace" />
          </div>

          <div className="gp-card p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#101010]">Sign in to GROWTHPILOT</h2>
              <p className="text-sm text-black/55 mt-1">
                Use your individual account or your first-time temporary team credentials.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="gp-label">Email or Username</label>
                <input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="sayali or sayali@agency.com"
                  className="gp-input"
                />
              </div>

              <div>
                <label className="gp-label">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="gp-input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-black/40 hover:text-black"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-black/70 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-black/20 text-[#FF6B00] focus:ring-[#FF6B00]"
                  />
                  Remember me
                </label>
                <Link to="/forgot-password" className="text-xs font-semibold text-[#FF6B00] hover:text-[#E85D04]">
                  Forgot Password?
                </Link>
              </div>

              <button type="submit" disabled={submitting} className="btn-orange w-full py-3 mt-2">
                {submitting ? 'Signing in...' : 'Login to Workspace'}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-black/[0.06] text-center space-y-3">
              <p className="text-xs text-black/60">
                New team member?{' '}
                <Link to="/signup" className="font-bold text-[#FF6B00] hover:text-[#E85D04]">
                  Create your individual account
                </Link>
              </p>
              <div className="inline-flex items-center gap-1.5 text-[11px] text-black/45 bg-[#F7F7F7] px-3 py-1.5 rounded-full">
                <Lock className="w-3 h-3 text-[#FF6B00]" />
                Individual identities enforced for secure activity tracking
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
