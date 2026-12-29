import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Check,
  Download,
  RotateCcw,
  Settings,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { AppData, AppSettings, Ingredient, SubRecipe } from '../types';
import { calculatePanScaleFactor, calculateSubRecipe, type PanShape } from '../utils/calculations';
import {
  exportBackupJson,
  formatAmount,
  formatMoney,
  formatWeight,
  parseBackupJson,
} from '../utils/storage';

interface ToolsSettingsViewProps {
  data: AppData;
  subRecipes: SubRecipe[];
  ingredients: Ingredient[];
  onUpdateSettings: (settings: AppSettings) => void;
  onImportData: (data: AppData) => void;
  onResetDemo: () => void;
}

export const ToolsSettingsView: React.FC<ToolsSettingsViewProps> = ({
  data,
  subRecipes,
  ingredients,
  onUpdateSettings,
  onImportData,
  onResetDemo,
}) => {
  const [subTab, setSubTab] = useState<'pan' | 'settings'>('pan');

  // Pan converter state
  const [fromType, setFromType] = useState<'round' | 'rect'>('round');
  const [fromDia, setFromDia] = useState('16');
  const [fromW, setFromW] = useState('18');
  const [fromL, setFromL] = useState('18');
  const [fromH, setFromH] = useState('');

  const [toType, setToType] = useState<'round' | 'rect'>('round');
  const [toDia, setToDia] = useState('20');
  const [toW, setToW] = useState('20');
  const [toL, setToL] = useState('30');
  const [toH, setToH] = useState('');

  const [selectedSubId, setSelectedSubId] = useState(subRecipes[0]?.id ?? '');

  // Settings form state
  const [bakeryName, setBakeryName] = useState(data.settings.bakeryName);
  const [currency, setCurrency] = useState(data.settings.currency);
  const [hourlyRate, setHourlyRate] = useState(String(data.settings.defaultHourlyRate));
  const [overheadPct, setOverheadPct] = useState(String(data.settings.defaultOverheadPercent));
  const [markupMult, setMarkupMult] = useState(String(data.settings.defaultMarkupMultiplier));
  const [legalName, setLegalName] = useState(data.settings.legalName ?? '');
  const [inn, setInn] = useState(data.settings.inn ?? '');
  const [address, setAddress] = useState(data.settings.address ?? '');
  const [phone, setPhone] = useState(data.settings.phone ?? '');
  const [bankDetails, setBankDetails] = useState(data.settings.bankDetails ?? '');
  const [directorName, setDirectorName] = useState(data.settings.directorName ?? '');
  const [defaultStorageConditions, setDefaultStorageConditions] = useState(
    data.settings.defaultStorageConditions ?? 'Хранить при температуре +2…+6 °C, срок годности 72 часа'
  );
  const [declarationNumber, setDeclarationNumber] = useState(data.settings.declarationNumber ?? '');
  const [savedToast, setSavedToast] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ingredientsMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const scaleFactor = useMemo(() => {
    const fromPan: PanShape =
      fromType === 'round'
        ? {
            type: 'round',
            diameterCm: parseFloat(fromDia.replace(',', '.')) || 16,
            heightCm: parseFloat(fromH.replace(',', '.')) || undefined,
          }
        : {
            type: 'rect',
            widthCm: parseFloat(fromW.replace(',', '.')) || 18,
            lengthCm: parseFloat(fromL.replace(',', '.')) || 18,
            heightCm: parseFloat(fromH.replace(',', '.')) || undefined,
          };

    const toPan: PanShape =
      toType === 'round'
        ? {
            type: 'round',
            diameterCm: parseFloat(toDia.replace(',', '.')) || 20,
            heightCm: parseFloat(toH.replace(',', '.')) || undefined,
          }
        : {
            type: 'rect',
            widthCm: parseFloat(toW.replace(',', '.')) || 20,
            lengthCm: parseFloat(toL.replace(',', '.')) || 30,
            heightCm: parseFloat(toH.replace(',', '.')) || undefined,
          };

    return calculatePanScaleFactor(fromPan, toPan);
  }, [fromType, fromDia, fromW, fromL, fromH, toType, toDia, toW, toL, toH]);

  const selectedSub = useMemo(
    () => subRecipes.find((s) => s.id === selectedSubId) ?? null,
    [subRecipes, selectedSubId]
  );

  const selectedSubCalc = useMemo(
    () => (selectedSub ? calculateSubRecipe(selectedSub, ingredientsMap) : null),
    [selectedSub, ingredientsMap]
  );

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      bakeryName: bakeryName.trim() || 'Моя Кондитерка',
      currency: currency.trim() || '₽',
      defaultHourlyRate: Math.max(0, parseFloat(hourlyRate.replace(',', '.')) || 0),
      defaultOverheadPercent: Math.max(0, parseFloat(overheadPct.replace(',', '.')) || 0),
      defaultMarkupMultiplier: Math.max(1, parseFloat(markupMult.replace(',', '.')) || 2.5),
      legalName: legalName.trim() || undefined,
      inn: inn.trim() || undefined,
      address: address.trim() || undefined,
      phone: phone.trim() || undefined,
      bankDetails: bankDetails.trim() || undefined,
      directorName: directorName.trim() || undefined,
      defaultStorageConditions: defaultStorageConditions.trim() || undefined,
      declarationNumber: declarationNumber.trim() || undefined,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseBackupJson(String(reader.result));
        onImportData(parsed);
        setImportMessage('Резервная копия успешно восстановлена!');
        setTimeout(() => setImportMessage(null), 3000);
      } catch {
        setImportMessage('Ошибка: выберите корректный JSON-файл бэкапа Кондитерки.');
        setTimeout(() => setImportMessage(null), 4000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const diffPercent = Math.round((scaleFactor - 1) * 100);

  return (
    <div className="space-y-4">
      {/* Segmented Switch */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F3ECE2]">
        <button
          type="button"
          onClick={() => setSubTab('pan')}
          className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
            subTab === 'pan' ? 'bg-white text-[#231914] shadow-xs' : 'text-[#73635A]'
          }`}
        >
          <Calculator className="w-4 h-4" />
          <span>Пересчет форм</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('settings')}
          className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
            subTab === 'settings' ? 'bg-white text-[#231914] shadow-xs' : 'text-[#73635A]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Настройки и Бэкап</span>
        </button>
      </div>

      {subTab === 'pan' ? (
        <div className="space-y-4">
          {/* Pan Inputs */}
          <div className="grid grid-cols-2 gap-3">
            {/* From Pan */}
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-[#73635A]">Было (по рецепту)</div>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#F3ECE2]">
                <button
                  type="button"
                  onClick={() => setFromType('round')}
                  className={`py-1 rounded-lg text-[11px] font-semibold ${
                    fromType === 'round' ? 'bg-white text-[#231914]' : 'text-[#73635A]'
                  }`}
                >
                  Круг
                </button>
                <button
                  type="button"
                  onClick={() => setFromType('rect')}
                  className={`py-1 rounded-lg text-[11px] font-semibold ${
                    fromType === 'rect' ? 'bg-white text-[#231914]' : 'text-[#73635A]'
                  }`}
                >
                  Прямоуг.
                </button>
              </div>

              {fromType === 'round' ? (
                <div>
                  <label className="block text-[11px] text-[#73635A] mb-1">Диаметр (см)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={fromDia}
                    onChange={(e) => setFromDia(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm font-semibold tabular-nums"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-[#73635A] mb-1">Шир. (см)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={fromW}
                      onChange={(e) => setFromW(e.target.value)}
                      className="w-full h-10 px-2 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#73635A] mb-1">Длин. (см)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={fromL}
                      onChange={(e) => setFromL(e.target.value)}
                      className="w-full h-10 px-2 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm font-semibold tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] text-[#73635A] mb-1">
                  Высота (см, опц.)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={fromH}
                  onChange={(e) => setFromH(e.target.value)}
                  placeholder="—"
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs tabular-nums"
                />
              </div>
            </div>

            {/* To Pan */}
            <div className="bg-white rounded-2xl border border-[#C85A32]/40 p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-[#C85A32]">Нужно (ваша форма)</div>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#F3ECE2]">
                <button
                  type="button"
                  onClick={() => setToType('round')}
                  className={`py-1 rounded-lg text-[11px] font-semibold ${
                    toType === 'round' ? 'bg-white text-[#231914]' : 'text-[#73635A]'
                  }`}
                >
                  Круг
                </button>
                <button
                  type="button"
                  onClick={() => setToType('rect')}
                  className={`py-1 rounded-lg text-[11px] font-semibold ${
                    toType === 'rect' ? 'bg-white text-[#231914]' : 'text-[#73635A]'
                  }`}
                >
                  Прямоуг.
                </button>
              </div>

              {toType === 'round' ? (
                <div>
                  <label className="block text-[11px] text-[#73635A] mb-1">Диаметр (см)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={toDia}
                    onChange={(e) => setToDia(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#C85A32] text-sm font-semibold tabular-nums"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-[#73635A] mb-1">Шир. (см)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={toW}
                      onChange={(e) => setToW(e.target.value)}
                      className="w-full h-10 px-2 rounded-xl bg-[#FAF7F2] border border-[#C85A32] text-sm font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#73635A] mb-1">Длин. (см)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={toL}
                      onChange={(e) => setToL(e.target.value)}
                      className="w-full h-10 px-2 rounded-xl bg-[#FAF7F2] border border-[#C85A32] text-sm font-semibold tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] text-[#73635A] mb-1">
                  Высота (см, опц.)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={toH}
                  onChange={(e) => setToH(e.target.value)}
                  placeholder="—"
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Result Hero */}
          <div className="bg-[#231914] text-[#FAF7F2] rounded-3xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#B5A89E]">Коэффициент пересчета</div>
              <div className="text-3xl font-bold tabular-nums mt-0.5">
                ×{scaleFactor.toFixed(2)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#B5A89E]">Изменение объема</div>
              <div
                className={`text-lg font-bold tabular-nums mt-0.5 ${
                  diffPercent >= 0 ? 'text-[#8ED6AE]' : 'text-[#F5B08E]'
                }`}
              >
                {diffPercent >= 0 ? '+' : ''}
                {diffPercent}%
              </div>
            </div>
          </div>

          {/* Live Sub-Recipe Scaler */}
          {subRecipes.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#231914] mb-1.5">
                  Применить к полуфабрикату
                </label>
                <select
                  value={selectedSubId}
                  onChange={(e) => setSelectedSubId(e.target.value)}
                  className="w-full h-11 px-3 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                >
                  {subRecipes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {selectedSubCalc && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs text-[#73635A] pb-2 border-b border-[#F3ECE2]">
                    <span>Выход: {formatWeight(selectedSubCalc.yieldWeightG * scaleFactor)}</span>
                    <span className="font-semibold text-[#C85A32] tabular-nums">
                      Себестоимость: {formatMoney(selectedSubCalc.totalCost * scaleFactor, data.settings.currency)}
                    </span>
                  </div>

                  {selectedSubCalc.itemBreakdowns.map((item, idx) => (
                    <div
                      key={`${item.ingredientId}-${idx}`}
                      className="flex items-center justify-between text-xs py-1"
                    >
                      <span className="text-[#231914] truncate pr-2">{item.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <span className="text-[#9E8F85]">
                          {formatAmount(item.amount, item.unit)}
                        </span>
                        <ArrowRight className="w-3 h-3 text-[#C85A32]" />
                        <span className="font-bold text-[#231914]">
                          {formatAmount(item.amount * scaleFactor, item.unit)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Settings & Backup Tab */
        <div className="space-y-4">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-3.5"
          >
            <div className="text-sm font-semibold text-[#231914]">Параметры расчетов</div>

            <div>
              <label className="block text-xs text-[#73635A] mb-1">Название кондитерской</label>
              <input
                type="text"
                value={bakeryName}
                onChange={(e) => setBakeryName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#73635A] mb-1">Валюта</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full h-11 px-3 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                >
                  <option value="₽">₽ (Рубль)</option>
                  <option value="₸">₸ (Тенге)</option>
                  <option value="BYN">BYN (Бел. руб.)</option>
                  <option value="€">€ (Евро)</option>
                  <option value="$">$ (Доллар)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#73635A] mb-1">
                  Ставка работы ({currency}/ч)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs text-[#73635A] mb-1">ЖКХ и амортизация (%)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={overheadPct}
                  onChange={(e) => setOverheadPct(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs text-[#73635A] mb-1">Наценка по умолч. (×)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={markupMult}
                  onChange={(e) => setMarkupMult(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#F3ECE2] space-y-3">
              <div>
                <div className="text-sm font-semibold text-[#231914]">
                  Реквизиты для ТТН и ТК клиента
                </div>
                <p className="text-[11px] text-[#73635A] mt-0.5">
                  Автоматически подставляются в товарно-транспортную накладную (1-Т) и
                  технологические карты.
                </p>
              </div>

              <div>
                <label className="block text-xs text-[#73635A] mb-1">
                  Юр. лицо / ИП / Самозанятый
                </label>
                <input
                  type="text"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder="Напр. ИП Иванова Анна Сергеевна"
                  className="w-full h-10 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#73635A] mb-1">ИНН</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={inn}
                    onChange={(e) => setInn(e.target.value)}
                    placeholder="770123456789"
                    className="w-full h-10 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#73635A] mb-1">Телефон</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+7 (999) 123-45-67"
                    className="w-full h-10 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#73635A] mb-1">Адрес цеха / погрузки</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="г. Москва, ул. Пекарская, д. 10"
                  className="w-full h-10 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-[#73635A] mb-1">Банковские реквизиты</label>
                <input
                  type="text"
                  value={bankDetails}
                  onChange={(e) => setBankDetails(e.target.value)}
                  placeholder="р/с 40802810... в АО Тинькофф Банк, БИК 044525974"
                  className="w-full h-10 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#73635A] mb-1">
                    Руководитель / Кондитер
                  </label>
                  <input
                    type="text"
                    value={directorName}
                    onChange={(e) => setDirectorName(e.target.value)}
                    placeholder="Иванова А.С."
                    className="w-full h-10 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#73635A] mb-1">Декларация ЕАЭС</label>
                  <input
                    type="text"
                    value={declarationNumber}
                    onChange={(e) => setDeclarationNumber(e.target.value)}
                    placeholder="ЕАЭС N RU Д-RU..."
                    className="w-full h-10 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#73635A] mb-1">
                  Условия хранения и срок годности (для ТК)
                </label>
                <input
                  type="text"
                  value={defaultStorageConditions}
                  onChange={(e) => setDefaultStorageConditions(e.target.value)}
                  placeholder="Хранить при +2…+6 °C, срок годности 72 часа"
                  className="w-full h-10 px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] text-white font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              {savedToast ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Настройки сохранены</span>
                </>
              ) : (
                <span>Сохранить параметры</span>
              )}
            </button>
          </form>

          {/* Backup & Restore */}
          <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 space-y-3">
            <div>
              <div className="text-sm font-semibold text-[#231914]">Резервная копия данных</div>
              <p className="text-xs text-[#73635A] mt-0.5">
                Все данные хранятся локально на телефоне и работают без интернета. Сохраняйте бэкап,
                чтобы перенести базу на другое устройство.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => exportBackupJson(data)}
                className="h-11 px-3 rounded-2xl bg-[#231914] text-[#FAF7F2] text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Download className="w-4 h-4" />
                <span>Скачать бэкап</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-11 px-3 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] text-[#231914] text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Upload className="w-4 h-4" />
                <span>Загрузить бэкап</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {importMessage && (
              <div className="px-3 py-2 rounded-xl bg-[#E8F5EE] text-[#26734D] text-xs font-medium">
                {importMessage}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Сбросить базу к стартовому набору примеров? Текущие изменения будут потеряны.'
                  )
                ) {
                  onResetDemo();
                }
              }}
              className="w-full h-10 rounded-xl border border-[#E8DFD3] text-xs text-[#73635A] hover:text-red-600 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Восстановить демо-данные</span>
            </button>
          </div>

          {/* Android PWA Tip */}
          <div className="bg-[#F3ECE2]/80 rounded-2xl p-4 flex items-start gap-3">
            <Smartphone className="w-5 h-5 text-[#C85A32] shrink-0 mt-0.5" />
            <div className="text-xs text-[#5C4E46] space-y-1">
              <div className="font-semibold text-[#231914]">Как установить на экран Android</div>
              <p>
                Откройте сайт в Google Chrome на Android, нажмите меню <strong>⋮</strong> (три
                точки) и выберите <strong>«Добавить на главный экран»</strong> — программа откроется
                на весь экран как обычное приложение и будет работать офлайн.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
