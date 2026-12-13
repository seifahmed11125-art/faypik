import {
  creditPacks, modelCredits, modelProviderCost, planMargin, plans, scenarios, monthlyEgpPerUsd,
  netContribution, netRevenue, worstCaseCost, worstCostPerCredit, planningEgpPerUsd,
} from "../lib/pricing";

const usd = (value: number) => `$${value.toFixed(2)}`;
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

console.log("Filuma pricing — one credit = $0.01 listed value; planning EGP/USD =", planningEgpPerUsd);
console.log(`Worst provider cost per credit used in stress tests: $${worstCostPerCredit}\n`);

console.log("PLAN MARGINS AFTER PAYMENT FEES, INFRASTRUCTURE AND FULL CREDIT USE");
console.log("plan      usd   egp    gross$   net$   worst$   margin$  marginEGP");
for (const plan of plans) {
  if (plan.usd === 0) {
    console.log(`${plan.id.padEnd(9)} ${"0".padStart(4)} ${"0".padStart(5)}        -       -        -         -          -`);
    continue;
  }
  const usdMargin = planMargin(plan.id, "USD");
  const egpMargin = planMargin(plan.id, "EGP");
  console.log(
    `${plan.id.padEnd(9)} ${String(plan.usd).padStart(4)} ${String(plan.egp).padStart(5)} ${usd(usdMargin.revenue).padStart(9)} ${usd(usdMargin.net).padStart(6)} ${usd(usdMargin.cost).padStart(8)} ${pct(usdMargin.margin).padStart(8)} ${pct(egpMargin.margin).padStart(10)}`,
  );
}

console.log("\nPER-MODEL GROSS MARGIN AT THE PUBLISHED CREDIT PRICE");
for (const id of Object.keys(modelCredits) as (keyof typeof modelCredits)[]) {
  const revenue = modelCredits[id] * 0.01;
  const cost = modelProviderCost[id];
  console.log(`${id.padEnd(13)} ${String(modelCredits[id]).padStart(4)} credits  ${usd(revenue).padStart(6)} revenue  ${usd(cost).padStart(7)} cost  ${pct((revenue - cost) / revenue).padStart(7)}`);
}

console.log("\nOUTPUT CAPACITY PER PLAN ON CONNECTED MODELS");
for (const plan of plans.filter((item) => item.credits > 0)) {
  const parts = (Object.keys(modelCredits) as (keyof typeof modelCredits)[]).map((id) => `${Math.floor(plan.credits / modelCredits[id])}× ${id}`);
  console.log(`${plan.id.padEnd(9)} ${plan.credits.toLocaleString("en-US").padStart(7)} credits → ${parts.join(" · ")}`);
}

console.log("\nCREDIT PACKS");
for (const pack of creditPacks) {
  const revenue = pack.usd;
  const net = netContribution(revenue);
  const cost = pack.credits * worstCostPerCredit;
  console.log(`${String(pack.credits).padStart(6)} credits ${usd(revenue).padStart(7)}  net ${usd(net).padStart(6)}  worst ${usd(cost).padStart(6)}  margin ${pct((net - cost) / net)}`);
}

console.log("\nEGP REGIONAL TARGET (per USD of list price)");
for (const item of monthlyEgpPerUsd()) console.log(`${item.plan.padEnd(9)} ${item.rate.toFixed(1)} EGP/USD`);

const cheapest = plans.filter((item) => item.usd > 0).sort((a, b) => a.usd - b.usd)[0];
console.log(`\nLowest paid plan: ${cheapest.id} ${usd(cheapest.usd)} / ${cheapest.egp} EGP, ${cheapest.credits} credits, margin ${pct(planMargin(cheapest.id, "USD").margin)} (USD) / ${pct(planMargin(cheapest.id, "EGP").margin)} (EGP).`);

console.log("\nALL SCENARIOS:", scenarios().map((item) => `${item.plan}/${item.currency} ${pct(item.margin)}`).join(" · "));
console.log(`Revenue helper check: $19 net of fees = ${usd(netRevenue(19))}`);

// ---- Stress scenarios requested by the owner ---------------------------------
console.log("\nSTRESS: provider prices +30% (all plans, USD)");
for (const plan of plans.filter((item) => item.usd > 0)) {
  const net = netContribution(plan.usd);
  const stressed = worstCaseCost(plan.id) * 1.3;
  console.log(`${plan.id.padEnd(9)} cost ${usd(stressed).padStart(6)}  margin ${pct((net - stressed) / net)}`);
}

console.log("\nSTRESS: EGP devalues to 60 per USD");
for (const plan of plans.filter((item) => item.usd > 0)) {
  const net = netContribution(plan.egp / 60);
  const cost = worstCaseCost(plan.id);
  console.log(`${plan.id.padEnd(9)} net ${usd(net).padStart(6)}  margin ${pct((net - cost) / net)}`);
}

console.log("\nSTRESS: subscribers needed to cover $100/month fixed infrastructure");
for (const plan of plans.filter((item) => item.usd > 0)) {
  const contribution = netContribution(plan.usd) - worstCaseCost(plan.id);
  console.log(`${plan.id.padEnd(9)} ${usd(contribution)} per subscriber → ${Math.ceil(100 / contribution)} subscribers`);
}