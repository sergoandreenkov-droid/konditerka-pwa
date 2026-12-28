import type {
  AppSettings,
  Dessert,
  DessertCalculation,
  Ingredient,
  NutritionPer100,
  Order,
  ShoppingListItem,
  SubRecipe,
  SubRecipeCalculation,
} from '../types';

const ZERO_NUTRITION: NutritionPer100 = { kcal: 0, protein: 0, fat: 0, carbs: 0 };

// Built-in fallback КБЖУ (per 100g) for common pastry ingredients so existing databases work immediately
const DEFAULT_NUTRITION_KEYWORDS: Array<[string, NutritionPer100]> = [
  ['масло сливоч', { kcal: 748, protein: 0.5, fat: 82.5, carbs: 0.8 }],
  ['сливки 33', { kcal: 322, protein: 2.2, fat: 33, carbs: 3.7 }],
  ['сливки', { kcal: 290, protein: 2.4, fat: 30, carbs: 3.8 }],
  ['творожн', { kcal: 290, protein: 6.5, fat: 28, carbs: 3.2 }],
  ['маскарпоне', { kcal: 412, protein: 4.8, fat: 42, carbs: 3.5 }],
  ['сметан', { kcal: 206, protein: 2.5, fat: 20, carbs: 3.4 }],
  ['молок', { kcal: 60, protein: 3.0, fat: 3.2, carbs: 4.7 }],
  ['сгущ', { kcal: 328, protein: 7.2, fat: 8.5, carbs: 56 }],
  ['яйц', { kcal: 157, protein: 12.7, fat: 11.5, carbs: 0.7 }],
  ['мук', { kcal: 364, protein: 10.3, fat: 1.1, carbs: 70.6 }],
  ['миндальн', { kcal: 590, protein: 21, fat: 52, carbs: 14 }],
  ['пудр', { kcal: 398, protein: 0, fat: 0, carbs: 99.8 }],
  ['сахар', { kcal: 398, protein: 0, fat: 0, carbs: 99.8 }],
  ['мед', { kcal: 329, protein: 0.8, fat: 0, carbs: 81.5 }],
  ['мёд', { kcal: 329, protein: 0.8, fat: 0, carbs: 81.5 }],
  ['какао', { kcal: 375, protein: 22, fat: 21, carbs: 28 }],
  ['шоколад темн', { kcal: 551, protein: 5.5, fat: 36.6, carbs: 46 }],
  ['шоколад молоч', { kcal: 563, protein: 7.0, fat: 36.2, carbs: 51 }],
  ['шоколад бел', { kcal: 569, protein: 6.0, fat: 35.8, carbs: 55 }],
  ['шоколад', { kcal: 550, protein: 6.0, fat: 36, carbs: 49 }],
  ['вишн', { kcal: 52, protein: 0.8, fat: 0.2, carbs: 11.3 }],
  ['клубник', { kcal: 41, protein: 0.8, fat: 0.4, carbs: 7.5 }],
  ['малин', { kcal: 46, protein: 0.8, fat: 0.5, carbs: 8.3 }],
  ['ягод', { kcal: 48, protein: 0.9, fat: 0.4, carbs: 9.5 }],
  ['крахмал', { kcal: 381, protein: 0.3, fat: 0.1, carbs: 91 }],
  ['масло растит', { kcal: 899, protein: 0, fat: 99.9, carbs: 0 }],
  ['разрыхлител', { kcal: 79, protein: 0.1, fat: 0, carbs: 19.6 }],
  ['желатин', { kcal: 355, protein: 87.2, fat: 0.4, carbs: 0.7 }],
  ['орех', { kcal: 650, protein: 16, fat: 61, carbs: 12 }],
  ['фисташ', { kcal: 562, protein: 20, fat: 45, carbs: 18 }],
];

export function getIngredientNutritionPer100(ingredient: Ingredient): NutritionPer100 {
  if (ingredient.category === 'packaging') return ZERO_NUTRITION;
  if (ingredient.nutritionPer100) return ingredient.nutritionPer100;
  const lower = ingredient.name.toLowerCase();
  for (const [kw, val] of DEFAULT_NUTRITION_KEYWORDS) {
    if (lower.includes(kw)) return val;
  }
  return ZERO_NUTRITION;
}

