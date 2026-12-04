// Integer cents and basis points. Currency is explicit; never infer a contract from research.
export type Money = {cents: bigint; currency: string};
export type VerifiedAgreement = {
  grossBasisPoints: number;
  atlasShareBasisPoints: number;
  verified: true;
  currency: string;
  reference: string;
};
function checkRate(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 10000)
    throw new Error('Invalid basis points');
}
export function calculateCommission(base: Money, agreement: VerifiedAgreement | null) {
  if (base.cents < 0n || !/^[A-Z]{3}$/.test(base.currency))
    throw new Error('Invalid commission base');
  if (agreement === null) return {gross: null, net: null, reason: 'agreement_unverified' as const};
  if (
    agreement.verified !== true ||
    !agreement.reference.trim() ||
    base.currency !== agreement.currency
  )
    throw new Error('Agreement not applicable');
  checkRate(agreement.grossBasisPoints);
  checkRate(agreement.atlasShareBasisPoints);
  // Round each displayed amount half-up from its exact rational calculation.
  const gross = (base.cents * BigInt(agreement.grossBasisPoints) + 5000n) / 10000n;
  const net =
    (base.cents * BigInt(agreement.grossBasisPoints) * BigInt(agreement.atlasShareBasisPoints) +
      50000000n) /
    100000000n;
  return {
    gross: {cents: gross, currency: base.currency},
    net: {cents: net, currency: base.currency},
    reason: null,
  };
}
