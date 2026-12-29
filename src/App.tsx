import React, { useEffect, useMemo, useState } from 'react';
import { Cake, Calculator, ClipboardList, Layers, Package } from 'lucide-react';
import type { AppData, AppSettings, Dessert, Expense, Ingredient, Order, SubRecipe } from './types';
import { SEED_DATA } from './data/seedData';
import { getOrderIngredientRequirements } from './utils/calculations';
import { loadAppData, saveAppData } from './utils/storage';
import { DessertsView } from './components/DessertsView';
import { SubRecipesView } from './components/SubRecipesView';
import { IngredientsView } from './components/IngredientsView';
import { OrdersView } from './components/OrdersView';
import { ToolsSettingsView } from './components/ToolsSettingsView';
import { TechCardPrintView, type PrintPayload } from './components/TechCardPrintView';

type TabId = 'desserts' | 'subrecipes' | 'ingredients' | 'orders' | 'tools';

const TAB_META: Record<TabId, { label: string; title: string }> = {
  desserts: { label: 'Десерты', title: 'Мои десерты и цены' },
  subrecipes: { label: 'ПФ', title: 'Полуфабрикаты' },
  ingredients: { label: 'Склад', title: 'Ингредиенты и упаковка' },
  orders: { label: 'Заказы', title: 'Заказы и закупки' },
  tools: { label: 'Формы', title: 'Калькулятор и настройки' },
};

