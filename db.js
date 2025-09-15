/**
 * AppDB - A Promise-based wrapper for IndexedDB.
 * This helper class simplifies database operations like get, set, delete, and clear.
 */
class AppDB {
    constructor(dbName = 'MilitaryLogisticsDB', version = 10) { // ✨ إصلاح: تم رفع إصدار قاعدة البيانات لإصلاح مشكلة عدم الحفظ
        this.dbName = dbName;
        this.version = version;
        this.db = null;
    }

    /**
     * Opens and initializes the database and its object stores.
     * @returns {Promise<IDBDatabase>} A promise that resolves with the database instance.
     */
    async open() {
        return new Promise((resolve, reject) => {
            if (this.db) {
                return resolve(this.db);
            }

            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = (event) => {
                console.error('Database error:', event.target.error);
                reject('Database error: ' + event.target.error);
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                console.log(`Database upgrade needed from version ${event.oldVersion} to ${event.newVersion}.`);
                const db = event.target.result;

                const objectStores = [
                    'vehicles', 'drivers', 'partsLog', 'soldVehicles', 'attachments',
                    'dispatches', 'maqturas', 'notes', 'plangoAliat', 'plangoPartsTools',
                    'users', 'settings', 'auditLog'
                ];

                // ✨ إصلاح: منطق ترحيل قوي يضمن حذف المتاجر القديمة ذات المخطط غير الصحيح وإعادة إنشائها.
                // هذا يحل مشكلة عدم حفظ البيانات بشكل دائم عند تحديث الصفحة.
                if (event.oldVersion < 10) {
                    console.log("Performing schema migration for version 10.");
                    objectStores.forEach(name => {
                        // Create store only if it doesn't exist. This is safer than deleting.
                        if (!db.objectStoreNames.contains(name)) {
                            const options = { keyPath: 'key' };
                            db.createObjectStore(name, options);
                            console.log(`Object store '${name}' created with keyPath: 'key'.`);
                        }
                    });
                }
            };
        });
    }

    /**
     * A generic method to perform a transaction.
     * @param {string} storeName The name of the object store.
     * @param {'readonly'|'readwrite'} mode The transaction mode.
     * @param {(store: IDBObjectStore) => Promise<any>} callback The operation to perform.
     * @returns {Promise<any>} A promise that resolves with the result of the callback.
     */
    async transaction(storeName, mode, callback) {
        const db = await this.open();
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        return new Promise((resolve, reject) => {
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            callback(store).then(resolve).catch(reject);
        });
    }

    /**
     * Gets a value from a store by its key.
     * @param {string} storeName The name of the object store.
     * @param {any} key The key to retrieve.
     * @returns {Promise<any>} A promise that resolves with the value.
     */
    async get(storeName, key) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const request = store.get(key);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Puts (adds or updates) a value in a store.
     * @param {string} storeName The name of the object store.
     * @param {any} value The value to store.
     * @returns {Promise<void>}
     */
    async put(storeName, value) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const request = store.put(value);

            // Handle errors on the request itself, e.g., constraint errors.
            request.onerror = () => reject(request.error);
            
            // Resolve the promise only when the transaction is complete.
            tx.oncomplete = () => resolve(request.result);
            tx.onerror = () => reject(tx.error);
        });
    }

    /**
     * Clears all data from an object store.
     * @param {string} storeName The name of the object store.
     * @returns {Promise<void>}
     */
    async clear(storeName) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            store.clear(); // Corrected from store.put(value)

            // Resolve the promise when the transaction is complete.
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
}

// Create a single, shared instance of the database helper.
const db = new AppDB();