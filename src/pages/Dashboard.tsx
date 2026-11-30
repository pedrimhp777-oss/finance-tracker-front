import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  BarChart3,
  Bell,
  DollarSign,
  Home,
  List,
  Menu,
  Pencil,
  PieChart,
  Plus,
  Settings,
  Tag,
  Download,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTransactions } from '../hooks/useTransactions';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { getApiErrorMessage } from '../services/api';
import { formatCurrency } from '../utils/currency';
import toast, { Toaster } from 'react-hot-toast';
import type { Transaction, TransactionFilters, TransactionPayload } from '../types/finance';

/* ============================ Cores do tema ============================ */
const THEME = {
  bg: '#080f1d',
  panel: '#111e32',
  panelHover: '#192b44',
  border: 'rgba(148,170,202,0.13)',
  text: '#f3f7ff',
  muted: '#91a2bd',
  muted2: '#6f829f',
  green: '#08d49a',
  red: '#ff5967',
  blue: '#4d91ff',
  yellow: '#f4b62d',
  purple: '#a477ff',
} as const;

const CATEGORY_COLOR: Record<string, string> = {
  Alimentação: THEME.green,
  Educação: THEME.red,
  Moradia: THEME.yellow,
  Transporte: THEME.blue,
  Trabalho: THEME.green,
  Outros: THEME.purple,
};

const CATEGORY_TAG: Record<string, { color: string; bg: string }> = {
  Alimentação: { color: '#8ef0cd', bg: 'rgba(8,212,154,0.13)' },
  Educação: { color: '#d6bcff', bg: 'rgba(164,119,255,0.16)' },
  Moradia: { color: '#f6d58b', bg: 'rgba(244,182,45,0.14)' },
  Transporte: { color: '#b9d7ff', bg: 'rgba(77,145,255,0.15)' },
  Trabalho: { color: '#8ef0cd', bg: 'rgba(8,212,154,0.13)' },
  Outros: { color: '#d6bcff', bg: 'rgba(164,119,255,0.16)' },
};

