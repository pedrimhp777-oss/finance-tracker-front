import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import axios from 'axios';
import { api } from '../services/api';
import { AUTH_TOKEN_STORAGE_KEY } from '../constants/storage';
import type { User } from '../types/finance';

interface AuthContextType {
  user: User | null;
  token: string | null;
  authenticated: boolean;
  loading: boolean;
  /** true quando a sessão caiu por 401 (expirou ou foi revogada). */
  sessionExpired: boolean;
  /**
   * true quando o `/auth/me` falhou por rede/5xx: o token continua salvo,
   * mas a sessão não pôde ser validada.
   */
  sessionUnavailable: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
  /** Limpa a sessão apenas no cliente, sem revogar o token no servidor. */
  clearSession: () => void;
}

// null e não `{} as AuthContextType`: um objeto vazio faz `useAuth()` fora do
// provider "funcionar" e quebrar depois, no meio do componente, com
// "user is undefined". O erro precisa aparecer onde o hook foi chamado.
const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    // 401 confirmado pelo interceptor: a sessão não vale mais.
    const expireSession = () => {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      if (active) {
        setToken(null);
        setUser(null);
        setSessionUnavailable(false);
        // Sem este sinal o usuário era devolvido ao login sem explicação,
        // como se tivesse errado a senha.
        setSessionExpired(true);
      }
    };
    window.addEventListener('finance-tracker:unauthorized', expireSession);

    const restoreSession = async () => {
      const storedToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
      if (!storedToken) {
        if (active) setLoading(false);
        return;
      }

      try {
        const { data } = await api.get<User>('/auth/me', {
          headers: { Authorization: `Bearer ${storedToken}` },
        });
        if (active) {
          setToken(storedToken);
          setUser(data);
        }
      } catch (err) {
        // Só um 401 encerra a sessão. Falha de rede/5xx mantém o token: a API
        // pode estar fora do ar e a sessão ainda ser válida. Sem essa
        // distinção, qualquer indisponibilidade virava "Sua sessão expirou".
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          expireSession();
        } else if (active) {
          setSessionUnavailable(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void restoreSession();
    return () => {
      active = false;
      window.removeEventListener('finance-tracker:unauthorized', expireSession);
    };
  }, []);

  /**
   * Limpeza local usada, por exemplo, ao concluir a redefinição de senha: o
   * backend já revogou o token via `token_version`, então chamar `/auth/logout`
   * seria redundante (e falharia com o token recém-invalidado).
   */
  const clearSession = () => {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setSessionExpired(false);
    setSessionUnavailable(false);
  };

  const login = async (newToken: string) => {
    const { data } = await api.get<User>('/auth/me', {
      headers: { Authorization: `Bearer ${newToken}` },
    });
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(data);
    setSessionExpired(false);
    setSessionUnavailable(false);
  };

  const logout = () => {
    // Revogação best-effort no servidor: invalida o token no banco, de modo
    // que uma cópia obtida por terceiros pare de funcionar imediatamente.
    // - Enviamos o header explicitamente porque o interceptor só injeta o
    //   Authorization quando ele já não veio, e o token será removido logo
    //   abaixo (corrida evitada pela captura prévia).
    // - Nunca bloqueia a UI nem impede o logout local em caso de falha.
    const currentToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (currentToken) {
      try {
        void Promise.resolve(
          api.post('/auth/logout', null, {
            headers: { Authorization: `Bearer ${currentToken}` },
          }),
        ).catch(() => undefined);
      } catch {
        // Se a chamada falhar de forma síncrona, o logout local continua.
      }
    }
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setSessionExpired(false);
    setSessionUnavailable(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        authenticated: !!token,
        loading,
        sessionExpired,
        sessionUnavailable,
        login,
        logout,
        clearSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error('useAuth precisa ser usado dentro de <AuthProvider>.');
  }
  return context;
};

