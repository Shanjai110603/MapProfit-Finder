// ==========================================
// ADVANCED FILTER SYSTEM
// ==========================================

let filterConditions = [];
let savedFilterPresets = [];

// Initialize Filter System
export function setupAdvancedFilters() {
    loadSavedPresets();
    renderFilterConditions();
    attachFilterListeners();
}

function loadSavedPresets() {
    chrome.storage.local.get(['filterPresets'], (res) => {
        savedFilterPresets = res.filterPresets || [
            { name: 'Hot Leads', conditions: [{ field: 'masterScore', operator: '>=', value: '90' }] },
            { name: 'No Website', conditions: [{ field: 'website', operator: 'empty', value: '' }] },
            {
                name: 'High Score + No Pixel', conditions: [
                    { field: 'masterScore', operator: '>=', value: '85' },
                    { field: 'hasPixel', operator: '==', value: 'false' }
                ]
            }
        ];
        renderPresets();
    });
}

function attachFilterListeners() {
    const btnAddCondition = document.getElementById('btn-add-condition');
    const btnClearFilters = document.getElementById('btn-clear-filters');
    const btnSaveFilter = document.getElementById('btn-save-filter');

    if (btnAddCondition) {
        btnAddCondition.addEventListener('click', addFilterCondition);
    }

    if (btnClearFilters) {
        btnClearFilters.addEventListener('click', () => {
            filterConditions = [];
            renderFilterConditions();
            applyFilters();
        });
    }

    if (btnSaveFilter) {
        btnSaveFilter.addEventListener('click', saveCurrentFilter);
    }
}

function addFilterCondition() {
    filterConditions.push({
        field: 'masterScore',
        operator: '>=',
        value: ''
    });
    renderFilterConditions();
}

function removeCondition(index) {
    filterConditions.splice(index, 1);
    renderFilterConditions();
    applyFilters();
}

function renderFilterConditions() {
    const container = document.getElementById('filter-conditions-container');
    if (!container) return;

    container.innerHTML = '';

    if (filterConditions.length === 0) {
        container.innerHTML = '<p style="font-size:11px; color:var(--text-muted); text-align:center; padding:10px;">No active filters. Click "+ Add Condition" to start.</p>';
        return;
    }

    filterConditions.forEach((condition, index) => {
        const row = document.createElement('div');
        row.className = 'filter-condition-row';

        row.innerHTML = `
            <select class="filter-field-select" data-index="${index}">
                <option value="masterScore" ${condition.field === 'masterScore' ? 'selected' : ''}>Score</option>
                <option value="businessName" ${condition.field === 'businessName' ? 'selected' : ''}>Business Name</option>
                <option value="category" ${condition.field === 'category' ? 'selected' : ''}>Category</option>
                <option value="city" ${condition.field === 'city' ? 'selected' : ''}>City</option>
                <option value="status" ${condition.field === 'status' ? 'selected' : ''}>Status</option>
                <option value="email" ${condition.field === 'email' ? 'selected' : ''}>Email</option>
                <option value="phone" ${condition.field === 'phone' ? 'selected' : ''}>Phone</option>
                <option value="website" ${condition.field === 'website' ? 'selected' : ''}>Website</option>
                <option value="techStack" ${condition.field === 'techStack' ? 'selected' : ''}>Tech Stack</option>
                <option value="hasPixel" ${condition.field === 'hasPixel' ? 'selected' : ''}>Has Pixel</option>
            </select>

            <select class="filter-operator-select" data-index="${index}">
                <option value="==" ${condition.operator === '==' ? 'selected' : ''}>Equals</option>
                <option value="!=" ${condition.operator === '!=' ? 'selected' : ''}>Not Equals</option>
                <option value=">" ${condition.operator === '>' ? 'selected' : ''}>Greater Than</option>
                <option value=">=" ${condition.operator === '>=' ? 'selected' : ''}>Greater or Equal</option>
                <option value="<" ${condition.operator === '<' ? 'selected' : ''}>Less Than</option>
                <option value="<=" ${condition.operator === '<=' ? 'selected' : ''}>Less or Equal</option>
                <option value="contains" ${condition.operator === 'contains' ? 'selected' : ''}>Contains</option>
                <option value="not_contains" ${condition.operator === 'not_contains' ? 'selected' : ''}>Not Contains</option>
                <option value="empty" ${condition.operator === 'empty' ? 'selected' : ''}>Is Empty</option>
                <option value="not_empty" ${condition.operator === 'not_empty' ? 'selected' : ''}>Not Empty</option>
            </select>

            <input type="text" class="filter-value-input" data-index="${index}" 
                   value="${condition.value || ''}" 
                   placeholder="Value" 
                   ${condition.operator === 'empty' || condition.operator === 'not_empty' ? 'disabled' : ''}>

            <button class="btn-remove-condition" data-index="${index}">×</button>
        `;

        container.appendChild(row);

        if (index < filterConditions.length - 1) {
            const logic = document.createElement('div');
            logic.className = 'filter-condition-logic';
            logic.textContent = 'AND';
            container.appendChild(logic);
        }
    });

    // Attach row listeners
    document.querySelectorAll('.filter-field-select').forEach(sel => {
        sel.addEventListener('change', (e) => {
            const idx = e.target.dataset.index;
            filterConditions[idx].field = e.target.value;
            applyFilters();
        });
    });

    document.querySelectorAll('.filter-operator-select').forEach(sel => {
        sel.addEventListener('change', (e) => {
            const idx = e.target.dataset.index;
            filterConditions[idx].operator = e.target.value;
            renderFilterConditions(); // Re-render to update value input state
            applyFilters();
        });
    });

    document.querySelectorAll('.filter-value-input').forEach(inp => {
        inp.addEventListener('input', (e) => {
            const idx = e.target.dataset.index;
            filterConditions[idx].value = e.target.value;
            applyFilters();
        });
    });

    document.querySelectorAll('.btn-remove-condition').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.dataset.index);
            removeCondition(idx);
        });
    });
}

