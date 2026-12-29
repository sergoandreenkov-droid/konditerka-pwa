import React, { useMemo, useState } from 'react';
import {
  Cake,
  Check,
  Copy,
  Flame,
  Pencil,
  Plus,
  Printer,
  Scale,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  Dessert,
  DessertCategory,
  Ingredient,
  IngredientUsage,
  PricingMode,
  SubRecipe,
  SubRecipeUsage,
} from '../types';
import { calculateDessert, calculateSubRecipe, getIngredientUnitPrice } from '../utils/calculations';
import {
  DESSERT_CATEGORY_LABELS,
  formatAmount,
  formatMoney,
  formatMoneyExact,
  formatWeight,
  generateId,
  UNIT_LABELS,
} from '../utils/storage';
import { ModalSheet } from './ModalSheet';

interface DessertsViewProps {
  desserts: Dessert[];
  subRecipes: SubRecipe[];
  ingredients: Ingredient[];
  settings: AppSettings;
  onSave: (dessert: Dessert) => void;
  onDelete: (id: string) => void;
  onPrintTechCard: (payload: {
    dessert: Dessert;
    scaleFactor: number;
    targetDiameterCm?: number;
    mode?: 'internal' | 'client';
  }) => void;
  onCreateOrderFromDessert: (payload: {
    dessert: Dessert;
    scaleFactor: number;
    targetWeightG: number;
    targetDiameterCm?: number;
    unitPrice: number;
  }) => void;
}

const CATEGORIES: Array<'all' | DessertCategory> = [
  'all',
  'cake',
  'bento',
  'cupcakes',
  'pastry',
  'other',
];

type ScaleMode = 'base' | 'weight' | 'diameter' | 'portions';

