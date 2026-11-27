// Server-side fee calculation. Grace minutes are deducted from elapsed time; first hour flat,
// then each additional STARTED hour; minimum charge; daily cap per started 24h block.
function calculateFee(plan, entry, exit) {
  const elapsed = Math.max(0, Math.ceil((new Date(exit) - new Date(entry)) / 60000));
  const billable = Math.max(0, elapsed - (plan.graceMinutes || 0));
  const hours = Math.ceil(billable / 60);
  const breakdown = []; let fee = 0;
  if (hours > 0) {
    fee = plan.firstHourRate; breakdown.push({ label: 'First hour', amount: plan.firstHourRate });
    if (hours > 1) {
      const extra = (hours - 1) * plan.extraHourRate; fee += extra;
      breakdown.push({ label: `${hours - 1} additional started hour(s) x Rs.${plan.extraHourRate}`, amount: extra });
    }
    if (plan.minCharge && fee < plan.minCharge) { breakdown.push({ label: 'Minimum charge adjustment', amount: plan.minCharge - fee }); fee = plan.minCharge; }
    const cap = plan.dailyCap ? plan.dailyCap * Math.ceil(elapsed / 1440) : 0;
    if (cap && fee > cap) { breakdown.push({ label: 'Daily cap adjustment', amount: cap - fee }); fee = cap; }
  } else breakdown.push({ label: 'Within grace period', amount: 0 });
  return { durationMinutes: elapsed, billableMinutes: billable, finalFee: fee, breakdown };
}
module.exports = { calculateFee };