const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<'Entrada' | 'Saída'>('Entrada');

  const [filters, setFilters] = useState<TransactionFilters>({
    search: '',
    category: '',
    month: '',
    year: '',
  });
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [formSession, setFormSession] = useState(0);
  const [toastMsg, setToastMsg] = useState('');
  const [toastShow, setToastShow] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const fecharDialogoDeExclusao = useCallback(() => setDeletingId(null), []);
  const dialogRef = useDialogA11y(deletingId !== null, fecharDialogoDeExclusao);

  const {
    transactions,
    summary,
    expensesByCategory,
    loadingMore,
    hasMore,
    years,
    loadMore,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    exportExcel,
  } = useTransactions(filters);

  const handleFilterChange = (key: keyof TransactionFilters, value: string) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'month' || key === 'year') {
        const m = Number(next.month);
        const y = Number(next.year);
        if (next.month && next.year && next.day) {
          const maxDay = new Date(y, m, 0).getDate();
          if (Number(next.day) > maxDay) next.day = '';
        } else if (!next.month || !next.year) {
          next.day = '';
        }
      }
      return next;
    });
  };

  const handleSaveTransaction = async (payload: TransactionPayload) => {
    setSaving(true);
    try {
      if (editing) {
        await updateTransaction(editing.id, payload);
      } else {
        await createTransaction(payload);
        setFormSession((n) => n + 1);
      }
      setEditing(null);
      showToast(editing ? 'Transação atualizada!' : 'Transação adicionada!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, editing ? 'Erro ao atualizar transação.' : 'Erro ao adicionar transação.'));
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      await exportExcel();
      showToast('Relatório Excel baixado!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Erro ao exportar relatório em Excel.'));
    }
  };

  const confirmDeleteTransaction = async () => {
    if (deletingId === null) return;
    try {
      await deleteTransaction(deletingId);
      if (editing?.id === deletingId) setEditing(null);
      setDeletingId(null);
      showToast('Transação removida.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Erro ao remover transação.'));
      setDeletingId(null);
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastShow(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastShow(false);
    }, 2500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const income = useMemo(
    () => transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    [transactions],
  );
  const expense = useMemo(
    () => transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    [transactions],
  );

  const categoryColor = (category: string) => CATEGORY_COLOR[category] ?? THEME.purple;
  const categoryTag = (category: string) => CATEGORY_TAG[category] ?? CATEGORY_TAG.Outros;

  const dateBR = (value: string) => {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  };

  const escapeHTML = (value: string) =>
    String(value).replace(/[&<>"']/g, (char) => {
      const map: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };
      return map[char] ?? char;
    });

  const donutSegments = useMemo(() => {
    const cats = expensesByCategory.length > 0 ? expensesByCategory : [];
    const total = cats.reduce((s, c) => s + c.total, 0) || 1;
    const cumulative: number[] = [0];
    cats.forEach((c) => {
      cumulative.push(cumulative[cumulative.length - 1] + (c.total / total) * 360);
    });
    return cats.map((c, i) => ({
      cat: c.category,
      start: cumulative[i],
      end: cumulative[i + 1],
      color: categoryColor(c.category),
    }));
  }, [expensesByCategory]);

  const filteredTransactions = useMemo(() => {
    const query = (filters.search ?? '').trim().toLocaleLowerCase('pt-BR');
    const category = filters.category;
    const month = filters.month;
    const year = filters.year;
    const monthNumbers: Record<string, string> = {
      Janeiro: '01',
      Fevereiro: '02',
      Março: '03',
      Abril: '04',
      Maio: '05',
      Junho: '06',
      Julho: '07',
      Agosto: '08',
      Setembro: '09',
      Outubro: '10',
      Novembro: '11',
      Dezembro: '12',
    };
    return transactions
      .filter((t) => {
        const [y, m] = t.date.split('-');
        return (
          (!query ||
            `${t.description} ${t.category}`.toLocaleLowerCase('pt-BR').includes(query)) &&
          (!category || t.category === category) &&
          (!month || m === monthNumbers[month]) &&
          (!year || y === year)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  }, [transactions, filters]);

  return (
    <div className="min-h-screen text-slate-100" style={{ backgroundColor: THEME.bg }}>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#102b2a',
            color: '#dffff4',
            border: '1px solid rgba(8,212,154,0.28)',
          },
        }}
      />

      {/* ============================ Toast ============================ */}
      {toastShow && (
        <div
          className="fixed right-24 bottom-24 z-60 px-4 py-3 rounded-12 border border-green-500/30 bg-[#102b2a] text-green-100 shadow-xl opacity-100 transform translate-y-0 transition-all duration-200"
          role="status"
          aria-live="polite"
        >
          {toastMsg}
        </div>
      )}

      {/* ============================ Sidebar ============================ */}
      {/* No desktop (md+) fica sempre visível; no mobile é drawer que abre
          pelo botão de menu e fecha ao clicar fora ou em um link. */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col w-[252px] bg-slate-950/95 backdrop-blur-md border-r border-slate-800/60 transition-transform duration-300 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <div className="flex items-center gap-3 px-4 py-4 mb-8">
          <div
            className="w-10 h-10 grid place-items-center text-green-400 border border-green-500/30 rounded-3xl bg-green-500/10 shadow-[0_0_28px_rgba(8,212,154,0.09)]"
          >
            <Home className="w-6 h-6" />
          </div>
          <div className="text-sm font-bold tracking-tight leading-tight">
            Finance <span className="text-green-400 block">Tracker</span>
          </div>
        </div>

        <p className="px-4 mb-4 text-xs font-bold tracking-wider text-slate-500 uppercase">Menu principal</p>

        <nav className="space-y-2 px-4">
          <a
            href="#inicio"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-transparent text-slate-300 font-medium bg-green-500/10 shadow-[inset_3px_0_0_rgba(8,212,154,0.7)]"
            aria-current="page"
          >
            <Home className="w-5 h-5 text-green-400 shrink-0" /> Início
          </a>
          <a
            href="#transacoes"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-transparent hover:bg-slate-800/50 text-slate-400 font-medium transition hover:text-white"
          >
            <List className="w-5 h-5 shrink-0" /> Transações
          </a>
          <a
            href="#relatorios"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-transparent hover:bg-slate-800/50 text-slate-400 font-medium transition hover:text-white"
          >
            <BarChart3 className="w-5 h-5 shrink-0" /> Relatórios
          </a>
          <a
            href="#categorias"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-transparent hover:bg-slate-800/50 text-slate-400 font-medium transition hover:text-white"
          >
            <Tag className="w-5 h-5 shrink-0" /> Categorias
          </a>
          <a
            href="#configuracoes"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-transparent hover:bg-slate-800/50 text-slate-400 font-medium transition hover:text-white"
          >
            <Settings className="w-5 h-5 shrink-0" /> Configurações
          </a>
        </nav>

        <div className="mt-auto px-4 py-4">
          <div className="p-4 rounded-xl border border-slate-800/60 bg-slate-900/40">
            <div className="flex items-center gap-2 mb-3 text-green-400">
              <PieChart className="w-5 h-5 shrink-0" />
              <strong className="text-sm">Seu dinheiro, sob controle.</strong>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Acompanhe seus hábitos e tome decisões financeiras com mais clareza.
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_8px_rgba(8,212,154,0.7)]" />
              Sistema operacional
            </span>
            <span>v1.0</span>
          </div>
        </div>
      </aside>

      {/* Mobile menu overlay (só no mobile; no desktop a sidebar é fixa) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ============================ Main ============================ */}
      <main className="relative z-10 md:ml-[252px]">
        <div className="px-4 pt-6 pb-8 md:px-8 max-w-[1800px] mx-auto">

          {/* ============================ Topbar ============================ */}
          <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-8">
            <div className="flex items-center gap-3">
              <button
                className="lg:hidden p-2 rounded-lg hover:bg-slate-800/50 text-slate-300 transition"
                onClick={() => setMobileMenuOpen((p) => !p)}
                aria-label="Abrir menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="w-9 h-9 grid place-items-center text-green-400 rounded-2xl bg-green-500/10">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight leading-tight">
                  Olá, seja bem-vindo de volta!
                </h1>
                <p className="text-xs text-slate-400">
                  Acompanhe suas finanças de forma simples e eficiente.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                className="relative w-9 h-9 rounded-lg border border-slate-800/60 hover:bg-slate-800/50 text-slate-300 transition"
                aria-label="Notificações"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-red-500 border border-slate-950" />
              </button>
              <button
                onClick={logout}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-800/60 bg-slate-900/60 text-slate-200 text-xs font-medium hover:bg-slate-800 transition"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span>{user?.name ?? 'Perfil'}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </header>

          {/* ============================ Stats ============================ */}
          <section aria-label="Resumo financeiro" className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
            <article
              className="relative overflow-hidden p-5 rounded-[18px] border border-slate-800/60 bg-gradient-to-br from-slate-900/90 to-slate-950/80 shadow-xl"
            >
              <div className="absolute right-[-48px] top-[-48px] w-48 h-48 rounded-full bg-green-500/10 blur-[28px]" />
              <div className="relative z-10 flex items-center gap-4">
                <div className="w-12 h-12 grid place-items-center text-green-400 border border-green-500/20 rounded-xl bg-green-500/10">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-1">Entradas</div>
                  <div className="text-lg font-bold tracking-tight text-white" id="incomeTotal">
                    {formatCurrency(summary.total_income)}
                  </div>
                  <div className="text-xs text-green-400 mt-1">
                    <span className="font-bold">↑ 12%</span> em relação ao mês passado
                  </div>
                </div>
              </div>
            </article>

            <article
              className="relative overflow-hidden p-5 rounded-[18px] border border-slate-800/60 bg-gradient-to-br from-slate-900/90 to-slate-950/80 shadow-xl"
            >
              <div className="absolute right-[-48px] top-[-48px] w-48 h-48 rounded-full bg-red-500/10 blur-[28px]" />
              <div className="relative z-10 flex items-center gap-4">
                <div className="w-12 h-12 grid place-items-center text-red-400 border border-red-500/20 rounded-xl bg-red-500/10">
                  <TrendingDown className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-1">Saídas</div>
                  <div className="text-lg font-bold tracking-tight text-white" id="expenseTotal">
                    {formatCurrency(summary.total_expense)}
                  </div>
                  <div className="text-xs text-red-400 mt-1">
                    <span className="font-bold">↑ 8%</span> em relação ao mês passado
                  </div>
                </div>
              </div>
            </article>

            <article
              className="relative overflow-hidden p-5 rounded-[18px] border border-slate-800/60 bg-gradient-to-br from-slate-900/90 to-slate-950/80 shadow-xl"
            >
              <div className="absolute right-[-48px] top-[-48px] w-48 h-48 rounded-full bg-blue-500/10 blur-[28px]" />
              <div className="relative z-10 flex items-center gap-4">
                <div className="w-12 h-12 grid place-items-center text-blue-400 border border-blue-500/20 rounded-xl bg-blue-500/10">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-1">Saldo total</div>
                  <div className="text-lg font-bold tracking-tight text-white" id="balanceTotal">
                    {formatCurrency(summary.balance)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">Mantenha o controle!</div>
                </div>
              </div>
            </article>
          </section>

          {/* ============================ Filters ============================ */}
          <section
            aria-label="Filtros de transações"
            className="rounded-[18px] border border-slate-800/60 bg-slate-900/80 shadow-xl p-4 mb-8"
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-[340px]">
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  viewBox="0 0 24 24"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m16 16 4 4" />
                </svg>
                <input
                  id="searchInput"
                  type="search"
                  placeholder="Buscar transação..."
                  className="w-full h-10 pl-10 pr-3 rounded-lg outline-none border border-slate-700 bg-slate-950/60 text-white transition focus:border-green-500/60 focus:ring-1 focus:ring-green-500/30"
                  value={filters.search ?? ''}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                />
              </div>
              <span className="text-slate-500 mx-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z" />
                </svg>
              </span>
              <select
                id="categoryFilter"
                className="h-10 min-w-[126px] px-2 outline-none border border-slate-700 bg-slate-950/60 text-slate-200 text-xs transition focus:border-green-500/60 focus:ring-1 focus:ring-green-500/30"
                value={filters.category ?? ''}
                onChange={(e) => handleFilterChange('category', e.target.value)}
              >
                <option value="">Todas as categorias</option>
                {MONTHS_PT.length > 0 && null}
                {[
                  'Alimentação',
                  'Educação',
                  'Moradia',
                  'Transporte',
                  'Trabalho',
                  'Outros',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                id="monthFilter"
                className="h-10 min-w-[126px] px-2 outline-none border border-slate-700 bg-slate-950/60 text-slate-200 text-xs transition focus:border-green-500/60 focus:ring-1 focus:ring-green-500/30"
                value={filters.month ?? ''}
                onChange={(e) => handleFilterChange('month', e.target.value)}
              >
                <option value="">Todos os meses</option>
                {MONTHS_PT.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                id="yearFilter"
                className="h-10 min-w-[126px] px-2 outline-none border border-slate-700 bg-slate-950/60 text-slate-200 text-xs transition focus:border-green-500/60 focus:ring-1 focus:ring-green-500/30"
                value={filters.year ?? ''}
                onChange={(e) => handleFilterChange('year', e.target.value)}
              >
                <option value="">Todos os anos</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* ============================ Charts ============================ */}
          <section
            id="relatorios"
            className="grid gap-5 lg:grid-cols-[0.94fr_1.06fr] mb-8"
          >
            {/* Despesas por categoria (donut) */}
            <article className="rounded-[18px] border border-slate-800/60 bg-slate-900/80 shadow-xl p-5">
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-2">
                  <PieChart className="w-5 h-5 text-green-400" />
                  <h2 className="text-sm font-bold">Despesas por categoria</h2>
                </div>
                <button className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-800 bg-slate-950/60 text-slate-300 text-[10px]">
                  Este mês <span className="text-slate-500">▾</span>
                </button>
              </div>
              <div className="flex items-center justify-center gap-6 min-h-[183px]">
                {(() => {
                  const gradient =
                    donutSegments.length > 0
                      ? donutSegments.map((s) => `${s.color} ${s.start}deg ${s.end}deg`).join(', ')
                      : 'rgba(148,170,202,0.1) 0deg 360deg';
                  return (
                    <>
                      <div
                        className="relative w-[166px] h-[166px] rounded-full"
                        style={{
                          background: `conic-gradient(${gradient})`,
                          filter: 'drop-shadow(0 9px 18px rgba(0,0,0,0.2))',
                        }}
                      >
                        <div className="absolute inset-[21px] rounded-full border border-white/2 bg-slate-900" />
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
                          <strong className="text-sm font-bold">{formatCurrency(summary.total_expense)}</strong>
                          <span className="mt-[4px] text-[11px] text-slate-400">Total</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-3 w-[150px]">
                        {donutSegments.length === 0 ? (
                          <span className="text-[11px] text-slate-400">Sem despesas.</span>
                        ) : (
                          donutSegments.map((s) => {
                            const pct = ((s.end - s.start) / 360) * 100;
                            return (
                              <div
                                key={s.cat}
                                className="flex items-center justify-between gap-3 text-[12px]"
                              >
                                <span className="flex items-center gap-2 text-slate-300">
                                  <span className="w-2 h-2 rounded-[3px]" style={{ backgroundColor: s.color }} />
                                  {s.cat}
                                </span>
                                <b className="text-white">{pct.toFixed(1).replace('.', ',')}%</b>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </article>

            {/* Entradas vs Saídas (bar) */}
            <article className="rounded-[18px] border border-slate-800/60 bg-slate-900/80 shadow-xl p-5">
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-green-400" />
                  <h2 className="text-sm font-bold">Entradas vs saídas</h2>
                </div>
                <button className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-800 bg-slate-950/60 text-slate-300 text-[10px]">
                  Este mês <span className="text-slate-500">▾</span>
                </button>
              </div>
              <div className="flex h-[190px] items-end gap-3 pt-1">
                <div className="flex flex-col justify-between p-0.5 text-slate-500 text-[10px] whitespace-nowrap">
                  <span>R$ 3.000</span>
                  <span>R$ 2.000</span>
                  <span>R$ 1.000</span>
                  <span>R$ 0</span>
                </div>
                <div className="relative flex-1 flex items-end justify-evenly border-b border-slate-700/30 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_44px,rgba(135,157,190,0.11)_45px,transparent_46px)]">
                  {[
                    { label: 'Entradas', value: income, color: THEME.green },
                    { label: 'Saídas', value: expense, color: THEME.red },
                  ].map((item) => {
                    const max = Math.max(income, expense, 1);
                    const pct = Math.max(5, (item.value / max) * 100);
                    return (
                      <div key={item.label} className="flex flex-col items-center gap-2 h-full">
                        <span className="text-[11px] font-bold text-white">{formatCurrency(item.value)}</span>
                        <div
                          className="w-[104px] rounded-t-xl rounded-b-none shadow-[0_0_25px_rgba(0,0,0,0.12)]"
                          style={{
                            height: `${pct}%`,
                            background: `linear-gradient(180deg, ${item.color}, ${item.color === THEME.green ? '#04a979' : '#d9344c'})`,
                          }}
                        />
                        <span className="absolute bottom-[-23px] text-[11px] text-slate-400">
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </article>
          </section>

          {/* ============================ Bottom grid: Form + History ============================ */}
          <section
            id="transacoes"
            className="grid gap-5 lg:grid-cols-[minmax(300px,_0.78fr)_minmax(0,_1.42fr)] align-stretch"
          >
            {/* Formulário Nova Transação */}
            <article className="rounded-[18px] border border-slate-800/60 bg-slate-900/80 shadow-xl p-5">
              <div className="flex items-center gap-2 mb-5">
                <Plus className="w-5 h-5 text-green-400" />
                <h2 className="text-sm font-bold">Nova transação</h2>
              </div>
              <div
                className="grid grid-cols-2 gap-3 bg-slate-950/50 border border-slate-800/60 rounded-xl p-1 mb-5"
              >
                <button
                  onClick={() => setSelectedType('Entrada')}
                  className={`px-0 py-[8px] rounded-lg text-sm font-bold transition ${
                    selectedType === 'Entrada'
                      ? 'text-[#05241b] bg-gradient-to-tr from-[#0ce0a4] to-[#00ae7d] shadow-[0_5px_14px_rgba(0,197,140,0.16)]'
                      : 'text-slate-400 bg-transparent'
                  }`}
                >
                  ↗ Entrada
                </button>
                <button
                  onClick={() => setSelectedType('Saída')}
                  className={`px-0 py-[8px] rounded-lg text-sm font-bold transition ${
                    selectedType === 'Saída'
                      ? 'text-white bg-gradient-to-tr from-[#ff6571] to-[#da3e54] shadow-[0_5px_14px_rgba(255,72,92,0.14)]'
                      : 'text-slate-400 bg-transparent'
                  }`}
                >
                  ↘ Saída
                </button>
              </div>

              <form
                key={formSession}
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const formData = new FormData(form);
                  const description = String(formData.get('description') ?? '').trim();
                  const amount = Number(formData.get('amount'));
                  const category = String(formData.get('category') ?? '');
                  const date = String(formData.get('date') ?? '') || new Date().toISOString().slice(0, 10);

                  if (!description || !Number.isFinite(amount) || amount <= 0) {
                    showToast('Preencha a descrição e um valor válido.');
                    return;
                  }

                  void handleSaveTransaction({
                    description,
                    amount,
                    category: category as any,
                    type: selectedType === 'Entrada' ? 'income' : 'expense',
                    date,
                  });
                  form.reset();
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div className="lg:col-span-2">
                  <label htmlFor="description" className="block mb-[7px] text-[11px] font-bold text-slate-300">Descrição</label>
                  <input
                    id="description"
                    name="description"
                    required
                    maxLength={70}
                    placeholder="Ex: Salário, mercado"
                    className="w-full h-[39px] px-2 outline-none border border-slate-700 rounded-lg bg-[#07101f] text-white text-xs transition focus:border-green-500/60 focus:ring-1 focus:ring-green-500/30"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label htmlFor="amount" className="block mb-[7px] text-[11px] font-bold text-slate-300">Valor (R$)</label>
                  <input
                    id="amount"
                    name="amount"
                    type="number"
                    min={0.01}
                    step={0.01}
                    required
                    placeholder="0,00"
                    className="w-full h-[39px] px-2 outline-none border border-slate-700 rounded-lg bg-[#07101f] text-white text-xs transition focus:border-green-500/60 focus:ring-1 focus:ring-green-500/30"
                  />
                </div>
                <div className="lg:col-span-1">
                  <label htmlFor="category" className="block mb-[7px] text-[11px] font-bold text-slate-300">Categoria</label>
                  <select
                    id="category"
                    name="category"
                    className="w-full h-[39px] px-2 outline-none border border-slate-700 rounded-lg bg-[#07101f] text-white text-xs transition focus:border-green-500/60 focus:ring-1 focus:ring-green-500/30"
                  >
                    <option>Outros</option>
                    <option>Alimentação</option>
                    <option>Educação</option>
                    <option>Moradia</option>
                    <option>Transporte</option>
                    <option>Trabalho</option>
                  </select>
                </div>
                <div className="lg:col-span-1">
                  <label htmlFor="date" className="block mb-[7px] text-[11px] font-bold text-slate-300">Data</label>
                  <input
                    id="date"
                    name="date"
                    type="date"
                    className="w-full h-[39px] px-2 outline-none border border-slate-700 rounded-lg bg-[#07101f] text-white text-xs transition focus:border-green-500/60 focus:ring-1 focus:ring-green-500/30"
                  />
                </div>
                <button
                  type="submit"
                  className="lg:col-span-2 w-full h-[42px] mt-[17px] flex items-center justify-center gap-2 text-[#04251b] font-bold text-[12px] border-none rounded-lg bg-gradient-to-tr from-[#0cdda0] to-[#00ad7d] shadow-[0_8px_20px_rgba(0,190,135,0.14)] transition hover:filter hover:brightness-[1.07] active:translate-y-0 cursor-pointer disabled:opacity-80 disabled:cursor-not-allowed"
                  disabled={saving}
                >
                  <Plus className="w-4 h-4" /> Adicionar transação
                </button>
              </form>
            </article>

            {/* Histórico de transações */}
            <article className="rounded-[18px] border border-slate-800/60 bg-slate-900/80 shadow-xl p-5 min-w-0">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-2">
                  <List className="w-5 h-5 text-green-400" />
                  <h2 className="text-sm font-bold">Histórico de transações</h2>
                </div>
                <button
                  onClick={handleExportExcel}
                  className="flex items-center gap-2 px-2.5 py-[8px] rounded-lg border border-slate-800 bg-slate-950/60 text-slate-200 text-[11px] font-medium whitespace-nowrap transition hover:bg-slate-800/50"
                >
                  <Download className="w-3 h-3 text-green-400" /> Exportar CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead>
                    <tr>
                      <th className="pb-[11px] px-[9px] text-[10px] font-bold text-slate-500 border-b border-slate-800 border-t border-slate-800">Descrição</th>
                      <th className="pb-[11px] px-[9px] text-[10px] font-bold text-slate-500 border-b border-slate-800 border-t border-slate-800">Categoria</th>
                      <th className="pb-[11px] px-[9px] text-[10px] font-bold text-slate-500 border-b border-slate-800 border-t border-slate-800">Data</th>
                      <th className="pb-[11px] px-[9px] text-[10px] font-bold text-slate-500 border-b border-slate-800 border-t border-slate-800">Valor</th>
                      <th className="pb-[11px] px-[9px] text-[10px] font-bold text-slate-500 border-b border-slate-800 border-t border-slate-800">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/20">
                    {filteredTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-[28px] text-center text-slate-400 text-sm">
                          Nenhuma transação encontrada.
                        </td>
                      </tr>
                    ) : (
                      filteredTransactions.map((t) => {
                        const tag = categoryTag(t.category);
                        const isIncome = t.type === 'income';
                        return (
                          <tr key={t.id} className="hover:bg-white/5 transition">
                            <td className="p-[12px] px-[9px] text-[11px] font-medium text-white">
                              {escapeHTML(t.description)}
                            </td>
                            <td className="p-[12px] px-[9px] text-[11px]">
                              <span
                                className="inline-flex px-2 py-[1px] rounded-[6px] text-[10px] whitespace-nowrap"
                                style={{
                                  color: tag.color,
                                  backgroundColor: tag.bg,
                                }}
                              >
                                {t.category}
                              </span>
                            </td>
                            <td className="p-[12px] px-[9px] text-[11px] text-slate-400">
                              {dateBR(t.date)}
                            </td>
                            <td className={`p-[12px] px-[9px] text-[11px] font-bold ${isIncome ? 'text-green-400' : 'text-red-400'} whitespace-nowrap`}>
                              {isIncome ? '+ ' : '- '}{formatCurrency(t.amount)}
                            </td>
                            <td className="p-[12px] px-[9px] text-[11px]">
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => setEditing(t)}
                                  className="w-6 h-6 grid place-items-center rounded-[7px] text-slate-400 hover:text-white hover:bg-white/5 transition"
                                  title="Editar"
                                  aria-label={`Editar ${t.description}`}
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => setDeletingId(t.id)}
                                  className="w-6 h-6 grid place-items-center rounded-[7px] text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition"
                                  title="Excluir"
                                  aria-label={`Excluir ${t.description}`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
                {hasMore && (
                  <div className="text-center pt-4">
                    <button
                      onClick={() => void loadMore()}
                      disabled={loadingMore}
                      className="text-slate-400 hover:text-white text-sm underline underline-offset-4 transition disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {loadingMore ? 'Carregando mais...' : 'Carregar mais transações'}
                    </button>
                  </div>
                )}
              </div>
            </article>
          </section>
        </div>
      </main>

      {/* ============================ Delete confirmation dialog ============================ */}
      {deletingId !== null && (
        <div
          ref={dialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
        >
          <div className="bg-slate-800 border border-slate-700 rounded-[18px] p-6 max-w-sm w-full shadow-xl">
            <div className="flex items-center gap-3 text-red-400 mb-3">
              <div className="p-2 rounded-xl bg-red-500/10">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h4 id="delete-dialog-title" className="text-sm font-bold text-white">
                Excluir Transação?
              </h4>
            </div>
            <p className="text-[11px] text-slate-400 mb-5">
              Esta ação é permanente e não poderá ser desfeita no seu histórico financeiro.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeletingId(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-200 bg-slate-700 hover:bg-slate-600 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDeleteTransaction}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-red-500 hover:bg-red-600 transition cursor-pointer"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
