export type UnitType = 'g' | 'ml' | 'pcs';

export type IngredientCategory =
  | 'dairy'
  | 'flour'
  | 'chocolate'
  | 'berries'
  | 'eggs'
  | 'decor'
  | 'packaging'
  | 'other';

export interface NutritionPer100 {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface Ingredient {
  id: string;
  name: string;
  category: IngredientCategory;
  unit: UnitType;
  packSize: number; // e.g., 180 g, 1000 ml, 10 pcs
  packPrice: number; // price per pack in currency
  stockAmount?: number; // current leftover stock in `unit` (g, ml, pcs)
  nutritionPer100?: NutritionPer100; // КБЖУ на 100 г (или 100 мл)
  supplier?: string;
  updatedAt: string;
}

export type SubRecipeCategory = 'sponge' | 'cream' | 'filling' | 'glaze' | 'other';

export interface IngredientUsage {
  ingredientId: string;
  amount: number; // in ingredient's unit (g, ml, pcs)
}

export interface SubRecipe {
  id: string;
  name: string;
  category: SubRecipeCategory;
  items: IngredientUsage[];
  yieldWeightG: number; // actual finished weight in grams (accounts for baking loss)
  notes?: string;
  updatedAt: string;
}

export type DessertCategory = 'cake' | 'bento' | 'cupcakes' | 'pastry' | 'other';

export interface SubRecipeUsage {
  subRecipeId: string;
  weightG: number; // grams of this sub-recipe used in the dessert
}

export type PricingMode = 'fixed' | 'markup';

export interface Dessert {
  id: string;
  name: string;
  category: DessertCategory;
  baseDiameterCm?: number; // e.g., 18 cm
  baseWeightG: number; // finished weight in grams
  portions: number; // e.g., 10 slices or 6 cupcakes
  subRecipes: SubRecipeUsage[];
  ingredients: IngredientUsage[]; // extra ingredients + packaging/decor
  laborHours: number; // hours of work
  laborRatePerHour?: number; // override global hourly rate if set
  overheadPercent?: number; // override global overhead % if set
  pricingMode: PricingMode;
  markupMultiplier: number; // e.g., 2.5
  sellingPrice: number; // final price when pricingMode === 'fixed'
  notes?: string;
  updatedAt: string;
}

export type OrderStatus = 'new' | 'in_progress' | 'done' | 'cancelled';

export interface OrderItem {
  id: string;
  dessertId: string;
  dessertNameSnapshot: string;
  scaleFactor: number; // 1 = base recipe
  targetWeightG: number;
  targetDiameterCm?: number;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  clientName: string;
  clientPhone?: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  status: OrderStatus;
  items: OrderItem[];
  prepayment: number;
  stockDeducted?: boolean; // whether ingredients were deducted from stock
  notes?: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'marketing'
  | 'equipment'
  | 'delivery'
  | 'tax'
  | 'ingredients_extra'
  | 'other';

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface AppSettings {
  currency: string;
  defaultHourlyRate: number; // ₽/час
  defaultOverheadPercent: number; // % на электричество, воду, амортизацию
  defaultMarkupMultiplier: number; // напр. 2.5
  bakeryName: string;
  // Реквизиты для ТТН и ТК для клиента
  legalName?: string; // ИП / ООО
  inn?: string;
  address?: string;
  phone?: string;
  bankDetails?: string;
  directorName?: string;
  defaultStorageConditions?: string; // напр. +2…+6 °C, срок годности 72 часа
  declarationNumber?: string; // Декларация о соответствии ЕАЭС
}

export interface TtnLineItem {
  id: string;
  dessertId?: string;
  name: string;
  unit: string; // шт., кг
  packaging: string; // коробка карт., лоток пласт., кор. гофр.
  placesCount: number; // кол-во мест
  grossWeightKg: number; // масса брутто, кг
  quantity: number;
  unitPrice: number;
  scaleFactor?: number;
  targetDiameterCm?: number;
}

export interface TtnDocumentData {
  number: string;
  date: string; // YYYY-MM-DD
  shipperName: string;
  shipperAddress: string;
  shipperPhone: string;
  shipperBank: string;
  recipientName: string;
  recipientInn: string;
  recipientAddress: string;
  recipientPhone: string;
  payerName: string;
  items: TtnLineItem[];
  attachments: string; // Декларация ЕАЭС, ТК, качественное удостоверение
  specialNotes: string; // Скоропортящийся груз, +2…+6 °C
  storageConditions: string; // Условия хранения для клиентской ТК
  vehicleInfo: string; // Марка и гос. номер
  driverInfo: string; // ФИО и в/у
  loadingAddress: string;
  unloadingAddress: string;
  arrivalTime: string;
  departureTime: string;
  releasedBy: string; // Отпуск груза разрешил
}

export interface AppData {
  version: number;
  settings: AppSettings;
  ingredients: Ingredient[];
  subRecipes: SubRecipe[];
  desserts: Dessert[];
  orders: Order[];
  expenses: Expense[];
  checkedShoppingIds: string[];
}

// Calculation result types
export interface SubRecipeCalculation {
  totalCost: number;
  rawWeightG: number;
  yieldWeightG: number;
  costPerGram: number;
  costPer100g: number;
  costPerKg: number;
  nutritionPer100g: NutritionPer100;
  itemBreakdowns: {
    ingredientId: string;
    name: string;
    amount: number;
    unit: UnitType;
    cost: number;
    missing: boolean;
  }[];
}

export interface DessertCalculation {
  scaleFactor: number;
  weightG: number;
  portions: number;
  ingredientsCost: number; // edible ingredients (from sub-recipes + direct)
  packagingCost: number; // packaging + decor
  overheadCost: number; // electricity/depreciation %
  directCost: number; // ingredients + packaging + overhead
  laborCost: number; // laborHours * hourlyRate
  fullCost: number; // directCost + laborCost
  sellingPrice: number; // final client price
  recommendedPrice: number; // directCost * markupMultiplier
  netProfit: number; // sellingPrice - directCost ("на руки")
  businessProfit: number; // sellingPrice - fullCost (сверх оплаты труда)
  marginPercent: number; // (netProfit / sellingPrice) * 100
  costPerKg: number;
  pricePerKg: number;
  costPerPortion: number;
  pricePerPortion: number;
  nutritionPer100g: NutritionPer100;
  nutritionPerPortion: NutritionPer100;
  nutritionTotal: NutritionPer100;
  subRecipeBreakdowns: {
    subRecipeId: string;
    name: string;
    weightG: number;
    cost: number;
    missing: boolean;
  }[];
  directIngredientBreakdowns: {
    ingredientId: string;
    name: string;
    amount: number;
    unit: UnitType;
    cost: number;
    isPackagingOrDecor: boolean;
    missing: boolean;
  }[];
}

export interface ShoppingListItem {
  ingredientId: string;
  name: string;
  category: IngredientCategory;
  unit: UnitType;
  totalAmount: number; // total required by selected orders
  inStock: number; // available in stock
  toBuyAmount: number; // max(0, totalAmount - inStock) when using stock
  packSize: number;
  packsNeeded: number; // packs to buy based on toBuyAmount
  estimatedCost: number; // proportional to toBuyAmount
  packPurchaseCost: number; // buying full packs for toBuyAmount
  supplier?: string;
}
