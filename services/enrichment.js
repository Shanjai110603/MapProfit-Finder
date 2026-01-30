// ==========================================
// AUTO-ENRICHMENT SERVICE
// ==========================================

/**
 * Guesses email addresses based on common patterns
 * @param {Object} lead - Lead object with businessName, website
 * @returns {Array} Array of guessed emails with confidence scores
 */
export function guessEmailAddresses(lead) {
    if (!lead.website || !lead.businessName) return [];

    const domain = extractDomain(lead.website);
    if (!domain) return [];

    const firstName = extractFirstName(lead.businessName);
    const lastName = extractLastName(lead.businessName);
    const companyName = extractCompanyName(lead.businessName);

    const patterns = [];

    // Common email patterns with confidence scores
    if (firstName && lastName) {
        patterns.push({ email: `${firstName}.${lastName}@${domain}`, confidence: 0.8, pattern: 'firstname.lastname' });
        patterns.push({ email: `${firstName}@${domain}`, confidence: 0.7, pattern: 'firstname' });
        patterns.push({ email: `${firstName[0]}${lastName}@${domain}`, confidence: 0.6, pattern: 'flastname' });
        patterns.push({ email: `${lastName}.${firstName}@${domain}`, confidence: 0.5, pattern: 'lastname.firstname' });
    }

    // Generic business emails
    patterns.push({ email: `info@${domain}`, confidence: 0.5, pattern: 'info' });
    patterns.push({ email: `contact@${domain}`, confidence: 0.5, pattern: 'contact' });
    patterns.push({ email: `hello@${domain}`, confidence: 0.4, pattern: 'hello' });
    patterns.push({ email: `admin@${domain}`, confidence: 0.3, pattern: 'admin' });

    return patterns;
}

/**
 * Extracts social media links from website HTML
 * @param {string} html - Website HTML content
 * @returns {Object} Object with social platform URLs
 */
export function extractSocialLinks(html) {
    if (!html) return {};

    const social = {
        facebook: extractSocialPlatform(html, ['facebook.com', 'fb.com'], 'Facebook'),
        twitter: extractSocialPlatform(html, ['twitter.com', 'x.com'], 'Twitter'),
        linkedin: extractSocialPlatform(html, ['linkedin.com'], 'LinkedIn'),
        instagram: extractSocialPlatform(html, ['instagram.com'], 'Instagram'),
        youtube: extractSocialPlatform(html, ['youtube.com'], 'YouTube')
    };

    return Object.fromEntries(Object.entries(social).filter(([k, v]) => v !== null));
}

function extractSocialPlatform(html, domains, platform) {
    for (const domain of domains) {
        const regex = new RegExp(`https?://(?:www\\.)?${domain.replace('.', '\\.')}/[^\\s"'<>]+`, 'gi');
        const matches = html.match(regex);
        if (matches && matches.length > 0) {
            return matches[0];
        }
    }
    return null;
}

/**
 * Enriches a lead with guessed data
 * @param {Object} lead - Original lead object
 * @returns {Object} Enriched lead with additional fields
 */
export async function enrichLead(lead) {
    const enriched = { ...lead };

    // 1. Email guessing
    if (!lead.email && lead.website && lead.businessName) {
        const guessedEmails = guessEmailAddresses(lead);
        enriched.guessedEmails = guessedEmails.slice(0, 3); // Top 3
        enriched.bestGuessEmail = guessedEmails[0]?.email || null;
    }

    // 2. Social link extraction (requires fetching website)
    if (lead.website && !lead.socialLinks) {
        try {
            const response = await fetch(lead.website, { mode: 'no-cors' });
            // Note: no-cors won't give us the body, but we can try with a content script
            // For now, we'll mark it for future enrichment
            enriched.socialEnrichmentPending = true;
        } catch (error) {
            console.log('Social enrichment failed:', error);
        }
    }

    // 3. Name parsing improvements
    if (lead.businessName && !lead.parsedName) {
        enriched.parsedName = {
            firstName: extractFirstName(lead.businessName),
            lastName: extractLastName(lead.businessName),
            companyName: extractCompanyName(lead.businessName)
        };
    }

    return enriched;
}

// Helper functions
function extractDomain(website) {
    try {
        const url = new URL(website);
        return url.hostname.replace('www.', '');
    } catch {
        return null;
    }
}

function extractFirstName(businessName) {
    if (!businessName) return '';

    // Common patterns: "Dr. John Smith", "John Smith DDS", "Smith Family Dentistry"
    const words = businessName.split(' ').filter(w => w.length > 0);

    // Skip titles
    const titles = ['dr', 'dr.', 'dds', 'md', 'esq', 'jr', 'sr', 'llc', 'inc'];
    let firstName = words[0];

    if (titles.includes(firstName.toLowerCase()) && words.length > 1) {
        firstName = words[1];
    }

    return firstName.toLowerCase();
}

function extractLastName(businessName) {
    if (!businessName) return '';

    const words = businessName.split(' ').filter(w => w.length > 0);

    // Try to find second name (assuming First Last pattern)
    if (words.length >= 2) {
        const secondWord = words[1];
        const titles = ['dds', 'md', 'esq', 'llc', 'inc', 'pllc', 'law', 'firm', 'group', 'dentistry'];

        if (!titles.includes(secondWord.toLowerCase())) {
            return secondWord.toLowerCase();
        }
    }

    return '';
}

function extractCompanyName(businessName) {
    // Remove common legal suffixes and titles
    let cleaned = businessName;
    const suffixes = ['LLC', 'L.L.C.', 'Inc', 'Inc.', 'Ltd', 'Ltd.', 'DDS', 'MD', 'Esq'];

    suffixes.forEach(suffix => {
        const regex = new RegExp(`\\s*,?\\s*${suffix}\\s*$`, 'gi');
        cleaned = cleaned.replace(regex, '');
    });

    return cleaned.trim();
}

// Background enrichment queue
let enrichmentQueue = [];

export function queueLeadForEnrichment(leadId) {
    if (!enrichmentQueue.includes(leadId)) {
        enrichmentQueue.push(leadId);
    }
}

export async function processEnrichmentQueue() {
    if (enrichmentQueue.length === 0) return;

    const leadId = enrichmentQueue.shift();
    const leads = await window.db.getAllLeads();
    const lead = leads.find(l => l.id === leadId);

    if (lead) {
        const enriched = await enrichLead(lead);
        await window.db.addLead(enriched);
    }

    // Process next after delay
    if (enrichmentQueue.length > 0) {
        setTimeout(processEnrichmentQueue, 2000); // 2 second delay
    }
}

// Export
window.AutoEnrichment = {
    guessEmailAddresses,
    extractSocialLinks,
    enrichLead,
    queueLeadForEnrichment,
    processEnrichmentQueue
};
