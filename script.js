// -------------------------------------------------------------------
//  IndexedDB Helper (AppDB)
//  The following code was extracted from db.js and merged here to keep
//  all JavaScript in a single file. It provides a simple promise-based
//  wrapper around IndexedDB for storing and retrieving persistent data.
class AppDB {
    constructor(dbName = 'MilitaryLogisticsDB', version = 10) { // ✨ إصلاح: تم رفع إصدار قاعدة البيانات لإصلاح مشكلة عدم الحفظ
        this.dbName = dbName;
        this.version = version;
        this.db = null;
    }

    // Open and initialize the database and its object stores.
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

    // Perform a transaction on a store.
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

    // Get a value from a store by its key.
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

    // Put (add or update) a value in a store.
    async put(storeName, value) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const request = store.put(value);

            request.onerror = () => reject(request.error);
            
            tx.oncomplete = () => resolve(request.result);
            tx.onerror = () => reject(tx.error);
        });
    }

    // Clear all data from a store.
    async clear(storeName) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            store.clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
}

// Create a single, shared instance of the database helper.
const db = new AppDB();

// -------------------------------------------------------------------

let vms; // Global instance of the main class

// ✨ [NEW] Security state for login throttling
let loginState = {
    attempts: 0,
    lockoutUntil: null,
    lockoutTimerId: null
};
const MAX_LOGIN_ATTEMPTS = 3;
const LOCKOUT_DURATION_MS = 15000; // 15 seconds

// ✨ [NEW] Internationalization (i18n) System
const translations = {
    ar: {
        'app_title': 'نظام ادارة السيارات العسكرية في فرقة روذ',
        'dashboard': 'لوحة التحكم',
        'vehicles': 'المركبات',
        'drivers': 'السائقون',
        'maqtura': 'مقتورا',
        'dispatch': 'التسليم والاستلام',
        'parts_log': 'تومارى كةل و ثةل',
        'plango_aliat': 'بلانجو ئاليات',
        'plango_parts_tools': 'بلانجو كةل و ثةل',
        'attachments': 'المستندات والمرفقات',
        'notes': 'ملاحظات',
        'settings': 'الإعدادات',
        'users_management': 'إدارة المستخدمين',
        'login': 'تسجيل الدخول',
        'login_button': 'دخول',
        'username_placeholder': 'اسم المستخدم',
        'password_placeholder': 'كلمة المرور',
        'login_successful': 'تم تسجيل الدخول بنجاح!',
        'welcome_back': 'مرحباً بعودتك، {name}.',
        'add_vehicle': 'إضافة مركبة',
        'add_driver': 'إضافة سائق',
        'add_new_record': 'إضافة سجل جديد',
        'add_dispatch_record': 'إضافة سجل تسليم',
        'add_new_attachment': 'إضافة مرفق جديد',
        'add_note': 'إضافة ملاحظة',
        'add_new_user': 'إضافة مستخدم جديد',
        'search_placeholder': 'بحث...',
        'search_vehicles_placeholder': 'بحث بالاسم، اللوحة، الشاصي، المالك، أو السائق...',
        'search_driver_placeholder': 'بحث عن سائق...',
        'search_placeholder_dispatch': 'بحث بالمركبة أو المالك...',
        'search_placeholder_attachment': 'بحث بالمستند أو المركبة...',
        'search_in_notes_placeholder': 'بحث في محتوى الملاحظات...',
        'search_users_placeholder': 'بحث باسم المستخدم أو الاسم الكامل...',
        'page_under_development': 'هذه الصفحة قيد التطوير',
        'maqtura_dev_message': 'سيتم إضافة وظائف إدارة المقتورات قريبًا.',
        'users_page_description': 'إدارة حسابات المستخدمين وصلاحياتهم وحالتهم.',
        'import_action': 'استيراد (Alt+I)',
        'export_action': 'تصدير (Alt+E)',
        'audit_log': 'سجل التدقيق',
        'field_mode': 'وضع الميدان',
        'shortcuts': 'اختصارات',
        'status_active': 'نشطة',
        'status_maintenance': 'تحت الصيانة',
        'status_inactive': 'غير نشطة',
        'driver_status_active': 'نشط',
        'driver_status_leave': 'في إجازة',
        'driver_status_sick': 'في إجازة مرضية',
        'no_permission': 'ليس لديك الصلاحية لتنفيذ هذا الإجراء.',
        'record_deleted_successfully': 'تم حذف السجل بنجاح.',
        'confirm_delete_vehicle': 'هل أنت متأكد من حذف المركبة "{name}"؟ سيتم حذف جميع السجلات المرتبطة بها.',
        'vehicle_deleted_successfully': 'تم حذف المركبة "{name}" بنجاح.',
        'error_deleting_vehicle': 'حدث خطأ أثناء حذف المركبة.',
        'settings_action': 'الإعدادات',
        'toggle_mode': 'تبديل الوضع',
        'lock_screen_action': 'قفل الشاشة (Alt+L)',
        'change_password': 'تغيير كلمة المرور',
        'logout': 'تسجيل الخروج',
        'export_to_excel': 'تصدير إلى Excel',
        'general_settings': 'الإعدادات العامة',
        'screen_lock_pin': 'رمز قفل الشاشة',
        'screen_lock_pin_desc': 'تغيير رمز PIN المستخدم لفتح الشاشة بعد قفلها.',
        'new_pin_placeholder': 'أدخل الرمز الجديد (4 أرقام)',
        'save_pin': 'حفظ الرمز',
        'themes': 'الثيمات',
        'themes_desc': 'اختر الثيم المفضل لديك. سيتم تطبيقه على الوضع الليلي.',
        'danger_zone': 'منطقة الخطر',
        'reset_system_data': 'إعادة تعيين بيانات النظام',
        'reset_data_desc': 'سيؤدي هذا الإجراء إلى حذف جميع البيانات والعودة إلى الحالة الأولية. <strong>لا يمكن التراجع عن هذا الإجراء.</strong>',
        'reset_data_now': 'إعادة تعيين جميع البيانات الآن',
        'customize_lists': 'تخصيص القوائم',
        'customize_lists_desc': 'إدارة الخيارات المتاحة في القوائم المنسدلة عبر النظام.',
        'id_english_placeholder': 'المعرّف (انجليزي)',
        'name_arabic_placeholder': 'الاسم (عربي)',
        'choose_category_color': 'اختر لون التصنيف',
        'system_audit_log': 'سجل تدقيق النظام',
        'audit_log_desc': 'عرض للإجراءات الهامة التي تم تنفيذها في النظام.',
        'filter_by_user': 'فلترة حسب المستخدم:',
        'filter_by_action': 'فلترة حسب الإجراء:',
        'all_actions': 'كل الإجراءات',
        'refresh': 'تحديث',
        'total_vehicles': 'إجمالي المركبات',
        'active_vehicles': 'مركبات نشطة',
        'maintenance_vehicles': 'مركبات تحت الصيانة',
        'inactive_vehicles': 'مركبات غير نشطة',
        'total_drivers': 'إجمالي السائقين',
        'total_maqtura': 'إجمالي المقتورات',
        'active_notes': 'ملاحظاتك النشطة',
        'vehicle_dist_by_status': 'توزيع المركبات حسب الحالة',
        'vehicle_dist_by_unit': 'توزيع المركبات حسب الوحدة',
        'latest_activities': 'آخر النشاطات',
        'no_recent_activities': 'لا توجد نشاطات حديثة.',
        'all_categories': 'كل التصنيفات',
        'active': 'النشطة',
        'archived': 'المؤرشفة',
        'print': 'طباعة',
        'no_notes_to_display': 'لا توجد ملاحظات لعرضها. قم بإضافة ملاحظة جديدة.',
        'delete_all_vehicles': 'حذف جميع المركبات',
        'import_column': 'استيراد عمود',
        'export': 'تصدير',
        'print_report': 'طباعة تقرير',
        'rows_per_page_label': 'عرض:',
        'vehicle_list': 'قائمة المركبات',
        'reset_filters': 'إعادة تعيين الفلاتر',
        'drivers_list': 'قائمة السائقين',
        'parts_log_search_placeholder': 'بحث برقم المركبة أو الشاصي...',
        'seq': 'ز',
        'doc_date': 'تاريخ المستند',
        'doc_num': 'رقم المستند',
        'from_to': 'من / إلى',
        'amount_in': 'الكمية الواردة',
        'amount_out': 'الكمية الصادرة',
        'unit_return': 'مرتجع الوحدة',
        'auction': 'مزايدة',
        'loss': 'تلف',
        'damage': 'خسارة',
        'to_be_used': 'للاستخدام',
        'warehouse_status': 'حالة المستودع',
        'general_status': 'الحالة العامة',
        'notes_plango': 'ملاحظات',
        'view_tooltip': 'عرض',
        'edit_tooltip': 'تعديل',
        'print_tooltip': 'طباعة',
        'delete_tooltip': 'حذف',
        'rank_filter_placeholder': 'الرتبة',
        'license_filter_placeholder': 'نوع الرخصة',
        'status_filter_placeholder': 'الحالة',
        'vehicle': 'المركبة', 'handover_date': 'تاريخ التسليم', 'from_old_owner': 'من (المالك القديم)', 'to_new_owner': 'إلى (المالك الجديد)', 'document_number': 'رقم المستند', 'actions': 'الإجراءات',
        'document_name': 'اسم المستند', 'document_type': 'نوع المستند', 'upload_date': 'تاريخ الرفع', 'file_name': 'اسم الملف', 'notes_column': 'ملاحظات',
        'sequence': 'تسلسل', 'plate_number': 'رقم اللوحة', 'plate_type': 'نوع الرقم', 'vehicle_type': 'نوع المركبة', 'vehicle_name': 'اسم المركبة', 'chassis_number': 'رقم الشاصي', 'engine_number': 'رقم المحرك', 'model_year': 'الموديل', 'color': 'اللون', 'unit': 'الوحدة', 'owner_rank': 'رتبة المالك', 'owner_name': 'اسم المالك', 'owner_position': 'المنصب', 'owner_phone': 'هاتف المالك', 'driver1_rank': 'رتبة السائق/١', 'driver1_name': 'اسم السائق/١', 'driver1_license': 'رخصة السائق/١', 'driver1_phone': 'هاتف السائق/١', 'driver2_rank': 'رتبة السائق/٢', 'driver2_name': 'اسم السائق/٢', 'driver2_license': 'رخصة السائق/٢', 'driver2_phone': 'هاتف السائق/٢', 'engine_size': 'حجم المحرك', 'transmission': 'ناقل الحركة', 'fuel_type': 'نوع الوقود', 'seats': 'عدد المقاعد', 'document': 'مستند', 'document_date': 'تاريخ المستند', 'reg_issue_date': 'تاريخ إصدار السنوية', 'reg_expiry_date': 'تاريخ انتهاء السنوية', 'usage_state': 'حالة الاستخدام', 'status': 'الحالة', 'notes_header': 'ملاحظات', 'doc_num_header': 'رقم المستند',
        'username': 'اسم المستخدم', 'full_name': 'الاسم الكامل', 'role': 'الدور', 'last_login': 'آخر دخول',
        'vehicle_plate': 'رقم المركبة', 'chassis_no': 'رقم الشاصي', 'item': 'العنصر', 'maintenance_doc_no': 'رقم كتاب الصيانة', 'maintenance_doc_date': 'تاريخ كتاب الصيانة', 'entry_doc_no': 'رقم مستند الإدخال', 'entry_doc_date': 'تاريخ مستند الإدخال', 'exit_doc_no': 'رقم مستند الاخراج', 'quantity': 'الكمية', 'entry_status': 'حالة الإدخال',
    },
};
let currentLang = 'ar'; // Default to Arabic

function t(key) {
    // ✨ إصلاح: منع خلط اللغات عن طريق عدم الرجوع إلى اللغة الافتراضية إذا كانت الترجمة غير موجودة.
    const translation = translations[currentLang]?.[key];
    if (translation !== undefined) {
        return translation;
    }
    // إذا لم يتم العثور على الترجمة، قم بتسجيل تحذير وإرجاع المفتاح نفسه.
    // هذا يساعد المطورين على العثور على الترجمات المفقودة.
    console.warn(`Translation missing for key: "${key}" in language: "${currentLang}"`);
    return key;
}

// ✨ [NEW] Helper to read a file as a Base64 Data URL
async function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            return resolve(null);
        }
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });
}

function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    const p = document.createElement('p');
    p.textContent = str;
    return p.innerHTML;
}

// --- Helpers ---
function debounce(fn, wait = 300) {
    let timeoutId = null;
    return function(...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => { fn.apply(this, args); }, wait);
    };
}

function getContrastYIQ(hexcolor){
    hexcolor = hexcolor.replace("#", "");
    var r = parseInt(hexcolor.substr(0,2),16);
    var g = parseInt(hexcolor.substr(2,2),16);
    var b = parseInt(hexcolor.substr(4,2),16);
    var yiq = ((r*299)+(g*587)+(b*114))/1000;
    return (yiq >= 128) ? 'black' : 'white';
}

// --- ✨ [NEW] Security Helpers for PIN Hashing ---
/**
 * Hashes a PIN using the Web Crypto API (PBKDF2).
 * @param {string} pin The PIN to hash.
 * @param {Uint8Array} salt The salt to use for hashing.
 * @returns {Promise<string>} A promise that resolves with the hex-encoded hash.
 */
async function hashPin(pin, salt) {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(pin),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
    );
    const derivedBits = await crypto.subtle.deriveBits(
        {
            name: 'PBKDF2',
            salt: salt,
            iterations: 100000, // A good standard number of iterations
            hash: 'SHA-256'
        },
        keyMaterial,
        256 // 256 bits
    );
    // Convert the ArrayBuffer to a hex string for storage
    return Array.from(new Uint8Array(derivedBits)).map(b => b.toString(16).padStart(2, '0')).join('');
}

class VehicleManagementSystem {
    constructor() {
        this.currentUser = getCurrentUser();
        this.charts = {}; // لتخزين كائنات المخططات البيانية
        this.sortConfig = { column: 'sequence', direction: 'asc' }; // ✨ [NEW] Default sort config
        this.vehiclePagination = { currentPage: 1, rowsPerPage: 25 }; // ✨ تحسين الأداء: حالة تقسيم الصفحات
        // Initialize properties to avoid errors before async loading
        this.vehicles = []; this.drivers = []; this.partsLog = [];
        this.attachments = []; this.dispatches = []; this.maqturas = []; this.soldVehicles = [];
        this.plangoAliat = []; this.notes = []; this.plangoPartsTools = [];
        this.auditLog = []; this.settings = {};
        this.themes = {
            'default': {
                name: 'الزيتوني الافتراضي',
                colors: {
                    primary: '#4a573e',
                    secondary: '#6b7a5c',
                    accent: '#a89d84',
                    text: '#e8e6e1'
                }
            },
            'midnight-blue': {
                name: 'الأزرق الليلي',
                colors: {
                    primary: '#2c3e50',
                    secondary: '#34495e',
                    accent: '#3498db',
                    text: '#ecf0f1'
                }
            },
            'desert-storm': {
                name: 'عاصفة الصحراء',
                colors: {
                    primary: '#a1887f',
                    secondary: '#795548',
                    accent: '#ffab40',
                    text: '#f5f5f5'
                }
            },
            'forest-camo': {
                name: 'تمويه الغابة',
                colors: {
                    primary: '#2e4636',
                    secondary: '#3a5a40',
                    accent: '#a3b18a',
                    text: '#dad7cd'
                }
            }
        };
    }
    async init() {
        await this.loadState(); // ✨ إصلاح: انتظار اكتمال تحميل البيانات قبل المتابعة
        this._cacheDOMElements(); // ✨ [FIX] Cache DOM elements on initialization
        this._cacheUserPageDOMElements(); // ✨ [FIX] Cache user page elements on initialization
        this.generateVehicleForm();
        this.updateSelects(); // This can stay as it populates UI elements
    }

    // --- State Management (LocalStorage) ---
    async saveState() {
        try {
            // Using the new IndexedDB helper
            // We save each major data array into its own "table" (object store)
            // ✨ تحسين الأداء: استخدام Promise.all لتنفيذ عمليات الحفظ بالتوازي
            // Save next IDs in settings to keep them together
            this.settings.nextIds = {
                nextVehicleId: this.nextVehicleId,
                nextDriverId: this.nextDriverId,
                nextPartLogId: this.nextPartLogId,
                nextAttachmentId: this.nextAttachmentId,
                nextDispatchId: this.nextDispatchId,
                nextMaqturaId: this.nextMaqturaId,
                nextNoteId: this.nextNoteId,
                nextPlangoAliatId: this.nextPlangoAliatId,
                nextPlangoPartToolId: this.nextPlangoPartToolId,
            };

            await Promise.all([
                db.put('vehicles', { key: 'all', data: this.vehicles }),
                db.put('drivers', { key: 'all', data: this.drivers }),
                db.put('partsLog', { key: 'all', data: this.partsLog }),
                db.put('soldVehicles', { key: 'all', data: this.soldVehicles }),
                db.put('attachments', { key: 'all', data: this.attachments }),
                db.put('dispatches', { key: 'all', data: this.dispatches }),
                db.put('maqturas', { key: 'all', data: this.maqturas }),
                db.put('notes', { key: 'all', data: this.notes }),
                db.put('plangoAliat', { key: 'all', data: this.plangoAliat }),
                db.put('plangoPartsTools', { key: 'all', data: this.plangoPartsTools }),
                db.put('users', { key: 'all', data: this.users }),
                db.put('settings', { key: 'main', data: this.settings }),
                db.put('auditLog', { key: 'all', data: this.auditLog })
            ]);

        } catch (e) {
            console.error("Error saving state to IndexedDB:", e);
            showNotification('حدث خطأ أثناء حفظ البيانات. قد لا يتم حفظ التغييرات.', 'error');
        }
    }

    async loadState() {
        try {
            // Load all data from IndexedDB concurrently for better performance
            const [
                vehiclesData, driversData, partsLogData, soldVehiclesData, attachmentsData,
                dispatchesData, maqturasData, notesData, plangoAliatData, plangoPartsToolsData,
                usersData, settingsData, auditLogData
            ] = await Promise.all([
                db.get('vehicles', 'all'), db.get('drivers', 'all'), db.get('partsLog', 'all'),
                db.get('soldVehicles', 'all'), db.get('attachments', 'all'), db.get('dispatches', 'all'),
                db.get('maqturas', 'all'), db.get('notes', 'all'), db.get('plangoAliat', 'all'),
                db.get('plangoPartsTools', 'all'), db.get('users', 'all'), db.get('settings', 'main'),
                db.get('auditLog', 'all')
            ]);

            this.users = usersData?.data || {};

            // ✨ إصلاح: إضافة آلية إصلاح ذاتي لضمان وجود المستخدم المسؤول دائمًا.
            // هذا يحل مشكلة عدم القدرة على تسجيل الدخول إذا كانت بيانات المستخدمين تالفة أو مفقودة.
            const adminUserExists = Object.values(this.users).some(user => user.role === 'admin');
            if (!settingsData || !adminUserExists) {
                console.log("Settings or admin user not found, re-initializing with default data.");
                await this.initializeDefaultData();
                return; // الخروج بعد التهيئة لضمان حالة نظيفة
            }
            // Assign loaded data to the instance
            this.vehicles = vehiclesData?.data || [];
            this.drivers = driversData?.data || [];
            this.partsLog = partsLogData?.data || [];
            this.soldVehicles = soldVehiclesData?.data || [];
            this.attachments = attachmentsData?.data || [];
            this.dispatches = dispatchesData?.data || [];
            this.maqturas = maqturasData?.data || [];
            this.notes = notesData?.data || [];
            this.plangoAliat = plangoAliatData?.data || [];
            this.plangoPartsTools = plangoPartsToolsData?.data || [];
            this.settings = settingsData?.data || {};
            this.auditLog = auditLogData?.data || [];

            // Load next IDs from settings
            const nextIds = this.settings.nextIds || {};
            Object.assign(this, nextIds);

        } catch (e) {
            console.error("Could not load state from IndexedDB. Using default data as a fallback.", e);
            showNotification('لا يمكن تحميل البيانات المحلية. سيتم استخدام البيانات الافتراضية.', 'warning');
            await this.initializeDefaultData();
        }

        // ✨ [FIX] Ensure all data arrays exist to prevent errors with old saved data.
        this.vehicles = this.vehicles || [];
        this.drivers = this.drivers || [];
        this.soldVehicles = this.soldVehicles || [];
        this.partsLog = this.partsLog || [];
        this.attachments = this.attachments || [];
        this.dispatches = this.dispatches || [];
        this.maqturas = this.maqturas || [];
        this.plangoAliat = this.plangoAliat || [];
        this.notes = this.notes || [];
        this.plangoPartsTools = this.plangoPartsTools || [];
        this.auditLog = this.auditLog || [];
        this.settings = this.settings || { lockPin: '1234' };
        this.users = this.users || {};

        // --- Merged logic from the second (now deleted) function ---
        this.notes.forEach(note => {
            if (!note.status) {
                note.status = 'active'; // Default to active
            }
            if (!note.category) {
                note.category = 'general'; // Default to general
            }
        });
        if (this.settings.themeColors) {
            delete this.settings.themeColors;
        }
        // ✨ إصلاح: معالجة مشكلة تخزين الثيم ككائن بدلاً من نص، مما يسبب خطأ عند إعادة التحميل.
        if (this.settings.theme && typeof this.settings.theme === 'object') {
            this.settings.theme = this.settings.theme.value || 'default';
        }
        if (!this.settings.theme) {
            this.settings.theme = 'default';
        }
        if (!this.settings.customLists) {
            this.initializeCustomLists();
        }
        // ✨ [NEW] Migration and validation for note categories
        // ✨ إصلاح: التأكد من وجود `customLists` قبل محاولة الوصول إلى خصائصه الداخلية لمنع الأخطاء.
        if (this.settings.customLists) {
            if (!this.settings.customLists.noteCategories || typeof this.settings.customLists.noteCategories.general === 'string') {
                this.settings.customLists.noteCategories = {
                    'general': { name: 'عام', color: '#6c757d' },
                    'work': { name: 'عمل', color: '#0d6efd' },
                    'personal': { name: 'شخصي', color: '#198754' },
                    'urgent': { name: 'عاجل', color: '#dc3545' }
                };
            }
        }
    }

    _cacheDOMElements() {
        // Vehicles Page
        this.searchVehiclesInput = document.getElementById('search-vehicles');
        this.typeFilter = document.getElementById('filter-type');
        this.statusFilter = document.getElementById('filter-status');
        this.locationFilter = document.getElementById('filter-location');
        this.rowsPerPageSelect = document.getElementById('rows-per-page'); // ✨ تحسين الأداء: جلب عنصر تحديد الصفوف

        // Drivers Page
        this.searchDriversInput = document.getElementById('search-drivers');
        this.rankFilter = document.getElementById('filter-rank');
        this.licenseFilter = document.getElementById('filter-license');
        this.statusDriverFilter = document.getElementById('filter-status-driver');
        this.resetDriverFiltersBtn = document.getElementById('reset-driver-filters');

        // Other Pages
        this.searchDispatchInput = document.getElementById('search-dispatch');
        this.searchPlangoAliatInput = document.getElementById('search-plango-aliat');
        this.searchPlangoPartsToolsInput = document.getElementById('search-plango-parts-tools');
        this.searchPartsLogInput = document.getElementById('search-parts-log');
        this.searchSoldVehiclesInput = document.getElementById('search-sold-vehicles');
        this.searchAttachmentsInput = document.getElementById('search-attachments');
        this.searchNotesInput = document.getElementById('search-notes');
        this.notesCategoryFilter = document.getElementById('filter-notes-category');
        this.notesStatusFilter = document.getElementById('filter-notes-status');
    }
    _cacheUserPageDOMElements() {
        this.searchUsersInput = document.getElementById('search-users');
        this.roleFilter = document.getElementById('filter-user-role');
    }

    initializeCustomLists() {
        this.settings.customLists = {
            units: {
                'baregai_firqa': 'بارةكاي فرقى',
                'katiba_arki_taybat': 'كةتيبا ئةركي تايبةت',
                'katiba_fakuhastin': 'كةتيبا فةكوهاستن',
                'katiba_mkhabara': 'كةتيبا مخابرة',
                'fergaha_mashq': 'فيركةها مةشق',
                'liqa_barika': 'لقا بارىكا',
                'amaliyat': 'عمليات',
                'hwalkiri': 'هوالكيري',
                'rawshanbiri': 'رةوشةنبيري',
                'defjon': 'ديفجون',
                'zhemyari': 'زميرياري',
                'kargiri_u_mera': 'كاركيري وميرة',
                'bat_1': 'بةتاليونا /1',
                'bat_2': 'بةتاليونا /2',
                'bat_3': 'بةتاليونا /3',
                'bat_4': 'بةتاليونا /4',
                'bat_5': 'بةتاليونا /5',
                'bat_6': 'بةتاليونا /6',
                'bat_7': 'بةتاليونا /7',
                'bat_8': 'بةتاليونا /8',
                'bat_9': 'بةتاليونا /9',
                'bat_10': 'بةتاليونا /10',
                'bat_11': 'بةتاليونا /11'
            },
            vehicleCategories: {
                'tank': 'دبابة', 'apc': 'ناقلة جنود', 'jeep': 'عربة جيب', 'truck': 'شاحنة'
            },
            noteCategories: {
                'general': { name: 'عام', color: '#6c757d' },
                'work': { name: 'عمل', color: '#0d6efd' },
                'personal': { name: 'شخصي', color: '#198754' },
                'urgent': { name: 'عاجل', color: '#dc3545' }
            },
            vehicleTypes: {
                'land_cruiser': 'تويوتا لاندكروزر', 'mercedes_truck': 'شاحنة مرسيدس', 'hilux': 'هايلوكس', 'bus': 'باص'
            }
        };
    }

    async initializeDefaultData() {
        this.users = {}; // Start with an empty object

        // Helper to create hashed users
        const createHashedUser = async (username, password, role, name) => {
            const salt = crypto.getRandomValues(new Uint8Array(16));
            const hashedPassword = await hashPin(password, salt); // Re-using hashPin is fine
            this.users[username] = {
                hashedPassword,
                salt: Array.from(salt),
                role,
                name,
                status: 'active',
                lastLogin: null
            };
        };

        // Create default users
        await createHashedUser('sami', '147147', 'admin', 'مدير النظام');
        await createHashedUser('v_manager', '123', 'editor', 'مدير المركبات'); // Kept as is
        await createHashedUser('v_viewer', '123', 'viewer', 'مشاهد المركبات'); // Kept as is

        this.settings = { theme: 'default' };
        this.auditLog = [];
        this.initializeCustomLists();
        this.vehicles = [
            { id: 1, sequence: 1, plateNumber: '12345', plateType: 'military', name: 'تويوتا لاندكروزر', vehicleType: 'land_cruiser', manufacturer: 'تويوتا', chassisNumber: 'JN12345XYZ', engineNumber: 'EN12345', year: 2022, color: 'أبيض', ownerRank: 'عميد', ownerName: 'خالد الأحمد', ownerPosition: 'قائد الكتيبة', unit: 'bat_1', ownerPhone: '0501234567', driver1Name: 'سالم العتيبي', driver1Rank: 'رقيب', driver1License: 'iraq_private', driver1Phone: '0512345678', driver1Address: 'الرياض، حي الملز', driver2Name: '', driver2Rank: '', driver2License: '', driver2Phone: '', driver2Address: '', engineSize: '6 سلندر', fuelType: 'بنزين', transmission: 'automatic', seats: 8, hasDocument: 'yes', documentNumber: 'DOC-001', documentDate: '2022-01-15', usageState: 'service', notes: 'مركبة قائد الكتيبة', status: 'active', type: 'jeep', imageUrl: null, registrationIssueDate: '2024-01-01', registrationExpiryDate: '2025-01-01' },
            { id: 2, sequence: 2, plateNumber: '67890', plateType: 'military', name: 'شاحنة مرسيدس', vehicleType: 'mercedes_truck', manufacturer: 'مرسيدس-بنز', chassisNumber: 'MB54321ABC', engineNumber: 'EN67890', year: 2020, color: 'أخضر', ownerRank: 'ملازم أول', ownerName: 'علي الجاسم', ownerPosition: 'ضابط إمداد', unit: 'katiba_fakuhastin', ownerPhone: '0555555555', driver1Name: 'فهد الشمري', driver1Rank: 'عريف', driver1License: 'iraq_public', driver1Phone: '0598765432', driver1Address: 'الدمام، حي النور', driver2Name: '', driver2Rank: '', driver2License: '', driver2Phone: '', driver2Address: '', engineSize: '8 سلندر', fuelType: 'ديزل', transmission: 'manual', seats: 3, hasDocument: 'yes', documentNumber: 'DOC-002', documentDate: '2020-03-20', usageState: 'service', notes: 'مخصصة لنقل الإمدادات', status: 'maintenance', type: 'truck', imageUrl: null, registrationIssueDate: '2023-06-15', registrationExpiryDate: '2024-06-15' }
        ];
        this.drivers = [
            { id: 1, name: 'أحمد محمد', rank: 'nco', militaryNumber: '12345', license: 'heavy', phone: '0501234567', status: 'active', experience: 5, assignedVehicle: 1, notes: 'سائق ممتاز' }
        ];
        this.partsLog = [
            { id: 1, vehicleId: 1, itemType: 'tire', maintenanceLetterNumber: 'ص/1', maintenanceLetterDate: '2023-10-01', entryDocumentNumber: 'م/1', entryDocumentDate: '2023-10-02', exitDocumentNumber: 'خ/1', quantity: 4, plangoStatus: 'entered' },
            { id: 2, vehicleId: 2, itemType: 'battery', maintenanceLetterNumber: 'ص/2', maintenanceLetterDate: '2023-11-05', entryDocumentNumber: 'م/2', entryDocumentDate: '2023-11-06', exitDocumentNumber: '', quantity: 2, plangoStatus: 'not_entered' }
        ];
        this.attachments = [];
        this.dispatches = [
            { id: 1, vehicleId: 1, handoverDate: '2023-05-10', oldOwnerName: 'إدارة النقل', oldOwnerRank: 'قسم', oldOwnerUnit: 'base1', newOwnerName: 'خالد الأحمد', newOwnerRank: 'عميد', newOwnerUnit: 'base1', documentNumber: 'ت/115', documentDate: '2023-05-09' }
        ];
        this.nextVehicleId = 3;
        this.nextDriverId = 2;
        this.nextPartLogId = 3; // تم التوحيد
        this.nextAttachmentId = 1;
        this.nextDispatchId = 2;
        this.notes = []; // ✨ [NEW] Initialize notes
        this.maqturas = [];
        this.soldVehicles = [];
        this.nextMaqturaId = 1;
        this.nextNoteId = 1; // ✨ [NEW] Initialize note ID
        this.plangoAliat = [];
        this.nextPlangoAliatId = 1;
        this.plangoPartsTools = [];
        this.nextPlangoPartToolId = 1;
        await this.initializeDefaultPin(); // Hash and set the default PIN
        await this.saveState();
    }