export const DessertsView: React.FC<DessertsViewProps> = ({
  desserts,
  subRecipes,
  ingredients,
  settings,
  onSave,
  onDelete,
  onPrintTechCard,
  onCreateOrderFromDessert,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | DessertCategory>('all');

  // Detail / Scaler sheet state
  const [viewingDessertId, setViewingDessertId] = useState<string | null>(null);
  const [scaleMode, setScaleMode] = useState<ScaleMode>('base');
  const [targetWeightKg, setTargetWeightKg] = useState('2');
  const [targetDiameterCm, setTargetDiameterCm] = useState('18');
  const [targetPortions, setTargetPortions] = useState('10');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Editor modal state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Dessert | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<DessertCategory>('cake');
  const [baseDiameterCm, setBaseDiameterCm] = useState('18');
  const [baseWeightG, setBaseWeightG] = useState('2000');
  const [portions, setPortions] = useState('10');
  const [subRecipeUsages, setSubRecipeUsages] = useState<SubRecipeUsage[]>([]);
  const [directIngredients, setDirectIngredients] = useState<IngredientUsage[]>([]);
  const [laborHours, setLaborHours] = useState('2.5');
  const [pricingMode, setPricingMode] = useState<PricingMode>('fixed');
  const [markupMultiplier, setMarkupMultiplier] = useState(String(settings.defaultMarkupMultiplier));
  const [sellingPrice, setSellingPrice] = useState('4500');
  const [notes, setNotes] = useState('');

  // Quick selectors in editor
  const [pickSubId, setPickSubId] = useState('');
  const [pickSubWeight, setPickSubWeight] = useState('');
  const [pickIngId, setPickIngId] = useState('');
  const [pickIngAmount, setPickIngAmount] = useState('');

  const ingredientsMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const subRecipesMap = useMemo(() => new Map(subRecipes.map((s) => [s.id, s])), [subRecipes]);

  const sortedSubs = useMemo(
    () => [...subRecipes].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [subRecipes]
  );
  const sortedIngs = useMemo(
    () => [...ingredients].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [ingredients]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return desserts
      .filter((d) => {
        if (selectedCategory !== 'all' && d.category !== selectedCategory) return false;
        if (q && !d.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [desserts, search, selectedCategory]);

  const viewingDessert = useMemo(
    () => desserts.find((d) => d.id === viewingDessertId) ?? null,
    [desserts, viewingDessertId]
  );

  const openDetail = (dessert: Dessert) => {
    setViewingDessertId(dessert.id);
    setScaleMode('base');
    setTargetWeightKg(String(Math.round((dessert.baseWeightG / 1000) * 100) / 100));
    setTargetDiameterCm(String(dessert.baseDiameterCm ?? 18));
    setTargetPortions(String(dessert.portions));
  };

  const activeScaleFactor = useMemo(() => {
    if (!viewingDessert || scaleMode === 'base') return 1;
    if (scaleMode === 'weight') {
      const kg = parseFloat(targetWeightKg.replace(',', '.'));
      if (isNaN(kg) || kg <= 0) return 1;
      return (kg * 1000) / viewingDessert.baseWeightG;
    }
    if (scaleMode === 'diameter') {
      const d = parseFloat(targetDiameterCm.replace(',', '.'));
      const baseD = viewingDessert.baseDiameterCm || 18;
      if (isNaN(d) || d <= 0) return 1;
      return (d / baseD) ** 2;
    }
    if (scaleMode === 'portions') {
      const p = parseFloat(targetPortions.replace(',', '.'));
      if (isNaN(p) || p <= 0) return 1;
      return p / viewingDessert.portions;
    }
    return 1;
  }, [viewingDessert, scaleMode, targetWeightKg, targetDiameterCm, targetPortions]);

  const viewingCalc = useMemo(() => {
    if (!viewingDessert) return null;
    return calculateDessert(
      viewingDessert,
      subRecipesMap,
      ingredientsMap,
      settings,
      activeScaleFactor
    );
  }, [viewingDessert, subRecipesMap, ingredientsMap, settings, activeScaleFactor]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory(selectedCategory === 'all' ? 'cake' : selectedCategory);
    setBaseDiameterCm('18');
    setBaseWeightG('2000');
    setPortions('10');
    setSubRecipeUsages([]);
    setDirectIngredients([]);
    setLaborHours('2.5');
    setPricingMode('markup');
    setMarkupMultiplier(String(settings.defaultMarkupMultiplier));
    setSellingPrice('4500');
    setNotes('');
    setPickSubId(sortedSubs[0]?.id ?? '');
    setPickSubWeight('');
    setPickIngId(sortedIngs[0]?.id ?? '');
    setPickIngAmount('');
    setIsEditorOpen(true);
  };

  const openEdit = (dessert: Dessert) => {
    setViewingDessertId(null);
    setEditing(dessert);
    setName(dessert.name);
    setCategory(dessert.category);
    setBaseDiameterCm(dessert.baseDiameterCm ? String(dessert.baseDiameterCm) : '');
    setBaseWeightG(String(dessert.baseWeightG));
    setPortions(String(dessert.portions));
    setSubRecipeUsages(dessert.subRecipes.map((s) => ({ ...s })));
    setDirectIngredients(dessert.ingredients.map((i) => ({ ...i })));
    setLaborHours(String(dessert.laborHours));
    setPricingMode(dessert.pricingMode);
    setMarkupMultiplier(String(dessert.markupMultiplier));
    setSellingPrice(String(dessert.sellingPrice));
    setNotes(dessert.notes ?? '');
    setPickSubId(sortedSubs[0]?.id ?? '');
    setPickSubWeight('');
    setPickIngId(sortedIngs[0]?.id ?? '');
    setPickIngAmount('');
    setIsEditorOpen(true);
  };

  const draftWeightSum = useMemo(() => {
    const subsSum = subRecipeUsages.reduce((acc, s) => acc + (s.weightG || 0), 0);
    const edibleIngsSum = directIngredients.reduce((acc, item) => {
      const ing = ingredientsMap.get(item.ingredientId);
      if (!ing || ing.category === 'packaging') return acc;
      if (ing.unit === 'g' || ing.unit === 'ml') return acc + (item.amount || 0);
      return acc;
    }, 0);
    return Math.round(subsSum + edibleIngsSum);
  }, [subRecipeUsages, directIngredients, ingredientsMap]);

  const draftDessertCalc = useMemo(() => {
    const temp: Dessert = {
      id: 'draft',
      name,
      category,
      baseDiameterCm: parseFloat(baseDiameterCm) || undefined,
      baseWeightG: parseFloat(baseWeightG) || draftWeightSum || 1000,
      portions: parseFloat(portions) || 1,
      subRecipes: subRecipeUsages,
      ingredients: directIngredients,
      laborHours: parseFloat(laborHours.replace(',', '.')) || 0,
      pricingMode,
      markupMultiplier: parseFloat(markupMultiplier.replace(',', '.')) || settings.defaultMarkupMultiplier,
      sellingPrice: parseFloat(sellingPrice.replace(',', '.')) || 0,
      updatedAt: '',
    };
    return calculateDessert(temp, subRecipesMap, ingredientsMap, settings, 1);
  }, [
    name,
    category,
    baseDiameterCm,
    baseWeightG,
    draftWeightSum,
    portions,
    subRecipeUsages,
    directIngredients,
    laborHours,
    pricingMode,
    markupMultiplier,
    sellingPrice,
    subRecipesMap,
    ingredientsMap,
    settings,
  ]);

  const handleSaveDessert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const finalWeight = parseFloat(baseWeightG.replace(',', '.')) || draftWeightSum || 1000;
    const finalPortions = Math.max(1, parseInt(portions, 10) || 1);
    const finalMarkup =
      parseFloat(markupMultiplier.replace(',', '.')) || settings.defaultMarkupMultiplier;
    const finalSellingPrice =
      pricingMode === 'markup'
        ? draftDessertCalc.recommendedPrice
        : parseFloat(sellingPrice.replace(',', '.')) || draftDessertCalc.recommendedPrice;

    onSave({
      id: editing?.id ?? generateId('des'),
      name: name.trim(),
      category,
      baseDiameterCm: parseFloat(baseDiameterCm.replace(',', '.')) || undefined,
      baseWeightG: finalWeight,
      portions: finalPortions,
      subRecipes: subRecipeUsages.filter((s) => s.weightG > 0),
      ingredients: directIngredients.filter((i) => i.amount > 0),
      laborHours: parseFloat(laborHours.replace(',', '.')) || 0,
      pricingMode,
      markupMultiplier: finalMarkup,
      sellingPrice: finalSellingPrice,
      notes: notes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setIsEditorOpen(false);
  };

  const handleCopySummary = (dessert: Dessert, calc: ReturnType<typeof calculateDessert>) => {
    const lines = [
      `🎂 ${dessert.name}`,
      `Вес: ${formatWeight(calc.weightG)}${
        scaleMode === 'diameter' && targetDiameterCm
          ? ` (Ø ${targetDiameterCm} см)`
          : dessert.baseDiameterCm && activeScaleFactor === 1
          ? ` (Ø ${dessert.baseDiameterCm} см)`
          : ''
      } · ${calc.portions} порц.`,
      `Себестоимость (продукты + упаковка + ЖКХ): ${formatMoney(calc.directCost, settings.currency)}`,
      `Цена для клиента: ${formatMoney(calc.sellingPrice, settings.currency)} (${formatMoney(calc.pricePerKg, settings.currency)}/кг)`,
      `Заработок на руки: ${formatMoney(calc.netProfit, settings.currency)} (${Math.round(calc.marginPercent)}%)`,
      `КБЖУ на 100 г: ${calc.nutritionPer100g.kcal} ккал (Б ${calc.nutritionPer100g.protein} · Ж ${calc.nutritionPer100g.fat} · У ${calc.nutritionPer100g.carbs})`,
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    setCopiedId(dessert.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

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
            placeholder="Поиск торта или десерта..."
            className="w-full h-11 pl-10 pr-4 rounded-2xl bg-white border border-[#E8DFD3] text-sm text-[#231914] placeholder:text-[#9E8F85] focus:outline-none focus:border-[#C85A32]"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="h-11 px-4 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] active:scale-[0.98] text-white font-medium text-sm flex items-center gap-1.5 shadow-sm transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Десерт</span>
        </button>
      </div>

      {/* Category pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          const label = cat === 'all' ? `Все (${desserts.length})` : DESSERT_CATEGORY_LABELS[cat];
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

      {/* Dessert Cards */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-3xl border border-[#E8DFD3]">
          <Cake className="w-8 h-8 text-[#C85A32]/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-[#231914]">Десертов пока нет</p>
          <p className="text-xs text-[#73635A] mt-1">
            Соберите первый торт из полуфабрикатов и ингредиентов
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((dessert) => {
            const calc = calculateDessert(dessert, subRecipesMap, ingredientsMap, settings, 1);
            return (
              <div
                key={dessert.id}
                onClick={() => openDetail(dessert)}
                className="bg-white rounded-3xl border border-[#E8DFD3] p-4 shadow-[0_1px_2px_rgba(35,25,20,0.03)] active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-[#F3ECE2] text-[#5C4E46] text-[11px] font-medium">
                        {DESSERT_CATEGORY_LABELS[dessert.category]}
                      </span>
                      <span className="text-[11px] text-[#73635A] tabular-nums">
                        {formatWeight(calc.weightG)}
                        {dessert.baseDiameterCm ? ` · Ø ${dessert.baseDiameterCm} см` : ''}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#231914] leading-snug">
                      {dessert.name}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-lg font-bold text-[#231914] tabular-nums leading-tight">
                      {formatMoney(calc.sellingPrice, settings.currency)}
                    </div>
                    <div className="text-[11px] text-[#73635A] tabular-nums mt-0.5">
                      {formatMoney(calc.pricePerKg, settings.currency)}/кг
                    </div>
                  </div>
                </div>

                {/* Cost / Profit Trio */}
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-[#FAF7F2] px-2.5 py-2 min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-tight text-[#73635A] truncate">
                      Себестоимость
                    </div>
                    <div className="text-sm font-semibold text-[#231914] tabular-nums mt-0.5 truncate">
                      {formatMoney(calc.directCost, settings.currency)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#E8F5EE] px-2.5 py-2 min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-tight text-[#26734D] truncate">
                      Прибыль
                    </div>
                    <div className="text-sm font-semibold text-[#26734D] tabular-nums mt-0.5 truncate">
                      +{formatMoney(calc.netProfit, settings.currency)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#FAF7F2] px-2.5 py-2 min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-tight text-[#73635A] truncate">
                      Маржа
                    </div>
                    <div className="text-sm font-semibold text-[#C85A32] tabular-nums mt-0.5 truncate">
                      {Math.round(calc.marginPercent)}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail + Instant Scaler Sheet */}
      <ModalSheet
        open={Boolean(viewingDessert && viewingCalc)}
        onClose={() => setViewingDessertId(null)}
        title={viewingDessert?.name ?? ''}
        subtitle={
          viewingDessert && viewingCalc
            ? `${formatWeight(viewingCalc.weightG)} · ${viewingCalc.portions} порц. · ×${activeScaleFactor.toFixed(2)}`
            : undefined
        }
        footer={
          viewingDessert && viewingCalc ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openEdit(viewingDessert)}
                className="h-11 px-3 rounded-2xl border border-[#E8DFD3] bg-[#FAF7F2] text-[#231914] text-sm font-medium flex items-center gap-1.5"
                title="Редактировать"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onPrintTechCard({
                    dessert: viewingDessert,
                    scaleFactor: activeScaleFactor,
                    targetDiameterCm:
                      scaleMode === 'diameter'
                        ? parseFloat(targetDiameterCm) || viewingDessert.baseDiameterCm
                        : viewingDessert.baseDiameterCm,
                    mode: 'internal',
                  })
                }
                className="h-11 px-2.5 rounded-2xl border border-[#E8DFD3] bg-[#FAF7F2] text-[#231914] text-xs font-semibold flex items-center gap-1 active:scale-95"
                title="Техкарта для кондитера (с себестоимостью)"
              >
                <Printer className="w-4 h-4 text-[#C85A32]" />
                <span>ТТК</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onPrintTechCard({
                    dessert: viewingDessert,
                    scaleFactor: activeScaleFactor,
                    targetDiameterCm:
                      scaleMode === 'diameter'
                        ? parseFloat(targetDiameterCm) || viewingDessert.baseDiameterCm
                        : viewingDessert.baseDiameterCm,
                    mode: 'client',
                  })
                }
                className="h-11 px-2.5 rounded-2xl border border-[#26734D]/30 bg-[#E8F5EE] text-[#1E5B3D] text-xs font-semibold flex items-center gap-1 active:scale-95"
                title="Техкарта для клиента (без себестоимости и прибыли)"
              >
                <Printer className="w-4 h-4 text-[#26734D]" />
                <span>Клиенту</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopySummary(viewingDessert, viewingCalc)}
                className="h-11 w-11 rounded-2xl border border-[#E8DFD3] bg-[#FAF7F2] text-[#73635A] flex items-center justify-center shrink-0"
                title="Скопировать расчет"
              >
                {copiedId === viewingDessert.id ? (
                  <Check className="w-4 h-4 text-[#26734D]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onCreateOrderFromDessert({
                    dessert: viewingDessert,
                    scaleFactor: activeScaleFactor,
                    targetWeightG: viewingCalc.weightG,
                    targetDiameterCm:
                      scaleMode === 'diameter'
                        ? parseFloat(targetDiameterCm) || viewingDessert.baseDiameterCm
                        : viewingDessert.baseDiameterCm,
                    unitPrice: viewingCalc.sellingPrice,
                  });
                  setViewingDessertId(null);
                }}
                className="flex-1 h-11 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] text-white font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>В заказ · {formatMoney(viewingCalc.sellingPrice, settings.currency)}</span>
              </button>
            </div>
          ) : undefined
        }
      >
        {viewingDessert && viewingCalc && (
          <div className="space-y-4">
            {/* Instant Order Scaler */}
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#231914]">
                  <Scale className="w-4 h-4 text-[#C85A32]" />
                  <span>Быстрый пересчет под заказ</span>
                </div>
                {activeScaleFactor !== 1 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FBECE6] text-[#C85A32] text-[11px] font-semibold tabular-nums">
                    ×{activeScaleFactor.toFixed(2)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F3ECE2]">
                {(
                  [
                    ['base', 'База'],
                    ['weight', 'Вес (кг)'],
                    ['diameter', 'Диаметр'],
                    ['portions', 'Порции'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScaleMode(mode)}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                      scaleMode === mode
                        ? 'bg-white text-[#231914] shadow-xs'
                        : 'text-[#73635A]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {scaleMode === 'weight' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#73635A] flex-1">Нужный вес торта (кг):</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(e.target.value)}
                    className="w-24 h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#C85A32] text-sm font-semibold text-right tabular-nums focus:outline-none"
                  />
                </div>
              )}

              {scaleMode === 'diameter' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#73635A] flex-1">
                    Нужный диаметр (база Ø {viewingDessert.baseDiameterCm ?? 18} см):
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="1"
                    value={targetDiameterCm}
                    onChange={(e) => setTargetDiameterCm(e.target.value)}
                    className="w-24 h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#C85A32] text-sm font-semibold text-right tabular-nums focus:outline-none"
                  />
                </div>
              )}

              {scaleMode === 'portions' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#73635A] flex-1">
                    Количество порций / шт (база {viewingDessert.portions}):
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    value={targetPortions}
                    onChange={(e) => setTargetPortions(e.target.value)}
                    className="w-24 h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#C85A32] text-sm font-semibold text-right tabular-nums focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Financial Breakdown */}
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-3">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-xs text-[#73635A]">Цена продажи</div>
                  <div className="text-2xl font-bold text-[#231914] tabular-nums">
                    {formatMoney(viewingCalc.sellingPrice, settings.currency)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#26734D]">На руки (после закупки)</div>
                  <div className="text-lg font-bold text-[#26734D] tabular-nums">
                    +{formatMoney(viewingCalc.netProfit, settings.currency)} (
                    {Math.round(viewingCalc.marginPercent)}%)
                  </div>
                </div>
              </div>

              {/* Stacked bar */}
              {viewingCalc.sellingPrice > 0 && (
                <div className="h-2.5 w-full rounded-full bg-[#F3ECE2] overflow-hidden flex">
                  <div
                    className="bg-[#C85A32] h-full"
                    style={{
                      width: `${Math.min(100, (viewingCalc.ingredientsCost / viewingCalc.sellingPrice) * 100)}%`,
                    }}
                    title="Продукты"
                  />
                  <div
                    className="bg-[#E5A357] h-full"
                    style={{
                      width: `${Math.min(100, ((viewingCalc.packagingCost + viewingCalc.overheadCost) / viewingCalc.sellingPrice) * 100)}%`,
                    }}
                    title="Упаковка и ЖКХ"
                  />
                  <div
                    className="bg-[#26734D] h-full"
                    style={{
                      width: `${Math.max(0, (viewingCalc.netProfit / viewingCalc.sellingPrice) * 100)}%`,
                    }}
                    title="Прибыль"
                  />
                </div>
              )}

              <div className="space-y-1.5 text-xs pt-1">
                <div className="flex justify-between">
                  <span className="text-[#73635A] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#C85A32]" />
                    Продукты (ингредиенты)
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatMoney(viewingCalc.ingredientsCost, settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#73635A] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#E5A357]" />
                    Упаковка и декор
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatMoney(viewingCalc.packagingCost, settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#73635A]">
                    Электричество и амортизация (
                    {viewingDessert.overheadPercent ?? settings.defaultOverheadPercent}%)
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatMoney(viewingCalc.overheadCost, settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-[#F3ECE2] font-semibold text-[#231914]">
                  <span>Итого прямая себестоимость</span>
                  <span className="tabular-nums">
                    {formatMoney(viewingCalc.directCost, settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#73635A]">
                  <span>
                    Работа кондитера (~{(viewingDessert.laborHours * (activeScaleFactor === 1 ? 1 : 0.4 + 0.6 * activeScaleFactor)).toFixed(1)} ч ×{' '}
                    {viewingDessert.laborRatePerHour ?? settings.defaultHourlyRate} {settings.currency})
                  </span>
                  <span className="tabular-nums">
                    {formatMoney(viewingCalc.laborCost, settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#73635A]">
                  <span>Чистая прибыль бизнеса (сверх оплаты труда)</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      viewingCalc.businessProfit >= 0 ? 'text-[#26734D]' : 'text-red-600'
                    }`}
                  >
                    {viewingCalc.businessProfit >= 0 ? '+' : ''}
                    {formatMoney(viewingCalc.businessProfit, settings.currency)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F3ECE2] text-xs">
                <div className="bg-[#FAF7F2] rounded-xl px-3 py-2">
                  <div className="text-[10px] text-[#73635A]">За 1 кг</div>
                  <div className="font-semibold tabular-nums text-[#231914]">
                    {formatMoney(viewingCalc.costPerKg, settings.currency)} →{' '}
                    {formatMoney(viewingCalc.pricePerKg, settings.currency)}
                  </div>
                </div>
                <div className="bg-[#FAF7F2] rounded-xl px-3 py-2">
                  <div className="text-[10px] text-[#73635A]">За 1 порцию / шт</div>
                  <div className="font-semibold tabular-nums text-[#231914]">
                    {formatMoney(viewingCalc.costPerPortion, settings.currency)} →{' '}
                    {formatMoney(viewingCalc.pricePerPortion, settings.currency)}
                  </div>
                </div>
              </div>
            </div>

            {/* Nutrition (КБЖУ) */}
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#231914]">
                  <Flame className="w-4 h-4 text-[#C85A32]" />
                  <span>Калорийность и КБЖУ</span>
                </div>
                <span className="text-[11px] font-semibold text-[#C85A32] tabular-nums">
                  {viewingCalc.nutritionPer100g.kcal} ккал / 100 г
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl bg-[#FAF7F2] py-2 px-1">
                  <div className="text-[10px] text-[#73635A]">Ккал</div>
                  <div className="text-xs font-bold text-[#231914] tabular-nums mt-0.5">
                    {viewingCalc.nutritionPer100g.kcal}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] py-2 px-1">
                  <div className="text-[10px] text-[#73635A]">Белки</div>
                  <div className="text-xs font-bold text-[#231914] tabular-nums mt-0.5">
                    {viewingCalc.nutritionPer100g.protein} г
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] py-2 px-1">
                  <div className="text-[10px] text-[#73635A]">Жиры</div>
                  <div className="text-xs font-bold text-[#231914] tabular-nums mt-0.5">
                    {viewingCalc.nutritionPer100g.fat} г
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] py-2 px-1">
                  <div className="text-[10px] text-[#73635A]">Углеводы</div>
                  <div className="text-xs font-bold text-[#231914] tabular-nums mt-0.5">
                    {viewingCalc.nutritionPer100g.carbs} г
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#73635A] pt-1 border-t border-[#F3ECE2] tabular-nums">
                <span>
                  1 порция: <strong className="text-[#231914]">{viewingCalc.nutritionPerPortion.kcal} ккал</strong> (Б {viewingCalc.nutritionPerPortion.protein} · Ж {viewingCalc.nutritionPerPortion.fat} · У {viewingCalc.nutritionPerPortion.carbs})
                </span>
              </div>
            </div>

            {/* Recipe Composition (Scaled!) */}
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-3">
              <div className="text-xs font-semibold text-[#231914]">
                Состав и граммовки {activeScaleFactor !== 1 ? '(пересчитано)' : ''}
              </div>

              {viewingCalc.subRecipeBreakdowns.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#73635A] uppercase tracking-wider">
                    Полуфабрикаты
                  </div>
                  {viewingCalc.subRecipeBreakdowns.map((s, idx) => (
                    <div
                      key={`${s.subRecipeId}-${idx}`}
                      className="flex items-center justify-between text-xs py-1 border-b border-[#F3ECE2] last:border-0"
                    >
                      <span className="text-[#231914] font-medium">{s.name}</span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-[#73635A]">{formatWeight(s.weightG)}</span>
                        <span className="font-semibold w-16 text-right">
                          {formatMoney(s.cost, settings.currency)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {viewingCalc.directIngredientBreakdowns.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#73635A] uppercase tracking-wider">
                    Доп. ингредиенты и упаковка
                  </div>
                  {viewingCalc.directIngredientBreakdowns.map((item, idx) => (
                    <div
                      key={`${item.ingredientId}-${idx}`}
                      className="flex items-center justify-between text-xs py-1 border-b border-[#F3ECE2] last:border-0"
                    >
                      <span className="text-[#231914]">{item.name}</span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-[#73635A]">
                          {formatAmount(item.amount, item.unit)}
                        </span>
                        <span className="font-semibold w-16 text-right">
                          {formatMoneyExact(item.cost, settings.currency)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {viewingDessert.notes && (
                <p className="text-xs text-[#73635A] bg-[#FAF7F2] rounded-xl p-2.5">
                  {viewingDessert.notes}
                </p>
              )}
            </div>
          </div>
        )}
      </ModalSheet>

      {/* Create / Edit Dessert Modal */}
      <ModalSheet
        open={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        title={editing ? 'Редактировать десерт' : 'Новый десерт'}
        subtitle="Соберите изделие из полуфабрикатов, продуктов и упаковки"
        footer={
          <div className="flex items-center gap-2">
            {editing && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Удалить десерт «${editing.name}»?`)) {
                    onDelete(editing.id);
                    setIsEditorOpen(false);
                  }
                }}
                className="h-11 px-3.5 rounded-2xl border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              form="dessert-form"
              className="flex-1 h-11 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] text-white font-semibold text-sm active:scale-[0.99] transition"
            >
              Сохранить · {formatMoney(draftDessertCalc.sellingPrice, settings.currency)}
            </button>
          </div>
        }
      >
        <form id="dessert-form" onSubmit={handleSaveDessert} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">Название *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например, Торт «Вишня — Шоколад»"
              className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">Категория</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DessertCategory)}
                className="w-full h-11 px-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
              >
                {(Object.keys(DESSERT_CATEGORY_LABELS) as DessertCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {DESSERT_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">
                Диаметр формы (см)
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={baseDiameterCm}
                onChange={(e) => setBaseDiameterCm(e.target.value)}
                placeholder="18"
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm tabular-nums focus:outline-none focus:border-[#C85A32]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#73635A]">Итоговый вес (г)</label>
                {draftWeightSum > 0 && (
                  <button
                    type="button"
                    onClick={() => setBaseWeightG(String(draftWeightSum))}
                    className="text-[11px] font-medium text-[#C85A32]"
                  >
                    ≈ {draftWeightSum} г
                  </button>
                )}
              </div>
              <input
                type="number"
                inputMode="numeric"
                value={baseWeightG}
                onChange={(e) => setBaseWeightG(e.target.value)}
                placeholder="2000"
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm tabular-nums focus:outline-none focus:border-[#C85A32]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#73635A] mb-1.5">
                Порций / штук
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                value={portions}
                onChange={(e) => setPortions(e.target.value)}
                placeholder="10"
                className="w-full h-11 px-3.5 rounded-2xl bg-white border border-[#E8DFD3] text-sm tabular-nums focus:outline-none focus:border-[#C85A32]"
              />
            </div>
          </div>

          {/* Sub-recipes section */}
          <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3 space-y-2.5">
            <div className="text-xs font-semibold text-[#231914]">Полуфабрикаты (ПФ)</div>
            <div className="flex gap-2">
              <select
                value={pickSubId}
                onChange={(e) => setPickSubId(e.target.value)}
                className="flex-1 min-w-0 h-10 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs"
              >
                {sortedSubs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                inputMode="decimal"
                value={pickSubWeight}
                onChange={(e) => setPickSubWeight(e.target.value)}
                placeholder="г"
                className="w-20 h-10 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs text-right tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  const w = parseFloat(pickSubWeight.replace(',', '.'));
                  if (!pickSubId || isNaN(w) || w <= 0) return;
                  setSubRecipeUsages((prev) => [...prev, { subRecipeId: pickSubId, weightG: w }]);
                  setPickSubWeight('');
                }}
                className="h-10 px-3 rounded-xl bg-[#231914] text-white text-xs shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {subRecipeUsages.length > 0 && (
              <div className="divide-y divide-[#F3ECE2]">
                {subRecipeUsages.map((u, idx) => {
                  const sub = subRecipesMap.get(u.subRecipeId);
                  const cost = sub
                    ? calculateSubRecipe(sub, ingredientsMap).costPerGram * u.weightG
                    : 0;
                  return (
                    <div key={`${u.subRecipeId}-${idx}`} className="py-2 flex items-center gap-2">
                      <span className="flex-1 text-xs truncate">{sub?.name ?? 'Удаленный ПФ'}</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={u.weightG || ''}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value.replace(',', '.'));
                          setSubRecipeUsages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, weightG: isNaN(val) ? 0 : val } : item
                            )
                          );
                        }}
                        className="w-16 h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E8DFD3] text-xs text-right tabular-nums"
                      />
                      <span className="text-[11px] text-[#73635A]">г</span>
                      <span className="text-xs font-medium w-14 text-right tabular-nums">
                        {formatMoney(cost, settings.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSubRecipeUsages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-[#9E8F85] hover:text-red-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Direct Ingredients & Packaging */}
          <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3 space-y-2.5">
            <div className="text-xs font-semibold text-[#231914]">
              Упаковка, декор и доп. ингредиенты
            </div>
            <div className="flex gap-2">
              <select
                value={pickIngId}
                onChange={(e) => setPickIngId(e.target.value)}
                className="flex-1 min-w-0 h-10 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs"
              >
                {sortedIngs.map((ing) => (
                  <option key={ing.id} value={ing.id}>
                    {ing.name} ({UNIT_LABELS[ing.unit]})
                  </option>
                ))}
              </select>
              <input
                type="number"
                inputMode="decimal"
                value={pickIngAmount}
                onChange={(e) => setPickIngAmount(e.target.value)}
                placeholder="кол-во"
                className="w-20 h-10 px-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs text-right tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  const a = parseFloat(pickIngAmount.replace(',', '.'));
                  if (!pickIngId || isNaN(a) || a <= 0) return;
                  setDirectIngredients((prev) => [...prev, { ingredientId: pickIngId, amount: a }]);
                  setPickIngAmount('');
                }}
                className="h-10 px-3 rounded-xl bg-[#231914] text-white text-xs shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {directIngredients.length > 0 && (
              <div className="divide-y divide-[#F3ECE2]">
                {directIngredients.map((u, idx) => {
                  const ing = ingredientsMap.get(u.ingredientId);
                  const cost = ing ? getIngredientUnitPrice(ing) * u.amount : 0;
                  return (
                    <div key={`${u.ingredientId}-${idx}`} className="py-2 flex items-center gap-2">
                      <span className="flex-1 text-xs truncate">{ing?.name ?? 'Удалено'}</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={u.amount || ''}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value.replace(',', '.'));
                          setDirectIngredients((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, amount: isNaN(val) ? 0 : val } : item
                            )
                          );
                        }}
                        className="w-16 h-8 px-2 rounded-lg bg-[#FAF7F2] border border-[#E8DFD3] text-xs text-right tabular-nums"
                      />
                      <span className="text-[11px] text-[#73635A] w-5">
                        {ing ? UNIT_LABELS[ing.unit] : 'г'}
                      </span>
                      <span className="text-xs font-medium w-14 text-right tabular-nums">
                        {formatMoney(cost, settings.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDirectIngredients((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-[#9E8F85] hover:text-red-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Labor & Pricing */}
          <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3.5 space-y-3">
            <div className="text-xs font-semibold text-[#231914]">Ценообразование и работа</div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#73635A] mb-1">Время работы (часов)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  value={laborHours}
                  onChange={(e) => setLaborHours(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#73635A] mb-1">Режим цены</label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F3ECE2] h-10">
                  <button
                    type="button"
                    onClick={() => setPricingMode('fixed')}
                    className={`rounded-lg text-xs font-semibold ${
                      pricingMode === 'fixed' ? 'bg-white text-[#231914]' : 'text-[#73635A]'
                    }`}
                  >
                    Своя цена
                  </button>
                  <button
                    type="button"
                    onClick={() => setPricingMode('markup')}
                    className={`rounded-lg text-xs font-semibold ${
                      pricingMode === 'markup' ? 'bg-white text-[#231914]' : 'text-[#73635A]'
                    }`}
                  >
                    Наценка ×
                  </button>
                </div>
              </div>
            </div>

            {pricingMode === 'fixed' ? (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] text-[#73635A]">
                    Цена продажи ({settings.currency})
                  </label>
                  <button
                    type="button"
                    onClick={() => setSellingPrice(String(draftDessertCalc.recommendedPrice))}
                    className="text-[11px] font-medium text-[#C85A32]"
                  >
                    Рекомендуемая: {formatMoney(draftDessertCalc.recommendedPrice, settings.currency)}
                  </button>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF7F2] border border-[#C85A32] text-base font-bold tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] text-[#73635A] mb-1">
                  Коэффициент наценки (например, 2.5 или 3)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={markupMultiplier}
                  onChange={(e) => setMarkupMultiplier(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF7F2] border border-[#C85A32] text-base font-bold tabular-nums"
                />
              </div>
            )}

            <div className="rounded-xl bg-[#FAF7F2] p-3 flex items-center justify-between text-xs">
              <div>
                <div className="text-[#73635A]">Себестоимость</div>
                <div className="font-semibold text-[#231914] tabular-nums">
                  {formatMoney(draftDessertCalc.directCost, settings.currency)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[#26734D]">Прибыль на руки</div>
                <div className="font-bold text-[#26734D] tabular-nums">
                  +{formatMoney(draftDessertCalc.netProfit, settings.currency)} (
                  {Math.round(draftDessertCalc.marginPercent)}%)
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#73635A] mb-1.5">Заметки</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Сборка, декор, особенности хранения..."
              className="w-full p-3 rounded-2xl bg-white border border-[#E8DFD3] text-sm focus:outline-none focus:border-[#C85A32]"
            />
          </div>
        </form>
      </ModalSheet>
    </div>
  );
};
