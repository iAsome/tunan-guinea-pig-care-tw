export type TriageItem = {
  id: string;
  level: "red" | "orange" | "yellow" | "info";
  title: string;
};

export type TriageModifiers = {
  rapidDeterioration?: boolean;
  extremeWeakness?: boolean;
  cannotSwallow?: boolean;
};

export type TriageResult = {
  level: "emergency" | "same-day" | "soon" | "unknown";
  title: string;
  reasons: string[];
  feedingBlocked: boolean;
};

const feedingBlockers = new Set(["breathing", "collapse", "bloat", "drool"]);

export function evaluateTriage(
  items: TriageItem[],
  selectedIds: string[],
  modifiers: TriageModifiers = {},
): TriageResult {
  const selected = items.filter((item) => selectedIds.includes(item.id));
  const reasons = selected.map((item) => item.title);
  const feedingBlocked =
    modifiers.cannotSwallow === true ||
    selected.some((item) => feedingBlockers.has(item.id));
  const hasRed = selected.some((item) => item.level === "red");
  const hasOrange = selected.some((item) => item.level === "orange");
  const modifierEscalation =
    modifiers.rapidDeterioration ||
    modifiers.extremeWeakness ||
    modifiers.cannotSwallow;

  if (hasRed || (hasOrange && modifierEscalation)) {
    return { level: "emergency", title: "立即急診", reasons, feedingBlocked };
  }
  if (hasOrange) {
    return {
      level: "same-day",
      title: "同日聯絡熟悉天竺鼠的獸醫",
      reasons,
      feedingBlocked,
    };
  }
  if (selected.length) {
    return {
      level: "soon",
      title: "儘快安排評估並密切監測",
      reasons,
      feedingBlocked,
    };
  }
  return {
    level: "unknown",
    title: "資料不足，無法排除疾病",
    reasons: [],
    feedingBlocked,
  };
}

export function calculateVitaminC(
  weightG: number,
  status: "adult" | "higher",
) {
  if (!Number.isFinite(weightG) || weightG < 100 || weightG > 2500) {
    throw new RangeError("體重必須介於 100–2500 g");
  }
  const kg = weightG / 1000;
  return status === "adult"
    ? { minimumMg: kg * 10, maximumMg: kg * 25 }
    : { minimumMg: kg * 30, maximumMg: null };
}

export function estimateFoodNutrient(per100G: number, portionG: number) {
  if (
    !Number.isFinite(per100G) ||
    per100G < 0 ||
    !Number.isFinite(portionG) ||
    portionG < 0 ||
    portionG > 500
  ) {
    throw new RangeError("營養值或份量不合理");
  }
  return (per100G * portionG) / 100;
}

const unsafeIngredients =
  /木糖醇|xylitol|酒精|alcohol|ethanol|咖啡因|caffeine|acetaminophen|paracetamol|ibuprofen|naproxen|aspirin|感冒|止咳|抗組織胺|綜合維他命|multivitamin/i;
const plainVitaminC = /^(維生素\s*c|vitamin\s*c|抗壞血酸|ascorbic\s*acid)$/i;

export function classifyVitaminCProduct(
  activeIngredient: string,
  otherIngredients: string,
) {
  const active = activeIngredient.trim();
  const others = otherIngredients.trim();
  if (unsafeIngredients.test(`${active} ${others}`)) {
    return "unsafe" as const;
  }
  if (plainVitaminC.test(active) && !others) {
    return "clear" as const;
  }
  return "insufficient" as const;
}