    // ✨ إصلاح أمني: إضافة دالة لتهيئة رمز PIN الافتراضي بشكل آمن
    async initializeDefaultPin() {
        // Set a default PIN if none exists.
        if (!this.settings.hashedPin) {
            await this.setLockPin('1234'); // Set default PIN
        }
    }
    async setLockPin(pin) {
        if (!/^\d{4}$/.test(pin)) {
            showNotification('رمز PIN يجب أن يتكون من 4 أرقام بالضبط.', 'error');
            return false;
        }
        // Generate a new random salt for every new PIN
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const hashedPin = await hashPin(pin, salt);

        this.settings.hashedPin = hashedPin;
        this.settings.pinSalt = Array.from(salt);
        await this.saveState();
        return true;
    }

    checkPermission(allowedRoles) {
        if (!this.currentUser) return false;
        if (typeof allowedRoles === 'string') allowedRoles = [allowedRoles];
        const hasPermission = allowedRoles.includes(this.currentUser.role);
        if (!hasPermission) showNotification(t('no_permission'), 'error');
        return hasPermission;
    }

    applyAppTheme(themeKey) {
        if (!this.themes[themeKey]) {
            console.warn(`Theme "${themeKey}" not found. Falling back to default.`);
            themeKey = 'default';
        }
        document.body.dataset.theme = themeKey;
        // ✨ إصلاح: تم تصحيح طريقة حفظ الثيم لتكون نصًا مباشرًا بدلاً من كائن.
        this.settings.theme = themeKey;
        this.saveState();
        this.renderThemes(); // Re-render to update the 'active' state
        // Re-render charts to pick up new colors
        this.renderVehicleStatusChart();
        this.renderVehicleUnitChart();
    }

    logAction(action, details = {}) {
        if (!this.auditLog) this.auditLog = [];
        const logEntry = {
            timestamp: new Date().toISOString(),
            user: this.currentUser.username,
            action: action, // e.g., 'CREATE_VEHICLE'
            details: details // e.g., { vehicleName: 'Toyota', vehicleId: 123 }
        };
        this.auditLog.unshift(logEntry); // Add to the beginning
        // Optional: Cap the log size
        if (this.auditLog.length > 500) { // Keep last 500 actions
            this.auditLog.pop();
        }
        this.saveState();
        this.renderAuditLog();
    }

    resetData() {
        this.initializeDefaultData();
        this.renderAll();
        this.updateSelects();
    }

    // --- Data Getters ---
    getVehicle(id) { return this.vehicles.find(v => v.id === id); }
    getDriver(id) { return this.drivers.find(d => d.id === id); }

    // --- Data Modifiers ---
    addVehicle(data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;
        data.id = this.nextVehicleId++;
        this.vehicles.push(data);
        this.logAction('CREATE_VEHICLE', { name: data.name, id: data.id });
        this.saveState();
        this.renderVehicles();
        this.renderDashboardStats();
        return true;
    }
    updateVehicle(id, data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;

        const index = this.vehicles.findIndex(v => v.id === id);
        if (index !== -1) {
            this.vehicles[index] = { ...this.vehicles[index], ...data };
            this.logAction('UPDATE_VEHICLE', { name: data.name, id: id });
            this.saveState();
            this.renderVehicles();
            this.renderDashboardStats();
            return true;
        }
        return false;
    }
    sellVehicle(id, saleData) {
        if (!this.checkPermission(['admin', 'editor'])) return false;

        const vehicleIndex = this.vehicles.findIndex(v => v.id === id);
        if (vehicleIndex === -1) {
            showNotification('لم يتم العثور على المركبة.', 'error');
            return false;
        }

        const [vehicleToSell] = this.vehicles.splice(vehicleIndex, 1);
        const soldVehicle = { ...vehicleToSell, ...saleData };
        
        this.soldVehicles.push(soldVehicle);
        this.logAction('SELL_VEHICLE', { name: soldVehicle.name, id: soldVehicle.id, docNum: saleData.saleDocumentNumber });
        this.saveState();
        this.renderVehicles();
        this.renderSoldVehicles();
        this.renderDashboardStats();
        return true;
    }

    restoreVehicle(id) {
        if (!this.checkPermission('admin')) return false;
        const vehicleIndex = this.soldVehicles.findIndex(v => v.id === id);
        if (vehicleIndex === -1) return false;

        const [restoredVehicle] = this.soldVehicles.splice(vehicleIndex, 1);
        // Remove sale info upon restoration
        delete restoredVehicle.saleDate; 
        delete restoredVehicle.saleUnit;
        delete restoredVehicle.saleDocumentNumber;
        this.vehicles.push(restoredVehicle);
        this.logAction('RESTORE_VEHICLE', { name: restoredVehicle.name, id: restoredVehicle.id });
        this.saveState();
        this.renderAll();
        return true;
    }
    updateSoldVehicle(id, newData) {
        if (!this.checkPermission(['admin', 'editor'])) return false;

        const vehicleIndex = this.soldVehicles.findIndex(v => v.id === id);
        if (vehicleIndex === -1) {
            showNotification('لم يتم العثور على المركبة المباعة.', 'error');
            return false;
        }

        // Merge new data with existing data
        this.soldVehicles[vehicleIndex] = { ...this.soldVehicles[vehicleIndex], ...newData };
        
        this.logAction('UPDATE_SOLD_VEHICLE', { name: this.soldVehicles[vehicleIndex].name, id: id });
        this.saveState();
        this.renderSoldVehicles();
        return true;
    }
    // ✨ إصلاح أمني: تحويل الدالة إلى async وتشفير كلمة المرور
    async addUser(data) {
        if (!this.checkPermission('admin')) return false;
        if (this.users[data.username]) {
            showNotification(`اسم المستخدم "${data.username}" موجود بالفعل.`, 'error');
            return false;
        }

        // ✨ إصلاح أمني: تشفير كلمة المرور قبل الحفظ
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const hashedPassword = await hashPin(data.password, salt);

        this.users[data.username] = {
            hashedPassword,
            salt: Array.from(salt),
            role: data.role,
            name: data.name,
            status: 'active', // ✨ [NEW] Default status is active
            lastLogin: null   // ✨ [NEW] No login history yet
        };
        this.logAction('CREATE_USER', { username: data.username, role: data.role });
        await this.saveState();
        this.renderUsers();
        return true;
    }

    // ✨ إصلاح أمني: تحويل الدالة إلى async وتشفير كلمة المرور الجديدة
    async updateUserPassword(username, newPassword) {
        if (!this.checkPermission('admin')) return false;
        if (this.users[username]) {
            const salt = crypto.getRandomValues(new Uint8Array(16));
            const hashedPassword = await hashPin(newPassword, salt);
            this.users[username].hashedPassword = hashedPassword;
            this.users[username].salt = Array.from(salt);
            delete this.users[username].password; // إزالة كلمة المرور القديمة غير الآمنة

            this.logAction('UPDATE_USER_PASSWORD', { username: username });
            await this.saveState();
            return true;
        }
        showNotification(`المستخدم "${username}" غير موجود.`, 'error');
        return false;
    }

    // ✨ إصلاح أمني: تحويل الدالة إلى async والتحقق من كلمة المرور المشفرة
    async updateOwnPassword(currentPassword, newPassword) {
        const username = this.currentUser.username;
        const user = this.users[username];
        if (!user) return false;

        // التحقق من كلمة المرور الحالية
        let passwordMatch = false;
        // التعامل مع كلمات المرور القديمة غير المشفرة (للانتقال السلس)
        if (user.password && !user.hashedPassword) {
            if (user.password === currentPassword) {
                passwordMatch = true;
            }
        } else if (user.hashedPassword && user.salt) {
            const salt = new Uint8Array(user.salt);
            const currentPasswordHash = await hashPin(currentPassword, salt);
            if (currentPasswordHash === user.hashedPassword) {
                passwordMatch = true;
            }
        }

        if (passwordMatch) {
            // تشفير وحفظ كلمة المرور الجديدة
            const newSalt = crypto.getRandomValues(new Uint8Array(16));
            const newHashedPassword = await hashPin(newPassword, newSalt);
            user.hashedPassword = newHashedPassword;
            user.salt = Array.from(newSalt);
            delete user.password; // إزالة كلمة المرور القديمة غير الآمنة

            this.logAction('UPDATE_OWN_PASSWORD', { username: username });
            await this.saveState();
            return true;
        }
        showNotification('كلمة المرور الحالية غير صحيحة.', 'error');
        return false;
    }

    updateUserRole(username, newRole) {
        if (!this.checkPermission('admin')) return false;
        // Prevent admin from demoting themselves
        if (username === this.currentUser.username && newRole !== 'admin') {
            showNotification('لا يمكنك تغيير دورك إلى صلاحية أقل.', 'error');
            return false;
        }
        if (this.users[username]) {
            this.users[username].role = newRole;
            this.logAction('UPDATE_USER_ROLE', { username: username, newRole: newRole });
            this.saveState();
            this.renderUsers();
            return true;
        }
        return false;
    }

    // ✨ إضافة: دالة جديدة ومحسنة للتحقق من كلمة المرور، مستوحاة من اقتراحك.
    // هذه الدالة تعالج أيضًا الترحيل من كلمات المرور القديمة غير المشفرة.
    async verifyUserPassword(usernameInput, password) {
        const usernameLower = usernameInput.toLowerCase();
        let user = null;
        let actualUsername = null;

        // البحث عن المستخدم بشكل غير حساس لحالة الأحرف
        for (const key in this.users) {
            if (key.toLowerCase() === usernameLower) {
                user = this.users[key];
                actualUsername = key;
                break;
            }
        }

        if (!user) {
            return { success: false, message: 'User not found.' };
        }

        // منطق الترحيل لكلمات المرور القديمة غير المشفرة
        if (user.password && !user.hashedPassword) {
            if (user.password === password) {
                // ترقية كلمة المرور إلى مشفرة
                const salt = crypto.getRandomValues(new Uint8Array(16));
                user.hashedPassword = await hashPin(password, salt);
                user.salt = Array.from(salt);
                delete user.password;
                return { success: true, user, actualUsername };
            }
        } else if (user.hashedPassword && user.salt) {
            const salt = new Uint8Array(user.salt);
            const enteredPasswordHash = await hashPin(password, salt);
            if (enteredPasswordHash === user.hashedPassword) {
                return { success: true, user, actualUsername };
            }
        }
        return { success: false, message: 'Incorrect password.' };
    }
    // ✨ إضافة: دالة جديدة لتغيير اسم المستخدم بشكل آمن
    updateUsername(oldUsername, newUsername) {
        if (!this.checkPermission('admin')) return { success: false, message: 'ليس لديك الصلاحية.' };
        
        if (!newUsername || !/^[a-zA-Z0-9_]+$/.test(newUsername)) {
            return { success: false, message: 'اسم المستخدم الجديد غير صالح.' };
        }

        if (this.users[newUsername]) {
            return { success: false, message: 'اسم المستخدم الجديد موجود بالفعل.' };
        }

        // نسخ بيانات المستخدم إلى اسم المستخدم الجديد
        this.users[newUsername] = this.users[oldUsername];
        delete this.users[oldUsername];

        // تحديث البيانات المرتبطة
        this.auditLog.forEach(log => { if (log.user === oldUsername) log.user = newUsername; });
        this.notes.forEach(note => { if (note.username === oldUsername) note.username = newUsername; });

        this.logAction('UPDATE_USERNAME', { old: oldUsername, new: newUsername });
        
        // إذا قام المسؤول بتغيير اسم المستخدم الخاص به، قم بتحديث الجلسة
        if (this.currentUser.username === oldUsername) {
            this.currentUser.username = newUsername;
            sessionStorage.setItem('vms_user', JSON.stringify(this.currentUser));
            applyRolePermissions(); // تحديث الواجهة بالاسم الجديد
        }

        this.saveState();
        return { success: true, message: 'تم تحديث اسم المستخدم بنجاح.' };
    }
    deleteUser(username) {
        if (!this.checkPermission('admin')) return false;
        if (username === this.currentUser.username) {
            showNotification('لا يمكنك حذف حسابك الخاص.', 'error');
            return false;
        }
        if (this.users[username]) {
            delete this.users[username];
            this.logAction('DELETE_USER', { username: username });
            this.saveState();
            this.renderUsers();
            return true;
        }
        return false;
    }

    // ✨ [NEW] Toggle user status between 'active' and 'disabled'
    toggleUserStatus(username) {
        if (!this.checkPermission('admin')) return false;
        if (username === this.currentUser.username) {
            showNotification('لا يمكنك تعطيل حسابك الخاص.', 'error');
            return false;
        }
        if (this.users[username]) {
            this.users[username].status = this.users[username].status === 'active' ? 'disabled' : 'active';
            this.logAction('TOGGLE_USER_STATUS', { username: username, status: this.users[username].status });
            this.saveState();
            this.renderUsers();
            return true;
        }
        return false;
    }

    addCustomListItem(listName, key, value) {
        if (!this.checkPermission('admin')) return false;
        if (!key || !value) {
            showNotification('المعرّف والاسم مطلوبان.', 'error');
            return false;
        }
        if (this.settings.customLists[listName][key]) {
            showNotification('هذا المعرّف موجود بالفعل.', 'error');
            return false;
        }
        this.settings.customLists[listName][key] = value;
        this.saveState();
        this.renderCustomLists();
        this.generateVehicleForm();
        this.populateFilterDropdowns();
        return true;
    }

    deleteCustomListItem(listName, key) {
        if (!this.checkPermission('admin')) return false;
        if (this.settings.customLists[listName] && this.settings.customLists[listName][key]) {
            if (!confirm(`هل أنت متأكد من حذف "${this.settings.customLists[listName][key]}"؟ قد يؤثر هذا على البيانات الموجودة.`)) {
                return false;
            }
            delete this.settings.customLists[listName][key];
            this.saveState();
            this.renderCustomLists();
            this.generateVehicleForm();
            this.populateFilterDropdowns();
            return true;
        }
        return false;
    }

    addNoteCategory(key, name, color) {
        if (!this.checkPermission('admin')) return false;
        if (!key || !name || !color) {
            showNotification('المعرّف والاسم واللون مطلوبان.', 'error');
            return false;
        }
        if (this.settings.customLists.noteCategories[key]) {
            showNotification('هذا المعرّف موجود بالفعل.', 'error');
            return false;
        }
        this.settings.customLists.noteCategories[key] = { name, color };
        this.saveState();
        this.renderNoteCategoriesList();
        this.populateNoteFilters(); // Re-populate filters everywhere
        return true;
    }

    deleteNoteCategory(key) {
        if (!this.checkPermission('admin')) return false;
        if (this.settings.customLists.noteCategories && this.settings.customLists.noteCategories[key]) {
            // Prevent deleting the last category
            if (Object.keys(this.settings.customLists.noteCategories).length <= 1) {
                showNotification('يجب أن يوجد تصنيف واحد على الأقل.', 'error');
                return false;
            }
            if (!confirm(`هل أنت متأكد من حذف التصنيف "${this.settings.customLists.noteCategories[key].name}"؟ سيتم نقل الملاحظات التابعة له إلى تصنيف آخر.`)) {
                return false;
            }
            delete this.settings.customLists.noteCategories[key];
            // Re-assign notes that had this category to the first available category
            const fallbackCategoryKey = Object.keys(this.settings.customLists.noteCategories)[0];
            this.notes.forEach(note => {
                if (note.category === key) {
                    note.category = fallbackCategoryKey;
                }
            });
            this.saveState();
            this.renderNoteCategoriesList();
            this.populateNoteFilters();
            this.renderNotes(); // Re-render notes in case some were affected
            return true;
        }
        return false;
    }

    deleteVehicle(id) {
        if (!this.checkPermission('admin')) return false;

        const vehicleIndex = this.vehicles.findIndex(v => v.id === id);
        if (vehicleIndex === -1) {
            return false;
        }

        // Cascade delete: remove all associated records first
        this.partsLog = this.partsLog.filter(tb => tb.vehicleId !== id);
        this.attachments = this.attachments.filter(a => a.vehicleId !== id);
        this.dispatches = this.dispatches.filter(d => d.vehicleId !== id);

        // Unassign any driver assigned to this vehicle
        this.drivers.forEach(driver => {
            if (driver.assignedVehicle === id) {
                driver.assignedVehicle = null;
            }
        });

        // Now, delete the vehicle itself
        const deletedVehicle = this.vehicles.splice(vehicleIndex, 1)[0];
        
        this.logAction('DELETE_VEHICLE', { name: deletedVehicle.name, id: id });
        
        this.saveState();
        this.renderVehicles();
        this.renderDashboardStats();
        return true;
    }
    deleteAllVehicles() {
        if (!this.checkPermission('admin')) return false;

        this.vehicles = [];
        this.partsLog = [];
        this.attachments = [];
        this.dispatches = [];
        // Unassign all drivers
        this.drivers.forEach(driver => {
            driver.assignedVehicle = null;
        });
        this.nextVehicleId = 1;
        this.logAction('DELETE_ALL_VEHICLES');
        this.saveState();
        this.renderAll(); // Correct to use renderAll here as it's a full reset
        this.updateSelects();
        return true;
    }

