import db from '../../lib/db.js';
import { sendOutreach, sendWhatsapp } from './outreach.js';

let currentLeads = [];

// Table Grid View State
let currentView = 'cards'; // 'cards' or 'table'
let selectedLeadIds = new Set();
let currentSort = { field: 'masterScore', direction: 'desc' };

export async function loadLeads() {
    currentLeads = await db.getAllLeads();
    renderLeads();
    return currentLeads; // For other modules if needed
}

// Keyboard Navigation State
let selectedLeadId = null;

export function setupCRMListeners() {
    const filterSelect = document.getElementById('crm-filter-status');
    if (filterSelect) {
        filterSelect.addEventListener('change', (e) => loadLeads(e.target.value));
    }

    // View Toggle
    const btnViewCards = document.getElementById('btn-view-cards');
    const btnViewTable = document.getElementById('btn-view-table');

    if (btnViewCards) {
        btnViewCards.addEventListener('click', () => switchView('cards'));
    }
    if (btnViewTable) {
        btnViewTable.addEventListener('click', () => switchView('table'));
    }

    // Table Controls
    const checkboxAll = document.getElementById('checkbox-all');
    if (checkboxAll) {
        checkboxAll.addEventListener('change', handleSelectAll);
    }

    const btnSelectAll = document.getElementById('btn-select-all');
    if (btnSelectAll) {
        btnSelectAll.addEventListener('click', handleSelectAll);
    }

    const btnBulkEmail = document.getElementById('btn-bulk-email');
    if (btnBulkEmail) {
        btnBulkEmail.addEventListener('click', handleBulkEmail);
    }

    const btnBulkDelete = document.getElementById('btn-bulk-delete');
    if (btnBulkDelete) {
        btnBulkDelete.addEventListener('click', handleBulkDelete);
    }

    // Global Key Listener for CRM
    document.addEventListener('keydown', (e) => {
        // Only active if CRM tab is visible
        const crmTab = document.getElementById('tab-crm');
        if (crmTab && crmTab.classList.contains('hidden')) return;

        // Ignore if typing in input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            navigateLeads(e.key === 'ArrowDown' ? 1 : -1);
        } else if (e.key.toLowerCase() === 'e') {
            // Email
            if (selectedLeadId) openEmailForLead(selectedLeadId);
        } else if (e.key.toLowerCase() === 'w') {
            // WhatsApp
            if (selectedLeadId) openWhatsAppForLead(selectedLeadId);
        } else if (e.key === 'Enter') {
            // Default Action (Email or Inspect)
            if (selectedLeadId) triggerDefaultAction(selectedLeadId);
        }
    });

    // Initial Load
    loadLeads();
}

