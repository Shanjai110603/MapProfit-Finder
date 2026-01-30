import db from '../lib/db.js';

/**
 * Gmail Service
 * Handles Read-Only polling for replies via Gmail API.
 * 
 * Scope: https://www.googleapis.com/auth/gmail.readonly
 */

export async function checkGmailReplies() {
    // 1. Get Token
    chrome.identity.getAuthToken({ interactive: false }, async (token) => {
        if (chrome.runtime.lastError || !token) {
            console.log('MapProfit: Gmail Auth not active, skipping reply check.');
            return;
        }

        // 2. Get leads with status 'EMAIL_SENT'
        const leads = await db.getAllLeads();
        const contactedLeads = leads.filter(l => l.status === 'EMAIL_SENT' && l.email);

        console.log(`MapProfit: Checking replies for ${contactedLeads.length} leads...`);

        for (const lead of contactedLeads) {
            // 3. Search Gmail for messages FROM this email
            try {
                // Query: Unread messages from the lead's email
                const query = `from:${lead.email} is:unread`;
                const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(query)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const data = await response.json();

                if (data.resultSizeEstimate > 0) {
                    // REPLY DETECTED!
                    console.log('MapProfit: Reply detected from:', lead.businessName);

                    // Update Status
                    await db.updateLeadStatus(lead.id, 'REPLIED');

                    // Notify User
                    chrome.notifications.create({
                        type: 'basic',
                        iconUrl: '../icon48.png',
                        title: 'Lead Replied! 🎉',
                        message: `${lead.businessName} has replied to your outreach.`
                    });
                }
            } catch (e) {
                console.error('MapProfit: Gmail API Error', e);
            }
        }
    });
}
