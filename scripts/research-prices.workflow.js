// Claude Code Workflow script — refreshes the price dataset.
//
// This is NOT run by node. To refresh prices, open Claude Code in this repo
// and ask:
//
//   "Run the workflow in scripts/research-prices.workflow.js (pass current
//    USD FX rates as args.fx, e.g. from https://open.er-api.com/v6/latest/USD),
//    then rebuild the dataset with: npm run dataset <result.json> <YYYY-MM-DD>"
//
// It fans out one research agent per service (web search), then adversarially
// verifies the 6 cheapest markets of each before anything ships.

export const meta = {
  name: 'subscription-price-research',
  description: 'Compile real per-country prices for 7 subscription services, then adversarially verify the cheapest markets',
  whenToUse: 'Building or refreshing the curated price dataset for the subscription arbitrage app',
  phases: [
    { title: 'Research', detail: 'one agent per service compiles a per-country price table from the web', model: 'opus' },
    { title: 'Verify', detail: 'independent adversarial price checks on the 6 cheapest markets per service', model: 'opus' },
  ],
}

const parsedArgs = typeof args === 'string' ? JSON.parse(args) : args
const fx = parsedArgs.fx

const SERVICES = [
  { key: 'youtube', name: 'YouTube Premium', plan: 'Individual plan, monthly' },
  { key: 'canva', name: 'Canva Pro', plan: 'Individual (1 person), monthly' },
  { key: 'adobe', name: 'Adobe Creative Cloud', plan: 'All Apps, individual, annual plan billed monthly' },
  { key: 'chatgpt', name: 'ChatGPT Plus', plan: 'Plus, individual, monthly' },
  { key: 'microsoft365', name: 'Microsoft 365', plan: 'Personal (1 person), monthly (or annual if monthly not sold)' },
  { key: 'linkedin', name: 'LinkedIn Premium', plan: 'Premium Career, monthly' },
  { key: 'duolingo', name: 'Duolingo Super', plan: 'Super Duolingo, individual (use annual price with period "year" if that is the standard offer)' },
]

const COUNTRY_LIST = 'US, CA, MX, BR, AR, CL, CO, PE, GB, IE, FR, DE, ES, IT, PT, NL, BE, SE, NO, DK, FI, CH, AT, PL, CZ, HU, RO, GR, UA, TR, RS, IN, PK, BD, LK, NP, ID, PH, VN, TH, MY, SG, JP, KR, TW, HK, AU, NZ, ZA, NG, EG, KE, GH, MA, SA, AE, IL, QA, KZ'

const PRICE_SCHEMA = {
  type: 'object',
  required: ['service', 'plan', 'countries'],
  properties: {
    service: { type: 'string' },
    plan: { type: 'string', description: 'exact canonical plan researched' },
    countries: {
      type: 'array',
      items: {
        type: 'object',
        required: ['country', 'iso2', 'currency', 'price_local', 'period', 'confidence'],
        properties: {
          country: { type: 'string', description: 'English country name' },
          iso2: { type: 'string', description: 'uppercase ISO 3166-1 alpha-2' },
          currency: { type: 'string', description: 'uppercase ISO 4217 code the provider actually bills in for that country' },
          price_local: { type: 'number', description: 'numeric recurring price in that currency, as displayed to consumers (VAT-inclusive if that is how it is shown)' },
          period: { type: 'string', enum: ['month', 'year'] },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          source: { type: 'string', description: 'short note of where the price came from (domain or description)' },
          notes: { type: 'string', description: 'optional gotchas: payment-method restrictions, plan naming differences, promo vs standard' },
        },
      },
    },
  },
}

const VERDICT_SCHEMA = {
  type: 'object',
  required: ['verdict'],
  properties: {
    verdict: { type: 'string', enum: ['confirmed', 'wrong_price', 'not_available', 'unverified'] },
    corrected_price: { type: 'number', description: 'only when verdict is wrong_price: the correct numeric price' },
    corrected_currency: { type: 'string', description: 'only when the billing currency was also wrong' },
    corrected_period: { type: 'string', enum: ['month', 'year'] },
    note: { type: 'string', description: 'one-line evidence summary with source' },
  },
}

