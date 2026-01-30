export function cleanText(text) {
    if (!text) return '';
    return text.replace(/\s+/g, ' ').trim();
}

export function parseReviews(text) {
    if (!text) return 0;
    // Common format: "(1,234)" or "1.2k"
    let numStr = text.replace(/[\(\),]/g, '');
    if (numStr.includes('k')) {
        return parseFloat(numStr) * 1000;
    }
    return parseInt(numStr, 10) || 0;
}

export function generateMailto(email, subject, body) {
    return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
