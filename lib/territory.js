// ==========================================
// TERRITORY MANAGER
// ==========================================

let territories = [];

/**
 * Initializes territory management
 */
export function setupTerritoryManager() {
    loadTerritories();
    attachTerritoryUI();
}

function loadTerritories() {
    chrome.storage.local.get(['territories'], (res) => {
        territories = res.territories || [
            { id: 'northeast', name: 'Northeast US', cities: [], color: '#3b82f6' },
            { id: 'southeast', name: 'Southeast US', cities: [], color: '#10b981' },
            { id: 'midwest', name: 'Midwest US', cities: [], color: '#f59e0b' },
            { id: 'west', name: 'West Coast', cities: [], color: '#ef4444' }
        ];
        saveTerritories();
    });
}

function saveTerritories() {
    chrome.storage.local.set({ territories });
}

/**
 * Assigns a lead to a territory
 * @param {string} leadId - Lead ID
 * @param {string} territoryId - Territory ID
 */
export async function assignLeadToTerritory(leadId, territoryId) {
    const leads = await window.db.getAllLeads();
    const lead = leads.find(l => l.id === leadId);

    if (lead) {
        lead.territory = territoryId;
        await window.db.addLead(lead);
    }
}

/**
 * Auto-assigns territories based on city
 * @param {Object} lead - Lead object
 * @returns {string|null} Territory ID
 */
export function autoAssignTerritory(lead) {
    if (!lead.city) return null;

    const city = lead.city.toLowerCase();

    for (const territory of territories) {
        if (territory.cities.some(c => city.includes(c.toLowerCase()))) {
            return territory.id;
        }
    }

    return null;
}

/**
 * Gets territory distribution stats
 * @param {Array} leads - All leads  
 * @returns {Array} Territory stats
 */
export function getTerritoryStats(leads) {
    const stats = territories.map(territory => ({
        ...territory,
        leadCount: 0,
        totalScore: 0,
        avgScore: 0,
        closedCount: 0
    }));

    const unassigned = {
        id: 'unassigned',
        name: 'Unassigned',
        leadCount: 0,
        totalScore: 0,
        avgScore: 0,
        closedCount: 0,
        color: '#64748b'
    };

    leads.forEach(lead => {
        const territoryId = lead.territory || 'unassigned';
        const stat = stats.find(s => s.id === territoryId) || unassigned;

        stat.leadCount++;
        stat.totalScore += lead.masterScore || 0;
        if (lead.status === 'CLOSED') stat.closedCount++;
    });

    // Calculate averages
    [...stats, unassigned].forEach(stat => {
        stat.avgScore = stat.leadCount > 0 ? Math.round(stat.totalScore / stat.leadCount) : 0;
        stat.closeRate = stat.leadCount > 0 ? Math.round((stat.closedCount / stat.leadCount) * 100) : 0;
    });

    return [...stats, unassigned].filter(s => s.leadCount > 0);
}

/**
 * Adds a new territory
 * @param {string} name - Territory name
 * @param {Array} cities - List of cities
 * @param {string} color - Hex color
 */
export function addTerritory(name, cities = [], color = '#3b82f6') {
    const id = name.toLowerCase().replace(/\s+/g, '-');

    territories.push({
        id,
        name,
        cities,
        color,
        createdAt: new Date().toISOString()
    });

    saveTerritories();
    return id;
}

/**
 * Updates territory cities
 * @param {string} territoryId  
 * @param {Array} cities
 */
export function updateTerritoryCities(territoryId, cities) {
    const territory = territories.find(t => t.id === territoryId);
    if (territory) {
        territory.cities = cities;
        saveTerritories();
    }
}

/**
 * Deletes a territory
 * @param {string} territoryId
 */
export function deleteTerritory(territoryId) {
    territories = territories.filter(t => t.id !== territoryId);
    saveTerritories();
}

function attachTerritoryUI() {
    // This will be called from settings.js
    renderTerritoryManager();
}

function renderTerritoryManager() {
    const container = document.getElementById('territory-manager-list');
    if (!container) return;

    container.innerHTML = '';

    if (territories.length === 0) {
        container.innerHTML = '<p style="font-size:11px; color:var(--text-muted); text-align:center; padding:20px;">No territories yet. Add your first territory above!</p>';
        return;
    }

    territories.forEach(territory => {
        const card = document.createElement('div');
        card.className = 'territory-card';
        card.style.borderLeftColor = territory.color;

        card.innerHTML = `
            <div class="territory-header">
                <div class="territory-name">
                    <span class="territory-color-dot" style="background:${territory.color};"></span>
                    ${territory.name}
                </div>
                <button class="btn-sm btn-danger btn-delete-territory" data-id="${territory.id}">✕</button>
            </div>
            <div class="territory-cities">
                ${territory.cities.length > 0 ? territory.cities.join(', ') : 'No cities assigned'}
            </div>
            <button class="btn-sm btn-ghost btn-edit-territory" data-id="${territory.id}">Edit Cities</button>
        `;

        container.appendChild(card);
    });

    // Attach listeners
    document.querySelectorAll('.btn-delete-territory').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.target.dataset.id;
            if (confirm('Delete this territory?')) {
                deleteTerritory(id);
                renderTerritoryManager();
            }
        });
    });

    document.querySelectorAll('.btn-edit-territory').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.target.dataset.id;
            const territory = territories.find(t => t.id === id);
            if (!territory) return;

            const citiesStr = prompt('Enter cities (comma-separated):', territory.cities.join(', '));
            if (citiesStr !== null) {
                const cities = citiesStr.split(',').map(c => c.trim()).filter(c => c.length > 0);
                updateTerritoryCities(id, cities);
                renderTerritoryManager();
            }
        });
    });
}

// Export
window.TerritoryManager = {
    setupTerritoryManager,
    assignLeadToTerritory,
    autoAssignTerritory,
    getTerritoryStats,
    addTerritory,
    updateTerritoryCities,
    deleteTerritory
};
