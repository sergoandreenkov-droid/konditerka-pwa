import React, { useMemo, useState } from 'react';
import { Check, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Ingredient, IngredientCategory, UnitType } from '../types';
import { getIngredientUnitPrice } from '../utils/calculations';
import {
  formatMoney,
  formatMoneyExact,
  generateId,
  INGREDIENT_CATEGORY_LABELS,
  UNIT_LABELS,
} from '../utils/storage';
import { ModalSheet } from './ModalSheet';

interface IngredientsViewProps {
  ingredients: Ingredient[];
  currency: string;
  onSave: (ingredient: Ingredient) => void;
  onDelete: (id: string) => void;
}

const CATEGORIES: Array<'all' | IngredientCategory> = [
  'all',
  'dairy',
  'flour',
  'chocolate',
  'berries',
  'eggs',
  'packaging',
  'decor',
  'other',
];

export const IngredientsView: React.FC<IngredientsViewProps> = ({
  ingredients,
  currency,
  onSave,
  onDelete,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | IngredientCategory>('all');
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Quick inline price edit
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [quickPriceValue, setQuickPriceValue] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<IngredientCategory>('dairy');
  const [unit, setUnit] = useState<UnitType>('g');
  const [packSize, setPackSize] = useState('1000');
  const [packPrice, setPackPrice] = useState('');
  const [supplier, setSupplier] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients
      .filter((ing) => {
        if (selectedCategory !== 'all' && ing.category !== selectedCategory) return false;
        if (q && !ing.name.toLowerCase().includes(q) && !(ing.supplier ?? '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [ingredients, search, selectedCategory]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory(selectedCategory === 'all' ? 'dairy' : selectedCategory);
    setUnit(selectedCategory === 'packaging' ? 'pcs' : 'g');
    setPackSize(selectedCategory === 'packaging' ? '1' : '1000');
    setPackPrice('');
    setSupplier('');
    setIsModalOpen(true);
  };

  const openEdit = (ing: Ingredient) => {
    setEditing(ing);
    setName(ing.name);
    setCategory(ing.category);
    setUnit(ing.unit);
    setPackSize(String(ing.packSize));
    setPackPrice(String(ing.packPrice));
    setSupplier(ing.supplier ?? '');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sizeNum = parseFloat(packSize.replace(',', '.'));
    const priceNum = parseFloat(packPrice.replace(',', '.'));
    if (!name.trim() || isNaN(sizeNum) || sizeNum <= 0 || isNaN(priceNum) || priceNum < 0) return;

    onSave({
      id: editing?.id ?? generateId('ing'),
      name: name.trim(),
      category,
      unit,
      packSize: sizeNum,
      packPrice: priceNum,
      supplier: supplier.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setIsModalOpen(false);
  };

  const startQuickPrice = (ing: Ingredient) => {
    setQuickEditId(ing.id);
    setQuickPriceValue(String(ing.packPrice));
  };

  const commitQuickPrice = (ing: Ingredient) => {
    const priceNum = parseFloat(quickPriceValue.replace(',', '.'));
    if (!isNaN(priceNum) && priceNum >= 0 && priceNum !== ing.packPrice) {
      onSave({
        ...ing,
        packPrice: priceNum,
        updatedAt: new Date().toISOString(),
      });
    }
    setQuickEditId(null);
  };

  const previewUnitPrice = (() => {
    const s = parseFloat(packSize.replace(',', '.'));
    const p = parseFloat(packPrice.replace(',', '.'));
    if (isNaN(s) || s <= 0 || isNaN(p) || p < 0) return null;
    if (unit === 'pcs') return `${formatMoneyExact(p / s, currency)} / шт`;
    return `${formatMoneyExact((p / s) * 100, currency)} / 100 ${UNIT_LABELS[unit]} · ${formatMoney((p / s) * 1000, currency)} / ${unit === 'g' ? 'кг' : 'л'}`;
  })();

  return (
    <div className="space-y-4">
      {/* Search + Add */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#73635A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск продукта или упаковки..."
            className="w-full h-11 pl-10 pr-4 rounded-2xl bg-white border border-[#E8DFD3] text-sm text-[#231914] placeholder:text-[#9E8F85] focus:outline-none focus:border-[#C85A32]"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="h-11 px-4 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] active:scale-[0.98] text-white font-medium text-sm flex items-center gap-1.5 shadow-sm transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Добавить</span>
        </button>
      </div>

      {/* Category chips */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          const label = cat === 'all' ? `Все (${ingredients.length})` : INGREDIENT_CATEGORY_LABELS[cat];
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

      {/* Info tip */}
      <div className="px-3.5 py-2.5 rounded-2xl bg-[#F3ECE2]/80 text-xs text-[#73635A] flex items-center gap-2">
        <Package className="w-4 h-4 text-[#C85A32] shrink-0" />
        <span>Нажмите на цену, чтобы быстро обновить ее — все рецепты и торты пересчитаются автоматически.</span>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-3xl border border-[#E8DFD3]">
          <p className="text-sm font-medium text-[#231914]">Ничего не найдено</p>
          <p className="text-xs text-[#73635A] mt-1">Добавьте новый ингредиент или упаковку</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((ing) => {
            const unitPrice = getIngredientUnitPrice(ing);
            const rateLabel =
              ing.unit === 'pcs'
                ? `${formatMoneyExact(unitPrice, currency)} / шт`
                : `${formatMoneyExact(unitPrice * 100, currency)} / 100 ${UNIT_LABELS[ing.unit]}`;
            const isPack = ing.category === 'packaging' || ing.category === 'decor';
            const isQuickEditing = quickEditId === ing.id;

            return (
              <div
                key={ing.id}
                className="bg-white rounded-2xl border border-[#E8DFD3] p-3.5 flex items-center justify-between gap-3 active:bg-[#FAF7F2]/60 transition"
              >
                <div className="min-w-0 flex-1" onClick={() => openEdit(ing)}>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#231914] truncate">{ing.name}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-[#73635A]">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                        isPack ? 'bg-[#FBECE6] text-[#C85A32]' : 'bg-[#F3ECE2] text-[#5C4E46]'
                      }`}
                    >
                      {INGREDIENT_CATEGORY_LABELS[ing.category]}
                    </span>
                    <span className="tabular-nums">
                      фасовка {ing.packSize} {UNIT_LABELS[ing.unit]}
                    </span>
                    <span className="text-[#B5A89E]">•</span>
                    <span className="tabular-nums font-medium text-[#231914]/80">{rateLabel}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isQuickEditing ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        inputMode="decimal"
                        autoFocus
                        value={quickPriceValue}
                        onChange={(e) => setQuickPriceValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitQuickPrice(ing);
                          if (e.key === 'Escape') setQuickEditId(null);
                        }}
                        className="w-20 h-9 px-2 rounded-xl border border-[#C85A32] bg-[#FAF7F2] text-sm font-semibold text-right tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitQuickPrice(ing)}
                        className="w-9 h-9 rounded-xl bg-[#26734D] text-white flex items-center justify-center active:scale-95"
                        aria-label="Сохранить цену"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startQuickPrice(ing)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] hover:border-[#C85A32] text-right transition active:scale-95"
                      title="Быстро изменить цену"
                    >
                      <div className="text-sm font-bold text-[#231914] tabular-nums">
                        {formatMoney(ing.packPrice, currency)}
                      </div>
                      <div className="text-[10px] text-[#73635A]">за пачку</div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEdit(ing)}
                    aria-label="Редактировать"
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[#73635A] hover:bg-[#F3ECE2] active:scale-95"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <ModalSheet
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? 'Редактировать позицию' : 'Новый ингредиент / упаковка'}
        subtitle="Цена автоматически обновится во всех рецептах"
        footer={
          <div className="flex items-center gap-2">
            {editing && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Удалить «${editing.name}»?`)) {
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
              form="ingredient-form"
              className="flex-1 h-11 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] text-white font-semibold text-sm active:scale-[0.99] transition"
            >
              {editing ? 'Сохранить изменения' : 'Добавить на склад'}
            </button>
          </div>
        }
      >
        <form id="ingredient-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">Название *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например, Масло сливочное 82,5%"
              className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Категория</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as IngredientCategory)}
                className="w-full h-11 px-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
              >
                {(Object.keys(INGREDIENT_CATEGORY_LABELS) as IngredientCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {INGREDIENT_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Единица измерения</label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F3ECE2] h-11">
                {(['g', 'ml', 'pcs'] as UnitType[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`rounded-xl text-xs font-semibold transition ${
                      unit === u ? 'bg-white text-[#231914] shadow-xs' : 'text-[#73635A]'
                    }`}
                  >
                    {UNIT_LABELS[u]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">
                Вес / кол-во в пачке ({UNIT_LABELS[unit]}) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                required
                value={packSize}
                onChange={(e) => setPackSize(e.target.value)}
                placeholder="180"
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm tabular-nums focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">
                Цена за пачку ({currency}) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                required
                value={packPrice}
                onChange={(e) => setPackPrice(e.target.value)}
                placeholder="235"
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm tabular-nums focus:outline-none focus:border-[#C85A32]"
              />
            </div>
          </div>

          {previewUnitPrice && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#E8F5EE] text-[#26734D] text-xs font-medium tabular-nums">
              Расчетная цена: {previewUnitPrice}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">Магазин / поставщик</label>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Необязательно (например, Метро, Озон)"
              className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
            />
          </div>
        </form>
      </ModalSheet>
    </div>
  );
};
