import React, { useEffect, useMemo, useState } from 'react';
import { FileCheck2, FileText, Printer, Truck } from 'lucide-react';
import type { AppSettings, Dessert, Order, TtnDocumentData, TtnLineItem } from '../types';
import { formatMoney } from '../utils/storage';
import { ModalSheet } from './ModalSheet';
import type { DessertPrintItem, PrintPayload } from './TechCardPrintView';

interface TtnBuilderModalProps {
  order: Order | null;
  desserts: Dessert[];
  settings: AppSettings;
  onClose: () => void;
  onPrint: (payload: PrintPayload) => void;
}

export const TtnBuilderModal: React.FC<TtnBuilderModalProps> = ({
  order,
  desserts,
  settings,
  onClose,
  onPrint,
}) => {
  const dessertsMap = useMemo(() => new Map(desserts.map((d) => [d.id, d])), [desserts]);

  const [number, setNumber] = useState('');
  const [date, setDate] = useState('');
  const [shipperName, setShipperName] = useState('');
  const [shipperAddress, setShipperAddress] = useState('');
  const [shipperPhone, setShipperPhone] = useState('');
  const [shipperBank, setShipperBank] = useState('');

  const [recipientName, setRecipientName] = useState('');
  const [recipientInn, setRecipientInn] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [payerName, setPayerName] = useState('');

  const [items, setItems] = useState<TtnLineItem[]>([]);
  const [attachments, setAttachments] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [storageConditions, setStorageConditions] = useState('');

  const [vehicleInfo, setVehicleInfo] = useState('');
  const [driverInfo, setDriverInfo] = useState('');
  const [loadingAddress, setLoadingAddress] = useState('');
  const [unloadingAddress, setUnloadingAddress] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const [releasedBy, setReleasedBy] = useState('');

  useEffect(() => {
    if (!order) return;

    const shortNum = order.id.slice(-4).toUpperCase();
    setNumber(shortNum);
    setDate(order.dueDate || new Date().toISOString().slice(0, 10));

    const shipper = settings.legalName
      ? `${settings.legalName}${settings.inn ? `, ИНН ${settings.inn}` : ''}`
      : settings.bakeryName;
    setShipperName(shipper);
    setShipperAddress(settings.address ?? '');
    setShipperPhone(settings.phone ?? '');
    setShipperBank(settings.bankDetails ?? '');

    setRecipientName(order.clientName);
    setRecipientInn('');
    setRecipientAddress('');
    setRecipientPhone(order.clientPhone ?? '');
    setPayerName(order.clientName);

    const mappedItems: TtnLineItem[] = order.items.map((it) => {
      const weightKgNet = (it.targetWeightG * it.quantity) / 1000;
      const weightKgGross = Math.round(weightKgNet * 1.1 * 100) / 100; // +10% тара/коробка
      const diameterSuffix = it.targetDiameterCm ? ` (Ø${it.targetDiameterCm} см)` : '';
      return {
        id: it.id,
        dessertId: it.dessertId,
        name: `${it.dessertNameSnapshot}${diameterSuffix}, ${(it.targetWeightG / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} кг`,
        unit: 'шт.',
        packaging: 'коробка карт.',
        placesCount: it.quantity,
        grossWeightKg: Math.max(0.1, weightKgGross),
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        scaleFactor: it.scaleFactor,
        targetDiameterCm: it.targetDiameterCm,
      };
    });
    setItems(mappedItems);

    const declPart = settings.declarationNumber
      ? `Декларация о соответствии ${settings.declarationNumber}, `
      : '';
    setAttachments(`${declPart}Технологические карты (ТТК), маркировочный ярлык`);
    setSpecialNotes('Скоропортящийся груз. Температурный режим перевозки +2…+6 °C. Не кантовать.');
    setStorageConditions(
      settings.defaultStorageConditions ||
        'Хранить при температуре +2…+6 °C, срок годности 72 часа'
    );

    setVehicleInfo('');
    setDriverInfo('');
    setLoadingAddress(settings.address ?? '');
    setUnloadingAddress('');
    setArrivalTime(order.dueTime || '');
    setDepartureTime('');
    setReleasedBy(settings.directorName ?? '');
  }, [order, settings]);

  const matchedDesserts: DessertPrintItem[] = useMemo(() => {
    const result: DessertPrintItem[] = [];
    const seen = new Set<string>();
    for (const item of items) {
      if (!item.dessertId) continue;
      const dessert = dessertsMap.get(item.dessertId);
      if (!dessert) continue;
      const key = `${dessert.id}-${item.scaleFactor ?? 1}-${item.targetDiameterCm ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({
        dessert,
        scaleFactor: item.scaleFactor ?? 1,
        targetDiameterCm: item.targetDiameterCm,
      });
    }
    return result;
  }, [items, dessertsMap]);

  if (!order) return null;

  const totalSum = items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);

  const updateItem = (id: string, patch: Partial<TtnLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const buildTtnData = (): TtnDocumentData => ({
    number: number.trim() || '1',
    date,
    shipperName: shipperName.trim() || settings.bakeryName,
    shipperAddress: shipperAddress.trim(),
    shipperPhone: shipperPhone.trim(),
    shipperBank: shipperBank.trim(),
    recipientName: recipientName.trim() || order.clientName,
    recipientInn: recipientInn.trim(),
    recipientAddress: recipientAddress.trim(),
    recipientPhone: recipientPhone.trim(),
    payerName: payerName.trim() || recipientName.trim() || order.clientName,
    items,
    attachments: attachments.trim(),
    specialNotes: specialNotes.trim(),
    storageConditions: storageConditions.trim(),
    vehicleInfo: vehicleInfo.trim(),
    driverInfo: driverInfo.trim(),
    loadingAddress: loadingAddress.trim(),
    unloadingAddress: unloadingAddress.trim(),
    arrivalTime: arrivalTime.trim(),
    departureTime: departureTime.trim(),
    releasedBy: releasedBy.trim(),
  });

  const handlePrintBundle = () => {
    const ttn = buildTtnData();
    if (matchedDesserts.length > 0) {
      onPrint({ type: 'client_bundle', ttn, desserts: matchedDesserts });
    } else {
      onPrint({ type: 'ttn', ttn });
    }
  };

  const handlePrintTtnOnly = () => {
    onPrint({ type: 'ttn', ttn: buildTtnData() });
  };

  const handlePrintTechCardsOnly = () => {
    if (matchedDesserts.length === 0) return;
    onPrint({
      type: 'client_techcards',
      desserts: matchedDesserts,
      storageConditions: storageConditions.trim(),
    });
  };

  return (
    <ModalSheet
      open={Boolean(order)}
      onClose={onClose}
      title="Документы клиенту: ТТН и ТК"
      footer={
        <div className="space-y-2">
          <button
            type="button"
            onClick={handlePrintBundle}
            className="w-full h-11 rounded-2xl bg-[#C85A32] hover:bg-[#AE4924] text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition"
          >
            <Printer className="w-4 h-4" />
            <span>
              {matchedDesserts.length > 0
                ? `Печать / PDF: ТТН + ТК (${matchedDesserts.length} шт.)`
                : 'Печать / PDF: ТТН (форма 1-Т)'}
            </span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePrintTtnOnly}
              className="h-10 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-[#231914] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Truck className="w-3.5 h-3.5 text-[#C85A32]" />
              <span>Только ТТН (1-Т)</span>
            </button>
            <button
              type="button"
              disabled={matchedDesserts.length === 0}
              onClick={handlePrintTechCardsOnly}
              className="h-10 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-[#231914] text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <FileText className="w-3.5 h-3.5 text-[#26734D]" />
              <span>Только ТК клиента</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Tip Banner */}
        <div className="rounded-2xl bg-[#E8F5EE] text-[#1E5B3D] px-3.5 py-2.5 text-xs flex items-start gap-2">
          <FileCheck2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Техкарты для клиента формируются <strong>без себестоимости и прибыли</strong> — только
            состав, КБЖУ, граммовки, условия хранения и подпись. В диалоге печати выберите{' '}
            <strong>«Сохранить как PDF»</strong>.
          </span>
        </div>

        {/* Number & Date */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs text-[#73635A] mb-1">Номер ТТН</label>
            <input
              type="text"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs text-[#73635A] mb-1">Дата отгрузки</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-sm"
            />
          </div>
        </div>

        {/* Recipient */}
        <div className="space-y-2.5 p-3 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3]">
          <div className="text-xs font-bold uppercase tracking-wider text-[#5C4E46]">
            Грузополучатель (клиент)
          </div>
          <input
            type="text"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="Наименование клиента / ООО / ИП"
            className="w-full h-10 px-3 rounded-xl bg-white border border-[#E8DFD3] text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={recipientInn}
              onChange={(e) => setRecipientInn(e.target.value)}
              placeholder="ИНН клиента (опц.)"
              className="w-full h-9 px-3 rounded-xl bg-white border border-[#E8DFD3] text-xs"
            />
            <input
              type="tel"
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="Телефон"
              className="w-full h-9 px-3 rounded-xl bg-white border border-[#E8DFD3] text-xs"
            />
          </div>
          <input
            type="text"
            value={recipientAddress}
            onChange={(e) => {
              setRecipientAddress(e.target.value);
              if (!unloadingAddress || unloadingAddress === recipientAddress) {
                setUnloadingAddress(e.target.value);
              }
            }}
            placeholder="Адрес доставки / разгрузки"
            className="w-full h-9 px-3 rounded-xl bg-white border border-[#E8DFD3] text-xs"
          />
        </div>

        {/* Goods table editor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5C4E46]">
              Товарный раздел ({items.length})
            </span>
            <span className="text-xs font-bold text-[#231914] tabular-nums">
              Итого: {formatMoney(totalSum, settings.currency)}
            </span>
          </div>

          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] space-y-2"
              >
                <div className="text-xs font-semibold text-[#231914]">{item.name}</div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-[#73635A] mb-0.5">Упаковка</label>
                    <input
                      type="text"
                      value={item.packaging}
                      onChange={(e) => updateItem(item.id, { packaging: e.target.value })}
                      className="w-full h-8 px-2 rounded-lg bg-white border border-[#E8DFD3] text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#73635A] mb-0.5">Мест (кор.)</label>
                    <input
                      type="number"
                      min={1}
                      value={item.placesCount}
                      onChange={(e) =>
                        updateItem(item.id, {
                          placesCount: Math.max(1, parseInt(e.target.value, 10) || 1),
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-white border border-[#E8DFD3] text-[11px] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#73635A] mb-0.5">Брутто, кг</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0.1}
                      value={item.grossWeightKg}
                      onChange={(e) =>
                        updateItem(item.id, {
                          grossWeightKg: Math.max(
                            0.1,
                            parseFloat(e.target.value.replace(',', '.')) || 0.1
                          ),
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-white border border-[#E8DFD3] text-[11px] tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Food safety & storage */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#5C4E46]">
            Условия хранения и отметки (пищевая продукция)
          </div>
          <div>
            <label className="block text-[11px] text-[#73635A] mb-1">
              Условия хранения и срок годности (в ТК клиента)
            </label>
            <input
              type="text"
              value={storageConditions}
              onChange={(e) => setStorageConditions(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#73635A] mb-1">
              Приложения к ТТН (декларации, ТК)
            </label>
            <input
              type="text"
              value={attachments}
              onChange={(e) => setAttachments(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#73635A] mb-1">
              Особые отметки (температурный режим)
            </label>
            <input
              type="text"
              value={specialNotes}
              onChange={(e) => setSpecialNotes(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] text-xs"
            />
          </div>
        </div>

        {/* Transport Section */}
        <div className="space-y-2 p-3 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3]">
          <div className="text-xs font-bold uppercase tracking-wider text-[#5C4E46]">
            Транспортный раздел (опционально)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={vehicleInfo}
              onChange={(e) => setVehicleInfo(e.target.value)}
              placeholder="Авто (марка, гос. №)"
              className="w-full h-9 px-3 rounded-xl bg-white border border-[#E8DFD3] text-xs"
            />
            <input
              type="text"
              value={driverInfo}
              onChange={(e) => setDriverInfo(e.target.value)}
              placeholder="Водитель (ФИО, в/у)"
              className="w-full h-9 px-3 rounded-xl bg-white border border-[#E8DFD3] text-xs"
            />
          </div>
          <input
            type="text"
            value={loadingAddress}
            onChange={(e) => setLoadingAddress(e.target.value)}
            placeholder="Адрес погрузки (цех)"
            className="w-full h-9 px-3 rounded-xl bg-white border border-[#E8DFD3] text-xs"
          />
          <input
            type="text"
            value={releasedBy}
            onChange={(e) => setReleasedBy(e.target.value)}
            placeholder="Отпуск груза разрешил (ФИО)"
            className="w-full h-9 px-3 rounded-xl bg-white border border-[#E8DFD3] text-xs"
          />
        </div>
      </div>
    </ModalSheet>
  );
};
