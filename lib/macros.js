// ==========================================
// QUICK ACTIONS / MACROS SYSTEM
// ==========================================

let macros = [];

/**
 * Initializes macros system
 */
export function setupMacros() {
    loadMacros();
}

function loadMacros() {
    chrome.storage.local.get(['macros'], (res) => {
        macros = res.macros || getDefaultMacros();
        saveMacros();
    });
}

function saveMacros() {
    chrome.storage.local.set({ macros });
}

function getDefaultMacros() {
    return [
        {
            id: 'vip_treatment',
            name: 'VIP Treatment',
            description: 'High-touch outreach for top leads',
            steps: [
                { action: 'add_tag', params: { tagName: 'VIP' } },
                { action: 'send_email', params: { templateName: 'VIP Welcome' } },
                { action: 'schedule_followup', params: { days: 2 } },
                { action: 'update_status', params: { status: 'EMAIL_SENT' } }
            ],
            icon: '⭐'
        },
        {
            id: 'bulk_outreach',
            name: 'Bulk Outreach',
            description: 'Send emails to selected leads',
            steps: [
                { action: 'send_email', params: { templateName: 'Generic B2B' } },
                { action: 'schedule_followup', params: { days: 3 } },
                { action: 'update_status', params: { status: 'EMAIL_SENT' } }
            ],
            icon: '📧'
        },
        {
            id: 'mark_cold',
            name: 'Mark as Cold',
            description: 'Archive low-quality leads',
            steps: [
                { action: 'add_tag', params: { tagName: 'Cold' } },
                { action: 'update_status', params: { status: 'CLOSED' } },
                { action: 'cancel_followup', params: {} }
            ],
            icon: '❄️'
        },
        {
            id: 'research_package',
            name: 'Research Package',
            description: 'Enrich and analyze lead',
            steps: [
                { action: 'enrich_data', params: {} },
                { action: 'inspect_website', params: {} },
                { action: 'detect_duplicates', params: {} }
            ],
            icon: '🔍'
        }
    ];
}

/**
 * Creates a new macro
 * @param {Object} macro - Macro definition
 * @returns {string} Macro ID
 */
export function createMacro(macro) {
    const id = `macro_${Date.now()}`;

    const newMacro = {
        id,
        name: macro.name,
        description: macro.description || '',
        steps: macro.steps || [],
        icon: macro.icon || '⚡',
        createdAt: new Date().toISOString()
    };

    macros.push(newMacro);
    saveMacros();

    return id;
}

/**
 * Updates a macro
 * @param {string} macroId
 * @param {Object} updates
 */
export function updateMacro(macroId, updates) {
    const macro = macros.find(m => m.id === macroId);
    if (macro) {
        Object.assign(macro, updates);
        saveMacros();
    }
}

/**
 * Deletes a macro
 * @param {string} macroId
 */
export function deleteMacro(macroId) {
    macros = macros.filter(m => m.id !== macroId);
    saveMacros();
}

/**
 * Gets all macros
 * @returns {Array} Macros
 */
export function getAllMacros() {
    return macros;
}

/**
 * Executes a macro on a lead
 * @param {string} macroId - Macro ID
 * @param {Object} lead - Lead object
 * @returns {Promise<Object>} Execution result
 */
export async function executeMacro(macroId, lead) {
    const macro = macros.find(m => m.id === macroId);
    if (!macro) {
        return { success: false, error: 'Macro not found' };
    }

    const results = [];
    let updatedLead = { ...lead };

    for (const step of macro.steps) {
        try {
            const result = await executeStep(step, updatedLead);
            results.push({ step: step.action, success: true, result });

            // Update lead with step results if applicable
            if (result.updatedLead) {
                updatedLead = result.updatedLead;
            }
        } catch (error) {
            results.push({ step: step.action, success: false, error: error.message });
        }
    }

    // Save updated lead
    await window.db.addLead(updatedLead);

    return {
        success: true,
        macroName: macro.name,
        results,
        updatedLead
    };
}

/**
 * Executes a single macro step
 * @param {Object} step - Step definition
 * @param {Object} lead - Lead object
 * @returns {Promise<Object>} Step result
 */
async function executeStep(step, lead) {
    switch (step.action) {
        case 'add_tag':
            if (window.CustomFields) {
                const tags = window.CustomFields.getAllTags();
                let tag = tags.find(t => t.name === step.params.tagName);

                if (!tag) {
                    const tagId = window.CustomFields.createTag(step.params.tagName);
                    tag = { id: tagId };
                }

                window.CustomFields.addTagToLead(lead, tag.id);
                return { updatedLead: lead };
            }
            break;

        case 'send_email':
            // This would integrate with outreach.js
            return { action: 'email_sent', template: step.params.templateName };

        case 'schedule_followup':
            if (window.FollowUpScheduler) {
                await window.FollowUpScheduler.scheduleFollowUp(lead.id, step.params.days);
                return { followupScheduled: true, days: step.params.days };
            }
            break;

        case 'update_status':
            lead.status = step.params.status;
            return { updatedLead: lead };

        case 'cancel_followup':
            if (window.FollowUpScheduler) {
                await window.FollowUpScheduler.cancelFollowUp(lead.id);
                return { followupCancelled: true };
            }
            break;

        case 'enrich_data':
            if (window.AutoEnrichment) {
                const enriched = await window.AutoEnrichment.enrichLead(lead);
                return { updatedLead: enriched };
            }
            break;

        case 'inspect_website':
            // Would trigger site inspection
            return { inspectionQueued: true };

        case 'detect_duplicates':
            if (window.DuplicateDetection) {
                const leads = await window.db.getAllLeads();
                const duplicate = window.DuplicateDetection.detectDuplicateOnSave(lead, leads);
                return { duplicateFound: !!duplicate, duplicate };
            }
            break;

        default:
            throw new Error(`Unknown action: ${step.action}`);
    }

    return {};
}

/**
 * Executes macro on multiple leads
 * @param {string} macroId - Macro ID
 * @param {Array} leadIds - Lead IDs
 * @returns {Promise<Object>} Bulk execution result
 */
export async function executeMacroBulk(macroId, leadIds) {
    const results = [];
    const leads = await window.db.getAllLeads();

    for (const leadId of leadIds) {
        const lead = leads.find(l => l.id === leadId);
        if (lead) {
            const result = await executeMacro(macroId, lead);
            results.push({ leadId, ...result });

            // Add delay to prevent overwhelming the system
            await new Promise(r => setTimeout(r, 200));
        }
    }

    return {
        success: true,
        totalLeads: leadIds.length,
        results
    };
}

// Export
window.QuickActions = {
    setupMacros,
    createMacro,
    updateMacro,
    deleteMacro,
    getAllMacros,
    executeMacro,
    executeMacroBulk
};