function navigateLeads(dir) {
    const cards = Array.from(document.querySelectorAll('.lead-card'));
    if (cards.length === 0) return;

    let idx = cards.findIndex(c => c.dataset.id == selectedLeadId);

    if (idx === -1) {
        idx = 0;
    } else {
        idx += dir;
        if (idx < 0) idx = 0;
        if (idx >= cards.length) idx = cards.length - 1;
    }

    const target = cards[idx];
    if (target) {
        selectedLeadId = target.dataset.id;
        highlightSelectedLead();
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function highlightSelectedLead() {
    document.querySelectorAll('.lead-card').forEach(c => {
        if (c.dataset.id == selectedLeadId) {
            c.classList.add('selected');
        } else {
            c.classList.remove('selected');
        }
    });
}

function openEmailForLead(id) {
    const btn = document.querySelector(`button[data-id="${id}"].btn-outreach`);
    if (btn) {
        btn.click();
        return true;
    }
    return false;
}

function openWhatsAppForLead(id) {
    const btn = document.querySelector(`button[data-id="${id}"].btn-whatsapp`);
    if (btn) {
        btn.click();
        return true;
    }
    return false;
}

function triggerDefaultAction(id) {
    // If New -> Email, If Email Sent -> WA
    openEmailForLead(id) || openWhatsAppForLead(id);
}
export function renderLeads(filter = 'ALL') {
    // Route to appropriate renderer based on current view
    if (currentView === 'table') {
        renderTableView(filter);
    } else {
        renderCardsView(filter);
    }
}

// Original card view rendering (renamed)
function renderCardsView(filter = 'ALL') {
    const leadsList = document.getElementById('leads-list');
    if (!leadsList) return;

    leadsList.innerHTML = '';

    const sortedDetails = currentLeads.sort((a, b) => b.masterScore - a.masterScore);
    const filtered = sortedDetails.filter(l => {
        if (filter === 'ALL' || !filter) return true;
        return l.status === filter;
    });

    if (filtered.length === 0) {
        leadsList.innerHTML = `<div class="empty-state">No leads found.</div>`;
        return;
    }

    filtered.forEach(lead => {
        const div = document.createElement('div');
        div.className = `lead-card`;

        let actionsHtml = '';
        if (lead.status === 'NEW') {
            actionsHtml = `<button class="btn-sm btn-outreach" data-id="${lead.id}">Send Email</button>`;
        } else if (lead.status === 'EMAIL_SENT') {
            actionsHtml = `<button class="btn-sm btn-whatsapp" data-id="${lead.id}">WA Follow-up</button>`;
        } else if (lead.status === 'WHATSAPP_SENT') {
            actionsHtml = `<span class="badge">Waiting Reply</span>`;
        } else if (lead.status === 'REPLIED') {
            actionsHtml = `
                <button class="btn-sm btn-secondary" data-action="status" data-status="INTERESTED" data-id="${lead.id}">🔥 Interested</button>
                <button class="btn-sm btn-secondary" data-action="status" data-status="CLOSED" data-id="${lead.id}">✅ Closed</button>
             `;
        } else if (lead.status === 'INTERESTED') {
            actionsHtml = `<button class="btn-sm btn-secondary" data-action="status" data-status="CLOSED" data-id="${lead.id}">Mark Won</button>`;
        } else if (lead.status === 'CLOSED') {
            actionsHtml = `<span class="badge" style="color:var(--success)">Closed Won 💰</span>`;
        }

        const scoreColor = lead.masterScore >= 90 ? 'var(--success)' : 'var(--warning)';

        div.innerHTML = `
          <div class="lead-header">
            <span class="lead-title">${lead.businessName}</span>
            <span class="score-badge" style="background-color: ${scoreColor}">${lead.masterScore}</span>
          </div>
          <div class="lead-details">
            ${lead.category} • <span style="opacity:0.8">${lead.city || 'Unknown City'}</span>
            
            <div style="margin-top:8px; display:flex; gap:4px; flex-wrap:wrap;">
                ${lead.smartRole ? `<span class="badge badge-role">👤 ${lead.smartRole}</span>` : ''}
                ${lead.smartNeeds && lead.smartNeeds.length > 0 ? `<span class="badge badge-need">💡 ${lead.smartNeeds[0]}</span>` : ''}
                ${lead.website ? `<span class="badge badge-inspect" data-url="${lead.website}" data-id="${lead.id}" style="cursor:pointer; background:var(--text-primary); color:var(--bg-color);">🔍 Inspect</span>` : ''}
            </div>
             <div id="tech-stack-res-${lead.id}" class="tech-stack-res">
                ${renderTechStack(lead)}
             </div>
          </div>
          <div class="lead-actions">
            ${actionsHtml}
            <button class="btn-sm btn-icon" data-action="delete" data-id="${lead.id}" title="Delete">🗑️</button>
          </div>
        `;
        leadsList.appendChild(div);
    });

    attachListeners();
}

function renderTechStack(lead) {
    if (!lead.techStack && !lead.hasPixel) return '';
    let html = '';
    if (lead.techStack) html += `<b>${lead.techStack}</b> `;
    if (lead.hasPixel) html += `✅ Pixel `;
    if (lead.seoIssues) html += `<br><span style="color:var(--danger)">⚠️ ${lead.seoIssues}</span>`;
    return html;
}

function attachListeners() {
    document.querySelectorAll('.btn-outreach').forEach(b => {
        b.addEventListener('click', async (e) => {
            await sendOutreach(e.target.dataset.id, currentLeads);
            loadLeads(); // Refresh to update status
        });
    });

    document.querySelectorAll('.btn-whatsapp').forEach(b => {
        b.addEventListener('click', async (e) => {
            await sendWhatsapp(e.target.dataset.id, currentLeads);
            loadLeads();
        });
    });

    document.querySelectorAll('button[data-action="delete"]').forEach(b => {
        b.addEventListener('click', async (e) => {
            if (confirm('Delete this lead?')) {
                await db.deleteLead(e.target.dataset.id);
                loadLeads();
            }
        });
    });

    document.querySelectorAll('.badge-inspect').forEach(b => {
        b.addEventListener('click', (e) => inspectSite(e.target.dataset.id, e.target.dataset.url));
    });

    document.querySelectorAll('button[data-action="status"]').forEach(b => {
        b.addEventListener('click', async (e) => {
            await db.updateLeadStatus(e.target.dataset.id, e.target.dataset.status);
            loadLeads();
        });
    });
}

async function inspectSite(id, url) {
    if (!url) return;
    const resDiv = document.getElementById(`tech-stack-res-${id}`);
    resDiv.innerText = "Scanning...";

    try {
        const tab = await chrome.tabs.create({ url: url, active: false });

        const listener = (tabId, info) => {
            if (tabId === tab.id && info.status === 'complete') {
                chrome.tabs.onUpdated.removeListener(listener);

                // AUDIT FIX: Timeout safety. If script injection hangs, don't leave UI stuck.
                const timeoutDetails = setTimeout(() => {
                    resDiv.innerText = "Scan Timeout.";
                    chrome.tabs.remove(tab.id).catch(() => { });
                }, 15000);

                chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    files: ['lib/intelligence.js', 'content/site_inspector.js']
                }, (results) => {
                    clearTimeout(timeoutDetails);
                    chrome.tabs.remove(tab.id).catch(() => { }); // catch ignore if already closed

                    if (chrome.runtime.lastError || !results || !results[0]) {
                        console.error("Scan Error Detail:", chrome.runtime.lastError ? chrome.runtime.lastError.message : "No Results");
                        resDiv.innerText = "Scan Failed (Perms/Timeout).";
                        return;
                    }

                    const data = results[0].result ? results[0].result.data : null;
                    if (data) {
                        const updatedLead = currentLeads.find(l => l.id === id);
                        if (updatedLead) {
                            updatedLead.techStack = data.stack.join(', ');
                            updatedLead.hasPixel = data.hasPixel;
                            updatedLead.seoIssues = data.seoIssues.join(', ');
                            db.addLead(updatedLead).then(() => {
                                resDiv.innerHTML = renderTechStack(updatedLead);
                            });
                        }
                    } else {
                        resDiv.innerText = "No Data Found.";
                    }
                });
            }
        };
        chrome.tabs.onUpdated.addListener(listener);

    } catch (err) {
        console.error(err);
        resDiv.innerText = "Error launching scan.";
    }
}

