export function setupScraperControls() {
    const btnScrape = document.getElementById('btn-scrape');
    const btnStop = document.getElementById('btn-stop');

    if (!btnScrape || !btnStop) return;

    btnScrape.addEventListener('click', () => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const activeTab = tabs[0];
            if (activeTab.url.includes('google.com/maps')) {
                chrome.tabs.sendMessage(activeTab.id, { action: 'START_SCRAPE' }, (response) => {
                    if (chrome.runtime.lastError) {
                        alert('Please refresh the Google Maps page and try again.');
                        return;
                    }
                    btnScrape.classList.add('hidden');
                    btnStop.classList.remove('hidden');
                });
            } else {
                alert('Go to Google Maps first!');
            }
        });
    });

    btnStop.addEventListener('click', () => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            chrome.tabs.sendMessage(tabs[0].id, { action: 'STOP_SCRAPE' });
            btnScrape.classList.remove('hidden');
            btnStop.classList.add('hidden');
        });
    });
}

// Multi-Selection State
// Multi-Selection State
let savedCategories = [];
let savedLocations = [];
let lastScrapedData = {};
let selectedScrapeCats = new Set();
let selectLocation = null;
let btnOpenMaps = null;

export function setupMultiSearchControls(locationInput, openBtn) {
    selectLocation = locationInput;
    btnOpenMaps = openBtn;

    const btnReset = document.getElementById('btn-reset-queue');
    if (btnReset) {
        btnReset.addEventListener('click', () => {
            // AUDIT FIX: Improved Reset Confirmation
            if (confirm('Reset detection queue and clear current selection?')) {
                scrapeQueue = [];
                queueIndex = 0;
                selectedScrapeCats.clear();
                // Clear storage
                chrome.storage.local.set({ scrapeQueue: [], queueIndex: 0 });

                // Re-render
                renderScrapeSelect();
                updateOpenButton();
                alert('Queue Reset Successfully.');
            }
        });
    }

    // Load Saved Data
    chrome.storage.local.get(['searchCategories', 'savedLocations', 'lastScrapedData', 'activeLocation', 'scrapeQueue', 'queueIndex'], (res) => {
        if (res.searchCategories && res.searchCategories.length > 0) {
            savedCategories = res.searchCategories;
        } else {
            // STRICT COMPLIANCE: The "Super-Set" (Map-Optimized: Places NOT People)
            savedCategories = [
                // 1. Marketing & Creative
                'Digital Marketing Agency', 'SEO Agency', 'Advertising Agency', 'Social Media Agency',
                'Web Design Agency', 'PR Agency', 'Creative Agency', 'Video Production Service', 'Photography Studio',

                // 2. B2B Tech & Services
                'Software Company', 'IT Services', 'Managed Service Provider (MSP)', 'Web Hosting Company',
                'Computer Security Service', 'SaaS Company', 'Computer Consultant', 'Data Analysis Service',

                // 3. Industrial & Wholesale
                'Manufacturer', 'Industrial Equipment Supplier', 'Logistics Service', 'Warehouse',
                'Packaging Supply Store', 'Wholesaler', 'Building Materials Supplier', 'Machine Shop',

                // 4. Legal & Finance (Firms not People)
                'Law Firm', 'Legal Services', 'Criminal Justice Attorney', 'Estate Planning Attorney',
                'Certified Public Accountant', 'Accounting Firm', 'Investment Service', 'Mortgage Broker', 'Insurance Agency', 'Financial Consultant',

                // 5. Trades & Services
                'General Contractor', 'Roofing Contractor', 'Plumber', 'HVAC Contractor',
                'Solar Energy Equipment Supplier', 'Landscaper', 'Interior Designer', 'Architect',
                'Swimming Pool Contractor', 'Electrician',

                // 6. Medical & Health (Clinics not Just Doctors)
                'Dental Clinic', 'Orthodontist', 'Chiropractor', 'Dermatologist', 'Plastic Surgery Clinic',
                'Medical Spa', 'Physical Therapy Clinic', 'Fertility Clinic', 'Veterinarian', 'Psychologist',

                // 7. Real Estate
                'Real Estate Agency', 'Commercial Real Estate Agency', 'Property Management Company',

                // 8. Coaching & Events
                'Business Management Consultant', 'Life Coach', 'Wedding Planner', 'Event Planner', 'Caterer'
            ];
        }

        // Locations
        if (res.savedLocations && res.savedLocations.length > 0) {
            savedLocations = res.savedLocations;
        } else {
            savedLocations = ['New York, USA', 'London, UK', 'Bangalore, India'];
        }

        // Last Scraped
        if (res.lastScrapedData) {
            lastScrapedData = res.lastScrapedData;
        }

        // Restore Queue State
        if (res.scrapeQueue && res.scrapeQueue.length > 0) {
            scrapeQueue = res.scrapeQueue;
            queueIndex = res.queueIndex || 0;
        }

        renderLocations(res.activeLocation);
        renderScrapeSelect();
    });

    if (btnOpenMaps) {
        btnOpenMaps.addEventListener('click', handleOpenMaps);
    }

    if (selectLocation) {
        selectLocation.addEventListener('change', (e) => {
            chrome.storage.local.set({ activeLocation: e.target.value });
        });
    }

    // Auto-update locations if they change in Settings while popup is open
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.savedLocations) {
            savedLocations = changes.savedLocations.newValue || [];
            // Preserve currently selected if possible
            const current = selectLocation ? selectLocation.value : null;
            renderLocations(current);
        }
    });
}

