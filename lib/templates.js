// ==========================================
// EMAIL TEMPLATE LIBRARY
// ==========================================

let emailTemplates = [];

// Default templates with smart variables
const DEFAULT_TEMPLATES = [
    {
        name: 'Generic B2B',
        category: '',
        subject: 'Quick question about your {{category}} business',
        body: `Hi {{role}},

I came across your business and noticed you might benefit from {{top_need}}.

We help {{category}} businesses improve their online presence and generate more qualified leads.

Would you be open to a quick 15-minute call this week?

Best regards`
    },
    {
        name: 'Tech Stack Opportunity',
        category: '',
        subject: 'Noticed you\'re using {{tech_stack}}',
        body: `Hi {{role}},

I saw that {{business_name}} uses {{tech_stack}}. 

We specialize in helping businesses optimize their tech stack for {{top_need}}.

I have a few ideas that could save you time and increase conversions. Worth a quick chat?

Cheers`
    },
    {
        name: 'Dentist Pitch',
        category: 'Dental Clinic',
        subject: 'Help more patients find your practice',
        body: `Hi Dr. {{contact_name}},

I help dental clinics like yours rank higher on Google and attract more local patients.

Most dentists we work with see a 40% increase in new patient inquiries within 90 days.

Would you be interested in a free SEO audit for your practice?

Best regards`
    },
    {
        name: 'Law Firm Pitch',
        category: 'Law Firm',
        subject: 'More qualified leads for your practice',
        body: `Hi {{role}},

I help law firms improve their Google rankings and generate more qualified case leads.

We recently helped a similar firm increase consultations by 65% in 3 months.

Would you be open to seeing how we could do the same for you?

Best`
    }
];

// Initialize Template System
export function setupTemplateLibrary() {
    loadTemplates();
    attachTemplateListeners();
}

function loadTemplates() {
    chrome.storage.local.get(['emailTemplates'], (res) => {
        emailTemplates = res.emailTemplates || DEFAULT_TEMPLATES;
        renderTemplatesList();
    });
}

function attachTemplateListeners() {
    const btnSave = document.getElementById('btn-save-template');
    const btnClear = document.getElementById('btn-clear-template');

    if (btnSave) {
        btnSave.addEventListener('click', saveNewTemplate);
    }

    if (btnClear) {
        btnClear.addEventListener('click', clearTemplateForm);
    }
}

function saveNewTemplate() {
    const name = document.getElementById('template-name')?.value.trim();
    const subject = document.getElementById('template-subject')?.value.trim();
    const body = document.getElementById('template-body')?.value.trim();
    const category = document.getElementById('template-category')?.value.trim();

    if (!name || !subject || !body) {
        alert('Please fill in template name, subject, and body.');
        return;
    }

    const template = {
        name,
        subject,
        body,
        category: category || '',
        createdAt: new Date().toISOString()
    };

    emailTemplates.push(template);
    chrome.storage.local.set({ emailTemplates });

    clearTemplateForm();
    renderTemplatesList();
    alert('Template saved successfully!');
}

function clearTemplateForm() {
    const nameInput = document.getElementById('template-name');
    const subjectInput = document.getElementById('template-subject');
    const bodyInput = document.getElementById('template-body');
    const categoryInput = document.getElementById('template-category');

    if (nameInput) nameInput.value = '';
    if (subjectInput) subjectInput.value = '';
    if (bodyInput) bodyInput.value = '';
    if (categoryInput) categoryInput.value = '';
}

