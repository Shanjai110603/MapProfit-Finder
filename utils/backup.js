// ==========================================
// BACKUP & RESTORE UTILITY
// ==========================================

/**
 * Creates a full backup of all extension data
 * @returns {Object} Backup data object
 */
export async function createBackup() {
    const backup = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        data: {}
    };

    // Get all leads from IndexedDB
    const leads = await window.db.getAllLeads();
    backup.data.leads = leads;

    // Get all chrome.storage.local data
    const storageData = await chrome.storage.local.get(null);
    backup.data.settings = storageData;

    // Calculate size
    const sizeBytes = new Blob([JSON.stringify(backup)]).size;
    backup.sizeBytes = sizeBytes;
    backup.sizeMB = (sizeBytes / (1024 * 1024)).toFixed(2);

    return backup;
}

/**
 * Restores data from backup
 * @param {Object} backup - Backup data object
 * @returns {Object} Restore result with counts
 */
export async function restoreBackup(backup) {
    if (!backup || !backup.data) {
        throw new Error('Invalid backup format');
    }

    const result = {
        leadsRestored: 0,
        settingsRestored: 0,
        errors: []
    };

    try {
        // Restore leads
        if (backup.data.leads && Array.isArray(backup.data.leads)) {
            for (const lead of backup.data.leads) {
                try {
                    await window.db.addLead(lead);
                    result.leadsRestored++;
                } catch (err) {
                    result.errors.push(`Failed to restore lead: ${lead.businessName}`);
                }
            }
        }

        // Restore settings
        if (backup.data.settings) {
            await chrome.storage.local.set(backup.data.settings);
            result.settingsRestored = Object.keys(backup.data.settings).length;
        }

    } catch (err) {
        result.errors.push(`Restore error: ${err.message}`);
    }

    return result;
}

/**
 * Downloads backup as JSON file
 * @param {Object} backup - Backup data
 * @param {string} filename - Optional custom filename
 */
export function downloadBackup(backup, filename) {
    const defaultFilename = `mapprofit-backup-${new Date().toISOString().split('T')[0]}.json`;
    const content = JSON.stringify(backup, null, 2);

    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || defaultFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Loads backup from file
 * @param {File} file - Backup file
 * @returns {Promise<Object>} Parsed backup data
 */
export function loadBackupFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (e) => {
            try {
                const backup = JSON.parse(e.target.result);
                resolve(backup);
            } catch (err) {
                reject(new Error('Invalid backup file format'));
            }
        };

        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsText(file);
    });
}

/**
 * Auto-backup check (should be called periodically)
 * @returns {boolean} True if backup is recommended
 */
export async function shouldBackup() {
    const settings = await chrome.storage.local.get(['lastBackup', 'backupReminderDays']);
    const reminderDays = settings.backupReminderDays || 7;
    const lastBackup = settings.lastBackup ? new Date(settings.lastBackup) : null;

    if (!lastBackup) return true;

    const daysSinceBackup = (Date.now() - lastBackup.getTime()) / (1000 * 60 * 60 * 24);
    return daysSinceBackup >= reminderDays;
}

/**
 * Marks backup as completed
 */
export async function markBackupCompleted() {
    await chrome.storage.local.set({ lastBackup: new Date().toISOString() });
}

/**
 * Clears all extension data (for fresh start)
 * @param {boolean} confirm - Must be true to proceed
 */
export async function clearAllData(confirm = false) {
    if (!confirm) {
        throw new Error('Must confirm data deletion');
    }

    // Clear IndexedDB
    await window.db.clearAllLeads?.();

    // Clear chrome.storage
    await chrome.storage.local.clear();

    return { success: true, message: 'All data cleared' };
}

// Export
window.BackupRestore = {
    createBackup,
    restoreBackup,
    downloadBackup,
    loadBackupFile,
    shouldBackup,
    markBackupCompleted,
    clearAllData
};
