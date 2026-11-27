import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0c0e] text-gray-200 flex items-center justify-center font-mono text-xs tracking-widest">
        <div className="border border-[#1e2026] bg-[#111216] px-6 py-4 shadow-xl flex items-center gap-3">
          <span className="w-2 h-2 bg-[#00e5ff] animate-ping" />
          <span>TC 00:00:00:01 // VERIFICANDO CREDENCIAIS DE SESSÃO NLE...</span>
        </div>
      </div>
    );
  }

  return user ? children : <Navigate to="/login" replace />;
};
