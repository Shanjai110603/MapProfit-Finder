// ==========================================
// DATA VALIDATION & CLEANING UTILITIES
// ==========================================

/**
 * Validates and cleans email addresses
 * @param {string} email - Raw email string
 * @returns {Object} { isValid: boolean, cleaned: string, domain: string }
 */
export function validateEmail(email) {
    if (!email || typeof email !== 'string') {
        return { isValid: false, cleaned: '', domain: '' };
    }

    // Clean whitespace and convert to lowercase
    const cleaned = email.trim().toLowerCase();

    // RFC 5322 compliant regex (simplified)
    const emailRegex = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

    const isValid = emailRegex.test(cleaned);
    const domain = isValid ? cleaned.split('@')[1] : '';

    // Check for disposable/invalid domains
    const invalidDomains = ['example.com', 'test.com', 'localhost', 'invalid.com'];
    const isDomainValid = !invalidDomains.includes(domain);

    return {
        isValid: isValid && isDomainValid,
        cleaned: isValid ? cleaned : '',
        domain: domain
    };
}

/**
 * Normalizes phone numbers to E.164 format
 * @param {string} phone - Raw phone number
 * @param {string} defaultCountryCode - Default country code (e.g., '+1' for US)
 * @returns {Object} { isValid: boolean, formatted: string, e164: string }
 */
export function normalizePhone(phone, defaultCountryCode = '+1') {
    if (!phone || typeof phone !== 'string') {
        return { isValid: false, formatted: '', e164: '' };
    }

    // Remove all non-digit characters except + at start
    let cleaned = phone.replace(/[^\d+]/g, '');

    // If doesn't start with +, add default country code
    if (!cleaned.startsWith('+')) {
        // Remove leading 0 or 1 if present (common in US/international)
        if (cleaned.startsWith('0')) cleaned = cleaned.slice(1);
        if (cleaned.startsWith('1') && cleaned.length === 11) cleaned = cleaned.slice(1);

        cleaned = defaultCountryCode + cleaned;
    }

    // E.164 validation: + followed by 1-15 digits
    const e164Regex = /^\+[1-9]\d{1,14}$/;
    const isValid = e164Regex.test(cleaned);

    // Format for display (US example: +1 212-555-0123)
    let formatted = cleaned;
    if (isValid && cleaned.startsWith('+1') && cleaned.length === 12) {
        // US format
        formatted = `${cleaned.slice(0, 2)} ${cleaned.slice(2, 5)}-${cleaned.slice(5, 8)}-${cleaned.slice(8)}`;
    } else if (isValid) {
        // International: +XX XXX XXX XXXX
        const code = cleaned.slice(0, cleaned.length > 12 ? 3 : 2);
        const rest = cleaned.slice(code.length);
        formatted = `${code} ${rest.match(/.{1,3}/g)?.join(' ') || rest}`;
    }

    return {
        isValid,
        formatted: isValid ? formatted : phone,
        e164: isValid ? cleaned : ''
    };
}

/**
 * Cleans business names (remove emojis, legal suffixes, etc.)
 * @param {string} name - Raw business name
 * @returns {string} Cleaned name
 */
export function cleanBusinessName(name) {
    if (!name || typeof name !== 'string') return '';

    let cleaned = name;

    // Remove emojis (Unicode ranges)
    cleaned = cleaned.replace(/[\u{1F600}-\u{1F64F}]/gu, ''); // Emoticons
    cleaned = cleaned.replace(/[\u{1F300}-\u{1F5FF}]/gu, ''); // Symbols & Pictographs
    cleaned = cleaned.replace(/[\u{1F680}-\u{1F6FF}]/gu, ''); // Transport & Map
    cleaned = cleaned.replace(/[\u{1F1E0}-\u{1F1FF}]/gu, ''); // Flags
    cleaned = cleaned.replace(/[\u{2600}-\u{26FF}]/gu, '');   // Misc symbols
    cleaned = cleaned.replace(/[\u{2700}-\u{27BF}]/gu, '');   // Dingbats

    // Remove common legal suffixes (case insensitive)
    const legalSuffixes = [
        'LLC', 'L.L.C.', 'Inc', 'Inc.', 'Incorporated',
        'Ltd', 'Ltd.', 'Limited', 'LLP', 'L.L.P.',
        'Corp', 'Corp.', 'Corporation', 'Co', 'Co.',
        'PLC', 'P.L.C.', 'GmbH', 'AG', 'SA', 'SRL'
    ];

    legalSuffixes.forEach(suffix => {
        const regex = new RegExp(`\\s*,?\\s*${suffix}\\s*$`, 'gi');
        cleaned = cleaned.replace(regex, '');
    });

    // Fix ALL CAPS names (keep if it's likely an acronym)
    if (cleaned === cleaned.toUpperCase() && cleaned.length > 4) {
        // Title case
        cleaned = cleaned.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    }

    // Remove extra whitespace
    cleaned = cleaned.replace(/\s+/g, ' ').trim();

    return cleaned;
}

/**
 * Validates and cleans a full lead object
 * @param {Object} lead - Raw lead data
 * @returns {Object} Cleaned lead with validation flags
 */
export function validateLead(lead) {
    const validated = { ...lead };

    // Clean business name
    if (lead.businessName) {
        validated.businessName = cleanBusinessName(lead.businessName);
    }

    // Validate email
    if (lead.email) {
        const emailResult = validateEmail(lead.email);
        validated.email = emailResult.cleaned;
        validated.emailValid = emailResult.isValid;
        validated.emailDomain = emailResult.domain;
    }

    // Normalize phone
    if (lead.phone) {
        const phoneResult = normalizePhone(lead.phone);
        validated.phone = phoneResult.e164 || phoneResult.formatted;
        validated.phoneValid = phoneResult.isValid;
    }

    // Validate website URL
    if (lead.website) {
        try {
            const url = new URL(lead.website);
            validated.website = url.href;
            validated.websiteValid = true;
        } catch {
            validated.websiteValid = false;
        }
    }

    return validated;
}

// Export all functions
const DataValidator = {
    validateEmail,
    normalizePhone,
    cleanBusinessName,
    validateLead
};

// Global exposure for content scripts (non-module)
if (typeof window !== 'undefined') {
    window.DataValidator = DataValidator;
}
