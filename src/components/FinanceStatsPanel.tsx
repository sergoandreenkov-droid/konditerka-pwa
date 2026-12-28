import React, { useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Plus,
  Receipt,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  AppSettings,
  Dessert,
  Expense,
  ExpenseCategory,
  Ingredient,
  Order,
  SubRecipe,
} from '../types';
import { calculateDessert } from '../utils/calculations';
import { EXPENSE_CATEGORY_LABELS, formatMoney, generateId } from '../utils/storage';
import { ModalSheet } from './ModalSheet';

interface FinanceStatsPanelProps {
  orders: Order[];
  desserts: Dessert[];
  subRecipes: SubRecipe[];
  ingredients: Ingredient[];
  expenses: Expense[];
  settings: AppSettings;
  onSaveExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
}

function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  const raw = d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export const FinanceStatsPanel: React.FC<FinanceStatsPanelProps> = ({
  orders,
  desserts,
  subRecipes,
  ingredients,
  expenses,
  settings,
  onSaveExpense,
  onDeleteExpense,
}) => {
  const [periodMode, setPeriodMode] = useState<'month' | 'all'>('month');
  const [monthKey, setMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [includeInProgress, setIncludeInProgress] = useState(false);

  // Add expense modal
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('marketing');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));

  const dessertsMap = useMemo(() => new Map(desserts.map((d) => [d.id, d])), [desserts]);
  const subRecipesMap = useMemo(() => new Map(subRecipes.map((s) => [s.id, s])), [subRecipes]);
  const ingredientsMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === 'cancelled') return false;
      if (!includeInProgress && o.status !== 'done') return false;
      if (periodMode === 'month' && !o.dueDate.startsWith(monthKey)) return false;
      return true;
    });
  }, [orders, includeInProgress, periodMode, monthKey]);

  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((e) => (periodMode === 'month' ? e.date.startsWith(monthKey) : true))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, periodMode, monthKey]);

  const stats = useMemo(() => {
    let revenue = 0;
    let ingredientsCost = 0;
    let packagingCost = 0;
    let overheadCost = 0;
    let directCost = 0;
    let laborCost = 0;
    let totalItemsSold = 0;

    const dessertRanking = new Map<
      string,
      { name: string; count: number; revenue: number; profit: number }
    >();

    for (const order of filteredOrders) {
      for (const item of order.items) {
        const qty = item.quantity || 1;
        const itemRevenue = item.unitPrice * qty;
        revenue += itemRevenue;
        totalItemsSold += qty;

        const dessert = dessertsMap.get(item.dessertId);
        let itemDirectCost = 0;

        if (dessert) {
          const calc = calculateDessert(
            dessert,
            subRecipesMap,
            ingredientsMap,
            settings,
            item.scaleFactor
          );
          ingredientsCost += calc.ingredientsCost * qty;
          packagingCost += calc.packagingCost * qty;
          overheadCost += calc.overheadCost * qty;
          itemDirectCost = calc.directCost * qty;
          directCost += itemDirectCost;
          laborCost += calc.laborCost * qty;
        }

        const key = item.dessertId || item.dessertNameSnapshot;
        const prev = dessertRanking.get(key) ?? {
          name: item.dessertNameSnapshot,
          count: 0,
          revenue: 0,
          profit: 0,
        };
        dessertRanking.set(key, {
          name: prev.name,
          count: prev.count + qty,
          revenue: prev.revenue + itemRevenue,
          profit: prev.profit + (itemRevenue - itemDirectCost),
        });
      }
    }

    const extraExpenses = filteredExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);
    const totalOutflow = directCost + extraExpenses;
    const netProfit = revenue - totalOutflow; // Прибыль / убыток на руки
    const businessProfit = netProfit - laborCost; // Сверх оплаты собственного труда
    const marginPercent = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    const avgCheck = filteredOrders.length > 0 ? revenue / filteredOrders.length : 0;

    const topDesserts = Array.from(dessertRanking.values())
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 5);

    return {
      orderCount: filteredOrders.length,
      totalItemsSold,
      revenue,
      ingredientsCost,
      packagingCost,
      overheadCost,
      directCost,
      laborCost,
      extraExpenses,
      netProfit,
      businessProfit,
      marginPercent,
      avgCheck,
      topDesserts,
    };
  }, [filteredOrders, filteredExpenses, dessertsMap, subRecipesMap, ingredientsMap, settings]);

  const openAddExpense = () => {
    setExpTitle('');
    setExpCategory('marketing');
    setExpAmount('');
    const today = new Date().toISOString().slice(0, 10);
    setExpDate(
      periodMode === 'month' && !today.startsWith(monthKey) ? `${monthKey}-01` : today
    );
    setIsExpenseModalOpen(true);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(expAmount.replace(',', '.'));
    if (!expTitle.trim() || isNaN(amountNum) || amountNum <= 0) return;

    onSaveExpense({
      id: generateId('exp'),
      title: expTitle.trim(),
      category: expCategory,
      amount: amountNum,
      date: expDate,
      createdAt: new Date().toISOString(),
    });
    setIsExpenseModalOpen(false);
  };

  const isLoss = stats.netProfit < 0;

  return (
    <div className="space-y-4">
      {/* Period Selector */}
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          {periodMode === 'month' ? (
            <div className="flex items-center gap-1.5 flex-1">
              <button
                type="button"
                onClick={() => setMonthKey((k) => shiftMonth(k, -1))}
                className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] flex items-center justify-center text-[#231914] active:scale-95"
                aria-label="Предыдущий месяц"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex-1 text-center text-sm font-semibold text-[#231914]">
                {formatMonthLabel(monthKey)}
              </div>
              <button
                type="button"
                onClick={() => setMonthKey((k) => shiftMonth(k, 1))}
                className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] flex items-center justify-center text-[#231914] active:scale-95"
                aria-label="Следующий месяц"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex-1 text-sm font-semibold text-[#231914] px-2">За всё время</div>
          )}

          <button
            type="button"
            onClick={() => setPeriodMode((m) => (m === 'month' ? 'all' : 'month'))}
            className={`h-9 px-3 rounded-xl text-xs font-semibold shrink-0 transition ${
              periodMode === 'all'
                ? 'bg-[#231914] text-[#FAF7F2]'
                : 'bg-[#F3ECE2] text-[#73635A]'
            }`}
          >
            {periodMode === 'all' ? 'По месяцам' : 'Всё время'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F3ECE2]">
          <button
            type="button"
            onClick={() => setIncludeInProgress(false)}
            className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
              !includeInProgress ? 'bg-white text-[#231914] shadow-xs' : 'text-[#73635A]'
            }`}
          >
            Только выданные
          </button>
          <button
            type="button"
            onClick={() => setIncludeInProgress(true)}
            className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
              includeInProgress ? 'bg-white text-[#231914] shadow-xs' : 'text-[#73635A]'
            }`}
          >
            + в работе (прогноз)
          </button>
        </div>
      </div>

      {/* Hero Profit / Loss Card */}
      <div
        className={`rounded-3xl p-4 text-[#FAF7F2] space-y-3 ${
          isLoss ? 'bg-[#6E231D]' : 'bg-[#231914]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-white/70 flex items-center gap-1.5">
              {isLoss ? (
                <TrendingDown className="w-3.5 h-3.5 text-[#FCA5A5]" />
              ) : (
                <TrendingUp className="w-3.5 h-3.5 text-[#8ED6AE]" />
              )}
              <span>{isLoss ? 'Убыток за период' : 'Чистая прибыль на руки'}</span>
            </div>
            <div
              className={`text-3xl font-bold tabular-nums mt-1 ${
                isLoss ? 'text-[#FCA5A5]' : 'text-[#8ED6AE]'
              }`}
            >
              {stats.netProfit > 0 ? '+' : ''}
              {formatMoney(stats.netProfit, settings.currency)}
            </div>
          </div>
          {stats.revenue > 0 && (
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                isLoss ? 'bg-red-500/25 text-[#FCA5A5]' : 'bg-[#26734D]/40 text-[#8ED6AE]'
              }`}
            >
              {Math.round(stats.marginPercent)}% маржа
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
          <div>
            <div className="text-[10px] text-white/60">Выручка</div>
            <div className="text-sm font-bold tabular-nums mt-0.5">
              {formatMoney(stats.revenue, settings.currency)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-white/60">Себест. заказов</div>
            <div className="text-sm font-bold tabular-nums mt-0.5">
              {formatMoney(stats.directCost, settings.currency)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-white/60">Прочие расходы</div>
            <div className="text-sm font-bold tabular-nums mt-0.5">
              {formatMoney(stats.extraExpenses, settings.currency)}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed P&L Table */}
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#231914]">Детализация прибыли</span>
          <span className="text-xs text-[#73635A] tabular-nums">
            {stats.orderCount} заказ. · ср. чек {formatMoney(stats.avgCheck, settings.currency)}
          </span>
        </div>

        <div className="space-y-1.5 text-xs pt-1">
          <div className="flex justify-between">
            <span className="text-[#73635A]">Выручка по заказам</span>
            <span className="font-semibold text-[#231914] tabular-nums">
              {formatMoney(stats.revenue, settings.currency)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#73635A]">− Продукты (ингредиенты)</span>
            <span className="tabular-nums text-[#231914]">
              −{formatMoney(stats.ingredientsCost, settings.currency)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#73635A]">− Упаковка и декор</span>
            <span className="tabular-nums text-[#231914]">
              −{formatMoney(stats.packagingCost, settings.currency)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#73635A]">− Электричество и амортизация</span>
            <span className="tabular-nums text-[#231914]">
              −{formatMoney(stats.overheadCost, settings.currency)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#73635A]">− Прочие расходы периода</span>
            <span className="tabular-nums text-[#231914]">
              −{formatMoney(stats.extraExpenses, settings.currency)}
            </span>
          </div>

          <div className="flex justify-between pt-2 border-t border-[#F3ECE2] font-bold text-sm">
            <span className="text-[#231914]">
              {isLoss ? 'Итоговый убыток' : 'Итого на руки'}
            </span>
            <span
              className={`tabular-nums ${isLoss ? 'text-red-600' : 'text-[#26734D]'}`}
            >
              {stats.netProfit > 0 ? '+' : ''}
              {formatMoney(stats.netProfit, settings.currency)}
            </span>
          </div>

          <div className="pt-2 border-t border-[#F3ECE2] space-y-1 text-[11px] text-[#73635A]">
            <div className="flex justify-between">
              <span>Оценка вашего труда (часы × ставка)</span>
              <span className="tabular-nums">{formatMoney(stats.laborCost, settings.currency)}</span>
            </div>
            <div className="flex justify-between">
              <span>Чистая прибыль бизнеса (сверх оплаты труда)</span>
              <span
                className={`font-semibold tabular-nums ${
                  stats.businessProfit >= 0 ? 'text-[#26734D]' : 'text-red-600'
                }`}
              >
                {stats.businessProfit > 0 ? '+' : ''}
                {formatMoney(stats.businessProfit, settings.currency)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top Desserts */}
      {stats.topDesserts.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#231914]">
            <Award className="w-4 h-4 text-[#C85A32]" />
            <span>Топ десертов за период</span>
          </div>
          <div className="divide-y divide-[#F3ECE2]">
            {stats.topDesserts.map((row, idx) => (
              <div key={`${row.name}-${idx}`} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#231914] truncate">{row.name}</div>
                  <div className="text-[11px] text-[#73635A] tabular-nums">
                    {row.count} шт. · выручка {formatMoney(row.revenue, settings.currency)}
                  </div>
                </div>
                <div className="text-xs font-bold text-[#26734D] shrink-0 tabular-nums">
                  +{formatMoney(row.profit, settings.currency)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Extra Expenses Section */}
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#231914] flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-[#C85A32]" />
              <span>Прочие расходы</span>
            </div>
            <div className="text-[11px] text-[#73635A]">
              Реклама, инвентарь, доставка, налоги
            </div>
          </div>
          <button
            type="button"
            onClick={openAddExpense}
            className="h-9 px-3 rounded-xl bg-[#231914] text-white text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Расход</span>
          </button>
        </div>

        {filteredExpenses.length === 0 ? (
          <p className="text-xs text-[#9E8F85] py-2 text-center">
            Дополнительных расходов за этот период нет
          </p>
        ) : (
          <div className="divide-y divide-[#F3ECE2]">
            {filteredExpenses.map((exp) => (
              <div key={exp.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#231914] truncate">{exp.title}</div>
                  <div className="text-[11px] text-[#73635A]">
                    {EXPENSE_CATEGORY_LABELS[exp.category]} · {exp.date.slice(5)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-[#231914] tabular-nums">
                    −{formatMoney(exp.amount, settings.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(exp.id)}
                    className="p-1 text-[#9E8F85] hover:text-red-600"
                    aria-label="Удалить расход"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Expense Modal */}
      <ModalSheet
        open={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        title="Добавить прочий расход"
        subtitle="Учтётся в итоговой прибыли или убытке месяца"
        footer={
          <button
            type="submit"
            form="expense-form"
            className="w-full h-11 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] text-white font-semibold text-sm active:scale-[0.99] transition"
          >
            Добавить расход
          </button>
        }
      >
        <form id="expense-form" onSubmit={handleSaveExpense} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">Название *</label>
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="Например, Налог самозанятого или форма для выпечки"
              className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Категория</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                className="w-full h-11 px-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm"
              >
                {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {EXPENSE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">
                Сумма ({settings.currency}) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="1500"
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm font-semibold tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">Дата *</label>
            <input
              type="date"
              required
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm"
            />
          </div>
        </form>
      </ModalSheet>
    </div>
  );
};
