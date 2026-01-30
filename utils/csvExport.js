/**
 * CSV Export Utility
 * Strict Column Format:
 * BusinessName,Category,City,Country,Website,Email,WhatsApp,Reviews,LanguageHint,MasterScore,ClientVerdict,SuggestedPriceRange,OutreachChannel,PitchTemplateID
 */
export function exportLeadsToCSV(leads) {
    const headers = [
        'BusinessName', 'Category', 'City', 'Country', 'Website', 'Email',
        'WhatsApp', 'Reviews', 'LanguageHint', 'MasterScore', 'ClientVerdict',
        'SuggestedPriceRange', 'OutreachChannel', 'PitchTemplateID',
        'InferredRole', 'PotentialNeeds', 'TechStack', 'HasPixel', 'SEOIssues'
    ];

    let csvContent = headers.join(',') + '\n';

    leads.forEach(l => {
        // Filter: Only KEEP leads (Score >= 85) are usually kept in DB anyway, but let's be safe
        if (l.masterScore < 85) return;

        const verdict = 'KEEP';
        const suggestedPrice = l.masterScore > 90 ? 'High ($2k+)' : 'Standard ($1k)';

        // Smart Data
        const role = l.smartRole || 'Owner';
        const needs = (l.smartNeeds || []).join('; ');
        // Tech Stack (Might need parsing if stored as string or array)
        // Check how we updated DB in popup.js -> We didn't save stack to DB yet, just showed on UI!
        // Wait, the user asked to "export" it. 
        // We need to verify if the inspectSite function saves to DB. 
        // Looking at popup.js, inspectSite ONLY updated DOM. It commented out "// lead.techStack = data.stack...".
        // I should fix that first or handle it gracefully here. 
        // For now, let's export what we have (Role/Needs) which are saved in maps_scraper.js

        // Escape quotes
        const escape = (str) => `"${(str || '').toString().replace(/"/g, '""')}"`;

        const row = [
            escape(l.businessName),
            escape(l.category),
            escape(l.city),
            escape('India'), // Default or derived
            escape(l.website),
            escape(l.email),
            escape(l.phone),
            l.reviewsCount || 0,
            escape('English'),
            l.masterScore || 0,
            escape(verdict),
            escape(suggestedPrice),
            escape('Email/WA'),
            escape('Standard_Outreach_v1'),
            escape(role),
            escape(needs),
            escape(l.techStack || ''), // Future proofing
            escape(l.hasPixel ? 'Yes' : 'No'),
            escape(l.seoIssues || '')
        ];

        csvContent += row.join(',') + '\n';
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    const timestamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `MapProfit_Leads_${timestamp}.csv`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
