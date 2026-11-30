import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mocka o módulo da API e o contexto de autenticação.
vi.mock('../services/api', () => ({
  api: { post: vi.fn() },
  getApiErrorMessage: (_e: unknown, fallback: string) => fallback,
  API_URL: 'http://localhost:8000',
}));

const auth = vi.hoisted(() => ({
  login: vi.fn(),
  sessionExpired: false,
  sessionUnavailable: false,
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => auth,
}));

import { api } from '../services/api';
import { Auth } from '../pages/Auth';

const mockedApi = vi.mocked(api.post);

describe('Auth', () => {
  beforeEach(() => {
    mockedApi.mockReset();
    auth.login.mockReset().mockResolvedValue(undefined);
    auth.sessionExpired = false;
    auth.sessionUnavailable = false;
  });

  it('envia login como formulário urlencoded e chama login(token)', async () => {
    mockedApi.mockResolvedValueOnce({ data: { access_token: 'token-123', token_type: 'bearer' } });
    const user = userEvent.setup();

    render(<Auth />);
    await user.type(screen.getByLabelText(/e-mail/i), 'user@email.com');
    await user.type(screen.getByLabelText(/senha/i), 'password123');
    await user.click(screen.getByRole('button', { name: /^entrar$/i }));

    await waitFor(() => {
      const [url, body, config] = mockedApi.mock.calls[0];
      expect(url).toBe('/auth/login');
      expect(config?.headers).toEqual({ 'Content-Type': 'application/x-www-form-urlencoded' });
      expect(String(body)).toContain('user%40email.com');
      expect(auth.login).toHaveBeenCalledWith('token-123');
    });
  });

  it('mostra mensagem de erro quando o login falha', async () => {
    mockedApi.mockRejectedValueOnce(new Error('fail'));
    const user = userEvent.setup();

    render(<Auth />);
    await user.type(screen.getByLabelText(/e-mail/i), 'user@email.com');
    await user.type(screen.getByLabelText(/senha/i), 'errada');
    await user.click(screen.getByRole('button', { name: /^entrar$/i }));

    // A mensagem precisa aparecer: "continuar na tela de login" sozinho não
    // prova que o usuário foi informado da falha.
    expect(
      await screen.findByText('Erro na autenticação. Verifique seus dados.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^entrar$/i })).toBeInTheDocument();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('distingue sessão expirada de serviço indisponível', () => {
    auth.sessionExpired = true;
    const { unmount } = render(<Auth />);
    expect(screen.getByText(/sua sessão expirou/i)).toBeInTheDocument();
    unmount();

    auth.sessionExpired = false;
    auth.sessionUnavailable = true;
    render(<Auth />);
    expect(screen.getByText(/serviço está indisponível/i)).toBeInTheDocument();
    expect(screen.queryByText(/sua sessão expirou/i)).not.toBeInTheDocument();
  });

  it('cadastro bem-sucedido volta para o login', async () => {
    mockedApi.mockResolvedValueOnce({ data: {} });
    const user = userEvent.setup();

    render(<Auth />);
    await user.click(screen.getByRole('button', { name: /cadastre-se$/i }));

    await user.type(screen.getByLabelText(/nome/i), 'Pedro');
    await user.type(screen.getByLabelText(/e-mail/i), 'novo@email.com');
    await user.type(screen.getByLabelText(/senha/i), 'password123');
    await user.click(screen.getByRole('button', { name: /^cadastrar$/i }));

    await waitFor(() => {
      // Após cadastro bem-sucedido, volta para o formulário de login.
      expect(screen.getByRole('button', { name: /^entrar$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cadastre-se$/i })).toBeInTheDocument();
    });
  });

  it('normaliza o e-mail para minúsculas no cadastro', async () => {
    mockedApi.mockResolvedValueOnce({ data: {} });
    const user = userEvent.setup();

    render(<Auth />);
    await user.click(screen.getByRole('button', { name: /cadastre-se$/i }));
    await user.type(screen.getByLabelText(/nome/i), 'Pedro');
    await user.type(screen.getByLabelText(/e-mail/i), '  Novo@Email.COM ');
    await user.type(screen.getByLabelText(/senha/i), 'password123');
    await user.click(screen.getByRole('button', { name: /^cadastrar$/i }));

    await waitFor(() => {
      expect(mockedApi).toHaveBeenCalledWith('/auth/register', {
        name: 'Pedro',
        email: 'novo@email.com',
        password: 'password123',
      });
    });
  });

  it('não envia cadastro com senha acima de 72 bytes (F7)', async () => {
    const user = userEvent.setup();
    render(<Auth />);
    await user.click(screen.getByRole('button', { name: /cadastre-se$/i }));
    await user.type(screen.getByLabelText(/nome/i), 'Pedro');
    await user.type(screen.getByLabelText(/e-mail/i), 'novo@email.com');
    // 37 acentos = 74 bytes, mas só 37 caracteres: `maxLength` não pegaria.
    await user.type(screen.getByLabelText(/senha/i), 'á'.repeat(37));
    await user.click(screen.getByRole('button', { name: /^cadastrar$/i }));

    await waitFor(() => {
      expect(screen.getByText(/72 bytes/i)).toBeInTheDocument();
    });
    expect(mockedApi).not.toHaveBeenCalled();
  });
});
