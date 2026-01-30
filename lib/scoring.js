/**
 * SCORING SYSTEM (IMPLEMENT EXACTLY)
 * 
 * MasterScore = ProfitScore + DecisionMakerSignal + UpgradeEaseScore + UrgencySignal + AsyncCompatibility + PriceElasticity - RiskPenalty
 * Action Rule: Score >= 85 -> KEEP, else REMOVE
 */

const SCORING = {
  // ProfitScore Components
  PROFIT_TIER_1: 30, // Coach / Consultant / SaaS / Agency
  PROFIT_TIER_2: 0,  // Others (Neutral if not rejected)

  LOC_TIER_1: 20,    // Target city (India Tier-1 or International)
  LOC_TIER_3: -20,   // Tier-3 city

  WEB_MISSING: 15,
  WEB_ENGLISH: 10,
  REVIEWS_HIGH: 10,  // >= 20
  WHATSAPP_PRESENT: 5,

  // Negative Profit Scores
  REJECT_RETAIL: -30,
  REJECT_PHONE_ONLY: -15,

  // Additional Signals
  DECISION_MAKER: 15, // Founder name detected
  GENERIC_EMAIL: -10, // info@, contact@

  UPGRADE_EASE_NO_SITE: 15,
  UPGRADE_EASE_OLD: 10, // http only or old copyright

  URGENCY_NEW: 10,      // "New" label or recent reviews

  ASYNC_EU_UK_SG: 10,
  ASYNC_AU: 5,

  PRICE_ELASTICITY: 15, // High ticket keywords

  RISK_PENALTY: 20      // Cheap language / Call requests
};

const KEYWORDS = {
  TIER_1_ROLES: ['coach', 'consultant', 'saas', 'startup', 'founder', 'marketing', 'agency', 'digital', 'doctor', 'architect', 'lawyer', 'legal', 'professional'],
  REJECT_ROLES: ['retail', 'shop', 'store', 'salon', 'beauty', 'parlour', 'grocery', 'kirana', 'restaurant', 'hotel', 'cafe', 'student', 'training', 'course', 'school', 'college', 'academy', 'tuition'],

  TIER_1_CITIES: [
    'bangalore', 'bengaluru', 'hyderabad', 'pune', 'chennai', 'mumbai', // India Selective
    'san francisco', 'new york', 'london', 'toronto', 'sydney', 'berlin', 'amsterdam', 'singapore' // International
  ],

  HIGH_TICKET_INDICATORS: ['premium', 'exclusive', 'boutique', 'comprehensive', 'strategic', 'enterprise'],
  RISK_INDICATORS: ['cheap', 'affordable', 'lowest price', 'call now', 'walk-in'],

  GENERIC_EMAILS: ['info', 'contact', 'support', 'hello', 'sales', 'enquiry']
};

/**
 * Calculates the MasterScore for a given lead.
 * @param {Object} lead - The lead object containing detected fields.
 * @returns {Object} { score: number, verdict: 'KEEP' | 'DELETE', breakdown: Object }
 */