function getIngredientGrams(ingredient: Ingredient, amount: number): number {
  if (ingredient.category === 'packaging') return 0;
  if (ingredient.unit === 'g' || ingredient.unit === 'ml') return amount;
  if (ingredient.unit === 'pcs' && ingredient.category === 'eggs') return amount * 55;
  return 0;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function scaleNutrition(n: NutritionPer100, factor: number): NutritionPer100 {
  return {
    kcal: Math.round(n.kcal * factor),
    protein: round1(n.protein * factor),
    fat: round1(n.fat * factor),
    carbs: round1(n.carbs * factor),
  };
}

export function getIngredientUnitPrice(ingredient: Ingredient): number {
  if (!ingredient.packSize || ingredient.packSize <= 0) return 0;
  return ingredient.packPrice / ingredient.packSize;
}

export function isPackagingOrDecor(category: Ingredient['category']): boolean {
  return category === 'packaging' || category === 'decor';
}

export function calculateSubRecipe(
  subRecipe: SubRecipe,
  ingredientsMap: Map<string, Ingredient>
): SubRecipeCalculation {
  let totalCost = 0;
  let rawWeightG = 0;
  let totalKcal = 0;
  let totalProtein = 0;
  let totalFat = 0;
  let totalCarbs = 0;

  const itemBreakdowns = subRecipe.items.map((item) => {
    const ing = ingredientsMap.get(item.ingredientId);
    if (!ing) {
      return {
        ingredientId: item.ingredientId,
        name: 'Удаленный ингредиент',
        amount: item.amount,
        unit: 'g' as const,
        cost: 0,
        missing: true,
      };
    }
    const cost = getIngredientUnitPrice(ing) * item.amount;
    totalCost += cost;

    const grams = getIngredientGrams(ing, item.amount);
    rawWeightG += grams;
    if (grams > 0) {
      const nut = getIngredientNutritionPer100(ing);
      const ratio = grams / 100;
      totalKcal += nut.kcal * ratio;
      totalProtein += nut.protein * ratio;
      totalFat += nut.fat * ratio;
      totalCarbs += nut.carbs * ratio;
    }

    return {
      ingredientId: item.ingredientId,
      name: ing.name,
      amount: item.amount,
      unit: ing.unit,
      cost,
      missing: false,
    };
  });

  const yieldWeightG = subRecipe.yieldWeightG > 0 ? subRecipe.yieldWeightG : Math.max(rawWeightG, 1);
  const costPerGram = totalCost / yieldWeightG;
  const per100Factor = 100 / yieldWeightG;

  return {
    totalCost,
    rawWeightG,
    yieldWeightG,
    costPerGram,
    costPer100g: costPerGram * 100,
    costPerKg: costPerGram * 1000,
    nutritionPer100g: {
      kcal: Math.round(totalKcal * per100Factor),
      protein: round1(totalProtein * per100Factor),
      fat: round1(totalFat * per100Factor),
      carbs: round1(totalCarbs * per100Factor),
    },
    itemBreakdowns,
  };
}

export function calculateDessert(
  dessert: Dessert,
  subRecipesMap: Map<string, SubRecipe>,
  ingredientsMap: Map<string, Ingredient>,
  settings: AppSettings,
  scaleFactor = 1
): DessertCalculation {
  const safeScale = scaleFactor > 0 ? scaleFactor : 1;
  let ingredientsCost = 0;
  let packagingCost = 0;
  let totalKcal = 0;
  let totalProtein = 0;
  let totalFat = 0;
  let totalCarbs = 0;

  const subRecipeBreakdowns = dessert.subRecipes.map((usage) => {
    const sub = subRecipesMap.get(usage.subRecipeId);
    const scaledWeight = usage.weightG * safeScale;
    if (!sub) {
      return {
        subRecipeId: usage.subRecipeId,
        name: 'Удаленный ПФ',
        weightG: scaledWeight,
        cost: 0,
        missing: true,
      };
    }
    const subCalc = calculateSubRecipe(sub, ingredientsMap);
    const cost = subCalc.costPerGram * scaledWeight;
    ingredientsCost += cost;

    const nutRatio = scaledWeight / 100;
    totalKcal += subCalc.nutritionPer100g.kcal * nutRatio;
    totalProtein += subCalc.nutritionPer100g.protein * nutRatio;
    totalFat += subCalc.nutritionPer100g.fat * nutRatio;
    totalCarbs += subCalc.nutritionPer100g.carbs * nutRatio;

    return {
      subRecipeId: usage.subRecipeId,
      name: sub.name,
      weightG: scaledWeight,
      cost,
      missing: false,
    };
  });

  const directIngredientBreakdowns = dessert.ingredients.map((usage) => {
    const ing = ingredientsMap.get(usage.ingredientId);
    if (!ing) {
      return {
        ingredientId: usage.ingredientId,
        name: 'Удаленный ингредиент',
        amount: usage.amount * safeScale,
        unit: 'g' as const,
        cost: 0,
        isPackagingOrDecor: false,
        missing: true,
      };
    }
    // Packaging boxes/boards usually stay 1 pc per cake unless scaled significantly;
    // keep packaging pcs unscaled if unit === 'pcs' and category === 'packaging', otherwise scale
    const isPackPcs = ing.category === 'packaging' && ing.unit === 'pcs';
    const scaledAmount = isPackPcs ? usage.amount : usage.amount * safeScale;
    const cost = getIngredientUnitPrice(ing) * scaledAmount;
    const packOrDecor = isPackagingOrDecor(ing.category);

    if (packOrDecor) {
      packagingCost += cost;
    } else {
      ingredientsCost += cost;
    }

    const grams = getIngredientGrams(ing, scaledAmount);
    if (grams > 0) {
      const nut = getIngredientNutritionPer100(ing);
      const nutRatio = grams / 100;
      totalKcal += nut.kcal * nutRatio;
      totalProtein += nut.protein * nutRatio;
      totalFat += nut.fat * nutRatio;
      totalCarbs += nut.carbs * nutRatio;
    }

    return {
      ingredientId: usage.ingredientId,
      name: ing.name,
      amount: scaledAmount,
      unit: ing.unit,
      cost,
      isPackagingOrDecor: packOrDecor,
      missing: false,
    };
  });

  const overheadPercent =
    dessert.overheadPercent !== undefined ? dessert.overheadPercent : settings.defaultOverheadPercent;
  const overheadCost = ((ingredientsCost + packagingCost) * overheadPercent) / 100;
  const directCost = ingredientsCost + packagingCost + overheadCost;

  const hourlyRate =
    dessert.laborRatePerHour !== undefined ? dessert.laborRatePerHour : settings.defaultHourlyRate;
  // Labor scales gently with size (e.g. a 2x bigger cake doesn't take 2x hours, use sqrt-like blend or linear)
  const laborScale = safeScale === 1 ? 1 : 0.4 + 0.6 * safeScale;
  const laborCost = dessert.laborHours * laborScale * hourlyRate;
  const fullCost = directCost + laborCost;

  const markup = dessert.markupMultiplier > 0 ? dessert.markupMultiplier : settings.defaultMarkupMultiplier;
  const recommendedPrice = Math.round((directCost * markup) / 50) * 50;

  let sellingPrice: number;
  if (dessert.pricingMode === 'markup') {
    sellingPrice = recommendedPrice;
  } else {
    sellingPrice = Math.round((dessert.sellingPrice * safeScale) / 10) * 10;
  }

  const netProfit = sellingPrice - directCost;
  const businessProfit = sellingPrice - fullCost;
  const marginPercent = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;

  const weightG = Math.max(1, Math.round(dessert.baseWeightG * safeScale));
  const portions = Math.max(1, Math.round(dessert.portions * safeScale));
  const nutritionTotal: NutritionPer100 = {
    kcal: Math.round(totalKcal),
    protein: round1(totalProtein),
    fat: round1(totalFat),
    carbs: round1(totalCarbs),
  };

  return {
    scaleFactor: safeScale,
    weightG,
    portions,
    ingredientsCost,
    packagingCost,
    overheadCost,
    directCost,
    laborCost,
    fullCost,
    sellingPrice,
    recommendedPrice,
    netProfit,
    businessProfit,
    marginPercent,
    costPerKg: (directCost / weightG) * 1000,
    pricePerKg: (sellingPrice / weightG) * 1000,
    costPerPortion: directCost / portions,
    pricePerPortion: sellingPrice / portions,
    nutritionPer100g: scaleNutrition(nutritionTotal, 100 / weightG),
    nutritionPerPortion: scaleNutrition(nutritionTotal, 1 / portions),
    nutritionTotal,
    subRecipeBreakdowns,
    directIngredientBreakdowns,
  };
}

export type PanShape =
  | { type: 'round'; diameterCm: number; heightCm?: number }
  | { type: 'rect'; widthCm: number; lengthCm: number; heightCm?: number };

export function calculatePanArea(pan: PanShape): number {
  if (pan.type === 'round') {
    const r = pan.diameterCm / 2;
    return Math.PI * r * r;
  }
  return pan.widthCm * pan.lengthCm;
}

export function calculatePanScaleFactor(from: PanShape, to: PanShape): number {
  const fromArea = calculatePanArea(from);
  const toArea = calculatePanArea(to);
  if (fromArea <= 0 || toArea <= 0) return 1;
  const heightRatio =
    from.heightCm && to.heightCm && from.heightCm > 0 ? to.heightCm / from.heightCm : 1;
  return (toArea / fromArea) * heightRatio;
}

export function getOrderIngredientRequirements(
  order: Order,
  dessertsMap: Map<string, Dessert>,
  subRecipesMap: Map<string, SubRecipe>,
  ingredientsMap: Map<string, Ingredient>
): Map<string, number> {
  const totals = new Map<string, number>();

  const addUsage = (ingredientId: string, amount: number) => {
    if (amount <= 0) return;
    totals.set(ingredientId, (totals.get(ingredientId) ?? 0) + amount);
  };

  for (const orderItem of order.items) {
    const dessert = dessertsMap.get(orderItem.dessertId);
    if (!dessert) continue;

    const qty = orderItem.quantity || 1;
    const scale = orderItem.scaleFactor || 1;

    // Expand sub-recipes into base ingredients proportionally to yieldWeightG
    for (const subUsage of dessert.subRecipes) {
      const sub = subRecipesMap.get(subUsage.subRecipeId);
      if (!sub) continue;

      const subCalc = calculateSubRecipe(sub, ingredientsMap);
      const neededSubWeight = subUsage.weightG * scale * qty;
      const ratio = neededSubWeight / subCalc.yieldWeightG;

      for (const ingUsage of sub.items) {
        addUsage(ingUsage.ingredientId, ingUsage.amount * ratio);
      }
    }

    // Direct ingredients & packaging
    for (const ingUsage of dessert.ingredients) {
      const ing = ingredientsMap.get(ingUsage.ingredientId);
      const isPackPcs = ing?.category === 'packaging' && ing.unit === 'pcs';
      const amountPerUnit = isPackPcs ? ingUsage.amount : ingUsage.amount * scale;
      addUsage(ingUsage.ingredientId, amountPerUnit * qty);
    }
  }

  return totals;
}

export function generateShoppingList(
  orders: Order[],
  dessertsMap: Map<string, Dessert>,
  subRecipesMap: Map<string, SubRecipe>,
  ingredientsMap: Map<string, Ingredient>,
  subtractStock = true
): ShoppingListItem[] {
  const totals = new Map<string, number>();

  for (const order of orders) {
    const orderReqs = getOrderIngredientRequirements(
      order,
      dessertsMap,
      subRecipesMap,
      ingredientsMap
    );
    for (const [ingredientId, amount] of orderReqs.entries()) {
      totals.set(ingredientId, (totals.get(ingredientId) ?? 0) + amount);
    }
  }

  const list: ShoppingListItem[] = [];
  for (const [ingredientId, totalAmount] of totals.entries()) {
    const ing = ingredientsMap.get(ingredientId);
    if (!ing) continue;

    const inStock = Math.max(0, ing.stockAmount ?? 0);
    const toBuyAmount = subtractStock ? Math.max(0, totalAmount - inStock) : totalAmount;
    const unitPrice = getIngredientUnitPrice(ing);
    const packsNeeded =
      toBuyAmount > 0 && ing.packSize > 0 ? Math.ceil(toBuyAmount / ing.packSize) : 0;

    list.push({
      ingredientId,
      name: ing.name,
      category: ing.category,
      unit: ing.unit,
      totalAmount,
      inStock,
      toBuyAmount,
      packSize: ing.packSize,
      packsNeeded,
      estimatedCost: unitPrice * toBuyAmount,
      packPurchaseCost: packsNeeded * ing.packPrice,
      supplier: ing.supplier,
    });
  }

  return list.sort((a, b) => {
    // Items that still need to be bought come first
    const aNeedsBuy = a.toBuyAmount > 0 ? 0 : 1;
    const bNeedsBuy = b.toBuyAmount > 0 ? 0 : 1;
    if (aNeedsBuy !== bNeedsBuy) return aNeedsBuy - bNeedsBuy;
    if (a.category === b.category) return a.name.localeCompare(b.name, 'ru');
    return a.category.localeCompare(b.category);
  });
}
