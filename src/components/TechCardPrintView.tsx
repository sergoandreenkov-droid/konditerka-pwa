import React from 'react';
import type { AppSettings, Dessert, Ingredient, SubRecipe } from '../types';
import { calculateDessert, calculateSubRecipe } from '../utils/calculations';
import {
  DESSERT_CATEGORY_LABELS,
  formatAmount,
  formatMoney,
  formatMoneyExact,
  formatWeight,
  SUBRECIPE_CATEGORY_LABELS,
} from '../utils/storage';

export type PrintPayload =
  | {
      type: 'dessert';
      dessert: Dessert;
      scaleFactor: number;
      targetDiameterCm?: number;
    }
  | {
      type: 'subrecipe';
      subRecipe: SubRecipe;
    };

interface TechCardPrintViewProps {
  payload: PrintPayload | null;
  subRecipes: SubRecipe[];
  ingredients: Ingredient[];
  settings: AppSettings;
}

export const TechCardPrintView: React.FC<TechCardPrintViewProps> = ({
  payload,
  subRecipes,
  ingredients,
  settings,
}) => {
  if (!payload) return null;

  const ingredientsMap = new Map(ingredients.map((i) => [i.id, i]));
  const subRecipesMap = new Map(subRecipes.map((s) => [s.id, s]));
  const todayStr = new Date().toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  if (payload.type === 'subrecipe') {
    const { subRecipe } = payload;
    const calc = calculateSubRecipe(subRecipe, ingredientsMap);

    return (
      <div className="print-only bg-white text-[#1A1411] p-6 max-w-3xl mx-auto">
        <div className="border-b-2 border-[#231914] pb-3 mb-5 flex items-end justify-between">
          <div>
            <div className="text-xs uppercase tracking-widest text-[#73635A]">
              {settings.bakeryName} · Технологическая карта (ПФ)
            </div>
            <h1 className="text-2xl font-bold mt-1">{subRecipe.name}</h1>
          </div>
          <div className="text-right text-xs text-[#5C4E46]">
            <div>Категория: {SUBRECIPE_CATEGORY_LABELS[subRecipe.category]}</div>
            <div>Дата печати: {todayStr}</div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2.5 mb-5 text-sm">
          <div className="border border-[#D9CEC0] rounded-lg p-2.5">
            <div className="text-[11px] text-[#73635A]">Выход готового ПФ</div>
            <div className="font-bold text-base tabular-nums">{formatWeight(calc.yieldWeightG)}</div>
          </div>
          <div className="border border-[#D9CEC0] rounded-lg p-2.5">
            <div className="text-[11px] text-[#73635A]">Себестоимость партии</div>
            <div className="font-bold text-base tabular-nums">
              {formatMoney(calc.totalCost, settings.currency)}
            </div>
          </div>
          <div className="border border-[#D9CEC0] rounded-lg p-2.5">
            <div className="text-[11px] text-[#73635A]">Цена за 100 г / 1 кг</div>
            <div className="font-bold text-base tabular-nums">
              {formatMoneyExact(calc.costPer100g, settings.currency)} /{' '}
              {formatMoney(calc.costPerKg, settings.currency)}
            </div>
          </div>
          <div className="border border-[#D9CEC0] rounded-lg p-2.5">
            <div className="text-[11px] text-[#73635A]">КБЖУ на 100 г</div>
            <div className="font-bold text-xs tabular-nums mt-0.5">
              {calc.nutritionPer100g.kcal} ккал · Б {calc.nutritionPer100g.protein} · Ж{' '}
              {calc.nutritionPer100g.fat} · У {calc.nutritionPer100g.carbs}
            </div>
          </div>
        </div>

        <h2 className="text-sm font-bold uppercase tracking-wider mb-2">Состав ингредиентов</h2>
        <table className="w-full text-sm border-collapse mb-5">
          <thead>
            <tr className="border-b border-[#231914] text-left text-xs text-[#5C4E46]">
              <th className="py-1.5 pr-2">№</th>
              <th className="py-1.5 pr-2">Ингредиент</th>
              <th className="py-1.5 pr-2 text-right">Количество</th>
              <th className="py-1.5 text-right">Стоимость</th>
            </tr>
          </thead>
          <tbody>
            {calc.itemBreakdowns.map((item, idx) => (
              <tr key={`${item.ingredientId}-${idx}`} className="border-b border-[#E8DFD3]">
                <td className="py-1.5 pr-2 text-[#73635A] tabular-nums">{idx + 1}</td>
                <td className="py-1.5 pr-2 font-medium">{item.name}</td>
                <td className="py-1.5 pr-2 text-right font-semibold tabular-nums">
                  {formatAmount(item.amount, item.unit)}
                </td>
                <td className="py-1.5 text-right tabular-nums text-[#5C4E46]">
                  {formatMoneyExact(item.cost, settings.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {subRecipe.notes && (
          <div className="border border-[#D9CEC0] rounded-lg p-3 text-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-[#5C4E46] mb-1">
              Технология приготовления
            </div>
            <p className="whitespace-pre-wrap leading-relaxed">{subRecipe.notes}</p>
          </div>
        )}
      </div>
    );
  }

  // Dessert Tech Card
  const { dessert, scaleFactor, targetDiameterCm } = payload;
  const calc = calculateDessert(dessert, subRecipesMap, ingredientsMap, settings, scaleFactor);
  const displayDiameter = targetDiameterCm ?? dessert.baseDiameterCm;

  return (
    <div className="print-only bg-white text-[#1A1411] p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="border-b-2 border-[#231914] pb-3 mb-5 flex items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-[#73635A]">
            {settings.bakeryName} · Технологическая карта
          </div>
          <h1 className="text-2xl font-bold mt-1">{dessert.name}</h1>
        </div>
        <div className="text-right text-xs text-[#5C4E46] shrink-0">
          <div>{DESSERT_CATEGORY_LABELS[dessert.category]}</div>
          <div>Дата печати: {todayStr}</div>
        </div>
      </div>

      {/* Key Specs */}
      <div className="grid grid-cols-4 gap-2.5 mb-5 text-sm">
        <div className="border border-[#D9CEC0] rounded-lg p-2.5">
          <div className="text-[11px] text-[#73635A]">Итоговый вес</div>
          <div className="font-bold text-base tabular-nums">{formatWeight(calc.weightG)}</div>
        </div>
        <div className="border border-[#D9CEC0] rounded-lg p-2.5">
          <div className="text-[11px] text-[#73635A]">Диаметр / форма</div>
          <div className="font-bold text-base tabular-nums">
            {displayDiameter ? `Ø ${displayDiameter} см` : '—'}
          </div>
        </div>
        <div className="border border-[#D9CEC0] rounded-lg p-2.5">
          <div className="text-[11px] text-[#73635A]">Порций / шт</div>
          <div className="font-bold text-base tabular-nums">{calc.portions}</div>
        </div>
        <div className="border border-[#D9CEC0] rounded-lg p-2.5">
          <div className="text-[11px] text-[#73635A]">Масштаб</div>
          <div className="font-bold text-base tabular-nums">×{scaleFactor.toFixed(2)}</div>
        </div>
      </div>

      {/* Nutrition Strip */}
      <div className="border border-[#D9CEC0] rounded-lg px-3 py-2 mb-5 flex items-center justify-between text-xs tabular-nums">
        <div>
          <span className="font-bold">КБЖУ на 100 г:</span> {calc.nutritionPer100g.kcal} ккал ·
          Белки {calc.nutritionPer100g.protein} г · Жиры {calc.nutritionPer100g.fat} г · Углеводы{' '}
          {calc.nutritionPer100g.carbs} г
        </div>
        <div className="text-[#5C4E46]">
          1 порция: <strong>{calc.nutritionPerPortion.kcal} ккал</strong>
        </div>
      </div>

      {/* Expanded Sub-Recipes */}
      {calc.subRecipeBreakdowns.length > 0 && (
        <div className="mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider mb-2.5">
            1. Полуфабрикаты и точные граммовки
          </h2>
          <div className="space-y-4">
            {calc.subRecipeBreakdowns.map((srUsage, sIdx) => {
              const sub = subRecipesMap.get(srUsage.subRecipeId);
              if (!sub) return null;
              const subCalc = calculateSubRecipe(sub, ingredientsMap);
              const ratio = srUsage.weightG / subCalc.yieldWeightG;

              return (
                <div
                  key={`${srUsage.subRecipeId}-${sIdx}`}
                  className="border border-[#D9CEC0] rounded-lg p-3 break-inside-avoid"
                >
                  <div className="flex items-baseline justify-between border-b border-[#E8DFD3] pb-1.5 mb-2">
                    <div className="font-bold text-sm">
                      {sIdx + 1}. {sub.name}
                    </div>
                    <div className="text-xs font-semibold tabular-nums">
                      Нужно: {formatWeight(srUsage.weightG)} (
                      {formatMoney(srUsage.cost, settings.currency)})
                    </div>
                  </div>
                  <table className="w-full text-xs border-collapse">
                    <tbody>
                      {subCalc.itemBreakdowns.map((item, iIdx) => (
                        <tr
                          key={`${item.ingredientId}-${iIdx}`}
                          className="border-b border-[#F3ECE2] last:border-0"
                        >
                          <td className="py-1 pr-2">{item.name}</td>
                          <td className="py-1 text-right font-semibold tabular-nums w-28">
                            {formatAmount(item.amount * ratio, item.unit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {sub.notes && (
                    <p className="text-[11px] text-[#5C4E46] mt-2 pt-1.5 border-t border-[#F3ECE2]">
                      {sub.notes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Direct Ingredients & Packaging */}
      {calc.directIngredientBreakdowns.length > 0 && (
        <div className="mb-5 break-inside-avoid">
          <h2 className="text-sm font-bold uppercase tracking-wider mb-2">
            2. Доп. ингредиенты, декор и упаковка
          </h2>
          <table className="w-full text-xs border-collapse border border-[#D9CEC0]">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#D9CEC0] text-left">
                <th className="py-1.5 px-2.5">Позиция</th>
                <th className="py-1.5 px-2.5 text-right">Количество</th>
                <th className="py-1.5 px-2.5 text-right">Стоимость</th>
              </tr>
            </thead>
            <tbody>
              {calc.directIngredientBreakdowns.map((item, idx) => (
                <tr key={`${item.ingredientId}-${idx}`} className="border-b border-[#E8DFD3]">
                  <td className="py-1.5 px-2.5">{item.name}</td>
                  <td className="py-1.5 px-2.5 text-right font-semibold tabular-nums">
                    {formatAmount(item.amount, item.unit)}
                  </td>
                  <td className="py-1.5 px-2.5 text-right tabular-nums text-[#5C4E46]">
                    {formatMoneyExact(item.cost, settings.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Notes */}
      {dessert.notes && (
        <div className="border border-[#D9CEC0] rounded-lg p-3 mb-5 text-xs break-inside-avoid">
          <div className="font-bold uppercase tracking-wider text-[#5C4E46] mb-1">
            Сборка и примечания
          </div>
          <p className="whitespace-pre-wrap leading-relaxed">{dessert.notes}</p>
        </div>
      )}

      {/* Economics Footer */}
      <div className="border-t-2 border-[#231914] pt-3 grid grid-cols-4 gap-2 text-xs break-inside-avoid">
        <div>
          <div className="text-[#73635A]">Себестоимость</div>
          <div className="font-bold text-sm tabular-nums">
            {formatMoney(calc.directCost, settings.currency)}
          </div>
        </div>
        <div>
          <div className="text-[#73635A]">Работа кондитера</div>
          <div className="font-bold text-sm tabular-nums">
            {formatMoney(calc.laborCost, settings.currency)}
          </div>
        </div>
        <div>
          <div className="text-[#73635A]">Цена продажи</div>
          <div className="font-bold text-sm tabular-nums">
            {formatMoney(calc.sellingPrice, settings.currency)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[#73635A]">Прибыль на руки</div>
          <div className="font-bold text-sm tabular-nums">
            +{formatMoney(calc.netProfit, settings.currency)} ({Math.round(calc.marginPercent)}%)
          </div>
        </div>
      </div>
    </div>
  );
};
