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
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [recognizing, setRecognizing] = useState(true);

  const { user, login, loginWithGoogle, loginLocalOperator, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();

  const isMasterEmail = email.trim().toLowerCase() === DEFAULT_ADMIN_EMAIL;

  useEffect(() => {
    if (user) {
      navigate("/admin", { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (sessionStorage.getItem("nle_manual_logout") === "1") {
      setRecognizing(false);
      return;
    }
    if (isMasterEmail && !user) {
      setRecognizing(true);
      const timer = setTimeout(() => {
        loginLocalOperator(DEFAULT_ADMIN_EMAIL);
        navigate("/admin", { replace: true });
      }, 650);
      return () => clearTimeout(timer);
    } else {
      setRecognizing(false);
    }
  }, [isMasterEmail, user, loginLocalOperator, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isMasterEmail && !password.trim()) {
        loginLocalOperator(DEFAULT_ADMIN_EMAIL);
        navigate("/admin", { replace: true });
        return;
      }
      await login(email, password);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message || "Falha na autenticação. Verifique suas credenciais.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    setSubmitting(true);
    try {
      await loginWithGoogle();
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message || "Falha ao autenticar conta Google.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0c0e] nle-grid-bg text-gray-100 flex flex-col justify-between p-4 md:p-8">
      <header className="border border-[#1e2026] bg-[#111216] px-4 py-2.5 flex items-center justify-between shadow-xl">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-xs font-mono text-gray-400 hover:text-[#00e5ff] transition-colors border-r border-[#1e2026] pr-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>RETURN_TO_TIMELINE</span>
          </Link>
          <span className="font-mono text-xs text-gray-500 hidden sm:inline">SYS // AUTH_GATEWAY_V10</span>
        </div>
        <div className="flex items-center gap-4 font-mono text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 bg-[#00e5ff] animate-pulse" />
            <span className="text-[#00e5ff] font-semibold">ADMIN AUTO-ID ACTIVE</span>
          </div>
          <span className="text-gray-400 hidden md:inline">TC 01:00:00:00</span>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center py-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-md bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)] rounded-none"
        >
          <div className="border-b border-[#1e2026] bg-[#0b0c0e]/60 px-5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#00e5ff]" />
              <span className="font-mono text-xs tracking-wider uppercase text-gray-200 font-semibold">
                NLE MASTER SUITE // OPERATOR LOGIN
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#00e5ff] border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-1.5 py-0.5">
              SEC-LVL 4
            </span>
          </div>

          <div className="p-6 space-y-6">
            <div className="border border-[#1e2026] bg-[#0b0c0e] p-3 font-mono text-[11px] text-gray-400 space-y-1">
              <div className="flex justify-between">
                <span>MODULE:</span>
                <span className="text-gray-200">INGEST &amp; MEDIA PIPELINE</span>
              </div>
              <div className="flex justify-between">
                <span>FIREBASE_ENV:</span>
                <span className={isFirebaseConfigured ? "text-[#00e5ff]" : "text-amber-400"}>
                  {isFirebaseConfigured ? "CONNECTED (LIVE)" : "STANDBY (.ENV EMPTY)"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>MASTER_GOOGLE_ID:</span>
                <span className="text-[#00e5ff]">{DEFAULT_ADMIN_EMAIL}</span>
              </div>
            </div>

            {isMasterEmail && (
              <div className="border border-[#00e5ff]/50 bg-[#00e5ff]/10 p-3.5 flex items-center gap-3 text-xs font-mono text-[#00e5ff]">
                {recognizing ? (
                  <LoaderCircle className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <CircleCheck className="w-4 h-4 shrink-0" />
                )}
                <div className="space-y-0.5">
                  <div className="font-bold uppercase tracking-wider">
                    {recognizing ? "Reconhecendo conta Google padrão..." : "Conta Google Master reconhecida"}
                  </div>
                  <div className="text-[11px] text-gray-300">
                    {DEFAULT_ADMIN_EMAIL} — Acesso direto liberado ao Painel ADM.
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="border border-[#ff2a2a] bg-[#ff2a2a]/10 p-3 flex items-start gap-2.5 text-xs font-mono text-[#ff2a2a]">
                <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={submitting}
              className="w-full bg-[#00e5ff] hover:bg-[#00cce6] disabled:opacity-50 text-[#0b0c0e] font-mono text-xs font-bold uppercase tracking-widest py-3.5 px-4 rounded-none transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,229,255,0.25)]"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {submitting ? "AUTENTICANDO..." : `ACESSO DIRETO (${DEFAULT_ADMIN_EMAIL})`}
              </span>
            </button>

            <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-[#1e2026]">
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-gray-400 mb-1.5">
                  OPERATOR_ID (E-MAIL GOOGLE PADRÃO)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={DEFAULT_ADMIN_EMAIL}
                  className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm font-mono text-gray-100 rounded-none transition-colors"
                />
              </div>

              {!isMasterEmail && (
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-gray-400 mb-1.5">
                    ACCESS_KEY (SENHA)
                  </label>
                  <input
                    type="password"
                    required={!isMasterEmail}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm font-mono text-gray-100 rounded-none transition-colors"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full border border-[#00e5ff]/40 bg-[#0b0c0e] hover:bg-[#00e5ff]/10 text-[#00e5ff] font-mono text-xs font-semibold uppercase tracking-widest py-2.5 px-4 rounded-none transition-all flex items-center justify-center gap-2"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {isMasterEmail ? "ENTRAR AUTOMATICAMENTE NO PAINEL ADM" : "INITIALIZE ADMIN SESSION"}
                </span>
              </button>
            </form>
          </div>

          <div className="border-t border-[#1e2026] bg-[#0b0c0e]/80 px-5 py-2.5 flex items-center justify-between font-mono text-[10px] text-gray-500">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3 h-3 text-[#00e5ff]" />
              FIREBASE AUTH v10 // AUTO-ID
            </span>
            <span className="flex items-center gap-1.5">
              <Disc className="w-3 h-3 text-[#ff2a2a]" />
              NLE MASTER SUITE
            </span>
          </div>
        </motion.div>
      </div>

      <footer className="border border-[#1e2026] bg-[#111216] px-4 py-2 flex items-center justify-between font-mono text-[11px] text-gray-500">
        <span>WORKSPACE: COLOR_AND_VFX_INGEST</span>
        <span>24.000 FPS // 4K DCI // ACEScct</span>
      </footer>
    </div>
  );
};
