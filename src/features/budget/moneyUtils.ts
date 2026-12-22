import { formatBudget } from "@/features/trips/tripUtils";

const CURRENCY_DECIMALS: Record<string, number> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
  CAD: 2,
  AUD: 2,
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  CAD: "C$",
  AUD: "A$",
};

export function getCurrencyDecimals(currency: string): number {
  return CURRENCY_DECIMALS[currency] ?? 2;
}

function getMinorUnitFactor(currency: string): number {
  const decimals = getCurrencyDecimals(currency);
  return 10 ** decimals;
}

export function getCurrencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency] ?? currency;
}

/**
 * Converts a numeric major-unit amount (e.g. trip.budget) into integer minor units.
 */
export function toMinorUnits(amount: number, currency: string): number {
  if (!Number.isFinite(amount)) return 0;
  const factor = getMinorUnitFactor(currency);
  return Math.round(amount * factor);
}

const STANDARD_GROUPING_RE = /^\d{1,3}(,\d{3})+$/;
const INDIAN_GROUPING_RE = /^\d{1,2}(,\d{2})*,\d{3}$/;

/**
 * Checks whether an unsigned numeric string uses valid comma grouping
 * (plain digits, standard 3-digit grouping, or Indian grouping for INR)
 * and has no malformed commas or multiple decimal points.
 */
export function hasValidAmountSyntax(raw: string, currency: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;

  const parts = trimmed.split(".");
  if (parts.length > 2) return false;

  const [wholePart, fracPart] = parts;
  if (!wholePart) return false;

  const wholeValid = wholePart.includes(",")
    ? STANDARD_GROUPING_RE.test(wholePart) ||
      (currency === "INR" && INDIAN_GROUPING_RE.test(wholePart))
    : /^\d+$/.test(wholePart);

  if (!wholeValid) return false;
  if (fracPart !== undefined && !/^\d+$/.test(fracPart)) return false;

  return true;
}

/**
 * Strictly parses a user-entered monetary string into integer minor units
 * without introducing floating-point multiplication errors.
 * Returns null if the input has malformed grouping, is invalid, or exceeds
 * supported currency precision.
 */
export function parseAmountToMinorUnits(
  raw: string,
  currency: string
): number | null {
  const trimmed = raw.trim();
  if (!hasValidAmountSyntax(trimmed, currency)) return null;

  const cleaned = trimmed.replace(/,/g, "");
  const decimals = getCurrencyDecimals(currency);
  const [wholePart, fracPart = ""] = cleaned.split(".");

  if (fracPart.length > decimals) return null;

  const factor = getMinorUnitFactor(currency);
  const whole = Number(wholePart);
  const frac = decimals > 0 ? Number(fracPart.padEnd(decimals, "0")) : 0;

  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) {
    return null;
  }

  const minor = whole * factor + frac;
  if (!Number.isSafeInteger(minor)) return null;
  return minor;
}

/**
 * Formats integer minor units as a plain editable string for text inputs
 * (e.g. "5000" for whole amounts, "125.50" when fractional units exist).
 */
export function formatMinorForInput(minor: number, currency: string): string {
  const decimals = getCurrencyDecimals(currency);
  const factor = getMinorUnitFactor(currency);
  if (decimals === 0 || minor % factor === 0) {
    return String(Math.round(minor / factor));
  }
  return (minor / factor).toFixed(decimals);
}

/**
 * Formats integer minor units in the trip's currency without losing fractional precision.
 * Reuses tripUtils.formatBudget() for exact whole amounts to keep display consistent.
 */
export function formatMoney(minor: number, currency: string): string {
  const safeMinor = Number.isFinite(minor) ? Math.round(minor) : 0;
  const isNegative = safeMinor < 0;
  const absMinor = Math.abs(safeMinor);
  const decimals = getCurrencyDecimals(currency);
  const factor = getMinorUnitFactor(currency);

  let formatted: string;
  if (decimals === 0 || absMinor % factor === 0) {
    formatted = formatBudget(absMinor / factor, currency);
  } else {
    const locale = currency === "INR" ? "en-IN" : "en-US";
    const numStr = (absMinor / factor).toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const sym = CURRENCY_SYMBOLS[currency];
    formatted = sym ? `${sym}${numStr}` : `${currency} ${numStr}`;
  }

  return isNegative ? `-${formatted}` : formatted;
}

/**
 * Formats a percentage cleanly (e.g. 42.5 -> "42.5%", 80 -> "80%").
 */
export function formatPercent(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return "0%";
  const rounded = Number(value.toFixed(maxDecimals));
  return `${rounded}%`;
}
