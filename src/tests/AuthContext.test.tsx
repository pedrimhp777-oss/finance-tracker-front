import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  getApiErrorMessage: (_e: unknown, fallback: string) => fallback,
  API_URL: 'http://localhost:8000',
}));

import { api } from '../services/api';
import { AuthProvider, useAuth } from '../contexts/AuthContext';

const mockedGet = vi.mocked(api.get);

const TOKEN_KEY = '@FinanceTracker:token';

/** Captura o contexto dentro do provider para as asserções. */
function Probe() {
  const { user, authenticated, loading, logout, sessionExpired, sessionUnavailable } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="authenticated">{String(authenticated)}</span>
      <span data-testid="user">{user ? user.email : 'none'}</span>
      <span data-testid="sessionExpired">{String(sessionExpired)}</span>
      <span data-testid="sessionUnavailable">{String(sessionUnavailable)}</span>
      <button onClick={logout}>sair</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    mockedGet.mockReset();
    localStorage.clear();
  });
  afterEach(() => {
    localStorage.clear();
  });

  it('restaura a sessão a partir do token salvo', async () => {
    localStorage.setItem(TOKEN_KEY, 'token-valido');
    mockedGet.mockResolvedValueOnce({
      data: { id: 1, name: 'Pedro', email: 'user@email.com' },
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
    expect(screen.getByTestId('authenticated').textContent).toBe('true');
    expect(screen.getByTestId('user').textContent).toBe('user@email.com');
    expect(mockedGet).toHaveBeenCalledWith(
      '/auth/me',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-valido' } }),
    );
  });

  it('falha de rede ao restaurar mantém o token e sinaliza serviço indisponível', async () => {
    localStorage.setItem(TOKEN_KEY, 'token-valido');
    // Sem `response`: erro de rede (DNS, timeout, offline).
    mockedGet.mockRejectedValueOnce(
      Object.assign(new Error('offline'), { isAxiosError: true }),
    );

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
    expect(screen.getByTestId('authenticated').textContent).toBe('false');
    expect(screen.getByTestId('sessionUnavailable').textContent).toBe('true');
    expect(screen.getByTestId('sessionExpired').textContent).toBe('false');
    // A sessão não foi encerrada: o token continua disponível para a próxima
    // tentativa, quando a API voltar.
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token-valido');
  });

  it('5xx ao restaurar também não encerra a sessão', async () => {
    localStorage.setItem(TOKEN_KEY, 'token-valido');
    mockedGet.mockRejectedValueOnce(
      Object.assign(new Error('indisponível'), {
        isAxiosError: true,
        response: { status: 503 },
      }),
    );

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
    expect(screen.getByTestId('sessionUnavailable').textContent).toBe('true');
    expect(screen.getByTestId('sessionExpired').textContent).toBe('false');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token-valido');
  });

  it('401 ao restaurar encerra a sessão e sinaliza expiração', async () => {
    localStorage.setItem(TOKEN_KEY, 'token-valido');
    mockedGet.mockRejectedValueOnce(
      Object.assign(new Error('não autorizado'), {
        isAxiosError: true,
        response: { status: 401 },
      }),
    );

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
    expect(screen.getByTestId('authenticated').textContent).toBe('false');
    expect(screen.getByTestId('sessionExpired').textContent).toBe('true');
    expect(screen.getByTestId('sessionUnavailable').textContent).toBe('false');
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('sem token, inicia desautenticado sem chamar a API', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
    expect(screen.getByTestId('authenticated').textContent).toBe('false');
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('evento de não-autorizado limpa a sessão', async () => {
    localStorage.setItem(TOKEN_KEY, 'token-valido');
    mockedGet.mockResolvedValueOnce({
      data: { id: 1, name: 'Pedro', email: 'user@email.com' },
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('authenticated').textContent).toBe('true');
    });

    await act(async () => {
      window.dispatchEvent(new Event('finance-tracker:unauthorized'));
    });
    await waitFor(() => {
      expect(screen.getByTestId('authenticated').textContent).toBe('false');
    });
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('logout remove o token', async () => {
    localStorage.setItem(TOKEN_KEY, 'token-valido');
    mockedGet.mockResolvedValueOnce({
      data: { id: 1, name: 'Pedro', email: 'user@email.com' },
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('authenticated').textContent).toBe('true');
    });

    await act(async () => {
      screen.getByText('sair').click();
    });
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(screen.getByTestId('authenticated').textContent).toBe('false');
  });

  it('logout revoga a sessão no servidor enviando o token atual', async () => {
    localStorage.setItem(TOKEN_KEY, 'token-valido');
    mockedGet.mockResolvedValueOnce({
      data: { id: 1, name: 'Pedro', email: 'user@email.com' },
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('authenticated').textContent).toBe('true');
    });

    await act(async () => {
      screen.getByText('sair').click();
    });

    const mockedPost = vi.mocked(api.post);
    expect(mockedPost).toHaveBeenCalledWith('/auth/logout', null, {
      headers: { Authorization: 'Bearer token-valido' },
    });
  });

  it('logout limpa a sessão local mesmo se a revogação falhar', async () => {
    localStorage.setItem(TOKEN_KEY, 'token-valido');
    mockedGet.mockResolvedValueOnce({
      data: { id: 1, name: 'Pedro', email: 'user@email.com' },
    });
    vi.mocked(api.post).mockRejectedValueOnce(new Error('rede indisponível'));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('authenticated').textContent).toBe('true');
    });

    await act(async () => {
      screen.getByText('sair').click();
    });

    // Falha no servidor não pode prender o usuário logado no cliente.
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(screen.getByTestId('authenticated').textContent).toBe('false');
  });

  it('não tenta revogar no servidor quando não há token', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });

    await act(async () => {
      screen.getByText('sair').click();
    });

    expect(vi.mocked(api.post)).not.toHaveBeenCalled();
  });
});

describe('useAuth fora do provider (F10)', () => {
  it('estoura com mensagem clara em vez de devolver contexto vazio', () => {
    const Consumidor = () => {
      useAuth();
      return null;
    };

    // React 19 repassa o erro do render; silenciamos o log esperado.
    const silencio = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => render(<Consumidor />)).toThrow(
        'useAuth precisa ser usado dentro de <AuthProvider>.',
      );
    } finally {
      silencio.mockRestore();
    }
  });
});
