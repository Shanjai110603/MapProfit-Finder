export function setupSettings() {
    // Search Params Elements
    const inputNewLocation = document.getElementById('setting-new-location');
    const btnAddLocation = document.getElementById('btn-add-location');
    const locationListContainer = document.getElementById('settings-location-list');

    // Custom Cat
    const inputNewCat = document.getElementById('new-category');
    const btnAddCat = document.getElementById('btn-add-cat');
    const catListContainer = document.getElementById('settings-cat-list');

    const btnSaveParams = document.getElementById('btn-save-search-params');

    // Global Settings
    const inputMaxEmails = document.getElementById('setting-max-emails');
    const inputPoll = document.getElementById('setting-poll');
    const btnSaveGlobal = document.getElementById('btn-save-global');

    // SMTP Elements
    const inputSmtpHost = document.getElementById('smtp-host');
    const inputSmtpPort = document.getElementById('smtp-port');
    const inputSmtpUser = document.getElementById('smtp-user');
    const inputSmtpPass = document.getElementById('smtp-pass');
    const btnSaveSmtp = document.getElementById('btn-save-smtp');

    // State
    let savedCategories = [];
    let savedLocations = [];

    // Load
    chrome.storage.local.get(['maxDailyEmails', 'pollInterval', 'darkMode', 'smtpConfig', 'savedLocations', 'searchCategories'], (res) => {
        // Locations
        if (res.savedLocations && res.savedLocations.length > 0) {
            savedLocations = res.savedLocations;
        } else {
            savedLocations = ['New York, USA', 'London, UK', 'Bangalore, India']; // Defaults
        }
        renderChips(locationListContainer, savedLocations, 'savedLocations');

        // Categories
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
        renderChips(catListContainer, savedCategories, 'searchCategories');

        // Global
        if (inputMaxEmails) inputMaxEmails.value = res.maxDailyEmails || 10;
        if (inputPoll) inputPoll.value = res.pollInterval || 60;

        // SMTP
        if (res.smtpConfig) {
            if (inputSmtpHost) inputSmtpHost.value = res.smtpConfig.host || '';
            if (inputSmtpPort) inputSmtpPort.value = res.smtpConfig.port || '';
            if (inputSmtpUser) inputSmtpUser.value = res.smtpConfig.user || '';
            if (inputSmtpPass) inputSmtpPass.value = res.smtpConfig.pass || '';
        }

        // Dark Mode
        const toggleDark = document.getElementById('toggle-dark');
        if (toggleDark && res.darkMode) {
            document.body.classList.add('dark-mode');
            toggleDark.checked = true;
        }
    });

    // Location Management
    if (btnAddLocation) {
        btnAddLocation.addEventListener('click', () => {
            const val = inputNewLocation.value.trim();
            if (val && !savedLocations.includes(val)) {
                savedLocations.push(val);
                renderChips(locationListContainer, savedLocations, 'savedLocations');
                inputNewLocation.value = '';
            }
        });
    }

    // Category Management
    if (btnAddCat) {
        btnAddCat.addEventListener('click', () => {
            const val = inputNewCat.value.trim();
            if (val && !savedCategories.includes(val)) {
                savedCategories.push(val);
                renderChips(catListContainer, savedCategories, 'searchCategories');
                inputNewCat.value = '';
            }
        });
    }

    // Save Search Params
    if (btnSaveParams) {
        btnSaveParams.addEventListener('click', () => {
            chrome.storage.local.set({
                savedLocations: savedLocations,
                searchCategories: savedCategories
                // Note: 'searchLocation' (active one) is handled in Scraper module now
            }, () => {
                alert('Search Parameters Saved');
            });
        });
    }

    // Save Global
    if (btnSaveGlobal) {
        btnSaveGlobal.addEventListener('click', () => {
            const max = parseInt(inputMaxEmails.value) || 10;
            const poll = parseInt(inputPoll.value) || 60;
            chrome.storage.local.set({ maxDailyEmails: max, pollInterval: poll }, () => {
                alert('Settings Saved');
            });
        });
    }

    // Save SMTP
    if (btnSaveSmtp) {
        btnSaveSmtp.addEventListener('click', () => {
            const config = {
                host: inputSmtpHost.value,
                port: inputSmtpPort.value,
                user: inputSmtpUser.value,
                pass: inputSmtpPass.value
            };
            chrome.storage.local.set({ smtpConfig: config }, () => {
                alert('SMTP Settings Saved (Stored Locally)');
            });
        });
    }

    // Dark Mode Toggle Logic
    const toggleDark = document.getElementById('toggle-dark');
    if (toggleDark) {
        toggleDark.addEventListener('change', (e) => {
            document.body.classList.toggle('dark-mode', e.target.checked);
            chrome.storage.local.set({ darkMode: e.target.checked });
        });
    }
}

// Generic Render Chips Function
function renderChips(container, items, storageKey) {
    if (!container) return;
    container.innerHTML = '';
    items.forEach(item => {
        const tag = document.createElement('span');
        tag.className = 'badge';
        tag.style.background = 'var(--surface-color)';
        tag.style.border = '1px solid var(--border-color)';
        tag.innerHTML = `${item} <span style="cursor:pointer; margin-left:5px; color:var(--danger)">&times;</span>`;
        tag.querySelector('span').addEventListener('click', () => {
            const idx = items.indexOf(item);
            if (idx > -1) items.splice(idx, 1);
            renderChips(container, items, storageKey);
        });
        container.appendChild(tag);
    });
}
