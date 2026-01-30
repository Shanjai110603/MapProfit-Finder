// ==========================================
// DUPLICATE DETECTION & MERGE
// ==========================================

/**
 * Finds potential duplicates using fuzzy matching
 * @param {Array} leads - All leads
 * @returns {Array} Groups of duplicate leads
 */
export function findDuplicates(leads) {
    const duplicateGroups = [];
    const processed = new Set();

    for (let i = 0; i < leads.length; i++) {
        if (processed.has(i)) continue;

        const group = [leads[i]];
        processed.add(i);

        for (let j = i + 1; j < leads.length; j++) {
            if (processed.has(j)) continue;

            if (areDuplicates(leads[i], leads[j])) {
                group.push(leads[j]);
                processed.add(j);
            }
        }

        if (group.length > 1) {
            duplicateGroups.push(group);
        }
    }

    return duplicateGroups;
}

/**
 * Determines if two leads are duplicates
 * @param {Object} lead1
 * @param {Object} lead2  
 * @returns {boolean}
 */
function areDuplicates(lead1, lead2) {
    // Exact match criteria
    if (lead1.email && lead2.email && lead1.email === lead2.email) return true;
    if (lead1.phone && lead2.phone && normalizePhone(lead1.phone) === normalizePhone(lead2.phone)) return true;
    if (lead1.website && lead2.website && normalizeDomain(lead1.website) === normalizeDomain(lead2.website)) return true;

    // Fuzzy name matching
    const nameSimilarity = stringSimilarity(lead1.businessName, lead2.businessName);
    if (nameSimilarity > 0.85) {
        // High name similarity + same city = duplicate
        if (lead1.city && lead2.city && lead1.city.toLowerCase() === lead2.city.toLowerCase()) {
            return true;
        }
    }

    return false;
}

/**
 * Calculates string similarity using Levenshtein distance
 * @param {string} str1
 * @param {string} str2
 * @returns {number} Similarity score 0-1
 */
function stringSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;

    const s1 = str1.toLowerCase().trim();
    const s2 = str2.toLowerCase().trim();

    if (s1 === s2) return 1;

    const distance = levenshteinDistance(s1, s2);
    const maxLength = Math.max(s1.length, s2.length);

    return 1 - (distance / maxLength);
}

function levenshteinDistance(str1, str2) {
    const matrix = [];

    for (let i = 0; i <= str2.length; i++) {
        matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
        for (let j = 1; j <= str1.length; j++) {
            if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j] + 1
                );
            }
        }
    }

    return matrix[str2.length][str1.length];
}

function normalizePhone(phone) {
    return phone.replace(/\D/g, ''); // Remove all non-digits
}

function normalizeDomain(website) {
    try {
        const url = new URL(website);
        return url.hostname.replace('www.', '').toLowerCase();
    } catch {
        return website.toLowerCase();
    }
}

/**
 * Merges duplicate leads, keeping best data from each
 * @param {Array} duplicates - Array of duplicate lead objects
 * @param {Object} preferences - User preferences for which fields to keep
 * @returns {Object} Merged lead
 */
export function mergeLeads(duplicates, preferences = {}) {
    if (duplicates.length === 0) return null;
    if (duplicates.length === 1) return duplicates[0];

    // Start with the lead with highest score
    const sorted = [...duplicates].sort((a, b) => (b.masterScore || 0) - (a.masterScore || 0));
    const merged = { ...sorted[0] };

    // Merge strategy: prefer non-empty values, highest quality data
    for (const lead of duplicates) {
        // Email: prefer validated emails
        if (!merged.email || (lead.email && lead.emailValid)) {
            merged.email = lead.email || merged.email;
        }

        // Phone: prefer validated phones
        if (!merged.phone || (lead.phone && lead.phoneValid)) {
            merged.phone = lead.phone || merged.phone;
        }

        // Website: prefer one with https
        if (!merged.website || (lead.website && lead.website.startsWith('https'))) {
            merged.website = lead.website || merged.website;
        }

        // Keep most complete tech stack
        if (lead.techStack && (!merged.techStack || lead.techStack.length > merged.techStack.length)) {
            merged.techStack = lead.techStack;
        }

        // Merge social links
        if (lead.socialLinks) {
            merged.socialLinks = { ...merged.socialLinks, ...lead.socialLinks };
        }

        // Take best score
        if (lead.masterScore > (merged.masterScore || 0)) {
            merged.masterScore = lead.masterScore;
            merged.breakdown = lead.breakdown;
        }

        // Merge smart tags
        if (lead.smartTags && lead.smartTags.length > 0) {
            merged.smartTags = [...new Set([...(merged.smartTags || []), ...lead.smartTags])];
        }
    }

    // Apply user preferences
    if (preferences.preferredId) {
        const preferred = duplicates.find(l => l.id === preferences.preferredId);
        if (preferred) {
            merged.id = preferred.id;
        }
    }

    // Mark as merged
    merged.mergedFrom = duplicates.map(l => l.id).filter(id => id !== merged.id);
    merged.mergedAt = new Date().toISOString();

    return merged;
}

/**
 * Auto-detects and flags duplicates on save
 * @param {Object} newLead - Lead being saved
 * @param {Array} existingLeads - All existing leads
 * @returns {Object|null} Duplicate lead if found
 */
export function detectDuplicateOnSave(newLead, existingLeads) {
    for (const existing of existingLeads) {
        if (areDuplicates(newLead, existing)) {
            return existing;
        }
    }
    return null;
}

// Export
window.DuplicateDetection = {
    findDuplicates,
    mergeLeads,
    detectDuplicateOnSave,
    areDuplicates
};
