/**
 * Local Mini CRM - IndexedDB Wrapper
 * Constraints: No external database. Local storage only.
 */

const DB_NAME = 'ClientAcquisitionDB';
const DB_VERSION = 1;
const STORE_NAME = 'leads';

class DB {
    constructor() {
        this.db = null;
    }

    async open() {
        if (this.db) return this.db;

        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                    store.createIndex('status', 'status', { unique: false });
                    store.createIndex('score', 'masterScore', { unique: false });
                }
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onerror = (event) => {
                console.error('IndexedDB error:', event.target.error);
                reject(event.target.error);
            };
        });
    }

    async addLead(lead) {
        await this.open();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            // Ensure ID
            if (!lead.id) lead.id = lead.businessName + '_' + Date.now();

            const request = store.add(lead);

            request.onsuccess = () => resolve(lead.id);
            request.onerror = (e) => {
                // Ignore duplicate key errors (already scraped)
                if (e.target.error.name === 'ConstraintError') {
                    resolve(null);
                } else {
                    reject(e.target.error);
                }
            };
        });
    }

    async getAllLeads() {
        await this.open();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(e.target.error);
        });
    }

    async updateLeadStatus(id, status) {
        await this.open();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            const getReq = store.get(id);
            getReq.onsuccess = () => {
                const data = getReq.result;
                if (data) {
                    data.status = status;
                    data.updatedAt = new Date().toISOString();
                    store.put(data).onsuccess = () => resolve(true);
                } else {
                    resolve(false);
                }
            };
            getReq.onerror = (e) => reject(e.target.error);
        });
    }

    async deleteLead(id) {
        await this.open();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const req = store.delete(id);
            req.onsuccess = () => resolve(true);
            req.onerror = (e) => reject(e.target.error);
        });
    }
}

// Export
const dbInstance = new DB();
export default dbInstance;
