import { loadLeads, setupCRMListeners } from './modules/crm.js';
import { setupScraperControls, setupMultiSearchControls } from './modules/scraper.js';
import { setupSettings } from './modules/settings.js';
import { exportLeadsToCSV } from '../utils/csvExport.js';
import db from '../lib/db.js';

// DOM Elements
const tabs = document.querySelectorAll('.nav-btn');
const tabContents = {
    'tab-scraper': document.getElementById('tab-scraper'),
    'tab-crm': document.getElementById('tab-crm'),
    'tab-analytics': document.getElementById('tab-analytics'),
    'tab-settings': document.getElementById('tab-settings')
};

// Init
document.addEventListener('DOMContentLoaded', async () => {
    console.log('MapProfit V2: Main Loaded');

    try {
        // Make db globally available
        window.db = db;

        // 1. Tab Manager
        setupTabs();

        // 2. Load CRM Data
        const leads = await loadLeads(); // Initial Render

        // 2b. Setup CRM Listeners (View toggle, keyboard nav, bulk actions)
        setupCRMListeners();

        // 3. Scraper Logic
        setupScraperControls();

        // 4. Multi-Search Logic
        const locInput = document.getElementById('scraper-location-select');
        const openBtn = document.getElementById('btn-open-maps');
        setupMultiSearchControls(locInput, openBtn);

        // 5. Settings Logic
        setupSettings();

        // 6. Initialize New Features
        initializeEnterpriseFeatures();

        // 7. Global Exports
        const btnExport = document.getElementById('btn-export');
        if (btnExport) {
            btnExport.addEventListener('click', async () => {
                const all = await db.getAllLeads();
                exportLeadsToCSV(all);
            });
        }

        // 8. Auth (Gmail)
        const btnAuth = document.getElementById('btn-auth');
        if (btnAuth) {
            btnAuth.addEventListener('click', () => {
                chrome.identity.getAuthToken({ interactive: true }, (token) => {
                    if (chrome.runtime.lastError) {
                        console.error('Auth error:', chrome.runtime.lastError);
                        return;
                    }
                    console.log('Got auth token:', token ? 'Success' : 'Failed');
                });
            });
        }

        // 9. Check for backup reminder
        if (window.BackupRestore) {
            const shouldBackup = await window.BackupRestore.shouldBackup();
            if (shouldBackup) {
                showBackupReminder();
            }
        }

    } catch (error) {
        console.error('Initialization error:', error);
        showErrorNotification('Failed to initialize extension. Please reload.');
    }
});

// Initialize Enterprise Features
function initializeEnterpriseFeatures() {
    try {
        // Analytics Dashboard
        if (window.Analytics) {
            window.Analytics.setupAnalytics();
        }

        // Follow-up Scheduler
        if (window.FollowUpScheduler) {
            window.FollowUpScheduler.setupFollowUpScheduler();
        }

        // Advanced Filters
        if (window.AdvancedFilters) {
            window.AdvancedFilters.setupAdvancedFilters();
        }

        // Template Library
        if (window.TemplateSystem) {
            window.TemplateSystem.setupTemplateLibrary();
        }

        // Custom Fields
        if (window.CustomFields) {
            window.CustomFields.setupCustomFields();
        }

        // Territory Manager
        if (window.TerritoryManager) {
            window.TerritoryManager.setupTerritoryManager();
        }

        // Quick Actions
        if (window.QuickActions) {
            window.QuickActions.setupMacros();
        }

        console.log('✅ All enterprise features initialized');
    } catch (error) {
        console.error('Enterprise features initialization error:', error);
    }
}

function setupTabs() {
    tabs.forEach(btn => {
        btn.addEventListener('click', () => {

            // Activate clicked
            btn.classList.add('active');
            const tabId = btn.dataset.tab;
            if (tabContents[tabId]) tabContents[tabId].classList.remove('hidden');

            if (tabId === 'tab-crm') loadLeads(); // Reload to refresh
            if (tabId === 'tab-analytics') {
                db.getAllLeads().then(updateAnalytics);
            }
        });
    });
}

function updateAnalytics(all) {
    const total = all.length;
    const qualified = all.filter(l => l.masterScore >= 85).length;
    const sent = all.filter(l => ['EMAIL_SENT', 'WHATSAPP_SENT', 'REPLIED'].includes(l.status)).length;
    const replied = all.filter(l => l.status === 'REPLIED').length;

    document.getElementById('stat-total').innerText = total;
    document.getElementById('stat-qualified').innerText = qualified;
    document.getElementById('stat-sent').innerText = sent;
    document.getElementById('stat-replied').innerText = replied;

    // Bars
    if (total > 0) {
        const setWidth = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.style.width = (val / total * 100) + '%';
        };
        setWidth('bar-qualified', qualified);
        setWidth('bar-sent', sent);
        setWidth('bar-replied', replied);
    }
}
