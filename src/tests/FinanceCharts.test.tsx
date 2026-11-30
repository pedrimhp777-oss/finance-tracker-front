import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Recharts depende de dimensões reais (ResponsiveContainer) e não renderiza no
// jsdom. Os stubs preservam a composição do componente: verificamos que cada
// barra recebe a cor do respectivo dado via <Cell>.
vi.mock('recharts', () => {
  const PassThrough = ({ children }: { children?: ReactNode }) => <>{children}</>;
  return {
    ResponsiveContainer: PassThrough,
    PieChart: PassThrough,
    BarChart: PassThrough,
    Pie: ({ children }: { children?: ReactNode }) => (
      <div data-testid="pie">{children}</div>
    ),
    Bar: ({ children }: { children?: ReactNode }) => (
      <div data-testid="bar">{children}</div>
    ),
    Cell: ({ fill }: { fill?: string }) => (
      <span data-testid="cell" data-fill={fill} />
    ),
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    Legend: () => null,
  };
});

import { FinanceCharts } from '../components/FinanceCharts';

const SUMMARY = { total_income: 100, total_expense: 40, balance: 60 };

describe('FinanceCharts', () => {
  it('aplica verde às entradas e vermelho às saídas no gráfico de barras', () => {
    render(
      <FinanceCharts
        expensesByCategory={[{ category: 'Alimentação', total: 40 }]}
        summary={SUMMARY}
      />,
    );

    const barra = screen.getByTestId('bar');
    const cores = within(barra)
      .getAllByTestId('cell')
      .map((cell) => cell.getAttribute('data-fill'));

    expect(cores).toEqual(['#10B981', '#EF4444']);
  });

  it('mantém a cor da categoria nas fatias da rosca', () => {
    render(
      <FinanceCharts
        expensesByCategory={[{ category: 'Alimentação', total: 40 }]}
        summary={SUMMARY}
      />,
    );

    const rosca = screen.getByTestId('pie');
    expect(within(rosca).getByTestId('cell')).toHaveAttribute(
      'data-fill',
      '#EF4444',
    );
  });

  it('mostra o estado vazio quando não há despesas', () => {
    render(<FinanceCharts expensesByCategory={[]} summary={SUMMARY} />);

    expect(
      screen.getByText(/nenhuma despesa registrada para exibir/i),
    ).toBeInTheDocument();
  });
});
