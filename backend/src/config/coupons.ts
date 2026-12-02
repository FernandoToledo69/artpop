const COUPON_DISCOUNTS: Readonly<Record<string, number>> = {
  ARTPOP10: 0.1,
  BEMVINDO15: 0.15,
  FEITOAMANO20: 0.2,
  FRETEGRATIS: 0.05,
  CULTURA25: 0.25,
};

export function calculateCouponDiscount(subtotal: number, couponCode?: string): number {
  if (!couponCode) return 0;
  const rate = COUPON_DISCOUNTS[couponCode.trim().toUpperCase()];
  if (!rate) return 0;
  return Math.round(subtotal * rate * 100) / 100;
}