function renderTemplatesList() {
    const container = document.getElementById('templates-list');
    if (!container) return;

    container.innerHTML = '';

    if (emailTemplates.length === 0) {
        container.innerHTML = '<p style="font-size:11px; color:var(--text-muted); text-align:center; padding:20px;">No templates yet. Create your first template above!</p>';
        return;
    }

    emailTemplates.forEach((template, index) => {
        const card = document.createElement('div');
        card.className = 'template-card';

        const preview = template.body.substring(0, 100) + (template.body.length > 100 ? '...' : '');

        card.innerHTML = `
            <div class="template-header">
                <div>
                    <span class="template-title">${template.name}</span>
                    ${template.category ? `<span class="template-category-badge">${template.category}</span>` : ''}
                </div>
            </div>
            <div class="template-preview">
                <strong>Subject:</strong> ${template.subject}<br>
                ${preview}
            </div>
            <div class="template-actions">
                <button class="btn-sm btn-primary btn-use-template" data-index="${index}">Use This</button>
                <button class="btn-sm btn-secondary btn-edit-template" data-index="${index}">Edit</button>
                <button class="btn-sm btn-danger btn-delete-template" data-index="${index}">Delete</button>
            </div>
        `;

        container.appendChild(card);
    });

    // Attach action listeners
    document.querySelectorAll('.btn-use-template').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.dataset.index);
            // This will be called from outreach.js
            if (window.TemplateSystem) {
                window.TemplateSystem.setActiveTemplate(idx);
            }
        });
    });

    document.querySelectorAll('.btn-edit-template').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.dataset.index);
            editTemplate(idx);
        });
    });

    document.querySelectorAll('.btn-delete-template').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.dataset.index);
            deleteTemplate(idx);
        });
    });
}

function editTemplate(index) {
    const template = emailTemplates[index];
    if (!template) return;

    document.getElementById('template-name').value = template.name;
    document.getElementById('template-subject').value = template.subject;
    document.getElementById('template-body').value = template.body;
    document.getElementById('template-category').value = template.category || '';

    // Remove old template
    emailTemplates.splice(index, 1);
    chrome.storage.local.set({ emailTemplates });
    renderTemplatesList();
}

function deleteTemplate(index) {
    const template = emailTemplates[index];
    if (!confirm(`Delete template "${template.name}"?`)) return;

    emailTemplates.splice(index, 1);
    chrome.storage.local.set({ emailTemplates });
    renderTemplatesList();
}

/**
 * Replaces template variables with actual lead data
 * @param {string} template - Template string with {{variables}}
 * @param {Object} lead - Lead object
 * @returns {string} Processed template
 */
export function replaceTemplateVariables(template, lead) {
    if (!template || !lead) return template;

    let processed = template;

    // Define variable replacements
    const variables = {
        '{{role}}': lead.smartRole || 'there',
        '{{top_need}}': lead.smartNeeds && lead.smartNeeds[0] ? lead.smartNeeds[0] : 'better online visibility',
        '{{tech_stack}}': lead.techStack || 'your current tech stack',
        '{{category}}': lead.category || 'business',
        '{{business_name}}': lead.businessName || 'your business',
        '{{contact_name}}': extractFirstName(lead.businessName),
        '{{city}}': lead.city || 'your area',
        '{{website}}': lead.website || 'your website'
    };

    // Replace all variables
    Object.keys(variables).forEach(key => {
        const regex = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
        processed = processed.replace(regex, variables[key]);
    });

    return processed;
}

function extractFirstName(businessName) {
    if (!businessName) return 'there';

    // Try to extract name if format is "FirstName LastName" or "Dr. FirstName"
    const words = businessName.split(' ');
    if (words[0].toLowerCase() === 'dr' || words[0].toLowerCase() === 'dr.') {
        return words[1] || 'Doctor';
    }
    return words[0] || 'there';
}

/**
 * Gets the best template for a given category
 * @param {string} category - Lead category
 * @returns {Object} Template object
 */
export function getTemplateForCategory(category) {
    // Try to find category-specific template
    const categoryTemplate = emailTemplates.find(t =>
        t.category && category.toLowerCase().includes(t.category.toLowerCase())
    );

    if (categoryTemplate) return categoryTemplate;

    // Fallback to generic template
    const genericTemplate = emailTemplates.find(t => !t.category);
    return genericTemplate || emailTemplates[0] || DEFAULT_TEMPLATES[0];
}

// Export system
window.TemplateSystem = {
    setupTemplateLibrary,
    getTemplates: () => emailTemplates,
    getTemplateForCategory,
    replaceTemplateVariables,
    setActiveTemplate: (index) => {
        // This will be used by outreach module
        window.activeTemplateIndex = index;
    }
};