// ==========================================
// TABLE GRID VIEW FUNCTIONS
// ==========================================

function switchView(view) {
    currentView = view;

    const cardView = document.getElementById('leads-list');
    const tableView = document.getElementById('leads-table-container');
    const btnCards = document.getElementById('btn-view-cards');
    const btnTable = document.getElementById('btn-view-table');

    if (view === 'cards') {
        cardView.classList.remove('hidden');
        tableView.classList.add('hidden');
        btnCards.classList.add('active');
        btnTable.classList.remove('active');
    } else {
        cardView.classList.add('hidden');
        tableView.classList.remove('hidden');
        btnCards.classList.remove('active');
        btnTable.classList.add('active');
        renderTableView();
    }
}

function renderTableView() {
    const tbody = document.getElementById('table-body');
    if (!tbody) return;

    tbody.innerHTML = '';

    const filterSelect = document.getElementById('crm-filter-status');
    const filter = filterSelect ? filterSelect.value : 'ALL';

    // Apply sorting
    let leads = [...currentLeads];
    leads.sort((a, b) => {
        const aVal = a[currentSort.field] || '';
        const bVal = b[currentSort.field] || '';

        if (currentSort.direction === 'asc') {
            return aVal > bVal ? 1 : -1;
        } else {
            return aVal < bVal ? 1 : -1;
        }
    });

    // Apply filter
    const filtered = leads.filter(l => {
        if (filter === 'ALL' || !filter) return true;
        return l.status === filter;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="table-empty-state">
                    <h3>No leads found</h3>
                    <p>Try adjusting your filters or scrape more leads</p>
                </td>
            </tr>
        `;
        return;
    }

    filtered.forEach(lead => {
        const tr = document.createElement('tr');
        tr.dataset.id = lead.id;
        if (selectedLeadIds.has(lead.id)) tr.classList.add('selected');

        const scoreClass = lead.masterScore >= 90 ? 'high' : lead.masterScore >= 70 ? 'medium' : 'low';
        const statusClass = `status-${(lead.status || 'new').toLowerCase().replace('_', '-')}`;

        tr.innerHTML = `
            <td class="col-checkbox">
                <input type="checkbox" class="row-checkbox" data-id="${lead.id}" ${selectedLeadIds.has(lead.id) ? 'checked' : ''}>
            </td>
            <td class="col-score">
                <span class="table-score-badge ${scoreClass}">${lead.masterScore || 0}</span>
            </td>
            <td class="col-name">
                <div class="table-business-name">${lead.businessName}</div>
                <div class="table-smart-tags">
                    ${lead.smartRole ? `<span class="badge badge-role" style="font-size:9px;">👤 ${lead.smartRole}</span>` : ''}
                    ${lead.smartNeeds && lead.smartNeeds.length > 0 ? `<span class="badge badge-need" style="font-size:9px;">💡 ${lead.smartNeeds[0]}</span>` : ''}
                </div>
            </td>
            <td class="col-category">${lead.category || 'Unknown'}</td>
            <td class="col-city">${lead.city || '-'}</td>
            <td class="col-status">
                <span class="table-status-badge ${statusClass}">${formatStatus(lead.status)}</span>
            </td>
            <td class="col-contact">
                <div class="table-contact-info">
                    ${lead.email ? `<div>📧 <a href="mailto:${lead.email}">${lead.email}</a></div>` : ''}
                    ${lead.phone ? `<div>📞 ${lead.phone}</div>` : ''}
                    ${lead.website ? `<div>🌐 <a href="${lead.website}" target="_blank">Website</a></div>` : ''}
                </div>
            </td>
            <td class="col-tech">
                <div class="table-tech-stack" title="${lead.techStack || 'Unknown'}">
                    ${lead.techStack || '-'}
                </div>
            </td>
            <td class="col-actions">
                <div class="table-actions">
                    ${renderTableActions(lead)}
                </div>
            </td>
        `;

        tbody.appendChild(tr);
    });

    attachTableListeners();
    updateBulkControls();
}

function renderTableActions(lead) {
    let html = '';
    if (lead.status === 'NEW') {
        html += `<button class="btn-sm btn-primary btn-outreach" data-id="${lead.id}">Email</button>`;
    } else if (lead.status === 'EMAIL_SENT') {
        html += `<button class="btn-sm btn-success btn-whatsapp" data-id="${lead.id}">WhatsApp</button>`;
    } else if (lead.status === 'REPLIED') {
        html += `<button class="btn-sm btn-warning" data-action="status" data-status="INTERESTED" data-id="${lead.id}">Interested</button>`;
    }

    if (lead.website) {
        html += `<button class="btn-sm btn-icon badge-inspect" data-url="${lead.website}" data-id="${lead.id}">🔍</button>`;
    }
    html += `<button class="btn-sm btn-danger btn-icon" data-action="delete" data-id="${lead.id}">🗑️</button>`;

    return html;
}

function formatStatus(status) {
    const map = {
        'NEW': 'New',
        'EMAIL_SENT': 'Contacted',
        'WHATSAPP_SENT': 'WhatsApp',
        'REPLIED': 'Replied',
        'INTERESTED': 'Hot',
        'CLOSED': 'Won'
    };
    return map[status] || status;
}

function attachTableListeners() {
    document.querySelectorAll('.row-checkbox').forEach(cb => {
        cb.addEventListener('change', (e) => {
            const id = e.target.dataset.id;
            const row = e.target.closest('tr');

            if (e.target.checked) {
                selectedLeadIds.add(id);
                row.classList.add('selected');
            } else {
                selectedLeadIds.delete(id);
                row.classList.remove('selected');
            }

            updateBulkControls();
        });
    });

    document.querySelectorAll('.sortable').forEach(th => {
        th.addEventListener('click', () => {
            const field = th.dataset.sort;

            if (currentSort.field === field) {
                currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
            } else {
                currentSort.field = field;
                currentSort.direction = 'desc';
            }

            document.querySelectorAll('.sortable').forEach(h => h.classList.remove('active'));
            th.classList.add('active');

            const icon = th.querySelector('.sort-icon');
            if (icon) icon.textContent = currentSort.direction === 'asc' ? '↑' : '↓';

            renderTableView();
        });
    });

    document.querySelectorAll('.btn-outreach').forEach(b => {
        b.addEventListener('click', async (e) => {
            await sendOutreach(e.target.dataset.id, currentLeads);
            loadLeads();
        });
    });

    document.querySelectorAll('.btn-whatsapp').forEach(b => {
        b.addEventListener('click', async (e) => {
            await sendWhatsapp(e.target.dataset.id, currentLeads);
            loadLeads();
        });
    });

    document.querySelectorAll('button[data-action="delete"]').forEach(b => {
        b.addEventListener('click', async (e) => {
            if (confirm('Delete this lead?')) {
                await db.deleteLead(e.target.dataset.id);
                loadLeads();
            }
        });
    });

    document.querySelectorAll('.badge-inspect').forEach(b => {
        b.addEventListener('click', (e) => inspectSite(e.target.dataset.id, e.target.dataset.url));
    });

    document.querySelectorAll('button[data-action="status"]').forEach(b => {
        b.addEventListener('click', async (e) => {
            await db.updateLeadStatus(e.target.dataset.id, e.target.dataset.status);
            loadLeads();
        });
    });
}

function handleSelectAll() {
    const allCheckboxes = document.querySelectorAll('.row-checkbox');
    const allChecked = selectedLeadIds.size === allCheckboxes.length;

    if (allChecked) {
        selectedLeadIds.clear();
        allCheckboxes.forEach(cb => {
            cb.checked = false;
            cb.closest('tr').classList.remove('selected');
        });
    } else {
        allCheckboxes.forEach(cb => {
            const id = cb.dataset.id;
            selectedLeadIds.add(id);
            cb.checked = true;
            cb.closest('tr').classList.add('selected');
        });
    }

    updateBulkControls();
}

function updateBulkControls() {
    const count = selectedLeadIds.size;
    const bulkEmail = document.getElementById('btn-bulk-email');
    const bulkDelete = document.getElementById('btn-bulk-delete');
    const bulkCount = document.getElementById('bulk-count');
    const checkboxAll = document.getElementById('checkbox-all');

    if (bulkCount) bulkCount.textContent = count;

    if (count > 0) {
        if (bulkEmail) bulkEmail.style.display = 'inline-block';
        if (bulkDelete) bulkDelete.style.display = 'inline-block';
    } else {
        if (bulkEmail) bulkEmail.style.display = 'none';
        if (bulkDelete) bulkDelete.style.display = 'none';
    }

    const totalRows = document.querySelectorAll('.row-checkbox').length;
    if (checkboxAll) {
        checkboxAll.checked = count === totalRows && count > 0;
        checkboxAll.indeterminate = count > 0 && count < totalRows;
    }
}

async function handleBulkEmail() {
    if (selectedLeadIds.size === 0) return;
    if (!confirm(`Send email to ${selectedLeadIds.size} leads?`)) return;

    for (const id of selectedLeadIds) {
        await sendOutreach(id, currentLeads);
        await new Promise(r => setTimeout(r, 500));
    }

    selectedLeadIds.clear();
    loadLeads();
}

async function handleBulkDelete() {
    if (selectedLeadIds.size === 0) return;
    if (!confirm(`Delete ${selectedLeadIds.size} leads permanently?`)) return;

    for (const id of selectedLeadIds) {
        await db.deleteLead(id);
    }

    selectedLeadIds.clear();
    loadLeads();
}

// Export all public functions
export { loadLeads, renderLeads, setupCRMListeners };
