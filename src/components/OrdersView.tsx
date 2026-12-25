import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Copy,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  Dessert,
  Ingredient,
  Order,
  OrderItem,
  OrderStatus,
  SubRecipe,
} from '../types';
import { calculateDessert, generateShoppingList } from '../utils/calculations';
import {
  formatAmount,
  formatMoney,
  formatWeight,
  generateId,
  INGREDIENT_CATEGORY_LABELS,
  ORDER_STATUS_LABELS,
  UNIT_LABELS,
} from '../utils/storage';
import { ModalSheet } from './ModalSheet';

interface OrdersViewProps {
  orders: Order[];
  desserts: Dessert[];
  subRecipes: SubRecipe[];
  ingredients: Ingredient[];
  settings: AppSettings;
  checkedShoppingIds: string[];
  pendingOrderDraft: {
    dessert: Dessert;
    scaleFactor: number;
    targetWeightG: number;
    targetDiameterCm?: number;
    unitPrice: number;
  } | null;
  onClearPendingDraft: () => void;
  onSaveOrder: (order: Order) => void;
  onDeleteOrder: (id: string) => void;
  onToggleShoppingItem: (ingredientId: string) => void;
  onResetShoppingChecks: () => void;
}

const STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  new: 'bg-[#FBECE6] text-[#C85A32]',
  in_progress: 'bg-[#FEF3DC] text-[#A96A12]',
  done: 'bg-[#E8F5EE] text-[#26734D]',
  cancelled: 'bg-[#F3ECE2] text-[#73635A]',
};

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  desserts,
  subRecipes,
  ingredients,
  settings,
  checkedShoppingIds,
  pendingOrderDraft,
  onClearPendingDraft,
  onSaveOrder,
  onDeleteOrder,
  onToggleShoppingItem,
  onResetShoppingChecks,
}) => {
  const [subTab, setSubTab] = useState<'orders' | 'shopping'>('orders');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'done'>('active');
  const [excludedOrderIds, setExcludedOrderIds] = useState<string[]>([]);
  const [copiedShop, setCopiedShop] = useState(false);

  // Order editor state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueTime, setDueTime] = useState('14:00');
  const [status, setStatus] = useState<OrderStatus>('new');
  const [items, setItems] = useState<OrderItem[]>([]);
  const [prepayment, setPrepayment] = useState('0');
  const [notes, setNotes] = useState('');

  // Picker for adding dessert to order
  const [pickDessertId, setPickDessertId] = useState(desserts[0]?.id ?? '');
  const [pickQty, setPickQty] = useState('1');

  const dessertsMap = useMemo(() => new Map(desserts.map((d) => [d.id, d])), [desserts]);
  const subRecipesMap = useMemo(() => new Map(subRecipes.map((s) => [s.id, s])), [subRecipes]);
  const ingredientsMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  // Open modal automatically when coming from Dessert "В заказ"
  React.useEffect(() => {
    if (!pendingOrderDraft) return;
    setSubTab('orders');
    setEditingOrder(null);
    setClientName('');
    setClientPhone('');
    setDueDate(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setDueTime('14:00');
    setStatus('new');
    setItems([
      {
        id: generateId('oi'),
        dessertId: pendingOrderDraft.dessert.id,
        dessertNameSnapshot: pendingOrderDraft.dessert.name,
        scaleFactor: pendingOrderDraft.scaleFactor,
        targetWeightG: pendingOrderDraft.targetWeightG,
        targetDiameterCm: pendingOrderDraft.targetDiameterCm,
        quantity: 1,
        unitPrice: pendingOrderDraft.unitPrice,
      },
    ]);
    setPrepayment('0');
    setNotes('');
    setIsModalOpen(true);
    onClearPendingDraft();
  }, [pendingOrderDraft, onClearPendingDraft]);

  const activeOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'new' || o.status === 'in_progress')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [orders]
  );

  const visibleOrders = useMemo(() => {
    return orders
      .filter((o) => {
        if (statusFilter === 'active') return o.status === 'new' || o.status === 'in_progress';
        if (statusFilter === 'done') return o.status === 'done';
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [orders, statusFilter]);

  const activeStats = useMemo(() => {
    let revenue = 0;
    let directCost = 0;
    let remainingPayment = 0;

    for (const order of activeOrders) {
      let orderTotal = 0;
      for (const item of order.items) {
        orderTotal += item.unitPrice * item.quantity;
        const dessert = dessertsMap.get(item.dessertId);
        if (dessert) {
          const calc = calculateDessert(
            dessert,
            subRecipesMap,
            ingredientsMap,
            settings,
            item.scaleFactor
          );
          directCost += calc.directCost * item.quantity;
        }
      }
      revenue += orderTotal;
      remainingPayment += Math.max(0, orderTotal - (order.prepayment || 0));
    }

    return {
      count: activeOrders.length,
      revenue,
      profit: revenue - directCost,
      remainingPayment,
    };
  }, [activeOrders, dessertsMap, subRecipesMap, ingredientsMap, settings]);

  const selectedOrdersForShopping = useMemo(
    () => activeOrders.filter((o) => !excludedOrderIds.includes(o.id)),
    [activeOrders, excludedOrderIds]
  );

  const shoppingList = useMemo(
    () =>
      generateShoppingList(
        selectedOrdersForShopping,
        dessertsMap,
        subRecipesMap,
        ingredientsMap
      ),
    [selectedOrdersForShopping, dessertsMap, subRecipesMap, ingredientsMap]
  );

  const shoppingTotals = useMemo(() => {
    const exactCost = shoppingList.reduce((acc, i) => acc + i.estimatedCost, 0);
    const packsCost = shoppingList.reduce((acc, i) => acc + i.packPurchaseCost, 0);
    return { exactCost, packsCost };
  }, [shoppingList]);

  const openCreateOrder = () => {
    setEditingOrder(null);
    setClientName('');
    setClientPhone('');
    setDueDate(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setDueTime('14:00');
    setStatus('new');
    setItems([]);
    setPrepayment('0');
    setNotes('');
    setPickDessertId(desserts[0]?.id ?? '');
    setPickQty('1');
    setIsModalOpen(true);
  };

  const openEditOrder = (order: Order) => {
    setEditingOrder(order);
    setClientName(order.clientName);
    setClientPhone(order.clientPhone ?? '');
    setDueDate(order.dueDate);
    setDueTime(order.dueTime ?? '');
    setStatus(order.status);
    setItems(order.items.map((it) => ({ ...it })));
    setPrepayment(String(order.prepayment || 0));
    setNotes(order.notes ?? '');
    setPickDessertId(desserts[0]?.id ?? '');
    setPickQty('1');
    setIsModalOpen(true);
  };

  const handleAddOrderItem = () => {
    const dessert = dessertsMap.get(pickDessertId);
    const qty = Math.max(1, parseInt(pickQty, 10) || 1);
    if (!dessert) return;
    const calc = calculateDessert(dessert, subRecipesMap, ingredientsMap, settings, 1);
    setItems((prev) => [
      ...prev,
      {
        id: generateId('oi'),
        dessertId: dessert.id,
        dessertNameSnapshot: dessert.name,
        scaleFactor: 1,
        targetWeightG: dessert.baseWeightG,
        targetDiameterCm: dessert.baseDiameterCm,
        quantity: qty,
        unitPrice: calc.sellingPrice,
      },
    ]);
    setPickQty('1');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    onSaveOrder({
      id: editingOrder?.id ?? generateId('ord'),
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim() || undefined,
      dueDate,
      dueTime: dueTime.trim() || undefined,
      status,
      items,
      prepayment: parseFloat(prepayment.replace(',', '.')) || 0,
      notes: notes.trim() || undefined,
      createdAt: editingOrder?.createdAt ?? new Date().toISOString(),
    });
    setIsModalOpen(false);
  };

  const cycleOrderStatus = (order: Order) => {
    const flow: OrderStatus[] = ['new', 'in_progress', 'done'];
    const idx = flow.indexOf(order.status);
    const next = flow[(idx + 1) % flow.length];
    onSaveOrder({ ...order, status: next });
  };

  const copyShoppingList = () => {
    const lines = [
      `🛒 Список закупок (${selectedOrdersForShopping.length} заказ.)`,
      '',
      ...shoppingList.map((item) => {
        const checked = checkedShoppingIds.includes(item.ingredientId) ? '✅' : '▫️';
        return `${checked} ${item.name} — ${formatAmount(item.totalAmount, item.unit)} (${item.packsNeeded} уп. по ${item.packSize} ${UNIT_LABELS[item.unit]})`;
      }),
      '',
      `Ориентир по чеку (в упаковках): ~${formatMoney(shoppingTotals.packsCost, settings.currency)}`,
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    setCopiedShop(true);
    setTimeout(() => setCopiedShop(false), 1800);
  };

  const orderDraftTotal = items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);

  return (
    <div className="space-y-4">
      {/* Segmented Switch */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F3ECE2]">
        <button
          type="button"
          onClick={() => setSubTab('orders')}
          className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
            subTab === 'orders' ? 'bg-white text-[#231914] shadow-xs' : 'text-[#73635A]'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Заказы ({activeOrders.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('shopping')}
          className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
            subTab === 'shopping' ? 'bg-white text-[#231914] shadow-xs' : 'text-[#73635A]'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Закупки ({shoppingList.length})</span>
        </button>
      </div>

      {subTab === 'orders' ? (
        <div className="space-y-4">
          {/* Active Summary Card */}
          <div className="bg-[#231914] text-[#FAF7F2] rounded-3xl p-4 grid grid-cols-3 gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#B5A89E]">
                Выручка в работе
              </div>
              <div className="text-base font-bold tabular-nums mt-0.5">
                {formatMoney(activeStats.revenue, settings.currency)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#8ED6AE]">
                Ожид. прибыль
              </div>
              <div className="text-base font-bold text-[#8ED6AE] tabular-nums mt-0.5">
                +{formatMoney(activeStats.profit, settings.currency)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#B5A89E]">Доплата</div>
              <div className="text-base font-bold tabular-nums mt-0.5">
                {formatMoney(activeStats.remainingPayment, settings.currency)}
              </div>
            </div>
          </div>

          {/* Filters + Add */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(
                [
                  ['active', 'Активные'],
                  ['done', 'Выданы'],
                  ['all', 'Все'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                    statusFilter === key
                      ? 'bg-[#231914] text-[#FAF7F2]'
                      : 'bg-white text-[#73635A] border border-[#E8DFD3]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={openCreateOrder}
              className="h-9 px-3.5 rounded-xl bg-[#C85A32] hover:bg-[#AE4924] text-white text-xs font-semibold flex items-center gap-1 shadow-xs active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Заказ</span>
            </button>
          </div>

          {/* Orders list */}
          {visibleOrders.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-3xl border border-[#E8DFD3]">
              <Calendar className="w-8 h-8 text-[#C85A32]/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#231914]">Заказов в этом списке нет</p>
              <p className="text-xs text-[#73635A] mt-1">
                Добавьте заказ здесь или нажмите «В заказ» в карточке десерта
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleOrders.map((order) => {
                const total = order.items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
                const balance = Math.max(0, total - (order.prepayment || 0));
                const dateFormatted = new Date(order.dueDate + 'T00:00:00').toLocaleDateString(
                  'ru-RU',
                  { day: 'numeric', month: 'short', weekday: 'short' }
                );

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[#C85A32] capitalize">
                            {dateFormatted}
                            {order.dueTime ? ` · ${order.dueTime}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => cycleOrderStatus(order)}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${STATUS_BADGE_STYLES[order.status]}`}
                            title="Нажмите, чтобы сменить статус"
                          >
                            {ORDER_STATUS_LABELS[order.status]}
                          </button>
                        </div>
                        <h3 className="text-[15px] font-semibold text-[#231914] mt-1">
                          {order.clientName}
                        </h3>
                        {order.clientPhone && (
                          <a
                            href={`tel:${order.clientPhone}`}
                            className="inline-flex items-center gap-1 text-xs text-[#73635A] hover:text-[#C85A32] mt-0.5"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{order.clientPhone}</span>
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <div className="text-right mr-1">
                          <div className="text-base font-bold text-[#231914] tabular-nums">
                            {formatMoney(total, settings.currency)}
                          </div>
                          {balance > 0 ? (
                            <div className="text-[11px] text-[#C85A32] tabular-nums">
                              доплата {formatMoney(balance, settings.currency)}
                            </div>
                          ) : (
                            <div className="text-[11px] text-[#26734D]">оплачен</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditOrder(order)}
                          className="w-8 h-8 rounded-xl flex items-center justify-center text-[#73635A] hover:bg-[#F3ECE2]"
                          aria-label="Редактировать заказ"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {order.items.length > 0 && (
                      <div className="bg-[#FAF7F2] rounded-xl p-2.5 space-y-1">
                        {order.items.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-center justify-between text-xs gap-2"
                          >
                            <span className="text-[#231914] font-medium truncate">
                              {it.quantity > 1 ? `${it.quantity}× ` : ''}
                              {it.dessertNameSnapshot}
                            </span>
                            <span className="text-[#73635A] shrink-0 tabular-nums">
                              {formatWeight(it.targetWeightG)}
                              {it.targetDiameterCm ? ` · Ø${it.targetDiameterCm}` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {order.notes && (
                      <p className="text-xs text-[#73635A] leading-relaxed">{order.notes}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Shopping List Tab */
        <div className="space-y-4">
          {/* Order selector chips */}
          {activeOrders.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#231914]">
                Учитывать активные заказы ({selectedOrdersForShopping.length} из{' '}
                {activeOrders.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeOrders.map((order) => {
                  const included = !excludedOrderIds.includes(order.id);
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() =>
                        setExcludedOrderIds((prev) =>
                          included ? [...prev, order.id] : prev.filter((id) => id !== order.id)
                        )
                      }
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium transition ${
                        included
                          ? 'bg-[#231914] text-[#FAF7F2]'
                          : 'bg-[#F3ECE2] text-[#73635A] line-through'
                      }`}
                    >
                      {order.clientName} ({order.dueDate.slice(5)})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Budget Summary + Actions */}
          <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-[#73635A]">Бюджет закупки (в пачках)</div>
              <div className="text-xl font-bold text-[#231914] tabular-nums">
                ~{formatMoney(shoppingTotals.packsCost, settings.currency)}
              </div>
              <div className="text-[11px] text-[#73635A] tabular-nums">
                по точным граммовкам: {formatMoney(shoppingTotals.exactCost, settings.currency)}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {checkedShoppingIds.length > 0 && (
                <button
                  type="button"
                  onClick={onResetShoppingChecks}
                  className="h-10 w-10 rounded-xl bg-[#F3ECE2] text-[#73635A] flex items-center justify-center active:scale-95"
                  title="Сбросить галочки"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={copyShoppingList}
                disabled={shoppingList.length === 0}
                className="h-10 px-3.5 rounded-xl bg-[#C85A32] disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition"
              >
                {copiedShop ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedShop ? 'Скопировано' : 'Список'}</span>
              </button>
            </div>
          </div>

          {shoppingList.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-3xl border border-[#E8DFD3]">
              <ShoppingCart className="w-8 h-8 text-[#C85A32]/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#231914]">Список закупок пуст</p>
              <p className="text-xs text-[#73635A] mt-1">
                Создайте активный заказ, и все нужные продукты соберутся здесь автоматически
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E8DFD3] divide-y divide-[#F3ECE2] overflow-hidden">
              {shoppingList.map((item) => {
                const checked = checkedShoppingIds.includes(item.ingredientId);
                return (
                  <button
                    key={item.ingredientId}
                    type="button"
                    onClick={() => onToggleShoppingItem(item.ingredientId)}
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition ${
                      checked ? 'bg-[#FAF7F2]/70 opacity-60' : 'hover:bg-[#FAF7F2]/40'
                    }`}
                  >
                    {checked ? (
                      <CheckCircle2 className="w-5 h-5 text-[#26734D] shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-[#C7BBAE] shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-medium truncate ${
                          checked ? 'line-through text-[#73635A]' : 'text-[#231914]'
                        }`}
                      >
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#73635A] mt-0.5 flex items-center gap-1.5">
                        <span>{INGREDIENT_CATEGORY_LABELS[item.category]}</span>
                        <span>•</span>
                        <span className="tabular-nums">
                          {item.packsNeeded} уп. (по {item.packSize} {UNIT_LABELS[item.unit]})
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-sm font-bold text-[#231914]">
                        {formatAmount(item.totalAmount, item.unit)}
                      </div>
                      <div className="text-[11px] text-[#73635A]">
                        ~{formatMoney(item.packPurchaseCost, settings.currency)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Order Modal */}
      <ModalSheet
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingOrder ? 'Редактировать заказ' : 'Новый заказ'}
        subtitle="Продукты из заказа автоматически попадут в список закупок"
        footer={
          <div className="flex items-center gap-2">
            {editingOrder && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Удалить заказ для «${editingOrder.clientName}»?`)) {
                    onDeleteOrder(editingOrder.id);
                    setIsModalOpen(false);
                  }
                }}
                className="h-11 px-3.5 rounded-2xl border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              form="order-form"
              className="flex-1 h-11 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] text-white font-semibold text-sm active:scale-[0.99] transition"
            >
              Сохранить · {formatMoney(orderDraftTotal, settings.currency)}
            </button>
          </div>
        }
      >
        <form id="order-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Клиент *</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Имя клиента"
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Дата выдачи *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Время</label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Телефон</label>
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+7..."
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Статус</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="w-full h-11 px-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm"
              >
                {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {ORDER_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Order Items */}
          <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3 space-y-2.5">
            <div className="text-xs font-semibold text-[#231914]">Десерты в заказе</div>
            <div className="flex gap-2">
              <select
                value={pickDessertId}
                onChange={(e) => setPickDessertId(e.target.value)}
                className="flex-1 min-w-0 h-10 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs"
              >
                {desserts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({formatWeight(d.baseWeightG)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                value={pickQty}
                onChange={(e) => setPickQty(e.target.value)}
                className="w-14 h-10 px-2 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs text-center tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddOrderItem}
                className="h-10 px-3 rounded-xl bg-[#231914] text-white text-xs shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {items.length > 0 && (
              <div className="divide-y divide-[#F3ECE2]">
                {items.map((it, idx) => (
                  <div key={it.id} className="py-2 flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-[#231914] truncate">
                        {it.quantity}× {it.dessertNameSnapshot}
                      </div>
                      <div className="text-[11px] text-[#73635A] tabular-nums">
                        {formatWeight(it.targetWeightG)}
                        {it.scaleFactor !== 1 ? ` (×${it.scaleFactor.toFixed(2)})` : ''}
                      </div>
                    </div>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={it.unitPrice}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value.replace(',', '.')) || 0;
                        setItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, unitPrice: val } : row))
                        );
                      }}
                      className="w-20 h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E8DFD3] text-xs font-semibold text-right tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-[#9E8F85] hover:text-red-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">
              Предоплата ({settings.currency})
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={prepayment}
              onChange={(e) => setPrepayment(e.target.value)}
              className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">
              Пожелания, декор, доставка
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Надпись на торте, цвета, адрес доставки..."
              className="w-full p-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm"
            />
          </div>
        </form>
      </ModalSheet>
    </div>
  );
};
