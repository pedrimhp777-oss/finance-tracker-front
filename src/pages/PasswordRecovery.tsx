import React, { useState } from 'react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Mail, Lock, Wallet, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { PASSWORD_TOO_LONG_MESSAGE, isPasswordTooLong } from '../utils/password';

const THEME = {
  bg: '#080f1d',
  panel: '#111e32',
  border: 'rgba(148,170,202,0.13)',
  green: '#08d49a',
  text: '#f3f7ff',
  muted: '#91a2bd',
  muted2: '#6f829f',
};

const inputStyle: React.CSSProperties = {
  backgroundColor: 'rgba(7,16,31,0.58)',
  border: `1px solid ${THEME.border}`,
};

const inputClass =
  'w-full rounded-lg py-2 pl-9 pr-3 text-sm text-white outline-none transition focus:ring-1';

/**
 * Formulário de solicitação de link (exibido dentro do card de login).
 */
export const ForgotPasswordForm: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/auth/forgot-password', {
        email: email.trim().toLowerCase(),
      });
      setSent(true);
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Não foi possível enviar o link. Tente novamente.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="space-y-4" data-testid="forgot-sent">
        <div
          className="flex items-start gap-3 rounded-lg p-4 border"
          style={{ backgroundColor: 'rgba(8,212,154,0.1)', borderColor: 'rgba(8,212,154,0.3)' }}
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" style={{ color: THEME.green }} />
          <p className="text-sm" style={{ color: THEME.text }}>
            Se existir uma conta com este e-mail, enviamos um link para redefinir
            a senha. O link expira em 30 minutos e só pode ser usado uma vez.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="w-full text-xs transition cursor-pointer"
          style={{ color: THEME.muted }}
        >
          Voltar ao login
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-sm" style={{ color: THEME.muted }}>
        Informe o e-mail da sua conta. Enviaremos um link para você criar uma
        nova senha.
      </p>
      <div>
        <label
          htmlFor="forgot-email"
          className="block text-xs font-medium mb-1"
          style={{ color: THEME.muted }}
        >
          E-mail
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 absolute left-3 top-3" style={{ color: THEME.muted2 }} />
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError('');
            }}
            className={inputClass}
            style={inputStyle}
            placeholder="seu@email.com"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs" style={{ color: '#ff8a94' }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full font-bold py-2.5 rounded-lg transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        style={{ backgroundColor: THEME.green, color: '#04251b' }}
      >
        {submitting ? 'Enviando...' : 'Enviar link de redefinição'}
      </button>

      <button
        type="button"
        onClick={onBack}
        className="w-full text-xs transition cursor-pointer"
        style={{ color: THEME.muted }}
      >
        Voltar ao login
      </button>
    </form>
  );
};

/**
 * Tela de criação de nova senha, aberta pelo link do e-mail
 */
export const ResetPassword: React.FC<{
  token: string;
  onDone: () => void;
}> = ({ token, onDone }) => {
  const { clearSession } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (isPasswordTooLong(password)) {
      setError(PASSWORD_TOO_LONG_MESSAGE);
      return;
    }
    if (password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await api.post('/auth/reset-password', {
        token,
        new_password: password,
      });
      clearSession();
      setDone(true);
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          'Link inválido ou expirado. Solicite um novo.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        backgroundColor: THEME.bg,
        backgroundImage:
          'radial-gradient(ellipse at 83% -12%, rgba(0,190,137,0.12), transparent 34%), radial-gradient(ellipse at 0% 100%, rgba(45,101,198,0.09), transparent 28%)',
      }}
    >
      <div
        className="w-full max-w-md rounded-[18px] border p-8 shadow-xl"
        style={{ backgroundColor: THEME.panel, borderColor: THEME.border }}
      >
        <div className="flex justify-center mb-6">
          <div
            className="p-3 rounded-xl"
            style={{ backgroundColor: 'rgba(8,212,154,0.09)', color: THEME.green }}
          >
            <Wallet className="w-8 h-8" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-center mb-6" style={{ color: THEME.text }}>
          {done ? 'Senha alterada' : 'Criar nova senha'}
        </h2>

        {done ? (
          <div className="space-y-4" data-testid="reset-done">
            <div
              className="flex items-start gap-3 rounded-lg p-4 border"
              style={{ backgroundColor: 'rgba(8,212,154,0.1)', borderColor: 'rgba(8,212,154,0.3)' }}
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" style={{ color: THEME.green }} />
              <p className="text-sm" style={{ color: THEME.text }}>
                Sua senha foi alterada. Por segurança, todas as sessões abertas
                foram encerradas.
              </p>
            </div>
            <button
              type="button"
              onClick={onDone}
              className="w-full font-bold py-2.5 rounded-lg transition cursor-pointer"
              style={{ backgroundColor: THEME.green, color: '#04251b' }}
            >
              Ir para o login
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="reset-password"
                className="block text-xs font-medium mb-1"
                style={{ color: THEME.muted }}
              >
                Nova senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3" style={{ color: THEME.muted2 }} />
                <input
                  id="reset-password"
                  name="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  className={inputClass}
                  style={inputStyle}
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-confirm"
                className="block text-xs font-medium mb-1"
                style={{ color: THEME.muted }}
              >
                Confirme a nova senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3" style={{ color: THEME.muted2 }} />
                <input
                  id="reset-confirm"
                  name="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    if (error) setError('');
                  }}
                  className={inputClass}
                  style={inputStyle}
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs" style={{ color: '#ff8a94' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full font-bold py-2.5 rounded-lg transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ backgroundColor: THEME.green, color: '#04251b' }}
            >
              {submitting ? 'Salvando...' : 'Salvar nova senha'}
            </button>

            <button
              type="button"
              onClick={onDone}
              className="w-full flex items-center justify-center gap-1 text-xs transition cursor-pointer"
              style={{ color: THEME.muted }}
            >
              <ArrowLeft className="w-3 h-3" /> Voltar ao login
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
