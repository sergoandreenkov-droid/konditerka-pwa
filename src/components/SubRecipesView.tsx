import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Layers, Pencil, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import type { Ingredient, IngredientUsage, SubRecipe, SubRecipeCategory } from '../types';
import { calculateSubRecipe, getIngredientUnitPrice } from '../utils/calculations';
import {
  formatAmount,
  formatMoney,
  formatMoneyExact,
  formatWeight,
  generateId,
  SUBRECIPE_CATEGORY_LABELS,
  UNIT_LABELS,
} from '../utils/storage';
import { ModalSheet } from './ModalSheet';

interface SubRecipesViewProps {
  subRecipes: SubRecipe[];
  ingredients: Ingredient[];
  currency: string;
  onSave: (subRecipe: SubRecipe) => void;
  onDelete: (id: string) => void;
  onPrintTechCard: (subRecipe: SubRecipe) => void;
}

const CATEGORIES: Array<'all' | SubRecipeCategory> = [
  'all',
  'sponge',
  'cream',
  'filling',
  'glaze',
  'other',
];

export const SubRecipesView: React.FC<SubRecipesViewProps> = ({
  subRecipes,
  ingredients,
  currency,
  onSave,
  onDelete,
  onPrintTechCard,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | SubRecipeCategory>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubRecipe | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SubRecipeCategory>('sponge');
  const [items, setItems] = useState<IngredientUsage[]>([]);
  const [yieldWeightG, setYieldWeightG] = useState('');
  const [notes, setNotes] = useState('');
  const [addIngId, setAddIngId] = useState('');
  const [addAmount, setAddAmount] = useState('');

  const ingredientsMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const edibleIngredients = useMemo(
    () =>
      ingredients
        .filter((i) => i.category !== 'packaging')
        .sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [ingredients]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subRecipes
      .filter((s) => {
        if (selectedCategory !== 'all' && s.category !== selectedCategory) return false;
        if (q && !s.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [subRecipes, search, selectedCategory]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory(selectedCategory === 'all' ? 'sponge' : selectedCategory);
    setItems([]);
    setYieldWeightG('');
    setNotes('');
    setAddIngId(edibleIngredients[0]?.id ?? '');
    setAddAmount('');
    setIsModalOpen(true);
  };

  const openEdit = (sub: SubRecipe) => {
    setEditing(sub);
    setName(sub.name);
    setCategory(sub.category);
    setItems(sub.items.map((it) => ({ ...it })));
    setYieldWeightG(String(sub.yieldWeightG));
    setNotes(sub.notes ?? '');
    setAddIngId(edibleIngredients[0]?.id ?? '');
    setAddAmount('');
    setIsModalOpen(true);
  };

  const handleAddItem = () => {
    const amountNum = parseFloat(addAmount.replace(',', '.'));
    if (!addIngId || isNaN(amountNum) || amountNum <= 0) return;
    setItems((prev) => {
      const existing = prev.find((it) => it.ingredientId === addIngId);
      if (existing) {
        return prev.map((it) =>
          it.ingredientId === addIngId ? { ...it, amount: it.amount + amountNum } : it
        );
      }
      return [...prev, { ingredientId: addIngId, amount: amountNum }];
    });
    setAddAmount('');
  };

  const updateItemAmount = (idx: number, val: string) => {
    const num = parseFloat(val.replace(',', '.'));
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, amount: isNaN(num) ? 0 : num } : it))
    );
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  // Live preview calculation for modal
  const draftCalc = useMemo(() => {
    const parsedYield = parseFloat(yieldWeightG.replace(',', '.'));
    const tempSub: SubRecipe = {
      id: 'draft',
      name,
      category,
      items,
      yieldWeightG: !isNaN(parsedYield) && parsedYield > 0 ? parsedYield : 0,
      updatedAt: '',
    };
    return calculateSubRecipe(tempSub, ingredientsMap);
  }, [name, category, items, yieldWeightG, ingredientsMap]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedYield = parseFloat(yieldWeightG.replace(',', '.'));
    const finalYield =
      !isNaN(parsedYield) && parsedYield > 0
        ? parsedYield
        : Math.max(Math.round(draftCalc.rawWeightG), 100);

    onSave({
      id: editing?.id ?? generateId('sub'),
      name: name.trim(),
      category,
      items: items.filter((it) => it.amount > 0),
      yieldWeightG: finalYield,
      notes: notes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setIsModalOpen(false);
  };

  const selectedAddIng = ingredientsMap.get(addIngId);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#73635A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск бисквита, крема, начинки..."
            className="w-full h-11 pl-10 pr-4 rounded-2xl bg-white border border-[#E8DFD3] text-sm text-[#231914] placeholder:text-[#9E8F85] focus:outline-none focus:border-[#C85A32]"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="h-11 px-4 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] active:scale-[0.98] text-white font-medium text-sm flex items-center gap-1.5 shadow-sm transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Новый ПФ</span>
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          const label = cat === 'all' ? `Все (${subRecipes.length})` : SUBRECIPE_CATEGORY_LABELS[cat];
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                active
                  ? 'bg-[#231914] text-[#FAF7F2]'
                  : 'bg-white text-[#73635A] border border-[#E8DFD3] hover:border-[#C85A32]/40'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-3xl border border-[#E8DFD3]">
          <Layers className="w-8 h-8 text-[#C85A32]/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-[#231914]">Полуфабрикаты не найдены</p>
          <p className="text-xs text-[#73635A] mt-1">
            Создайте бисквиты, кремы или начинки, чтобы собирать из них торты
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((sub) => {
            const calc = calculateSubRecipe(sub, ingredientsMap);
            const isExpanded = expandedId === sub.id;

            return (
              <div
                key={sub.id}
                className="bg-white rounded-2xl border border-[#E8DFD3] overflow-hidden transition"
              >
                <div
                  className="p-4 cursor-pointer active:bg-[#FAF7F2]/60"
                  onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#F3ECE2] text-[#5C4E46] text-[11px] font-medium mb-1">
                        {SUBRECIPE_CATEGORY_LABELS[sub.category]}
                      </span>
                      <h3 className="text-[15px] font-semibold text-[#231914] leading-snug">
                        {sub.name}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-bold text-[#231914] tabular-nums">
                        {formatMoney(calc.totalCost, currency)}
                      </div>
                      <div className="text-[11px] text-[#73635A] tabular-nums">
                        выход {formatWeight(calc.yieldWeightG)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#F3ECE2] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-[#73635A]">
                        100 г:{' '}
                        <strong className="text-[#231914]">
                          {formatMoneyExact(calc.costPer100g, currency)}
                        </strong>
                      </span>
                      <span className="text-[#73635A]">
                        1 кг:{' '}
                        <strong className="text-[#C85A32]">
                          {formatMoney(calc.costPerKg, currency)}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPrintTechCard(sub);
                        }}
                        className="p-1.5 rounded-xl text-[#73635A] hover:bg-[#F3ECE2]"
                        aria-label="Печать техкарты"
                        title="Печать техкарты / PDF"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(sub);
                        }}
                        className="p-1.5 rounded-xl text-[#73635A] hover:bg-[#F3ECE2]"
                        aria-label="Редактировать"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <span className="p-1 text-[#73635A]">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 bg-[#FAF7F2]/70 border-t border-[#E8DFD3] space-y-2.5">
                    <div className="space-y-1.5">
                      {calc.itemBreakdowns.map((item, idx) => (
                        <div
                          key={`${item.ingredientId}-${idx}`}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className={item.missing ? 'text-red-600' : 'text-[#231914]'}>
                            {item.name}
                          </span>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="text-[#73635A]">
                              {formatAmount(item.amount, item.unit)}
                            </span>
                            <span className="font-medium text-[#231914] w-16 text-right">
                              {formatMoneyExact(item.cost, currency)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                    {sub.notes && (
                      <p className="text-xs text-[#73635A] bg-white rounded-xl p-2.5 border border-[#E8DFD3]">
                        {sub.notes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit SubRecipe Modal */}
      <ModalSheet
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? 'Редактировать полуфабрикат' : 'Новый полуфабрикат'}
        subtitle="Бисквит, крем, начинка или ганаш для сборки десертов"
        footer={
          <div className="flex items-center gap-2">
            {editing && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Удалить полуфабрикат «${editing.name}»?`)) {
                    onDelete(editing.id);
                    setIsModalOpen(false);
                  }
                }}
                className="h-11 px-3.5 rounded-2xl border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center"
                aria-label="Удалить"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              form="subrecipe-form"
              className="flex-1 h-11 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] text-white font-semibold text-sm active:scale-[0.99] transition"
            >
              Сохранить · {formatMoney(draftCalc.totalCost, currency)}
            </button>
          </div>
        }
      >
        <form id="subrecipe-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">Название *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например, Крем-чиз на сливках"
              className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Категория</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SubRecipeCategory)}
                className="w-full h-11 px-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
              >
                {(Object.keys(SUBRECIPE_CATEGORY_LABELS) as SubRecipeCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {SUBRECIPE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#73635A]">Выход (г)</label>
                {draftCalc.rawWeightG > 0 && (
                  <button
                    type="button"
                    onClick={() => setYieldWeightG(String(Math.round(draftCalc.rawWeightG)))}
                    className="text-[11px] font-medium text-[#C85A32]"
                  >
                    ≈ {Math.round(draftCalc.rawWeightG)} г
                  </button>
                )}
              </div>
              <input
                type="number"
                inputMode="decimal"
                value={yieldWeightG}
                onChange={(e) => setYieldWeightG(e.target.value)}
                placeholder={String(Math.round(draftCalc.rawWeightG) || 500)}
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm tabular-nums focus:outline-none focus:border-[#C85A32]"
              />
            </div>
          </div>

          {/* Add ingredient row */}
          <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3 space-y-2.5">
            <div className="text-xs font-semibold text-[#231914]">Состав полуфабриката</div>
            <div className="flex gap-2">
              <select
                value={addIngId}
                onChange={(e) => setAddIngId(e.target.value)}
                className="flex-1 min-w-0 h-10 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs focus:outline-none focus:border-[#C85A32]"
              >
                {edibleIngredients.map((ing) => (
                  <option key={ing.id} value={ing.id}>
                    {ing.name} ({UNIT_LABELS[ing.unit]})
                  </option>
                ))}
              </select>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                value={addAmount}
                onChange={(e) => setAddAmount(e.target.value)}
                placeholder={selectedAddIng ? UNIT_LABELS[selectedAddIng.unit] : 'Кол-во'}
                className="w-20 h-10 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs tabular-nums text-right focus:outline-none focus:border-[#C85A32]"
              />
              <button
                type="button"
                onClick={handleAddItem}
                className="h-10 px-3 rounded-xl bg-[#231914] text-white text-xs font-medium shrink-0 active:scale-95"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {items.length > 0 && (
              <div className="divide-y divide-[#F3ECE2] pt-1">
                {items.map((item, idx) => {
                  const ing = ingredientsMap.get(item.ingredientId);
                  const cost = ing ? getIngredientUnitPrice(ing) * item.amount : 0;
                  return (
                    <div key={`${item.ingredientId}-${idx}`} className="py-2 flex items-center gap-2">
                      <span className="flex-1 text-xs text-[#231914] truncate">
                        {ing?.name ?? 'Удаленный продукт'}
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={item.amount || ''}
                        onChange={(e) => updateItemAmount(idx, e.target.value)}
                        className="w-16 h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E8DFD3] text-xs text-right tabular-nums"
                      />
                      <span className="text-[11px] text-[#73635A] w-5">
                        {ing ? UNIT_LABELS[ing.unit] : 'г'}
                      </span>
                      <span className="text-xs font-medium text-[#231914] w-14 text-right tabular-nums">
                        {formatMoney(cost, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="p-1 text-[#9E8F85] hover:text-red-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 border-t border-[#F3ECE2] flex items-center justify-between text-xs">
              <span className="text-[#73635A]">Себестоимость за 100 г / 1 кг</span>
              <span className="font-semibold text-[#C85A32] tabular-nums">
                {formatMoneyExact(draftCalc.costPer100g, currency)} ·{' '}
                {formatMoney(draftCalc.costPerKg, currency)}/кг
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">
              Заметки / технология
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Температура выпечки, нюансы упека..."
              className="w-full p-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
            />
          </div>
        </form>
      </ModalSheet>
    </div>
  );
};
