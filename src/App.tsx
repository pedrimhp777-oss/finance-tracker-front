import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Auth } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { ResetPassword } from './pages/PasswordRecovery';
import { clearResetTokenFromUrl, readResetToken } from './utils/resetLink';
import { clearAccessTokenFromUrl, readAccessToken } from './utils/accessToken';
import { ErrorBoundary } from './components/ErrorBoundary';

const MainContent: React.FC = () => {
  const { authenticated, loading, login } = useAuth();
  const [resetToken, setResetToken] = useState<string | null>(readResetToken);
  const [accessToken, setAccessToken] = useState<string | null>(readAccessToken);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    login(accessToken)
      .then(() => {
        if (active) {
          clearAccessTokenFromUrl();
          setAccessToken(null);
        }
      })
      .catch(() => {
        if (active) {
          clearAccessTokenFromUrl();
          setAccessToken(null);
        }
      });
    return () => {
      active = false;
    };
  }, [accessToken, login]);

  // O link de redefinição tem precedência: mesmo com sessão ativa, o usuário
  // que abriu o e-mail está ali para trocar a senha.
  if (resetToken) {
    return (
      <ResetPassword
        token={resetToken}
        onDone={() => {
          clearResetTokenFromUrl();
          setResetToken(null);
        }}
      />
    );
  }

  if (accessToken) {
    return <div className="min-h-screen bg-slate-900 text-slate-300 flex items-center justify-center">Entrando com Google...</div>;
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-900 text-slate-300 flex items-center justify-center">Verificando sessão...</div>;
  }

  return authenticated ? <Dashboard /> : <Auth />;
};

export default function App() {
  return (
    <AuthProvider>
      {/* Dentro do provider: um erro na interface não derruba a sessão, então
          "Tentar novamente" não exige novo login. */}
      <ErrorBoundary>
        <MainContent />
      </ErrorBoundary>
    </AuthProvider>
  );
}