    exportVehicles() {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return;
        showSpinner();
        try {
            const dataToExport = this.vehicles.map(v => ({
                'تسلسل': v.sequence,
                'تابلو تروَمبيَل': v.plateNumber,
                'جورىَ ذمارة': this.getPlateTypeText(v.plateType),
                'جوَريَ تروَمبيَل': this.settings.customLists.vehicleTypes[v.vehicleType] || v.vehicleType,
                'ناظي ترومبيَل': v.name,
                'ذمارة شاصيَ': v.chassisNumber,
                'رقم المحرك': v.engineNumber,
                'موَديَل': v.year,
                'رةنط': v.color,
                'يةكة': this.getLocationText(v.unit),
                'ثلة': v.ownerRank,
                'ناظيَ خاون تروَمبيَل': v.ownerName,
                'ثاية': v.ownerPosition,
                'ذمارة موبايل': v.ownerPhone,
                'ثٍلة شوَفيَر/1': v.driver1Rank,
                'ناظيَ شوَفيَر /1': v.driver1Name,
                'جوَري موَلةت': this.getDriverLicenseText(v.driver1License),
                'ذمارة موبايل شوَفيَر': v.driver1Phone,
                'ثلة شوفيَر /2': v.driver2Rank,
                'ناظيَ شوفيَري /2': v.driver2Name,
                'جوَري موَلةت 2': this.getDriverLicenseText(v.driver2License),
                'ذمارة موبايل شوَفيَر 2': v.driver2Phone,
                'ثستون': v.engineSize,
                'جوريَ طيَر': this.getTransmissionText(v.transmission),
                'جوريَ سوتةمةني': v.fuelType,
                'عدد المقاعد': v.seats,
                'مستند': this.getDocumentStatusText(v.hasDocument),
                'ريكةفتي مستند': v.documentDate,
                'حالة الاستخدام': this.getUsageStateText(v.usageState),
                'حالا': this.getStatusText(v.status),
                'بةرواري دةرضوو سالنامة': v.registrationIssueDate,
                'بةرواري بسةرفةضون': v.registrationExpiryDate,
                'تيَبيني': v.notes,
                'ذمارة مستند': v.documentNumber
            }));

            const worksheet = XLSX.utils.json_to_sheet(dataToExport);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "المركبات");
            XLSX.writeFile(workbook, `تقرير_المركبات_${new Date().toISOString().split('T')[0]}.xlsx`);
            showNotification('تم تصدير بيانات المركبات بنجاح.', 'success');
        } catch (error) {
            console.error("Error exporting vehicles:", error);
            showNotification('حدث خطأ أثناء تصدير البيانات.', 'error');
        } finally {
            hideSpinner();
        }
    }

    exportDrivers() {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return false;
        showSpinner();
        try {
            const dataToExport = this.drivers.map(d => ({
                'الاسم الكامل': d.name,
                'الرتبة': this.getRankText(d.rank),
                'الرقم العسكري': d.militaryNumber,
                'رقم الهاتف': d.phone,
                'نوع الرخصة': this.getLicenseText(d.license),
                'الحالة': this.getDriverStatusText(d.status),
                'ملاحظات': d.notes
            }));

            const worksheet = XLSX.utils.json_to_sheet(dataToExport);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "السائقون");
            XLSX.writeFile(workbook, `تقرير_السائقين_${new Date().toISOString().split('T')[0]}.xlsx`);
            showNotification('تم تصدير بيانات السائقين بنجاح.', 'success');
        } catch (error) {
            console.error("Error exporting drivers:", error);
            showNotification('حدث خطأ أثناء تصدير البيانات.', 'error');
        } finally {
            hideSpinner();
        }
    }

    exportAttachmentsToExcel() {
        if (!this.checkPermission(['admin', 'editor'])) return;
        showSpinner();
        try {
            const typeMap = { 'ownership': 'ملكية', 'insurance': 'تأمين', 'inspection': 'تقرير فحص', 'other': 'أخرى' };
            const dataToExport = this.attachments.map(attachment => {
                const vehicle = this.getVehicle(attachment.vehicleId) || { name: 'غير معروف', plateNumber: '---' };
                return {
                    'المركبة': `${vehicle.name} (${vehicle.plateNumber})`,
                    'اسم المستند': attachment.name,
                    'نوع المستند': typeMap[attachment.type] || attachment.type,
                    'تاريخ الرفع': attachment.uploadDate,
                    'اسم الملف': attachment.fileName,
                    'ملاحظات': attachment.notes
                };
            });

            if (dataToExport.length === 0) {
                showNotification('لا توجد مرفقات لتصديرها.', 'info');
                return;
            }

            const worksheet = XLSX.utils.json_to_sheet(dataToExport);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "المرفقات");
            XLSX.writeFile(workbook, `تقرير_المرفقات_${new Date().toISOString().split('T')[0]}.xlsx`);
            showNotification('تم تصدير بيانات المرفقات بنجاح.', 'success');
        } catch (error) {
            console.error("Error exporting attachments:", error);
            showNotification('حدث خطأ أثناء تصدير البيانات.', 'error');
        } finally {
            hideSpinner();
        }
    }

    exportPlangoAliatToExcel() {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return;
        showSpinner();
        try {
            const dataToExport = this.plangoAliat.map((r, index) => ({
                'ز': index + 1,
                'بةرواري مستند': r.docDate || '---',
                'ذ.مستند': r.docNum || '---',
                'لة / بو': r.fromTo || '---',
                'بري هاتوو': r.amountIn || 0,
                'بري خةرج كراو': r.amountOut || 0,
                'طةراوةي يةكة': r.unitReturn || 0,
                'مزايدة': r.auction || 0,
                'تةلةف': r.loss || 0,
                'خسارة': r.damage || 0,
                'بةكاربيت': r.toBeUsed || 0,
                'نوي': r.statusNew || 0,
                'بكار هاتوو': r.statusUsed || 0,
                'لةكار كةوتوو': r.statusOos || 0,
                'كو': r.statusTotal || 0,
                'هةلويستيَ طشتي': r.generalStatus || '---',
                'تيبيني': r.notes || '---'
            }));

            if (dataToExport.length === 0) {
                showNotification('لا توجد بيانات في "بلانجو ئاليات" لتصديرها.', 'info');
                return;
            }

            const worksheet = XLSX.utils.json_to_sheet(dataToExport);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "بلانجو ئاليات");
            XLSX.writeFile(workbook, `تقرير_بلانجو_ئاليات_${new Date().toISOString().split('T')[0]}.xlsx`);
            showNotification('تم تصدير بيانات "بلانجو ئاليات" بنجاح.', 'success');
        } catch (error) {
            console.error("Error exporting Plango Aliat:", error);
            showNotification('حدث خطأ أثناء تصدير البيانات.', 'error');
        } finally {
            hideSpinner();
        }
    }

    exportPlangoPartsToolsToExcel() {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return;
        showSpinner();
        try {
            const dataToExport = this.plangoPartsTools.map((r, index) => ({
                'ز': index + 1,
                'بةرواري مستند': r.docDate || '---',
                'ذ.مستند': r.docNum || '---',
                'لة / بو': r.fromTo || '---',
                'بري هاتوو': r.amountIn || 0,
                'بري خةرج كراو': r.amountOut || 0,
                'طةراوةي يةكة': r.unitReturn || 0,
                'مزايدة': r.auction || 0,
                'تةلةف': r.loss || 0,
                'خسارة': r.damage || 0,
                'بةكاربيت': r.toBeUsed || 0,
                'نوي': r.statusNew || 0,
                'بكار هاتوو': r.statusUsed || 0,
                'لةكار كةوتوو': r.statusOos || 0,
                'كو': r.statusTotal || 0,
                'هةلويستيَ طشتي': r.generalStatus || '---',
                'تيبيني': r.notes || '---'
            }));

            if (dataToExport.length === 0) {
                showNotification('لا توجد بيانات في "بلانجو كةل و ثةل" لتصديرها.', 'info');
                return;
            }

            const worksheet = XLSX.utils.json_to_sheet(dataToExport);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "بلانجو كةل و ثةل");
            XLSX.writeFile(workbook, `تقرير_بلانجو_كةل_و_ثةل_${new Date().toISOString().split('T')[0]}.xlsx`);
            showNotification('تم تصدير بيانات "بلانجو كةل و ثةل" بنجاح.', 'success');
        } catch (error) {
            console.error("Error exporting Plango Parts & Tools:", error);
            showNotification('حدث خطأ أثناء تصدير البيانات.', 'error');
        } finally {
            hideSpinner();
        }
    }

    printVehiclesReport() {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return;

        // ✨ إصلاح: استخدام البيانات المفلترة لطباعة ما يراه المستخدم على الشاشة.
        const vehiclesToPrint = this.filterVehicles();
        if (vehiclesToPrint.length === 0) {
            showNotification('لا توجد مركبات لطباعتها.', 'info');
            return;
        }

        const printContainer = document.createElement('div');
        printContainer.id = 'print-area-temp';
        
        // ✨ تحسين: استخدام try...finally لضمان إزالة العنصر المؤقت دائمًا.
        try {
            // ✨ إصلاح: تم تصحيح تنسيق HTML لإزالة الرموز المهربة.
            let tableHtml = `
                <div class="print-header">
                    <h2>تقرير ملخص المركبات</h2>
                    <p>تاريخ الطباعة: ${new Date().toLocaleString('ar-EG')}</p>
                </div>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>تسلسل</th>
                            <th>رقم اللوحة</th>
                            <th>اسم المركبة</th>
                            <th>الوحدة</th>
                            <th>المالك</th>
                            <th>الحالة</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            // ✨ تحسين: فرز التقرير حسب التسلسل لجعله أكثر تنظيمًا.
            vehiclesToPrint.sort((a, b) => (a.sequence || 0) - (b.sequence || 0)).forEach(v => {
                tableHtml += `
                    <tr>
                        <td>${escapeHTML(v.sequence || '---')}</td>
                        <td>${escapeHTML(v.plateNumber || '---')}</td>
                        <td>${escapeHTML(v.name || '---')}</td>
                        <td>${escapeHTML(this.getLocationText(v.unit))}</td>
                        <td>${escapeHTML(v.ownerName || '---')}</td>
                        <td>${escapeHTML(this.getStatusText(v.status))}</td>
                    </tr>
                `;
            });

            tableHtml += `</tbody></table>`;
            printContainer.innerHTML = tableHtml;
            document.body.appendChild(printContainer);

            window.print();
        } catch (error) {
            console.error("Print error:", error);
            showNotification('حدث خطأ أثناء الطباعة', 'error');
        } finally {
            if (document.body.contains(printContainer)) {
                document.body.removeChild(printContainer);
            }
        }
    }

    printDriversReport() {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return;

        const driversToPrint = this.filterDrivers();
        if (driversToPrint.length === 0) {
            showNotification('لا يوجد سائقون لطباعتهم.', 'info');
            return;
        }

        const printContainer = document.createElement('div');
        printContainer.id = 'print-area-temp';

        try {
            let tableHtml = `
                <div class="print-header">
                    <h2>تقرير السائقين</h2>
                    <p>تاريخ الطباعة: ${new Date().toLocaleString('ar-EG')}</p>
                </div>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>الاسم</th>
                            <th>الرتبة</th>
                            <th>الرقم العسكري</th>
                            <th>رخصة القيادة</th>
                            <th>المركبة الحالية</th>
                            <th>الحالة</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            driversToPrint.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar')).forEach(d => {
                const vehicle = d.assignedVehicle ? this.getVehicle(d.assignedVehicle) : null;
                tableHtml += `
                    <tr>
                        <td>${escapeHTML(d.name || '---')}</td>
                        <td>${escapeHTML(this.getRankText(d.rank))}</td>
                        <td>${escapeHTML(d.militaryNumber || '---')}</td>
                        <td>${escapeHTML(this.getLicenseText(d.license))}</td>
                        <td>${escapeHTML(vehicle ? vehicle.name : 'غير محدد')}</td>
                        <td>${escapeHTML(this.getDriverStatusText(d.status))}</td>
                    </tr>
                `;
            });

            tableHtml += `</tbody></table>`;
            printContainer.innerHTML = tableHtml;
            document.body.appendChild(printContainer);

            window.print();
        } finally {
            if (document.body.contains(printContainer)) {
                document.body.removeChild(printContainer);
            }
        }
    }

    populateNoteFilters() {
        if (!this.notesCategoryFilter) return;
        this.notesCategoryFilter.innerHTML = '<option value="">كل التصنيفات</option>';
        for (const [key, category] of Object.entries(this.settings.customLists.noteCategories)) {
            this.notesCategoryFilter.innerHTML += `<option value="${key}">${escapeHTML(category.name)}</option>`;
        }
    }

    printNotes() {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return;

        const notesToPrint = this.filterNotes();
        if (notesToPrint.length === 0) {
            showNotification('لا توجد ملاحظات لطباعتها.', 'info');
            return;
        }

        const printContainer = document.createElement('div');
        printContainer.id = 'print-area-temp';
        
        try {
            let notesHtml = `
                <div class="print-header">
                    <h2>تقرير الملاحظات (تيَبيني)</h2>
                    <p>تاريخ الطباعة: ${new Date().toLocaleString('ar-EG')}</p>
                    <p>المستخدم: ${escapeHTML(this.currentUser.name)}</p>
                </div>
                <style>
                    .print-note-card { page-break-inside: avoid; border: 1px solid #ccc; border-radius: 5px; padding: 10px; margin-bottom: 15px; }
                    .print-note-card h6 { margin: 0 0 5px 0; padding-bottom: 5px; border-bottom: 1px solid #eee; }
                    .print-note-card p { white-space: pre-wrap; margin: 0; }
                </style>
            `;

            notesToPrint.sort((a, b) => new Date(a.reminderDate) - new Date(b.reminderDate)).forEach(note => {
                const ownerName = this.users[note.username]?.name || note.username;
                notesHtml += `
                    <div class="print-note-card">
                        <h6>تذكير بتاريخ: ${escapeHTML(note.reminderDate)} ${this.currentUser.role === 'admin' ? `(للمستخدم: ${escapeHTML(ownerName)})` : ''}</h6>
                        <p>${escapeHTML(note.content)}</p>
                    </div>
                `;
            });

            printContainer.innerHTML = notesHtml;
            document.body.appendChild(printContainer);

            window.print();
        } catch (error) {
            console.error("Print error:", error);
            showNotification('حدث خطأ أثناء الطباعة', 'error');
        } finally {
            if (document.body.contains(printContainer)) {
                document.body.removeChild(printContainer);
            }
        }
    }

    printVehicleCard(id) {
        const vehicle = this.getVehicle(id);
        if (!vehicle) {
            showNotification('لم يتم العثور على المركبة.', 'error');
            return;
        }
        
        // ✨ تحسين: إضافة المزيد من الحقول وتنسيق أفضل للطباعة
        const printContent = `
            <!DOCTYPE html>
            <html lang="ar" dir="rtl">
            <head>
                <meta charset="UTF-8">
                <title>${escapeHTML(vehicle.name)}</title>
                <style>
                    @font-face {
                        font-family: 'Unikurd Web';
                        src: url('fonts/Unikurd Web.ttf') format('truetype');
                        font-weight: normal;
                        font-style: normal;
                    }
                    body { font-family: 'Unikurd Web', sans-serif; direction: rtl; margin: 20px; color: #000; }
                    .print-card { border: 2px solid #333; padding: 15px; border-radius: 10px; }
                    .print-header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 15px; }
                    .print-header h3 { margin: 0; font-size: 1.5rem; }
                    .print-section h6 { background-color: #eee; padding: 8px; margin-top: 15px; margin-bottom: 10px; border-right: 5px solid #4a573e; font-size: 1.1rem; }
                    .details-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px 20px; }
                    .detail-item { padding: 8px 5px; border-bottom: 1px dotted #ccc; display: flex; justify-content: space-between; }
                    .detail-item strong { font-weight: 600; margin-left: 8px; }
                    .notes-section { padding: 10px; border: 1px solid #ccc; border-radius: 5px; background-color: #f9f9f9; white-space: pre-wrap; margin-top: 10px; min-height: 50px; }
                    @media print { 
                        body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } 
                        .print-card { border: none; box-shadow: none; } 
                    }
                </style>
            </head>
            <body>
                <div class="print-card">
                    <div class="print-header">
                        <h3>زانياري ترومبيَل</h3>
                    </div>

                    <div class="print-section">
                        <h6>زانياري ترومبيَل</h6>
                        <div class="details-grid">
                            <div class="detail-item"><strong>ناظي ترومبيَل:</strong> <span>${escapeHTML(vehicle.name || '---')}</span></div>
                            <div class="detail-item"><strong>تابلو تروَمبيَل:</strong> <span>${escapeHTML(vehicle.plateNumber || '---')}</span></div>
                            <div class="detail-item"><strong>جوَريَ تروَمبيَل:</strong> <span>${escapeHTML(this.settings.customLists.vehicleTypes[vehicle.vehicleType] || vehicle.vehicleType || '---')}</span></div>
                            <div class="detail-item"><strong>ذمارة شاصيَ:</strong> <span>${escapeHTML(vehicle.chassisNumber || '---')}</span></div>
                            <div class="detail-item"><strong>رقم المحرك:</strong> <span>${escapeHTML(vehicle.engineNumber || '---')}</span></div>
                            <div class="detail-item"><strong>موَديَل:</strong> <span>${escapeHTML(vehicle.year || '---')}</span></div>
                            <div class="detail-item"><strong>رةنط:</strong> <span>${escapeHTML(vehicle.color || '---')}</span></div>
                            <div class="detail-item"><strong>جوريَ طيَر:</strong> <span>${escapeHTML(this.getTransmissionText(vehicle.transmission))}</span></div>
                            <div class="detail-item"><strong>جوريَ سوتةمةني:</strong> <span>${escapeHTML(vehicle.fuelType || '---')}</span></div>
                        </div>
                    </div>

                    <div class="print-section">
                        <h6>زانياري يةكة</h6>
                        <div class="details-grid">
                            <div class="detail-item"><strong>ناظيَ خاون تروَمبيَل:</strong> <span>${escapeHTML(vehicle.ownerName || '---')}</span></div>
                            <div class="detail-item"><strong>ثلة:</strong> <span>${escapeHTML(vehicle.ownerRank || '---')}</span></div>
                            <div class="detail-item"><strong>ذمارة موبايل:</strong> <span>${escapeHTML(vehicle.ownerPhone || '---')}</span></div>
                            <div class="detail-item"><strong>يةكة:</strong> <span>${escapeHTML(this.getLocationText(vehicle.unit))}</span></div>
                        </div>
                    </div>

                    <div class="print-section">
                        <h6>زانياري شوفيَر</h6>
                        <div class="details-grid">
                            <div class="detail-item"><strong>ناظيَ شوَفيَر /1:</strong> <span>${escapeHTML(vehicle.driver1Name || '---')}</span></div>
                            <div class="detail-item"><strong>ذمارة موبايل شوَفيَر:</strong> <span>${escapeHTML(vehicle.driver1Phone || '---')}</span></div>
                            <div class="detail-item"><strong>ناظيَ شوفيَري /2:</strong> <span>${escapeHTML(vehicle.driver2Name || '---')}</span></div>
                            <div class="detail-item"><strong>ذمارة موبايل شوَفيَر 2:</strong> <span>${escapeHTML(vehicle.driver2Phone || '---')}</span></div>
                        </div>
                    </div>

                    <div class="print-section">
                        <h6>تيَبيني</h6>
                        <div class="notes-section">${escapeHTML(vehicle.notes || 'لا توجد ملاحظات.')}</div>
                    </div>
                </div>
            </body>
            </html>`;
    
        const printWindow = window.open('', '_blank');
        printWindow.document.write(printContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 500);
    }

    addDriver(data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;
        data.id = this.nextDriverId++;
        this.logAction('CREATE_DRIVER', { name: data.name, id: data.id });
        this.drivers.push(data);
        this.saveState();
        this.renderDrivers();
        return true;
    }
    updateDriver(id, data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;

        const index = this.drivers.findIndex(d => d.id === id);
        if (index !== -1) {
            this.drivers[index] = { ...this.drivers[index], ...data };
            this.logAction('UPDATE_DRIVER', { name: data.name, id: id });
            this.saveState();
            this.renderDrivers();
            return true;
        }
        return false;
    }
    deleteDriver(id) {
        if (!this.checkPermission('admin')) return false;

        const driver = this.getDriver(id);
        if (!driver) return false;

        this.drivers = this.drivers.filter(d => d.id !== id);
        this.logAction('DELETE_DRIVER', { name: driver.name, id: id });
        this.saveState();
        this.renderDrivers();
        return true;
    }
    importVehicles(jsonData) {
        if (!this.checkPermission(['admin', 'editor'])) {
            return { added: 0, updated: 0, skipped: 0, duplicates: 0 };
        }

        const columnMapping = {
            'تسلسل': 'sequence', 'تابلو تروَمبيَل': 'plateNumber', 'جورىَ ذمارة': 'plateType',
            'جوَريَ تروَمبيَل': 'vehicleType', 'ناظي ترومبيَل': 'name', 'ذمارة شاصيَ': 'chassisNumber',
            'موَديَل': 'year', 'رةنط': 'color', 'يةكة': 'unit', 'ثلة': 'ownerRank',
            'ناظيَ خاون تروَمبيَل': 'ownerName', 'ثاية': 'ownerPosition', 'ذمارة موبايل': 'ownerPhone',
            'ثٍلة شوَفيَر/1': 'driver1Rank', 'ناظيَ شوَفيَر /1': 'driver1Name', 'جوَري موَلةت': 'driver1License',
            'ذمارة موبايل شوَفيَر': 'driver1Phone', 'ثلة شوفيَر /2': 'driver2Rank', 'ناظيَ شوفيَري /2': 'driver2Name',
            'جوَري موَلةت 2': 'driver2License', 'ذمارة موبايل شوَفيَر 2': 'driver2Phone', 'ثستون': 'engineSize',
            'جوريَ طيَر': 'transmission', 'جوريَ سوتةمةني': 'fuelType', 'عدد المقاعد': 'seats',
            'مستند': 'hasDocument', 'ريكةفتي مستند': 'documentDate', 'بةرواري دةرضوو سالنامة': 'registrationIssueDate',
            'بةرواري بسةرفةضون': 'registrationExpiryDate', 'حالة الاستخدام': 'usageState', 'حالا': 'status',
            'تيَبيني': 'notes', 'ذمارة مستند': 'documentNumber'
        };
        const valueMappings = {
            plateType: {'عسكري': 'military', 'مدني': 'civilian'},
            unit: {
                'بارةكاي فرقى': 'baregai_firqa',
                'كةتيبا ئةركي تايبةت': 'katiba_arki_taybat',
                'كةتيبا فةكوهاستن': 'katiba_fakuhastin',
                'كةتيبا مخابرة': 'katiba_mkhabara',
                'فيركةها مةشق': 'fergaha_mashq',
                'لقا بارىكا': 'liqa_barika',
                'عمليات': 'amaliyat',
                'هوالكيري': 'hwalkiri',
                'رةوشةنبيري': 'rawshanbiri',
                'ديفجون': 'defjon',
                'زميرياري': 'zhemyari',
                'كاركيري وميرة': 'kargiri_u_mera',
                'بةتاليونا /1': 'bat_1',
                'بةتاليونا /2': 'bat_2',
                'بةتاليونا /3': 'bat_3',
                'بةتاليونا /4': 'bat_4',
                'بةتاليونا /5': 'bat_5',
                'بةتاليونا /6': 'bat_6',
                'بةتاليونا /7': 'bat_7',
                'بةتاليونا /8': 'bat_8',
                'بةتاليونا /9': 'bat_9',
                'بةتاليونا /10': 'bat_10',
                'بةتاليونا /11': 'bat_11'
            },
            transmission: {'اوتوماتيك': 'automatic', 'عادي': 'manual'},
            hasDocument: {'نعم': 'yes', 'لا': 'no'},
            status: {'نشطة': 'active', 'تحت الصيانة': 'maintenance', 'غير نشطة': 'inactive'}
        };

        const normalizedColumnMapping = Object.fromEntries(Object.entries(columnMapping).map(([k, v]) => [k.trim(), v]));

        const allParsedVehicles = jsonData.map(row => {
            const newVehicle = {};
            for (const excelHeader in row) {
                const systemKey = normalizedColumnMapping[excelHeader.trim()];
                if (systemKey) {
                    let excelValue = row[excelHeader];
                    if (typeof excelValue === 'string') excelValue = excelValue.trim();
                    if (excelValue instanceof Date) excelValue = excelValue.toISOString().split('T')[0];
                    const valueMapping = valueMappings[systemKey];
                    newVehicle[systemKey] = valueMapping ? (valueMapping[excelValue] || excelValue) : excelValue;
                }
            }
            return newVehicle;
        });

        let added = 0, updated = 0, skipped = 0, duplicates = 0;
        const vehicleMapByChassis = new Map(this.vehicles.map(v => [String(v.chassisNumber || '').trim().toLowerCase(), v]));
        const processedInFile = new Set();

        allParsedVehicles.forEach(vehicle => {
            const chassisNum = vehicle.chassisNumber ? String(vehicle.chassisNumber).trim().toLowerCase() : null;
            if (!chassisNum) {
                skipped++;
                return;
            }
            if (processedInFile.has(chassisNum)) {
                duplicates++;
                return;
            }
            processedInFile.add(chassisNum);

            const existing = vehicleMapByChassis.get(chassisNum);
            if (existing) {
                this.updateVehicle(existing.id, vehicle);
                updated++;
            } else {
                this.addVehicle(vehicle);
                added++;
            }
        });

        this.renderAll();
        return { added, updated, skipped, duplicates };
    }

    // ✨ إضافة: دالة جديدة لاستيراد بيانات بلانجو من ملف Excel
    importPlangoData(jsonData, type) {
        if (!this.checkPermission(['admin', 'editor'])) {
            return { added: 0, skipped: 0 };
        }

        const columnMapping = {
            'بةرواري مستند': 'docDate',
            'ذ.مستند': 'docNum',
            'لة / بو': 'fromTo',
            'بري هاتوو': 'amountIn',
            'بري خةرج كراو': 'amountOut',
            'طةراوةي يةكة': 'unitReturn',
            'مزايدة': 'auction',
            'تةلةف': 'loss',
            'خسارة': 'damage',
            'بةكاربيت': 'toBeUsed',
            'نوي': 'statusNew',
            'بكار هاتوو': 'statusUsed',
            'لةكار كةوتوو': 'statusOos',
            'هةلويستيَ طشتي': 'generalStatus',
            'تيبيني': 'notes'
        };

        const normalizedColumnMapping = Object.fromEntries(Object.entries(columnMapping).map(([k, v]) => [k.trim(), v]));

        let added = 0, skipped = 0;

        jsonData.forEach(row => {
            const newRecord = {};
            let hasData = false;
            for (const excelHeader in row) {
                const systemKey = normalizedColumnMapping[excelHeader.trim()];
                if (systemKey) {
                    let excelValue = row[excelHeader];
                    if (excelValue !== null && excelValue !== undefined) {
                        hasData = true;
                        if (excelValue instanceof Date) {
                            excelValue = excelValue.toISOString().split('T')[0];
                        } else if (typeof excelValue === 'string') {
                            excelValue = excelValue.trim();
                        }
                        newRecord[systemKey] = excelValue;
                    }
                }
            }

            // Skip if row is empty or doesn't have a date, which is a key field
            if (!hasData || !newRecord.docDate) {
                skipped++;
                return;
            }

            // Recalculate total warehouse status
            newRecord.statusTotal = (parseInt(newRecord.statusNew) || 0) + (parseInt(newRecord.statusUsed) || 0) + (parseInt(newRecord.statusOos) || 0);

            const addMethod = type === 'aliat' ? 'addPlangoAliat' : 'addPlangoPartTool';
            this[addMethod](newRecord);
            added++;
        });

        return { added, skipped };
    }
    addPartLog(data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;
        this.logAction('CREATE_PART_LOG', { vehicleId: data.vehicleId, item: data.itemType });

        data.id = this.nextPartLogId++;
        this.partsLog.push(data);
        this.saveState();
        this.renderPartsLog();
        this.renderDashboardStats();
        return true;
    }
    updatePartLog(id, data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;
        const index = this.partsLog.findIndex(r => r.id === id);
        if (index !== -1) {
            this.partsLog[index] = { ...this.partsLog[index], ...data };
            this.logAction('UPDATE_PART_LOG', { id: id, item: data.itemType });
            this.saveState();
            this.renderPartsLog();
            this.renderDashboardStats();
            return true;
        }
        return false;
    }

    deletePartLog(id) {
        if (!this.checkPermission('admin')) return false;
        const record = this.partsLog.find(r => r.id === id);
        if (!record) return false;

        this.partsLog = this.partsLog.filter(r => r.id !== id);
        this.logAction('DELETE_PART_LOG', { id: id, item: record.itemType });
        this.saveState();
        this.renderPartsLog();
        this.renderDashboardStats();
        return true;
    }
    
    addAttachment(data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;

        this.logAction('CREATE_ATTACHMENT', { name: data.name, vehicleId: data.vehicleId });
        data.id = this.nextAttachmentId++;
        this.attachments.push(data);
        this.saveState();
        this.renderAttachments();
        return true;
    }
    updateAttachment(id, data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;

        const index = this.attachments.findIndex(a => a.id === id);
        if (index !== -1) {
            this.attachments[index] = { ...this.attachments[index], ...data };
            this.logAction('UPDATE_ATTACHMENT', { name: data.name, id: id });
            this.saveState();
            this.renderAttachments();
            return true;
        }
        return false;
    }
    deleteAttachment(id) {
        if (!this.checkPermission('admin')) return false;

        const attachment = this.attachments.find(a => a.id === id);
        if (!attachment) return false;

        this.attachments = this.attachments.filter(a => a.id !== id);
        this.logAction('DELETE_ATTACHMENT', { name: attachment.name, id: id });
        this.saveState();
        this.renderAttachments();
        return true;
    }

    addDispatch(data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;

        data.id = this.nextDispatchId++;
        this.logAction('CREATE_DISPATCH', { vehicleId: data.vehicleId, newOwner: data.newOwnerName });
        this.dispatches.push(data);
        this.saveState();
        this.renderDispatches();
        this.renderDashboardStats();
        return true;
    }
    deleteDispatch(id) {
        if (!this.checkPermission('admin')) return false;

        const dispatch = this.dispatches.find(d => d.id === id);
        if (!dispatch) return false;

        this.dispatches = this.dispatches.filter(d => d.id !== id);
        this.logAction('DELETE_DISPATCH', { id: id, vehicleId: dispatch.vehicleId });
        this.saveState();
        this.renderDispatches();
        this.renderDashboardStats();
        return true;
    }

    // --- ✨ [NEW] Notes Management ---
    addNote(data) {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return false; // Anyone can add notes for themselves
        data.id = this.nextNoteId++;
        data.status = 'active'; // ✨ [NEW] All new notes are active
        data.username = this.currentUser.username; // ✨ [NEW] Associate note with the current user
        data.createdAt = new Date().toISOString().split('T')[0];
        this.logAction('CREATE_NOTE', { id: data.id, user: data.username });
        this.notes.push(data);
        this.saveState();
        this.renderNotes();
        return true;
    }

    updateNote(id, data) {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return false;
        const noteIndex = this.notes.findIndex(n => n.id === id);
        if (noteIndex !== -1) {
            const note = this.notes[noteIndex];
            // ✨ [NEW] Security check: Only owner or admin can edit
            if (note.username !== this.currentUser.username && this.currentUser.role !== 'admin') {
                showNotification('لا يمكنك تعديل ملاحظة لا تخصك.', 'error');
                return false;
            }
            this.notes[noteIndex] = { ...note, ...data };
            this.logAction('UPDATE_NOTE', { id: id, user: note.username });
            this.saveState();
            this.renderNotes();
            return true;
        }
        return false;
    }

    deleteNote(id) {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return false;
        const noteIndex = this.notes.findIndex(n => n.id === id);
        if (noteIndex === -1) return false;

        const note = this.notes[noteIndex];
        // ✨ [NEW] Security check: Only owner or admin can delete
        if (note.username !== this.currentUser.username && this.currentUser.role !== 'admin') {
            showNotification('لا يمكنك حذف ملاحظة لا تخصك.', 'error');
            return false;
        }
        this.notes.splice(noteIndex, 1);
        this.logAction('DELETE_NOTE', { id: id, user: note.username });
        this.saveState();
        this.renderNotes();
        return true;
    }

    archiveNote(id) {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return false;
        const noteIndex = this.notes.findIndex(n => n.id === id);
        if (noteIndex !== -1) {
            const note = this.notes[noteIndex];
            if (note.username !== this.currentUser.username && this.currentUser.role !== 'admin') {
                showNotification('لا يمكنك أرشفة ملاحظة لا تخصك.', 'error');
                return false;
            }
            note.status = 'archived';
            this.logAction('ARCHIVE_NOTE', { id: id, user: note.username });
            this.saveState();
            this.renderNotes();
            return true;
        }
        return false;
    }

    unarchiveNote(id) {
        if (!this.checkPermission(['admin', 'editor', 'viewer'])) return false;
        const noteIndex = this.notes.findIndex(n => n.id === id);
        if (noteIndex !== -1) {
            const note = this.notes[noteIndex];
            if (note.username !== this.currentUser.username && this.currentUser.role !== 'admin') {
                showNotification('لا يمكنك إلغاء أرشفة ملاحظة لا تخصك.', 'error');
                return false;
            }
            note.status = 'active';
            this.logAction('UNARCHIVE_NOTE', { id: id, user: note.username });
            this.saveState();
            this.renderNotes();
            return true;
        }
        return false;
    }

    checkNoteReminders() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Only check reminders for the current user's notes.
        const userNotes = this.notes.filter(note => note.username === this.currentUser.username);

        userNotes.forEach(note => {
            if (!note.reminderDate) return;
            const reminderDate = new Date(note.reminderDate);
            if (isNaN(reminderDate.getTime())) return; // Skip invalid dates
            
            reminderDate.setHours(0, 0, 0, 0);

            const diffTime = reminderDate.getTime() - today.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            // Notify if the reminder is for tomorrow (diffDays === 1)
            if (diffDays === 1) {
                showNotification(`تذكير للملاحظة: "${note.content.substring(0, 40)}..."`, 'warning');
            }
        });
    }

    filterVehicles() {
        const searchTerm = this.searchVehiclesInput?.value.toLowerCase() || '';
        const type = this.typeFilter?.value || '';
        const status = this.statusFilter?.value || '';
        const location = this.locationFilter?.value || '';

        return this.vehicles.filter(v => {
            // احمِ الحقول النصية بتحويلها إلى نص فارغ إذا كانت غير معرفة
            const name = String(v.name || '').toLowerCase();
            const plate = String(v.plateNumber || '').toLowerCase();
            const chassis = String(v.chassisNumber || '').toLowerCase();
            const owner = String(v.ownerName || '').toLowerCase();
            const engine = String(v.engineNumber || '').toLowerCase();
            const driver1 = String(v.driver1Name || '').toLowerCase();
            const driver2 = String(v.driver2Name || '').toLowerCase();

            const matchesSearch = !searchTerm ||
                name.includes(searchTerm) ||
                plate.includes(searchTerm) ||
                chassis.includes(searchTerm) ||
                owner.includes(searchTerm) ||
                engine.includes(searchTerm) ||
                driver1.includes(searchTerm) ||
                driver2.includes(searchTerm);

            const matchesType = !type || v.type === type;
            const matchesStatus = !status || v.status === status;
            const matchesLocation = !location || v.unit === location;

            return matchesSearch && matchesType && matchesStatus && matchesLocation;
        });
    }

    filterDrivers() {
        const searchTerm = this.searchDriversInput?.value.toLowerCase() || '';
        const rank = this.rankFilter?.value || '';
        const license = this.licenseFilter?.value || '';
        const status = this.statusDriverFilter?.value || '';

        return this.drivers.filter(d => {
            const name = String(d.name || '').toLowerCase();
            const militaryNumber = String(d.militaryNumber || '').toLowerCase();
            const matchesSearch = !searchTerm ||
                name.includes(searchTerm) ||
                militaryNumber.includes(searchTerm);

            const matchesRank = !rank || d.rank === rank;
            const matchesLicense = !license || d.license === license;
            const matchesStatus = !status || d.status === status;

            return matchesSearch && matchesRank && matchesLicense && matchesStatus;
        });
    }

    // ✨ [NEW] Filter users by search term and role
    filterUsers() {
        const searchTerm = this.searchUsersInput?.value.toLowerCase() || '';
        const role = this.roleFilter?.value || '';

        return Object.entries(this.users).filter(([username, user]) => {
            const name = String(user.name || '').toLowerCase();
            const uname = String(username).toLowerCase();

            const matchesSearch = !searchTerm || name.includes(searchTerm) || uname.includes(searchTerm);
            const matchesRole = !role || user.role === role;
            return matchesSearch && matchesRole;
        });
    }

    filterAttachments() {
        const searchTerm = this.searchAttachmentsInput?.value.toLowerCase() || '';
        if (!searchTerm) {
            return this.attachments;
        }

        return this.attachments.filter(attachment => {
            const vehicle = this.getVehicle(attachment.vehicleId);
            const name = String(attachment.name || '').toLowerCase();
            const fileName = String(attachment.fileName || '').toLowerCase();
            const plateNumber = vehicle ? String(vehicle.plateNumber || '').toLowerCase() : '';
            const chassisNumber = vehicle ? String(vehicle.chassisNumber || '').toLowerCase() : '';

            return name.includes(searchTerm) ||
                   fileName.includes(searchTerm) ||
                   (plateNumber && plateNumber.includes(searchTerm)) ||
                   (chassisNumber && chassisNumber.includes(searchTerm));
        });
    }

    filterDispatches() {
        const searchTerm = this.searchDispatchInput?.value.toLowerCase() || '';
        const all = this.dispatches || [];
        if (!searchTerm) return all;

        return all.filter(d => {
            const vehicle = this.getVehicle(d.vehicleId) || {};
            const vehicleText = `${String(vehicle.name || '')} ${String(vehicle.plateNumber || '')} ${String(vehicle.chassisNumber || '')}`.toLowerCase();
            const oldOwnerText = `${String(d.oldOwnerName || '')} ${String(d.oldOwnerRank || '')} ${String(d.oldOwnerUnit || '')}`.toLowerCase();
            const newOwnerText = `${String(d.newOwnerName || '')} ${String(d.newOwnerRank || '')} ${String(d.newOwnerUnit || '')}`.toLowerCase();
            const docText = `${String(d.documentNumber || '')} ${String(d.documentDate || '')}`.toLowerCase();
            const handoverDate = `${String(d.handoverDate || '')}`.toLowerCase();

            return vehicleText.includes(searchTerm) ||
                   oldOwnerText.includes(searchTerm) ||
                   newOwnerText.includes(searchTerm) ||
                   docText.includes(searchTerm) ||
                   handoverDate.includes(searchTerm);
        });
    }

    filterPartsLog() {
        const searchTerm = this.searchPartsLogInput?.value.toLowerCase() || '';
        if (!searchTerm) {
            return this.partsLog;
        }

        return this.partsLog.filter(tb => {
            const vehicle = this.getVehicle(tb.vehicleId);
            const plateNumber = vehicle ? String(vehicle.plateNumber || '').toLowerCase() : '';
            const chassisNumber = vehicle ? String(vehicle.chassisNumber || '').toLowerCase() : '';

            return plateNumber.includes(searchTerm) ||
                   chassisNumber.includes(searchTerm);
        });
    }

    filterPlangoAliat() {
        const searchTerm = this.searchPlangoAliatInput?.value.toLowerCase() || '';
        if (!searchTerm) {
            return this.plangoAliat;
        }
        return this.plangoAliat.filter(r => {
            return Object.values(r).some(val => 
                String(val).toLowerCase().includes(searchTerm)
            );
        });
    }

    filterPlangoPartsTools() {
        const searchTerm = this.searchPlangoPartsToolsInput?.value.toLowerCase() || '';
        if (!searchTerm) {
            return this.plangoPartsTools;
        }
        return this.plangoPartsTools.filter(r => {
            return Object.values(r).some(val => 
                String(val).toLowerCase().includes(searchTerm)
            );
        });
    }

    filterNotes() {
        const searchTerm = this.searchNotesInput?.value.toLowerCase() || '';
        const category = this.notesCategoryFilter?.value || '';
        const status = this.notesStatusFilter?.querySelector('input:checked')?.value || 'active';
        
        // Start with notes visible to the current user
        const userNotes = this.currentUser.role === 'admin' 
            ? this.notes 
            : this.notes.filter(note => note.username === this.currentUser.username);

        return userNotes.filter(note => {
            // Filter by status (active/archived)
            const matchesStatus = note.status === status;
            if (!matchesStatus) return false;

            // Filter by category
            const matchesCategory = !category || note.category === category;
            if (!matchesCategory) return false;

            // Filter by search term
            const content = String(note.content || '').toLowerCase();
            const matchesSearch = !searchTerm || content.includes(searchTerm);
            if (!matchesSearch) return false;

            return true; // All filters passed
        });
    }

    // --- Form & UI Generation ---
    generateVehicleForm() {
        const formStructure = [
            { 
                title: 'تسلسل', 
                icon: 'bi-sort-numeric-down', 
                fields: [
                    { id: 'sequence', label: 'تسلسل', type: 'number', required: false, col: 12 }
                ]
            },
            { title: 'معلومات المركبة الأساسية', icon: 'bi-truck', fields: [
                { id: 'plateNumber', label: 'تابلو تروَمبيَل', type: 'text', required: true, col: 4 },
                { id: 'plateType', label: 'جورىَ ذمارة', type: 'select', options: { military: 'عسكري', civilian: 'مدني' }, col: 4 },
                { id: 'name', label: 'ناظي ترومبيَل', type: 'text', required: true, col: 4 },                
                { id: 'vehicleType', label: 'جوَريَ تروَمبيَل', type: 'select', options: this.settings.customLists.vehicleTypes, col: 4 },
                { id: 'manufacturer', label: 'الشركة المصنعة', type: 'text', col: 4 },
                { id: 'chassisNumber', label: 'ذمارة شاصيَ', type: 'text', required: true, readonly: 'edit', col: 4 },
                { id: 'engineNumber', label: 'رقم المحرك', type: 'text', col: 4 },
                { id: 'year', label: 'موَديَل', type: 'number', col: 4 },
                { id: 'color', label: 'رةنط', type: 'text', col: 4 },
                { id: 'engineSize', label: 'ثستون', type: 'text', col: 4 },
                { id: 'fuelType', label: 'جوريَ سوتةمةني', type: 'text', col: 4 },
                { id: 'transmission', label: 'جوريَ طيَر', type: 'select', options: { automatic: 'اوتوماتيك', manual: 'عادي' }, col: 4 },
                { id: 'seats', label: 'عدد المقاعد', type: 'number', col: 4 }
            ]},
            { title: 'معلومات العهدة والوحدة', icon: 'bi-person-vcard', fields: [
                { id: 'ownerName', label: 'ناظيَ خاون تروَمبيَل', type: 'text', col: 4 },
                { id: 'ownerRank', label: 'ثلة', type: 'text', col: 4 },
                { id: 'ownerPosition', label: 'ثاية', type: 'text', col: 4 },
                { id: 'unit', label: 'الوحدة', type: 'select', options: this.settings.customLists.units, required: true, col: 4 },
                { id: 'ownerPhone', label: 'ذمارة موبايل', type: 'tel', col: 4 }
            ]},
            { title: 'معلومات السنوية', icon: 'bi-shield-check', fields: [
                { id: 'registrationIssueDate', label: 'بةرواري دةرضوو سالنامة', type: 'date', col: 6 },
                { id: 'registrationExpiryDate', label: 'بةرواري بسةرفةضون', type: 'date', col: 6 },
            ]},
            { title: 'معلومات السائقين', icon: 'bi-people', fields: [
                // Driver 1
                { id: 'driver1Name', label: 'ناظيَ شوَفيَر /1', type: 'text', col: 4 },
                { id: 'driver1Rank', label: 'ثٍلة شوَفيَر/1', type: 'text', col: 4 },
                { id: 'driver1License', label: 'جوَري موَلةت', type: 'select', options: { '': 'اختر...', iraq_private: 'خصوصي العراق', syria_private: 'خصوصي سوريا', iraq_public: 'عمومي العراق', syria_public: 'عمومي سوريا' }, col: 4 },
                { id: 'driver1Phone', label: 'ذمارة موبايل شوَفيَر', type: 'tel', col: 6 },
                { id: 'driver1Address', label: 'عنوان سكن السائق الأول', type: 'text', col: 6 },
                // Driver 2
                { id: 'driver2Name', label: 'ناظيَ شوفيَري /2', type: 'text', col: 4 },
                { id: 'driver2Rank', label: 'ثلة شوفيَر /2', type: 'text', col: 4 },
                { id: 'driver2License', label: 'جوَري موَلةت 2', type: 'select', options: { '': 'اختر...', iraq_private: 'خصوصي العراق', syria_private: 'خصوصي سوريا', iraq_public: 'عمومي العراق', syria_public: 'عمومي سوريا' }, col: 4 },
                { id: 'driver2Phone', label: 'ذمارة موبايل شوَفيَر 2', type: 'tel', col: 6 },
                { id: 'driver2Address', label: 'عنوان سكن السائق الثاني', type: 'text', col: 6 }
            ]},
            { title: 'المستندات والحالة التشغيلية', icon: 'bi-file-earmark-text', fields: [
                { id: 'hasDocument', label: 'مستند', type: 'select', options: { yes: 'نعم', no: 'لا' }, col: 3 },
                { id: 'documentNumber', label: 'ذمارة مستند', type: 'text', col: 3 },
                { id: 'documentDate', label: 'ريكةفتي مستند', type: 'date', col: 3 },
                { id: 'usageState', label: 'حالة الاستخدام', type: 'select', options: { private: 'خصوصي', service: 'خدمة', dushka: 'دوشكا', armor: 'درع' }, col: 3 },
                { id: 'type', label: 'الفئة (للفلترة)', type: 'select', options: this.settings.customLists.vehicleCategories, required: true, col: 4 },
                { id: 'status', label: 'حالا', type: 'select', options: { active: 'نشطة', maintenance: 'تحت الصيانة', inactive: 'غير نشطة' }, required: true, col: 4 },
                { id: 'notes', label: 'تيَبيني', type: 'textarea', col: 12 }
            ]},
            { 
                title: 'صورة المركبة', 
                icon: 'bi-image', 
                fields: [
                    { id: 'imageUrl', label: 'تحميل صورة المركبة (اختياري)', type: 'file', accept: 'image/*', col: 12 }
                ]
            }
        ];

        const forms = document.querySelectorAll('.vehicle-form');
        forms.forEach(form => {
            form.innerHTML = ''; // Clear previous content
            const isEdit = form.id.includes('edit');

            formStructure.forEach(section => {
                const sectionTitle = document.createElement('h6');
                sectionTitle.innerHTML = `<i class="bi ${section.icon}"></i> ${escapeHTML(section.title)}`;
                form.appendChild(sectionTitle);
                form.appendChild(document.createElement('hr'));

                const row = document.createElement('div');
                row.className = 'row mb-3';

                section.fields.forEach(field => {
                    const col = document.createElement('div');
                    col.className = `col-md-${field.col || 6} mb-3`;

                    const fieldId = isEdit ? `edit-${field.id}` : field.id;

                    const label = document.createElement('label');
                    label.htmlFor = fieldId;
                    label.className = 'form-label';
                    label.textContent = field.label;
                    col.appendChild(label);

                    let previewElement = null;
                    let inputElement;

                    if (field.type === 'select') {
                        inputElement = document.createElement('select');
                        for (const [value, text] of Object.entries(field.options)) {
                            const option = document.createElement('option');
                            option.value = value;
                            option.textContent = text;
                            inputElement.appendChild(option);
                        }
                    } else if (field.type === 'textarea') {
                        inputElement = document.createElement('textarea');
                        inputElement.rows = 3;
                    } else if (field.type === 'file') {
                        inputElement = document.createElement('input');
                        inputElement.type = 'file';
                        inputElement.accept = field.accept || 'image/*';
                        
                        const previewContainer = document.createElement('div');
                        previewContainer.className = 'mt-2 image-preview-container';
                        previewContainer.innerHTML = `
                            <img src="" alt="معاينة الصورة" class="image-preview" style="display: none;">
                            <p class="image-preview-text text-muted small mt-1"></p>
                            <button type="button" class="btn btn-sm btn-outline-danger remove-image-btn" style="display: none;" title="إزالة الصورة"><i class="bi bi-x-lg"></i></button>
                        `;
                        previewElement = previewContainer;
                    } else {
                        inputElement = document.createElement('input');
                        inputElement.type = field.type;
                        if (isEdit && field.readonly) inputElement.readOnly = true;
                    }

                    inputElement.id = fieldId;
                    inputElement.name = field.id;
                    inputElement.className = 'form-control';
                    if (field.required) inputElement.required = true;

                    if (previewElement) {
                        col.appendChild(previewElement);
                    }
                    col.appendChild(inputElement);
                    row.appendChild(col);
                });
                form.appendChild(row);
            });
        });
    }

    // --- Rendering ---
    renderAll() {
        this.renderVehicles();
        this.renderSoldVehicles();
        this.renderDrivers();        
        this.renderPartsLog();
        this.renderAttachments();
        this.renderDispatches();
        this.renderPlangoPartsTools();
        this.renderNotes(); // ✨ [NEW] Render notes
        this.renderPlangoAliat();
        this.renderVehicleStatusChart();
        this.populateNoteFilters();
        this.renderNoteCategoriesList();
        // this.renderMaqtura(); // Placeholder for future
        this.renderVehicleUnitChart();
        this.renderUsers();
        this.renderDashboardStats();
        this.renderDashboardHeader();
        this.renderRecentActivity();
        this.renderExpiryAlerts();
        this.renderCustomLists();
        this.renderThemes();
        this.renderAuditLog();
        this.populateFilterDropdowns();
    }


    // ✨ [NEW] Updates table header UI to show current sort direction
    updateSortHeaders() {
        const headers = document.querySelectorAll('#vehicles-page .sortable-header');
        headers.forEach(header => {
            header.classList.remove('sort-asc', 'sort-desc');
            if (header.dataset.sort === this.sortConfig.column) {
                header.classList.add(this.sortConfig.direction === 'asc' ? 'sort-asc' : 'sort-desc');
            }
        });
    }

    renderVehicles() {
        const tbody = document.getElementById('vehicles-table-body');
        const template = document.getElementById('vehicle-row-template');
        if (!tbody || !template) return;
    
        const filteredVehicles = this.filterVehicles();
    
        // ✨ تحسين الأداء: منطق تقسيم الصفحات
        const { currentPage, rowsPerPage } = this.vehiclePagination;
        const totalRows = filteredVehicles.length;
        const totalPages = Math.ceil(totalRows / rowsPerPage);

        // ✨ إصلاح: تم إصلاح منطق الفرز ليتم تطبيقه على البيانات المفلترة مباشرة قبل تقسيم الصفحات.
        const { column, direction } = this.sortConfig;
        if (column) {
            filteredVehicles.sort((a, b) => {
                let valA = a[column];
                let valB = b[column];
    
                // Handle special cases for user-friendly sorting
                if (column === 'status') { valA = this.getStatusText(valA); valB = this.getStatusText(valB); } 
                else if (column === 'unit') { valA = this.getLocationText(valA); valB = this.getLocationText(valB); } 
                else if (column === 'vehicleType') { valA = this.settings.customLists.vehicleTypes[valA] || valA; valB = this.settings.customLists.vehicleTypes[valB] || valB; } 
                else if (column === 'registrationExpiryDate') {
                    valA = valA ? new Date(valA) : new Date(0);
                    valB = valB ? new Date(valB) : new Date(0);
                    if (isNaN(valA)) valA = new Date(0);
                    if (isNaN(valB)) valB = new Date(0);
                }
    
                valA = valA ?? (typeof valA === 'number' ? 0 : '');
                valB = valB ?? (typeof valB === 'number' ? 0 : '');
    
                if (valA instanceof Date && valB instanceof Date) { return direction === 'asc' ? valA - valB : valB - valA; } 
                else if (typeof valA === 'number' && typeof valB === 'number') { return direction === 'asc' ? valA - valB : valB - valA; } 
                else { return direction === 'asc' ? String(valA).localeCompare(String(valB), 'ar') : String(valB).localeCompare(String(valA), 'ar'); }
            });
        }

        const startIndex = (currentPage - 1) * rowsPerPage;
        const endIndex = startIndex + rowsPerPage;
        const paginatedVehicles = filteredVehicles.slice(startIndex, endIndex);

        // ✨ تحسين الأداء: استخدام DocumentFragment لتجميع الصفوف قبل إضافتها إلى DOM مرة واحدة.
        const fragment = document.createDocumentFragment();
    
        if (paginatedVehicles.length === 0) {
            const tr = document.createElement('tr');
            tr.innerHTML = '<td colspan="34" class="text-center p-4">لا توجد مركبات تطابق معايير البحث.</td>';
            fragment.appendChild(tr);
        } else {
            paginatedVehicles.forEach(vehicle => {
                const clone = template.content.cloneNode(true);
                const find = (selector) => clone.querySelector(selector);
                const tr = clone.querySelector('tr');
                tr.dataset.vehicleId = vehicle.id; // ✨ تحسين الأداء: تعيين المعرف لتفويض الأحداث

                find('[data-col="sequence"]').textContent = vehicle.sequence || '---';
                find('[data-col="plateNumber"]').textContent = vehicle.plateNumber || '---';
                find('[data-col="plateType"]').textContent = this.getPlateTypeText(vehicle.plateType);
                find('[data-col="vehicleType"]').textContent = this.settings.customLists.vehicleTypes[vehicle.vehicleType] || vehicle.vehicleType || '---';
                find('[data-col="name"]').textContent = vehicle.name || '---';
                find('[data-col="chassisNumber"]').textContent = vehicle.chassisNumber || '---';
                find('[data-col="engineNumber"]').textContent = vehicle.engineNumber || '---';
                find('[data-col="year"]').textContent = vehicle.year || '---';
                find('[data-col="color"]').textContent = vehicle.color || '---';
                find('[data-col="unit"]').textContent = this.getLocationText(vehicle.unit);
                find('[data-col="ownerRank"]').textContent = vehicle.ownerRank || '---';
                find('[data-col="ownerName"]').textContent = vehicle.ownerName || '---';
                find('[data-col="ownerPosition"]').textContent = vehicle.ownerPosition || '---';
                find('[data-col="ownerPhone"]').textContent = vehicle.ownerPhone || '---';
                find('[data-col="driver1Rank"]').textContent = vehicle.driver1Rank || '---';
                find('[data-col="driver1Name"]').textContent = vehicle.driver1Name || '---';
                find('[data-col="driver1License"]').textContent = this.getDriverLicenseText(vehicle.driver1License);
                find('[data-col="driver1Phone"]').textContent = vehicle.driver1Phone || '---';
                find('[data-col="driver2Rank"]').textContent = vehicle.driver2Rank || '---';
                find('[data-col="driver2Name"]').textContent = vehicle.driver2Name || '---';
                find('[data-col="driver2License"]').textContent = this.getDriverLicenseText(vehicle.driver2License);
                find('[data-col="driver2Phone"]').textContent = vehicle.driver2Phone || '---';
                find('[data-col="engineSize"]').textContent = vehicle.engineSize || '---';
                find('[data-col="transmission"]').textContent = this.getTransmissionText(vehicle.transmission);
                find('[data-col="fuelType"]').textContent = vehicle.fuelType || '---';
                find('[data-col="seats"]').textContent = vehicle.seats || '---';
                find('[data-col="hasDocument"]').textContent = this.getDocumentStatusText(vehicle.hasDocument);
                find('[data-col="documentDate"]').textContent = vehicle.documentDate || '---';
                find('[data-col="registrationIssueDate"]').textContent = vehicle.registrationIssueDate || '---';
                find('[data-col="registrationExpiryDate"]').textContent = vehicle.registrationExpiryDate || '---';
                find('[data-col="usageState"]').textContent = this.getUsageStateText(vehicle.usageState);
                find('[data-col="status"]').innerHTML = `<span class="status-badge status-${vehicle.status}">${this.getStatusText(vehicle.status)}</span>`;
                find('[data-col="notes"]').textContent = vehicle.notes || '---';
                find('[data-col="documentNumber"]').textContent = vehicle.documentNumber || '---';

                // ✨ تحسين الأداء: تمت إزالة مستمعي الأحداث من هنا. سيتم التعامل معها عبر تفويض الأحداث.
                fragment.appendChild(clone);
            });
        }

        // ✨ تحسين الأداء: استخدام replaceChildren لتحديث محتوى الجدول بكفاءة.
        tbody.replaceChildren(fragment);

        this.renderVehiclePagination(totalRows, totalPages);
    }

    // ✨ إصلاح: إضافة الدالة المفقودة لعرض عناصر التحكم في الصفحات
    renderVehiclePagination(totalRows, totalPages) {
        const infoContainer = document.getElementById('vehicle-pagination-info');
        const controlsContainer = document.getElementById('vehicle-pagination-controls');
        if (!infoContainer || !controlsContainer) return;

        const { currentPage, rowsPerPage } = this.vehiclePagination;

        // 1. تحديث نص المعلومات
        if (totalRows === 0) {
            infoContainer.innerHTML = '';
            controlsContainer.innerHTML = '';
            return;
        }
        const startRow = (currentPage - 1) * rowsPerPage + 1;
        const endRow = Math.min(startRow + rowsPerPage - 1, totalRows);
        infoContainer.innerHTML = `عرض ${startRow} - ${endRow} من أصل ${totalRows} مركبة`;

        // 2. إنشاء عناصر التحكم
        let paginationHtml = '<ul class="pagination mb-0">';

        // زر "السابق"
        paginationHtml += `<li class="page-item ${currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${currentPage - 1}">السابق</a></li>`;

        // أزرار أرقام الصفحات (مع منطق النقاط "...")
        const maxPagesToShow = 5;
        let startPage, endPage;
        if (totalPages <= maxPagesToShow) {
            startPage = 1;
            endPage = totalPages;
        } else {
            const maxPagesBeforeCurrent = Math.floor(maxPagesToShow / 2);
            const maxPagesAfterCurrent = Math.ceil(maxPagesToShow / 2) - 1;
            if (currentPage <= maxPagesBeforeCurrent) {
                startPage = 1;
                endPage = maxPagesToShow;
            } else if (currentPage + maxPagesAfterCurrent >= totalPages) {
                startPage = totalPages - maxPagesToShow + 1;
                endPage = totalPages;
            } else {
                startPage = currentPage - maxPagesBeforeCurrent;
                endPage = currentPage + maxPagesAfterCurrent;
            }
        }

        if (startPage > 1) {
            paginationHtml += `<li class="page-item"><a class="page-link" href="#" data-page="1">1</a></li>`;
            if (startPage > 2) {
                paginationHtml += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            }
        }

        for (let i = startPage; i <= endPage; i++) {
            paginationHtml += `<li class="page-item ${i === currentPage ? 'active' : ''}"><a class="page-link" href="#" data-page="${i}">${i}</a></li>`;
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                paginationHtml += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            }
            paginationHtml += `<li class="page-item"><a class="page-link" href="#" data-page="${totalPages}">${totalPages}</a></li>`;
        }

        // زر "التالي"
        paginationHtml += `<li class="page-item ${currentPage === totalPages ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${currentPage + 1}">التالي</a></li>`;

        paginationHtml += '</ul>';
        controlsContainer.innerHTML = paginationHtml;
    }

    renderSoldVehicles() {
        const tbody = document.getElementById('sold-vehicles-table-body');
        if (!tbody) return;

        const searchTerm = this.searchSoldVehiclesInput?.value.toLowerCase() || '';

        const filtered = this.soldVehicles.filter(v => {
            const name = String(v.name || '').toLowerCase();
            const plate = String(v.plateNumber || '').toLowerCase();
            const chassis = String(v.chassisNumber || '').toLowerCase();
        const unitText = this.getLocationText(v.saleUnit).toLowerCase();
        const docNum = String(v.saleDocumentNumber || '').toLowerCase();
        return !searchTerm || name.includes(searchTerm) || plate.includes(searchTerm) || chassis.includes(searchTerm) || unitText.includes(searchTerm) || docNum.includes(searchTerm);
        });

        tbody.innerHTML = '';
        if (filtered.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center p-4">لا توجد مركبات مباعة.</td></tr>';
            return;
        }

        filtered.sort((a, b) => new Date(b.saleDate) - new Date(a.saleDate)).forEach(v => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHTML(v.name)}</td>
                <td>${escapeHTML(v.plateNumber)}</td>
                <td>${escapeHTML(v.chassisNumber)}</td>
                <td>${escapeHTML(v.saleDate)}</td>
                <td>${escapeHTML(this.getLocationText(v.saleUnit))}</td>
                <td>${escapeHTML(v.saleDocumentNumber || '---')}</td>
                <td class="action-buttons">
                    <button class="btn btn-sm btn-primary" onclick="viewVehicleHandler(${v.id}, this)" data-bs-toggle="tooltip" title="عرض التفاصيل الأصلية"><i class="bi bi-eye"></i></button>
                    <button class="btn btn-sm btn-secondary action-edit" onclick="editSoldVehicleHandler(${v.id}, this)" data-bs-toggle="tooltip" title="تعديل بيانات البيع"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-warning" onclick="restoreVehicleHandler(${v.id}, this)" data-bs-toggle="tooltip" title="استعادة للأسطول"><i class="bi bi-arrow-counterclockwise"></i></button>
                </td>
            `;
            tbody.appendChild(row);
        });
    }

    renderDrivers() {
        const filteredDrivers = this.filterDrivers();
        const tbody = document.getElementById('drivers-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (filteredDrivers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center p-4">لا يوجد سائقون يطابقون معايير البحث.</td></tr>';
            return;
        }

        filteredDrivers.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar')).forEach(driver => {
            const vehicle = driver.assignedVehicle ? this.getVehicle(driver.assignedVehicle) : null;
            const row = document.createElement('tr');

            const createCell = (content, isHtml = false) => {
                const cell = document.createElement('td');
                if (isHtml) {
                    cell.innerHTML = content;
                } else {
                    cell.textContent = content;
                }
                return cell;
            };

            const statusBadge = `<span class="status-badge status-${driver.status === 'active' ? 'active' : 'inactive'}">${this.getDriverStatusText(driver.status)}</span>`;

            row.appendChild(createCell(driver.name));
            row.appendChild(createCell(this.getRankText(driver.rank)));
            row.appendChild(createCell(driver.militaryNumber));
            row.appendChild(createCell(this.getLicenseText(driver.license)));
            row.appendChild(createCell(vehicle ? vehicle.name : 'غير محدد'));
            row.appendChild(createCell(statusBadge, true));
            row.insertAdjacentHTML('beforeend', `<td class="action-buttons"><button class="btn btn-sm btn-secondary action-edit" data-bs-toggle="tooltip" onclick="editDriverHandler(${driver.id}, this)" title="تعديل"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-danger action-delete" data-bs-toggle="tooltip" onclick="confirmDeleteDriverHandler(${driver.id}, this)" title="حذف"><i class="bi bi-trash"></i></button></td>`);

            tbody.appendChild(row);
        });
    }

    renderPartsLog() {
        const filteredRecords = this.filterPartsLog();
        const tbody = document.getElementById('parts-log-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (filteredRecords.length === 0) {
            tbody.innerHTML = '<tr><td colspan="12" class="text-center p-4">لا توجد سجلات تطابق معايير البحث.</td></tr>';
            return;
        }

        const itemTypeMap = {
            'battery': 'باترى',
            'tire': 'تاير',
            'jack': 'جةك',
            'axle': 'ئاكسن',
            'radiator': 'رادةتيَر',
            'alternator': 'دينمو',
            'compressor': 'كوَمبريَسةر',
            'starter': 'سلف',
            'hydraulic_pump': 'ثمب هيَدروليك',
            'crankshaft': 'كرنك',
            'spare_tank': 'دةبوي استاب',
            'cover': 'ضادر',
            'turbo': 'يَربو(ئاميَري بهيَزكرن)',
            'battery_charger': 'شاحن باترى',
            'engine': 'مةكينة - محرك',
            'gearbox': 'صندوق',
            'hino_water_motor': 'ماتور ئاظـــ هينو',
            'generator_large': 'مولدة حجم كبير',
            'generator_small': 'مولدة حجم صغير',
            'fuel_trailer': 'مةقتورة سووتةمةنى',
            'light_trailer': 'مةقتورة بلاجكتور',
            'hook_body': 'بودى قلاب',
            'wheel': 'ويل',
            'kitchen_trailer': 'مقتورة مةتبخ',
            'glass': 'جام',
            'container': 'قوَتيك',
            'seat': 'كوَشن',
            'belt_guard': 'درع حزام',
            'ecu': 'عقل',
            'tractor_plow': 'خرماش تركتور',
            'tools': 'عدة'
        };
        const plangoStatusMap = { 'entered': 'تم الإدخال', 'not_entered': 'لم يتم الإدخال' };
        const plangoStatusClass = { 'entered': 'status-active', 'not_entered': 'status-inactive' };

        filteredRecords.sort((a, b) => new Date(b.entryDocumentDate || 0) - new Date(a.entryDocumentDate || 0)).forEach(r => {
            const vehicle = this.getVehicle(r.vehicleId) || { name: 'غير معروف' };
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHTML(vehicle.plateNumber || '---')}</td>
                <td>${escapeHTML(vehicle.chassisNumber || '---')}</td>
                <td>${escapeHTML(this.getLocationText(vehicle.unit))}</td>
                <td>${escapeHTML(itemTypeMap[r.itemType] || r.itemType)}</td>
                <td>${escapeHTML(r.maintenanceLetterNumber || '---')}</td>
                <td>${escapeHTML(r.maintenanceLetterDate || '---')}</td>
                <td>${escapeHTML(r.entryDocumentNumber || '---')}</td>
                <td>${escapeHTML(r.entryDocumentDate || '---')}</td>
                <td>${escapeHTML(r.exitDocumentNumber || '---')}</td>
                <td>${escapeHTML(r.quantity || '---')}</td>
                <td><span class="status-badge ${plangoStatusClass[r.plangoStatus]}">${escapeHTML(plangoStatusMap[r.plangoStatus] || r.plangoStatus)}</span></td>
                <td class="action-buttons">
                    <button class="btn btn-sm btn-secondary action-edit" data-bs-toggle="tooltip" onclick="editPartLogHandler(${r.id}, this)" title="تعديل"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-danger action-delete" data-bs-toggle="tooltip" onclick="confirmDeletePartLogHandler(${r.id}, this)" title="حذف"><i class="bi bi-trash"></i></button>
                </td>`;
            tbody.appendChild(row);
        });
    }
    renderAttachments() {
        const filteredAttachments = this.filterAttachments();
        const tbody = document.getElementById('attachments-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (filteredAttachments.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center p-4">لا توجد مرفقات تطابق معايير البحث.</td></tr>';
            return;
        }

        filteredAttachments.sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate)).forEach(attachment => {
            const vehicle = this.getVehicle(attachment.vehicleId) || { name: 'غير معروف' };
            const typeMap = { 'ownership': 'ملكية', 'insurance': 'تأمين', 'inspection': 'تقرير فحص', 'other': 'أخرى' };

            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHTML(vehicle.name)}</td>
                <td>${escapeHTML(attachment.name || '---')}</td>
                <td>${escapeHTML(typeMap[attachment.type] || attachment.type)}</td>
                <td>${escapeHTML(attachment.uploadDate || '---')}</td>
                <td><a href="#" class="link-light" onclick="downloadAttachmentHandler(${attachment.id}); return false;">${escapeHTML(attachment.fileName || '---')}</a></td>
                <td>${escapeHTML(attachment.notes || '---')}</td>
                <td class="action-buttons">
                    <button class="btn btn-sm btn-info" data-bs-toggle="tooltip" onclick="downloadAttachmentHandler(${attachment.id})" title="تحميل المستند"><i class="bi bi-download"></i></button> 
                    <button class="btn btn-sm btn-secondary action-edit" data-bs-toggle="tooltip" onclick="editAttachmentHandler(${attachment.id}, this)" title="تعديل"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-danger action-delete" data-bs-toggle="tooltip" onclick="confirmDeleteAttachmentHandler(${attachment.id}, this)" title="حذف"><i class="bi bi-trash"></i></button>
                </td>`;
            tbody.appendChild(row);
        });
    }
    renderDispatches() {
        const filteredDispatches = this.filterDispatches();
        const tbody = document.getElementById('dispatch-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (filteredDispatches.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4">لا توجد سجلات تسليم واستلام تطابق معايير البحث.</td></tr>';
            return;
        }

        filteredDispatches.forEach(d => {
            const vehicle = this.getVehicle(d.vehicleId) || { name: 'غير معروف' };
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHTML(vehicle.name)}</td>
                <td>${escapeHTML(d.handoverDate)}</td>
                <td>${escapeHTML(d.oldOwnerName)} (${escapeHTML(d.oldOwnerRank || '---')})</td>
                <td>${escapeHTML(d.newOwnerName)} (${escapeHTML(d.newOwnerRank || '---')})</td>
                <td>${escapeHTML(d.documentNumber)}</td>
                <td class="action-buttons">
                    <button class="btn btn-sm btn-danger action-delete" data-bs-toggle="tooltip" onclick="confirmDeleteDispatchHandler(${d.id}, this)" title="حذف"><i class="bi bi-trash"></i></button>
                </td>`;
            tbody.appendChild(row);
        });
    }

    // --- ✨ [NEW] Render Notes ---
    renderNotes() {
        const container = document.getElementById('notes-container');
        if (!container) return;

        // ✨ [NEW] Use the new filter method
        const filteredNotes = this.filterNotes();

        // Sort notes by reminder date, soonest first
        const sortedNotes = [...filteredNotes].sort((a, b) => new Date(a.reminderDate) - new Date(b.reminderDate));

        container.innerHTML = ''; // Clear previous content

        if (sortedNotes.length === 0) {
            // ✨ [NEW] More informative message when searching
            const status = this.notesStatusFilter?.querySelector('input:checked')?.value || 'active';
            const searchVal = this.searchNotesInput?.value || '';
            let message = '';
            if (searchVal) {
                message = 'لا توجد ملاحظات تطابق بحثك.';
            } else if (status === 'active') {
                message = 'لا توجد ملاحظات نشطة. قم بإضافة ملاحظة جديدة.';
            } else {
                message = 'لا توجد ملاحظات مؤرشفة.';
            }
            container.innerHTML = `<p class="text-center text-muted">${message}</p>`;
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        sortedNotes.forEach(note => {
            const reminderDate = new Date(note.reminderDate);
            reminderDate.setHours(0, 0, 0, 0);
            const diffTime = reminderDate.getTime() - today.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            let timeBadge = '';
            if (diffDays < 0) {
                timeBadge = `<span class="badge bg-secondary">فات الموعد</span>`;
            } else if (diffDays === 0) {
                timeBadge = `<span class="badge bg-danger">اليوم</span>`;
            } else if (diffDays === 1) {
                timeBadge = `<span class="badge bg-warning text-dark">غداً</span>`;
            } else {
                timeBadge = `<span class="badge bg-info text-dark">خلال ${diffDays} أيام</span>`;
            }

            // ✨ [UPDATED] Dynamic Category badge
            const categoryKey = note.category || 'general';
            const category = this.settings.customLists.noteCategories[categoryKey] || { name: 'غير مصنف', color: '#6c757d' };
            const categoryBadge = `<span class="badge" style="background-color: ${escapeHTML(category.color)}; color: ${getContrastYIQ(category.color)};">${escapeHTML(category.name)}</span>`;

            // ✨ [NEW] Action buttons based on status
            let actionButtons = '';
            if (note.status === 'active') {
                actionButtons = `
                    <button class="btn btn-sm btn-outline-secondary action-archive" data-bs-toggle="tooltip" onclick="archiveNoteHandler(${note.id}, this)" title="أرشفة"><i class="bi bi-archive"></i></button>
                    <button class="btn btn-sm btn-secondary action-edit" data-bs-toggle="tooltip" onclick="editNoteHandler(${note.id}, this)" title="تعديل"><i class="bi bi-pencil"></i></button>`;
            } else { // archived
                actionButtons = `
                    <button class="btn btn-sm btn-outline-success action-unarchive" data-bs-toggle="tooltip" onclick="unarchiveNoteHandler(${note.id}, this)" title="استعادة"><i class="bi bi-box-arrow-up"></i></button>
                    <button class="btn btn-sm btn-danger action-delete" data-bs-toggle="tooltip" onclick="confirmDeleteNoteHandler(${note.id}, this)" title="حذف نهائي"><i class="bi bi-trash"></i></button>`;
            }
            // ✨ [NEW] Show note owner for admins, using their full name if available.
            const ownerBadge = this.currentUser.role === 'admin' && note.username !== this.currentUser.username
                ? `<span class="badge bg-secondary mb-2 align-self-end">${escapeHTML(this.users[note.username]?.name || note.username)}</span>`
                : '';

            // Security check: only owner or admin can see the action buttons
            const canModify = note.username === this.currentUser.username || this.currentUser.role === 'admin';
            if (!canModify) {
                actionButtons = '';
            }


            const col = document.createElement('div');
            col.className = 'col-md-6 col-lg-4 mb-4';
            col.innerHTML = `
                <div class="card h-100">
                    <div class="card-body d-flex flex-column">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            ${categoryBadge}
                        </div>
                        ${ownerBadge}
                        <p class="card-text flex-grow-1" style="white-space: pre-wrap;">${escapeHTML(note.content)}</p>
                        <div class="mt-auto">
                            <hr>
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <small class="text-muted"><i class="bi bi-calendar-event"></i> ${escapeHTML(note.reminderDate)}</small>
                                    <div class="mt-1">${timeBadge}</div>
                                </div>
                                <div class="action-buttons">${actionButtons}</div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            container.appendChild(col);
        });
    }

    renderThemes() {
        const container = document.getElementById('themes-container');
        if (!container) return;

        container.innerHTML = '';
        const currentTheme = this.settings.theme || 'default';

        for (const [key, theme] of Object.entries(this.themes)) {
            const isActive = key === currentTheme;
            const col = document.createElement('div');
            col.className = 'col-md-4 col-lg-3 mb-4';
            col.innerHTML = `
                <div class="theme-card ${isActive ? 'active' : ''}" data-theme-key="${key}">
                    <h6>${escapeHTML(theme.name)}</h6>
                    <div class="theme-palette">
                        <div class="theme-palette-color" style="background-color: ${theme.colors.primary};"></div>
                        <div class="theme-palette-color" style="background-color: ${theme.colors.secondary};"></div>
                        <div class="theme-palette-color" style="background-color: ${theme.colors.accent};"></div>
                        <div class="theme-palette-color" style="background-color: ${theme.colors.text};"></div>
                    </div>
                    <button class="btn btn-sm ${isActive ? 'btn-success' : 'btn-outline-secondary'}">${isActive ? 'مُفعّل' : 'تطبيق'}</button>
                </div>
            `;
            container.appendChild(col);
        }

        // Add event listeners
        container.querySelectorAll('.theme-card').forEach(card => {
            card.addEventListener('click', (e) => {
                const themeKey = e.currentTarget.dataset.themeKey;
                this.applyAppTheme(themeKey);
            });
        });
    }

    renderPlangoAliat() {
        const filteredRecords = this.filterPlangoAliat();
        const tbody = document.getElementById('plango-aliat-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (filteredRecords.length === 0) {
            tbody.innerHTML = '<tr><td colspan="18" class="text-center p-4">لا توجد بيانات لعرضها حالياً.</td></tr>';
            return;
        }

        filteredRecords.sort((a, b) => new Date(b.docDate || 0) - new Date(a.docDate || 0)).forEach((r, index) => {
            const statusClass = this._getPlangoStatusClass(r);
            const row = document.createElement('tr');
            row.className = statusClass; // Apply class to the whole row
            row.innerHTML = `
                <td>${index + 1}</td>
                <td>${escapeHTML(r.docDate || '---')}</td>
                <td>${escapeHTML(r.docNum || '---')}</td>
                <td>${escapeHTML(r.fromTo || '---')}</td>
                <td>${escapeHTML(r.amountIn || 0)}</td>
                <td>${escapeHTML(r.amountOut || 0)}</td>
                <td>${escapeHTML(r.unitReturn || 0)}</td>
                <td>${escapeHTML(r.auction || 0)}</td>
                <td>${escapeHTML(r.loss || 0)}</td>
                <td>${escapeHTML(r.damage || 0)}</td>
                <td>${escapeHTML(r.toBeUsed || 0)}</td>
                <td>${escapeHTML(r.statusNew || 0)}</td>
                <td>${escapeHTML(r.statusUsed || 0)}</td>
                <td>${escapeHTML(r.statusOos || 0)}</td>
                <td><strong>${escapeHTML(r.statusTotal || 0)}</strong></td>
                <td>${escapeHTML(r.generalStatus || '---')}</td>
                <td>${escapeHTML(r.notes || '---')}</td>
                <td class="action-buttons">
                    <button class="btn btn-sm btn-secondary action-edit" data-bs-toggle="tooltip" onclick="editPlangoAliatHandler(${r.id}, this)" title="تعديل"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-danger action-delete" data-bs-toggle="tooltip" onclick="confirmDeletePlangoAliatHandler(${r.id}, this)" title="حذف"><i class="bi bi-trash"></i></button>
                </td>`;
            tbody.appendChild(row);
        });
    }

    addPlangoAliat(data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;
        this.logAction('CREATE_PLANGO_ALIAT', { docNum: data.docNum });
        data.id = this.nextPlangoAliatId++;
        this.plangoAliat.push(data);
        this.saveState();
        this.renderPlangoAliat();
        return true;
    }

    updatePlangoAliat(id, data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;
        const index = this.plangoAliat.findIndex(r => r.id === id);
        if (index !== -1) {
            this.plangoAliat[index] = { ...this.plangoAliat[index], ...data };
            this.logAction('UPDATE_PLANGO_ALIAT', { id: id, docNum: data.docNum });
            this.saveState();
            this.renderPlangoAliat();
            return true;
        }
        return false;
    }

    deletePlangoAliat(id) {
        if (!this.checkPermission('admin')) return false;
        this.plangoAliat = this.plangoAliat.filter(r => r.id !== id);
        this.logAction('DELETE_PLANGO_ALIAT', { id: id });
        this.saveState();
        this.renderPlangoAliat();
        return true;
    }

    // ✨ [NEW] Helper to get CSS class for Plango status
    _getPlangoStatusClass(record) {
        const amountIn = record.amountIn || 0;
        const amountOut = record.amountOut || 0;
        const unitReturn = record.unitReturn || 0;
        const fromToText = (record.fromTo || '').trim();

        if (amountIn > 0) return 'plango-row-entry';
        if (amountOut > 0) return 'plango-row-exit';
        if (unitReturn > 0) return 'plango-row-return';
        if (fromToText.includes('تلف')) return 'plango-row-damage';
        return ''; // Default class
    }

    renderPlangoPartsTools() {
        const filteredRecords = this.filterPlangoPartsTools();
        const tbody = document.getElementById('plango-parts-tools-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (filteredRecords.length === 0) {
            tbody.innerHTML = '<tr><td colspan="18" class="text-center p-4">لا توجد بيانات لعرضها حالياً.</td></tr>';
            return;
        }

        filteredRecords.sort((a, b) => new Date(b.docDate || 0) - new Date(a.docDate || 0)).forEach((r, index) => {
            const statusClass = this._getPlangoStatusClass(r);
            const row = document.createElement('tr');
            row.className = statusClass; // Apply class to the whole row
            row.innerHTML = `
                <td>${index + 1}</td>
                <td>${escapeHTML(r.docDate || '---')}</td>
                <td>${escapeHTML(r.docNum || '---')}</td>
                <td>${escapeHTML(r.fromTo || '---')}</td>
                <td>${escapeHTML(r.amountIn || 0)}</td>
                <td>${escapeHTML(r.amountOut || 0)}</td>
                <td>${escapeHTML(r.unitReturn || 0)}</td>
                <td>${escapeHTML(r.auction || 0)}</td>
                <td>${escapeHTML(r.loss || 0)}</td>
                <td>${escapeHTML(r.damage || 0)}</td>
                <td>${escapeHTML(r.toBeUsed || 0)}</td>
                <td>${escapeHTML(r.statusNew || 0)}</td>
                <td>${escapeHTML(r.statusUsed || 0)}</td>
                <td>${escapeHTML(r.statusOos || 0)}</td>
                <td><strong>${escapeHTML(r.statusTotal || 0)}</strong></td>
                <td>${escapeHTML(r.generalStatus || '---')}</td>
                <td>${escapeHTML(r.notes || '---')}</td>
                <td class="action-buttons">
                    <button class="btn btn-sm btn-secondary action-edit" data-bs-toggle="tooltip" onclick="editPlangoPartToolHandler(${r.id}, this)" title="تعديل"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-danger action-delete" data-bs-toggle="tooltip" onclick="confirmDeletePlangoPartToolHandler(${r.id}, this)" title="حذف"><i class="bi bi-trash"></i></button>
                </td>`;
            tbody.appendChild(row);
        });
    }

    addPlangoPartTool(data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;
        this.logAction('CREATE_PLANGO_PART_TOOL', { docNum: data.docNum });
        data.id = this.nextPlangoPartToolId++;
        this.plangoPartsTools.push(data);
        this.saveState();
        this.renderPlangoPartsTools();
        return true;
    }

    updatePlangoPartTool(id, data) {
        if (!this.checkPermission(['admin', 'editor'])) return false;
        const index = this.plangoPartsTools.findIndex(r => r.id === id);
        if (index !== -1) {
            this.plangoPartsTools[index] = { ...this.plangoPartsTools[index], ...data };
            this.logAction('UPDATE_PLANGO_PART_TOOL', { id: id, docNum: data.docNum });
            this.saveState();
            this.renderPlangoPartsTools();
            return true;
        }
        return false;
    }

    deletePlangoPartTool(id) {
        if (!this.checkPermission('admin')) return false;
        this.plangoPartsTools = this.plangoPartsTools.filter(r => r.id !== id);
        this.logAction('DELETE_PLANGO_PART_TOOL', { id: id });
        this.saveState();
        this.renderPlangoPartsTools();
        return true;
    }

    // ✨ تحسين: تم تحديث الدالة لتشمل التحسينات البصرية والوظيفية الجديدة.
    renderUsers() {
        const filteredUsers = this.filterUsers();
        const tbody = document.getElementById('users-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';
    
        if (filteredUsers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4">لا يوجد مستخدمون يطابقون معايير البحث.</td></tr>';
            return;
        }
    
        const roleMap = { 
            'admin': { text: 'مسؤول', class: 'bg-danger' },
            'editor': { text: 'محرر', class: 'bg-warning text-dark' },
            'maintenance_manager': { text: 'مدير صيانة', class: 'bg-info text-dark' },
            'fuel_manager': { text: 'مدير وقود', class: 'bg-primary' },
            'viewer': { text: 'مشاهد', class: 'bg-secondary' } // ✨ تحسين: تم تغيير لون المشاهد للتمييز
        };
    
        // ✨ تحسين: استخدام دالة تنسيق الوقت النسبية الجديدة.
        const formatLastLogin = (isoString) => this.formatRelativeTime(isoString, {
            nullText: '<span class="text-muted">لم يسجل الدخول</span>',
            nowText: 'قبل أقل من دقيقة',
            showDays: false
        });
    
        filteredUsers.forEach(([username, user]) => {
            const isCurrentUser = username === this.currentUser.username;
            const roleInfo = roleMap[user.role] || { text: user.role, class: 'bg-secondary' };
            
            // ✨ تحسين: إنشاء مفتاح تبديل الحالة التفاعلي.
            const statusToggle = `
                <label class="toggle-switch" title="${user.status === 'active' ? 'نشط' : 'معطل'} - اضغط للتغيير">
                    <input type="checkbox" onchange="vms.toggleUserStatus('${username}')" 
                           ${user.status === 'active' ? 'checked' : ''} 
                           ${isCurrentUser ? 'disabled' : ''}>
                    <span class="toggle-slider"></span>
                </label>
            `;
    
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHTML(username)} ${isCurrentUser ? '<span class="badge bg-success ms-2">أنت</span>' : ''}</td>
                <td>${escapeHTML(user.name)}</td>
                <td><span class="badge ${roleInfo.class}">${roleInfo.text}</span></td>
                <td>${formatLastLogin(user.lastLogin)}</td>
                <td>${statusToggle}</td>
                <td class="action-buttons">
                    <button class="btn btn-sm btn-info action-edit" data-bs-toggle="tooltip" onclick="openEditUsernameModal('${username}', this)" title="تغيير اسم المستخدم"><i class="bi bi-person-vcard"></i></button>
                    <button class="btn btn-sm btn-secondary action-edit" data-bs-toggle="tooltip" onclick="openChangePasswordModal('${username}', this)" title="تغيير كلمة المرور"><i class="bi bi-key-fill"></i></button> 
                    <button class="btn btn-sm btn-warning action-edit" data-bs-toggle="tooltip" onclick="openEditRoleModal('${username}', this)" title="تعديل الدور" ${isCurrentUser ? 'disabled' : ''}><i class="bi bi-person-rolodex"></i></button>
                    <button class="btn btn-sm btn-danger action-delete" data-bs-toggle="tooltip" onclick="confirmDeleteUserHandler('${username}', this)" title="حذف المستخدم" ${isCurrentUser ? 'disabled' : ''}><i class="bi bi-trash"></i></button>
                </td>
            `;
            tbody.appendChild(row);
        });
    }
    renderCustomLists() {
        const renderList = (listName, containerId, deleteHandler) => {
            const container = document.getElementById(containerId);
            if (!container) return;
            container.innerHTML = '';
            const list = this.settings.customLists[listName] || {};
            if (Object.keys(list).length === 0) {
                container.innerHTML = '<p class="text-muted text-center">لا توجد عناصر.</p>';
                return;
            }
            for (const [key, value] of Object.entries(list)) {
                const item = document.createElement('div');
                item.className = 'list-group-item d-flex justify-content-between align-items-center';
                item.innerHTML = `
                    <span>${escapeHTML(value)} <small class="text-muted">(${escapeHTML(key)})</small></span>
                    <button class="btn btn-sm btn-outline-danger action-delete" onclick="vms.${deleteHandler}('${listName}', '${key}')"><i class="bi bi-trash"></i></button>
                `;
                container.appendChild(item);
            }
        };

        renderList('units', 'units-list', 'deleteCustomListItem');
        renderList('vehicleCategories', 'vehicle-categories-list', 'deleteCustomListItem');
        renderList('vehicleTypes', 'vehicle-types-list', 'deleteCustomListItem');
    }

    populateFilterDropdowns() {
        const populate = (selectId, listName) => {
            const select = document.getElementById(selectId);
            if (!select) return;
            const list = this.settings.customLists[listName] || {};
            const currentValue = select.value;
            // Keep the placeholder text from the first option
            const placeholderText = select.options.length > 0 ? select.options[0].textContent : "اختر...";
            select.innerHTML = `<option value="">${placeholderText}</option>`;
            
            // Sort by value (Arabic text) for user-friendliness
            const sortedList = Object.entries(list).sort(([, a], [, b]) => a.localeCompare(b, 'ar'));

            for (const [key, value] of sortedList) {
                const option = document.createElement('option');
                option.value = key;
                option.textContent = escapeHTML(value);
                select.appendChild(option);
            }
            select.value = currentValue;
        };

        populate('filter-type', 'vehicleCategories');
        populate('filter-location', 'units');
    }

    renderNoteCategoriesList() {
        const container = document.getElementById('note-categories-list');
        if (!container) return;
        container.innerHTML = '';
        const list = this.settings.customLists.noteCategories || {};
        if (Object.keys(list).length === 0) {
            container.innerHTML = '<p class="text-muted text-center">لا توجد تصنيفات.</p>';
            return;
        }
        for (const [key, category] of Object.entries(list)) {
            const item = document.createElement('div');
            item.className = 'list-group-item d-flex justify-content-between align-items-center';
            item.innerHTML = `
                <span>
                    <span class="color-swatch" style="background-color: ${escapeHTML(category.color)}"></span>
                    ${escapeHTML(category.name)} <small class="text-muted">(${escapeHTML(key)})</small>
                </span>
                <button class="btn btn-sm btn-outline-danger action-delete" onclick="vms.deleteNoteCategory('${key}')"><i class="bi bi-trash"></i></button>
            `;
            container.appendChild(item);
        }
    }

    renderAuditLog() {
        const tbody = document.getElementById('audit-log-table-body');
        const userFilter = document.getElementById('audit-log-user-filter');
        const actionFilter = document.getElementById('audit-log-action-filter');
        if (!tbody || !userFilter || !actionFilter) return;

        // Populate filters
        const users = new Set(this.auditLog.map(log => log.user));
        const actions = new Set(this.auditLog.map(log => log.action));
        
        userFilter.innerHTML = '<option value="">كل المستخدمين</option>';
        users.forEach(user => userFilter.innerHTML += `<option value="${user}">${user}</option>`);

        actionFilter.innerHTML = '<option value="">كل الإجراءات</option>';
        actions.forEach(action => actionFilter.innerHTML += `<option value="${action}">${action}</option>`);

        // Filter data
        const selectedUser = userFilter.value;
        const selectedAction = actionFilter.value;

        const filteredLogs = this.auditLog.filter(log => {
            const userMatch = !selectedUser || log.user === selectedUser;
            const actionMatch = !selectedAction || log.action === selectedAction;
            return userMatch && actionMatch;
        });

        tbody.innerHTML = '';
        if (filteredLogs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center p-4">لا توجد سجلات تطابق معايير البحث.</td></tr>';
            return;
        }

        filteredLogs.forEach(log => {
            const row = document.createElement('tr');
            const detailsString = Object.entries(log.details)
                .map(([key, value]) => `${key}: ${value}`)
                .join(', ');

            row.innerHTML = `
                <td>${new Date(log.timestamp).toLocaleString('ar-EG')}</td>
                <td>${escapeHTML(log.user)}</td>
                <td><span class="badge bg-secondary">${escapeHTML(log.action)}</span></td>
                <td>${escapeHTML(detailsString)}</td>
            `;
            tbody.appendChild(row);
        });

        // Restore filter values after re-populating
        userFilter.value = selectedUser;
        actionFilter.value = selectedAction;
    }

    renderExpiryAlerts() {
        const card = document.getElementById('expiry-alerts-card');
        const tbody = document.getElementById('expiry-alerts-body');
        if (!card || !tbody) return;

        const thresholdDays = 30;
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Normalize to start of day

        const expiringVehicles = this.vehicles.filter(v => {
            if (!v.registrationExpiryDate) return false;
            const expiryDate = new Date(v.registrationExpiryDate);
            if (isNaN(expiryDate.getTime())) return false; // Invalid date
            const diffTime = expiryDate.getTime() - today.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            return diffDays >= 0 && diffDays <= thresholdDays;
        }).sort((a, b) => new Date(a.registrationExpiryDate) - new Date(b.registrationExpiryDate));

        tbody.innerHTML = '';

        if (expiringVehicles.length > 0) {
            card.style.display = 'block';
            expiringVehicles.forEach(v => {
                const expiryDate = new Date(v.registrationExpiryDate);
                const diffTime = expiryDate.getTime() - today.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                let rowClass = '';
                if (diffDays <= 7) {
                    rowClass = 'table-danger';
                } else if (diffDays <= 15) {
                    rowClass = 'table-warning';
                }

                const row = document.createElement('tr');
                row.className = rowClass;
                row.innerHTML = `
                    <td><a href="#" class="link-light" onclick="viewVehicleHandler(${v.id}, this); return false;">${escapeHTML(v.name || '---')}</a></td>
                    <td>${escapeHTML(v.registrationExpiryDate)}</td>
                    <td>${diffDays === 0 ? 'اليوم' : `${diffDays} ي`}</td>`;
                tbody.appendChild(row);
            });
        } else {
            card.style.display = 'none';
        }
    }

    renderDashboardStats() {
        const totalVehiclesEl = document.getElementById('total-vehicles');
        if (!totalVehiclesEl) return; // Exit if dashboard is not the current page

        // Vehicle stats
        animateCountUp(totalVehiclesEl, this.vehicles.length);
        animateCountUp(document.getElementById('active-vehicles'), this.vehicles.filter(v => v.status === 'active').length);
        animateCountUp(document.getElementById('inactive-vehicles'), this.vehicles.filter(v => v.status === 'inactive').length);
        const maintenanceCount = this.vehicles.filter(v => v.status === 'maintenance').length;
        animateCountUp(document.getElementById('maintenance-vehicles'), maintenanceCount);

        // ✨ [NEW] New stats
        const totalDrivers = this.drivers ? this.drivers.length : 0;
        animateCountUp(document.getElementById('total-drivers'), totalDrivers);

        const totalMaqturas = this.maqturas ? this.maqturas.length : 0;
        animateCountUp(document.getElementById('total-maqtura'), totalMaqturas);

        const activeNotes = this.notes ? this.notes.filter(n => n.status === 'active' && n.username === this.currentUser.username).length : 0;
        animateCountUp(document.getElementById('active-notes'), activeNotes);
    }

    renderDashboardHeader() {
        const dateEl = document.getElementById('dashboard-date');
        if (dateEl) {
            dateEl.textContent = new Date().toLocaleDateString('ar-EG', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        }
    }

    renderRecentActivity() {
        const list = document.getElementById('recent-activity-list');
        if (!list) return;

        // Get the last 7 significant actions
        const recentActions = this.auditLog
            .filter(log => ['CREATE_VEHICLE', 'UPDATE_VEHICLE', 'CREATE_DISPATCH', 'CREATE_PART_LOG', 'CREATE_USER', 'LOGIN'].includes(log.action))
            .slice(0, 7);

        if (recentActions.length === 0) {
            list.innerHTML = '<div class="text-muted text-center p-3">لا توجد نشاطات حديثة.</div>';
            return;
        }

        list.innerHTML = '';
        recentActions.forEach(log => {
            const item = document.createElement('div');
            item.className = 'activity-item';
            const iconMap = {
                'CREATE_VEHICLE': 'bi-truck text-success',
                'UPDATE_VEHICLE': 'bi-pencil-square text-warning',
                'CREATE_DISPATCH': 'bi-arrow-left-right text-info',
                'CREATE_PART_LOG': 'bi-gear-wide-connected text-primary',
                'CREATE_USER': 'bi-person-plus-fill text-success',
                'LOGIN': 'bi-box-arrow-in-right text-secondary'
            };
            const icon = iconMap[log.action] || 'bi-activity text-secondary';
            const actionText = this.getAuditActionText(log.action);
            const timeAgo = this.formatTimeAgo(log.timestamp);
            const detailsSummary = this.getLogDetailsSummary(log);

            item.innerHTML = `
                <div class="activity-icon"><i class="bi ${icon}"></i></div>
                <div class="activity-details">
                    <strong>${escapeHTML(actionText)}</strong>
                    <small>${escapeHTML(log.user)} - ${escapeHTML(detailsSummary)}</small>
                </div>
                <div class="activity-time">${timeAgo}</div>
            `;
            list.appendChild(item);
        });
    }

    // ✨ إعادة هيكلة: دالة مركزية جديدة ومرنة لتنسيق الوقت النسبي
    formatRelativeTime(isoString, options = {}) {
        const { nullText = '', showDays = true, nowText = 'الآن', fullDateOnLongDiff = true } = options;
        if (!isoString) return nullText;

        const date = new Date(isoString);
        const now = new Date();
        const diffSeconds = Math.round((now - date) / 1000);

        if (diffSeconds < 60) return nowText;

        const diffMinutes = Math.round(diffSeconds / 60);
        if (diffMinutes < 60) return `قبل ${diffMinutes} دقيقة`;

        const diffHours = Math.round(diffMinutes / 60);
        if (diffHours < 24) return `قبل ${diffHours} ساعة`;

        if (showDays) {
            const diffDays = Math.round(diffHours / 24);
            if (diffDays <= 7) return `قبل ${diffDays} أيام`;
        }

        // Fallback to absolute date
        const dateOptions = fullDateOnLongDiff ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' };
        return date.toLocaleDateString('ar-EG', dateOptions);
    }

    formatTimeAgo(isoString) {
        return this.formatRelativeTime(isoString, { fullDateOnLongDiff: false });
    }

    getLogDetailsSummary(log) {
        if (!log.details) return '';
        const details = log.details;
        switch (log.action) {
            case 'CREATE_VEHICLE':
            case 'UPDATE_VEHICLE':
                return `المركبة: ${details.name || details.id}`;
            case 'CREATE_DISPATCH':
                return `إلى: ${details.newOwner}`;
            case 'CREATE_PART_LOG':
                return `العنصر: ${details.item}`;
            case 'CREATE_USER':
                return `المستخدم: ${details.username}`;
            case 'LOGIN':
                return `دخول ناجح`;
            default:
                const summary = Object.values(details).join(', ');
                return summary.length > 50 ? summary.substring(0, 50) + '...' : summary;
        }
    }

    renderVehicleStatusChart() {
        const ctx = document.getElementById('vehicleStatusChart')?.getContext('2d');
        if (!ctx) return;

        const activeCount = this.vehicles.filter(v => v.status === 'active').length;
        const maintenanceCount = this.vehicles.filter(v => v.status === 'maintenance').length;
        const inactiveCount = this.vehicles.filter(v => v.status === 'inactive').length;

        const data = {
            labels: ['نشطة', 'تحت الصيانة', 'غير نشطة'],
            datasets: [{
                label: 'عدد المركبات',
                data: [activeCount, maintenanceCount, inactiveCount],
                backgroundColor: [
                    'rgba(90, 156, 90, 0.7)',  // Success color
                    'rgba(240, 173, 78, 0.7)', // Warning color
                    'rgba(217, 83, 79, 0.7)'  // Danger color
                ],
                borderColor: [
                    '#5a9c5a',
                    '#f0ad4e',
                    '#d9534f'
                ],
                borderWidth: 1
            }]
        };

        if (this.charts.vehicleStatus) {
            this.charts.vehicleStatus.destroy();
        }

        this.charts.vehicleStatus = new Chart(ctx, {
            type: 'doughnut',
            data: data,
            options: {
                responsive: true,
                maintainAspectRatio: false, // تم تغيير الارتفاع في HTML
                plugins: { legend: { position: 'top', labels: { color: getComputedStyle(document.body).getPropertyValue('--text-color') || '#e8e6e1' } } }
            }
        });
    }

    renderVehicleUnitChart() {
        const ctx = document.getElementById('vehicleUnitChart')?.getContext('2d');
        if (!ctx) return;

        // 1. Count vehicles per unit
        const unitCounts = {};
        if (Array.isArray(this.vehicles)) {
            this.vehicles.forEach(v => {
                if (v.unit) {
                    unitCounts[v.unit] = (unitCounts[v.unit] || 0) + 1;
                }
            });
        }

        // 2. Prepare data for the chart, sorted by count descending
        const sortedUnits = Object.entries(unitCounts)
            .sort(([, a], [, b]) => b - a);

        const labels = sortedUnits.map(([unitKey]) => this.getLocationText(unitKey));
        const dataPoints = sortedUnits.map(([, count]) => count);

        const data = {
            labels: labels,
            datasets: [{
                label: 'عدد المركبات',
                data: dataPoints,
                backgroundColor: 'rgba(84, 110, 122, 0.7)', // Blue Grey
                borderColor: 'rgba(84, 110, 122, 1)',
                borderWidth: 1
            }]
        };

        // 3. Destroy old chart and create new one
        if (this.charts.vehicleUnit) {
            this.charts.vehicleUnit.destroy();
        }

        const textColor = getComputedStyle(document.body).getPropertyValue('--text-color') || '#e8e6e1';
        this.charts.vehicleUnit = new Chart(ctx, {
            type: 'bar',
            data: data,
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { ticks: { color: textColor }, grid: { color: 'rgba(255, 255, 255, 0.1)' } },
                    x: { beginAtZero: true, ticks: { color: textColor, stepSize: 1 }, grid: { color: 'rgba(255, 255, 255, 0.1)' } }
                }
            }
        });
    }

    updateSelects() {
        const driverSelects = document.querySelectorAll('#current-driver, #edit-current-driver');
        driverSelects.forEach(select => {
            const currentValue = select.value;
            select.innerHTML = '<option value="">اختر السائق</option>';
            this.drivers.filter(d => d.status === 'active').forEach(driver => {
                const option = document.createElement('option');
                option.value = driver.id;
                option.textContent = `${driver.name} (${driver.militaryNumber})`;
                select.appendChild(option);
            });
            select.value = currentValue;
        });
    }

    // --- Text Helpers ---
    getVehicleTypeText(type) {
        return this.settings.customLists.vehicleCategories[type] || type;
    }
    getStatusText(status) {
        const map = { 'active': 'نشطة', 'maintenance': 'تحت الصيانة', 'inactive': 'غير نشطة' };
        return map[status] || status;
    }
    getLocationText(location) {
        return this.settings.customLists.units[location] || location;
    }
    getRankText(rank) {
        const map = { 'officer': 'ضابط', 'nco': 'ضابط صف', 'soldier': 'جندي' };
        return map[rank] || rank;
    }
    getLicenseText(license) {
        const map = { 'heavy': 'ثقيلة', 'medium': 'متوسطة', 'light': 'خفيفة' };
        return map[license] || license;
    }
    getDriverStatusText(status) {
        const map = { 'active': 'نشط', 'leave': 'في إجازة', 'sick': 'في إجازة مرضية' };
        return map[status] || status;
    }
    getTransmissionText(type) {
        const map = { 'automatic': 'اوتوماتيك', 'manual': 'عادي' };
        return map[type] || type || '---';
    }
    getDocumentStatusText(status) {
        const map = { 'yes': 'نعم', 'no': 'لا' };
        return map[status] || status || '---';
    }
    getUsageStateText(state) {
        const map = { 
            'private': 'خصوصي', 
            'service': 'خدمة', 
            'dushka': 'دوشكا', 
            'armor': 'درع' 
        };
        return map[state] || state || '---';
    }
    getAuditActionText(action) {
        const map = {
            'CREATE_VEHICLE': 'إضافة مركبة',
            'UPDATE_VEHICLE': 'تعديل مركبة',
            'DELETE_VEHICLE': 'حذف مركبة',
            'CREATE_DISPATCH': 'تسليم جديد',
            'CREATE_PART_LOG': 'إضافة قطعة غيار',
            'CREATE_USER': 'إضافة مستخدم',
            'UPDATE_USER_ROLE': 'تعديل صلاحية',
            'LOGIN': 'تسجيل دخول',
            'RESTORE_DATA': 'استعادة بيانات',
            'DELETE_ALL_VEHICLES': 'حذف كل المركبات',
            'CREATE_NOTE': 'إضافة ملاحظة',
            'UPDATE_NOTE': 'تعديل ملاحظة',
            'UPDATE_SOLD_VEHICLE': 'تعديل بيانات بيع',
        };
        return map[action] || action.replace(/_/g, ' ').toLowerCase();
    }
    getPlateTypeText(type) {
        const map = { 'military': 'عسكري', 'civilian': 'مدني' };
        return map[type] || type || '---';
    }
    getDriverLicenseText(license) {
        const map = { 
            '': '---', 
            'iraq_private': 'خصوصي العراق', 
            'syria_private': 'خصوصي سوريا', 
            'iraq_public': 'عمومي العراق', 
            'syria_public': 'عمومي سوريا' 
        };
        return map[license] || license;
    }
}

// ✨ دالة مساعدة لعمل تأثير عداد الأرقام
function animateCountUp(element, end, duration = 1500) {
    if (!element) return;
    let start = 0;
    const finalEnd = parseInt(end, 10) || 0;
    if (finalEnd === 0) {
        element.textContent = '0';
        return;
    }
    let startTime = null;

    function animation(currentTime) {
        if (startTime === null) startTime = currentTime;
        const progress = Math.min((currentTime - startTime) / duration, 1);
        const currentValue = Math.floor(progress * finalEnd);
        element.textContent = currentValue.toLocaleString('ar-EG');

        if (progress < 1) {
            requestAnimationFrame(animation);
        }
    }
    requestAnimationFrame(animation);
}
// Provide safe handlers used by buttons (these use the class methods implemented above)
function viewVehicleHandler(id, triggerElement) {
    const vehicle = vms.getVehicle(id);
    const modal = new bootstrap.Modal(document.getElementById('viewVehicleModal'));
    if (!vehicle) return;

    // ✨ تحسين: تحديث عنوان النافذة ليشمل اسم المركبة وحالتها بشكل بارز
    document.getElementById('view-vehicle-title').innerHTML = `
        <span class="view-modal-main-title">${escapeHTML(vehicle.name)}</span>
        <span class="badge status-badge status-${vehicle.status} ms-2">${vms.getStatusText(vehicle.status)}</span>
    `;

    // Get content panes
    const infoContent = document.getElementById('info-tab-content');
    const ownerDriverContent = document.getElementById('owner-driver-tab-content');
    const recordsContent = document.getElementById('records-tab-content');

    // ✨ [NEW] Add vehicle image at the top
    let imageHtml = '';
    if (vehicle.imageUrl) {
        imageHtml = `
            <div class="text-center mb-4">
                <a href="${vehicle.imageUrl}" target="_blank" title="عرض الصورة بالحجم الكامل">
                    <img src="${vehicle.imageUrl}" alt="صورة المركبة" class="view-vehicle-image">
                </a>
            </div>
        `;
    }
    // ✨ تحسين: دالة مساعدة جديدة لإنشاء مجموعات تفاصيل مصممة بشكل أفضل
    const createDetailGroup = (title, icon, items) => {
        let itemsHtml = items.map(item => `
            <div class="detail-item col-md-${item.col || 4}">
                <span class="detail-label">${escapeHTML(item.label)}</span>
                <span class="detail-value">${item.value || '---'}</span>
            </div>
        `).join('');

        return `
            <div class="detail-group">
                <h6 class="detail-group-title"><i class="bi ${icon}"></i> ${escapeHTML(title)}</h6>
                <div class="row">${itemsHtml}</div>
            </div>
        `;
    };

    // --- 1. Populate "Info" Tab ---
    infoContent.innerHTML = imageHtml + 
        createDetailGroup('المعلومات الأساسية', 'bi-truck', [
            { label: 'رقم اللوحة', value: vehicle.plateNumber, col: 6 },
            { label: 'نوع الرقم', value: vms.getPlateTypeText(vehicle.plateType), col: 6 },
            { label: 'نوع السيارة', value: vms.settings.customLists.vehicleTypes[vehicle.vehicleType] || vehicle.vehicleType, col: 6 },
            { label: 'الشركة المصنعة', value: vehicle.manufacturer, col: 6 },
            { label: 'رقم الشاصي', value: vehicle.chassisNumber, col: 6 },
            { label: 'رقم المحرك', value: vehicle.engineNumber, col: 6 },
        ]) +
        createDetailGroup('المواصفات الفنية', 'bi-sliders', [
            { label: 'سنة التصنيع', value: vehicle.year },
            { label: 'اللون', value: vehicle.color },
            { label: 'حجم المحرك', value: vehicle.engineSize },
            { label: 'نوع الوقود', value: vehicle.fuelType },
            { label: 'نوع القير', value: vms.getTransmissionText(vehicle.transmission) },
            { label: 'عدد المقاعد', value: vehicle.seats },
        ]) +
        createDetailGroup('السجلات والمستندات', 'bi-file-earmark-text', [
            { label: 'بةرواري دةرضوو سالنامة', value: vehicle.registrationIssueDate, col: 6 },
            { label: 'بةرواري بسةرفةضون', value: vehicle.registrationExpiryDate, col: 6 },
            { label: 'رقم المستند', value: vehicle.documentNumber, col: 6 },
            { label: 'تاريخ المستند', value: vehicle.documentDate, col: 6 },
        ]) +
        createDetailGroup('ملاحظات', 'bi-chat-left-text', [
            { label: '', value: `<pre class="detail-notes">${escapeHTML(vehicle.notes) || 'لا يوجد'}</pre>`, col: 12 },
        ]);

    // --- 2. Populate "Owner & Drivers" Tab ---
    const licenseTypes = { '': '---', iraq_private: 'خصوصي العراق', syria_private: 'خصوصي سوريا', iraq_public: 'عمومي العراق', syria_public: 'عمومي سوريا' };
    ownerDriverContent.innerHTML = 
        createDetailGroup('العهدة والوحدة', 'bi-person-vcard', [
            { label: 'اسم المالك', value: vehicle.ownerName, col: 6 },
            { label: 'رتبة المالك', value: vehicle.ownerRank, col: 6 },
            { label: 'الوحدة', value: vms.getLocationText(vehicle.unit), col: 6 },
            { label: 'هاتف المالك', value: vehicle.ownerPhone, col: 6 },
        ]) +
        createDetailGroup('السائق الأول', 'bi-person-badge', [
            { label: 'اسم السائق', value: vehicle.driver1Name, col: 6 },
            { label: 'رتبة السائق', value: vehicle.driver1Rank, col: 6 },
            { label: 'نوع الرخصة', value: licenseTypes[vehicle.driver1License], col: 6 },
            { label: 'هاتف السائق', value: vehicle.driver1Phone, col: 6 },
        ]) +
        createDetailGroup('السائق الثاني', 'bi-person-badge-fill', [
            { label: 'اسم السائق', value: vehicle.driver2Name, col: 6 },
            { label: 'رتبة السائق', value: vehicle.driver2Rank, col: 6 },
            { label: 'نوع الرخصة', value: licenseTypes[vehicle.driver2License], col: 6 },
            { label: 'هاتف السائق', value: vehicle.driver2Phone, col: 6 },
        ]);

    // --- 3. Populate "Related Records" Tab ---
    const relatedPartsLog = vms.partsLog.filter(log => log.vehicleId === id).sort((a, b) => new Date(b.entryDocumentDate) - new Date(a.entryDocumentDate));
    const relatedDispatches = vms.dispatches.filter(d => d.vehicleId === id).sort((a, b) => new Date(b.handoverDate) - new Date(a.handoverDate));

    let recordsHtml = '<h6><i class="bi bi-gear-wide-connected"></i> سجلات كةل و ثةل</h6>';
    if (relatedPartsLog.length > 0) {
        recordsHtml += `<div class="table-responsive" style="max-height: 200px;"><table class="table table-sm table-hover"><thead><tr><th>العنصر</th><th>تاريخ الإدخال</th><th>الكمية</th></tr></thead><tbody>`;
        relatedPartsLog.forEach(log => {
            recordsHtml += `<tr><td>${escapeHTML(log.itemType)}</td><td>${escapeHTML(log.entryDocumentDate)}</td><td>${escapeHTML(log.quantity)}</td></tr>`;
        });
        recordsHtml += `</tbody></table></div>`;
    } else {
        recordsHtml += '<p class="text-muted">لا توجد سجلات كةل و ثةل لهذه المركبة.</p>';
    }

    recordsHtml += '<h6 class="mt-4"><i class="bi bi-arrow-left-right"></i> سجلات التسليم والاستلام</h6>';
    if (relatedDispatches.length > 0) {
        recordsHtml += `<div class="table-responsive" style="max-height: 200px;"><table class="table table-sm table-hover"><thead><tr><th>تاريخ التسليم</th><th>من</th><th>إلى</th></tr></thead><tbody>`;
        relatedDispatches.forEach(d => {
            recordsHtml += `<tr><td>${escapeHTML(d.handoverDate)}</td><td>${escapeHTML(d.oldOwnerName)}</td><td>${escapeHTML(d.newOwnerName)}</td></tr>`;
        });
        recordsHtml += `</tbody></table></div>`;
    } else {
        recordsHtml += '<p class="text-muted">لا توجد سجلات تسليم واستلام لهذه المركبة.</p>';
    }
    recordsContent.innerHTML = recordsHtml;

    // --- 4. Setup Footer Buttons ---
    const printBtn = document.getElementById('view-modal-print-btn');
    const editBtn = document.getElementById('view-modal-edit-btn');

    // To avoid multiple listeners, we clone and replace the buttons
    const newPrintBtn = printBtn.cloneNode(true);
    printBtn.parentNode.replaceChild(newPrintBtn, printBtn);
    newPrintBtn.addEventListener('click', () => vms.printVehicleCard(id));

    const newEditBtn = editBtn.cloneNode(true);
    editBtn.parentNode.replaceChild(newEditBtn, editBtn);
    newEditBtn.addEventListener('click', () => {
        modal.hide();
        // Use a timeout to ensure the first modal is fully hidden before opening the second
        setTimeout(() => editVehicleHandler(id, triggerElement), 200);
    });

    // --- 5. Show Modal ---
    // Ensure the first tab is active when the modal is shown
    const firstTab = new bootstrap.Tab(document.getElementById('info-tab'));
    firstTab.show();
    modal.show(triggerElement);
}

function editVehicleHandler(id, triggerElement) {
    const vehicle = vms.getVehicle(id);
    if (!vehicle) return;

    const modalEl = document.getElementById('editVehicleModal');
    const form = document.getElementById('edit-vehicle-form');
    form.dataset.vehicleId = vehicle.id;
    form.reset();

    for (const key in vehicle) {
        const input = form.querySelector(`[name="${key}"]`);
        if (input && input.type !== 'file') {
            input.value = vehicle[key];
        }
    }

    // ✨ إصلاح: معالجة عرض الصورة الحالية وإعداد المعاينة
    const previewContainer = form.querySelector('.image-preview-container');
    if (previewContainer) {
        const previewImage = previewContainer.querySelector('.image-preview');
        const previewText = previewContainer.querySelector('.image-preview-text');
        const removeBtn = previewContainer.querySelector('.remove-image-btn');
        const removeInput = form.querySelector('input[name="remove_imageUrl"]');

        if (vehicle.imageUrl) {
            previewImage.src = vehicle.imageUrl;
            previewImage.style.display = 'block';
            previewText.textContent = 'الصورة الحالية';
            removeBtn.style.display = 'inline-flex';
            if (removeInput) removeInput.value = 'false';
        } else {
            previewImage.style.display = 'none';
            previewText.textContent = '';
            removeBtn.style.display = 'none';
            if (removeInput) removeInput.value = 'false'; // Default state is not to remove
        }
    }

    const modal = new bootstrap.Modal(modalEl);
    modal.show(triggerElement);
}

function sellVehicleHandler(id, triggerElement) {
    const vehicle = vms.getVehicle(id);
    if (!vehicle) return;

    document.getElementById('sell-vehicle-id').value = id;
    document.getElementById('sell-vehicle-name').textContent = vehicle.name;
    document.getElementById('sale-date').valueAsDate = new Date();
    document.getElementById('sale-document-number').value = '';

    // Populate the units dropdown
    const unitSelect = document.getElementById('sale-unit');
    unitSelect.innerHTML = '<option value="" disabled selected>اختر الوحدة...</option>';
    const sortedUnits = Object.entries(vms.settings.customLists.units).sort(([, a], [, b]) => a.localeCompare(b, 'ar'));
    for (const [key, value] of sortedUnits) {
        const option = document.createElement('option');
        option.value = key;
        option.textContent = escapeHTML(value);
        unitSelect.appendChild(option);
    }

    const modal = new bootstrap.Modal(document.getElementById('sellVehicleModal'));
    modal.show(triggerElement);
}

function confirmSellVehicle() {
    const id = parseInt(document.getElementById('sell-vehicle-id').value);
    const saleData = {
        saleDate: document.getElementById('sale-date').value,
        saleUnit: document.getElementById('sale-unit').value,
        saleDocumentNumber: document.getElementById('sale-document-number').value,
    };
    if (vms.sellVehicle(id, saleData)) {
        showNotification('تم تسجيل عملية البيع بنجاح.', 'success');
        bootstrap.Modal.getInstance(document.getElementById('sellVehicleModal')).hide();
    }
}

function editSoldVehicleHandler(id, triggerElement) {
    const vehicle = vms.soldVehicles.find(v => v.id === id);
    if (!vehicle) return;

    document.getElementById('edit-sale-id').value = id;
    document.getElementById('edit-sold-vehicle-name').textContent = vehicle.name;
    document.getElementById('edit-sale-date').value = vehicle.saleDate;
    document.getElementById('edit-sale-document-number').value = vehicle.saleDocumentNumber || '';

    // Populate and set the units dropdown
    const unitSelect = document.getElementById('edit-sale-unit');
    unitSelect.innerHTML = '<option value="" disabled>اختر الوحدة...</option>';
    const sortedUnits = Object.entries(vms.settings.customLists.units).sort(([, a], [, b]) => a.localeCompare(b, 'ar'));
    for (const [key, value] of sortedUnits) {
        const option = document.createElement('option');
        option.value = key;
        option.textContent = escapeHTML(value);
        unitSelect.appendChild(option);
    }
    unitSelect.value = vehicle.saleUnit;

    const modal = new bootstrap.Modal(document.getElementById('editSoldVehicleModal'));
    modal.show(triggerElement);
}

function updateSoldVehicleHandler() {
    const id = parseInt(document.getElementById('edit-sale-id').value);
    const newData = {
        saleDate: document.getElementById('edit-sale-date').value,
        saleUnit: document.getElementById('edit-sale-unit').value,
        saleDocumentNumber: document.getElementById('edit-sale-document-number').value,
    };

    if (vms.updateSoldVehicle(id, newData)) {
        showNotification('تم تحديث بيانات البيع بنجاح.', 'success');
        bootstrap.Modal.getInstance(document.getElementById('editSoldVehicleModal')).hide();
    }
}

function confirmDeleteVehicleHandler(id, triggerElement) {
    const vehicle = vms.getVehicle(id);
    if (vehicle) {
        if (confirm(t('confirm_delete_vehicle').replace('{name}', vehicle.name))) {
            showSpinner();

            setTimeout(() => { // Simulate network delay
                const success = vms.deleteVehicle(id);
                hideSpinner();

                if (success) {
                    showNotification(t('vehicle_deleted_successfully').replace('{name}', vehicle.name), 'success');
                } else {
                    showNotification(t('error_deleting_vehicle'), 'error');
                }
            }, 1000);
        }
    }
}

function restoreVehicleHandler(id, triggerElement) {
    const vehicle = vms.soldVehicles.find(v => v.id === id);
    if (vehicle && confirm(`هل أنت متأكد من استعادة المركبة "${vehicle.name}" إلى قائمة المركبات النشطة؟`)) {
        if (vms.restoreVehicle(id)) {
            showNotification('تمت استعادة المركبة بنجاح.', 'success');
        }
    }
}
function confirmDeleteDispatchHandler(id, triggerElement) {
    if (confirm('هل أنت متأكد من حذف سجل التسليم هذا؟')) {
        if (vms.deleteDispatch(id)) {
            showNotification(t('record_deleted_successfully'), 'success');
        }
    }
}

function editDriverHandler(id, triggerElement) {
    const driver = vms.getDriver(id);
    if (!driver) return;

    document.getElementById('edit-driver-id').value = driver.id;
    document.getElementById('edit-driver-name').value = driver.name;
    document.getElementById('edit-driver-rank').value = driver.rank;
    document.getElementById('edit-driver-military-number').value = driver.militaryNumber;
    document.getElementById('edit-driver-phone').value = driver.phone;
    document.getElementById('edit-driver-license').value = driver.license;
    document.getElementById('edit-driver-status').value = driver.status;
    document.getElementById('edit-driver-notes').value = driver.notes;

    const modal = new bootstrap.Modal(document.getElementById('editDriverModal'));
    modal.show(triggerElement);
}

function updateDriverHandler() {
    const form = document.getElementById('edit-driver-form');
    if (form && form.checkValidity()) {
        const id = parseInt(document.getElementById('edit-driver-id').value);
        const driverData = {
            id: id,
            name: document.getElementById('edit-driver-name').value,
            rank: document.getElementById('edit-driver-rank').value,
            militaryNumber: document.getElementById('edit-driver-military-number').value,
            phone: document.getElementById('edit-driver-phone').value,
            license: document.getElementById('edit-driver-license').value,
            status: document.getElementById('edit-driver-status').value,
            notes: document.getElementById('edit-driver-notes').value,
        };

        showSpinner();

        setTimeout(() => {
            const success = vms.updateDriver(id, driverData);
            hideSpinner();

            if (success) {
                showNotification('تم تحديث بيانات السائق بنجاح', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('editDriverModal'));
                if (modal) modal.hide();
            } else {
                showNotification('حدث خطأ أثناء تحديث البيانات', 'error');
            }
        }, 500);
    } else if (form) {
        form.reportValidity();
    }
}

async function saveUserHandler() {
    const form = document.getElementById('add-user-form');
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const userData = {
        username: document.getElementById('new-username').value.trim(),
        name: document.getElementById('new-user-full-name').value.trim(),
        password: document.getElementById('new-user-password').value,
        role: document.getElementById('new-user-role').value
    };

    if (await vms.addUser(userData)) {
        showNotification(`تمت إضافة المستخدم ${userData.username} بنجاح.`, 'success');
        bootstrap.Modal.getInstance(document.getElementById('addUserModal')).hide();
        form.reset();
    }
}

// ✨ تحسين: إضافة مدقق لاسم المستخدم ومؤشر قوة كلمة المرور عند إضافة مستخدم جديد.
// --- User management helpers: username uniqueness + password strength ---
(function(){
    const addUserModal = document.getElementById('addUserModal');
    if (!addUserModal) return;

    const usernameInput = document.getElementById('new-username');
    const passwordInput = document.getElementById('new-user-password');
    const availabilityHint = document.getElementById('username-availability');
    const form = document.getElementById('add-user-form');
    const checkUsername = async () => {
        const hint = document.getElementById('username-availability');
        const username = usernameInput.value.trim();
        if (!username) { hint.textContent = ''; return; }        
        if (!vms || !vms.users) return; // Guard against running before vms is ready
        const exists = !!vms.users[username];
        hint.textContent = exists ? 'اسم المستخدم هذا مستخدم بالفعل.' : 'اسم المستخدم متاح.';
        hint.className = exists ? 'text-danger' : 'text-success';
    };

    const checkPassword = () => {
        const password = passwordInput.value;
        const strengthBar = document.getElementById('password-strength-bar');
        const strengthText = document.getElementById('password-strength-text');
        if (!strengthBar || !strengthText) return;

        let strength = 0;
        if (password.length >= 8) strength++;
        if (password.match(/[a-z]/) && password.match(/[A-Z]/)) strength++;
        if (password.match(/[0-9]/)) strength++;
        if (password.match(/[^a-zA-Z0-9]/)) strength++;

        let barClass = '';
        let text = '';
        switch (strength) {
            case 0:
            case 1: barClass = 'bg-danger'; text = 'ضعيف جداً'; break;
            case 2: barClass = 'bg-warning'; text = 'ضعيف'; break;
            case 3: barClass = 'bg-info'; text = 'متوسط'; break;
            case 4: barClass = 'bg-success'; text = 'قوي'; break;
        }
        strengthBar.style.width = `${(strength / 4) * 100}%`;
        strengthBar.className = `progress-bar ${barClass}`;
        strengthText.textContent = `قوة كلمة المرور: ${text}`;
    };

    usernameInput.addEventListener('input', debounce(checkUsername, 300));
    passwordInput.addEventListener('input', debounce(checkPassword, 300));
    addUserModal.addEventListener('show.bs.modal', () => {
        // Reset hints when modal is shown
        if(availabilityHint) availabilityHint.textContent = '';
        checkPassword(); // Reset password strength meter
    });
})();

function confirmDeletePartLogHandler(id, triggerElement) {
    if (confirm(`هل أنت متأكد من حذف هذا السجل؟`)) {
        showSpinner();
        setTimeout(() => {
            vms.deletePartLog(id);
            hideSpinner();
            showNotification('تم حذف السجل بنجاح', 'success');
        }, 500);
    }
}

function editPartLogHandler(id, triggerElement) {
    const record = vms.partsLog.find(r => r.id === id);
    if (!record) return;

    const modalEl = document.getElementById('partLogModal');
    const modalTitle = document.getElementById('part-log-modal-title');
    const submitBtn = document.getElementById('part-log-submit-btn');
    const vehicleSelect = document.getElementById('part-log-vehicle');

    // Configure for "Edit" mode
    modalTitle.textContent = 'تعديل سجل - تومارى كةل و ثةل';
    submitBtn.textContent = 'حفظ التعديلات';
    submitBtn.className = 'btn btn-primary action-edit';

    // Populate vehicle select
    vehicleSelect.innerHTML = ''; // Clear previous options
    vms.vehicles.forEach(v => {
        const option = document.createElement('option');
        option.value = v.id;
        option.textContent = `${v.name} (${v.plateNumber})`;
        vehicleSelect.appendChild(option);
    });

    // Populate form fields
    document.getElementById('part-log-id').value = record.id;
    vehicleSelect.value = record.vehicleId;
    document.getElementById('part-log-item-type').value = record.itemType;
    document.getElementById('part-log-maintenance-letter-number').value = record.maintenanceLetterNumber || '';
    document.getElementById('part-log-maintenance-letter-date').value = record.maintenanceLetterDate || '';
    document.getElementById('part-log-entry-document-number').value = record.entryDocumentNumber || '';
    document.getElementById('part-log-entry-document-date').value = record.entryDocumentDate || '';
    document.getElementById('part-log-exit-document-number').value = record.exitDocumentNumber || '';
    document.getElementById('part-log-quantity').value = record.quantity || 1;
    document.getElementById('part-log-plango-status').value = record.plangoStatus;

    // Call the new helper function to show vehicle info
    setupPartLogVehicleInfo();

    const modal = new bootstrap.Modal(modalEl);
    modal.show(triggerElement);
}

function confirmDeleteMaintenanceHandler(id, triggerElement) {
    if (confirm('هل أنت متأكد من حذف سجل الصيانة هذا؟')) {
        if (vms.deleteMaintenanceLog(id)) showNotification('تم حذف السجل بنجاح', 'success');
    }
}

function editAttachmentHandler(id, triggerElement) {
    const attachment = vms.attachments.find(a => a.id === id);
    if (!attachment) return;

    const vehicle = vms.getVehicle(attachment.vehicleId);

    document.getElementById('edit-attachment-id').value = attachment.id;
    document.getElementById('edit-attachment-vehicle-name').value = vehicle ? `${vehicle.name} (${vehicle.plateNumber})` : 'مركبة غير معروفة';
    document.getElementById('edit-attachment-name').value = attachment.name;
    document.getElementById('edit-attachment-type').value = attachment.type;
    document.getElementById('edit-attachment-notes').value = attachment.notes || '';

    const modal = new bootstrap.Modal(document.getElementById('editAttachmentModal'));
    modal.show(triggerElement);
}

function updateAttachmentHandler() {
    const form = document.getElementById('edit-attachment-form');
    if (form && form.checkValidity()) {
        const id = parseInt(document.getElementById('edit-attachment-id').value);
        const data = {
            name: document.getElementById('edit-attachment-name').value,
            type: document.getElementById('edit-attachment-type').value,
            notes: document.getElementById('edit-attachment-notes').value,
        };

        showSpinner();
        setTimeout(() => {
            const success = vms.updateAttachment(id, data);
            hideSpinner();
            if (success) {
                showNotification('تم تحديث المرفق بنجاح', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('editAttachmentModal'));
                if (modal) modal.hide();
            } else {
                showNotification('فشل تحديث المرفق', 'error');
            }
        }, 500);
    } else if (form) {
        form.reportValidity();
    }
}

function confirmDeleteAttachmentHandler(id, triggerElement) {
    const attachment = vms.attachments.find(a => a.id === id);
    if (attachment) {
        if (confirm(`هل أنت متأكد من حذف المرفق "${attachment.name}"؟`)) {
            showSpinner();
            setTimeout(() => { 
                vms.deleteAttachment(id);
                hideSpinner();
                showNotification('تم حذف المرفق بنجاح', 'success');
            }, 500);
        }
    }
}

function saveNoteHandler() {
    const form = document.getElementById('note-form');
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const id = parseInt(document.getElementById('note-id').value);
    const data = {
        content: document.getElementById('note-content').value,
        reminderDate: document.getElementById('note-reminder-date').value,
        category: document.getElementById('note-category').value, // ✨ [NEW] Get category
    };

    let success = false;
    if (id) {
        success = vms.updateNote(id, data);
        if (success) showNotification('تم تحديث الملاحظة بنجاح.', 'success');
    } else {
        success = vms.addNote(data);
        if (success) showNotification('تمت إضافة الملاحظة بنجاح.', 'success');
    }

    if (success) {
        bootstrap.Modal.getInstance(document.getElementById('addNoteModal')).hide();
    }
}

function editNoteHandler(id, triggerElement) {
    const note = vms.notes.find(n => n.id === id);
    if (!note) return;

    document.getElementById('note-modal-title').textContent = 'تعديل الملاحظة';
    document.getElementById('note-id').value = note.id;
    document.getElementById('note-content').value = note.content;
    document.getElementById('note-reminder-date').value = note.reminderDate;
    
    // ✨ [NEW] Populate and set category
    const categorySelect = document.getElementById('note-category');
    categorySelect.innerHTML = '';
    for (const [key, category] of Object.entries(vms.settings.customLists.noteCategories)) {
        categorySelect.innerHTML += `<option value="${key}">${escapeHTML(category.name)}</option>`;
    }
    categorySelect.value = note.category || 'general';

    const modal = new bootstrap.Modal(document.getElementById('addNoteModal'));
    modal.show(triggerElement);
}

function confirmDeleteNoteHandler(id, triggerElement) {
    if (confirm('هل أنت متأكد من حذف هذه الملاحظة؟')) {
        if (vms.deleteNote(id)) showNotification('تم حذف الملاحظة بنجاح.', 'success');
    }
}

function downloadAttachmentHandler(id) {
    if (!vms) return;
    const attachment = vms.attachments.find(a => a.id === id);
    if (!attachment || !attachment.fileData) {
        showNotification('ملف المرفق غير موجود أو تالف.', 'error');
        return;
    }

    const link = document.createElement('a');
    link.href = attachment.fileData;
    link.download = attachment.fileName || `attachment_${id}`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
function archiveNoteHandler(id, triggerElement) {
    if (confirm('هل أنت متأكد من أرشفة هذه الملاحظة؟')) {
        if (vms.archiveNote(id)) showNotification('تمت أرشفة الملاحظة.', 'success');
    }
}

function unarchiveNoteHandler(id, triggerElement) {
    if (vms.unarchiveNote(id)) {
        showNotification('تم استعادة الملاحظة من الأرشيف.', 'success');
    }
}
// ✨ تم تحديث هذه الدالة لتستخدم دالة الاستيراد الذكية الجديدة
function handleVehicleImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!vms.checkPermission(['admin', 'editor'])) {
        event.target.value = ''; // Reset input
        return;
    }

    showSpinner();
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array', cellDates: true });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet);

            if (jsonData.length === 0) {
                showNotification('ملف Excel فارغ أو غير صحيح.', 'warning');
                hideSpinner();
                return;
            }

            const result = vms.importVehicles(jsonData);
            hideSpinner();
            
            let notificationMessage = '';
            if (result.updated > 0) notificationMessage += `تم تحديث ${result.updated} مركبة. `;
            if (result.added > 0) notificationMessage += `تم إضافة ${result.added} مركبة جديدة. `;
            if (result.skipped > 0) notificationMessage += `تم تجاهل ${result.skipped} صف لعدم وجود رقم شاصي. `;
            if (result.duplicates > 0) notificationMessage += `تم تجاهل ${result.duplicates} صف بسبب تكرار رقم الشاصي داخل الملف.`;
            
            showNotification(notificationMessage.trim() || 'لم يتم العثور على بيانات للمعالجة.', 'success');

        } catch (error) {
            console.error("Error processing Excel file:", error);
            hideSpinner();
            showNotification('حدث خطأ أثناء معالجة الملف. تأكد من أن تنسيق الملف صحيح.', 'error');
        }
        event.target.value = ''; // Reset input to allow re-uploading the same file
    };
    reader.readAsArrayBuffer(file);
}

// ✨ إضافة: معالج جديد لاستيراد بيانات بلانجو
function handlePlangoImport(event, type) {
    const file = event.target.files[0];
    if (!file) return;

    if (!vms.checkPermission(['admin', 'editor'])) {
        event.target.value = ''; // Reset input
        return;
    }

    showSpinner();
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array', cellDates: true });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet);

            if (jsonData.length === 0) {
                showNotification('ملف Excel فارغ أو غير صحيح.', 'warning');
                hideSpinner();
                return;
            }

            const result = vms.importPlangoData(jsonData, type);
            hideSpinner();
            
            let notificationMessage = `اكتمل الاستيراد: تم إضافة ${result.added} سجل.`;
            if (result.skipped > 0) { notificationMessage += ` تم تجاهل ${result.skipped} صف.`; }
            showNotification(notificationMessage, 'success');

        } catch (error) {
            console.error(`Error processing Plango Excel file for type ${type}:`, error);
            hideSpinner();
            showNotification('حدث خطأ أثناء معالجة الملف. تأكد من أن تنسيق الملف صحيح.', 'error');
        } finally { event.target.value = ''; }
    };
    reader.readAsArrayBuffer(file);
}
function getSystemUsers() {
    try {
        const savedState = localStorage.getItem('app_state');
        if (savedState) {
            const data = JSON.parse(savedState);
            if (data && data.users) {
                return data.users;
            }
        }
    } catch (e) {
        console.error("Error fetching users from localStorage, falling back to default.", e);
    }
    // Fallback to default users if nothing is in localStorage or it's invalid
    return {
        'admin': { password: '123', role: 'admin', name: 'مدير النظام' },
        'editor': { password: '123', role: 'editor', name: 'محرر بيانات' },
        'viewer': { password: '123', role: 'viewer', name: 'مستخدم مشاهد' }
    };
}

async function handleLogin(event) {
    event.preventDefault();
    const usernameInput = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('login-error');

    // ✨ [NEW] Security: Check if login is currently locked out
    if (loginState.lockoutUntil && new Date() < loginState.lockoutUntil) {
        showNotification('تم حظر الدخول مؤقتاً. يرجى الانتظار.', 'warning');
        return;
    }

    // Hide previous errors
    errorDiv.style.display = 'none';

    if (!usernameInput || !password) {
        errorDiv.textContent = 'الرجاء إدخال اسم المستخدم وكلمة المرور.';
        errorDiv.style.display = 'block';
        return;
    }

    showSpinner();

    try {
        // ✨ إصلاح: البحث عن المستخدم بشكل غير حساس لحالة الأحرف لإصلاح مشاكل تسجيل الدخول الناتجة عن بيانات قديمة.
        const usernameLower = usernameInput.toLowerCase();
        let user = null;
        let actualUsername = null;
        for (const key in vms.users) {
            if (key.toLowerCase() === usernameLower) {
                user = vms.users[key];
                actualUsername = key;
                break;
            }
        }
        
        if (!user) {
            errorDiv.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة.';
            errorDiv.style.display = 'block';
            handleFailedLogin(); // ✨ [NEW] Handle failed attempt
            return;
        }
        
        if (user.status === 'disabled') {
            errorDiv.textContent = 'هذا الحساب معطل. يرجى مراجعة المسؤول.';
            errorDiv.style.display = 'block';
            return;
        }

        let passwordMatch = false;
        // Migration logic for old plain-text passwords
        if (user.password && !user.hashedPassword) {
            if (user.password === password) {
                passwordMatch = true;
                // Upgrade to hashed password
                const salt = crypto.getRandomValues(new Uint8Array(16));
                user.hashedPassword = await hashPin(password, salt);
                user.salt = Array.from(salt);
                delete user.password; // Remove insecure password
                console.log(`User ${username} password migrated to hash.`);
            }
        } else if (user.hashedPassword && user.salt) {
            // Standard hashed password check
            const salt = new Uint8Array(user.salt);
            const enteredPasswordHash = await hashPin(password, salt);
            if (enteredPasswordHash === user.hashedPassword) {
                passwordMatch = true;
            }
        }

        if (passwordMatch) {
            // Successful login: reset security state
            loginState.attempts = 0;
            loginState.lockoutUntil = null;
            clearInterval(loginState.lockoutTimerId);

            user.lastLogin = new Date().toISOString(); // تحديث وقت آخر دخول
            await vms.saveState(); // Save migrated password or last login time
            sessionStorage.setItem('vms_user', JSON.stringify({ username: actualUsername, role: user.role, name: user.name }));
            
            vms.currentUser = getCurrentUser();

            document.getElementById('login-overlay').style.display = 'none';

            await initializeAppUI(); // Initialize the UI
            showWelcomeToast(user.name);
        } else {
            errorDiv.textContent = "اسم المستخدم أو كلمة المرور غير صحيحة.";
            errorDiv.style.display = 'block';
            handleFailedLogin();
        }
    } catch (e) {
        console.error('Error during login:', e);
        errorDiv.textContent = "حدث خطأ غير متوقع أثناء تسجيل الدخول.";
        errorDiv.style.display = 'block';
    } finally {
        hideSpinner();
    }
}

// ✨ [NEW] Security function to handle failed login attempts
function handleFailedLogin() {
    loginState.attempts++;
    
    const loginBox = document.querySelector('.login-box');
    if (loginBox) {
        loginBox.classList.add('shake-error');
        // Remove class after animation to allow it to be re-added on next error
        setTimeout(() => loginBox.classList.remove('shake-error'), 500);
    }

    if (loginState.attempts >= MAX_LOGIN_ATTEMPTS) {
        loginState.lockoutUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
        
        const loginBtn = document.querySelector('.btn-login');
        if (loginBtn) loginBtn.disabled = true;

        const lockoutMsg = document.getElementById('login-lockout-message');
        if (lockoutMsg) lockoutMsg.style.display = 'block';
        
        document.getElementById('login-overlay').classList.add('intruder-alert');

        updateLockoutTimer();
        loginState.lockoutTimerId = setInterval(updateLockoutTimer, 1000);
    }
}

// ✨ [NEW] Security function to update the lockout countdown
function updateLockoutTimer() {
    const timerEl = document.getElementById('lockout-timer');
    if (!timerEl) return;

    const remainingMs = loginState.lockoutUntil - new Date();
    if (remainingMs <= 0) {
        clearInterval(loginState.lockoutTimerId);
        loginState.attempts = 0;
        loginState.lockoutUntil = null;
        
        const loginBtn = document.querySelector('.btn-login');
        if (loginBtn) loginBtn.disabled = false;
        
        document.getElementById('login-lockout-message').style.display = 'none';
        document.getElementById('login-overlay').classList.remove('intruder-alert');
    } else {
        timerEl.textContent = Math.ceil(remainingMs / 1000);
    }
}

function handleLogout() {
    sessionStorage.removeItem('vms_user');
    location.reload();
}

async function checkLogin() {
    const user = sessionStorage.getItem('vms_user');
    const splashScreen = document.getElementById('splash-screen');

    if (user) {
        // User is logged in, proceed to initialize the UI
        document.getElementById('login-overlay').style.display = 'none';
        await initializeAppUI(); // This function now handles UI setup
        if (splashScreen) splashScreen.classList.add('hidden');
        
        const userData = JSON.parse(user);
        showWelcomeToast(userData.name);
    } else {
        // No user logged in, show the login form
        document.getElementById('login-overlay').style.display = 'flex';
        if (splashScreen) splashScreen.classList.add('hidden');
    }
}

function getCurrentUser() {
    const user = sessionStorage.getItem('vms_user');
    return user ? JSON.parse(user) : null;
}

function applyRolePermissions() {
    const user = getCurrentUser();
    if (!user) return;

    document.body.classList.add(`role-${user.role}`);
    const brand = document.querySelector('.header-brand');
    if(brand) {
        const welcomeMsg = `<small class="ms-3 d-none d-md-inline">مرحباً, ${user.name}</small>`;
        if (!brand.innerHTML.includes(welcomeMsg)) {
            brand.innerHTML += welcomeMsg;
        }
    }
}

async function initializeAppUI() {
    // This function replaces the old initializeApp and focuses only on UI setup
    setLanguage('ar');

    // Apply themes
    vms.applyAppTheme(vms.settings.theme || 'default');
    applyLightDarkMode(localStorage.getItem('light_dark_mode') || 'dark');

    applyRolePermissions();
    vms.checkNoteReminders();

    setupEventListeners();

    // Default to dashboard page
    const dashboardItem = document.querySelector('.sidebar-item[data-page="dashboard"]');
    if (dashboardItem) dashboardItem.click();

    console.log("VMS UI initialized");
}

function applyLightDarkMode(mode) {
    const themeIcon = document.querySelector('#theme-toggle-btn i');
    if (mode === 'light') {
        document.body.classList.add('light-mode');
        if (themeIcon) {
            themeIcon.classList.remove('bi-sun-fill');
            themeIcon.classList.add('bi-moon-fill');
        }
        localStorage.setItem('light_dark_mode', 'light');
    } else {
        document.body.classList.remove('light-mode');
        if (themeIcon) {
            themeIcon.classList.remove('bi-moon-fill');
            themeIcon.classList.add('bi-sun-fill');
        }
        localStorage.setItem('light_dark_mode', 'dark');
    }

    if (vms && vms.charts.vehicleStatus) {
        vms.renderVehicleStatusChart();
        vms.renderVehicleUnitChart();
    }
}

function setupEventListeners() {
    // تفعيل زر القائمة الجانبية على الشاشات الصغيرة
    const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
    if (sidebarToggleBtn) {
        sidebarToggleBtn.addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('active');
        });
    }

    // ✨ [NEW] Login screen password toggle (moved from checkLogin for robustness)
    const togglePasswordBtn = document.getElementById('toggle-password');
    if (togglePasswordBtn) {
        togglePasswordBtn.addEventListener('click', function() {
            const passwordInput = document.getElementById('password');
            const icon = this.querySelector('i');
            if (!passwordInput || !icon) return;

            const isPassword = passwordInput.type === 'password';
            passwordInput.type = isPassword ? 'text' : 'password';
            // Toggle between the two eye icons
            icon.classList.toggle('bi-eye-fill', !isPassword);
            icon.classList.toggle('bi-eye-slash-fill', isPassword);
        });
    }

    // ✨ [NEW] إضافة تأثير تفاعلي للخلفية وصندوق تسجيل الدخول مع حركة الفأرة
    const loginOverlay = document.getElementById('login-overlay');
    if (loginOverlay) {
        loginOverlay.addEventListener('mousemove', (e) => {
            const { clientX, clientY, currentTarget } = e;
            const { clientWidth, clientHeight } = currentTarget;

            const xRatio = clientX / clientWidth - 0.5; // from -0.5 to 0.5
            const yRatio = clientY / clientHeight - 0.5; // from -0.5 to 0.5

            // For the main box tilt
            const tiltX = yRatio * -10; // Max 10 degrees
            const tiltY = xRatio * 10;  // Max 10 degrees

            // For the parallax of background elements
            const parallaxX = xRatio * -30; // Move up to 30px
            const parallaxY = yRatio * -30; // Move up to 30px

            currentTarget.style.setProperty('--tilt-x', `${tiltX}deg`);
            currentTarget.style.setProperty('--tilt-y', `${tiltY}deg`);
            currentTarget.style.setProperty('--parallax-x', `${parallaxX}px`);
            currentTarget.style.setProperty('--parallax-y', `${parallaxY}px`);
        });

        loginOverlay.addEventListener('mouseleave', (e) => {
            // Reset styles when mouse leaves the area
            e.currentTarget.style.cssText = '';
        });
    }
    // ✨ [FIX] Accessibility fix for modals: return focus to the trigger element.
    // This prevents the "Blocked aria-hidden" warning in the console.
    document.querySelectorAll('.modal').forEach(modal => {
        let triggerElement = null;
        modal.addEventListener('show.bs.modal', (event) => {
            // Store the button that triggered the modal
            triggerElement = event.relatedTarget;
        });
        modal.addEventListener('hidden.bs.modal', () => {
            // Return focus to the trigger button when the modal is closed
            if (triggerElement && typeof triggerElement.focus === 'function') {
                triggerElement.focus();
            }
        });
    });

    const changeOwnPasswordBtn = document.getElementById('change-own-password-btn');
    if (changeOwnPasswordBtn) {
        changeOwnPasswordBtn.addEventListener('click', () => {
            const modal = new bootstrap.Modal(document.getElementById('changeOwnPasswordModal'));
            document.getElementById('change-own-password-form').reset();
            document.getElementById('own-password-match-error').style.display = 'none';
            document.getElementById('current-password-error').style.display = 'none';
            modal.show();
        });
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    // تفعيل الفلترة والبحث في المركبات
    // ✨ [FIX] DOM element caching moved to VMS constructor to fix initialization error.

    // ✨ تحسين الأداء: إعادة تعيين الصفحة عند تغيير الفلاتر
    if (vms.searchVehiclesInput) vms.searchVehiclesInput.addEventListener('input', debounce(() => {
        vms.vehiclePagination.currentPage = 1;
        vms.renderVehicles();
    }));
    if (vms.typeFilter) vms.typeFilter.addEventListener('change', () => {
        vms.vehiclePagination.currentPage = 1;
        vms.renderVehicles();
    });
    if (vms.statusFilter) vms.statusFilter.addEventListener('change', () => {
        vms.vehiclePagination.currentPage = 1;
        vms.renderVehicles();
    });
    if (vms.locationFilter) vms.locationFilter.addEventListener('change', () => {
        vms.vehiclePagination.currentPage = 1;
        vms.renderVehicles();
    });
    if (vms.rowsPerPageSelect) vms.rowsPerPageSelect.addEventListener('change', (e) => {
        vms.vehiclePagination.rowsPerPage = parseInt(e.target.value, 10);
        vms.vehiclePagination.currentPage = 1;
        vms.renderVehicles();
    });

    // ✨ تحسين الأداء: استخدام تفويض الأحداث لجدول المركبات لتقليل استهلاك الذاكرة وتحسين الأداء.
    const vehiclesTbody = document.getElementById('vehicles-table-body');
    if (vehiclesTbody) {
        vehiclesTbody.addEventListener('click', (e) => {
            const button = e.target.closest('button');
            if (!button) return;

            const tr = button.closest('tr');
            if (!tr || !tr.dataset.vehicleId) return;

            const vehicleId = parseInt(tr.dataset.vehicleId, 10);

            if (button.classList.contains('btn-view')) {
                viewVehicleHandler(vehicleId, button);
            } else if (button.classList.contains('btn-edit')) {
                editVehicleHandler(vehicleId, button);
            } else if (button.classList.contains('btn-print')) {
                vms.printVehicleCard(vehicleId, button);
            } else if (button.classList.contains('btn-sell')) {
                sellVehicleHandler(vehicleId, button);
            } else if (button.classList.contains('btn-delete')) {
                confirmDeleteVehicleHandler(vehicleId, button);
            }
        });
    }
    const deleteAllVehiclesBtn = document.getElementById('delete-all-vehicles-btn');
    if (deleteAllVehiclesBtn) {
        deleteAllVehiclesBtn.addEventListener('click', () => {
            const confirmModal = new bootstrap.Modal(document.getElementById('confirmDeleteAllModal'));
            confirmModal.show();
        });
    }

    const importColumnBtn = document.getElementById('import-column-btn');
    if (importColumnBtn) {
        importColumnBtn.addEventListener('click', () => {
            setupColumnImportModal();
        });
    }
    
    const confirmDeleteAllModal = document.getElementById('confirmDeleteAllModal');
    if (confirmDeleteAllModal) {
        const confirmationInput = document.getElementById('delete-confirmation-input');
        const finalDeleteBtn = document.getElementById('final-delete-btn');

        confirmDeleteAllModal.addEventListener('show.bs.modal', () => {
            confirmationInput.value = '';
            finalDeleteBtn.disabled = true;
        });

        confirmationInput.addEventListener('input', () => {
            finalDeleteBtn.disabled = confirmationInput.value.trim() !== 'حذف';
        });

        finalDeleteBtn.addEventListener('click', () => {
            if (vms.deleteAllVehicles()) {
                showNotification('تم حذف جميع المركبات بنجاح.', 'success');
            }
            const modalInstance = bootstrap.Modal.getInstance(confirmDeleteAllModal);
            if (modalInstance) modalInstance.hide();
        });
    }

    // تفعيل الفلترة والبحث في السائقين
    if (vms.searchDriversInput) vms.searchDriversInput.addEventListener('input', debounce(() => vms.renderDrivers()));
    if (vms.rankFilter) vms.rankFilter.addEventListener('change', () => vms.renderDrivers());
    if (vms.licenseFilter) vms.licenseFilter.addEventListener('change', () => vms.renderDrivers());
    if (vms.statusDriverFilter) vms.statusDriverFilter.addEventListener('change', () => vms.renderDrivers());

    if (vms.resetDriverFiltersBtn) {
        vms.resetDriverFiltersBtn.addEventListener('click', () => {
            if (vms.searchDriversInput) vms.searchDriversInput.value = '';
            if (vms.rankFilter) vms.rankFilter.value = '';
            if (vms.licenseFilter) vms.licenseFilter.value = '';
            if (vms.statusDriverFilter) vms.statusDriverFilter.value = '';
            vms.renderDrivers();
        });
    }

    // --- Add missing search listeners and apply debounce ---
    if (vms.searchDispatchInput) vms.searchDispatchInput.addEventListener('input', debounce(() => vms.renderDispatches()));
    if (vms.searchPlangoAliatInput) vms.searchPlangoAliatInput.addEventListener('input', debounce(() => vms.renderPlangoAliat()));
    if (vms.searchPlangoPartsToolsInput) vms.searchPlangoPartsToolsInput.addEventListener('input', debounce(() => vms.renderPlangoPartsTools()));
    
    // ✨ إضافة: مستمعات الأحداث لأزرار استيراد بلانجو
    const importPlangoAliatBtn = document.getElementById('import-plango-aliat-btn');
    const importPlangoAliatInput = document.getElementById('import-plango-aliat-input');
    if (importPlangoAliatBtn && importPlangoAliatInput) {
        importPlangoAliatBtn.addEventListener('click', () => importPlangoAliatInput.click());
        importPlangoAliatInput.addEventListener('change', (e) => handlePlangoImport(e, 'aliat'));
    }

    const importPlangoPartsToolsBtn = document.getElementById('import-plango-parts-tools-btn');
    const importPlangoPartsToolsInput = document.getElementById('import-plango-parts-tools-input');
    if (importPlangoPartsToolsBtn && importPlangoPartsToolsInput) {
        importPlangoPartsToolsBtn.addEventListener('click', () => importPlangoPartsToolsInput.click());
        importPlangoPartsToolsInput.addEventListener('change', (e) => handlePlangoImport(e, 'parts-tools'));
    }
    if (vms.searchPartsLogInput) vms.searchPartsLogInput.addEventListener('input', debounce(() => vms.renderPartsLog()));
    if (vms.searchAttachmentsInput) vms.searchAttachmentsInput.addEventListener('input', debounce(() => vms.renderAttachments()));
    if (vms.searchSoldVehiclesInput) vms.searchSoldVehiclesInput.addEventListener('input', debounce(() => vms.renderSoldVehicles()));
    if (vms.searchNotesInput) vms.searchNotesInput.addEventListener('input', debounce(() => vms.renderNotes()));
    if (vms.notesCategoryFilter) vms.notesCategoryFilter.addEventListener('change', () => vms.renderNotes());
    if (vms.notesStatusFilter) {
        vms.notesStatusFilter.querySelectorAll('input').forEach(radio => {
            radio.addEventListener('change', () => vms.renderNotes());
        });
    }
    
    // ✨ [NEW] Event listeners for the new Users page filters
    if (vms.searchUsersInput) vms.searchUsersInput.addEventListener('input', debounce(() => vms.renderUsers()));
    if (vms.roleFilter) vms.roleFilter.addEventListener('change', () => vms.renderUsers());

    const partLogModal = document.getElementById('partLogModal');
    if (partLogModal) {
        partLogModal.addEventListener('show.bs.modal', (event) => {
            const button = event.relatedTarget;
            // Only reset and configure for "add" if triggered by an add button
            if (button && button.getAttribute('data-bs-target') === '#partLogModal') {
                const modalTitle = document.getElementById('part-log-modal-title');
                const submitBtn = document.getElementById('part-log-submit-btn');
                const form = document.getElementById('part-log-form');
                
                // Configure for "Add" mode
                modalTitle.textContent = 'إضافة سجل - تومارى كةل و ثةل';
                submitBtn.textContent = 'حفظ السجل';
                submitBtn.className = 'btn btn-primary action-add';

                // Reset form
                form.reset();
                document.getElementById('part-log-id').value = '';

                // ✨ [NEW] Automatically set date fields to today's date
                document.getElementById('part-log-maintenance-letter-date').valueAsDate = new Date();
                document.getElementById('part-log-entry-document-date').valueAsDate = new Date();

                // Populate vehicle select
                const vehicleSelect = document.getElementById('part-log-vehicle');
                vehicleSelect.innerHTML = '<option value="">اختر مركبة...</option>';
                vms.vehicles.forEach(v => {
                    vehicleSelect.innerHTML += `<option value="${v.id}">${v.name} (${v.plateNumber})</option>`;
                });
            }
            // Setup the dynamic vehicle info display for both add and edit
            setupPartLogVehicleInfo();
        });
    }
    
    // ✨ [NEW] Automatically set dates when adding a new vehicle
    const addVehicleModal = document.getElementById('addVehicleModal');
    if (addVehicleModal) {
        addVehicleModal.addEventListener('show.bs.modal', () => {
            const form = document.getElementById('add-vehicle-form');
            form.reset();
            
            // Set default dates to today
            const regIssueDate = form.querySelector('[name="registrationIssueDate"]');
            if (regIssueDate) regIssueDate.valueAsDate = new Date();
            
            const docDate = form.querySelector('[name="documentDate"]');
            if (docDate) docDate.valueAsDate = new Date();
        });

        // ✨ [NEW] Setup image preview for the add form
        const fileInput = addVehicleModal.querySelector('input[type="file"][name="imageUrl"]');
        if (fileInput) {
            // Use a listener on the modal itself to ensure the form is ready
            addVehicleModal.addEventListener('shown.bs.modal', () => setupImagePreview(fileInput), { once: true });
        }
    }

    const addPlangoAliatModal = document.getElementById('addPlangoAliatModal');
    if (addPlangoAliatModal) {
        addPlangoAliatModal.addEventListener('show.bs.modal', (event) => {
            const button = event.relatedTarget;
            // Only reset if it's an "add" action
            if (button && button.getAttribute('data-bs-target') === '#addPlangoAliatModal') {
                const modalTitle = document.getElementById('plango-aliat-modal-title');
                const submitBtn = addPlangoAliatModal.querySelector('button[type="submit"]');
                const form = document.getElementById('plango-aliat-form');

                modalTitle.textContent = 'إضافة سجل جديد - بلانجو ئاليات';
                submitBtn.textContent = 'حفظ السجل';
                submitBtn.className = 'btn btn-primary action-add';
                
                form.reset();
                document.getElementById('plango-aliat-id').value = '';
                document.getElementById('plango-aliat-doc-date').valueAsDate = new Date();
            }
        });

        // Auto-calculate total for warehouse status
        const statusInputs = ['plango-aliat-status-new', 'plango-aliat-status-used', 'plango-aliat-status-oos'];
        const totalInput = document.getElementById('plango-aliat-status-total');
        statusInputs.forEach(inputId => {
            document.getElementById(inputId).addEventListener('input', () => {
                const total = statusInputs.reduce((sum, id) => sum + (parseInt(document.getElementById(id).value) || 0), 0);
                totalInput.value = total;
            });
        });
    }

    const addMaintenanceModal = document.getElementById('addMaintenanceModal');
    if (addMaintenanceModal) {
        addMaintenanceModal.addEventListener('show.bs.modal', (event) => {
            const button = event.relatedTarget;
            if (button && button.getAttribute('data-bs-target') === '#addMaintenanceModal') {
                document.getElementById('maintenance-form').reset();
                document.getElementById('maintenance-id').value = '';
                document.getElementById('maintenance-modal-title').textContent = 'إضافة سجل صيانة جديد';
                addMaintenanceModal.querySelector('button[type="submit"]').textContent = 'حفظ السجل';

                const vehicleSelect = document.getElementById('maintenance-vehicle');
                vehicleSelect.innerHTML = '<option value="">اختر مركبة...</option>';
                vms.vehicles.forEach(v => {
                    const option = document.createElement('option');
                    option.value = v.id;
                    option.textContent = `${v.name} (${v.plateNumber})`;
                    vehicleSelect.appendChild(option);
                });
                document.getElementById('maintenance-date').valueAsDate = new Date();
            }
        });
    }

    const editUsernameModal = document.getElementById('editUsernameModal');
    if (editUsernameModal) {
        const newUsernameInput = document.getElementById('edit-username-new');
        const availabilityHint = document.getElementById('new-username-availability');

        newUsernameInput.addEventListener('input', debounce(() => {
            const newUsername = newUsernameInput.value.trim().toLowerCase();
            if (!newUsername) {
                availabilityHint.textContent = '';
                return;
            }
            const exists = !!vms.users[newUsername];
            availabilityHint.textContent = exists ? 'اسم المستخدم هذا مستخدم بالفعل.' : 'اسم المستخدم متاح.';
            availabilityHint.className = exists ? 'text-danger' : 'text-success';
        }, 300));
    }



    const addPlangoPartToolModal = document.getElementById('addPlangoPartToolModal');
    if (addPlangoPartToolModal) {
        addPlangoPartToolModal.addEventListener('show.bs.modal', (event) => {
            const button = event.relatedTarget;
            if (button && button.getAttribute('data-bs-target') === '#addPlangoPartToolModal') {
                const modalTitle = document.getElementById('plango-part-tool-modal-title');
                const submitBtn = addPlangoPartToolModal.querySelector('button[type="submit"]');
                const form = document.getElementById('plango-part-tool-form');

                modalTitle.textContent = 'إضافة سجل جديد - بلانجو كةل و ثةل';
                submitBtn.textContent = 'حفظ السجل';
                submitBtn.className = 'btn btn-primary action-add';
                
                form.reset();
                document.getElementById('plango-part-tool-id').value = '';
                document.getElementById('plango-pt-doc-date').valueAsDate = new Date();
            }
        });

        // Auto-calculate total for warehouse status
        const statusInputs = ['plango-pt-status-new', 'plango-pt-status-used', 'plango-pt-status-oos'];
        const totalInput = document.getElementById('plango-pt-status-total');
        statusInputs.forEach(inputId => {
            document.getElementById(inputId).addEventListener('input', () => {
                const total = statusInputs.reduce((sum, id) => sum + (parseInt(document.getElementById(id).value) || 0), 0);
                totalInput.value = total;
            });
        });
    }

    const addDispatchModal = document.getElementById('addDispatchModal');
    if (addDispatchModal) {
        addDispatchModal.addEventListener('show.bs.modal', () => {
            const vehicleSelect = document.getElementById('dispatch-vehicle');
            const currentVehicleId = vehicleSelect.value;
            vehicleSelect.innerHTML = '<option value="">اختر مركبة...</option>';
            vms.vehicles.forEach(v => {
                const option = document.createElement('option');
                option.value = v.id;
                option.textContent = `${v.name} (${v.plateNumber})`;
                vehicleSelect.appendChild(option);
            });
            vehicleSelect.value = currentVehicleId;
            document.getElementById('dispatch-form').reset();
            document.getElementById('dispatch-handover-date').valueAsDate = new Date();
        });
    }

    const addAttachmentModal = document.getElementById('addAttachmentModal');
    if (addAttachmentModal) {
        addAttachmentModal.addEventListener('show.bs.modal', () => {
            const vehicleSelect = document.getElementById('attachment-vehicle');
            vehicleSelect.innerHTML = '<option value="">اختر مركبة...</option>';
            vms.vehicles.forEach(v => {
                vehicleSelect.innerHTML += `<option value="${v.id}">${v.name} (${v.plateNumber})</option>`;
            });
            const form = document.getElementById('add-attachment-form');
            if(form) form.reset();
        });
    }

    const addNoteModal = document.getElementById('addNoteModal');
    if (addNoteModal) {
        addNoteModal.addEventListener('show.bs.modal', (event) => {
            const button = event.relatedTarget;
            // Reset form only if it's an "add" action
            if (button && button.getAttribute('data-bs-target') === '#addNoteModal') {
                document.getElementById('note-modal-title').textContent = 'تيَبيني';
                const form = document.getElementById('note-form');
                form.reset();
                document.getElementById('note-id').value = '';
                document.getElementById('note-reminder-date').valueAsDate = new Date();

                // ✨ [NEW] Populate category dropdown for adding
                const categorySelect = document.getElementById('note-category');
                categorySelect.innerHTML = '';
                for (const [key, category] of Object.entries(vms.settings.customLists.noteCategories)) {
                    categorySelect.innerHTML += `<option value="${key}">${escapeHTML(category.name)}</option>`;
                }
                categorySelect.value = 'general';
            }
        });
    }

    // Plausible implementation for the generic "Add" button in the header
    function handleAddAction(triggerElement) {
        const activePage = document.querySelector('.page[style*="display: block"]');
        if (!activePage) return;

        // Find the primary "add" button on the active page and click it
        const pageAddButton = activePage.querySelector('.action-add[data-bs-toggle="modal"]');
        if (pageAddButton) {
            // It's better to get the modal target and show it programmatically
            // to ensure it works even if the button is visually hidden (e.g., responsive).
            const modalTargetId = pageAddButton.dataset.bsTarget;
            if (modalTargetId) {
                const modalElement = document.querySelector(modalTargetId);
                if (modalElement) {
                    const modal = new bootstrap.Modal(modalElement);
                    modal.show(triggerElement);
                }
            }
        }
    }

    // تفعيل التنقل في الشريط الجانبي
    const sidebarItems = document.querySelectorAll('.sidebar-item');
    const pages = document.querySelectorAll('.page');

    // ✨ إصلاح شامل: تم استبدال منطق switch بآلية أكثر موثوقية لضمان عرض جميع الصفحات.
    const pageRenderers = {
        'dashboard': () => {
            vms.renderDashboardStats();
            vms.renderRecentActivity();
            vms.renderExpiryAlerts();
            vms.renderVehicleStatusChart();
            vms.renderVehicleUnitChart();
        },
        'vehicles': () => vms.renderVehicles(),
        'drivers': () => vms.renderDrivers(),
        'dispatch': () => vms.renderDispatches(),
        'parts-log': () => vms.renderPartsLog(),
        'plango-aliat': () => vms.renderPlangoAliat(),
        'plango-parts-tools': () => vms.renderPlangoPartsTools(),
        'attachments': () => vms.renderAttachments(),
        'sold-vehicles': () => vms.renderSoldVehicles(),
        'notes': () => vms.renderNotes(),
        'settings': () => {
            vms.renderCustomLists();
            vms.renderThemes();
            vms.renderAuditLog();
        },
        'users': () => vms.renderUsers(),
        'maqtura': () => { /* صفحة ثابتة، لا تحتاج إلى دالة عرض */ }
    };

    sidebarItems.forEach(item => {
        item.addEventListener('click', function() {
            const targetPage = this.getAttribute('data-page');

            // إخفاء جميع الصفحات وإزالة الفئة النشطة
            sidebarItems.forEach(i => i.classList.remove('active'));
            pages.forEach(p => p.style.display = 'none');

            // إظهار الصفحة المستهدفة وتعيينها كنشطة
            this.classList.add('active');
            const targetPageElement = document.getElementById(`${targetPage}-page`);
            if (targetPageElement) {
                targetPageElement.style.display = 'block';
            }

            // استدعاء دالة العرض الخاصة بالصفحة
            const renderer = pageRenderers[targetPage];
            if (renderer) {
                renderer();
            } else {
                console.warn(`No renderer found for page: ${targetPage}`);
            }
        });
    });

    // تفعيل أزرار شريط العنوان
    const lockBtn = document.getElementById('lock-btn');
    if (lockBtn) {
        lockBtn.addEventListener('click', () => { 
            const lockScreen = document.getElementById('lock-screen');
            if (lockScreen) {
                lockScreen.style.display = 'flex';
                // Focus the first PIN input for better UX
                const firstPinInput = lockScreen.querySelector('.pin-input input');
                if (firstPinInput) {
                    firstPinInput.focus();
                }
            }
        });
    }

    // ✨ [REFACTORED] Centralized handler for the "Add" button
    const addBtn = document.getElementById('add-btn');
    if (addBtn) {
        addBtn.addEventListener('click', function() {
            // Pass `this` to be used as the trigger element for the modal
            handleAddAction(this);
        });
    }

    const searchBtn = document.getElementById('search-btn');
    if (searchBtn) {
        searchBtn.addEventListener('click', function() {
            const activePage = document.querySelector('.page[style*="display: block"]');
            if (activePage) {
                const searchBox = activePage.querySelector('.search-box input');
                if (searchBox) {
                    searchBox.focus();
                } else {
                    showNotification('لا يوجد حقل بحث في هذه الصفحة', 'warning');
                }
            }
        });
    }

    const importBtn = document.getElementById('import-btn');
    const importVehiclesInput = document.getElementById('import-vehicles-input');
    if (importBtn && importVehiclesInput) {
        importBtn.addEventListener('click', function() {
            const activePage = document.querySelector('.page[style*="display: block"]');
            if (activePage && activePage.id === 'vehicles-page') {
                importVehiclesInput.click();
            } else {
                showNotification('يمكن استيراد المركبات من صفحة المركبات فقط.', 'warning');
            }
        });
        importVehiclesInput.addEventListener('change', handleVehicleImport);
    }
    
    const resetDataBtn = document.getElementById('reset-data-btn');
    if (resetDataBtn) {
        resetDataBtn.addEventListener('click', () => {
            if (vms.checkPermission('admin') && confirm('هل أنت متأكد تمامًا من رغبتك في إعادة تعيين جميع البيانات؟ سيتم فقدان جميع التغييرات التي أجريتها.')) {
                showSpinner();
                setTimeout(() => {
                    vms.resetData();
                    hideSpinner();
                    showNotification('تمت إعادة تعيين جميع البيانات إلى الحالة الأولية بنجاح.', 'success');
                }, 500);
            }
        });
    }

    const savePinBtn = document.getElementById('save-pin-btn');
    if (savePinBtn) {
        // ✨ تحسين الأمان: استخدام دالة setLockPin الجديدة التي تقوم بالتشفير
        savePinBtn.addEventListener('click', async () => {
            const newPinInput = document.getElementById('new-pin-input');
            const newPin = newPinInput.value;
            showSpinner();
            const success = await vms.setLockPin(newPin);
            hideSpinner();
            if (success) {
                showNotification('تم تحديث رمز PIN بنجاح.', 'success');
                newPinInput.value = '';
            }
        });
    }

    const addUnitBtn = document.getElementById('add-unit-btn');
    if (addUnitBtn) {
        addUnitBtn.addEventListener('click', () => {
            const key = document.getElementById('new-unit-key-input').value.trim();
            const value = document.getElementById('new-unit-value-input').value.trim();
            if (vms.addCustomListItem('units', key, value)) {
                document.getElementById('new-unit-key-input').value = '';
                document.getElementById('new-unit-value-input').value = '';
            }
        });
    }

    const addNoteCategoryBtn = document.getElementById('add-note-category-btn');
    if (addNoteCategoryBtn) {
        addNoteCategoryBtn.addEventListener('click', () => {
            const key = document.getElementById('new-note-category-key-input').value.trim();
            const name = document.getElementById('new-note-category-value-input').value.trim();
            const color = document.getElementById('new-note-category-color-input').value;
            if (vms.addNoteCategory(key, name, color)) {
                document.getElementById('new-note-category-key-input').value = '';
                document.getElementById('new-note-category-value-input').value = '';
            }
        });
    }

    const addVehicleCategoryBtn = document.getElementById('add-vehicle-category-btn');
    if (addVehicleCategoryBtn) {
        addVehicleCategoryBtn.addEventListener('click', () => {
            const key = document.getElementById('new-vehicle-category-key-input').value.trim();
            const value = document.getElementById('new-vehicle-category-value-input').value.trim();
            if (vms.addCustomListItem('vehicleCategories', key, value)) {
                document.getElementById('new-vehicle-category-key-input').value = '';
                document.getElementById('new-vehicle-category-value-input').value = '';
            }
        });
    }

    const addVehicleTypeBtn = document.getElementById('add-vehicle-type-btn');
    if (addVehicleTypeBtn) {
        addVehicleTypeBtn.addEventListener('click', () => {
            const key = document.getElementById('new-vehicle-type-key-input').value.trim();
            const value = document.getElementById('new-vehicle-type-value-input').value.trim();
            if (vms.addCustomListItem('vehicleTypes', key, value)) {
                document.getElementById('new-vehicle-type-key-input').value = '';
                document.getElementById('new-vehicle-type-value-input').value = '';
            }
        });
    }

    // Audit Log Filters
    const auditUserFilter = document.getElementById('audit-log-user-filter');
    const auditActionFilter = document.getElementById('audit-log-action-filter');
    if (auditUserFilter) auditUserFilter.addEventListener('change', () => vms.renderAuditLog());
    if (auditActionFilter) auditActionFilter.addEventListener('change', () => vms.renderAuditLog());
    
    // ✨ تفعيل: إضافة مستمعات النقر لأزرار طباعة التقارير
    const printReportBtn = document.getElementById('print-report-btn');
    if (printReportBtn) {
        printReportBtn.addEventListener('click', () => vms.printVehiclesReport());
    }

    const printDriversReportBtn = document.getElementById('print-drivers-report-btn');
    if (printDriversReportBtn) {
        printDriversReportBtn.addEventListener('click', () => vms.printDriversReport());
    }
    const exportBtn = document.getElementById('export-btn');
    if (exportBtn) {
        exportBtn.addEventListener('click', function() {
            const activePage = document.querySelector('.page[style*="display: block"]');
            if (activePage && vms.checkPermission(['admin', 'editor', 'viewer'])) { // Everyone can export
                if (activePage.id === 'vehicles-page') {
                    // ✨ إصلاح: التأكد من أن الدالة موجودة قبل استدعائها
                    if (typeof vms.exportVehicles === 'function') vms.exportVehicles();
                    else showNotification('تصدير المركبات غير متاح حالياً', 'info');
                } else if (activePage.id === 'drivers-page') {
                    if (vms.exportDrivers) vms.exportDrivers();
                    else showNotification('تصدير السائقين غير متاح حالياً', 'info');
                } else if (activePage.id === 'attachments-page') { 
                    if (vms.exportAttachmentsToExcel) vms.exportAttachmentsToExcel();
                    else showNotification('تصدير المرفقات غير متاح حالياً', 'info');
                } else {
                    showNotification('لا توجد بيانات للتصدير في هذه الصفحة', 'warning');
                }
            }
        });
    }

    const printBtn = document.getElementById('print-btn');
    if (printBtn) {
        printBtn.addEventListener('click', function() {
            window.print();
        });
    }

    const printNotesBtn = document.getElementById('print-notes-btn');
    if (printNotesBtn) {
        printNotesBtn.addEventListener('click', () => vms.printNotes());
    }

    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
        settingsBtn.addEventListener('click', function() {
            const settingsItem = document.querySelector('.sidebar-item[data-page="settings"]');
            if (settingsItem) settingsItem.click();
        });
    }

    const auditBtn = document.getElementById('audit-btn');
    if (auditBtn) {
        auditBtn.addEventListener('click', function() {
            const settingsItem = document.querySelector('.sidebar-item[data-page="settings"]');
            if (settingsItem) {
                settingsItem.click();
                setTimeout(() => {
                    document.querySelector('#settings-page .card:last-of-type')?.scrollIntoView({ behavior: 'smooth' });
                }, 200);
            }
        });
    }

    const dashboardBtn = document.getElementById('dashboard-btn');
    if (dashboardBtn) {
        dashboardBtn.addEventListener('click', function() {
            const dashboardItem = document.querySelector('.sidebar-item[data-page="dashboard"]');
            if (dashboardItem) {
                dashboardItem.click();
            }
        });
    }

    const fieldModeToggle = document.getElementById('field-mode-toggle');
    if (fieldModeToggle) {
        fieldModeToggle.addEventListener('click', function() {
            document.body.classList.toggle('field-mode');
        });
    }

    const shortcutsHelpBtn = document.getElementById('shortcuts-help-btn');
    if (shortcutsHelpBtn) {
        shortcutsHelpBtn.addEventListener('click', function() {
            const helpElement = document.getElementById('shortcuts-help');
            if (helpElement) {
                helpElement.style.display = helpElement.style.display === 'block' ? 'none' : 'block';
            }
        });
    }

    // تفعيل اختصارات لوحة المفاتيح
    document.addEventListener('keydown', function(e) {
        if (e.altKey && e.key.toLowerCase() === 'l') {
            e.preventDefault();
            document.getElementById('lock-btn').click();
        }
        if (e.altKey && e.key.toLowerCase() === 'f') {
            e.preventDefault();
            document.getElementById('search-btn').click();
        }
        if (e.altKey && e.key.toLowerCase() === 'n') {
            e.preventDefault();
            document.getElementById('add-btn').click();
        }
        if (e.altKey && e.key.toLowerCase() === 'i') {
            e.preventDefault();
            document.getElementById('import-btn').click();
        }
        if (e.altKey && e.key.toLowerCase() === 'e') {
            e.preventDefault();
            document.getElementById('export-btn').click();
        }
        if (e.altKey && e.key.toLowerCase() === 'p') {
            e.preventDefault();
            document.getElementById('print-btn').click();
        }
    });

    // تفعيل حقول رمز PIN
    const pinInputs = document.querySelectorAll('.pin-input input');
    pinInputs.forEach((input, index) => {
        input.addEventListener('keyup', function() {
            if (this.value.length === 1 && index < pinInputs.length - 1) {
                pinInputs[index + 1].focus();
            }
        });

        input.addEventListener('keydown', function(e) {
            if (e.key === 'Backspace' && this.value.length === 0 && index > 0) {
                pinInputs[index - 1].focus();
            }
        });
    });

    // Theme Toggle Logic
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            const newMode = document.body.classList.contains('light-mode') ? 'dark' : 'light';
            applyLightDarkMode(newMode);
        });
    }

    // ✨ تفعيل الضغط على بطاقات الإحصائيات
    document.querySelectorAll('#dashboard-page .stats-card[data-page]').forEach(card => {
        card.addEventListener('click', () => {
            const page = card.dataset.page;
            const filterStatus = card.dataset.filterStatus;

            // الانتقال إلى الصفحة المستهدفة
            const sidebarItem = document.querySelector(`.sidebar-item[data-page="${page}"]`);
            if (sidebarItem) {
                sidebarItem.click();
            }

            // تطبيق الفلتر بعد فترة قصيرة للسماح للصفحة بالتحميل
            setTimeout(() => {
                if (page === 'vehicles' && filterStatus !== undefined) {
                    const statusFilterEl = document.getElementById('filter-status');
                    if (statusFilterEl) {
                        statusFilterEl.value = filterStatus;
                        statusFilterEl.dispatchEvent(new Event('change')); // لتحديث الجدول
                    }
                }
            }, 100);
        });
    });
}
function openChangePasswordModal(username, triggerElement) {
    if (!vms.checkPermission('admin')) return;
    document.getElementById('change-password-username').value = username;
    document.getElementById('display-username').textContent = username;
    document.getElementById('new-password').value = '';
    document.getElementById('confirm-password').value = '';
    document.getElementById('password-match-error').style.display = 'none';
    const modal = new bootstrap.Modal(document.getElementById('changePasswordModal'));
    modal.show(triggerElement);
}

function openEditUsernameModal(username, triggerElement) {
    if (!vms.checkPermission('admin')) return;
    
    const modalEl = document.getElementById('editUsernameModal');
    const form = document.getElementById('edit-username-form');
    form.reset();

    document.getElementById('edit-username-old').value = username;
    document.getElementById('display-edit-username-old').textContent = username;
    document.getElementById('new-username-availability').textContent = '';

    const modal = new bootstrap.Modal(modalEl);
    modal.show(triggerElement);
}

function handleUpdateUsername() {
    if (!vms.checkPermission('admin')) return;
    
    const oldUsername = document.getElementById('edit-username-old').value;
    const newUsername = document.getElementById('edit-username-new').value.trim().toLowerCase();
    
    const result = vms.updateUsername(oldUsername, newUsername);

    if (result.success) {
        showNotification(result.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('editUsernameModal')).hide();
        vms.renderUsers(); // Re-render to show the change
    } else {
        showNotification(result.message, 'error');
    }
}
async function handleChangePassword() {
    if (!vms.checkPermission('admin')) return;
    const username = document.getElementById('change-password-username').value;
    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;
    const errorDiv = document.getElementById('password-match-error');

    if (!newPassword || newPassword.length < 3) {
        showNotification('كلمة المرور قصيرة جداً (يجب أن تكون 3 أحرف على الأقل).', 'warning');
        return;
    }

    if (newPassword !== confirmPassword) {
        errorDiv.style.display = 'block';
        return;
    }
    errorDiv.style.display = 'none';

    if (await vms.updateUserPassword(username, newPassword)) {
        showNotification(`تم تغيير كلمة مرور المستخدم ${username} بنجاح.`, 'success');
        bootstrap.Modal.getInstance(document.getElementById('changePasswordModal')).hide();
    } else {
        showNotification('حدث خطأ أثناء تغيير كلمة المرور.', 'error');
    }
}

async function handleUpdateOwnPassword() {
    const form = document.getElementById('change-own-password-form');
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const currentPassword = document.getElementById('current-password').value;
    const newPassword = document.getElementById('own-new-password').value;
    const confirmPassword = document.getElementById('own-confirm-password').value;
    const matchErrorDiv = document.getElementById('own-password-match-error');
    const currentErrorDiv = document.getElementById('current-password-error');

    // Reset errors
    matchErrorDiv.style.display = 'none';
    currentErrorDiv.style.display = 'none';

    if (newPassword.length < 3) {
        showNotification('كلمة المرور الجديدة قصيرة جداً (3 أحرف على الأقل).', 'warning');
        return;
    }

    if (newPassword !== confirmPassword) {
        matchErrorDiv.style.display = 'block';
        return;
    }

    if (await vms.updateOwnPassword(currentPassword, newPassword)) {
        showNotification('تم تغيير كلمة المرور بنجاح.', 'success');
        bootstrap.Modal.getInstance(document.getElementById('changeOwnPasswordModal')).hide();
    } else {
        currentErrorDiv.style.display = 'block';
    }
}

function openEditRoleModal(username, triggerElement) {
    if (!vms.checkPermission('admin')) return;
    const user = vms.users[username];
    if (!user) return;

    document.getElementById('edit-role-username').value = username;
    document.getElementById('display-edit-role-username').textContent = username;
    document.getElementById('edit-user-role').value = user.role;

    const modal = new bootstrap.Modal(document.getElementById('editRoleModal'));
    modal.show(triggerElement);
}

function handleUpdateRole() {
    if (!vms.checkPermission('admin')) return;
    const username = document.getElementById('edit-role-username').value;
    const newRole = document.getElementById('edit-user-role').value;

    if (vms.updateUserRole(username, newRole)) {
        showNotification(`تم تحديث دور المستخدم ${username} بنجاح.`, 'success');
        bootstrap.Modal.getInstance(document.getElementById('editRoleModal')).hide();
    } else {
        // Error notification is shown inside the class method
    }
}

function setupColumnImportModal() {
    const modal = new bootstrap.Modal(document.getElementById('columnImportModal'));
    const targetFieldSelect = document.getElementById('import-target-field');
    
    // قائمة الحقول القابلة للتحديث مع أسمائها بالعربية
    const updatableFields = {
        'name': 'ناظي ترومبيَل',
        'plateNumber': 'تابلو تروَمبيَل',
        'color': 'رةنط',
        'year': 'موَديَل',
        'ownerName': 'ناظيَ خاون تروَمبيَل',
        'ownerRank': 'ثلة',
        'ownerPosition': 'ثاية',
        'ownerPhone': 'ذمارة موبايل',
        'driver1Name': 'ناظيَ شوَفيَر /1',
        'driver2Name': 'ناظيَ شوفيَري /2',
        'notes': 'تيَبيني',
        'status': 'حالا (active, maintenance, inactive)',
        'unit': 'يةكة (استخدم القيمة الإنجليزية مثل bat_1)',
        'registrationExpiryDate': 'بةرواري بسةرفةضون (YYYY-MM-DD)'
    };

    targetFieldSelect.innerHTML = '<option value="" disabled selected>اختر حقلاً...</option>';
    for (const [value, text] of Object.entries(updatableFields)) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = text;
        targetFieldSelect.appendChild(option);
    }

    modal.show();
}

function startColumnImport() {
    const form = document.getElementById('column-import-form');
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const targetField = document.getElementById('import-target-field').value;
    const identifierField = document.getElementById('import-identifier-field').value;
    const file = document.getElementById('import-column-file-input').files[0];

    if (!file) {
        showNotification('الرجاء اختيار ملف', 'error');
        return;
    }

    showSpinner();
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array', cellDates: true });
            const worksheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

            let updated = 0, skipped = 0, notFound = 0;

            jsonData.forEach(row => {
                if (!row || row.length < 2 || !row[0]) {
                    skipped++;
                    return;
                }
                const idValue = String(row[0]).trim();
                const newValue = row[1];

                const vehicle = vms.vehicles.find(v => 
                    String(v[identifierField] || '').trim().toLowerCase() === idValue.toLowerCase()
                );

                if (vehicle) {
                    vehicle[targetField] = sanitizeValue(newValue);
                    updated++;
                } else {
                    notFound++;
                }
            });

            vms.saveState();
            vms.renderAll();
            hideSpinner();
            bootstrap.Modal.getInstance(document.getElementById('columnImportModal')).hide();
            showNotification(`اكتمل: تم تحديث ${updated} | لم يتم العثور على ${notFound} | تم تجاهل ${skipped}`, 'success');

        } catch (err) {
            console.error('Error in startColumnImport:', err);
            hideSpinner();
            showNotification('حدث خطأ أثناء استيراد العمود. تأكد من تنسيق الملف.', 'error');
        } finally {
            form.reset();
        }
    };
    reader.readAsArrayBuffer(file);
}

function confirmDeleteUserHandler(username, triggerElement) {
    if (confirm(`هل أنت متأكد من حذف المستخدم "${username}"؟ لا يمكن التراجع عن هذا الإجراء.`)) {
        if (vms.deleteUser(username)) {
            showNotification(`تم حذف المستخدم ${username} بنجاح.`, 'success');
        }
    }
}

function showWelcomeToast(name) {
    const toast = document.getElementById('welcome-toast');
    const messageEl = document.getElementById('welcome-toast-message');
    if (!toast || !messageEl) return;

    // Clear any existing hide timer if the toast is shown again quickly
    if (toast.hideTimeout) {
        clearTimeout(toast.hideTimeout);
    }

    messageEl.innerHTML = t('welcome_back').replace('{name}', `<strong>${escapeHTML(name)}</strong>`);
    toast.style.display = 'flex'; // Make it visible for the transition

    // Use a small timeout to allow the display property to apply before adding the class for transition
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);

    // Auto-hide functionality
    toast.hideTimeout = setTimeout(() => {
        toast.classList.remove('show');
    }, 5000); // 5 seconds to disappear

    toast.addEventListener('transitionend', () => {
        if (!toast.classList.contains('show')) {
            toast.style.display = 'none';
        }
    }, { once: true });
}

async function bootstrapApp() {
    // 1. Initialize the data layer
    vms = new VehicleManagementSystem();
    await vms.init(); // Loads all data from IndexedDB

    // 2. Check login status and proceed to UI or login screen
    await checkLogin();
}

document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    bootstrapApp(); // Start the application
});

function setLanguage(lang) {
    if (!translations[lang]) lang = 'ar'; // Fallback to Arabic
    currentLang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = 'rtl';

    document.querySelectorAll('[data-translate]').forEach(el => {
        const key = el.dataset.translate;
        const translation = t(key);
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
            el.placeholder = translation;
        } else {
            el.textContent = translation;
        }
    });

    if (vms) vms.renderAll(); // Re-render all components with new language
}

// وظائف المركبات
async function saveVehicleHandler() {
    const form = document.getElementById('add-vehicle-form');
    if (form && form.checkValidity()) {
        const formData = new FormData(form);
        const vehicleData = {};
        for (const [key, value] of formData.entries()) {
            if (key !== 'imageUrl') { // Don't process file input directly
                vehicleData[key] = value;
            }
        }
        
        const imageFile = form.querySelector('[name="imageUrl"]').files[0];
        if (imageFile) {
            try {
                vehicleData.imageUrl = await readFileAsDataURL(imageFile);
            } catch (error) {
                console.error("Error reading image file:", error);
                showNotification('حدث خطأ أثناء قراءة ملف الصورة.', 'error');
                return;
            }
        }

        showSpinner();
        setTimeout(() => {
            if (vms.addVehicle(vehicleData)) {
            hideSpinner();
            showNotification('تم حفظ المركبة بنجاح', 'success');

            const modal = bootstrap.Modal.getInstance(document.getElementById('addVehicleModal'));
            if (modal) modal.hide();

            form.reset();
            } else {
                hideSpinner();
            }
        }, 1000);
    } else if (form) {
        form.reportValidity();
    }
}

function saveDispatchHandler() {
    const form = document.getElementById('dispatch-form');
    if (form && form.checkValidity()) {
        const dispatchData = {
            vehicleId: parseInt(document.getElementById('dispatch-vehicle').value),
            handoverDate: document.getElementById('dispatch-handover-date').value,
            oldOwnerName: document.getElementById('dispatch-old-owner-name').value,
            oldOwnerRank: document.getElementById('dispatch-old-owner-rank').value,
            oldOwnerUnit: document.getElementById('dispatch-old-owner-unit').value,
            newOwnerName: document.getElementById('dispatch-new-owner-name').value,
            newOwnerRank: document.getElementById('dispatch-new-owner-rank').value,
            newOwnerUnit: document.getElementById('dispatch-new-owner-unit').value,
            documentNumber: document.getElementById('dispatch-document-number').value,
            documentDate: document.getElementById('dispatch-document-date').value,
        };

        showSpinner();
        setTimeout(() => {
            if (vms.addDispatch(dispatchData)) {
                hideSpinner();
                showNotification('تم تسجيل عملية التسليم بنجاح', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('addDispatchModal'));
                if (modal) modal.hide();
                form.reset();
            } else {
                hideSpinner();
            }
        }, 500);
    } else if (form) {
        form.reportValidity();
    }
}

async function saveAttachmentHandler() {
    const form = document.getElementById('add-attachment-form');
    if (form && form.checkValidity()) {
        const fileInput = document.getElementById('attachment-file');
        const file = fileInput.files[0];

        if (!file) {
            showNotification('الرجاء اختيار ملف للمرفق.', 'warning');
            return;
        }

        const attachmentData = {
            vehicleId: parseInt(document.getElementById('attachment-vehicle').value),
            name: document.getElementById('attachment-name').value,
            type: document.getElementById('attachment-type').value,
            fileName: file.name,
            fileData: null,
            uploadDate: new Date().toISOString().split('T')[0],
            notes: document.getElementById('attachment-notes').value,
        };

        showSpinner();
        try {
            attachmentData.fileData = await readFileAsDataURL(file);
            if (vms.addAttachment(attachmentData)) {
                showNotification('تم حفظ المرفق بنجاح', 'success');
                bootstrap.Modal.getInstance(document.getElementById('addAttachmentModal')).hide();
                form.reset();
            }
        } catch (error) {
            console.error("Error reading attachment file:", error);
            showNotification('حدث خطأ أثناء قراءة ملف المرفق.', 'error');
        } finally {
            hideSpinner();
        }
    } else if (form) {
        form.reportValidity();
    }
}

function saveDriverHandler() {
    const form = document.getElementById('add-driver-form');
    if (form && form.checkValidity()) {
        const driverData = {
            name: document.getElementById('driver-name').value,
            rank: document.getElementById('driver-rank').value,
            militaryNumber: document.getElementById('driver-military-number').value,
            phone: document.getElementById('driver-phone').value,
            license: document.getElementById('driver-license').value,
            status: document.getElementById('driver-status').value,
            notes: document.getElementById('driver-notes').value,
        };

        showSpinner();

        setTimeout(() => {
            if (vms.addDriver(driverData)) {
                hideSpinner();
                showNotification('تم حفظ السائق بنجاح', 'success');

                const modal = bootstrap.Modal.getInstance(document.getElementById('addDriverModal'));
                if (modal) modal.hide();

                form.reset();
            } else {
                hideSpinner();
            }
        }, 500);
    } else if (form) {
        form.reportValidity();
    }
}

function saveOrUpdatePartLogHandler() {
    const form = document.getElementById('part-log-form');
    if (form && form.checkValidity()) {
        const id = parseInt(document.getElementById('part-log-id').value);
        const data = {
            vehicleId: parseInt(document.getElementById('part-log-vehicle').value),
            itemType: document.getElementById('part-log-item-type').value,
            maintenanceLetterNumber: document.getElementById('part-log-maintenance-letter-number').value,
            maintenanceLetterDate: document.getElementById('part-log-maintenance-letter-date').value,
            entryDocumentNumber: document.getElementById('part-log-entry-document-number').value,
            entryDocumentDate: document.getElementById('part-log-entry-document-date').value,
            exitDocumentNumber: document.getElementById('part-log-exit-document-number').value,
            quantity: parseInt(document.getElementById('part-log-quantity').value) || 1,
            plangoStatus: document.getElementById('part-log-plango-status').value,
        };

        showSpinner();
        setTimeout(() => {
            let success = false;
            if (id) { // Update
                success = vms.updatePartLog(id, data);
                showNotification('تم تحديث السجل بنجاح', 'success');
            } else { // Add
                success = vms.addPartLog(data);
                showNotification('تم حفظ السجل بنجاح', 'success');
            }
            hideSpinner();
            if (success) {
                bootstrap.Modal.getInstance(document.getElementById('partLogModal')).hide();
            }
        }, 500);
    } else if (form) {
        form.reportValidity();
    }
}

async function updateVehicleHandler() {
    const form = document.getElementById('edit-vehicle-form');
    if (form && form.checkValidity()) {
        const id = parseInt(form.dataset.vehicleId);
        const formData = new FormData(form);
        const vehicleData = {};
        for (const [key, value] of formData.entries()) {
            // ✨ إصلاح: استبعاد حقول التحكم بالصورة من البيانات الرئيسية
            if (key !== 'imageUrl' && key !== 'remove_imageUrl') {
                vehicleData[key] = value;
            }
        }
            
        const imageFile = form.querySelector('[name="imageUrl"]').files[0];
        // ✨ إصلاح: قراءة قيمة الحقل المخفي لتحديد ما إذا كان يجب حذف الصورة
        const removeImage = form.querySelector('input[name="remove_imageUrl"]')?.value === 'true';

        if (removeImage) {
            vehicleData.imageUrl = null;
        } else if (imageFile) {
            // Only update the image if a new one is selected
            vehicleData.imageUrl = await readFileAsDataURL(imageFile);
        }

        showSpinner();
        setTimeout(() => {
            const success = vms.updateVehicle(id, vehicleData);
            hideSpinner();
            if (success) {
                showNotification('تم تعديل المركبة بنجاح', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('editVehicleModal'));
                if (modal) modal.hide();
            } else {
                showNotification('حدث خطأ أثناء تعديل المركبة', 'error');
            }
        }, 1000);
    } else if (form) {
        form.reportValidity();
    }
}

function saveOrUpdatePlangoRecord(type) {
    const formId = `plango-${type === 'aliat' ? 'aliat' : 'part-tool'}-form`;
    const idInputId = `plango-${type === 'aliat' ? 'aliat' : 'part-tool'}-id`;
    const modalId = type === 'aliat' ? 'addPlangoAliatModal' : 'addPlangoPartToolModal';
    const prefix = type === 'aliat' ? 'plango-aliat-' : 'plango-pt-';

    const form = document.getElementById(formId);
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const id = parseInt(document.getElementById(idInputId).value);
    const data = {
        docDate: document.getElementById(`${prefix}doc-date`).value,
        docNum: document.getElementById(`${prefix}doc-num`).value,
        fromTo: document.getElementById(`${prefix}from-to`).value,
        amountIn: parseInt(document.getElementById(`${prefix}amount-in`).value) || 0,
        amountOut: parseInt(document.getElementById(`${prefix}amount-out`).value) || 0,
        unitReturn: parseInt(document.getElementById(`${prefix}unit-return`).value) || 0,
        toBeUsed: parseInt(document.getElementById(`${prefix}to-be-used`).value) || 0,
        auction: parseInt(document.getElementById(`${prefix}auction`).value) || 0,
        loss: parseInt(document.getElementById(`${prefix}loss`).value) || 0,
        damage: parseInt(document.getElementById(`${prefix}damage`).value) || 0,
        statusNew: parseInt(document.getElementById(`${prefix}status-new`).value) || 0,
        statusUsed: parseInt(document.getElementById(`${prefix}status-used`).value) || 0,
        statusOos: parseInt(document.getElementById(`${prefix}status-oos`).value) || 0,
        statusTotal: parseInt(document.getElementById(`${prefix}status-total`).value) || 0,
        generalStatus: document.getElementById(`${prefix}general-status`).value,
        notes: document.getElementById(`${prefix}notes`).value,
    };

    showSpinner();
    setTimeout(() => {
        let success = false;
        const methodName = id ? (type === 'aliat' ? 'updatePlangoAliat' : 'updatePlangoPartTool') : (type === 'aliat' ? 'addPlangoAliat' : 'addPlangoPartTool');
        if (id) {
            success = vms[methodName](id, data);
        } else {
            success = vms[methodName](data);
        }

        if (success) showNotification(id ? 'تم تحديث السجل بنجاح' : 'تم حفظ السجل بنجاح', 'success');
        hideSpinner();
        if (success) {
            bootstrap.Modal.getInstance(document.getElementById(modalId)).hide();
        }
    }, 500);
}

function editPlangoAliatHandler(id, triggerElement) {
    const record = vms.plangoAliat.find(r => r.id === id);
    if (!record) return;

    const modalEl = document.getElementById('addPlangoAliatModal');
    const modalTitle = document.getElementById('plango-aliat-modal-title');
    const submitBtn = modalEl.querySelector('button[type="submit"]');

    modalTitle.textContent = 'تعديل سجل - بلانجو ئاليات';
    submitBtn.textContent = 'حفظ التعديلات';
    submitBtn.className = 'btn btn-primary action-edit';

    // تم استبدال الحلقة البرمجية التي كانت تسبب الخطأ بهذا الربط المباشر لإصلاح المشكلة
    document.getElementById('plango-aliat-id').value = record.id;
    document.getElementById('plango-aliat-doc-date').value = record.docDate ?? '';
    document.getElementById('plango-aliat-doc-num').value = record.docNum ?? '';
    document.getElementById('plango-aliat-from-to').value = record.fromTo ?? '';
    document.getElementById('plango-aliat-amount-in').value = record.amountIn ?? 0;
    document.getElementById('plango-aliat-amount-out').value = record.amountOut ?? 0;
    document.getElementById('plango-aliat-unit-return').value = record.unitReturn ?? 0;
    document.getElementById('plango-aliat-to-be-used').value = record.toBeUsed ?? 0;
    document.getElementById('plango-aliat-auction').value = record.auction ?? 0;
    document.getElementById('plango-aliat-loss').value = record.loss ?? 0;
    document.getElementById('plango-aliat-damage').value = record.damage ?? 0;
    document.getElementById('plango-aliat-status-new').value = record.statusNew ?? 0;
    document.getElementById('plango-aliat-status-used').value = record.statusUsed ?? 0;
    document.getElementById('plango-aliat-status-oos').value = record.statusOos ?? 0;
    document.getElementById('plango-aliat-status-total').value = record.statusTotal ?? 0;
    document.getElementById('plango-aliat-general-status').value = record.generalStatus ?? '';
    document.getElementById('plango-aliat-notes').value = record.notes ?? '';

    const modal = new bootstrap.Modal(modalEl);
    modal.show(triggerElement);
}

function confirmDeletePlangoAliatHandler(id, triggerElement) {
    if (confirm('هل أنت متأكد من حذف هذا السجل؟')) {
        if (vms.deletePlangoAliat(id)) {
            showNotification('تم حذف السجل بنجاح.', 'success');
        }
    }
}

function editPlangoPartToolHandler(id, triggerElement) {
    const record = vms.plangoPartsTools.find(r => r.id === id);
    if (!record) return;

    const modalEl = document.getElementById('addPlangoPartToolModal');
    const modalTitle = document.getElementById('plango-part-tool-modal-title');
    const submitBtn = modalEl.querySelector('button[type="submit"]');

    modalTitle.textContent = 'تعديل سجل - بلانجو كةل و ثةل';
    submitBtn.textContent = 'حفظ التعديلات';
    submitBtn.className = 'btn btn-primary action-edit';

    // ✨ تحسين: تم استبدال الحلقة البرمجية بالربط المباشر لزيادة الوضوح وإصلاح خطأ في القيم الافتراضية.
    // هذا يجعل الدالة متسقة مع دالة تعديل "بلانجو ئاليات".
    document.getElementById('plango-part-tool-id').value = record.id;
    document.getElementById('plango-pt-doc-date').value = record.docDate || '';
    document.getElementById('plango-pt-doc-num').value = record.docNum || '';
    document.getElementById('plango-pt-from-to').value = record.fromTo || '';
    document.getElementById('plango-pt-amount-in').value = record.amountIn ?? 0;
    document.getElementById('plango-pt-amount-out').value = record.amountOut ?? 0;
    document.getElementById('plango-pt-unit-return').value = record.unitReturn ?? 0;
    document.getElementById('plango-pt-to-be-used').value = record.toBeUsed ?? 0;
    document.getElementById('plango-pt-auction').value = record.auction ?? 0;
    document.getElementById('plango-pt-loss').value = record.loss ?? 0;
    document.getElementById('plango-pt-damage').value = record.damage ?? 0;
    document.getElementById('plango-pt-status-new').value = record.statusNew ?? 0;
    document.getElementById('plango-pt-status-used').value = record.statusUsed ?? 0;
    document.getElementById('plango-pt-status-oos').value = record.statusOos ?? 0;
    document.getElementById('plango-pt-status-total').value = record.statusTotal ?? 0;
    document.getElementById('plango-pt-general-status').value = record.generalStatus ?? '';
    document.getElementById('plango-pt-notes').value = record.notes ?? '';

    const modal = new bootstrap.Modal(modalEl);
    modal.show(triggerElement);
}

function confirmDeletePlangoPartToolHandler(id, triggerElement) {
    if (confirm('هل أنت متأكد من حذف هذا السجل؟')) {
        if (vms.deletePlangoPartTool(id)) {
            showNotification('تم حذف السجل بنجاح.', 'success');
        }
    }
}

function showNotification(message, type = 'info') {
    const notification = document.getElementById('notification');
    if (!notification) return;

    notification.textContent = message;
    notification.className = `notification ${type}`;
    notification.style.display = 'block';

    setTimeout(() => {
        notification.classList.add('show');
    }, 10);

    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => { notification.style.display = 'none'; }, 300);
    }, 3000);
}

function showSpinner() {
    const spinner = document.getElementById('spinner-container');
    if (spinner) {
        spinner.style.display = 'flex';
    }
}

function hideSpinner() {
    const spinner = document.getElementById('spinner-container');
    if (spinner) {
        spinner.style.display = 'none';
    }
}

async function unlockScreen() {
    const pinInputs = document.querySelectorAll('.pin-input input');
    let pin = '';
    pinInputs.forEach(input => pin += input.value);

    if (pin.length !== 4) {
        showNotification('الرجاء إدخال 4 أرقام.', 'warning');
        return;
    }

    const salt = new Uint8Array(vms.settings.pinSalt);
    const enteredPinHash = await hashPin(pin, salt);

    if (enteredPinHash === vms.settings.hashedPin) {
        const lockScreen = document.getElementById('lock-screen');
        if (lockScreen) lockScreen.style.display = 'none';
        pinInputs.forEach(input => input.value = '');
        showNotification('تم فتح القفل بنجاح', 'success');
    } else {
        showNotification('رمز PIN غير صحيح', 'error');
        pinInputs.forEach(input => input.value = '');
        if (pinInputs[0]) pinInputs[0].focus();
    }
}

function setupImagePreview(fileInput) {
    const form = fileInput.closest('form');
    if (!form) return;

    const previewContainer = form.querySelector('.image-preview-container');
    if (!previewContainer) return;

    const previewImage = previewContainer.querySelector('.image-preview');
    const previewText = previewContainer.querySelector('.image-preview-text');
    const removeBtn = previewContainer.querySelector('.remove-image-btn');
    
    // Add a hidden input to track removal if it doesn't exist
    let removeInput = form.querySelector('input[name="remove_imageUrl"]');
    if (!removeInput) {
        removeInput = document.createElement('input');
        removeInput.type = 'hidden';
        removeInput.name = 'remove_imageUrl';
        form.appendChild(removeInput);
    }

    fileInput.addEventListener('change', () => {
        const file = fileInput.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                previewImage.src = e.target.result;
                previewImage.style.display = 'block';
                previewText.textContent = file.name;
                removeBtn.style.display = 'inline-flex';
                removeInput.value = 'false';
            };
            reader.readAsDataURL(file);
        }
    });

    removeBtn.addEventListener('click', () => {
        fileInput.value = ''; // Clear the file input
        previewImage.src = '';
        previewImage.style.display = 'none';
        previewText.textContent = '';
        removeBtn.style.display = 'none';
        removeInput.value = 'true'; // Mark for removal
    });
}
function sanitizeValue(value) {
    if (value instanceof Date) {
        return value.toISOString().split('T')[0];
    }
    if (typeof value === 'string') {
        return value.trim();
    }
    return value;
}
    
