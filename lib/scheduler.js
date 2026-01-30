// ==========================================
// FOLLOW-UP SCHEDULER
// ==========================================

// Follow-up cadence presets (in days)
const CADENCE_PRESETS = {
    'AGGRESSIVE': [1, 3, 7, 14],        // Day 1, 3, 7, 14
    'BALANCED': [3, 7, 14, 30],         // Day 3, 7, 14, 30
    'GENTLE': [7, 14, 30, 60],          // Day 7, 14, 30, 60
    'CUSTOM': []                         // User-defined
};

let followUpSettings = {
    enabled: true,
    cadence: 'BALANCED',
    customDays: [3, 7, 14],
    notificationsEnabled: true
};

// Initialize Scheduler
export function setupFollowUpScheduler() {
    loadFollowUpSettings();
    setupAlarmListener();
    attachSchedulerUI();
}

function loadFollowUpSettings() {
    chrome.storage.local.get(['followUpSettings'], (res) => {
        if (res.followUpSettings) {
            followUpSettings = { ...followUpSettings, ...res.followUpSettings };
        }
    });
}

function saveFollowUpSettings() {
    chrome.storage.local.set({ followUpSettings });
}

// Setup alarm listener in background (called from service_worker.js)
function setupAlarmListener() {
    // This will be registered in service_worker.js
    if (chrome.alarms) {
        chrome.alarms.onAlarm.addListener(handleFollowUpAlarm);
    }
}

async function handleFollowUpAlarm(alarm) {
    if (!alarm.name.startsWith('followup_')) return;

    const leadId = alarm.name.replace('followup_', '');

    // Get lead details
    const leads = await window.db.getAllLeads();
    const lead = leads.find(l => l.id === leadId);

    if (!lead) return;

    // Show notification
    if (followUpSettings.notificationsEnabled) {
        chrome.notifications.create({
            type: 'basic',
            iconUrl: chrome.runtime.getURL('icon48.png'),
            title: 'Follow-up Reminder',
            message: `Time to follow up with ${lead.businessName}`,
            priority: 2,
            buttons: [
                { title: 'Open CRM' },
                { title: 'Snooze 1 Day' }
            ]
        }, (notificationId) => {
            // Store notification ID for button handler
            chrome.storage.local.set({ [`notification_${notificationId}`]: leadId });
        });
    }
}

// Schedule follow-up for a lead
export async function scheduleFollowUp(leadId, daysFromNow) {
    const alarmName = `followup_${leadId}`;

    // Clear existing alarm for this lead
    await chrome.alarms.clear(alarmName);

    // Create new alarm
    const when = Date.now() + (daysFromNow * 24 * 60 * 60 * 1000);

    await chrome.alarms.create(alarmName, {
        when: when
    });

    // Store follow-up info in lead
    const leads = await window.db.getAllLeads();
    const lead = leads.find(l => l.id === leadId);

    if (lead) {
        lead.nextFollowUp = new Date(when).toISOString();
        lead.followUpScheduled = true;
        await window.db.addLead(lead);
    }

    return true;
}

// Auto-schedule based on cadence when status changes
export async function autoScheduleFollowUp(lead) {
    if (!followUpSettings.enabled) return;

    const cadenceDays = followUpSettings.cadence === 'CUSTOM'
        ? followUpSettings.customDays
        : CADENCE_PRESETS[followUpSettings.cadence];

    let nextDays = null;

    // Determine next follow-up based on status
    switch (lead.status) {
        case 'EMAIL_SENT':
        case 'WHATSAPP_SENT':
            nextDays = cadenceDays[0]; // First follow-up
            break;
        case 'REPLIED':
            nextDays = cadenceDays[1]; // Second follow-up
            break;
        case 'INTERESTED':
            nextDays = cadenceDays[2]; // Third follow-up
            break;
        default:
            return; // No auto-schedule for other statuses
    }

    if (nextDays) {
        await scheduleFollowUp(lead.id, nextDays);
    }
}

// Get all scheduled follow-ups
export async function getScheduledFollowUps() {
    const alarms = await chrome.alarms.getAll();
    const followUpAlarms = alarms.filter(a => a.name.startsWith('followup_'));

    const scheduled = [];
    const leads = await window.db.getAllLeads();

    for (const alarm of followUpAlarms) {
        const leadId = alarm.name.replace('followup_', '');
        const lead = leads.find(l => l.id === leadId);

        if (lead) {
            scheduled.push({
                lead,
                alarmTime: new Date(alarm.scheduledTime),
                overdue: alarm.scheduledTime < Date.now()
            });
        }
    }

    return scheduled.sort((a, b) => a.alarmTime - b.alarmTime);
}

// Snooze a follow-up
export async function snoozeFollowUp(leadId, days = 1) {
    await scheduleFollowUp(leadId, days);
}

