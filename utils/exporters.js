// ==========================================
// MULTI-FORMAT EXPORT
// ==========================================

/**
 * Exports leads to HubSpot CSV format
 * @param {Array} leads - Leads to export
 * @returns {string} CSV content
 */
export function exportToHubSpot(leads) {
    const headers = [
        'Company name',
        'Website',
        'Phone Number',
        'City',
        'Industry',
        'Lead Status',
        'Lead Score',
        'Contact Email',
        'Notes'
    ];

    const rows = leads.map(lead => [
        lead.businessName || '',
        lead.website || '',
        lead.phone || '',
        lead.city || '',
        lead.category || '',
        mapStatusToHubSpot(lead.status),
        lead.masterScore || 0,
        lead.email || '',
        `Tech: ${lead.techStack || 'Unknown'} | Role: ${lead.smartRole || 'Unknown'}`
    ]);

    return csvStringify([headers, ...rows]);
}

/**
 * Exports leads to vCard format (VCF)
 * @param {Array} leads - Leads to export
 * @returns {string} vCard content
 */
export function exportToVCard(leads) {
    const vcards = leads.map(lead => {
        const vcard = [];
        vcard.push('BEGIN:VCARD');
        vcard.push('VERSION:3.0');
        vcard.push(`FN:${lead.businessName || 'Unknown'}`);
        vcard.push(`ORG:${lead.businessName || 'Unknown'}`);

        if (lead.email) {
            vcard.push(`EMAIL:${lead.email}`);
        }

        if (lead.phone) {
            vcard.push(`TEL:${lead.phone}`);
        }

        if (lead.website) {
            vcard.push(`URL:${lead.website}`);
        }

        if (lead.city) {
            vcard.push(`ADR:;;${lead.city};;;;`);
        }

        vcard.push(`CATEGORIES:${lead.category || 'Business'}`);
        vcard.push(`NOTE:Score: ${lead.masterScore || 0} | Status: ${lead.status || 'NEW'}`);
        vcard.push('END:VCARD');

        return vcard.join('\r\n');
    });

    return vcards.join('\r\n\r\n');
}

/**
 * Exports leads to Google Sheets compatible CSV
 * @param {Array} leads - Leads to export
 * @returns {string} CSV content
 */
export function exportToGoogleSheets(leads) {
    const headers = [
        'Business Name',
        'Email',
        'Phone',
        'Website',
        'Category',
        'City',
        'Status',
        'Score',
        'Smart Role',
        'Top Need',
        'Tech Stack',
        'Has Pixel',
        'Date Added'
    ];

    const rows = leads.map(lead => [
        lead.businessName || '',
        lead.email || '',
        lead.phone || '',
        lead.website || '',
        lead.category || '',
        lead.city || '',
        lead.status || 'NEW',
        lead.masterScore || 0,
        lead.smartRole || '',
        lead.smartNeeds && lead.smartNeeds[0] || '',
        lead.techStack || '',
        lead.hasPixel ? 'Yes' : 'No',
        lead.createdAt || new Date().toISOString()
    ]);

    return csvStringify([headers, ...rows]);
}

/**
 * Exports leads to Mailchimp CSV format
 * @param {Array} leads - Leads to export
 * @returns {string} CSV content
 */
export function exportToMailchimp(leads) {
    const headers = [
        'Email Address',
        'First Name',
        'Last Name',
        'Company',
        'Phone',
        'Website',
        'Tags'
    ];

    const rows = leads.map(lead => {
        const names = parseBusinessName(lead.businessName);
        const tags = [
            lead.category,
            lead.city,
            `Score:${Math.floor((lead.masterScore || 0) / 20) * 20}` // Score buckets
        ].filter(Boolean).join(',');

        return [
            lead.email || '',
            names.firstName,
            names.lastName,
            lead.businessName || '',
            lead.phone || '',
            lead.website || '',
            tags
        ];
    });

    return csvStringify([headers, ...rows]);
}

/**
 * Exports leads to JSON format
 * @param {Array} leads - Leads to export
 * @returns {string} JSON content
 */
export function exportToJSON(leads) {
    return JSON.stringify(leads, null, 2);
}

// Helper: CSV stringify
function csvStringify(rows) {
    return rows.map(row =>
        row.map(cell => {
            const str = String(cell || '');
            // Escape quotes and wrap in quotes if contains comma, quote, or newline
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        }).join(',')
    ).join('\n');
}

// Helper: Parse business name into first/last
function parseBusinessName(name) {
    if (!name) return { firstName: '', lastName: '' };

    const words = name.split(' ');
    const titles = ['dr', 'dr.', 'dds', 'md'];

    let firstName = words[0];
    let lastName = '';

    if (titles.includes(firstName.toLowerCase()) && words.length > 1) {
        firstName = words[1];
        lastName = words[2] || '';
    } else if (words.length > 1) {
        lastName = words[1];
    }

    return { firstName, lastName };
}

// Helper: Map status to HubSpot lifecycle stage
function mapStatusToHubSpot(status) {
    const map = {
        'NEW': 'Lead',
        'EMAIL_SENT': 'Marketing Qualified Lead',
        'WHATSAPP_SENT': 'Marketing Qualified Lead',
        'REPLIED': 'Sales Qualified Lead',
        'INTERESTED': 'Opportunity',
        'CLOSED': 'Customer'
    };
    return map[status] || 'Lead';
}

/**
 * Downloads export file
 * @param {string} content - File content
 * @param {string} filename - Filename
 * @param {string} mimeType - MIME type
 */
export function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Export
window.MultiFormatExport = {
    exportToHubSpot,
    exportToVCard,
    exportToGoogleSheets,
    exportToMailchimp,
    exportToJSON,
    downloadFile
};
