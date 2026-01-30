// ==========================================
// SECURITY & ERROR HANDLING UTILITIES
// ==========================================

/**
 * Sanitizes HTML input to prevent XSS
 * @param {string} input - Raw input string
 * @returns {string} Sanitized string
 */
export function sanitizeHTML(input) {
    if (!input) return '';

    const div = document.createElement('div');
    div.textContent = input;
    return div.innerHTML;
}

/**
 * Validates URL to prevent malicious URLs
 * @param {string} url - URL to validate
 * @returns {boolean} Is valid
 */
export function isValidURL(url) {
    if (!url) return false;

    try {
        const urlObj = new URL(url);
        // Only allow http and https protocols
        return ['http:', 'https:'].includes(urlObj.protocol);
    } catch {
        return false;
    }
}

/**
 * Rate limiter for API calls or actions
 * @param {Function} func - Function to rate limit
 * @param {number} delay - Delay in ms
 * @returns {Function} Rate-limited function
 */
export function rateLimit(func, delay) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), delay);
    };
}

/**
 * Safely executes async function with error handling
 * @param {Function} func - Async function
 * @param {string} errorMessage - Error message to show
 * @returns {Promise<any>} Result or null
 */
export async function safeExecute(func, errorMessage = 'Operation failed') {
    try {
        return await func();
    } catch (error) {
        console.error(errorMessage, error);
        showError(errorMessage);
        return null;
    }
}

/**
 * Shows error to user
 * @param {string} message - Error message
 */
export function showError(message) {
    const notification = document.createElement('div');
    notification.className = 'error-notification';
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => notification.remove(), 5000);
}

/**
 * Validates email format (basic check)
 * @param {string} email - Email to validate
 * @returns {boolean} Is valid
 */
export function isValidEmail(email) {
    if (!email) return false;
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
}

/**
 * Escapes special characters in regex
 * @param {string} string - String to escape
 * @returns {string} Escaped string
 */
export function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Deep clones an object safely
 * @param {Object} obj - Object to clone
 * @returns {Object} Cloned object
 */
export function deepClone(obj) {
    try {
        return JSON.parse(JSON.stringify(obj));
    } catch {
        return { ...obj };
    }
}

/**
 * Validates storage quota before saving
 * @param {Object} data - Data to check
 * @returns {boolean} Has space
 */
export async function checkStorageQuota(data) {
    const estimate = await navigator.storage.estimate();
    const dataSize = new Blob([JSON.stringify(data)]).size;
    const available = estimate.quota - estimate.usage;

    return dataSize < available * 0.8; // Keep 20% buffer
}

// Export all
window.SecurityUtils = {
    sanitizeHTML,
    isValidURL,
    rateLimit,
    safeExecute,
    showError,
    isValidEmail,
    escapeRegex,
    deepClone,
    checkStorageQuota
};
