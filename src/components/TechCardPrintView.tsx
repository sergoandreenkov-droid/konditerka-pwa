import React from 'react';
import type { AppSettings, Dessert, Ingredient, SubRecipe, TtnDocumentData } from '../types';
import { calculateDessert, calculateSubRecipe } from '../utils/calculations';
import {
  DESSERT_CATEGORY_LABELS,
  formatAmount,
  formatMoney,
  formatMoneyExact,
  formatWeight,
  SUBRECIPE_CATEGORY_LABELS,
} from '../utils/storage';

export interface DessertPrintItem {
  dessert: Dessert;
  scaleFactor: number;
  targetDiameterCm?: number;
}

export type PrintPayload =
  | {
      type: 'dessert';
      dessert: Dessert;
      scaleFactor: number;
      targetDiameterCm?: number;
      mode?: 'internal' | 'client';
      storageConditions?: string;
    }
  | {
      type: 'subrecipe';
      subRecipe: SubRecipe;
    }
  | {
      type: 'ttn';
      ttn: TtnDocumentData;
    }
  | {
      type: 'client_techcards';
      desserts: DessertPrintItem[];
      storageConditions?: string;
    }
  | {
      type: 'client_bundle';
      ttn: TtnDocumentData;
      desserts: DessertPrintItem[];
    };

interface TechCardPrintViewProps {
  payload: PrintPayload | null;
  subRecipes: SubRecipe[];
  ingredients: Ingredient[];
  settings: AppSettings;
}

