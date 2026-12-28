import type {
  AppSettings,
  Dessert,
  DessertCalculation,
  Ingredient,
  Order,
  ShoppingListItem,
  SubRecipe,
  SubRecipeCalculation,
} from '../types';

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

    // Estimate raw weight in grams (g & ml ~ 1:1, egg ~ 55g if pcs)
    if (ing.unit === 'g' || ing.unit === 'ml') {
      rawWeightG += item.amount;
    } else if (ing.unit === 'pcs' && ing.category === 'eggs') {
      rawWeightG += item.amount * 55;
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

  return {
    totalCost,
    rawWeightG,
    yieldWeightG,
    costPerGram,
    costPer100g: costPerGram * 100,
    costPerKg: costPerGram * 1000,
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
