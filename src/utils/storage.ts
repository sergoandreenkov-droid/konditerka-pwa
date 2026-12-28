import type {
  AppData,
  DessertCategory,
  ExpenseCategory,
  IngredientCategory,
  OrderStatus,
  SubRecipeCategory,
  UnitType,
} from '../types';
import { SEED_DATA } from '../data/seedData';

const STORAGE_KEY = 'konditerka_app_data_v1';

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_DATA;
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed || !Array.isArray(parsed.ingredients) || !Array.isArray(parsed.desserts)) {
      return SEED_DATA;
    }
    return {
      version: parsed.version ?? 1,
      settings: { ...SEED_DATA.settings, ...(parsed.settings ?? {}) },
      ingredients: parsed.ingredients,
      subRecipes: Array.isArray(parsed.subRecipes) ? parsed.subRecipes : [],
      desserts: parsed.desserts,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      checkedShoppingIds: Array.isArray(parsed.checkedShoppingIds) ? parsed.checkedShoppingIds : [],
    };
  } catch {
    return SEED_DATA;
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to save data to localStorage:', err);
  }
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatMoney(amount: number, currency = '₽'): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('ru-RU')} ${currency}`;
}

export function formatMoneyExact(amount: number, currency = '₽'): string {
  return `${amount.toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${currency}`;
}

export function formatWeight(grams: number): string {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${kg.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} кг`;
  }
  return `${Math.round(grams).toLocaleString('ru-RU')} г`;
}

export function formatAmount(amount: number, unit: UnitType): string {
  const rounded = unit === 'pcs' ? Math.round(amount * 10) / 10 : Math.round(amount);
  return `${rounded.toLocaleString('ru-RU')} ${UNIT_LABELS[unit]}`;
}

export const UNIT_LABELS: Record<UnitType, string> = {
  g: 'г',
  ml: 'мл',
  pcs: 'шт',
};

export const INGREDIENT_CATEGORY_LABELS: Record<IngredientCategory, string> = {
  dairy: 'Молочка и сливки',
  flour: 'Мука, сахар, сухое',
  chocolate: 'Шоколад и какао',
  berries: 'Ягоды и фрукты',
  eggs: 'Яйца',
  decor: 'Декор',
  packaging: 'Упаковка',
  other: 'Прочее',
};

export const SUBRECIPE_CATEGORY_LABELS: Record<SubRecipeCategory, string> = {
  sponge: 'Бисквиты и коржи',
  cream: 'Кремы и муссы',
  filling: 'Начинки и конфи',
  glaze: 'Ганаш и глазурь',
  other: 'Прочее',
};

export const DESSERT_CATEGORY_LABELS: Record<DessertCategory, string> = {
  cake: 'Торты',
  bento: 'Бенто-торты',
  cupcakes: 'Капкейки',
  pastry: 'Пирожные и десерты',
  other: 'Прочее',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Новый',
  in_progress: 'В работе',
  done: 'Выдан',
  cancelled: 'Отменен',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  marketing: 'Реклама и продвижение',
  equipment: 'Инвентарь и техника',
  delivery: 'Доставка / бензин',
  tax: 'Налоги / самозанятость',
  ingredients_extra: 'Доп. закупка / списание',
  other: 'Прочие расходы',
};

export function exportBackupJson(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `konditerka-backup-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseBackupJson(text: string): AppData {
  const parsed = JSON.parse(text) as Partial<AppData>;
  if (!parsed || !Array.isArray(parsed.ingredients) || !Array.isArray(parsed.desserts)) {
    throw new Error('Неверный формат файла резервной копии');
  }
  return {
    version: parsed.version ?? 1,
    settings: { ...SEED_DATA.settings, ...(parsed.settings ?? {}) },
    ingredients: parsed.ingredients,
    subRecipes: Array.isArray(parsed.subRecipes) ? parsed.subRecipes : [],
    desserts: parsed.desserts,
    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    checkedShoppingIds: Array.isArray(parsed.checkedShoppingIds) ? parsed.checkedShoppingIds : [],
  };
}
