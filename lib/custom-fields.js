// ==========================================
// CUSTOM FIELDS & TAGS SYSTEM
// ==========================================

let customFields = [];
let customTags = [];

/**
 * Initializes custom fields system
 */
export function setupCustomFields() {
    loadCustomFields();
    loadCustomTags();
}

function loadCustomFields() {
    chrome.storage.local.get(['customFields'], (res) => {
        customFields = res.customFields || [];
    });
}

function loadCustomTags() {
    chrome.storage.local.get(['customTags'], (res) => {
        customTags = res.customTags || [];
    });
}

function saveCustomFields() {
    chrome.storage.local.set({ customFields });
}

function saveCustomTags() {
    chrome.storage.local.set({ customTags });
}

/**
 * Adds a new custom field definition
 * @param {Object} field - Field definition
 * @returns {string} Field ID
 */
export function addCustomField(field) {
    const id = `custom_${Date.now()}`;

    const newField = {
        id,
        name: field.name,
        type: field.type || 'text', // text, number, date, select, checkbox
        options: field.options || [], // For select type
        defaultValue: field.defaultValue || null,
        required: field.required || false,
        createdAt: new Date().toISOString()
    };

    customFields.push(newField);
    saveCustomFields();

    return id;
}

/**
 * Updates custom field definition
 * @param {string} fieldId
 * @param {Object} updates
 */
export function updateCustomField(fieldId, updates) {
    const field = customFields.find(f => f.id === fieldId);
    if (field) {
        Object.assign(field, updates);
        saveCustomFields();
    }
}

/**
 * Deletes a custom field
 * @param {string} fieldId
 */
export function deleteCustomField(fieldId) {
    customFields = customFields.filter(f => f.id !== fieldId);
    saveCustomFields();
}

/**
 * Gets all custom fields
 * @returns {Array} Custom fields
 */
export function getCustomFields() {
    return customFields;
}

/**
 * Sets a custom field value for a lead
 * @param {Object} lead - Lead object
 * @param {string} fieldId - Field ID
 * @param {any} value - Field value
 * @returns {Object} Updated lead
 */
export function setCustomFieldValue(lead, fieldId, value) {
    if (!lead.customFieldValues) {
        lead.customFieldValues = {};
    }

    lead.customFieldValues[fieldId] = value;
    return lead;
}

/**
 * Gets a custom field value from a lead
 * @param {Object} lead - Lead object
 * @param {string} fieldId - Field ID
 * @returns {any} Field value
 */
export function getCustomFieldValue(lead, fieldId) {
    return lead.customFieldValues?.[fieldId] || null;
}

// ==========================================
// TAGS SYSTEM
// ==========================================

/**
 * Creates a new tag
 * @param {string} name - Tag name
 * @param {string} color - Tag color
 * @returns {string} Tag ID
 */
export function createTag(name, color = '#3b82f6') {
    const id = `tag_${Date.now()}`;

    const newTag = {
        id,
        name,
        color,
        createdAt: new Date().toISOString()
    };

    customTags.push(newTag);
    saveCustomTags();

    return id;
}

/**
 * Deletes a tag
 * @param {string} tagId
 */
export function deleteTag(tagId) {
    customTags = customTags.filter(t => t.id !== tagId);
    saveCustomTags();
}

/**
 * Gets all tags
 * @returns {Array} Tags
 */
export function getAllTags() {
    return customTags;
}

/**
 * Adds a tag to a lead
 * @param {Object} lead - Lead object
 * @param {string} tagId - Tag ID
 * @returns {Object} Updated lead
 */
export function addTagToLead(lead, tagId) {
    if (!lead.tags) {
        lead.tags = [];
    }

    if (!lead.tags.includes(tagId)) {
        lead.tags.push(tagId);
    }

    return lead;
}

/**
 * Removes a tag from a lead
 * @param {Object} lead - Lead object
 * @param {string} tagId - Tag ID
 * @returns {Object} Updated lead
 */
export function removeTagFromLead(lead, tagId) {
    if (lead.tags) {
        lead.tags = lead.tags.filter(t => t !== tagId);
    }

    return lead;
}

/**
 * Gets tag objects for a lead
 * @param {Object} lead - Lead object
 * @returns {Array} Tag objects
 */
export function getLeadTags(lead) {
    if (!lead.tags || lead.tags.length === 0) return [];

    return customTags.filter(tag => lead.tags.includes(tag.id));
}

/**
 * Filters leads by tag
 * @param {Array} leads - All leads
 * @param {string} tagId - Tag ID
 * @returns {Array} Filtered leads
 */
export function filterLeadsByTag(leads, tagId) {
    return leads.filter(lead => lead.tags && lead.tags.includes(tagId));
}

/**
 * Bulk tag operation
 * @param {Array} leadIds - Lead IDs
 * @param {string} tagId - Tag ID
 * @param {string} action - 'add' or 'remove'
 */
export async function bulkTagOperation(leadIds, tagId, action) {
    const leads = await window.db.getAllLeads();

    for (const leadId of leadIds) {
        const lead = leads.find(l => l.id === leadId);
        if (lead) {
            if (action === 'add') {
                addTagToLead(lead, tagId);
            } else if (action === 'remove') {
                removeTagFromLead(lead, tagId);
            }
            await window.db.addLead(lead);
        }
    }
}

// Export
window.CustomFields = {
    setupCustomFields,
    addCustomField,
    updateCustomField,
    deleteCustomField,
    getCustomFields,
    setCustomFieldValue,
    getCustomFieldValue,
    createTag,
    deleteTag,
    getAllTags,
    addTagToLead,
    removeTagFromLead,
    getLeadTags,
    filterLeadsByTag,
    bulkTagOperation
};
