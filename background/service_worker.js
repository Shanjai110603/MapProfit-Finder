import db from '../lib/db.js';
import { checkGmailReplies } from '../services/gmail_service.js';

// Setup Alarms (Dynamic)
chrome.runtime.onInstalled.addListener(() => {
    console.log('MapProfit Finder Installed');
    setupAlarm();
});

chrome.runtime.onStartup.addListener(() => {
    setupAlarm();
});

function setupAlarm() {
    chrome.storage.local.get(['pollInterval'], (res) => {
        const interval = parseInt(res.pollInterval) || 60; // Default 60 if not set
        chrome.alarms.create('checkReplies', { periodInMinutes: interval });
    });
}

// Re-setup alarm if settings change
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.pollInterval) {
        setupAlarm();
    }
});

// Alarm Handler
chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === 'checkReplies') {
        try {
            await checkGmailReplies();
        } catch (error) {
            console.error('Reply check error:', error);
        }
    } else if (alarm.name.startsWith('followup_')) {
        // Follow-up reminder
        const leadId = alarm.name.replace('followup_', '');
        try {
            const leads = await db.getAllLeads();
            const lead = leads.find(l => l.id === leadId);

            if (lead) {
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: '../icon48.png',
                    title: '⏰ Follow-up Reminder',
                    message: `Time to follow up with ${lead.businessName}`,
                    buttons: [
                        { title: 'Open CRM' },
                        { title: 'Snooze 1 Day' }
                    ],
                    requireInteraction: true
                });
            }
        } catch (error) {
            console.error('Follow-up alarm error:', error);
        }
    }
});

// Notification Click Handler
chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
    try {
        const result = await chrome.storage.local.get([`notification_${notificationId}`]);
        const leadId = result[`notification_${notificationId}`];

        if (leadId) {
            if (buttonIndex === 0) {
                // Open CRM
                chrome.action.openPopup();
            } else if (buttonIndex === 1) {
                // Snooze 1 day
                const when = Date.now() + (24 * 60 * 60 * 1000);
                await chrome.alarms.create(`followup_${leadId}`, { when });
            }

            // Clean up storage
            await chrome.storage.local.remove([`notification_${notificationId}`]);
        }
    } catch (error) {
        console.error('Notification click error:', error);
    }

    chrome.notifications.clear(notificationId);
});

/**
 * Message Interface
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'SAVE_LEAD') {
        // Use verdict system for inclusionary filtering
        if (request.data.verdict === 'KEEP' || request.data.masterScore > 0) {
            db.addLead(request.data).then(id => {
                if (id) {
                    sendResponse({ success: true, id });
                } else {
                    sendResponse({ success: false, reason: 'duplicate' });
                }
            }).catch(err => sendResponse({ success: false, error: err.message }));
            return true; // Async
        } else {
            sendResponse({ success: false, reason: 'rejected_by_verdict' });
        }
    } else if (request.action === 'WA_REPLY_DETECTED') {
        handleWaReply(request.chatName);
        sendResponse({ success: true });
    }
    return false;
});

async function handleWaReply(chatName) {
    try {
        const leads = await db.getAllLeads();
        const lead = leads.find(l =>
            chatName.includes(l.businessName) || l.businessName.includes(chatName)
        );

        if (lead && lead.status !== 'REPLIED' && lead.status !== 'CLOSED') {
            await db.updateLeadStatus(lead.id, 'REPLIED');
            chrome.notifications.create({
                type: 'basic',
                iconUrl: '../icon48.png',
                title: '💬 WhatsApp Reply!',
                message: `Lead ${lead.businessName} replied on WhatsApp.`,
                requireInteraction: true
            });
        }
    } catch (error) {
        console.error('WhatsApp reply handler error:', error);
    }
}
