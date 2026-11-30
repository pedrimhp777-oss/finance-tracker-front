import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mocka o cliente HTTP. `api.post/put/delete` também são usados pelo hook.
vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  getApiErrorMessage: (_e: unknown, fallback: string) => fallback,
  API_URL: 'http://localhost:8000',
}));

import { api } from '../services/api';
import { useTransactions } from '../hooks/useTransactions';

const mockedGet = vi.mocked(api.get);

function mockListResponse(ids: number[]) {
  return {
    data: ids.map((id) => ({
      id,
      description: `T${id}`,
      amount: '1.00',
      type: 'expense' as const,
      category: 'Outros' as const,
      date: '2026-03-01T02:00:00Z',
    })),
  };
}

const EMPTY_FILTERS = { search: '', category: '', month: '', year: '' };

describe('useTransactions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockedGet.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('não faz requisições antes do debounce de busca', async () => {
    mockedGet.mockImplementation((url: string) => {
      if (url === '/transactions/categories') return Promise.resolve({ data: [] });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 0, total_expense: 0, balance: 0 } });
      return Promise.resolve(mockListResponse([]));
    });

    renderHook(() => useTransactions(EMPTY_FILTERS));
    expect(mockedGet).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    // 4 chamadas: lista + resumo + categorias + anos disponíveis.
    expect(mockedGet).toHaveBeenCalledTimes(4);
  });

  it('loadMore acrescenta a próxima página sem perder a primeira (C1)', async () => {
    mockedGet.mockImplementation(((url: string, config?: { params?: { skip?: number } }) => {
      const skip = config?.params?.skip ?? 0;
      const ids = skip === 0 ? [1, 2] : [3, 4];
      if (url === '/transactions/categories') return Promise.resolve({ data: [] });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 0, total_expense: 2, balance: -2 } });
      return Promise.resolve(mockListResponse(ids));
    }) as typeof api.get);

    const { result } = renderHook(() => useTransactions(EMPTY_FILTERS));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(result.current.transactions.map((t) => t.id)).toEqual([1, 2]);

    await act(async () => {
      await result.current.loadMore();
    });
    // Append: página 1 + página 2, sem substituição.
    expect(result.current.transactions.map((t) => t.id)).toEqual([1, 2, 3, 4]);

    // Requisição repetida da mesma página não gera duplicatas.
    await act(async () => {
      await result.current.loadMore();
    });
    expect(result.current.transactions.map((t) => t.id)).toEqual([1, 2, 3, 4]);
  });

  it('filtra categorias autoritativas do servidor (A2)', async () => {
    mockedGet.mockImplementation((url: string) => {
      if (url === '/transactions/categories')
        return Promise.resolve({
          data: [
            { category: 'Alimentação', total: '150.00' },
            { category: 'Transporte', total: '60.00' },
          ],
        });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 0, total_expense: 210, balance: -210 } });
      return Promise.resolve(mockListResponse([]));
    });

    const { result } = renderHook(() => useTransactions(EMPTY_FILTERS));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(result.current.expensesByCategory).toEqual([
      { category: 'Alimentação', total: 150 },
      { category: 'Transporte', total: 60 },
    ]);
  });

  it('CRUD recarrega os dados da primeira página', async () => {
    mockedGet.mockImplementation((url: string) => {
      if (url === '/transactions/categories') return Promise.resolve({ data: [] });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 0, total_expense: 0, balance: 0 } });
      return Promise.resolve(mockListResponse([]));
    });
    vi.mocked(api.post).mockResolvedValueOnce({ data: {} });

    const { result } = renderHook(() => useTransactions(EMPTY_FILTERS));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    await act(async () => {
      await result.current.createTransaction({
        description: 'Novo',
        amount: 10,
        type: 'expense',
        category: 'Outros',
      });
    });
    expect(api.post).toHaveBeenCalledWith('/transactions/', {
      description: 'Novo',
      amount: 10,
      type: 'expense',
      category: 'Outros',
    });
  });

  it('paginação não ativa o loading de tela cheia (F2)', async () => {
    let releasePage: (value: unknown) => void = () => {};
    const pendingPage = new Promise((resolve) => {
      releasePage = resolve;
    });

    mockedGet.mockImplementation(((url: string, config?: { params?: { skip?: number } }) => {
      if (url === '/transactions/categories') return Promise.resolve({ data: [] });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 0, total_expense: 2, balance: -2 } });
      if (url === '/transactions/years') return Promise.resolve({ data: [2026] });
      const skip = config?.params?.skip ?? 0;
      return skip === 0 ? Promise.resolve(mockListResponse([1, 2])) : pendingPage;
    }) as typeof api.get);

    const { result } = renderHook(() => useTransactions(EMPTY_FILTERS));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(result.current.loading).toBe(false);

    let append: Promise<void> = Promise.resolve();
    act(() => {
      append = result.current.loadMore();
    });
    await act(async () => {
      await Promise.resolve();
    });

    // A tabela continua montada: apenas `loadingMore` liga.
    expect(result.current.loading).toBe(false);
    expect(result.current.loadingMore).toBe(true);
    expect(result.current.transactions.map((t) => t.id)).toEqual([1, 2]);

    await act(async () => {
      releasePage(mockListResponse([3]));
      await append;
    });
    expect(result.current.loadingMore).toBe(false);
    expect(result.current.transactions.map((t) => t.id)).toEqual([1, 2, 3]);
  });

  it('refiltragem mantém os dados na tela e usa `refreshing` (F2)', async () => {
    let releaseSecond: (value: unknown) => void = () => {};
    const pending = new Promise((resolve) => {
      releaseSecond = resolve;
    });
    let listCalls = 0;

    mockedGet.mockImplementation(((url: string) => {
      if (url === '/transactions/categories') return Promise.resolve({ data: [] });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 0, total_expense: 1, balance: -1 } });
      if (url === '/transactions/years') return Promise.resolve({ data: [2026] });
      listCalls += 1;
      return listCalls === 1 ? Promise.resolve(mockListResponse([1])) : pending;
    }) as typeof api.get);

    const { result, rerender } = renderHook(({ f }) => useTransactions(f), {
      initialProps: { f: EMPTY_FILTERS },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(result.current.transactions.map((t) => t.id)).toEqual([1]);

    rerender({ f: { ...EMPTY_FILTERS, search: 'mercado' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(true);
    expect(result.current.transactions.map((t) => t.id)).toEqual([1]);

    await act(async () => {
      releaseSecond(mockListResponse([]));
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.refreshing).toBe(false);
  });

  it('falha ao refiltrar limpa os dados antigos e expõe erro persistente', async () => {
    let falhar = false;

    mockedGet.mockImplementation(((url: string) => {
      if (falhar) return Promise.reject(new Error('rede indisponível'));
      if (url === '/transactions/categories')
        return Promise.resolve({ data: [{ category: 'Outros', total: '10.00' }] });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 100, total_expense: 10, balance: 90 } });
      if (url === '/transactions/years') return Promise.resolve({ data: [2026] });
      return Promise.resolve(mockListResponse([1]));
    }) as typeof api.get);

    const { result, rerender } = renderHook(({ f }) => useTransactions(f), {
      initialProps: { f: EMPTY_FILTERS },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(result.current.transactions.map((t) => t.id)).toEqual([1]);
    expect(result.current.summary.balance).toBe(90);
    expect(result.current.expensesByCategory).toHaveLength(1);

    falhar = true;
    rerender({ f: { ...EMPTY_FILTERS, search: 'mercado' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    // Nada do filtro anterior pode continuar visível como se fosse do novo.
    expect(result.current.transactions).toEqual([]);
    expect(result.current.summary).toEqual({
      total_income: 0,
      total_expense: 0,
      balance: 0,
    });
    expect(result.current.expensesByCategory).toEqual([]);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.error).toBe('Erro ao carregar os dados financeiros.');
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(false);
  });

  it('anos vêm do endpoint, não da página carregada (F3)', async () => {
    const chamadas: string[] = [];
    mockedGet.mockImplementation(((url: string) => {
      chamadas.push(url);
      if (url === '/transactions/years') return Promise.resolve({ data: [2025, 2022, 2019] });
      if (url === '/transactions/categories') return Promise.resolve({ data: [] });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 0, total_expense: 0, balance: 0 } });
      // A página só tem transações de 2025: derivar os anos daqui esconderia
      // 2022 e 2019.
      return Promise.resolve(mockListResponse([1]));
    }) as typeof api.get);

    const { result } = renderHook(() => useTransactions(EMPTY_FILTERS));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(result.current.years).toEqual([2025, 2022, 2019]);
    expect(chamadas).toContain('/transactions/years');
  });

  it('recarrega os anos depois de criar uma transação em outro ano', async () => {
    let anos = [2025];
    mockedGet.mockImplementation(((url: string) => {
      if (url === '/transactions/years') return Promise.resolve({ data: anos });
      if (url === '/transactions/categories') return Promise.resolve({ data: [] });
      if (url === '/transactions/summary')
        return Promise.resolve({ data: { total_income: 0, total_expense: 0, balance: 0 } });
      return Promise.resolve(mockListResponse([]));
    }) as typeof api.get);
    vi.mocked(api.post).mockResolvedValueOnce({ data: {} });

    const { result } = renderHook(() => useTransactions(EMPTY_FILTERS));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(result.current.years).toEqual([2025]);

    anos = [2026, 2025];
    await act(async () => {
      await result.current.createTransaction({
        description: 'Nova',
        amount: 10,
        type: 'expense',
        category: 'Outros',
      });
    });

    expect(result.current.years).toEqual([2026, 2025]);
  });
});
