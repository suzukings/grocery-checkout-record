(function () {
  'use strict';

  const cashDenominations = Object.freeze([1, 5, 10, 50, 100, 500, 1000, 2000, 5000, 10000]);

  // Zero is confirmed absence. Null means the amount could not be verified.
  function yen(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  }

  function difference(recorded, expected) {
    return recorded === null || expected === null ? null : recorded - expected;
  }

  function sumYen(amounts) {
    if (amounts.some(amount => amount === null)) return null;
    return yen(amounts.reduce((sum, amount) => sum + amount, 0));
  }

  function countChange(counts) {
    if (!counts || typeof counts !== 'object' || Array.isArray(counts)) return null;
    let total = 0;
    for (const [key, count] of Object.entries(counts)) {
      const denomination = Number(key);
      if (!cashDenominations.includes(denomination) || String(denomination) !== key || yen(count) === null) return null;
      total += denomination * count;
    }
    return yen(total);
  }

  function compareOffer(offer) {
    const amount = yen(offer.amount);
    const appliedAmount = yen(offer.appliedAmount);
    const delta = offer.evidence === true ? difference(appliedAmount, amount) : null;
    const status = delta === null ? 'unknown' : (delta === 0 ? 'matched' : 'difference');
    return { ...offer, amount, appliedAmount, status, delta };
  }

  function voucherChange(face, applied, policy) {
    if (face !== null && face < applied) return null;
    if (face === applied || policy === 'no-change' || policy === 'stored') return 0;
    return policy === 'change' && face !== null ? face - applied : null;
  }

  function expectedChange(cash, cashDue, returnFromVoucher) {
    if (cash === null || cashDue === null || returnFromVoucher === null || cash < cashDue) {
      return null;
    }
    return yen(cash - cashDue + returnFromVoucher);
  }

  function auditPayment(total, tender) {
    const cashPrinted = yen(tender.cashPrinted);
    const changePrinted = yen(tender.changePrinted);
    const cashActual = yen(tender.cashActual);
    const changeActual = yen(tender.changeActual);
    const face = yen(tender.voucherFace);
    const applied = tender.voucherApplied === undefined && face === 0 ? 0 : yen(tender.voucherApplied);
    const other = yen(tender.otherApplied);
    const nonCash = sumYen([applied, other]);
    const cashDue = yen(difference(total, nonCash));
    const returnFromVoucher = applied === null ? null : voucherChange(face, applied, tender.voucherPolicy);
    const expectedPrinted = expectedChange(cashPrinted, cashDue, returnFromVoucher);
    const expectedActual = expectedChange(cashActual, cashDue, returnFromVoucher);
    const calculatedChange = cashActual === null ? expectedPrinted : expectedActual;
    const handoffDelta = difference(changeActual, calculatedChange);
    const receiptHandoffDelta = difference(changeActual, changePrinted);
    const cashTenderDelta = difference(cashPrinted, cashActual);
    const printedChangeDelta = difference(changePrinted, expectedPrinted);
    const cash = cashActual === null ? cashPrinted : cashActual;
    const tenderBalance = difference(cash, cashDue);
    const unpaidAmount = tenderBalance === null ? null : Math.max(0, -tenderBalance);
    const invalidVoucher = face !== null && applied !== null && applied > face;
    const excessCredit = total !== null && nonCash !== null && nonCash > total;
    const checks = [cashTenderDelta, printedChangeDelta, handoffDelta, receiptHandoffDelta].filter(delta => delta !== null);

    let paymentStatus = 'unknown';
    if (invalidVoucher || excessCredit || unpaidAmount > 0 || checks.some(delta => delta !== 0)) {
      paymentStatus = 'difference';
    } else if (printedChangeDelta === 0 || handoffDelta === 0) {
      paymentStatus = 'matched';
    }

    return { calculatedChange, handoffDelta, receiptHandoffDelta, cashTenderDelta, printedChangeDelta, paymentStatus, unpaidAmount };
  }

  function remainingBudget(limit, spent, foodAmount) {
    return difference(yen(limit), sumYen([yen(spent), yen(foodAmount)]));
  }

  function audit({ subtotal, printedTotal, externalTax, discounts = [], expected = [], tender = {}, budget = {} } = {}) {
    // Each discount represents one actual adjustment. A printed summary of those same adjustments is not a second one.
    const discountTotal = sumYen(discounts.map(discount => yen(discount.amount)));
    const beforeDiscounts = sumYen([yen(subtotal), yen(externalTax)]);
    const calculatedTotal = yen(difference(beforeDiscounts, discountTotal));
    const total = yen(printedTotal);

    return {
      discountTotal,
      calculatedTotal,
      receiptDelta: difference(total, calculatedTotal),
      discounts,
      expected: expected.map(compareOffer),
      ...auditPayment(total, tender),
      budget: {
        monthRemaining: remainingBudget(budget.monthLimit, budget.monthSpent, budget.foodAmount),
        yearRemaining: remainingBudget(budget.yearLimit, budget.yearSpent, budget.foodAmount)
      }
    };
  }

  const checkout = Object.freeze({ audit, countChange, cashDenominations });
  if (typeof module === 'object' && module.exports) module.exports = checkout;
  if (typeof window === 'object') window.Checkout = checkout;
}());