function renderLocations(activeLoc) {
    if (!selectLocation) return;
    selectLocation.innerHTML = '';

    savedLocations.forEach(loc => {
        const option = document.createElement('option');
        option.value = loc;
        option.innerText = loc;
        if (activeLoc === loc) option.selected = true;
        selectLocation.appendChild(option);
    });
}

// Internal grouping definition for display
// Internal grouping definition for display
const CATEGORY_GROUPS = {
    'Marketing & Creative': ['Digital Marketing Agency', 'SEO Agency', 'Advertising Agency', 'Social Media Agency', 'Web Design Agency', 'PR Agency', 'Creative Agency', 'Video Production Service', 'Photography Studio'],

    'B2B Tech': ['Software Company', 'IT Services', 'Managed Service Provider (MSP)', 'Web Hosting Company', 'Computer Security Service', 'SaaS Company', 'Computer Consultant', 'Data Analysis Service'],

    'Industrial & Wholesale': ['Manufacturer', 'Industrial Equipment Supplier', 'Logistics Service', 'Warehouse', 'Packaging Supply Store', 'Wholesaler', 'Building Materials Supplier', 'Machine Shop'],

    'Legal & Finance': ['Law Firm', 'Legal Services', 'Criminal Justice Attorney', 'Estate Planning Attorney', 'Certified Public Accountant', 'Accounting Firm', 'Investment Service', 'Mortgage Broker', 'Insurance Agency', 'Financial Consultant'],

    'Trades & Services': ['General Contractor', 'Roofing Contractor', 'Plumber', 'HVAC Contractor', 'Solar Energy Equipment Supplier', 'Landscaper', 'Interior Designer', 'Architect', 'Swimming Pool Contractor', 'Electrician'],

    'Medical & Health': ['Dental Clinic', 'Orthodontist', 'Chiropractor', 'Dermatologist', 'Plastic Surgery Clinic', 'Medical Spa', 'Physical Therapy Clinic', 'Fertility Clinic', 'Veterinarian', 'Psychologist'],

    'Real Estate': ['Real Estate Agency', 'Commercial Real Estate Agency', 'Property Management Company'],

    'Coaching & Events': ['Business Management Consultant', 'Life Coach', 'Wedding Planner', 'Event Planner', 'Caterer']
};