export function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<TabId>('desserts');
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);
  const [pendingOrderDraft, setPendingOrderDraft] = useState<{
    dessert: Dessert;
    scaleFactor: number;
    targetWeightG: number;
    targetDiameterCm?: number;
    unitPrice: number;
  } | null>(null);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const activeOrdersCount = useMemo(
    () => data.orders.filter((o) => o.status === 'new' || o.status === 'in_progress').length,
    [data.orders]
  );

  // Handlers
  const handleSaveIngredient = (ing: Ingredient) => {
    setData((prev) => {
      const exists = prev.ingredients.some((i) => i.id === ing.id);
      return {
        ...prev,
        ingredients: exists
          ? prev.ingredients.map((i) => (i.id === ing.id ? ing : i))
          : [...prev.ingredients, ing],
      };
    });
  };

  const handleDeleteIngredient = (id: string) => {
    setData((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((i) => i.id !== id),
    }));
  };

  const handleSaveSubRecipe = (sub: SubRecipe) => {
    setData((prev) => {
      const exists = prev.subRecipes.some((s) => s.id === sub.id);
      return {
        ...prev,
        subRecipes: exists
          ? prev.subRecipes.map((s) => (s.id === sub.id ? sub : s))
          : [...prev.subRecipes, sub],
      };
    });
  };

  const handleDeleteSubRecipe = (id: string) => {
    setData((prev) => ({
      ...prev,
      subRecipes: prev.subRecipes.filter((s) => s.id !== id),
    }));
  };

  const handleSaveDessert = (dessert: Dessert) => {
    setData((prev) => {
      const exists = prev.desserts.some((d) => d.id === dessert.id);
      return {
        ...prev,
        desserts: exists
          ? prev.desserts.map((d) => (d.id === dessert.id ? dessert : d))
          : [...prev.desserts, dessert],
      };
    });
  };

  const handleDeleteDessert = (id: string) => {
    setData((prev) => ({
      ...prev,
      desserts: prev.desserts.filter((d) => d.id !== id),
    }));
  };

  const handleSaveOrder = (order: Order) => {
    setData((prev) => {
      const exists = prev.orders.some((o) => o.id === order.id);
      return {
        ...prev,
        orders: exists
          ? prev.orders.map((o) => (o.id === order.id ? order : o))
          : [...prev.orders, order],
      };
    });
  };

  const handleDeleteOrder = (id: string) => {
    setData((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== id),
    }));
  };

  const handleToggleShoppingItem = (ingredientId: string) => {
    setData((prev) => {
      const exists = prev.checkedShoppingIds.includes(ingredientId);
      return {
        ...prev,
        checkedShoppingIds: exists
          ? prev.checkedShoppingIds.filter((id) => id !== ingredientId)
          : [...prev.checkedShoppingIds, ingredientId],
      };
    });
  };

  const handleResetShoppingChecks = () => {
    setData((prev) => ({ ...prev, checkedShoppingIds: [] }));
  };

  const handleAddStockBatch = (additions: Array<{ ingredientId: string; amount: number }>) => {
    if (additions.length === 0) return;
    const addMap = new Map<string, number>();
    for (const item of additions) {
      if (item.amount > 0) {
        addMap.set(item.ingredientId, (addMap.get(item.ingredientId) ?? 0) + item.amount);
      }
    }
    setData((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((ing) => {
        const delta = addMap.get(ing.id);
        if (!delta) return ing;
        const nextStock = Math.round(((ing.stockAmount ?? 0) + delta) * 10) / 10;
        return { ...ing, stockAmount: nextStock, updatedAt: new Date().toISOString() };
      }),
      checkedShoppingIds: prev.checkedShoppingIds.filter((id) => !addMap.has(id)),
    }));
  };

  const handleDeductOrderStock = (orderId: string) => {
    setData((prev) => {
      const order = prev.orders.find((o) => o.id === orderId);
      if (!order || order.stockDeducted) return prev;

      const dessertsMap = new Map(prev.desserts.map((d) => [d.id, d]));
      const subRecipesMap = new Map(prev.subRecipes.map((s) => [s.id, s]));
      const ingredientsMap = new Map(prev.ingredients.map((i) => [i.id, i]));
      const reqs = getOrderIngredientRequirements(order, dessertsMap, subRecipesMap, ingredientsMap);

      return {
        ...prev,
        ingredients: prev.ingredients.map((ing) => {
          const used = reqs.get(ing.id);
          if (!used) return ing;
          const nextStock = Math.max(0, Math.round(((ing.stockAmount ?? 0) - used) * 10) / 10);
          return { ...ing, stockAmount: nextStock, updatedAt: new Date().toISOString() };
        }),
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, stockDeducted: true } : o)),
      };
    });
  };

  const handleRestoreOrderStock = (orderId: string) => {
    setData((prev) => {
      const order = prev.orders.find((o) => o.id === orderId);
      if (!order || !order.stockDeducted) return prev;

      const dessertsMap = new Map(prev.desserts.map((d) => [d.id, d]));
      const subRecipesMap = new Map(prev.subRecipes.map((s) => [s.id, s]));
      const ingredientsMap = new Map(prev.ingredients.map((i) => [i.id, i]));
      const reqs = getOrderIngredientRequirements(order, dessertsMap, subRecipesMap, ingredientsMap);

      return {
        ...prev,
        ingredients: prev.ingredients.map((ing) => {
          const used = reqs.get(ing.id);
          if (!used) return ing;
          const nextStock = Math.round(((ing.stockAmount ?? 0) + used) * 10) / 10;
          return { ...ing, stockAmount: nextStock, updatedAt: new Date().toISOString() };
        }),
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, stockDeducted: false } : o)),
      };
    });
  };

  const handleSaveExpense = (expense: Expense) => {
    setData((prev) => ({
      ...prev,
      expenses: [...prev.expenses, expense],
    }));
  };

  const handleDeleteExpense = (id: string) => {
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setData((prev) => ({ ...prev, settings }));
  };

  const handleImportData = (imported: AppData) => {
    setData(imported);
  };

  const handleResetDemo = () => {
    setData(SEED_DATA);
  };

  const handlePrintTechCard = (payload: PrintPayload) => {
    setPrintPayload(payload);
    setTimeout(() => {
      window.print();
    }, 120);
  };

  const navItems: Array<{ id: TabId; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'desserts', icon: Cake },
    { id: 'subrecipes', icon: Layers },
    { id: 'ingredients', icon: Package },
    { id: 'orders', icon: ClipboardList, badge: activeOrdersCount > 0 ? activeOrdersCount : undefined },
    { id: 'tools', icon: Calculator },
  ];

  return (
    <>
      <div className="no-print min-h-dvh bg-[#FAF7F2] text-[#231914] flex flex-col">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/92 backdrop-blur-md border-b border-[#E8DFD3]/80">
        <div className="max-w-xl mx-auto px-4 h-15 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#C85A32]">
              {data.settings.bakeryName}
            </div>
            <h1 className="font-display text-xl font-bold text-[#231914] leading-tight">
              {TAB_META[activeTab].title}
            </h1>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#73635A] bg-white border border-[#E8DFD3] px-2.5 py-1 rounded-full tabular-nums">
            <span className="w-2 h-2 rounded-full bg-[#26734D]" />
            <span>Офлайн PWA</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-xl w-full mx-auto px-4 pt-4 pb-24">
        {activeTab === 'desserts' && (
          <DessertsView
            desserts={data.desserts}
            subRecipes={data.subRecipes}
            ingredients={data.ingredients}
            settings={data.settings}
            onSave={handleSaveDessert}
            onDelete={handleDeleteDessert}
            onPrintTechCard={(payload) => handlePrintTechCard({ type: 'dessert', ...payload })}
            onCreateOrderFromDessert={(payload) => {
              setPendingOrderDraft(payload);
              setActiveTab('orders');
            }}
          />
        )}

        {activeTab === 'subrecipes' && (
          <SubRecipesView
            subRecipes={data.subRecipes}
            ingredients={data.ingredients}
            currency={data.settings.currency}
            onSave={handleSaveSubRecipe}
            onDelete={handleDeleteSubRecipe}
            onPrintTechCard={(subRecipe) => handlePrintTechCard({ type: 'subrecipe', subRecipe })}
          />
        )}

        {activeTab === 'ingredients' && (
          <IngredientsView
            ingredients={data.ingredients}
            currency={data.settings.currency}
            onSave={handleSaveIngredient}
            onDelete={handleDeleteIngredient}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            orders={data.orders}
            desserts={data.desserts}
            subRecipes={data.subRecipes}
            ingredients={data.ingredients}
            expenses={data.expenses}
            settings={data.settings}
            checkedShoppingIds={data.checkedShoppingIds}
            pendingOrderDraft={pendingOrderDraft}
            onClearPendingDraft={() => setPendingOrderDraft(null)}
            onSaveOrder={handleSaveOrder}
            onDeleteOrder={handleDeleteOrder}
            onToggleShoppingItem={handleToggleShoppingItem}
            onResetShoppingChecks={handleResetShoppingChecks}
            onAddStockBatch={handleAddStockBatch}
            onDeductOrderStock={handleDeductOrderStock}
            onRestoreOrderStock={handleRestoreOrderStock}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
            onPrintDocument={handlePrintTechCard}
          />
        )}

        {activeTab === 'tools' && (
          <ToolsSettingsView
            data={data}
            subRecipes={data.subRecipes}
            ingredients={data.ingredients}
            onUpdateSettings={handleUpdateSettings}
            onImportData={handleImportData}
            onResetDemo={handleResetDemo}
          />
        )}
      </main>

      {/* Android Material-style Bottom Navigation */}
      <nav
        aria-label="Основная навигация"
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E8DFD3] pb-safe"
      >
        <div className="max-w-xl mx-auto grid grid-cols-5 px-1 pt-1.5 pb-1">
          {navItems.map(({ id, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className="flex flex-col items-center justify-center gap-0.5 py-1 relative"
              >
                <div
                  className={`relative w-12 h-7 rounded-full flex items-center justify-center transition-colors ${
                    active ? 'bg-[#FBECE6] text-[#C85A32]' : 'text-[#73635A]'
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" />
                  {badge !== undefined && (
                    <span className="absolute -top-0.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-[#C85A32] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] leading-tight ${
                    active ? 'font-semibold text-[#231914]' : 'font-medium text-[#73635A]'
                  }`}
                >
                  {TAB_META[id].label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
      </div>

      <TechCardPrintView
        payload={printPayload}
        subRecipes={data.subRecipes}
        ingredients={data.ingredients}
        settings={data.settings}
      />
    </>
  );
}

export default App;
