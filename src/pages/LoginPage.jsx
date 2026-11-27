import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CircleCheck,
  Cpu,
  Disc,
  LoaderCircle,
  Lock,
  ShieldCheck,
  Terminal,
  TriangleAlert,
} from 'lucide-react';
import { DEFAULT_ADMIN_EMAIL } from '../config/firebase';
import { useAuth } from '../context/AuthContext';

export const LoginPage = () => {
  const [email, setEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [recognizing, setRecognizing] = useState(true);

  const { user, login, loginWithGoogle, loginLocalOperator, isFirebaseConfigured } =
    useAuth();
  const navigate = useNavigate();

  const isMasterEmail = email.trim().toLowerCase() === DEFAULT_ADMIN_EMAIL;

  useEffect(() => {
    if (user) {
      navigate('/admin', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (sessionStorage.getItem('nle_manual_logout') === '1') {
      setRecognizing(false);
      return;
    }
    if (isMasterEmail && !user) {
      setRecognizing(true);
      const timer = setTimeout(() => {
        loginLocalOperator(DEFAULT_ADMIN_EMAIL);
        navigate('/admin', { replace: true });
      }, 650);
      return () => clearTimeout(timer);
    } else {
      setRecognizing(false);
    }
  }, [isMasterEmail, user, loginLocalOperator, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isMasterEmail && !password.trim()) {
        loginLocalOperator(DEFAULT_ADMIN_EMAIL);
        navigate('/admin', { replace: true });
        return;
      }
      await login(email, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Falha na autenticação. Verifique suas credenciais.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Falha ao autenticar conta Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFC] studio-grid-bg text-[#111115] flex flex-col justify-between p-4 md:p-8">
      <header className="border border-[#E4E4EC] bg-white rounded-2xl px-5 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-xs font-mono font-semibold text-[#52525B] hover:text-[#0055FF] transition-colors border-r border-[#E4E4EC] pr-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>VOLTAR AO PORTFÓLIO</span>
          </Link>
          <span className="font-mono text-xs text-[#52525B] hidden sm:inline">
            TECH STUDIO // AUTH GATEWAY
          </span>
        </div>
        <div className="flex items-center gap-4 font-mono text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0055FF] animate-pulse" />
            <span className="text-[#0055FF] font-bold">ADMIN AUTO-ID ACTIVE</span>
          </div>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center py-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-md bg-white border border-[#E4E4EC] shadow-studio rounded-3xl overflow-hidden"
        >
          <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#0055FF]" />
              <span className="font-mono text-xs tracking-wider uppercase text-[#111115] font-extrabold">
                TECH STUDIO // OPERATOR LOGIN
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#0055FF] border border-[#0055FF]/30 bg-[#0055FF]/10 px-2.5 py-0.5 rounded-full font-bold">
              SEC-LVL 4
            </span>
          </div>

          <div className="p-6 space-y-6">
            <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-3.5 font-mono text-[11px] text-[#52525B] space-y-1.5">
              <div className="flex justify-between">
                <span>MODULE:</span>
                <span className="text-[#111115] font-semibold">INGEST &amp; 3D PIPELINE</span>
              </div>
              <div className="flex justify-between">
                <span>FIREBASE_ENV:</span>
                <span
                  className={
                    isFirebaseConfigured
                      ? 'text-[#0055FF] font-bold'
                      : 'text-amber-600 font-bold'
                  }
                >
                  {isFirebaseConfigured ? 'CONNECTED (LIVE)' : 'STANDBY (.ENV EMPTY)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>MASTER_GOOGLE_ID:</span>
                <span className="text-[#0055FF] font-semibold">{DEFAULT_ADMIN_EMAIL}</span>
              </div>
            </div>

            {isMasterEmail && (
              <div className="border border-[#0055FF]/30 bg-[#0055FF]/10 rounded-2xl p-4 flex items-center gap-3 text-xs font-mono text-[#0055FF]">
                {recognizing ? (
                  <LoaderCircle className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <CircleCheck className="w-4 h-4 shrink-0" />
                )}
                <div className="space-y-0.5">
                  <div className="font-bold uppercase tracking-wider">
                    {recognizing
                      ? 'Reconhecendo conta Google padrão...'
                      : 'Conta Google Master reconhecida'}
                  </div>
                  <div className="text-[11px] text-[#52525B]">
                    {DEFAULT_ADMIN_EMAIL} — Acesso direto liberado ao Painel ADM.
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="border border-rose-500/30 bg-rose-500/10 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs font-mono text-rose-600">
                <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={submitting}
              className="w-full bg-[#0055FF] hover:bg-[#0044CC] disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-widest py-3.5 px-4 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#0055FF]/20"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {submitting ? 'AUTENTICANDO...' : `ACESSO DIRETO (${DEFAULT_ADMIN_EMAIL})`}
              </span>
            </button>

            <form
              onSubmit={handleSubmit}
              className="space-y-4 pt-3 border-t border-[#E4E4EC]"
            >
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider font-semibold text-[#52525B] mb-1.5">
                  OPERATOR_ID (E-MAIL GOOGLE PADRÃO)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={DEFAULT_ADMIN_EMAIL}
                  className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm font-mono text-[#111115] rounded-xl transition-colors"
                />
              </div>

              {!isMasterEmail && (
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider font-semibold text-[#52525B] mb-1.5">
                    ACCESS_KEY (SENHA)
                  </label>
                  <input
                    type="password"
                    required={!isMasterEmail}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm font-mono text-[#111115] rounded-xl transition-colors"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full border border-[#0055FF]/30 bg-[#FAFAFC] hover:bg-[#0055FF]/10 text-[#0055FF] font-mono text-xs font-bold uppercase tracking-widest py-3 px-4 rounded-2xl transition-all flex items-center justify-center gap-2"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {isMasterEmail
                    ? 'ENTRAR AUTOMATICAMENTE NO PAINEL ADM'
                    : 'INITIALIZE ADMIN SESSION'}
                </span>
              </button>
            </form>
          </div>

          <div className="border-t border-[#E4E4EC] bg-[#FAFAFC] px-6 py-3 flex items-center justify-between font-mono text-[10px] text-[#52525B]">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#0055FF]" />
              FIREBASE AUTH // AUTO-ID
            </span>
            <span className="flex items-center gap-1.5">
              <Disc className="w-3.5 h-3.5 text-[#EA77FF]" />
              TECH STUDIO FLUIDO
            </span>
          </div>
        </motion.div>
      </div>

      <footer className="border border-[#E4E4EC] bg-white rounded-2xl px-5 py-3 flex items-center justify-between font-mono text-[11px] text-[#52525B] shadow-sm">
        <span>WORKSPACE: TECH_STUDIO_FLUIDO</span>
        <span>24.000 FPS // 4K DCI // ACEScct</span>
      </footer>
    </div>
  );
};
