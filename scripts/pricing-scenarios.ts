import { creditPacks, modelCredits, modelProviderCost, monthlyEgpPerUsd, netRevenue, plans, scenarios, worstCaseCost } from "../lib/pricing";

const usd = (value: number) => `$${value.toFixed(2)}`;
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

console.log("Filuma pricing scenarios (one credit = $0.01 listed value)\n");
console.log("plan      usd    egp   credits  net after fees  worst cost  margin");
for (const plan of plans) {
  const net = netRevenue(plan.usd);
  const cost = worstCaseCost(plan.id);
  console.log(
    `${plan.id.padEnd(9)} ${usd(plan.usd).padStart(6)} ${String(plan.egp).padStart(6)} ${String(plan.credits).padStart(8)} ${usd(net).padStart(15)} ${usd(cost).padStart(11)} ${plan.usd ? pct((net - cost) / net).padStart(7) : "      -"}`,
  );
}

console.log("\nper-plan output capacity (current connected models)");
for (const plan of plans.filter((item) => item.credits > 0)) {
  const images = Math.floor(plan.credits / modelCredits["flux-schnell"]);
  const clips = Math.floor(plan.credits / modelCredits["wan-22"]);
  console.log(`${plan.id.padEnd(9)} ${String(images).padStart(5)} FLUX images   ${String(clips).padStart(3)} × 5s Wan clips`);
}

const worstCostPerCredit = Math.max(...Object.keys(modelCredits).map((id) => modelProviderCost[id as keyof typeof modelProviderCost] / modelCredits[id as keyof typeof modelCredits]));

console.log("\ncredit pack value (worst-case mix at $" + worstCostPerCredit.toFixed(5) + " cost/credit)");
for (const pack of creditPacks) {
  const perCredit = pack.usd / pack.credits;
  const margin = (pack.usd - pack.credits * worstCostPerCredit) / pack.usd;
  console.log(`${String(pack.credits).padStart(6)} credits ${usd(pack.usd).padStart(7)}  ${usd(perCredit).padStart(8)}/credit  ${pct(margin)} worst-case margin`);
}

console.log("\nEGP is a regional target, not a conversion:");
for (const item of monthlyEgpPerUsd()) {
  console.log(`${item.plan.padEnd(9)} ${item.rate.toFixed(0)} EGP per USD of list price`);
}

console.log("\nscenario margins:", scenarios().map((item) => `${item.plan} ${pct(item.margin)}`).join(" · "));