function formatRuDate(dateIso?: string): string {
  if (!dateIso) {
    return new Date().toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
  const d = new Date(dateIso + (dateIso.length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(d.getTime())) return dateIso;
  return d.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

const TtnSheet: React.FC<{
  ttn: TtnDocumentData;
  currency: string;
}> = ({ ttn, currency }) => {
  const totalPlaces = ttn.items.reduce((acc, it) => acc + (it.placesCount || 0), 0);
  const totalGrossKg = ttn.items.reduce((acc, it) => acc + (it.grossWeightKg || 0), 0);
  const totalSum = ttn.items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);

  return (
    <div className="bg-white text-[#1A1411] p-5 max-w-4xl mx-auto text-[11px] leading-snug">
      {/* Top form code */}
      <div className="flex items-start justify-between gap-4 mb-2">
        <div className="text-[10px] text-[#5C4E46]">
          <div className="font-semibold text-[#1A1411]">{ttn.shipperName}</div>
          {ttn.shipperAddress && <div>{ttn.shipperAddress}</div>}
        </div>
        <div className="text-right text-[9.5px] text-[#5C4E46] leading-tight">
          <div>Типовая межотраслевая форма № 1-Т</div>
          <div>Утверждена постановлением Госкомстата России</div>
          <div>от 28.11.97 № 78</div>
        </div>
      </div>

      {/* Title */}
      <div className="text-center border-y-2 border-[#1A1411] py-2 mb-3">
        <h1 className="text-base font-bold uppercase tracking-wide">
          Товарно-транспортная накладная № {ttn.number || 'б/н'}
        </h1>
        <div className="text-xs mt-0.5">от «{formatRuDate(ttn.date)}»</div>
      </div>

      {/* Parties */}
      <div className="space-y-1.5 mb-3 text-[11px]">
        <div className="grid grid-cols-[125px_1fr] gap-2 border-b border-[#D9CEC0] pb-1">
          <span className="font-bold text-[#5C4E46]">Грузоотправитель:</span>
          <span>
            {[ttn.shipperName, ttn.shipperAddress, ttn.shipperPhone, ttn.shipperBank]
              .filter(Boolean)
              .join(', ')}
          </span>
        </div>
        <div className="grid grid-cols-[125px_1fr] gap-2 border-b border-[#D9CEC0] pb-1">
          <span className="font-bold text-[#5C4E46]">Грузополучатель:</span>
          <span>
            {[
              ttn.recipientName,
              ttn.recipientInn ? `ИНН ${ttn.recipientInn}` : '',
              ttn.recipientAddress,
              ttn.recipientPhone,
            ]
              .filter(Boolean)
              .join(', ')}
          </span>
        </div>
        <div className="grid grid-cols-[125px_1fr] gap-2 border-b border-[#D9CEC0] pb-1">
          <span className="font-bold text-[#5C4E46]">Плательщик:</span>
          <span>{ttn.payerName || ttn.recipientName}</span>
        </div>
      </div>

      {/* Section I: Goods */}
      <div className="mb-3">
        <div className="text-xs font-bold uppercase tracking-wider mb-1.5">
          I. Товарный раздел
        </div>
        <table className="w-full border-collapse border border-[#1A1411] text-[10.5px]">
          <thead>
            <tr className="bg-[#FAF7F2] text-left">
              <th className="border border-[#1A1411] px-1.5 py-1 text-center w-7">№</th>
              <th className="border border-[#1A1411] px-1.5 py-1">
                Наименование продукции (товара), ГОСТ/ТУ
              </th>
              <th className="border border-[#1A1411] px-1.5 py-1 text-center w-11">Ед. изм.</th>
              <th className="border border-[#1A1411] px-1.5 py-1 w-24">Вид упаковки</th>
              <th className="border border-[#1A1411] px-1.5 py-1 text-right w-12">Мест</th>
              <th className="border border-[#1A1411] px-1.5 py-1 text-right w-12">Кол-во</th>
              <th className="border border-[#1A1411] px-1.5 py-1 text-right w-16">
                Масса брутто, кг
              </th>
              <th className="border border-[#1A1411] px-1.5 py-1 text-right w-20">
                Цена ({currency})
              </th>
              <th className="border border-[#1A1411] px-1.5 py-1 text-right w-22">
                Сумма ({currency})
              </th>
            </tr>
          </thead>
          <tbody>
            {ttn.items.map((item, idx) => (
              <tr key={item.id}>
                <td className="border border-[#1A1411] px-1.5 py-1 text-center tabular-nums">
                  {idx + 1}
                </td>
                <td className="border border-[#1A1411] px-1.5 py-1 font-medium">{item.name}</td>
                <td className="border border-[#1A1411] px-1.5 py-1 text-center">{item.unit}</td>
                <td className="border border-[#1A1411] px-1.5 py-1">{item.packaging}</td>
                <td className="border border-[#1A1411] px-1.5 py-1 text-right tabular-nums">
                  {item.placesCount}
                </td>
                <td className="border border-[#1A1411] px-1.5 py-1 text-right tabular-nums">
                  {item.quantity}
                </td>
                <td className="border border-[#1A1411] px-1.5 py-1 text-right tabular-nums">
                  {item.grossWeightKg.toLocaleString('ru-RU', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="border border-[#1A1411] px-1.5 py-1 text-right tabular-nums">
                  {item.unitPrice.toLocaleString('ru-RU', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="border border-[#1A1411] px-1.5 py-1 text-right font-semibold tabular-nums">
                  {(item.unitPrice * item.quantity).toLocaleString('ru-RU', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
              </tr>
            ))}
            <tr className="bg-[#FAF7F2] font-bold">
              <td colSpan={4} className="border border-[#1A1411] px-1.5 py-1 text-right">
                Итого:
              </td>
              <td className="border border-[#1A1411] px-1.5 py-1 text-right tabular-nums">
                {totalPlaces}
              </td>
              <td className="border border-[#1A1411] px-1.5 py-1 text-right tabular-nums">
                {ttn.items.reduce((acc, it) => acc + it.quantity, 0)}
              </td>
              <td className="border border-[#1A1411] px-1.5 py-1 text-right tabular-nums">
                {totalGrossKg.toLocaleString('ru-RU', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </td>
              <td className="border border-[#1A1411] px-1.5 py-1 text-center">Х</td>
              <td className="border border-[#1A1411] px-1.5 py-1 text-right tabular-nums">
                {totalSum.toLocaleString('ru-RU', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[10.5px]">
          <div>
            Всего наименований: <strong>{ttn.items.length}</strong>, всего мест:{' '}
            <strong>{totalPlaces}</strong>
          </div>
          <div className="text-right">
            Всего отпущено на сумму: <strong>{formatMoneyExact(totalSum, currency)}</strong> (без
            НДС)
          </div>
          <div className="col-span-2">
            Масса груза (брутто):{' '}
            <strong>
              {totalGrossKg.toLocaleString('ru-RU', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              кг
            </strong>
          </div>
          {ttn.attachments && (
            <div className="col-span-2">
              <span className="font-semibold">Приложения (документы с грузом):</span>{' '}
              {ttn.attachments}
            </div>
          )}
          {ttn.specialNotes && (
            <div className="col-span-2 border border-[#D9CEC0] rounded px-2 py-1 bg-[#FAF7F2]">
              <span className="font-semibold">Особые отметки и условия перевозки:</span>{' '}
              {ttn.specialNotes}
            </div>
          )}
        </div>
      </div>

      {/* Signatures Section I */}
      <div className="grid grid-cols-2 gap-6 border-b border-[#1A1411] pb-3 mb-3 text-[10px] break-inside-avoid">
        <div className="space-y-3">
          <div>
            Отпуск груза разрешил: _______________ /{' '}
            <span className="font-medium">{ttn.releasedBy || '________________'}</span> /
          </div>
          <div>Отпуск груза произвёл: _______________ / ________________ /</div>
          <div className="text-[9.5px] text-[#5C4E46]">М.П. грузоотправителя</div>
        </div>
        <div className="space-y-3">
          <div>Груз к перевозке принял (водитель): _______________ / ________________ /</div>
          <div>Груз получил грузополучатель: _______________ / ________________ /</div>
          <div className="text-[9.5px] text-[#5C4E46]">М.П. грузополучателя</div>
        </div>
      </div>

      {/* Section II: Transport */}
      <div className="break-inside-avoid">
        <div className="text-xs font-bold uppercase tracking-wider mb-1.5">
          II. Транспортный раздел
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 border border-[#1A1411] p-2.5 text-[10.5px]">
          <div>
            <span className="text-[#5C4E46]">Автомобиль (марка, гос. номер):</span>{' '}
            <strong>{ttn.vehicleInfo || '________________________________'}</strong>
          </div>
          <div>
            <span className="text-[#5C4E46]">Водитель (ФИО, в/у):</span>{' '}
            <strong>{ttn.driverInfo || '________________________________'}</strong>
          </div>
          <div>
            <span className="text-[#5C4E46]">Пункт погрузки:</span>{' '}
            <span>{ttn.loadingAddress || ttn.shipperAddress || '_______________________'}</span>
          </div>
          <div>
            <span className="text-[#5C4E46]">Пункт разгрузки:</span>{' '}
            <span>
              {ttn.unloadingAddress || ttn.recipientAddress || '_______________________'}
            </span>
          </div>
          <div>
            <span className="text-[#5C4E46]">Погрузка (прибытие / убытие):</span>{' '}
            <span>
              {ttn.arrivalTime || '___:___'} / {ttn.departureTime || '___:___'}
            </span>
          </div>
          <div>
            <span className="text-[#5C4E46]">Разгрузка (прибытие / убытие):</span>{' '}
            <span>___:___ / ___:___</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mt-3 text-[10px]">
          <div>Сдал (грузоотправитель): _______________ / ________________ /</div>
          <div>Принял (грузополучатель): _______________ / ________________ /</div>
        </div>
      </div>
    </div>
  );
};

const DessertTechCardSheet: React.FC<{
  dessert: Dessert;
  scaleFactor: number;
  targetDiameterCm?: number;
  mode: 'internal' | 'client';
  storageConditions?: string;
  subRecipesMap: Map<string, SubRecipe>;
  ingredientsMap: Map<string, Ingredient>;
  settings: AppSettings;
  todayStr: string;
  pageBreakBefore?: boolean;
}> = ({
  dessert,
  scaleFactor,
  targetDiameterCm,
  mode,
  storageConditions,
  subRecipesMap,
  ingredientsMap,
  settings,
  todayStr,
  pageBreakBefore = false,
}) => {
  const calc = calculateDessert(dessert, subRecipesMap, ingredientsMap, settings, scaleFactor);
  const displayDiameter = targetDiameterCm ?? dessert.baseDiameterCm;
  const isClient = mode === 'client';

  // Aggregate edible ingredients for client composition list (sorted by weight desc)
  const aggregatedComposition = React.useMemo(() => {
    const totals = new Map<string, { name: string; amount: number; unit: string; weightApprox: number }>();

    for (const srUsage of calc.subRecipeBreakdowns) {
      const sub = subRecipesMap.get(srUsage.subRecipeId);
      if (!sub) continue;
      const subCalc = calculateSubRecipe(sub, ingredientsMap);
      if (subCalc.yieldWeightG <= 0) continue;
      const ratio = srUsage.weightG / subCalc.yieldWeightG;

      for (const item of subCalc.itemBreakdowns) {
        const ing = ingredientsMap.get(item.ingredientId);
        if (ing && (ing.category === 'packaging' || ing.category === 'decor')) continue;
        const amt = item.amount * ratio;
        const prev = totals.get(item.ingredientId);
        const weightApprox = item.unit === 'pcs' ? amt * 55 : amt;
        if (prev) {
          prev.amount += amt;
          prev.weightApprox += weightApprox;
        } else {
          totals.set(item.ingredientId, {
            name: item.name,
            amount: amt,
            unit: item.unit,
            weightApprox,
          });
        }
      }
    }

    for (const item of calc.directIngredientBreakdowns) {
      if (item.isPackagingOrDecor) continue;
      const prev = totals.get(item.ingredientId);
      const weightApprox = item.unit === 'pcs' ? item.amount * 55 : item.amount;
      if (prev) {
        prev.amount += item.amount;
        prev.weightApprox += weightApprox;
      } else {
        totals.set(item.ingredientId, {
          name: item.name,
          amount: item.amount,
          unit: item.unit,
          weightApprox,
        });
      }
    }

    return Array.from(totals.values()).sort((a, b) => b.weightApprox - a.weightApprox);
  }, [calc, subRecipesMap, ingredientsMap]);

  const effectiveStorage =
    storageConditions ||
    settings.defaultStorageConditions ||
    'Хранить при температуре +2…+6 °C, срок годности 72 часа';

  return (
    <div
      className={`bg-white text-[#1A1411] p-6 max-w-3xl mx-auto ${
        pageBreakBefore ? 'break-before-page' : ''
      }`}
    >
      {/* Header */}
      <div className="border-b-2 border-[#231914] pb-3 mb-5 flex items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-[#73635A]">
            {settings.legalName || settings.bakeryName} ·{' '}
            {isClient ? 'Технико-технологическая карта (для клиента)' : 'Технологическая карта'}
          </div>
          <h1 className="text-2xl font-bold mt-1">{dessert.name}</h1>
          {isClient && (settings.inn || settings.address || settings.phone) && (
            <div className="text-[11px] text-[#5C4E46] mt-1">
              {[
                settings.inn ? `ИНН ${settings.inn}` : '',
                settings.address,
                settings.phone,
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
        </div>
        <div className="text-right text-xs text-[#5C4E46] shrink-0">
          {isClient ? (
            <div className="border border-[#D9CEC0] rounded-lg px-2.5 py-1.5 text-left text-[10.5px]">
              <div className="font-bold uppercase text-[#1A1411]">Утверждаю</div>
              <div className="mt-0.5">{settings.directorName || 'Руководитель / Кондитер'}</div>
              <div className="mt-2">_____________ / {todayStr}</div>
            </div>
          ) : (
            <>
              <div>{DESSERT_CATEGORY_LABELS[dessert.category]}</div>
              <div>Дата печати: {todayStr}</div>
            </>
          )}
        </div>
      </div>

      {/* Key Specs */}
      <div className="grid grid-cols-4 gap-2.5 mb-4 text-sm">
        <div className="border border-[#D9CEC0] rounded-lg p-2.5">
          <div className="text-[11px] text-[#73635A]">Выход изделия (нетто)</div>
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
          <div className="text-[11px] text-[#73635A]">
            {isClient ? 'Категория' : 'Масштаб'}
          </div>
          <div className="font-bold text-base tabular-nums">
            {isClient ? DESSERT_CATEGORY_LABELS[dessert.category] : `×${scaleFactor.toFixed(2)}`}
          </div>
        </div>
      </div>

      {/* Nutrition Strip */}
      <div className="border border-[#D9CEC0] rounded-lg px-3 py-2 mb-4 flex items-center justify-between text-xs tabular-nums">
        <div>
          <span className="font-bold">Пищевая ценность (на 100 г):</span>{' '}
          {calc.nutritionPer100g.kcal} ккал · Белки {calc.nutritionPer100g.protein} г · Жиры{' '}
          {calc.nutritionPer100g.fat} г · Углеводы {calc.nutritionPer100g.carbs} г
        </div>
        <div className="text-[#5C4E46]">
          1 порция: <strong>{calc.nutritionPerPortion.kcal} ккал</strong>
        </div>
      </div>

      {/* Client Storage & Declaration block */}
      {isClient && (
        <div className="border border-[#D9CEC0] rounded-lg px-3 py-2.5 mb-4 text-xs space-y-1 bg-[#FAF7F2]">
          <div>
            <span className="font-bold">Условия хранения и срок годности:</span> {effectiveStorage}
          </div>
          {settings.declarationNumber && (
            <div>
              <span className="font-bold">Декларация о соответствии:</span>{' '}
              {settings.declarationNumber}
            </div>
          )}
          {aggregatedComposition.length > 0 && (
            <div>
              <span className="font-bold">Состав:</span>{' '}
              {aggregatedComposition.map((c) => c.name.toLowerCase()).join(', ')}.
            </div>
          )}
        </div>
      )}

      {/* Expanded Sub-Recipes */}
      {calc.subRecipeBreakdowns.length > 0 && (
        <div className="mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider mb-2.5">
            1. Полуфабрикаты и рецептура (закладка)
          </h2>
          <div className="space-y-3.5">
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
                      Выход: {formatWeight(srUsage.weightG)}
                      {!isClient && ` (${formatMoney(srUsage.cost, settings.currency)})`}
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
                  {!isClient && sub.notes && (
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
                {!isClient && <th className="py-1.5 px-2.5 text-right">Стоимость</th>}
              </tr>
            </thead>
            <tbody>
              {calc.directIngredientBreakdowns.map((item, idx) => (
                <tr key={`${item.ingredientId}-${idx}`} className="border-b border-[#E8DFD3]">
                  <td className="py-1.5 px-2.5">{item.name}</td>
                  <td className="py-1.5 px-2.5 text-right font-semibold tabular-nums">
                    {formatAmount(item.amount, item.unit)}
                  </td>
                  {!isClient && (
                    <td className="py-1.5 px-2.5 text-right tabular-nums text-[#5C4E46]">
                      {formatMoneyExact(item.cost, settings.currency)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Notes (internal only — hidden from client tech cards) */}
      {!isClient && dessert.notes && (
        <div className="border border-[#D9CEC0] rounded-lg p-3 mb-5 text-xs break-inside-avoid">
          <div className="font-bold uppercase tracking-wider text-[#5C4E46] mb-1">
            Технология сборки и оформление
          </div>
          <p className="whitespace-pre-wrap leading-relaxed">{dessert.notes}</p>
        </div>
      )}

      {/* Footer: Client signature vs Internal economics */}
      {isClient ? (
        <div className="border-t-2 border-[#231914] pt-3 flex items-center justify-between text-xs break-inside-avoid">
          <div>
            Ответственный технолог / кондитер:{' '}
            <strong>{settings.directorName || '______________________'}</strong>
          </div>
          <div className="text-[#5C4E46]">Подпись: _______________ · {todayStr}</div>
        </div>
      ) : (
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
      )}
    </div>
  );
};

export const TechCardPrintView: React.FC<TechCardPrintViewProps> = ({
  payload,
  subRecipes,
  ingredients,
  settings,
}) => {
  if (!payload) return null;

  const ingredientsMap = new Map(ingredients.map((i) => [i.id, i]));
  const subRecipesMap = new Map(subRecipes.map((s) => [s.id, s]));
  const todayStr = formatRuDate();

  if (payload.type === 'ttn') {
    return (
      <div className="print-only">
        <TtnSheet ttn={payload.ttn} currency={settings.currency} />
      </div>
    );
  }

  if (payload.type === 'client_techcards') {
    return (
      <div className="print-only">
        {payload.desserts.map((item, idx) => (
          <DessertTechCardSheet
            key={`${item.dessert.id}-${idx}`}
            dessert={item.dessert}
            scaleFactor={item.scaleFactor}
            targetDiameterCm={item.targetDiameterCm}
            mode="client"
            storageConditions={payload.storageConditions}
            subRecipesMap={subRecipesMap}
            ingredientsMap={ingredientsMap}
            settings={settings}
            todayStr={todayStr}
            pageBreakBefore={idx > 0}
          />
        ))}
      </div>
    );
  }

  if (payload.type === 'client_bundle') {
    return (
      <div className="print-only">
        <TtnSheet ttn={payload.ttn} currency={settings.currency} />
        {payload.desserts.map((item, idx) => (
          <DessertTechCardSheet
            key={`${item.dessert.id}-${idx}`}
            dessert={item.dessert}
            scaleFactor={item.scaleFactor}
            targetDiameterCm={item.targetDiameterCm}
            mode="client"
            storageConditions={payload.ttn.storageConditions}
            subRecipesMap={subRecipesMap}
            ingredientsMap={ingredientsMap}
            settings={settings}
            todayStr={todayStr}
            pageBreakBefore
          />
        ))}
      </div>
    );
  }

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

  return (
    <div className="print-only">
      <DessertTechCardSheet
        dessert={payload.dessert}
        scaleFactor={payload.scaleFactor}
        targetDiameterCm={payload.targetDiameterCm}
        mode={payload.mode ?? 'internal'}
        storageConditions={payload.storageConditions}
        subRecipesMap={subRecipesMap}
        ingredientsMap={ingredientsMap}
        settings={settings}
        todayStr={todayStr}
      />
    </div>
  );
};