function calculateMasterScore(lead) {
  let score = 0;
  let breakdown = {};

  const lowerName = (lead.businessName || '').toLowerCase();
  const lowerCat = (lead.category || '').toLowerCase();
  const lowerCity = (lead.city || '').toLowerCase();
  const lowerAddress = (lead.address || '').toLowerCase();

  // --- 1. PRE-FILTER (AUTO REJECT) ---
  const isRejectedType = KEYWORDS.REJECT_ROLES.some(role => lowerCat.includes(role) || lowerName.includes(role));
  if (isRejectedType) {
    return { score: -100, verdict: 'DELETE', breakdown: { rejected: true } };
  }

  // --- 2. PROFIT SCORE ---

  // Role
  const isTier1Role = KEYWORDS.TIER_1_ROLES.some(role => lowerCat.includes(role) || lowerName.includes(role));
  if (isTier1Role) {
    score += SCORING.PROFIT_TIER_1;
    breakdown.role = SCORING.PROFIT_TIER_1;
  }

  // Location - USER REQUESTED TO REMOVE LOCATION FILTER
  // effectively treating ALL locations as valid target markets
  score += SCORING.LOC_TIER_1;
  breakdown.location = SCORING.LOC_TIER_1;

  /* 
  // Old Strict Logic
  const isTier1City = KEYWORDS.TIER_1_CITIES.some(city => lowerCity.includes(city) || lowerAddress.includes(city));
  if (isTier1City) {
    score += SCORING.LOC_TIER_1;
    breakdown.location = SCORING.LOC_TIER_1;
  } else {
    score += SCORING.LOC_TIER_3;
    breakdown.location = SCORING.LOC_TIER_3;
  }
  */

  // Website Status
  if (!lead.website) {
    score += SCORING.WEB_MISSING;
    breakdown.website = SCORING.WEB_MISSING;
    // UpgradeEase No Site
    score += SCORING.UPGRADE_EASE_NO_SITE;
    breakdown.upgradeEase = (breakdown.upgradeEase || 0) + SCORING.UPGRADE_EASE_NO_SITE;
  } else {
    // Basic check for upgraded ease (Protocol check)
    if (lead.website.startsWith('http:')) {
      score += SCORING.UPGRADE_EASE_OLD;
      breakdown.upgradeEase = (breakdown.upgradeEase || 0) + SCORING.UPGRADE_EASE_OLD;
    }
    // We assume english website if present for now (can't scrape site content yet without explicit action)
    score += SCORING.WEB_ENGLISH;
    breakdown.website = SCORING.WEB_ENGLISH;
  }

  // Reviews
  const reviews = parseInt(lead.reviewsCount || '0', 10);
  if (reviews >= 20) {
    score += SCORING.REVIEWS_HIGH;
    breakdown.reviews = SCORING.REVIEWS_HIGH;
  }

  // WhatsApp
  if (lead.phone && (lead.phone.startsWith('+91') || lead.phone.length > 8)) {
    // Loose heuristic for potential WA availability
    score += SCORING.WHATSAPP_PRESENT;
    breakdown.whatsapp = SCORING.WHATSAPP_PRESENT;
  } else if (!lead.email && !lead.website) {
    // Phone only (bad)
    score += SCORING.REJECT_PHONE_ONLY;
    breakdown.phoneOnly = SCORING.REJECT_PHONE_ONLY;
  }

  // --- 3. ADDITIONAL SIGNALS ---

  // Decision Maker
  // Simple heuristic: Email doesn't start with generic
  if (lead.email) {
    const emailPrefix = lead.email.split('@')[0];
    const isGeneric = KEYWORDS.GENERIC_EMAILS.some(g => emailPrefix.includes(g));
    if (isGeneric) {
      score += SCORING.GENERIC_EMAIL;
      breakdown.decisionMaker = SCORING.GENERIC_EMAIL;
    } else {
      score += SCORING.DECISION_MAKER;
      breakdown.decisionMaker = SCORING.DECISION_MAKER;
    }
  }

  // Async Compatibility (Region based)
  if (lowerAddress.includes('uk') || lowerAddress.includes('london') || lowerAddress.includes('berlin') || lowerAddress.includes('netherlands') || lowerAddress.includes('singapore')) {
    score += SCORING.ASYNC_EU_UK_SG;
    breakdown.async = SCORING.ASYNC_EU_UK_SG;
  } else if (lowerAddress.includes('australia') || lowerAddress.includes('sydney')) {
    score += SCORING.ASYNC_AU;
    breakdown.async = SCORING.ASYNC_AU;
  }

  // Price Elasticity & Risk
  // (Hard to detect from maps list view alone, but using category/name hints)
  if (KEYWORDS.HIGH_TICKET_INDICATORS.some(k => lowerName.includes(k))) {
    score += SCORING.PRICE_ELASTICITY;
    breakdown.price = SCORING.PRICE_ELASTICITY;
  }

  if (KEYWORDS.RISK_INDICATORS.some(k => lowerName.includes(k))) {
    score -= SCORING.RISK_PENALTY;
    breakdown.risk = -SCORING.RISK_PENALTY;
  }


  return {
    score,
    // INCLUSIONARY LOGIC (User Request)
    // We KEEP everything that isn't explicitly rejected (e.g. retail).
    // The score is now used for sorting "High Quality" vs "Low Quality" in the UI,
    // rather than hiding data from the user.
    verdict: 'KEEP',
    breakdown
  };
}

// Export for module systems (Background/Popup) or Global for Content Scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calculateMasterScore, KEYWORDS };
} else {
  // Browser context (Content Script)
  window.ScoringSystem = { calculateMasterScore, KEYWORDS };
}