function renderScrapeSelect() {
    const container = document.getElementById('scrape-multi-select');
    if (!container) return;

    container.innerHTML = '';

    if (savedCategories.length === 0) {
        container.innerHTML = '<small style="color:var(--text-secondary); padding:5px;">Go to Settings to add categories.</small>';
        return;
    }

    // Convert flat saved list to groups (Dynamic grouping based on predefined map)
    const groups = {};
    const others = [];

    // Helper to find group
    const findGroup = (cat) => {
        for (const [grp, items] of Object.entries(CATEGORY_GROUPS)) {
            if (items.includes(cat)) return grp;
        }
        return null;
    };

    savedCategories.forEach(cat => {
        const grp = findGroup(cat);
        if (grp) {
            if (!groups[grp]) groups[grp] = [];
            groups[grp].push(cat);
        } else {
            others.push(cat);
        }
    });

    // Helper for Time Badge
    const getTimeBadge = (cat) => {
        if (!lastScrapedData[cat]) return '';
        const date = new Date(lastScrapedData[cat]);
        const now = new Date();
        const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
        if (diffDays === 0) return ' <span class="badge" style="font-size:9px; background:var(--bg-card)">Today</span>';
        if (diffDays < 7) return ` <span class="badge" style="font-size:9px; background:var(--bg-card)">${diffDays}d ago</span>`;
        return '';
    };

    // Render Function
    const renderGroup = (title, items) => {
        if (items.length === 0) return;

        const groupDiv = document.createElement('div');
        groupDiv.className = 'cat-group';

        const header = document.createElement('h4');
        header.innerText = title;
        header.className = 'cat-group-header';
        groupDiv.appendChild(header);

        const grid = document.createElement('div');
        grid.className = 'cat-group-grid';

        items.forEach(cat => {
            const pill = document.createElement('div');
            pill.className = 'cat-pill-label';
            if (selectedScrapeCats.has(cat)) pill.classList.add('active');
            pill.innerHTML = cat + getTimeBadge(cat);

            pill.addEventListener('click', () => {
                if (selectedScrapeCats.has(cat)) {
                    selectedScrapeCats.delete(cat);
                    pill.classList.remove('active');
                } else {
                    selectedScrapeCats.add(cat);
                    pill.classList.add('active');
                }
                updateOpenButton();
            });
            grid.appendChild(pill);
        });

        groupDiv.appendChild(grid);
        container.appendChild(groupDiv);
    };

    // Render defined groups
    Object.keys(CATEGORY_GROUPS).forEach(grp => {
        if (groups[grp]) renderGroup(grp, groups[grp]);
    });

    // Render others
    if (others.length > 0) renderGroup('Other Niches', others);

    updateOpenButton();
}

// Queue State
let scrapeQueue = [];
let queueIndex = 0;

function updateOpenButton() {
    if (!btnOpenMaps) return;

    // specific check: if queue is active (index > 0 and not finished)
    if (scrapeQueue.length > 0 && queueIndex < scrapeQueue.length) {
        const nextCat = scrapeQueue[queueIndex];
        const remaining = scrapeQueue.length - queueIndex;
        btnOpenMaps.innerHTML = `Open Next: <b>${nextCat}</b> <span style="font-size:10px; opacity:0.8">(${remaining} left)</span>`;
        btnOpenMaps.classList.add('btn-primary'); // Make it prominent
        btnOpenMaps.classList.remove('btn-primary-outline');
    } else {
        // Default State
        const count = selectedScrapeCats.size;
        btnOpenMaps.innerHTML = count > 0 ? `Start Sequence (${count})` : 'Open Maps';
        btnOpenMaps.classList.remove('btn-primary');
        btnOpenMaps.classList.add('btn-primary-outline');

        // Reset queue if we finished or cleared selection
        if (count === 0) {
            scrapeQueue = [];
            queueIndex = 0;
        }
    }
}

function handleOpenMaps() {
    // 1. If Queue is empty or finished, build a new one from selection
    if (scrapeQueue.length === 0 || queueIndex >= scrapeQueue.length) {
        scrapeQueue = Array.from(selectedScrapeCats);
        queueIndex = 0;
    }

    if (scrapeQueue.length === 0) {
        alert('Please select at least one category.');
        return;
    }

    // 2. Get correct location
    const loc = selectLocation ? selectLocation.value : 'New York, USA';

    // 3. Process current item
    const currentCat = scrapeQueue[queueIndex];

    // Update Last Scraped for this specific cat immediately
    lastScrapedData[currentCat] = new Date().toISOString();
    chrome.storage.local.set({ lastScrapedData: lastScrapedData });

    // Open Tab
    const query = `${currentCat} in ${loc}`;
    const url = `https://www.google.com/maps/search/${encodeURIComponent(query)}`;
    chrome.tabs.create({ url: url, active: true });

    // 4. Advance Index
    queueIndex++;

    // 5. Update UI for the *next* step and SAVE STATE
    if (queueIndex >= scrapeQueue.length) {
        // Finished the batch
        chrome.storage.local.set({ scrapeQueue: [], queueIndex: 0 }); // Clear saved
        setTimeout(() => {
            alert('Batch Sequence Complete!');
            scrapeQueue = [];
            queueIndex = 0;
            selectedScrapeCats.clear(); // clear selection to indicate done
            renderScrapeSelect();
        }, 1000);
    } else {
        // SAVE STATE so it persists when popup re-opens
        chrome.storage.local.set({ scrapeQueue: scrapeQueue, queueIndex: queueIndex });
        updateOpenButton();
    }
}
