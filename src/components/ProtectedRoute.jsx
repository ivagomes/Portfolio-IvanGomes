import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] text-[#111115] flex items-center justify-center font-mono text-xs tracking-widest">
        <div className="border border-[#E4E4EC] bg-white px-6 py-4 rounded-2xl shadow-studio flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0055FF] animate-ping" />
          <span>TC 00:00:00:01 // VERIFICANDO CREDENCIAIS DE ESTÚDIO...</span>
        </div>
      </div>
    );
  }

  return user ? children : <Navigate to="/login" replace />;
};
