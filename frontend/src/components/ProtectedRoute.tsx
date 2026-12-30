import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAgri } from '../context/AgriContext';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authLoading } = useAgri();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-agri-50 text-sm font-bold text-agri-800">
        Verifying farmer session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};
