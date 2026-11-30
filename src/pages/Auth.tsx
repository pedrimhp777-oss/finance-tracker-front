import React, { useState } from 'react';
import { toast, Toaster } from 'react-hot-toast';
import { api, getApiErrorMessage, API_URL } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { ForgotPasswordForm } from './PasswordRecovery';
import { Wallet, Lock, Mail, User as UserIcon, Clock, WifiOff } from 'lucide-react';
import { PASSWORD_TOO_LONG_MESSAGE, isPasswordTooLong } from '../utils/password';

export const Auth: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [showForgot, setShowForgot] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login, sessionExpired, sessionUnavailable } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // O limite do bcrypt é em bytes: sem isso o usuário só descobre no 422.
    if (!isLogin && isPasswordTooLong(password)) {
      toast.error(PASSWORD_TOO_LONG_MESSAGE);
      return;
    }
    setSubmitting(true);
    try {
      if (isLogin) {
        const params = new URLSearchParams();
        params.append('username', email.trim().toLowerCase());
        params.append('password', password);

        const res = await api.post('/auth/login', params, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });

        await login(res.data.access_token);
      } else {
        await api.post('/auth/register', {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        toast.success('Conta criada com sucesso! Faça login.');
        setIsLogin(true);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Erro na autenticação. Verifique seus dados.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: '#1e293b', color: '#f8fafc', border: '1px solid #334155' },
        }}
      />
      <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 w-full max-w-md">
        <div className="flex justify-center mb-6">
          <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-400">
            <Wallet className="w-8 h-8" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-center text-white mb-6">
          {showForgot
            ? 'Recuperar senha'
            : isLogin
              ? 'Entrar no Finance Tracker'
              : 'Criar Conta'}
        </h2>
        {sessionExpired && !showForgot && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300"
          >
            <Clock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Sua sessão expirou. Entre novamente para continuar.</span>
          </div>
        )}
        {sessionUnavailable && !showForgot && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
          >
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Não foi possível verificar sua sessão: o serviço está indisponível.
              Tente novamente em instantes.
            </span>
          </div>
        )}
        {showForgot ? (
          <ForgotPasswordForm onBack={() => setShowForgot(false)} />
        ) : (
        <>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-slate-400 mb-1">Nome</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-white text-sm focus:outline-none focus:border-emerald-500"
                  placeholder="Seu nome"
                />
              </div>
            </div>
          )}
          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-400 mb-1">E-mail</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-white text-sm focus:outline-none focus:border-emerald-500"
                placeholder="seu@email.com"
              />
            </div>
          </div>
          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-400 mb-1">Senha</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-white text-sm focus:outline-none focus:border-emerald-500"
                placeholder="••••••••"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-semibold py-2.5 rounded-lg transition cursor-pointer"
          >
            {submitting ? 'Aguarde...' : isLogin ? 'Entrar' : 'Cadastrar'}
          </button>
        </form>
        {isLogin && (
          <>
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-700" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-slate-800 px-2 text-slate-500">ou</span>
              </div>
            </div>
            <a
              href={`${API_URL}/auth/google/login`}
              className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-slate-900 font-semibold py-2.5 rounded-lg transition cursor-pointer"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Entrar com Google
            </a>
          </>
        )}
        {isLogin && (
          <button
            type="button"
            onClick={() => setShowForgot(true)}
            className="w-full mt-4 text-xs text-slate-400 hover:text-white transition cursor-pointer"
          >
            Esqueci minha senha
          </button>
        )}
        <button
          onClick={() => setIsLogin(!isLogin)}
          className="w-full mt-2 text-xs text-slate-400 hover:text-white transition cursor-pointer"
        >
          {isLogin ? 'Não tem uma conta? Cadastre-se' : 'Já tem conta? Faça login'}
        </button>
        </>
        )}
      </div>
    </div>
  );
};