function researchPrompt(s) {
  return `You are a pricing researcher compiling REAL, CURRENT (as of July 2026) subscription prices per country for:

SERVICE: ${s.name}
CANONICAL PLAN: ${s.plan}

Use WebSearch and WebFetch extensively (load their schemas via ToolSearch if needed). Consult official regional pricing pages first, then reputable recent aggregators, VPN-pricing comparison articles from 2025-2026, and recent community reports (e.g. Reddit) to cross-check.

RULES:
- Only the canonical plan above. Individual/personal tier, not family/team/student, no promo or first-month intro pricing.
- price_local = the numeric recurring price in the currency the provider actually bills in that country (some providers bill USD in smaller markets - then currency is USD).
- Prefer monthly price with period "month". If the service only sells annual in a market (or annual is the standard quoted offer, e.g. Duolingo), give the annual price with period "year".
- Report prices as displayed to consumers in that market (VAT-inclusive where that is the norm; note in "notes" if a price is pre-tax).
- confidence: high = official page or multiple agreeing recent sources; medium = single decent source; low = older or conflicting sources.

COVERAGE: from this canonical list, include every country where the service is sold directly and you can find a credible price - aim for 30+, minimum 25:
${COUNTRY_LIST}
You MUST attempt and include (if the service is sold there): IN, TR, AR, BR, NG, PK, EG, ID, PH, VN, UA, and the baselines US, GB, DE, JP, AU. Known ultra-cheap markets for this service that are NOT on the list may be added too.
If the service is genuinely not sold in one of the must-attempt countries, simply omit it.

Your final output is consumed by a program via the structured schema - return only the data.`
}

function verifyPrompt(s, c) {
  const per = c.period === 'year' ? 'per YEAR' : 'per month'
  return `Adversarial fact-check. Do NOT trust the claim; verify independently with fresh WebSearch/WebFetch queries (load schemas via ToolSearch if needed).

CLAIM: ${s.name} (${s.plan}) costs ${c.price_local} ${c.currency} ${per} in ${c.country} (${c.iso2}) as of July 2026.

Search for the current official local price (official pricing page via that country's storefront, recent 2025-2026 articles, community reports). Judge:
- confirmed: price is right within ~5% or minor rounding/VAT display difference
- wrong_price: clearly different -> provide corrected_price (and corrected_currency / corrected_period if those were wrong too)
- not_available: the service does not sell this plan in that country
- unverified: could not find credible evidence either way
Include a one-line evidence note with your best source.`
}

log(`Researching ${SERVICES.length} services across ~60 candidate countries`)

const results = await pipeline(
  SERVICES,
  s => agent(researchPrompt(s), { label: `research:${s.key}`, phase: 'Research', schema: PRICE_SCHEMA, model: 'opus', effort: 'high' }),
  async (data, s) => {
    if (!data || !Array.isArray(data.countries) || data.countries.length === 0) {
      log(`${s.name}: research returned no countries - skipping`)
      return null
    }
    const usdMonthly = c => {
      const rate = fx[c.currency]
      if (typeof c.price_local !== 'number' || !rate) return Infinity
      const monthly = c.period === 'year' ? c.price_local / 12 : c.price_local
      return monthly / rate
    }
    const sorted = [...data.countries].filter(c => usdMonthly(c) !== Infinity).sort((a, b) => usdMonthly(a) - usdMonthly(b))
    const toVerify = sorted.slice(0, 6)
    log(`${s.name}: ${data.countries.length} countries found; verifying cheapest ${toVerify.length} (${toVerify.map(c => c.iso2).join(', ')})`)
    const verdicts = await parallel(toVerify.map(c => () =>
      agent(verifyPrompt(s, c), { label: `verify:${s.key}:${c.iso2}`, phase: 'Verify', schema: VERDICT_SCHEMA, model: 'opus', effort: 'medium' })
        .then(v => ({ iso2: c.iso2, claimed_price: c.price_local, claimed_currency: c.currency, claimed_period: c.period, ...v }))
    ))
    return { key: s.key, name: s.name, plan: data.plan, countries: data.countries, verdicts: verdicts.filter(Boolean) }
  }
)

const ok = results.filter(Boolean)
log(`Done: ${ok.length}/${SERVICES.length} services compiled`)
return ok