// Cancel follow-up
export async function cancelFollowUp(leadId) {
    const alarmName = `followup_${leadId}`;
    await chrome.alarms.clear(alarmName);

    // Update lead
    const leads = await window.db.getAllLeads();
    const lead = leads.find(l => l.id === leadId);

    if (lead) {
        lead.followUpScheduled = false;
        lead.nextFollowUp = null;
        await window.db.addLead(lead);
    }
}

// UI Attachment
function attachSchedulerUI() {
    // Settings panel controls
    const enableToggle = document.getElementById('followup-enabled');
    const cadenceSelect = document.getElementById('followup-cadence');
    const customDaysInput = document.getElementById('followup-custom-days');
    const notifToggle = document.getElementById('followup-notifications');

    if (enableToggle) {
        enableToggle.checked = followUpSettings.enabled;
        enableToggle.addEventListener('change', (e) => {
            followUpSettings.enabled = e.target.checked;
            saveFollowUpSettings();
        });
    }

    if (cadenceSelect) {
        cadenceSelect.value = followUpSettings.cadence;
        cadenceSelect.addEventListener('change', (e) => {
            followUpSettings.cadence = e.target.value;

            // Show/hide custom days input
            if (customDaysInput) {
                customDaysInput.style.display = e.target.value === 'CUSTOM' ? 'block' : 'none';
            }

            saveFollowUpSettings();
        });
    }

    if (customDaysInput) {
        customDaysInput.value = followUpSettings.customDays.join(', ');
        customDaysInput.addEventListener('blur', (e) => {
            const days = e.target.value.split(',').map(d => parseInt(d.trim())).filter(d => !isNaN(d));
            followUpSettings.customDays = days;
            saveFollowUpSettings();
        });
    }

    if (notifToggle) {
        notifToggle.checked = followUpSettings.notificationsEnabled;
        notifToggle.addEventListener('change', (e) => {
            followUpSettings.notificationsEnabled = e.target.checked;
            saveFollowUpSettings();
        });
    }

    // Render scheduled follow-ups list
    renderScheduledFollowUps();
}

async function renderScheduledFollowUps() {
    const container = document.getElementById('scheduled-followups-list');
    if (!container) return;

    const scheduled = await getScheduledFollowUps();

    if (scheduled.length === 0) {
        container.innerHTML = '<p style="font-size:11px; color:var(--text-muted); text-align:center; padding:20px;">No follow-ups scheduled</p>';
        return;
    }

    container.innerHTML = '';

    scheduled.forEach(item => {
        const card = document.createElement('div');
        card.className = 'followup-card' + (item.overdue ? ' overdue' : '');

        const timeStr = formatRelativeTime(item.alarmTime);

        card.innerHTML = `
            <div class="followup-header">
                <span class="followup-business">${item.lead.businessName}</span>
                ${item.overdue ? '<span class="badge badge-danger">⚠ Overdue</span>' : ''}
            </div>
            <div class="followup-time">${timeStr}</div>
            <div class="followup-category">${item.lead.category}</div>
            <div class="followup-actions">
                <button class="btn-sm btn-primary btn-do-followup" data-id="${item.lead.id}">Follow Up Now</button>
                <button class="btn-sm btn-ghost btn-snooze-followup" data-id="${item.lead.id}">Snooze 1d</button>
                <button class="btn-sm btn-danger btn-cancel-followup" data-id="${item.lead.id}">✕</button>
            </div>
        `;

        container.appendChild(card);
    });

    // Attach action listeners
    document.querySelectorAll('.btn-do-followup').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const leadId = e.target.dataset.id;
            // Open CRM and highlight this lead
            switchToTab('tab-crm');
            // TODO: Highlight and scroll to lead
            await cancelFollowUp(leadId);
            renderScheduledFollowUps();
        });
    });

    document.querySelectorAll('.btn-snooze-followup').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const leadId = e.target.dataset.id;
            await snoozeFollowUp(leadId, 1);
            renderScheduledFollowUps();
        });
    });

    document.querySelectorAll('.btn-cancel-followup').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const leadId = e.target.dataset.id;
            await cancelFollowUp(leadId);
            renderScheduledFollowUps();
        });
    });
}

function formatRelativeTime(date) {
    const now = new Date();
    const diff = date - now;
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));
    const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));

    if (diff < 0) {
        const absDays = Math.abs(days);
        return `${absDays} day${absDays !== 1 ? 's' : ''} ago`;
    }

    if (days === 0) {
        return `In ${hours} hour${hours !== 1 ? 's' : ''}`;
    }

    return `In ${days} day${days !== 1 ? 's' : ''}`;
}

function switchToTab(tabId) {
    // Simple tab switcher (assumes main.js tab system is available)
    document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
    document.getElementById(tabId)?.classList.remove('hidden');

    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelector(`[data-tab="${tabId}"]`)?.classList.add('active');
}

// Export
window.FollowUpScheduler = {
    setupFollowUpScheduler,
    scheduleFollowUp,
    autoScheduleFollowUp,
    snoozeFollowUp,
    cancelFollowUp,
    getScheduledFollowUps
};