function applyFilters() {
    // Import renderLeads from crm.js (we'll call it directly)
    if (window.CRMModule && window.CRMModule.applyAdvancedFilters) {
        window.CRMModule.applyAdvancedFilters(filterConditions);
    }
}

function saveCurrentFilter() {
    if (filterConditions.length === 0) {
        alert('Add at least one condition before saving.');
        return;
    }

    const name = prompt('Enter preset name:');
    if (!name) return;

    savedFilterPresets.push({
        name,
        conditions: JSON.parse(JSON.stringify(filterConditions))
    });

    chrome.storage.local.set({ filterPresets: savedFilterPresets });
    renderPresets();
}

function renderPresets() {
    const container = document.getElementById('filter-presets-list');
    const wrapper = document.getElementById('saved-filters');
    if (!container || !wrapper) return;

    if (savedFilterPresets.length === 0) {
        wrapper.style.display = 'none';
        return;
    }

    wrapper.style.display = 'block';
    container.innerHTML = '';

    savedFilterPresets.forEach((preset, index) => {
        const btn = document.createElement('button');
        btn.className = 'filter-preset-btn';
        btn.innerHTML = `
            ${preset.name} <span class="badge" style="font-size:9px; margin-left:4px;">${preset.conditions.length}</span>
            <span class="delete-preset" data-index="${index}">×</span>
        `;

        btn.addEventListener('click', (e) => {
            if (e.target.classList.contains('delete-preset')) {
                deletePreset(parseInt(e.target.dataset.index));
            } else {
                loadPreset(index);
            }
        });

        container.appendChild(btn);
    });
}

function loadPreset(index) {
    const preset = savedFilterPresets[index];
    if (!preset) return;

    filterConditions = JSON.parse(JSON.stringify(preset.conditions));
    renderFilterConditions();
    applyFilters();
}

function deletePreset(index) {
    if (!confirm(`Delete preset "${savedFilterPresets[index].name}"?`)) return;

    savedFilterPresets.splice(index, 1);
    chrome.storage.local.set({ filterPresets: savedFilterPresets });
    renderPresets();
}

// Export filter functions
window.AdvancedFilters = {
    setupAdvancedFilters,
    getActiveConditions: () => filterConditions
};
