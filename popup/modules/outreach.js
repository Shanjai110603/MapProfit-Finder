import db from '../../lib/db.js';
import { generateMailto } from '../../lib/utils.js';

export async function sendOutreach(id, leads) {
    const lead = leads.find(l => l.id === id);
    if (!lead) return;

    // Check Daily Limit
    const settings = await chrome.storage.local.get(['maxDailyEmails']);
    const max = settings.maxDailyEmails || 10;

    const todayStr = new Date().toISOString().slice(0, 10);
    // Ideally we'd query DB for today's sent count specifically if we wanted to be super robust
    // But filtering the loaded leads array is fast enough for small datasets
    const sentToday = leads.filter(l =>
        l.status === 'EMAIL_SENT' && l.updatedAt && l.updatedAt.startsWith(todayStr)
    ).length;

    if (sentToday >= max) {
        alert(`Daily Limit Reached (${max} emails). Come back tomorrow!`);
        return;
    }

    // Get Active Template
    const res = await chrome.storage.local.get(['templates', 'tplSubject', 'tplBody']);

    let subjectTpl = "Quick Question";
    let bodyTpl = "Hi {BusinessName}";

    if (res.templates && res.templates['default']) {
        subjectTpl = res.templates['default'].subject;
        bodyTpl = res.templates['default'].body;
    } else {
        subjectTpl = res.tplSubject || subjectTpl;
        bodyTpl = res.tplBody || bodyTpl;
    }

    // Replace Variables
    const subject = replaceVars(subjectTpl, lead);
    const body = replaceVars(bodyTpl, lead);

    // 1. Mailto (Safe Fallback)
    // const mailto = generateMailto(lead.email || '', subject, body);

    // 2. Gmail Compose
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(lead.email || '')}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    chrome.tabs.create({ url: gmailUrl });

    // Update DB
    await db.updateLeadStatus(id, 'EMAIL_SENT');

    // Create Follow-up Alarm
    chrome.alarms.create(`followup_${id}`, { delayInMinutes: 48 * 60 });
}

export async function sendWhatsapp(id, leads) {
    const lead = leads.find(l => l.id === id);
    if (!lead) return;

    const text = `Hi ${lead.businessName}, checking if you saw my previous email?`;

    let phone = lead.phone || '';
    phone = phone.replace(/[^\d]/g, '');

    if (phone.length < 10) {
        alert('Invalid phone number for WhatsApp.');
        return;
    }

    const url = `https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
    chrome.tabs.create({ url: url });

    await db.updateLeadStatus(id, 'WHATSAPP_SENT');
}

function replaceVars(tpl, lead) {
    return tpl
        .replace(/\{\{Name\}\}/g, lead.businessName)
        .replace(/\{\{BusinessName\}\}/g, lead.businessName)
        .replace(/\{\{City\}\}/g, lead.city || 'your city')
        .replace(/\{\{Role\}\}/g, lead.smartRole || 'Owner')
        .replace(/\{\{Needs\}\}/g, lead.smartNeeds && lead.smartNeeds.length > 0 ? lead.smartNeeds[0] : 'more customers');
}
