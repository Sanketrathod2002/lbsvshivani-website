/**
 * =====================================================================
 * LAL BAHADUR SHASTRI VIDYALAYA & JUNIOR COLLEGE, SHIVANI RASULAPUR
 * लाल बहादुर शास्त्री विद्यालय तथा कनिष्ठ महाविद्यालय, शिवणी रसुलापूर
 *
 * School CMS, Admissions, PDF & Email Backend (Google Apps Script)
 * ---------------------------------------------------------------------
 * Managing Society : Lok Shikshan Sanstha, Amravati
 * Established Year : 1971 (स्थापना वर्ष १९७१)
 * UDISE+ Code      : 27071206402
 * SSC Index No.    : 02.03.007 (Classes 5th–10th, Marathi & Semi-English)
 * HSC Index No.    : 02.03.002 (Classes 11th–12th, Arts & Commerce)
 * Official Domain  : lbsvshivani.com
 * Official Email   : admin@lbsvshivani.com
 * Official Phone   : +91 9423018596
 * Location         : At Post Shivani Rasulapur, Tal. Nandgaon Khandeshwar,
 *                    Dist. Amravati, Maharashtra, India
 * =====================================================================
 *
 * TABLE OF CONTENTS
 * ---------------------------------------------------------------------
 *   SECTION  1 : Global Configuration, Schemas & Folder Definitions
 *   SECTION  2 : Initial Auto-Setup, Safe Migration & Folder Builder
 *   SECTION  3 : Public GET API Router (Cached for Fast Load Times)
 *   SECTION  4 : POST API Router (Public Forms & Authenticated Admin)
 *   SECTION  5 : Authentication & Flexible Sheet Login (Auto-Hash Upgrade)
 *   SECTION  6 : Admission Form Handler (Photo + Docs + PDF + Email)
 *   SECTION  7 : Contact Enquiry Handler (PDF + Email + Ack)
 *   SECTION  8 : Manual Document Request Handler (TC / Bonafide / LC)
 *   SECTION  9 : Results Lookup & Certificate Verification
 *   SECTION 10 : Admin Dashboard Analytics & KPI Engine
 *   SECTION 11 : CMS Content Managers (Updates, Notices, Videos, Gallery)
 *   SECTION 12 : Academic Managers (E-Library, Exam Results)
 *   SECTION 13 : User, Role, Password & Settings Managers
 *   SECTION 14 : PDF Generators (A4 Royal Blue & Fixed Passport Photo Box)
 *   SECTION 15 : HTML Email Templates (School Alerts & Applicant Receipts)
 *   SECTION 16 : Backup, Export, Daily Summary & Diagnostic Tools
 *   SECTION 17 : Core Helpers (Sheet, Drive, Cache, Validation, Security)
 * =====================================================================
 *
 * HOW TO DEPLOY / UPDATE (KEEPING YOUR EXISTING WEB APP URL):
 *   1. Open Google Apps Script -> paste this entire file into Code.gs.
 *   2. Save (Ctrl+S).
 *   3. Select `setupSchool` from the function dropdown and click Run.
 *   4. Click Deploy -> Manage deployments -> Edit (pencil icon).
 *   5. Under Version, select "New version" -> Execute as: "Me" ->
 *      Who has access: "Anyone" -> click Deploy.
 * =====================================================================
 */

/* =====================================================================
 * SECTION 1 : GLOBAL CONFIGURATION, SCHEMAS & FOLDER DEFINITIONS
 * ===================================================================== */

const CONFIG = {
  SCHOOL_NAME: 'Lal Bahadur Shastri Vidyalaya & Junior College',
  SCHOOL_NAME_MR: 'लाल बहादुर शास्त्री विद्यालय तथा कनिष्ठ महाविद्यालय',
  SOCIETY_NAME: 'Lok Shikshan Sanstha, Amravati',
  SOCIETY_NAME_MR: 'लोक शिक्षण संस्था, अमरावती',
  EST_YEAR: '1971',
  EST_TEXT_MR: 'स्थापना वर्ष १९७१',
  ADDRESS: 'At Post Shivani Rasulapur, Tal. Nandgaon Khandeshwar, Dist. Amravati, Maharashtra, India',
  UDISE: '27071206402',
  SSC_INDEX: '02.03.007',
  HSC_INDEX: '02.03.002',
  SCHOOL_EMAIL: 'admin@lbsvshivani.com',
  SCHOOL_PHONE: '+91 9423018596',
  WEBSITE: 'https://lbsvshivani.com',
  MAPS_URL: 'https://maps.app.goo.gl/FpYewq4FHjoj1MM9A',
  ACADEMIC_SESSION_DEFAULT: '2026–2027',

  // Official Royal Blue & Warm Saffron-Amber Branding
  HEADER_BG: '#0b4f9c',
  HEADER_DARK: '#083872',
  ACCENT_HEX: '#e07b16',
  SOFT_BLUE_BG: '#eef4fc',
  SOFT_ICE_BG: '#f6f9fc',
  SOFT_AMBER_BG: '#fff7ed',
  BORDER_COLOR: '#d9e4f2',
  TEXT_DARK: '#0f172a',
  TEXT_MUTED: '#475569',
  HEADER_FG: '#ffffff',

  // Security, Performance & Limits
  TOKEN_TTL_SECONDS: 6 * 60 * 60,     // 6-hour admin session cache
  PUBLIC_CACHE_SECONDS: 120,          // 2-minute public API cache (cleared on admin edits)
  LOCK_WAIT_MS: 30000,                // 30-second concurrency lock
  MAX_PHOTO_BYTES: 3 * 1024 * 1024,   // 3 MB student passport photo
  MAX_GALLERY_BYTES: 4 * 1024 * 1024, // 4 MB gallery image upload
  MAX_DOC_BYTES: 5 * 1024 * 1024,     // 5 MB per supporting document
  MAX_ATTACHMENTS: 6,                 // Max optional documents per admission
  MIN_PASSWORD_LENGTH: 4,
  DEFAULT_ADMIN_EMAIL: 'admin@lbsvshivani.com',
  DEFAULT_ADMIN_USER: 'admin',
  MAX_AUDIT_KEEP_ROWS: 2000,

  // Master Google Drive Folder Name
  ROOT_FOLDER_NAME: 'LBSV Digital School — Master Records',

  // Allowed Enum Values
  ADMISSION_STATUSES: ['New', 'Under Review', 'Verified', 'Approved', 'Rejected'],
  ENQUIRY_STATUSES: ['New', 'In Progress', 'Resolved'],
  REQUEST_STATUSES: ['Pending', 'In Progress', 'Ready', 'Issued', 'Rejected'],
  USER_ROLES: ['Admin', 'Editor', 'Staff'],
  GALLERY_CATEGORIES: ['campus', 'achievements', 'culture'],
  VIDEO_CATEGORIES: ['Campus', 'Culture', 'Academics', 'Sports', 'Events'],
  NOTICE_CATEGORIES: ['Admissions', 'Exams', 'Results', 'Scholarship', 'Hostel', 'Event', 'General'],
  LIBRARY_CATEGORIES: ['Textbook', 'Notes', 'PYQ']
};

/**
 * Exact schemas for all 12 Google Sheet tabs.
 * Existing sheets are safely auto-migrated if any column is missing.
 */
const SCHEMAS = {
  Admissions: [
    'Timestamp',
    'ReferenceID',
    'FirstName',
    'MiddleName',
    'LastName',
    'StudentName',
    'DOB',
    'Gender',
    'Category',
    'MotherName',
    'BloodGroup',
    'ParentName',
    'PhoneNo',
    'AltPhone',
    'EmailId',
    'PrevSchool',
    'Marks',
    'Department',
    'AdmissionClass',
    'HostelRequired',
    'Address',
    'PhotoLink',
    'PhotoFileID',
    'AttachmentsLinks',
    'PDFLink',
    'PDFFileID',
    'Status',
    'EmailStatus',
    'OfficeNotes'
  ],
  Enquiries: [
    'Timestamp',
    'ReferenceID',
    'FullName',
    'PhoneNo',
    'EmailAdd',
    'Department',
    'Subject',
    'Message',
    'PDFLink',
    'PDFFileID',
    'Status',
    'EmailStatus'
  ],
  Updates: [
    'ID',
    'Text',
    'Priority',
    'Published',
    'UpdatedAt',
    'UpdatedBy'
  ],
  Notices: [
    'ID',
    'Date',
    'Category',
    'Text',
    'Published',
    'UpdatedAt',
    'UpdatedBy'
  ],
  Videos: [
    'ID',
    'YouTubeID',
    'Title',
    'Category',
    'Published',
    'UpdatedAt',
    'UpdatedBy'
  ],
  Gallery: [
    'ID',
    'Title',
    'Caption',
    'Category',
    'ImageURL',
    'DriveFileID',
    'Published',
    'UpdatedAt',
    'UpdatedBy'
  ],
  Settings: [
    'Key',
    'Value',
    'Description',
    'UpdatedAt'
  ],
  Users: [
    'Username',
    'DisplayName',
    'Email',
    'Role',
    'PasswordHash',
    'Active',
    'LastLogin'
  ],
  Results: [
    'Institution',
    'Course',
    'Term',
    'SeatNo',
    'MotherName',
    'StudentName',
    'TotalMarks',
    'Percentage',
    'Grade',
    'SubjectsJson',
    'Published'
  ],
  'Manual Requests': [
    'Timestamp',
    'ReferenceID',
    'StudentName',
    'GRNo',
    'Institution',
    'Course',
    'DocType',
    'StudentMobile',
    'ParentMobile',
    'Purpose',
    'PDFLink',
    'Status',
    'EmailStatus'
  ],
  Library: [
    'ID',
    'Institution',
    'Class',
    'Subject',
    'Category',
    'Chapter_Title',
    'Link',
    'Published'
  ],
  AuditLog: [
    'Timestamp',
    'User',
    'Action',
    'Details'
  ]
};

/**
 * Organized Google Drive subfolders created automatically under the Master Root Folder.
 */
const SUBFOLDERS = [
  { prop: 'FOLDER_ADMISSION_PDFS', name: '01_Admissions_PDFs', description: 'Formatted A4 Admission Application PDFs' },
  { prop: 'FOLDER_STUDENT_PHOTOS', name: '02_Student_Photos', description: 'Student passport-size photographs' },
  { prop: 'FOLDER_ATTACHMENTS', name: '03_Admission_Attachments', description: 'Optional Marksheet, TC, Aadhaar & Caste/Income docs' },
  { prop: 'FOLDER_ENQUIRY_PDFS', name: '04_Enquiry_PDFs', description: 'Contact enquiry & document request PDFs' },
  { prop: 'FOLDER_GALLERY_IMAGES', name: '05_Gallery_Images', description: 'Public website gallery photographs' },
  { prop: 'FOLDER_EXPORTS', name: '06_Exports_&_Backups', description: 'CSV backups & daily reports' }
];

// In-memory execution cache (speeds up repeated sheet/folder calls inside one request)
let _SS_CACHE = null;
const _FOLDER_CACHE = {};

/* =====================================================================
 * SECTION 2 : INITIAL AUTO-SETUP, SAFE MIGRATION & FOLDER BUILDER
 * ===================================================================== */

/**
 * Run this once from Apps Script Editor (and after every upgrade).
 * Safely creates or migrates:
 *   - Master Google Drive folder + 6 organized subfolders
 *   - Master Google Spreadsheet (12 styled tabs)
 *   - Default Admin account (only if Users sheet is empty)
 *   - Starter Settings, Updates, Notices, and YouTube Videos (if empty)
 */
function setupSchool() {
  const props = PropertiesService.getScriptProperties();

  // 1. Ensure Root Folder exists
  let rootFolder = getFolderByProp_(props, 'FOLDER_ROOT_ID');
  if (!rootFolder) {
    const foundRoots = DriveApp.getFoldersByName(CONFIG.ROOT_FOLDER_NAME);
    rootFolder = foundRoots.hasNext()
      ? foundRoots.next()
      : DriveApp.createFolder(CONFIG.ROOT_FOLDER_NAME);
    props.setProperty('FOLDER_ROOT_ID', rootFolder.getId());
  }

  // 2. Ensure all 6 subfolders exist
  const folderUrls = { root: rootFolder.getUrl() };
  SUBFOLDERS.forEach(sf => {
    let f = getFolderByProp_(props, sf.prop);
    if (!f) {
      const existing = rootFolder.getFoldersByName(sf.name);
      f = existing.hasNext() ? existing.next() : rootFolder.createFolder(sf.name);
      props.setProperty(sf.prop, f.getId());
    }
    _FOLDER_CACHE[sf.prop] = f;
    folderUrls[sf.name] = f.getUrl();
  });

  // 3. Ensure Master Google Spreadsheet exists & is linked
  let ss = null;
  const savedSheetId = props.getProperty('SHEET_ID');
  if (savedSheetId) {
    try { ss = SpreadsheetApp.openById(savedSheetId); } catch (_) { ss = null; }
  }
  if (!ss) {
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (_) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('LBSV School Master Database');
  }
  props.setProperty('SHEET_ID', ss.getId());
  _SS_CACHE = ss;

  // Move spreadsheet inside master root folder (if permitted)
  try {
    DriveApp.getFileById(ss.getId()).moveTo(rootFolder);
  } catch (_) {}

  // 4. Create or safely migrate all 12 tabs + Royal Blue header styling
  Object.keys(SCHEMAS).forEach(tabName => {
    const sheet = ensureSheet_(ss, tabName, SCHEMAS[tabName]);
    styleSheetHeader_(sheet, Math.max(sheet.getLastColumn(), SCHEMAS[tabName].length));
    // Auto-trim trailing unused blank columns slightly for readability
    if (sheet.getLastRow() === 1) {
      try { sheet.autoResizeColumns(1, Math.min(sheet.getLastColumn(), 12)); } catch (_) {}
    }
  });

  // Seed initial Admin only if Users tab is completely empty (generates one-time random password logged in Execution Log)
  const usersSheet = ss.getSheetByName('Users');
  let initialSetupNote = 'Existing Users tab preserved.';
  if (usersSheet.getLastRow() < 2) {
    const tempPass = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    usersSheet.appendRow([
      CONFIG.DEFAULT_ADMIN_USER,
      'School Administrator',
      CONFIG.DEFAULT_ADMIN_EMAIL,
      'Admin',
      hashPassword_(tempPass),
      'YES',
      ''
    ]);
    initialSetupNote = 'Initial account created in Users tab. One-time password (change immediately after login): ' + tempPass;
  }

  // 6. Seed starter Settings (never overwrites values already customized)
  const settingsSheet = ss.getSheetByName('Settings');
  const existingKeys = settingsSheet.getLastRow() > 1
    ? settingsSheet.getRange(2, 1, settingsSheet.getLastRow() - 1, 1).getValues().flat().map(v => String(v).trim())
    : [];
  const now = new Date();
  const starterSettings = [
    ['admissions_open', 'YES', 'Show admissions open banner (YES/NO)', now],
    ['academic_session', CONFIG.ACADEMIC_SESSION_DEFAULT, 'Active academic session label', now],
    ['hero_eyebrow', 'Est. ' + CONFIG.EST_YEAR + ' · Shivani Rasulapur · Nandgaon Khandeshwar · Amravati', 'Homepage hero eyebrow text', now],
    ['office_phone', CONFIG.SCHOOL_PHONE, 'Primary public school contact phone', now],
    ['office_email', CONFIG.SCHOOL_EMAIL, 'Public contact email shown on website', now],
    ['notification_email', CONFIG.SCHOOL_EMAIL, 'Alert email(s) receiving Admission & Contact PDFs (comma-separated allowed)', now],
    ['send_applicant_ack', 'YES', 'Send confirmation email + PDF to student/parent when email is provided (YES/NO)', now],
    ['office_hours', 'Mon–Fri: 10:00 AM–5:00 PM | Sat: 7:30 AM–11:00 AM', 'School office timings', now]
  ];
  starterSettings.forEach(row => {
    if (existingKeys.indexOf(row[0]) === -1) {
      settingsSheet.appendRow(row);
    }
  });

  // 7. Seed starter Updates (if empty)
  const updatesSheet = ss.getSheetByName('Updates');
  if (updatesSheet.getLastRow() < 2) {
    updatesSheet.appendRow([
      'UPD-001',
      'Admissions open for 2026–2027: Classes 5th–10th (Marathi & Semi-English) and 11th–12th (Arts & Commerce).',
      'High', 'YES', now, 'System'
    ]);
    updatesSheet.appendRow([
      'UPD-002',
      'Congratulations to our 2026 SSC (100% Semi-English Result) & HSC Arts/Commerce Board Toppers!',
      'Normal', 'YES', now, 'System'
    ]);
    updatesSheet.appendRow([
      'UPD-003',
      'Serving Rural Education Since 1971 · UDISE: 27071206402 · SSC: 02.03.007 · HSC: 02.03.002',
      'Normal', 'YES', now, 'System'
    ]);
  }

  // 8. Seed starter Notices (if empty)
  const noticesSheet = ss.getSheetByName('Notices');
  if (noticesSheet.getLastRow() < 2) {
    const today = formatDateOnly_(now);
    noticesSheet.appendRow(['NTC-001', today, 'Admissions', 'Admissions open for Academic Session 2026–2027 (Classes 5–10 Marathi/Semi-English & 11–12 Arts/Commerce).', 'YES', now, 'System']);
    noticesSheet.appendRow(['NTC-002', today, 'Hostel', 'Eligible rural students may enquire regarding Samaj Kalyan residential hostel accommodation.', 'YES', now, 'System']);
    noticesSheet.appendRow(['NTC-003', today, 'Scholarship', 'Students eligible for MahaDBT, NSP, or SARTHI schemes should submit required documents at the school office.', 'YES', now, 'System']);
  }

  // 9. Seed starter YouTube Videos (if empty)
  const videosSheet = ss.getSheetByName('Videos');
  if (videosSheet.getLastRow() < 2) {
    videosSheet.appendRow(['VID-001', 'Tun-N4IdMkY', 'School Premises Tour | Lal Bahadur Shastri Vidyalaya & Junior College', 'Campus', 'YES', now, 'System']);
    videosSheet.appendRow(['VID-002', 'Z0Qf9h33RsU', 'A View from Above | Palanquin and Student Lines', 'Culture', 'YES', now, 'System']);
    videosSheet.appendRow(['VID-003', 'UqmCOyUFoPY', 'Alongside the Palanquin Bearers | LBSV School Procession', 'Culture', 'YES', now, 'System']);
    videosSheet.appendRow(['VID-004', 'am0Ezh1zBug', 'The Decorated Palanquin Crosses the School Courtyard', 'Culture', 'YES', now, 'System']);
  }

  // 10. Clear public API caches so changes show immediately
  clearPublicCache();

  auditLog_('System', 'SETUP', 'Initialized/migrated Master Drive folders (6 subfolders) & 12-tab Google Sheet.');

  const summary = {
    status: 'success',
    spreadsheetUrl: ss.getUrl(),
    folders: folderUrls,
    notificationRecipients: getNotificationRecipients_(),
    usersCount: Math.max(0, usersSheet.getLastRow() - 1),
    note: initialSetupNote
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}

/**
 * Returns direct links to the Master Spreadsheet and all 6 Drive folders.
 */
function getDriveAndSheetUrls() {
  const props = PropertiesService.getScriptProperties();
  const out = {
    spreadsheet: schoolSpreadsheet_().getUrl(),
    root: (getFolderByProp_(props, 'FOLDER_ROOT_ID') || ensureFolder_(props, 'FOLDER_ROOT_ID', CONFIG.ROOT_FOLDER_NAME)).getUrl()
  };
  SUBFOLDERS.forEach(sf => {
    const f = getFolderByProp_(props, sf.prop);
    out[sf.name] = f ? f.getUrl() : '';
  });
  return out;
}

/* =====================================================================
 * SECTION 3 : PUBLIC GET API ROUTER (CACHED FOR FAST LOAD TIMES)
 * ===================================================================== */

function doGet(e) {
  const p = (e && e.parameter) || {};
  const action = String(p.action || '').trim().toLowerCase();

  try {
    // Fast health endpoint (never cached so uptime checks stay accurate)
    if (action === 'health' || !action) {
      return json_({
        status: 'ok',
        school: CONFIG.SCHOOL_NAME,
        est: CONFIG.EST_YEAR,
        udise: CONFIG.UDISE,
        time: new Date().toISOString()
      });
    }

    // Cached public ticker updates + notice board
    if (action === 'updates') {
      return cachedJson_('pub_updates', () => ({
        status: 'success',
        updates: readRows_('Updates')
          .filter(r => isActiveFlag_(r.Published))
          .map(r => ({ id: r.ID, text: r.Text, priority: r.Priority })),
        notices: readRows_('Notices')
          .filter(r => isActiveFlag_(r.Published))
          .map(r => ({ id: r.ID, date: r.Date, category: r.Category, text: r.Text }))
      }));
    }

    // Cached public YouTube video playlist
    if (action === 'videos') {
      return cachedJson_('pub_videos', () => ({
        status: 'success',
        videos: readRows_('Videos')
          .filter(r => isActiveFlag_(r.Published))
          .map(r => ({ id: r.YouTubeID, title: r.Title, category: r.Category }))
      }));
    }

    // Cached public gallery photos
    if (action === 'gallery') {
      return cachedJson_('pub_gallery', () => ({
        status: 'success',
        images: readRows_('Gallery')
          .filter(r => isActiveFlag_(r.Published))
          .map(r => ({
            id: r.ID,
            title: r.Title,
            caption: r.Caption,
            category: r.Category,
            url: r.ImageURL
          }))
      }));
    }

    // Cached public settings (never exposes private notification_email)
    if (action === 'settings') {
      return cachedJson_('pub_settings', () => {
        const map = {};
        readRows_('Settings').forEach(r => {
          const k = String(r.Key || '').trim();
          if (k && k !== 'notification_email' && k !== 'send_applicant_ack') {
            map[k] = r.Value;
          }
        });
        return { status: 'success', settings: map };
      });
    }

    // Public E-Library resources
    if (action === 'library') {
      const inst = String(p.institute || '').trim();
      const cacheKey = 'pub_lib_' + sanitizeFilename_(inst || 'all').slice(0, 32);
      return cachedJson_(cacheKey, () => readRows_('Library')
        .filter(r => isActiveFlag_(r.Published) && (!inst || String(r.Institution).trim() === inst))
      );
    }

    // Live results & certificate verification
    if (action === 'results') return handleResultsLookup_(p);
    if (action === 'api_verify') return handleCertificateVerify_(p);

    return json_({ status: 'error', message: 'Unknown GET action: ' + action });
  } catch (err) {
    Logger.log('doGet Error [' + action + ']: ' + err.message);
    return json_({ status: 'error', message: err.message });
  }
}

/* =====================================================================
 * SECTION 4 : POST API ROUTER (PUBLIC FORMS & AUTHENTICATED ADMIN CMS)
 * ===================================================================== */

function doPost(e) {
  let payload = {};
  try {
    if (e && e.postData && e.postData.contents && e.postData.contents.trim().charAt(0) === '{') {
      payload = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      payload = Object.assign({}, e.parameter);
    }
  } catch (parseErr) {
    payload = Object.assign({}, (e && e.parameter) || {});
  }

  const action = String(payload.action || '').trim();
  const actionLower = action.toLowerCase();

  try {
    // Public (unauthenticated) endpoints
    if (actionLower === 'admission') return handleAdmissionSubmission_(payload);
    if (actionLower === 'contact') return handleContactSubmission_(payload);
    if (actionLower === 'manualrequest') return handleManualRequest_(payload);
    if (actionLower === 'admin_login') return handleAdminLogin_(payload);
    if (actionLower === 'admin_logout') return handleAdminLogout_(payload);

    // Authenticated Admin CMS endpoints
    const session = verifyAdminToken_(payload.token);
    if (!session) {
      return json_({
        status: 'error',
        code: 'UNAUTHORIZED',
        message: 'Session expired or invalid. Please sign in again.'
      });
    }

    switch (action) {
      // Dashboard Overview
      case 'admin_dashboard':
        return handleAdminDashboard_(session);

      // Admissions
      case 'admin_get_admissions':
        return json_({ status: 'success', data: readRows_('Admissions').reverse() });
      case 'admin_update_admission_status':
        return handleUpdateStatus_('Admissions', payload, CONFIG.ADMISSION_STATUSES, session);
      case 'admin_save_admission_note':
        return handleSaveAdmissionNote_(payload, session);
      case 'admin_regenerate_pdf':
        return handleRegenerateAdmissionPdf_(payload, session);
      case 'admin_resend_admission_email':
        return handleResendAdmissionEmail_(payload, session);

      // Contact Enquiries
      case 'admin_get_enquiries':
        return json_({ status: 'success', data: readRows_('Enquiries').reverse() });
      case 'admin_update_enquiry_status':
        return handleUpdateStatus_('Enquiries', payload, CONFIG.ENQUIRY_STATUSES, session);

      // Manual Document Requests
      case 'admin_get_manual_requests':
        return json_({ status: 'success', data: readRows_('Manual Requests').reverse() });
      case 'admin_update_request_status':
        return handleUpdateStatus_('Manual Requests', payload, CONFIG.REQUEST_STATUSES, session);

      // Live Ticker Updates
      case 'admin_get_updates':
        return json_({ status: 'success', data: readRows_('Updates').reverse() });
      case 'admin_save_update':
        return handleSaveUpdate_(payload, session);
      case 'admin_delete_update':
        return handleDeleteById_('Updates', payload.id, session, true);

      // Notice Board
      case 'admin_get_notices':
        return json_({ status: 'success', data: readRows_('Notices').reverse() });
      case 'admin_save_notice':
        return handleSaveNotice_(payload, session);
      case 'admin_delete_notice':
        return handleDeleteById_('Notices', payload.id, session, true);

      // YouTube Videos CMS
      case 'admin_get_videos':
        return json_({ status: 'success', data: readRows_('Videos').reverse() });
      case 'admin_save_video':
        return handleSaveVideo_(payload, session);
      case 'admin_delete_video':
        return handleDeleteById_('Videos', payload.id, session, true);

      // Gallery Images CMS
      case 'admin_get_gallery':
        return json_({ status: 'success', data: readRows_('Gallery').reverse() });
      case 'admin_save_gallery':
        return handleSaveGallery_(payload, session);
      case 'admin_delete_gallery':
        return handleDeleteGallery_(payload.id, session);

      // E-Library CMS
      case 'admin_get_library':
        return json_({ status: 'success', data: readRows_('Library').reverse() });
      case 'admin_save_library':
        return handleSaveLibrary_(payload, session);
      case 'admin_delete_library':
        return handleDeleteById_('Library', payload.id, session, true);

      // Results CMS
      case 'admin_get_results':
        return json_({ status: 'success', data: readRows_('Results').reverse() });
      case 'admin_save_result':
        return handleSaveResult_(payload, session);
      case 'admin_delete_result':
        return handleDeleteResult_(payload, session);

      // Settings, Diagnostics & Backups
      case 'admin_get_settings':
        return json_({ status: 'success', data: readRows_('Settings') });
      case 'admin_save_settings':
        return handleSaveSettings_(payload, session);
      case 'admin_test_email':
        return json_(sendTestEmailAndPdf_(getNotificationRecipients_(), session.email));
      case 'admin_get_drive_links':
        return json_({ status: 'success', data: getDriveAndSheetUrls() });
      case 'admin_backup_drive':
        return json_(exportAllDataBackupToDrive_(session.email));
      case 'admin_clear_cache':
        clearPublicCache();
        return json_({ status: 'success', message: 'Public API cache cleared.' });

      // Audit Log
      case 'admin_get_audit':
        return json_({ status: 'success', data: readRows_('AuditLog').slice(-60).reverse() });

      // Users & Roles (Admin Only)
      case 'admin_get_users':
        if (session.role !== 'Admin') {
          return json_({ status: 'error', message: 'Admin permission required.' });
        }
        return json_({
          status: 'success',
          data: readRows_('Users').map(u => ({
            Username: u.Username || u.User || '',
            DisplayName: u.DisplayName || u.Name || '',
            Email: u.Email || '',
            Role: u.Role || 'Editor',
            Active: u.Active || 'YES',
            LastLogin: u.LastLogin || ''
          }))
        });
      case 'admin_save_user':
        return handleSaveUser_(payload, session);
      case 'admin_delete_user':
        return handleDeleteUser_(payload, session);
      case 'admin_change_password':
        return handleChangePassword_(payload, session);

      default:
        return json_({ status: 'error', message: 'Unknown action: ' + action });
    }
  } catch (err) {
    Logger.log('doPost Error [' + action + ']: ' + err.message);
    return json_({ status: 'error', message: err.message });
  }
}

/* =====================================================================
 * SECTION 5 : AUTHENTICATION & FLEXIBLE LIVE GOOGLE SHEET LOGIN
 * ===================================================================== */

/**
 * Authenticates against the live `Users` Google Sheet tab.
 *
 * SUPPORTS:
 *   1. Any Username OR Email stored in `Users` (case-insensitive, trimmed).
 *   2. Salted SHA-256 hashes (`salt:hexhash`) — standard secure format.
 *   3. Direct plain-text password typed manually into Google Sheet column E:
 *      - On first successful sign-in, the password is verified AND
 *        immediately converted into a salted SHA-256 hash inside the Sheet,
 *        so plain text never stays exposed in the spreadsheet!
 *   4. Flexible `Active` values: YES, Y, TRUE, 1, ACTIVE (case-insensitive).
 *   5. Flexible column names: Username/User, DisplayName/Name, PasswordHash/Password.
 */
function handleAdminLogin_(p) {
  const idInput = String(p.adminId || p.username || p.email || '').trim().toLowerCase();
  const password = String(p.password || '');

  if (!idInput || !password) {
    return json_({ status: 'error', message: 'Please enter both username/email and password.' });
  }

  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Users', SCHEMAS.Users);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    return json_({
      status: 'error',
      message: 'No users exist in the Users tab yet. Run setupSchool() in Apps Script first.'
    });
  }

  const col = headerMap_(values[0]);
  const userCol = firstExistingCol_(col, ['Username', 'User', 'UserID']);
  const nameCol = firstExistingCol_(col, ['DisplayName', 'Name', 'FullName']);
  const emailCol = firstExistingCol_(col, ['Email', 'EmailAddress']);
  const roleCol = firstExistingCol_(col, ['Role', 'Access']);
  const passCol = firstExistingCol_(col, ['PasswordHash', 'Password', 'Pass']);
  const activeCol = firstExistingCol_(col, ['Active', 'Status', 'Enabled']);
  const loginCol = firstExistingCol_(col, ['LastLogin', 'UpdatedAt']);

  if (passCol < 0 || (userCol < 0 && emailCol < 0)) {
    return json_({
      status: 'error',
      message: 'Users sheet columns are invalid. Run setupSchool() to repair headers.'
    });
  }

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const rowUser = userCol >= 0 ? String(row[userCol] || '').trim() : '';
    const rowEmail = emailCol >= 0 ? String(row[emailCol] || '').trim() : '';
    if (!rowUser && !rowEmail) continue; // skip empty row

    const matchesUser = rowUser && rowUser.toLowerCase() === idInput;
    const matchesEmail = rowEmail && rowEmail.toLowerCase() === idInput;
    if (!matchesUser && !matchesEmail) continue;

    // Check active status (allow YES / Y / TRUE / 1 / ACTIVE)
    if (activeCol >= 0 && !isActiveFlag_(row[activeCol])) {
      auditLog_(idInput, 'LOGIN_BLOCKED', 'Inactive account attempted login.');
      return json_({ status: 'error', message: 'This account is marked inactive. Set Active to YES in the Users sheet.' });
    }

    const storedSecret = String(row[passCol] || '').trim();
    const authResult = verifyOrUpgradePassword_(password, storedSecret);
    if (!authResult.ok) {
      auditLog_(idInput, 'LOGIN_FAILED', 'Invalid password supplied.');
      return json_({ status: 'error', message: 'Invalid username/email or password.' });
    }

    // If the sheet cell contained a direct plain-text password, auto-hash it right now!
    if (authResult.upgradedHash) {
      try {
        sheet.getRange(i + 1, passCol + 1).setValue(authResult.upgradedHash);
        auditLog_(rowEmail || rowUser, 'PASSWORD_AUTO_HASHED', 'Plain-text Sheet password securely upgraded to salted SHA-256 hash.');
      } catch (upgradeErr) {
        Logger.log('Password upgrade warning: ' + upgradeErr.message);
      }
    }

    // Issue fast cached session token
    const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    const userObj = {
      username: rowUser || rowEmail.split('@')[0],
      displayName: nameCol >= 0 && row[nameCol] ? String(row[nameCol]).trim() : (rowUser || rowEmail),
      email: rowEmail || rowUser,
      role: roleCol >= 0 && row[roleCol] ? String(row[roleCol]).trim() : 'Admin'
    };

    CacheService.getScriptCache().put('tok_' + token, JSON.stringify(userObj), CONFIG.TOKEN_TTL_SECONDS);
    if (loginCol >= 0) {
      sheet.getRange(i + 1, loginCol + 1).setValue(new Date());
    }
    auditLog_(userObj.email, 'LOGIN_OK', 'Signed in via Admin Console (' + userObj.role + ').');

    return json_({
      status: 'success',
      token: token,
      user: userObj,
      passwordSecured: Boolean(authResult.upgradedHash)
    });
  }

  auditLog_(idInput, 'LOGIN_FAILED', 'Account not found in Users tab.');
  return json_({ status: 'error', message: 'Invalid username/email or password.' });
}

function handleAdminLogout_(p) {
  if (p && p.token) {
    CacheService.getScriptCache().remove('tok_' + String(p.token));
  }
  return json_({ status: 'success' });
}

function verifyAdminToken_(token) {
  if (!token) return null;
  const raw = CacheService.getScriptCache().get('tok_' + String(token));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (_) { return null; }
}

/**
 * Verifies against either:
 *   - Salted SHA-256 hash (`16hex:64hex`)
 *   - Raw plain text stored directly in Google Sheet (auto-upgrades to salted SHA-256)
 */
function verifyOrUpgradePassword_(plainInput, storedValue) {
  const input = String(plainInput || '');
  const stored = String(storedValue || '').trim();
  if (!input || !stored) return { ok: false, upgradedHash: '' };

  // Format 1: Salted SHA-256 (`salt:64-hex-chars`)
  if (/^[a-f0-9]{16}:[a-f0-9]{64}$/i.test(stored)) {
    const salt = stored.split(':')[0];
    const computed = hashPassword_(input, salt);
    return {
      ok: constantTimeEqual_(computed.toLowerCase(), stored.toLowerCase()),
      upgradedHash: ''
    };
  }

  // Format 2: Generic `salt:hash` legacy format
  if (stored.indexOf(':') > 0 && stored.split(':')[1].length >= 32) {
    const salt = stored.split(':')[0];
    const computed = hashPassword_(input, salt);
    if (constantTimeEqual_(computed.toLowerCase(), stored.toLowerCase())) {
      return { ok: true, upgradedHash: '' };
    }
  }

  // Format 3: Direct plain-text password typed manually inside Google Sheet cell
  // Accepted ONCE so the sheet owner never gets locked out, then IMMEDIATELY hashed!
  if (constantTimeEqual_(input, stored)) {
    return { ok: true, upgradedHash: hashPassword_(input) };
  }

  return { ok: false, upgradedHash: '' };
}

/* =====================================================================
 * SECTION 6 : ADMISSION FORM HANDLER (PHOTO + DOCS + A4 PDF + EMAIL)
 * ===================================================================== */

function handleAdmissionSubmission_(p) {
  // Normalize First / Middle / Last Name & combined StudentName
  const firstName = cleanText_(p.firstName);
  const middleName = cleanText_(p.middleName);
  const lastName = cleanText_(p.lastName);
  const combinedName = [firstName, middleName, lastName].filter(Boolean).join(' ') || cleanText_(p.studentName);

  p.firstName = firstName;
  p.middleName = middleName;
  p.lastName = lastName;
  p.studentName = combinedName;

  // Validate required fields
  const requiredFields = [
    ['studentName', 'Student Name (First & Last Name)'],
    ['dob', 'Date of Birth'],
    ['parentName', 'Parent / Guardian Name'],
    ['phoneNo', 'Primary Mobile Number'],
    ['department', 'Department / Stream'],
    ['admissionClass', 'Standard / Course'],
    ['address', 'Permanent Residential Address']
  ];
  for (let r = 0; r < requiredFields.length; r++) {
    const key = requiredFields[r][0];
    const label = requiredFields[r][1];
    if (!cleanText_(p[key])) {
      return json_({ status: 'error', message: 'Please complete required field: ' + label });
    }
  }
  const phoneClean = String(p.phoneNo || '').replace(/\D/g, '');
  if (phoneClean.length !== 10) {
    return json_({ status: 'error', message: 'Please enter a valid 10-digit primary mobile number.' });
  }
  p.phoneNo = phoneClean;

  const lock = LockService.getScriptLock();
  lock.waitLock(CONFIG.LOCK_WAIT_MS);

  try {
    const props = PropertiesService.getScriptProperties();
    const sheet = ensureSheet_(schoolSpreadsheet_(), 'Admissions', SCHEMAS.Admissions);
    const liveHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());

    const reference = cleanText_(p.requestId).slice(0, 48) || generateRef_('ADM');

    // Duplicate protection (idempotency check)
    const refColIdx = liveHeaders.indexOf('ReferenceID');
    if (refColIdx >= 0 && sheet.getLastRow() > 1) {
      const existingRefs = sheet.getRange(2, refColIdx + 1, sheet.getLastRow() - 1, 1).getValues().flat().map(String);
      if (existingRefs.indexOf(reference) >= 0) {
        return json_({ status: 'success', reference: reference, duplicate: true });
      }
    }

    const safeTag = sanitizeFilename_(combinedName).slice(0, 32) || 'Student';
    const submittedDate = new Date();
    const submittedAt = formatDateTime_(submittedDate);

    // 1. Upload Optional Student Passport Photograph -> 02_Student_Photos
    let photoUrl = '';
    let photoFileId = '';
    let photoDataUri = '';
    let photoNote = '';
    if (p.studentPhoto && p.studentPhoto.data) {
      const photoBlob = decodeUploadedFile_(
        p.studentPhoto,
        ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
        CONFIG.MAX_PHOTO_BYTES,
        'Student photo'
      );
      const photoMime = photoBlob.getContentType();
      photoBlob.setName(reference + '_' + safeTag + '_Photo.' + mimeToExt_(photoMime));
      const photoFolder = ensureSubfolder_(props, 'FOLDER_STUDENT_PHOTOS', '02_Student_Photos');
      const photoFile = photoFolder.createFile(photoBlob);
      photoFileId = photoFile.getId();
      photoUrl = photoFile.getUrl();

      // Embed photo cleanly inside PDF data URI (note: JPEG/PNG render natively in Apps Script PDF)
      const base64Photo = Utilities.base64Encode(photoBlob.getBytes());
      photoDataUri = 'data:' + photoMime + ';base64,' + base64Photo;
      if (photoMime === 'image/webp') {
        photoNote = 'WebP photo uploaded (saved cleanly in Drive; JPG/PNG recommended for best PDF preview).';
      }
    }

    // 2. Upload Optional Supporting Documents -> 03_Admission_Attachments
    const attachmentLinks = [];
    const attsMeta = [];
    if (Array.isArray(p.attachments) && p.attachments.length) {
      const attFolder = ensureSubfolder_(props, 'FOLDER_ATTACHMENTS', '03_Admission_Attachments');
      const capped = p.attachments.slice(0, CONFIG.MAX_ATTACHMENTS);
      for (let i = 0; i < capped.length; i++) {
        const att = capped[i];
        if (!att || !att.data) continue;
        const label = cleanText_(att.label) || ('Document_' + (i + 1));
        const blob = decodeUploadedFile_(
          att,
          ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
          CONFIG.MAX_DOC_BYTES,
          label
        );
        const fileName = reference + '_' + safeTag + '_' + sanitizeFilename_(label).slice(0, 28) + '.' + mimeToExt_(blob.getContentType());
        blob.setName(fileName);
        const f = attFolder.createFile(blob);
        const fUrl = f.getUrl();
        attachmentLinks.push(label + ': ' + fUrl);
        attsMeta.push({ label: label, name: fileName, url: fUrl, fileId: f.getId(), size: formatBytes_(blob.getBytes().length) });
      }
    }

    // 3. Build Formatted A4 Admission Application PDF -> 01_Admissions_PDFs
    let pdfBlob = null;
    let pdfUrl = '';
    let pdfFileId = '';
    let pdfError = '';
    try {
      const pdfHtml = buildAdmissionPdfHtml_(p, reference, submittedAt, photoDataUri, attsMeta, photoNote);
      pdfBlob = Utilities.newBlob(pdfHtml, 'text/html', 'admission.html').getAs(MimeType.PDF);
      pdfBlob.setName('LBSV_Admission_' + reference + '_' + safeTag + '.pdf');
      const pdfFolder = ensureSubfolder_(props, 'FOLDER_ADMISSION_PDFS', '01_Admissions_PDFs');
      const pdfFile = pdfFolder.createFile(pdfBlob);
      pdfFileId = pdfFile.getId();
      pdfUrl = pdfFile.getUrl();
    } catch (pdfErr) {
      pdfError = String(pdfErr.message || pdfErr);
      Logger.log('Admission PDF generation error: ' + pdfError);
    }

    // 4. Append record to Google Sheet matching live column order
    const rowData = {
      Timestamp: submittedDate,
      ReferenceID: reference,
      FirstName: safeCell_(firstName),
      MiddleName: safeCell_(middleName),
      LastName: safeCell_(lastName),
      StudentName: safeCell_(combinedName),
      DOB: safeCell_(p.dob),
      Gender: safeCell_(p.gender),
      Category: safeCell_(p.category),
      MotherName: safeCell_(p.motherName),
      BloodGroup: safeCell_(p.bloodGroup),
      ParentName: safeCell_(p.parentName),
      PhoneNo: safeCell_(p.phoneNo),
      AltPhone: safeCell_(p.altPhone),
      EmailId: safeCell_(p.emailId),
      PrevSchool: safeCell_(p.prevSchool),
      Marks: safeCell_(p.marks),
      Department: safeCell_(p.department),
      AdmissionClass: safeCell_(p.admissionClass),
      HostelRequired: safeCell_(p.hostelRequired || 'No'),
      Address: safeCell_(p.address),
      PhotoLink: photoUrl,
      PhotoFileID: photoFileId,
      AttachmentsLinks: attachmentLinks.join('\n'),
      PDFLink: pdfUrl,
      PDFFileID: pdfFileId,
      Status: 'New',
      EmailStatus: 'Sending…',
      OfficeNotes: ''
    };
    sheet.appendRow(liveHeaders.map(h => (rowData[h] !== undefined ? rowData[h] : '')));
    const insertedRow = sheet.getLastRow();

    // 5. Auto Email Notification (to school + optional confirmation copy to applicant)
    const emailResult = sendAdmissionEmails_(p, reference, submittedAt, photoUrl, pdfUrl, attsMeta, pdfBlob, pdfError);

    // Update EmailStatus column
    const emailColIdx = liveHeaders.indexOf('EmailStatus');
    if (emailColIdx >= 0) {
      sheet.getRange(insertedRow, emailColIdx + 1).setValue(emailResult.statusText);
    }

    auditLog_(
      'PublicPortal',
      'ADMISSION_SUBMIT',
      reference + ' | ' + combinedName + ' | Photo:' + (photoUrl ? 'YES' : 'NO') +
      ' | Docs:' + attsMeta.length + ' | PDF:' + (pdfUrl ? 'OK' : 'ERR') + ' | ' + emailResult.statusText
    );

    return json_({
      status: 'success',
      reference: reference,
      submittedAt: submittedAt,
      pdfSaved: Boolean(pdfUrl),
      pdfUrl: pdfUrl,
      photoSaved: Boolean(photoUrl),
      documentsCount: attsMeta.length,
      emailSent: emailResult.sent,
      emailStatus: emailResult.statusText
    });
  } catch (err) {
    Logger.log('handleAdmissionSubmission_ error: ' + err.message);
    return json_({ status: 'error', message: err.message });
  } finally {
    lock.releaseLock();
  }
}

/* =====================================================================
 * SECTION 7 : CONTACT ENQUIRY HANDLER (PDF + AUTO EMAIL + ACK)
 * ===================================================================== */

function handleContactSubmission_(p) {
  const fullName = cleanText_(p.fullName);
  const message = cleanText_(p.message);
  const phoneClean = String(p.phoneNo || '').replace(/\D/g, '');
  const emailAdd = cleanText_(p.emailAdd);
  const department = cleanText_(p.department);
  const subject = cleanText_(p.subject) || 'General Enquiry';

  if (!fullName || !message) {
    return json_({ status: 'error', message: 'Please provide your full name and message.' });
  }
  if (phoneClean.length !== 10) {
    return json_({ status: 'error', message: 'Please enter a valid 10-digit mobile number.' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(CONFIG.LOCK_WAIT_MS);

  try {
    const props = PropertiesService.getScriptProperties();
    const sheet = ensureSheet_(schoolSpreadsheet_(), 'Enquiries', SCHEMAS.Enquiries);
    const liveHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const reference = cleanText_(p.requestId).slice(0, 48) || generateRef_('ENQ');

    const refColIdx = liveHeaders.indexOf('ReferenceID');
    if (refColIdx >= 0 && sheet.getLastRow() > 1) {
      const existingRefs = sheet.getRange(2, refColIdx + 1, sheet.getLastRow() - 1, 1).getValues().flat().map(String);
      if (existingRefs.indexOf(reference) >= 0) {
        return json_({ status: 'success', reference: reference, duplicate: true });
      }
    }

    const submittedDate = new Date();
    const submittedAt = formatDateTime_(submittedDate);
    const safeTag = sanitizeFilename_(fullName).slice(0, 28) || 'Sender';

    // Generate Contact Enquiry PDF -> 04_Enquiry_PDFs
    let pdfBlob = null;
    let pdfUrl = '';
    let pdfFileId = '';
    try {
      const html = buildEnquiryPdfHtml_({ fullName, phoneNo: phoneClean, emailAdd, department, subject, message }, reference, submittedAt);
      pdfBlob = Utilities.newBlob(html, 'text/html', 'enquiry.html').getAs(MimeType.PDF);
      pdfBlob.setName('LBSV_Enquiry_' + reference + '_' + safeTag + '.pdf');
      const enqFolder = ensureSubfolder_(props, 'FOLDER_ENQUIRY_PDFS', '04_Enquiry_PDFs');
      const pdfFile = enqFolder.createFile(pdfBlob);
      pdfFileId = pdfFile.getId();
      pdfUrl = pdfFile.getUrl();
    } catch (pdfErr) {
      Logger.log('Enquiry PDF error: ' + pdfErr.message);
    }

    const rowData = {
      Timestamp: submittedDate,
      ReferenceID: reference,
      FullName: safeCell_(fullName),
      PhoneNo: safeCell_(phoneClean),
      EmailAdd: safeCell_(emailAdd),
      Department: safeCell_(department),
      Subject: safeCell_(subject),
      Message: safeCell_(message),
      PDFLink: pdfUrl,
      PDFFileID: pdfFileId,
      Status: 'New',
      EmailStatus: 'Sending…'
    };
    sheet.appendRow(liveHeaders.map(h => (rowData[h] !== undefined ? rowData[h] : '')));
    const insertedRow = sheet.getLastRow();

    // Auto email alert with Enquiry PDF attached
    const recipients = getNotificationRecipients_();
    let emailStatus = 'Sent to ' + recipients;
    let emailSent = true;
    try {
      const adminMail = {
        to: recipients,
        subject: 'New Contact Enquiry [' + subject + '] — ' + reference,
        htmlBody: buildEnquiryEmailHtml_({ fullName, phoneNo: phoneClean, emailAdd, department, subject, message }, reference, submittedAt, pdfUrl),
        name: CONFIG.SCHOOL_NAME + ' Portal'
      };
      if (isValidEmail_(emailAdd)) adminMail.replyTo = emailAdd;
      if (pdfBlob) adminMail.attachments = [pdfBlob];
      MailApp.sendEmail(adminMail);

      if (shouldSendApplicantAck_() && isValidEmail_(emailAdd)) {
        const ackMail = {
          to: emailAdd,
          subject: 'We Received Your Enquiry — ' + reference + ' | LBSV Shivani Rasulapur',
          htmlBody: buildApplicantAckHtml_(fullName, 'Contact Enquiry', reference, submittedAt, ''),
          name: CONFIG.SCHOOL_NAME
        };
        if (pdfBlob) ackMail.attachments = [pdfBlob];
        MailApp.sendEmail(ackMail);
      }
    } catch (mailErr) {
      emailSent = false;
      emailStatus = 'Email Error: ' + String(mailErr.message || mailErr).slice(0, 160);
      Logger.log('Enquiry Email error: ' + emailStatus);
    }

    const emailColIdx = liveHeaders.indexOf('EmailStatus');
    if (emailColIdx >= 0) {
      sheet.getRange(insertedRow, emailColIdx + 1).setValue(emailStatus);
    }

    auditLog_('PublicPortal', 'ENQUIRY_SUBMIT', reference + ' | ' + fullName + ' | ' + emailStatus);
    return json_({
      status: 'success',
      reference: reference,
      submittedAt: submittedAt,
      pdfSaved: Boolean(pdfUrl),
      emailSent: emailSent,
      emailStatus: emailStatus
    });
  } catch (err) {
    Logger.log('handleContactSubmission_ error: ' + err.message);
    return json_({ status: 'error', message: err.message });
  } finally {
    lock.releaseLock();
  }
}

/* =====================================================================
 * SECTION 8 : MANUAL DOCUMENT REQUEST HANDLER (TC / BONAFIDE / LC)
 * ===================================================================== */

function handleManualRequest_(p) {
  const studentName = cleanText_(p.studentName);
  const grNo = cleanText_(p.grNo);
  const docType = cleanText_(p.docType);
  if (!studentName || !docType) {
    return json_({ status: 'error', message: 'Please provide student name and document type.' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(CONFIG.LOCK_WAIT_MS);

  try {
    const props = PropertiesService.getScriptProperties();
    const sheet = ensureSheet_(schoolSpreadsheet_(), 'Manual Requests', SCHEMAS['Manual Requests']);
    const liveHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const ref = generateRef_('DOC');
    const submittedDate = new Date();
    const submittedAt = formatDateTime_(submittedDate);

    // Optional PDF archive for Manual Document Request
    let pdfBlob = null;
    let pdfUrl = '';
    try {
      const pdfHtml = buildDocRequestPdfHtml_(p, ref, submittedAt);
      pdfBlob = Utilities.newBlob(pdfHtml, 'text/html', 'doc_request.html').getAs(MimeType.PDF);
      pdfBlob.setName('LBSV_DocRequest_' + ref + '_' + sanitizeFilename_(studentName).slice(0, 24) + '.pdf');
      const folder = ensureSubfolder_(props, 'FOLDER_ENQUIRY_PDFS', '04_Enquiry_PDFs');
      pdfUrl = folder.createFile(pdfBlob).getUrl();
    } catch (_) {}

    const rowData = {
      Timestamp: submittedDate,
      ReferenceID: ref,
      StudentName: safeCell_(studentName),
      GRNo: safeCell_(grNo),
      Institution: safeCell_(p.institution),
      Course: safeCell_(p.course),
      DocType: safeCell_(docType),
      StudentMobile: safeCell_(p.studentMobile),
      ParentMobile: safeCell_(p.parentMobile),
      Purpose: safeCell_(p.purpose),
      PDFLink: pdfUrl,
      Status: 'Pending',
      EmailStatus: 'Pending'
    };
    sheet.appendRow(liveHeaders.map(h => (rowData[h] !== undefined ? rowData[h] : '')));
    const insertedRow = sheet.getLastRow();

    let emailStatus = 'Sent';
    try {
      const mail = {
        to: getNotificationRecipients_(),
        subject: 'Document Request (' + docType + ') — ' + ref + ' | ' + studentName,
        htmlBody: buildDocRequestEmailHtml_(p, ref, submittedAt, pdfUrl),
        name: CONFIG.SCHOOL_NAME + ' Portal'
      };
      if (pdfBlob) mail.attachments = [pdfBlob];
      MailApp.sendEmail(mail);
    } catch (mailErr) {
      emailStatus = 'Email Error: ' + String(mailErr.message || mailErr).slice(0, 140);
    }

    const emailColIdx = liveHeaders.indexOf('EmailStatus');
    if (emailColIdx >= 0) sheet.getRange(insertedRow, emailColIdx + 1).setValue(emailStatus);

    auditLog_('PublicPortal', 'DOC_REQUEST', ref + ' | ' + studentName + ' (' + docType + ')');
    return json_({ status: 'success', reference: ref, submittedAt: submittedAt, pdfSaved: Boolean(pdfUrl) });
  } catch (err) {
    return json_({ status: 'error', message: err.message });
  } finally {
    lock.releaseLock();
  }
}

/* =====================================================================
 * SECTION 9 : STUDENT RESULTS LOOKUP & CERTIFICATE VERIFICATION
 * ===================================================================== */

function handleResultsLookup_(p) {
  const match = readRows_('Results').find(r =>
    norm_(r.SeatNo) === norm_(p.seatNo) &&
    norm_(r.MotherName) === norm_(p.motherName) &&
    String(r.Institution || '').trim() === String(p.institution || '').trim() &&
    String(r.Course || '').trim() === String(p.course || '').trim() &&
    String(r.Term || '').trim() === String(p.term || '').trim() &&
    isActiveFlag_(r.Published)
  );
  if (!match) {
    return json_({ status: 'error', message: 'No published result matched those details.' });
  }
  let subjects = [];
  try { subjects = match.SubjectsJson ? JSON.parse(match.SubjectsJson) : []; } catch (_) {}
  return json_({
    status: 'success',
    data: {
      studentName: match.StudentName,
      course: match.Course,
      term: match.Term,
      seatNo: match.SeatNo,
      totalMarks: match.TotalMarks,
      percentage: match.Percentage,
      grade: match.Grade,
      subjects: subjects
    }
  });
}

function handleCertificateVerify_(p) {
  const pen = norm_(p.pen);
  if (!pen) return json_({ status: 'error', message: 'PEN / GR number is required.' });
  const match = readRows_('Manual Requests').find(
    r => norm_(r.GRNo) === pen && String(r.Status || '').trim().toLowerCase() === 'issued'
  );
  if (!match) {
    return json_({ status: 'error', message: 'No issued document record found for this PEN / GR number.' });
  }
  return json_({
    status: 'success',
    data: {
      institutionName: CONFIG.SCHOOL_NAME,
      name: match.StudentName,
      className: match.Course,
      dob: 'As per school record',
      grNo: match.GRNo,
      session: 'Issued Record'
    }
  });
}

/* =====================================================================
 * SECTION 10 : ADMIN DASHBOARD ANALYTICS & ADMISSION UTILITIES
 * ===================================================================== */

function handleAdminDashboard_(session) {
  const admissions = readRows_('Admissions');
  const enquiries = readRows_('Enquiries');
  const updates = readRows_('Updates');
  const notices = readRows_('Notices');
  const videos = readRows_('Videos');
  const gallery = readRows_('Gallery');
  const requests = readRows_('Manual Requests');
  const library = readRows_('Library');
  const results = readRows_('Results');

  const statusCounts = {};
  const streamCounts = {};
  admissions.forEach(a => {
    const s = a.Status || 'New';
    statusCounts[s] = (statusCounts[s] || 0) + 1;
    const d = a.Department || 'Unspecified';
    streamCounts[d] = (streamCounts[d] || 0) + 1;
  });

  return json_({
    status: 'success',
    user: session,
    stats: {
      totalAdmissions: admissions.length,
      newAdmissions: admissions.filter(a => !a.Status || a.Status === 'New').length,
      totalEnquiries: enquiries.length,
      openEnquiries: enquiries.filter(e => e.Status !== 'Resolved').length,
      activeUpdates: updates.filter(u => isActiveFlag_(u.Published)).length,
      activeNotices: notices.filter(n => isActiveFlag_(n.Published)).length,
      activeVideos: videos.filter(v => isActiveFlag_(v.Published)).length,
      activeGallery: gallery.filter(g => isActiveFlag_(g.Published)).length,
      pendingRequests: requests.filter(r => !r.Status || r.Status === 'Pending').length,
      libraryItems: library.length,
      publishedResults: results.filter(r => isActiveFlag_(r.Published)).length,
      remainingEmailQuota: safeMailQuota_()
    },
    admissionBreakdown: statusCounts,
    streamBreakdown: streamCounts,
    recentAdmissions: admissions.slice(-6).reverse(),
    recentEnquiries: enquiries.slice(-6).reverse(),
    recentAudit: readRows_('AuditLog').slice(-10).reverse()
  });
}

function handleUpdateStatus_(sheetName, payload, allowed, session) {
  const ref = cleanText_(payload.referenceId);
  const status = cleanText_(payload.status);
  if (!ref || allowed.indexOf(status) === -1) {
    return json_({ status: 'error', message: 'Invalid status value.' });
  }
  const sheet = ensureSheet_(schoolSpreadsheet_(), sheetName, SCHEMAS[sheetName]);
  const values = sheet.getDataRange().getValues();
  const headers = headerMap_(values[0]);
  const rCol = headers.ReferenceID;
  const sCol = headers.Status;
  if (rCol === undefined || sCol === undefined) {
    return json_({ status: 'error', message: 'Required columns missing in ' + sheetName });
  }
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][rCol]).trim() === ref) {
      sheet.getRange(i + 1, sCol + 1).setValue(status);
      auditLog_(session.email, 'STATUS_UPDATE', sheetName + ' ' + ref + ' -> ' + status);
      return json_({ status: 'success', referenceId: ref, status: status });
    }
  }
  return json_({ status: 'error', message: 'Record not found: ' + ref });
}

function handleSaveAdmissionNote_(payload, session) {
  const ref = cleanText_(payload.referenceId);
  const note = safeCell_(payload.note || '');
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Admissions', SCHEMAS.Admissions);
  const values = sheet.getDataRange().getValues();
  const headers = headerMap_(values[0]);
  const rCol = headers.ReferenceID;
  const nCol = headers.OfficeNotes;
  if (rCol === undefined || nCol === undefined) {
    return json_({ status: 'error', message: 'OfficeNotes column missing. Run setupSchool().' });
  }
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][rCol]).trim() === ref) {
      sheet.getRange(i + 1, nCol + 1).setValue(note);
      auditLog_(session.email, 'ADMISSION_NOTE', ref);
      return json_({ status: 'success' });
    }
  }
  return json_({ status: 'error', message: 'Admission record not found.' });
}

/** Rebuilds a formatted Admission PDF from an existing Sheet row (with stored Drive photo!). */
function handleRegenerateAdmissionPdf_(payload, session) {
  const ref = cleanText_(payload.referenceId);
  if (!ref) return json_({ status: 'error', message: 'ReferenceID is required.' });
  const result = regenerateAdmissionPdfByRef_(ref, session.email);
  return json_(result);
}

/** Resends an existing admission email notification with PDF attached. */
function handleResendAdmissionEmail_(payload, session) {
  const ref = cleanText_(payload.referenceId);
  if (!ref) return json_({ status: 'error', message: 'ReferenceID is required.' });
  const rowObj = readRows_('Admissions').find(a => String(a.ReferenceID).trim() === ref);
  if (!rowObj) return json_({ status: 'error', message: 'Admission not found: ' + ref });

  let pdfBlob = null;
  if (rowObj.PDFFileID) {
    try { pdfBlob = DriveApp.getFileById(rowObj.PDFFileID).getBlob(); } catch (_) {}
  }
  const attsMeta = parseAttachmentLines_(rowObj.AttachmentsLinks);
  const p = rowToAdmissionPayload_(rowObj);
  const emailRes = sendAdmissionEmails_(p, ref, rowObj.Timestamp || formatDateTime_(new Date()), rowObj.PhotoLink, rowObj.PDFLink, attsMeta, pdfBlob, '');
  auditLog_(session.email, 'RESEND_ADMISSION_EMAIL', ref + ' | ' + emailRes.statusText);
  return json_({ status: emailRes.sent ? 'success' : 'error', message: emailRes.statusText, emailStatus: emailRes.statusText });
}

function regenerateAdmissionPdfByRef_(ref, actor) {
  const props = PropertiesService.getScriptProperties();
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Admissions', SCHEMAS.Admissions);
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const rCol = headers.indexOf('ReferenceID');
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][rCol]).trim() !== ref) continue;
    const rowObj = Object.fromEntries(headers.map((h, idx) => [h, values[i][idx]]));
    let photoDataUri = '';
    if (rowObj.PhotoFileID) {
      try {
        const pf = DriveApp.getFileById(rowObj.PhotoFileID).getBlob();
        photoDataUri = 'data:' + pf.getContentType() + ';base64,' + Utilities.base64Encode(pf.getBytes());
      } catch (_) {}
    }
    const attsMeta = parseAttachmentLines_(rowObj.AttachmentsLinks);
    const p = rowToAdmissionPayload_(rowObj);
    const safeTag = sanitizeFilename_(p.studentName).slice(0, 32) || 'Student';
    const pdfHtml = buildAdmissionPdfHtml_(p, ref, formatDateTime_(rowObj.Timestamp || new Date()), photoDataUri, attsMeta, '');
    const pdfBlob = Utilities.newBlob(pdfHtml, 'text/html', 'admission.html').getAs(MimeType.PDF);
    pdfBlob.setName('LBSV_Admission_' + ref + '_' + safeTag + '_Regen.pdf');
    const folder = ensureSubfolder_(props, 'FOLDER_ADMISSION_PDFS', '01_Admissions_PDFs');
    const file = folder.createFile(pdfBlob);

    const pdfUrlCol = headers.indexOf('PDFLink');
    const pdfIdCol = headers.indexOf('PDFFileID');
    if (pdfUrlCol >= 0) sheet.getRange(i + 1, pdfUrlCol + 1).setValue(file.getUrl());
    if (pdfIdCol >= 0) sheet.getRange(i + 1, pdfIdCol + 1).setValue(file.getId());
    auditLog_(actor, 'REGENERATE_PDF', ref);
    return { status: 'success', referenceId: ref, pdfUrl: file.getUrl() };
  }
  return { status: 'error', message: 'Admission record not found: ' + ref };
}

/* =====================================================================
 * SECTION 11 : CMS CONTENT MANAGERS (UPDATES, NOTICES, VIDEOS, GALLERY)
 * ===================================================================== */

function handleSaveUpdate_(p, session) {
  const text = cleanText_(p.text);
  if (!text) return json_({ status: 'error', message: 'Update text is required.' });
  const priority = cleanText_(p.priority) || 'Normal';
  const published = isActiveFlag_(p.published) ? 'YES' : 'NO';
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Updates', SCHEMAS.Updates);
  const id = cleanText_(p.id) || generateRef_('UPD');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === id) {
      sheet.getRange(i + 1, 1, 1, 6).setValues([[id, safeCell_(text), priority, published, new Date(), session.email]]);
      clearPublicCache();
      auditLog_(session.email, 'UPDATE_EDIT', id);
      return json_({ status: 'success', id: id });
    }
  }
  sheet.appendRow([id, safeCell_(text), priority, published, new Date(), session.email]);
  clearPublicCache();
  auditLog_(session.email, 'UPDATE_ADD', id);
  return json_({ status: 'success', id: id });
}

function handleSaveNotice_(p, session) {
  const text = cleanText_(p.text);
  if (!text) return json_({ status: 'error', message: 'Notice text is required.' });
  const date = cleanText_(p.date) || formatDateOnly_(new Date());
  const category = cleanText_(p.category) || 'General';
  const published = isActiveFlag_(p.published) ? 'YES' : 'NO';
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Notices', SCHEMAS.Notices);
  const id = cleanText_(p.id) || generateRef_('NTC');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === id) {
      sheet.getRange(i + 1, 1, 1, 7).setValues([[id, date, safeCell_(category), safeCell_(text), published, new Date(), session.email]]);
      clearPublicCache();
      auditLog_(session.email, 'NOTICE_EDIT', id);
      return json_({ status: 'success', id: id });
    }
  }
  sheet.appendRow([id, date, safeCell_(category), safeCell_(text), published, new Date(), session.email]);
  clearPublicCache();
  auditLog_(session.email, 'NOTICE_ADD', id);
  return json_({ status: 'success', id: id });
}

function handleSaveVideo_(p, session) {
  const ytId = extractYouTubeId_(p.youtubeUrl || p.youtubeId);
  const title = cleanText_(p.title);
  if (!ytId) return json_({ status: 'error', message: 'Please paste a valid YouTube link or 11-character Video ID.' });
  if (!title) return json_({ status: 'error', message: 'Video title is required.' });
  const category = cleanText_(p.category) || 'Campus';
  const published = isActiveFlag_(p.published) ? 'YES' : 'NO';
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Videos', SCHEMAS.Videos);
  const id = cleanText_(p.id) || generateRef_('VID');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === id) {
      sheet.getRange(i + 1, 1, 1, 7).setValues([[id, ytId, safeCell_(title), safeCell_(category), published, new Date(), session.email]]);
      clearPublicCache();
      auditLog_(session.email, 'VIDEO_EDIT', id + ' (' + ytId + ')');
      return json_({ status: 'success', id: id, youtubeId: ytId });
    }
  }
  sheet.appendRow([id, ytId, safeCell_(title), safeCell_(category), published, new Date(), session.email]);
  clearPublicCache();
  auditLog_(session.email, 'VIDEO_ADD', id + ' (' + ytId + ')');
  return json_({ status: 'success', id: id, youtubeId: ytId });
}

function handleSaveGallery_(p, session) {
  const title = cleanText_(p.title);
  if (!title) return json_({ status: 'error', message: 'Photo title is required.' });
  const caption = cleanText_(p.caption);
  const catLower = String(p.category || '').trim().toLowerCase();
  const category = CONFIG.GALLERY_CATEGORIES.indexOf(catLower) >= 0 ? catLower : 'campus';
  const published = isActiveFlag_(p.published) ? 'YES' : 'NO';
  let imageUrl = cleanText_(p.imageUrl);
  let driveFileId = cleanText_(p.driveFileId);

  if (p.imageFile && p.imageFile.data) {
    const props = PropertiesService.getScriptProperties();
    const folder = ensureSubfolder_(props, 'FOLDER_GALLERY_IMAGES', '05_Gallery_Images');
    const blob = decodeUploadedFile_(
      p.imageFile,
      ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
      CONFIG.MAX_GALLERY_BYTES,
      'Gallery photo'
    );
    blob.setName('Gallery_' + sanitizeFilename_(title).slice(0, 32) + '.' + mimeToExt_(blob.getContentType()));
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    driveFileId = file.getId();
    imageUrl = 'https://drive.google.com/thumbnail?id=' + driveFileId + '&sz=w1200';
  }

  if (!imageUrl) {
    return json_({ status: 'error', message: 'Please upload an image file or provide an image URL.' });
  }

  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Gallery', SCHEMAS.Gallery);
  const id = cleanText_(p.id) || generateRef_('IMG');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === id) {
      const keepUrl = imageUrl || String(values[i][4]);
      const keepFileId = driveFileId || String(values[i][5]);
      sheet.getRange(i + 1, 1, 1, 9).setValues([[id, safeCell_(title), safeCell_(caption), category, keepUrl, keepFileId, published, new Date(), session.email]]);
      clearPublicCache();
      auditLog_(session.email, 'GALLERY_EDIT', id + ' — ' + title);
      return json_({ status: 'success', id: id, imageUrl: keepUrl });
    }
  }
  sheet.appendRow([id, safeCell_(title), safeCell_(caption), category, imageUrl, driveFileId, published, new Date(), session.email]);
  clearPublicCache();
  auditLog_(session.email, 'GALLERY_ADD', id + ' — ' + title);
  return json_({ status: 'success', id: id, imageUrl: imageUrl });
}

function handleDeleteGallery_(id, session) {
  const target = cleanText_(id);
  if (!target) return json_({ status: 'error', message: 'Image ID required.' });
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Gallery', SCHEMAS.Gallery);
  const values = sheet.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    if (String(values[i][0]).trim() === target) {
      const fileId = String(values[i][5] || '').trim();
      if (fileId) {
        try { DriveApp.getFileById(fileId).setTrashed(true); } catch (_) {}
      }
      sheet.deleteRow(i + 1);
      clearPublicCache();
      auditLog_(session.email, 'DELETE_GALLERY', target);
      return json_({ status: 'success' });
    }
  }
  return json_({ status: 'error', message: 'Image not found.' });
}

function handleDeleteById_(sheetName, id, session, flushCache) {
  const target = cleanText_(id);
  if (!target) return json_({ status: 'error', message: 'ID required.' });
  const sheet = schoolSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) return json_({ status: 'error', message: 'Sheet not found: ' + sheetName });
  const values = sheet.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    if (String(values[i][0]).trim() === target) {
      sheet.deleteRow(i + 1);
      if (flushCache) clearPublicCache();
      auditLog_(session.email, 'DELETE_' + sheetName.toUpperCase(), target);
      return json_({ status: 'success' });
    }
  }
  return json_({ status: 'error', message: 'Item not found.' });
}

/* =====================================================================
 * SECTION 12 : ACADEMIC MANAGERS (E-LIBRARY & EXAM RESULTS)
 * ===================================================================== */

function handleSaveLibrary_(p, session) {
  if (!p.institution || !p.className || !p.subject || !p.chapterTitle || !p.link) {
    return json_({ status: 'error', message: 'Please complete all E-Library resource fields.' });
  }
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Library', SCHEMAS.Library);
  const id = cleanText_(p.id) || generateRef_('LIB');
  const published = isActiveFlag_(p.published) ? 'YES' : 'NO';
  sheet.appendRow([
    id, safeCell_(p.institution), safeCell_(p.className), safeCell_(p.subject),
    safeCell_(p.category || 'Notes'), safeCell_(p.chapterTitle), cleanText_(p.link), published
  ]);
  clearPublicCache();
  auditLog_(session.email, 'LIBRARY_ADD', id + ' — ' + p.chapterTitle);
  return json_({ status: 'success', id: id });
}

function handleSaveResult_(p, session) {
  if (!p.institution || !p.course || !p.term || !p.seatNo || !p.motherName || !p.studentName) {
    return json_({ status: 'error', message: 'Please complete all required student result fields.' });
  }
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Results', SCHEMAS.Results);
  const published = isActiveFlag_(p.published) ? 'YES' : 'NO';
  const subjJson = typeof p.subjectsJson === 'string' ? p.subjectsJson : JSON.stringify(p.subjects || []);
  sheet.appendRow([
    safeCell_(p.institution), safeCell_(p.course), safeCell_(p.term),
    safeCell_(p.seatNo), safeCell_(p.motherName), safeCell_(p.studentName),
    safeCell_(p.totalMarks), safeCell_(p.percentage), safeCell_(p.grade),
    subjJson, published
  ]);
  auditLog_(session.email, 'RESULT_ADD', p.seatNo + ' — ' + p.studentName);
  return json_({ status: 'success' });
}

function handleDeleteResult_(p, session) {
  const seatNo = norm_(p.seatNo);
  const term = norm_(p.term);
  if (!seatNo) return json_({ status: 'error', message: 'SeatNo is required.' });
  const sheet = schoolSpreadsheet_().getSheetByName('Results');
  if (!sheet) return json_({ status: 'error', message: 'Results tab not found.' });
  const values = sheet.getDataRange().getValues();
  const h = headerMap_(values[0]);
  for (let i = values.length - 1; i >= 1; i--) {
    if (norm_(values[i][h.SeatNo]) === seatNo && (!term || norm_(values[i][h.Term]) === term)) {
      sheet.deleteRow(i + 1);
      auditLog_(session.email, 'RESULT_DELETE', seatNo + ' (' + term + ')');
      return json_({ status: 'success' });
    }
  }
  return json_({ status: 'error', message: 'Result not found.' });
}

/* =====================================================================
 * SECTION 13 : USER, ROLE, PASSWORD & SETTINGS MANAGERS
 * ===================================================================== */

function handleSaveUser_(p, session) {
  if (session.role !== 'Admin') {
    return json_({ status: 'error', message: 'Only Admin accounts can manage users.' });
  }
  const email = cleanText_(p.email).toLowerCase();
  const displayName = cleanText_(p.displayName);
  const username = cleanText_(p.username) || email.split('@')[0];
  if (!email || !displayName) {
    return json_({ status: 'error', message: 'Display Name and Email are required.' });
  }
  const role = CONFIG.USER_ROLES.indexOf(p.role) >= 0 ? p.role : 'Editor';
  const active = isActiveFlag_(p.active) ? 'YES' : 'NO';
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Users', SCHEMAS.Users);
  const values = sheet.getDataRange().getValues();
  const col = headerMap_(values[0]);

  for (let i = 1; i < values.length; i++) {
    const existingEmail = String(values[i][col.Email] || '').trim().toLowerCase();
    const existingUser = String(values[i][col.Username] || '').trim().toLowerCase();
    if (existingEmail === email || existingUser === username.toLowerCase()) {
      sheet.getRange(i + 1, col.Username + 1).setValue(username);
      sheet.getRange(i + 1, col.DisplayName + 1).setValue(displayName);
      sheet.getRange(i + 1, col.Email + 1).setValue(email);
      sheet.getRange(i + 1, col.Role + 1).setValue(role);
      sheet.getRange(i + 1, col.Active + 1).setValue(active);
      if (p.password && String(p.password).length >= CONFIG.MIN_PASSWORD_LENGTH) {
        sheet.getRange(i + 1, col.PasswordHash + 1).setValue(hashPassword_(String(p.password)));
      }
      auditLog_(session.email, 'USER_UPDATE', email + ' (' + role + ', Active:' + active + ')');
      return json_({ status: 'success', updated: true });
    }
  }

  if (!p.password || String(p.password).length < CONFIG.MIN_PASSWORD_LENGTH) {
    return json_({ status: 'error', message: 'Password (minimum ' + CONFIG.MIN_PASSWORD_LENGTH + ' characters) is required for new users.' });
  }
  sheet.appendRow([username, displayName, email, role, hashPassword_(String(p.password)), active, '']);
  auditLog_(session.email, 'USER_CREATE', email + ' (' + role + ')');
  return json_({ status: 'success', created: true });
}

function handleDeleteUser_(p, session) {
  if (session.role !== 'Admin') {
    return json_({ status: 'error', message: 'Only Admin accounts can delete users.' });
  }
  const target = cleanText_(p.email || p.username).toLowerCase();
  if (!target) return json_({ status: 'error', message: 'Email or username required.' });
  if (target === String(session.email).toLowerCase() || target === String(session.username).toLowerCase()) {
    return json_({ status: 'error', message: 'You cannot delete your own currently signed-in account.' });
  }
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Users', SCHEMAS.Users);
  const values = sheet.getDataRange().getValues();
  const col = headerMap_(values[0]);
  for (let i = values.length - 1; i >= 1; i--) {
    const e = String(values[i][col.Email] || '').trim().toLowerCase();
    const u = String(values[i][col.Username] || '').trim().toLowerCase();
    if (e === target || u === target) {
      sheet.deleteRow(i + 1);
      auditLog_(session.email, 'USER_DELETE', target);
      return json_({ status: 'success' });
    }
  }
  return json_({ status: 'error', message: 'User not found.' });
}

function handleChangePassword_(p, session) {
  const newPw = String(p.newPassword || '');
  const curPw = String(p.currentPassword || '');
  if (newPw.length < 8) {
    return json_({ status: 'error', message: 'New password must be at least 8 characters.' });
  }
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Users', SCHEMAS.Users);
  const values = sheet.getDataRange().getValues();
  const col = headerMap_(values[0]);
  for (let i = 1; i < values.length; i++) {
    const e = String(values[i][col.Email] || '').trim().toLowerCase();
    const u = String(values[i][col.Username] || '').trim().toLowerCase();
    if (e === String(session.email).toLowerCase() || u === String(session.username).toLowerCase()) {
      const check = verifyOrUpgradePassword_(curPw, String(values[i][col.PasswordHash] || ''));
      if (!check.ok) {
        return json_({ status: 'error', message: 'Current password is incorrect.' });
      }
      sheet.getRange(i + 1, col.PasswordHash + 1).setValue(hashPassword_(newPw));
      auditLog_(session.email, 'PASSWORD_CHANGE', 'Admin changed own password.');
      return json_({ status: 'success' });
    }
  }
  return json_({ status: 'error', message: 'Account not found.' });
}

function handleSaveSettings_(p, session) {
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Settings', SCHEMAS.Settings);
  const updates = p.settings || {};
  const values = sheet.getDataRange().getValues();
  Object.keys(updates).forEach(key => {
    const cleanKey = cleanText_(key);
    const val = safeCell_(updates[key]);
    let found = false;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]).trim() === cleanKey) {
        sheet.getRange(i + 1, 2).setValue(val);
        sheet.getRange(i + 1, 4).setValue(new Date());
        found = true;
        break;
      }
    }
    if (!found && cleanKey) {
      sheet.appendRow([cleanKey, val, '', new Date()]);
    }
  });
  clearPublicCache();
  auditLog_(session.email, 'SETTINGS_UPDATE', Object.keys(updates).join(', '));
  return json_({ status: 'success' });
}

/**
 * Run directly from Apps Script Editor to set/reset any user's password safely.
 * Example: setAdminPassword('admin@lbsvshivani.com', 'MyStrongPass@2026')
 */
function setAdminPassword(emailOrUsername, newPassword) {
  const target = cleanText_(emailOrUsername).toLowerCase();
  const pw = String(newPassword || '');
  if (!target || pw.length < CONFIG.MIN_PASSWORD_LENGTH) {
    throw new Error('Provide a valid email/username and a password of at least ' + CONFIG.MIN_PASSWORD_LENGTH + ' characters.');
  }
  const sheet = ensureSheet_(schoolSpreadsheet_(), 'Users', SCHEMAS.Users);
  const values = sheet.getDataRange().getValues();
  const col = headerMap_(values[0]);

  for (let i = 1; i < values.length; i++) {
    const e = String(values[i][col.Email] || '').trim().toLowerCase();
    const u = String(values[i][col.Username] || '').trim().toLowerCase();
    if (e === target || u === target) {
      sheet.getRange(i + 1, col.PasswordHash + 1).setValue(hashPassword_(pw));
      sheet.getRange(i + 1, col.Active + 1).setValue('YES');
      auditLog_('AppsScriptEditor', 'PASSWORD_RESET', 'Reset password for ' + (e || u));
      const msg = 'SUCCESS: Password updated & hashed for ' + (e || u) + ' (Active: YES).';
      Logger.log(msg);
      return msg;
    }
  }
  throw new Error('User not found in Users tab: ' + emailOrUsername);
}

/* =====================================================================
 * SECTION 14 : PRINT-READY A4 PDF GENERATORS (FIXED PASSPORT PHOTO BOX)
 * ===================================================================== */

/**
 * Builds a print-ready A4 Admission Form PDF using classic HTML tables so
 * Google Apps Script's HTML-to-PDF renderer locks the student passport photo
 * cleanly inside an exact fixed-size top-right box (110 × 138 px).
 */
function buildAdmissionPdfHtml_(p, ref, submittedAt, photoDataUri, attsMeta, photoNote) {
  const photoInner = photoDataUri
    ? '<img src="' + photoDataUri + '" width="110" height="138" alt="Student Photo" ' +
      'style="width:110px;height:138px;max-width:110px;max-height:138px;display:block;margin:0 auto;border:0;object-fit:cover;object-position:center top;" />'
    : '<table width="110" height="138" cellpadding="0" cellspacing="0" border="0" style="width:110px;height:138px;background:#f8fafc;">' +
      '<tr><td align="center" valign="middle" style="font-size:9px;color:#64748b;font-weight:bold;line-height:1.4;padding:6px;">' +
      'AFFIX<br/>PASSPORT<br/>SIZE PHOTO<br/><span style="font-weight:normal;font-size:8px;">(35 × 45 mm)</span>' +
      '</td></tr></table>';

  const docRows = (attsMeta && attsMeta.length)
    ? attsMeta.map((a, idx) =>
        '<tr>' +
        '<td style="width:32px;text-align:center;font-weight:bold;color:#0b4f9c;">' + (idx + 1) + '</td>' +
        '<td><strong>' + esc_(a.label) + '</strong></td>' +
        '<td>' + esc_(a.name) + '</td>' +
        '<td style="width:92px;text-align:center;color:#166534;font-weight:bold;">Uploaded</td>' +
        '</tr>'
      ).join('')
    : '<tr><td colspan="4" style="color:#475569;text-align:center;padding:8px;">' +
      'No optional supporting documents uploaded online. Please submit originals &amp; 2 sets of attested photocopies at the school office.' +
      '</td></tr>';

  return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">' +
    '<title>LBSV Admission Application - ' + esc_(ref) + '</title>' +
    '<style>' +
    '@page { size: A4; margin: 10mm 11mm; }' +
    'body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 10.5px; line-height: 1.4; background: #ffffff; }' +
    'table { border-collapse: collapse; width: 100%; }' +
    '.masthead { background: #0b4f9c; color: #ffffff; padding: 14px 16px; border-bottom: 4px solid #e07b16; }' +
    '.masthead h1 { margin: 0; font-size: 15.5px; letter-spacing: 0.3px; color: #ffffff; }' +
    '.masthead .mr { font-size: 10.5px; color: #fed7aa; margin-top: 2px; }' +
    '.masthead .sub { font-size: 9.2px; color: #e2e8f0; margin-top: 4px; }' +
    '.top-meta-table td { vertical-align: top; }' +
    '.form-banner { font-size: 12.5px; font-weight: bold; color: #0b4f9c; margin: 0 0 6px 0; text-transform: uppercase; letter-spacing: 0.4px; }' +
    '.meta-kv td { border: 1px solid #d9e4f2; padding: 5px 8px; font-size: 10px; }' +
    '.meta-kv td.mk { background: #f6f9fc; font-weight: bold; color: #1e293b; width: 118px; }' +
    '.photo-frame { width: 118px; border: 2px solid #0b4f9c; background: #ffffff; padding: 3px; text-align: center; }' +
    '.photo-cap { font-size: 8.2px; font-weight: bold; color: #0b4f9c; background: #eef4fc; padding: 3px 2px; margin-top: 3px; text-transform: uppercase; letter-spacing: 0.3px; }' +
    '.sec-hdr { font-size: 10.2px; font-weight: bold; color: #0b4f9c; background: #eef4fc; border-left: 4px solid #0b4f9c; border-bottom: 1px solid #d9e4f2; padding: 5px 9px; margin: 10px 0 0 0; text-transform: uppercase; letter-spacing: 0.4px; }' +
    '.info td { border: 1px solid #d9e4f2; padding: 5px 8px; font-size: 10.2px; vertical-align: top; }' +
    '.info td.k { background: #f6f9fc; font-weight: bold; color: #1e293b; width: 20%; }' +
    '.info td.v { width: 30%; color: #0f172a; }' +
    '.decl-box { background: #fff7ed; border: 1px solid #fed7aa; border-left: 4px solid #e07b16; padding: 8px 11px; margin-top: 10px; font-size: 9.5px; line-height: 1.45; color: #1e293b; }' +
    '.office-box { background: #f6f9fc; border: 1px solid #cbd5e1; margin-top: 9px; }' +
    '.office-box th { background: #e2e8f0; color: #0f172a; font-size: 9px; text-transform: uppercase; padding: 4px 8px; text-align: left; border-bottom: 1px solid #cbd5e1; }' +
    '.office-box td { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 9.2px; height: 22px; width: 25%; vertical-align: top; color: #475569; }' +
    '.sig-table { margin-top: 26px; }' +
    '.sig-table td { width: 33.33%; text-align: center; padding: 0 12px; vertical-align: bottom; }' +
    '.sig-line { border-top: 1px solid #475569; padding-top: 4px; font-size: 9.3px; font-weight: bold; color: #1e293b; }' +
    '.footer { margin-top: 10px; padding-top: 6px; border-top: 1px solid #d9e4f2; text-align: center; font-size: 8.6px; color: #64748b; }' +
    '</style></head><body>' +

    // 1. Official School Letterhead
    '<div class="masthead">' +
    '<h1>' + esc_(CONFIG.SCHOOL_NAME.toUpperCase()) + ', SHIVANI RASULAPUR</h1>' +
    '<div class="mr">' + esc_(CONFIG.SOCIETY_NAME_MR) + ' &bull; ' + esc_(CONFIG.SCHOOL_NAME_MR) + '</div>' +
    '<div class="sub">' + esc_(CONFIG.SOCIETY_NAME) + ' &bull; Est. ' + CONFIG.EST_YEAR + ' (' + esc_(CONFIG.EST_TEXT_MR) + ') &bull; UDISE+: ' + CONFIG.UDISE + ' | SSC Index: ' + CONFIG.SSC_INDEX + ' | HSC Index: ' + CONFIG.HSC_INDEX + '</div>' +
    '</div>' +

    // 2. Application Metadata (Left) + Exact Fixed-Size Passport Photo Box (Right)
    '<table class="top-meta-table" style="margin-top:10px;"><tr>' +
    '<td style="padding-right:12px;">' +
    '<div class="form-banner">Online Admission Application Form (' + esc_(getActiveSession_()) + ')</div>' +
    '<table class="meta-kv">' +
    '<tr><td class="mk">Reference ID</td><td><strong style="color:#0b4f9c;font-size:10.8px;">' + esc_(ref) + '</strong></td></tr>' +
    '<tr><td class="mk">Submission Date</td><td>' + esc_(submittedAt) + '</td></tr>' +
    '<tr><td class="mk">Department / Stream</td><td><strong>' + esc_(p.department) + '</strong></td></tr>' +
    '<tr><td class="mk">Standard / Medium</td><td><strong>' + esc_(p.admissionClass) + '</strong></td></tr>' +
    '<tr><td class="mk">Hostel Enquiry</td><td>' + esc_(p.hostelRequired || 'No') + '</td></tr>' +
    '</table>' +
    (photoNote ? '<div style="font-size:8.5px;color:#b45309;margin-top:4px;">' + esc_(photoNote) + '</div>' : '') +
    '</td>' +
    '<td style="width:128px;" align="right">' +
    '<div class="photo-frame">' + photoInner + '<div class="photo-cap">Student Photo</div></div>' +
    '</td>' +
    '</tr></table>' +

    // 3. Section 1 — Student Personal Details (with First, Middle, Last Name)
    '<div class="sec-hdr">1. Student Personal Details</div>' +
    '<table class="info">' +
    '<tr><td class="k">First Name</td><td class="v"><strong>' + esc_(p.firstName || '—') + '</strong></td><td class="k">Middle Name</td><td class="v">' + esc_(p.middleName || '—') + '</td></tr>' +
    '<tr><td class="k">Last Name / Surname</td><td class="v"><strong>' + esc_(p.lastName || '—') + '</strong></td><td class="k">Full Name</td><td class="v"><strong>' + esc_(p.studentName) + '</strong></td></tr>' +
    '<tr><td class="k">Date of Birth</td><td class="v">' + esc_(p.dob) + '</td><td class="k">Gender</td><td class="v">' + esc_(p.gender || '—') + '</td></tr>' +
    '<tr><td class="k">Category / Caste</td><td class="v">' + esc_(p.category || '—') + '</td><td class="k">Blood Group</td><td class="v">' + esc_(p.bloodGroup || '—') + '</td></tr>' +
    '<tr><td class="k">Mother’s First Name</td><td class="v" colspan="3">' + esc_(p.motherName || '—') + '</td></tr>' +
    '</table>' +

    // 4. Section 2 — Parent / Guardian & Contact Details
    '<div class="sec-hdr">2. Parent / Guardian &amp; Contact Details</div>' +
    '<table class="info">' +
    '<tr><td class="k">Parent / Guardian</td><td class="v">' + esc_(p.parentName) + '</td><td class="k">Primary Mobile</td><td class="v"><strong>' + esc_(p.phoneNo) + '</strong></td></tr>' +
    '<tr><td class="k">Alternate Mobile</td><td class="v">' + esc_(p.altPhone || '—') + '</td><td class="k">Email Address</td><td class="v">' + esc_(p.emailId || '—') + '</td></tr>' +
    '<tr><td class="k">Residential Address</td><td colspan="3">' + esc_(p.address) + '</td></tr>' +
    '</table>' +

    // 5. Section 3 — Previous Academic Background
    '<div class="sec-hdr">3. Previous Academic Details</div>' +
    '<table class="info">' +
    '<tr><td class="k">Previous School / College</td><td class="v">' + esc_(p.prevSchool || '—') + '</td><td class="k">Marks / Grade</td><td class="v"><strong>' + esc_(p.marks || '—') + '</strong></td></tr>' +
    '</table>' +

    // 6. Section 4 — Uploaded Supporting Documents
    '<div class="sec-hdr">4. Supporting Documents (Online Upload Status)</div>' +
    '<table class="info">' +
    '<tr style="background:#f6f9fc;font-weight:bold;"><td style="width:32px;text-align:center;">#</td><td>Document Type</td><td>Stored Filename</td><td style="width:92px;text-align:center;">Status</td></tr>' +
    docRows +
    '</table>' +

    // 7. Declaration
    '<div class="decl-box">' +
    '<strong>Declaration by Student &amp; Parent / Guardian:</strong> I hereby declare that all information furnished in this application is true, complete, and correct to the best of my knowledge and belief. I understand that admission is provisional and subject to verification of original documents (Aadhaar, Marksheet, School Leaving Certificate/TC, Caste Certificate if applicable, AAPAR/ABC ID) and adherence to school discipline &amp; policies.' +
    '</div>' +

    // 8. For Office Use Only Box
    '<table class="office-box">' +
    '<tr><th colspan="4">For School Office Use Only</th></tr>' +
    '<tr><td><strong>G.R. / Reg. No.:</strong><br/>&nbsp;</td><td><strong>Admitted Class:</strong><br/>&nbsp;</td><td><strong>Fee Receipt / Date:</strong><br/>&nbsp;</td><td><strong>Verified By:</strong><br/>&nbsp;</td></tr>' +
    '</table>' +

    // 9. Signature Row
    '<table class="sig-table"><tr>' +
    '<td><div class="sig-line">Student Signature</div></td>' +
    '<td><div class="sig-line">Parent / Guardian Signature</div></td>' +
    '<td><div class="sig-line">Principal / Office Seal</div></td>' +
    '</tr></table>' +

    // 10. Footer
    '<div class="footer">' +
    esc_(CONFIG.ADDRESS) + ' &bull; Phone: ' + esc_(CONFIG.SCHOOL_PHONE) + ' &bull; Email: ' + esc_(CONFIG.SCHOOL_EMAIL) + ' &bull; Web: ' + esc_(CONFIG.WEBSITE) +
    '<br/>Computer-generated official admission record &bull; Ref: ' + esc_(ref) +
    '</div>' +
    '</body></html>';
}

function buildEnquiryPdfHtml_(p, ref, submittedAt) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' +
    '@page { size: A4; margin: 14mm; }' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:0;padding:0;font-size:11.5px;line-height:1.5;}' +
    '.hdr{background:#0b4f9c;color:#fff;padding:16px 20px;border-bottom:4px solid #e07b16;}' +
    '.hdr h1{margin:0;font-size:16px;} .hdr p{margin:4px 0 0;color:#fed7aa;font-size:10px;}' +
    'table{width:100%;border-collapse:collapse;margin-top:16px;}' +
    'td{border:1px solid #d9e4f2;padding:8px 12px;} td.k{width:28%;background:#f6f9fc;font-weight:bold;color:#1e293b;}' +
    '.msg{background:#f6f9fc;border:1px solid #d9e4f2;border-left:4px solid #0b4f9c;padding:14px 16px;margin-top:16px;white-space:pre-wrap;font-size:11.5px;line-height:1.6;}' +
    '.ftr{margin-top:26px;border-top:1px solid #d9e4f2;padding-top:8px;text-align:center;font-size:9px;color:#64748b;}' +
    '</style></head><body>' +
    '<div class="hdr"><h1>' + esc_(CONFIG.SCHOOL_NAME.toUpperCase()) + '</h1>' +
    '<p>' + esc_(CONFIG.SOCIETY_NAME) + ' &bull; Est. ' + CONFIG.EST_YEAR + ' &bull; Contact Enquiry Record &bull; UDISE+: ' + CONFIG.UDISE + '</p></div>' +
    '<table>' +
    '<tr><td class="k">Reference ID</td><td><strong style="color:#0b4f9c;">' + esc_(ref) + '</strong></td></tr>' +
    '<tr><td class="k">Submitted On</td><td>' + esc_(submittedAt) + '</td></tr>' +
    '<tr><td class="k">Full Name</td><td><strong>' + esc_(p.fullName) + '</strong></td></tr>' +
    '<tr><td class="k">Phone Number</td><td>' + esc_(p.phoneNo) + '</td></tr>' +
    '<tr><td class="k">Email Address</td><td>' + esc_(p.emailAdd || '—') + '</td></tr>' +
    '<tr><td class="k">Department</td><td>' + esc_(p.department || '—') + '</td></tr>' +
    '<tr><td class="k">Subject</td><td><strong>' + esc_(p.subject || 'General Enquiry') + '</strong></td></tr>' +
    '</table>' +
    '<div class="msg"><strong>Message:</strong><br/><br/>' + esc_(p.message) + '</div>' +
    '<div class="ftr">' + esc_(CONFIG.ADDRESS) + ' &bull; ' + esc_(CONFIG.SCHOOL_PHONE) + ' &bull; ' + esc_(CONFIG.SCHOOL_EMAIL) + '</div>' +
    '</body></html>';
}

function buildDocRequestPdfHtml_(p, ref, submittedAt) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' +
    '@page { size: A4; margin: 14mm; }' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:11.5px;line-height:1.5;}' +
    '.hdr{background:#0b4f9c;color:#fff;padding:16px 20px;border-bottom:4px solid #e07b16;}' +
    'table{width:100%;border-collapse:collapse;margin-top:16px;}' +
    'td{border:1px solid #d9e4f2;padding:8px 12px;} td.k{width:30%;background:#f6f9fc;font-weight:bold;}' +
    '</style></head><body>' +
    '<div class="hdr"><h1 style="margin:0;font-size:16px;">' + esc_(CONFIG.SCHOOL_NAME.toUpperCase()) + '</h1>' +
    '<p style="margin:3px 0 0;color:#fed7aa;font-size:10px;">Manual Document Request &bull; Est. ' + CONFIG.EST_YEAR + ' &bull; UDISE+: ' + CONFIG.UDISE + '</p></div>' +
    '<table>' +
    '<tr><td class="k">Reference ID</td><td><strong>' + esc_(ref) + '</strong></td></tr>' +
    '<tr><td class="k">Date</td><td>' + esc_(submittedAt) + '</td></tr>' +
    '<tr><td class="k">Student Name</td><td>' + esc_(p.studentName) + '</td></tr>' +
    '<tr><td class="k">GR / PEN No.</td><td>' + esc_(p.grNo || '—') + '</td></tr>' +
    '<tr><td class="k">Institution / Course</td><td>' + esc_(p.institution) + ' — ' + esc_(p.course) + '</td></tr>' +
    '<tr><td class="k">Requested Document</td><td><strong>' + esc_(p.docType) + '</strong></td></tr>' +
    '<tr><td class="k">Student / Parent Mobile</td><td>' + esc_(p.studentMobile) + ' / ' + esc_(p.parentMobile) + '</td></tr>' +
    '<tr><td class="k">Purpose</td><td>' + esc_(p.purpose || '—') + '</td></tr>' +
    '</table></body></html>';
}

/* =====================================================================
 * SECTION 15 : HTML EMAIL NOTIFICATIONS (ADMIN ALERTS + APPLICANT ACK)
 * ===================================================================== */

function sendAdmissionEmails_(p, ref, submittedAt, photoUrl, pdfUrl, attsMeta, pdfBlob, pdfError) {
  const recipients = getNotificationRecipients_();
  let statusText = 'Sent to ' + recipients;
  let sent = true;

  try {
    const adminMail = {
      to: recipients,
      subject: 'New Admission Application: ' + p.studentName + ' [' + ref + ']',
      htmlBody: buildAdmissionEmailHtml_(p, ref, submittedAt, photoUrl, pdfUrl, attsMeta, pdfError),
      name: CONFIG.SCHOOL_NAME + ' Portal'
    };
    if (isValidEmail_(p.emailId)) adminMail.replyTo = String(p.emailId).trim();
    if (pdfBlob) adminMail.attachments = [pdfBlob];
    MailApp.sendEmail(adminMail);

    // Optional confirmation email + PDF copy to applicant/parent
    if (shouldSendApplicantAck_() && isValidEmail_(p.emailId)) {
      const ackMail = {
        to: String(p.emailId).trim(),
        subject: 'Admission Application Received — ' + ref + ' | LBSV Shivani Rasulapur',
        htmlBody: buildApplicantAckHtml_(
          p.studentName,
          'Admission Application (' + p.department + ' — ' + p.admissionClass + ')',
          ref,
          submittedAt,
          'Please carry your Reference ID along with original documents when visiting the school office.'
        ),
        name: CONFIG.SCHOOL_NAME
      };
      if (pdfBlob) ackMail.attachments = [pdfBlob];
      MailApp.sendEmail(ackMail);
      statusText += ' (+ Applicant copy)';
    }
  } catch (mailErr) {
    sent = false;
    statusText = 'Email Error: ' + String(mailErr.message || mailErr).slice(0, 160);
    Logger.log('sendAdmissionEmails_ error: ' + statusText);
  }
  return { sent: sent, statusText: statusText };
}

function buildAdmissionEmailHtml_(p, ref, submittedAt, photoUrl, pdfUrl, atts, pdfError) {
  const attHtml = (atts && atts.length)
    ? atts.map(a => '<li style="margin-bottom:4px;"><a href="' + esc_(a.url) + '" style="color:#0b4f9c;font-weight:bold;">' + esc_(a.label) + '</a>' + (a.size ? ' <span style="color:#64748b;font-size:12px;">(' + esc_(a.size) + ')</span>' : '') + '</li>').join('')
    : '<li style="color:#64748b;">No optional documents uploaded online.</li>';

  return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:650px;margin:0 auto;border:1px solid #d9e4f2;border-radius:8px;overflow:hidden;">' +
    '<div style="background:#0b4f9c;color:#fff;padding:18px 22px;border-bottom:4px solid #e07b16;">' +
    '<h2 style="margin:0;font-size:19px;">New Admission Application Received</h2>' +
    '<p style="margin:4px 0 0;color:#fed7aa;font-size:12px;">' + esc_(ref) + ' &bull; ' + esc_(submittedAt) + ' &bull; ' + esc_(CONFIG.SCHOOL_NAME) + '</p>' +
    '</div>' +
    '<div style="padding:20px 22px;font-size:13.8px;line-height:1.6;color:#0f172a;background:#fff;">' +
    '<table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13.2px;">' +
    '<tr><td style="padding:6px 10px;border:1px solid #e2e8f0;background:#f6f9fc;font-weight:bold;width:36%;">Full Student Name</td><td style="padding:6px 10px;border:1px solid #e2e8f0;"><strong>' + esc_(p.studentName) + '</strong></td></tr>' +
    '<tr><td style="padding:6px 10px;border:1px solid #e2e8f0;background:#f6f9fc;font-weight:bold;">First / Middle / Last</td><td style="padding:6px 10px;border:1px solid #e2e8f0;">' + esc_(p.firstName || '—') + ' / ' + esc_(p.middleName || '—') + ' / ' + esc_(p.lastName || '—') + '</td></tr>' +
    '<tr><td style="padding:6px 10px;border:1px solid #e2e8f0;background:#f6f9fc;font-weight:bold;">Class &amp; Stream</td><td style="padding:6px 10px;border:1px solid #e2e8f0;">' + esc_(p.department) + ' — ' + esc_(p.admissionClass) + '</td></tr>' +
    '<tr><td style="padding:6px 10px;border:1px solid #e2e8f0;background:#f6f9fc;font-weight:bold;">Parent / Guardian</td><td style="padding:6px 10px;border:1px solid #e2e8f0;">' + esc_(p.parentName) + '</td></tr>' +
    '<tr><td style="padding:6px 10px;border:1px solid #e2e8f0;background:#f6f9fc;font-weight:bold;">Mobile Number</td><td style="padding:6px 10px;border:1px solid #e2e8f0;"><strong>' + esc_(p.phoneNo) + '</strong>' + (p.altPhone ? ' / ' + esc_(p.altPhone) : '') + '</td></tr>' +
    '<tr><td style="padding:6px 10px;border:1px solid #e2e8f0;background:#f6f9fc;font-weight:bold;">Previous School &amp; Marks</td><td style="padding:6px 10px;border:1px solid #e2e8f0;">' + esc_(p.prevSchool || '—') + ' (' + esc_(p.marks || '—') + ')</td></tr>' +
    '<tr><td style="padding:6px 10px;border:1px solid #e2e8f0;background:#f6f9fc;font-weight:bold;">Hostel Enquiry</td><td style="padding:6px 10px;border:1px solid #e2e8f0;">' + esc_(p.hostelRequired || 'No') + '</td></tr>' +
    '</table>' +
    '<p style="margin:16px 0;">' +
    (pdfUrl ? '<a href="' + esc_(pdfUrl) + '" style="display:inline-block;background:#0b4f9c;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold;margin:0 8px 8px 0;">Open Admission PDF ↗</a>' : '') +
    (photoUrl ? '<a href="' + esc_(photoUrl) + '" style="display:inline-block;background:#e07b16;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold;margin:0 8px 8px 0;">Open Student Photo ↗</a>' : '') +
    '</p>' +
    (pdfError ? '<p style="background:#fef2f2;color:#991b1b;padding:8px 12px;border-radius:6px;font-size:12px;"><strong>PDF Warning:</strong> ' + esc_(pdfError) + '</p>' : '') +
    '<p style="margin:12px 0 4px;"><strong>Uploaded Supporting Documents:</strong></p>' +
    '<ul style="margin:0 0 12px 18px;padding:0;font-size:13px;">' + attHtml + '</ul>' +
    '<p style="font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:10px;margin:14px 0 0;">The formatted Admission Application PDF (with embedded student photograph) is attached to this email and saved safely in your Google Drive folder <strong>01_Admissions_PDFs</strong>.</p>' +
    '</div></div>';
}

function buildEnquiryEmailHtml_(p, ref, submittedAt, pdfUrl) {
  return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #d9e4f2;border-radius:8px;overflow:hidden;">' +
    '<div style="background:#0b4f9c;color:#fff;padding:18px 22px;border-bottom:4px solid #e07b16;">' +
    '<h2 style="margin:0;font-size:18px;">New Contact Form Enquiry</h2>' +
    '<p style="margin:4px 0 0;color:#fed7aa;font-size:12px;">' + esc_(ref) + ' &bull; ' + esc_(submittedAt) + '</p></div>' +
    '<div style="padding:20px 22px;font-size:14px;line-height:1.6;color:#0f172a;background:#fff;">' +
    '<p style="margin:0 0 10px;"><strong>Sender:</strong> ' + esc_(p.fullName) + '<br/>' +
    '<strong>Mobile:</strong> ' + esc_(p.phoneNo) + (p.emailAdd ? ' | <strong>Email:</strong> ' + esc_(p.emailAdd) : '') + '<br/>' +
    '<strong>Department:</strong> ' + esc_(p.department || '—') + '<br/>' +
    '<strong>Subject:</strong> ' + esc_(p.subject || 'General') + '</p>' +
    '<div style="background:#f6f9fc;border:1px solid #d9e4f2;border-left:4px solid #0b4f9c;padding:12px 14px;white-space:pre-wrap;margin:12px 0;">' + esc_(p.message) + '</div>' +
    (pdfUrl ? '<p><a href="' + esc_(pdfUrl) + '" style="display:inline-block;background:#0b4f9c;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold;">Open Enquiry PDF ↗</a></p>' : '') +
    '</div></div>';
}

function buildDocRequestEmailHtml_(p, ref, submittedAt, pdfUrl) {
  return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d9e4f2;border-radius:8px;overflow:hidden;">' +
    '<div style="background:#0b4f9c;color:#fff;padding:16px 20px;border-bottom:4px solid #e07b16;"><h2 style="margin:0;">Manual Document Request</h2><p style="margin:3px 0 0;color:#fed7aa;font-size:12px;">' + esc_(ref) + ' &bull; ' + esc_(submittedAt) + '</p></div>' +
    '<div style="padding:18px 20px;font-size:14px;line-height:1.6;">' +
    '<p><strong>Student:</strong> ' + esc_(p.studentName) + ' (GR/PEN: ' + esc_(p.grNo || '—') + ')<br/>' +
    '<strong>Document:</strong> ' + esc_(p.docType) + ' | ' + esc_(p.course) + '<br/>' +
    '<strong>Mobile:</strong> ' + esc_(p.studentMobile) + ' / ' + esc_(p.parentMobile) + '<br/>' +
    '<strong>Purpose:</strong> ' + esc_(p.purpose || '—') + '</p>' +
    (pdfUrl ? '<p><a href="' + esc_(pdfUrl) + '" style="display:inline-block;background:#0b4f9c;color:#fff;padding:9px 15px;border-radius:6px;text-decoration:none;font-weight:bold;">Open Request PDF ↗</a></p>' : '') +
    '</div></div>';
}

function buildApplicantAckHtml_(name, typeLabel, ref, submittedAt, note) {
  return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d9e4f2;border-radius:8px;overflow:hidden;">' +
    '<div style="background:#0b4f9c;color:#fff;padding:18px 20px;border-bottom:4px solid #e07b16;">' +
    '<h2 style="margin:0;font-size:17px;">' + esc_(CONFIG.SCHOOL_NAME) + '</h2>' +
    '<p style="margin:3px 0 0;color:#fed7aa;font-size:11px;">' + esc_(CONFIG.SOCIETY_NAME) + ' &bull; Est. ' + CONFIG.EST_YEAR + '</p></div>' +
    '<div style="padding:20px;font-size:14px;line-height:1.65;color:#0f172a;background:#fff;">' +
    '<p>Dear <strong>' + esc_(name) + '</strong>,</p>' +
    '<p>Thank you for contacting us. We have received your <strong>' + esc_(typeLabel) + '</strong> on <strong>' + esc_(submittedAt) + '</strong>.</p>' +
    '<div style="background:#f6f9fc;border:1px solid #d9e4f2;border-left:4px solid #0b4f9c;padding:12px 14px;margin:14px 0;"><strong>Reference ID:</strong> ' + esc_(ref) + '</div>' +
    (note ? '<p style="font-size:13px;color:#334155;">' + esc_(note) + '</p>' : '') +
    '<p style="font-size:12.8px;color:#475569;border-top:1px solid #e2e8f0;padding-top:12px;margin-top:16px;">' +
    '<strong>School Office:</strong> ' + esc_(CONFIG.SCHOOL_PHONE) + ' | ' + esc_(CONFIG.SCHOOL_EMAIL) + '<br/>' +
    esc_(CONFIG.ADDRESS) + '</p></div></div>';
}

/* =====================================================================
 * SECTION 16 : BACKUP, EXPORT, DAILY SUMMARY & DIAGNOSTIC TOOLS
 * ===================================================================== */

/** One-click diagnostic report inside Apps Script Editor. */
function testBackendHealth() {
  const ss = schoolSpreadsheet_();
  const report = {
    status: 'ok',
    spreadsheetUrl: ss.getUrl(),
    notificationRecipients: getNotificationRecipients_(),
    remainingDailyEmails: safeMailQuota_(),
    driveFolders: getDriveAndSheetUrls(),
    sheetCounts: {}
  };
  Object.keys(SCHEMAS).forEach(name => {
    const s = ss.getSheetByName(name);
    report.sheetCounts[name] = s ? Math.max(0, s.getLastRow() - 1) : 'MISSING';
  });
  Logger.log(JSON.stringify(report, null, 2));
  return report;
}

/** Lists non-secret metadata for all accounts in the Users tab. */
function listAllUsers() {
  const users = readRows_('Users').map(u => ({
    Username: u.Username,
    Email: u.Email,
    Role: u.Role,
    Active: u.Active,
    PasswordFormat: String(u.PasswordHash || '').indexOf(':') > 0 ? 'Salted SHA-256 (Hashed)' : (u.PasswordHash ? 'Plain-text (Will auto-hash on next login)' : 'EMPTY'),
    LastLogin: u.LastLogin
  }));
  Logger.log(JSON.stringify(users, null, 2));
  return users;
}

/** Generates a sample A4 Admission PDF (with a test photo placeholder) & emails it. */
function testEmailAndPdf() {
  const result = sendTestEmailAndPdf_(getNotificationRecipients_(), 'AppsScriptEditor');
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function sendTestEmailAndPdf_(recipients, actor) {
  const now = formatDateTime_(new Date());
  const ref = 'TEST-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd-HHmm');
  const sample = {
    firstName: 'Sample',
    middleName: 'Test',
    lastName: 'Student',
    studentName: 'Sample Test Student',
    dob: '2010-05-14',
    gender: 'Male',
    category: 'Open',
    bloodGroup: 'O+',
    motherName: 'Parent Name',
    parentName: 'Sample Guardian',
    phoneNo: '9423018596',
    altPhone: '',
    emailId: '',
    prevSchool: 'LBSV Test Verification',
    marks: '88.50%',
    department: 'Higher Secondary Commerce (11th & 12th)',
    admissionClass: '11th Commerce',
    hostelRequired: 'No',
    address: CONFIG.ADDRESS
  };

  const pdfBlob = Utilities.newBlob(
    buildAdmissionPdfHtml_(sample, ref, now, '', [], ''),
    'text/html',
    'test.html'
  ).getAs(MimeType.PDF);
  pdfBlob.setName('LBSV_System_Test_' + ref + '.pdf');

  MailApp.sendEmail({
    to: recipients,
    subject: '[TEST OK] LBSV School Email & PDF Notification Check',
    htmlBody: '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d9e4f2;border-radius:8px;overflow:hidden;">' +
      '<div style="background:#0b4f9c;color:#fff;padding:18px 22px;border-bottom:4px solid #e07b16;"><h2 style="margin:0;">LBSV Email &amp; PDF System Working!</h2></div>' +
      '<div style="padding:20px;font-size:14px;line-height:1.65;">' +
      '<p>Your school portal backend successfully generated an A4 Admission PDF (with fixed-size passport photo frame) and delivered this email alert.</p>' +
      '<p><strong>Triggered By:</strong> ' + esc_(actor) + '<br/><strong>Time:</strong> ' + esc_(now) + '<br/><strong>Remaining Daily Email Quota:</strong> ' + safeMailQuota_() + '</p></div></div>',
    attachments: [pdfBlob],
    name: CONFIG.SCHOOL_NAME + ' Portal'
  });

  auditLog_(actor, 'TEST_EMAIL_PDF', 'Sent test PDF email to ' + recipients);
  return { status: 'success', sentTo: recipients, quotaRemaining: safeMailQuota_() };
}

/** Exports CSV backups of Admissions, Enquiries & Manual Requests into 06_Exports_&_Backups. */
function exportAllDataBackupToDrive_(actor) {
  const props = PropertiesService.getScriptProperties();
  const folder = ensureSubfolder_(props, 'FOLDER_EXPORTS', '06_Exports_&_Backups');
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd_HHmm');
  const tabs = ['Admissions', 'Enquiries', 'Manual Requests', 'Updates', 'Notices', 'Videos', 'Gallery', 'Settings'];
  const created = [];

  tabs.forEach(tabName => {
    const sheet = schoolSpreadsheet_().getSheetByName(tabName);
    if (!sheet || sheet.getLastRow() < 1) return;
    const values = sheet.getDataRange().getDisplayValues();
    const csv = values.map(row => row.map(cell => '"' + String(cell).replace(/"/g, '""') + '"').join(',')).join('\n');
    const name = 'LBSV_' + sanitizeFilename_(tabName) + '_' + stamp + '.csv';
    const file = folder.createFile(Utilities.newBlob(csv, 'text/csv', name));
    created.push({ tab: tabName, file: name, url: file.getUrl() });
  });

  auditLog_(actor || 'System', 'BACKUP_EXPORT', 'Exported ' + created.length + ' CSV files to 06_Exports_&_Backups');
  return { status: 'success', folderUrl: folder.getUrl(), files: created };
}

/** Public wrapper to run backup manually from Apps Script Editor. */
function backupNow() {
  const res = exportAllDataBackupToDrive_('AppsScriptEditor');
  Logger.log(JSON.stringify(res, null, 2));
  return res;
}

/** Installs an optional daily 8:00 AM summary email trigger (run once if desired). */
function installDailySummaryTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'sendDailySummaryEmail') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendDailySummaryEmail').timeBased().everyDays(1).atHour(8).create();
  return 'Daily 8:00 AM summary trigger installed.';
}

function sendDailySummaryEmail() {
  const adm = readRows_('Admissions');
  const enq = readRows_('Enquiries');
  const req = readRows_('Manual Requests');
  const newAdm = adm.filter(a => !a.Status || a.Status === 'New').length;
  const openEnq = enq.filter(e => e.Status !== 'Resolved').length;
  const pendReq = req.filter(r => !r.Status || r.Status === 'Pending').length;
  if (newAdm === 0 && openEnq === 0 && pendReq === 0) return; // stay quiet if nothing pending

  MailApp.sendEmail({
    to: getNotificationRecipients_(),
    subject: 'Daily School Portal Summary — ' + formatDateOnly_(new Date()),
    htmlBody: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #d9e4f2;">' +
      '<div style="background:#0b4f9c;color:#fff;padding:16px 20px;border-bottom:4px solid #e07b16;"><h2 style="margin:0;">Daily Action Summary</h2></div>' +
      '<div style="padding:18px 20px;font-size:14px;line-height:1.8;">' +
      '<strong>New Admissions Awaiting Review:</strong> ' + newAdm + ' (Total: ' + adm.length + ')<br/>' +
      '<strong>Open Contact Enquiries:</strong> ' + openEnq + ' (Total: ' + enq.length + ')<br/>' +
      '<strong>Pending Document Requests:</strong> ' + pendReq + '<br/><br/>' +
      '<a href="' + CONFIG.WEBSITE + '/admin-login.html" style="background:#0b4f9c;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold;">Open Admin Console ↗</a></div></div>',
    name: CONFIG.SCHOOL_NAME + ' Portal'
  });
}

/** Clears cached public API endpoints immediately so edits reflect live. */
function clearPublicCache() {
  try {
    const cache = CacheService.getScriptCache();
    cache.removeAll(['pub_updates', 'pub_videos', 'pub_gallery', 'pub_settings', 'pub_lib_all']);
  } catch (_) {}
}

/* =====================================================================
 * SECTION 17 : CORE HELPERS (SHEET, DRIVE, CACHE, VALIDATION, SECURITY)
 * ===================================================================== */

function schoolSpreadsheet_() {
  if (_SS_CACHE) return _SS_CACHE;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  if (id) {
    _SS_CACHE = SpreadsheetApp.openById(id);
    return _SS_CACHE;
  }
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) {
      props.setProperty('SHEET_ID', active.getId());
      _SS_CACHE = active;
      return _SS_CACHE;
    }
  } catch (_) {}
  throw new Error('Master Spreadsheet is not configured yet. Please run setupSchool() once.');
}

function getFolderByProp_(props, key) {
  if (_FOLDER_CACHE[key]) return _FOLDER_CACHE[key];
  const id = props.getProperty(key);
  if (!id) return null;
  try {
    const f = DriveApp.getFolderById(id);
    _FOLDER_CACHE[key] = f;
    return f;
  } catch (_) {
    return null;
  }
}

function ensureFolder_(props, propKey, folderName) {
  let f = getFolderByProp_(props, propKey);
  if (!f) {
    const found = DriveApp.getFoldersByName(folderName);
    f = found.hasNext() ? found.next() : DriveApp.createFolder(folderName);
    props.setProperty(propKey, f.getId());
    _FOLDER_CACHE[propKey] = f;
  }
  return f;
}

function ensureSubfolder_(props, propKey, folderName) {
  let f = getFolderByProp_(props, propKey);
  if (f) return f;
  const root = ensureFolder_(props, 'FOLDER_ROOT_ID', CONFIG.ROOT_FOLDER_NAME);
  const existing = root.getFoldersByName(folderName);
  f = existing.hasNext() ? existing.next() : root.createFolder(folderName);
  props.setProperty(propKey, f.getId());
  _FOLDER_CACHE[propKey] = f;
  return f;
}

function ensureSheet_(ss, name, headers) {
  let s = ss.getSheetByName(name);
  if (!s) s = ss.insertSheet(name);
  if (s.getLastRow() === 0) {
    s.appendRow(headers);
    return s;
  }
  // Safe non-destructive migration: append missing columns at the right edge
  const lastCol = Math.max(1, s.getLastColumn());
  const existing = s.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
  const missing = headers.filter(h => existing.indexOf(h) === -1);
  if (missing.length) {
    s.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }
  return s;
}

function styleSheetHeader_(sheet, count) {
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, count)
    .setBackground(CONFIG.HEADER_BG)
    .setFontColor(CONFIG.HEADER_FG)
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 32);
}

function readRows_(name) {
  const sheet = schoolSpreadsheet_().getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const data = sheet.getDataRange().getDisplayValues();
  const headers = data.shift().map(h => String(h).trim());
  return data.map(row => Object.fromEntries(headers.map((h, i) => [h, row[i]])));
}

function cachedJson_(cacheKey, producerFn) {
  const cache = CacheService.getScriptCache();
  try {
    const hit = cache.get(cacheKey);
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
  } catch (_) {}
  const data = producerFn();
  const serialized = JSON.stringify(data);
  if (serialized.length < 95000) {
    try { cache.put(cacheKey, serialized, CONFIG.PUBLIC_CACHE_SECONDS); } catch (_) {}
  }
  return ContentService.createTextOutput(serialized).setMimeType(ContentService.MimeType.JSON);
}

function headerMap_(row) {
  return Object.fromEntries(row.map((h, i) => [String(h).trim(), i]));
}

function firstExistingCol_(map, names) {
  for (let i = 0; i < names.length; i++) {
    if (map[names[i]] !== undefined) return map[names[i]];
  }
  return -1;
}

function getNotificationRecipients_() {
  try {
    const row = readRows_('Settings').find(r => String(r.Key).trim() === 'notification_email');
    const val = row ? String(row.Value || '').trim() : '';
    if (val) return val;
  } catch (_) {}
  return CONFIG.SCHOOL_EMAIL;
}

function getActiveSession_() {
  try {
    const row = readRows_('Settings').find(r => String(r.Key).trim() === 'academic_session');
    const val = row ? String(row.Value || '').trim() : '';
    if (val) return val;
  } catch (_) {}
  return CONFIG.ACADEMIC_SESSION_DEFAULT;
}

function shouldSendApplicantAck_() {
  try {
    const row = readRows_('Settings').find(r => String(r.Key).trim() === 'send_applicant_ack');
    if (row && String(row.Value || '').trim() !== '') {
      return isActiveFlag_(row.Value);
    }
  } catch (_) {}
  return true;
}

function parseAttachmentLines_(raw) {
  return String(raw || '')
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean)
    .map(line => {
      const idx = line.indexOf(': http');
      if (idx > 0) {
        const label = line.slice(0, idx).trim();
        const url = line.slice(idx + 2).trim();
        return { label: label, name: label, url: url };
      }
      return { label: 'Document', name: line, url: '' };
    });
}

function rowToAdmissionPayload_(row) {
  return {
    firstName: row.FirstName || '',
    middleName: row.MiddleName || '',
    lastName: row.LastName || '',
    studentName: row.StudentName || [row.FirstName, row.MiddleName, row.LastName].filter(Boolean).join(' '),
    dob: row.DOB || '',
    gender: row.Gender || '',
    category: row.Category || '',
    motherName: row.MotherName || '',
    bloodGroup: row.BloodGroup || '',
    parentName: row.ParentName || '',
    phoneNo: row.PhoneNo || '',
    altPhone: row.AltPhone || '',
    emailId: row.EmailId || '',
    prevSchool: row.PrevSchool || '',
    marks: row.Marks || '',
    department: row.Department || '',
    admissionClass: row.AdmissionClass || '',
    hostelRequired: row.HostelRequired || 'No',
    address: row.Address || ''
  };
}

function auditLog_(user, action, details) {
  try {
    const sheet = ensureSheet_(schoolSpreadsheet_(), 'AuditLog', SCHEMAS.AuditLog);
    sheet.appendRow([new Date(), safeCell_(user), safeCell_(action), safeCell_(details)]);
    // Keep AuditLog fast by trimming very old entries beyond MAX_AUDIT_KEEP_ROWS
    const last = sheet.getLastRow();
    if (last > CONFIG.MAX_AUDIT_KEEP_ROWS + 50) {
      sheet.deleteRows(2, last - CONFIG.MAX_AUDIT_KEEP_ROWS - 1);
    }
  } catch (_) {}
}

function decodeUploadedFile_(fileObj, allowed, maxBytes, label) {
  const mime = String(fileObj.type || '').toLowerCase();
  if (allowed.indexOf(mime) === -1) {
    throw new Error(label + ': unsupported file format (' + mime + ').');
  }
  const raw = String(fileObj.data || '');
  const b64 = raw.indexOf(',') >= 0 ? raw.split(',')[1] : raw;
  const bytes = Utilities.base64Decode(b64);
  if (bytes.length > maxBytes) {
    throw new Error(label + ' exceeds the maximum allowed size (' + formatBytes_(maxBytes) + ').');
  }
  const normMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
  return Utilities.newBlob(bytes, normMime, sanitizeFilename_(fileObj.name || 'file'));
}

function extractYouTubeId_(input) {
  const s = String(input || '').trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : '';
}

function hashPassword_(plain, existingSalt) {
  const salt = existingSalt || Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + ':' + String(plain),
    Utilities.Charset.UTF_8
  );
  const hex = digest.map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
  return salt + ':' + hex;
}

function constantTimeEqual_(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function safeMailQuota_() {
  try { return MailApp.getRemainingDailyQuota(); } catch (_) { return 'Unknown'; }
}

function mimeToExt_(m) {
  const lm = String(m || '').toLowerCase();
  if (lm === 'application/pdf') return 'pdf';
  if (lm === 'image/png') return 'png';
  if (lm === 'image/webp') return 'webp';
  return 'jpg';
}

function formatBytes_(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / (1024 * 1024)).toFixed(2) + ' MB';
}

function formatDateOnly_(d) {
  return Utilities.formatDate(new Date(d), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function formatDateTime_(d) {
  try {
    return Utilities.formatDate(new Date(d), Session.getScriptTimeZone(), 'dd MMM yyyy, hh:mm a');
  } catch (_) {
    return String(d || '');
  }
}

function sanitizeFilename_(n) {
  return String(n || 'file').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
}

function generateRef_(prefix) {
  const datePart = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
  const randPart = Utilities.getUuid().replace(/-/g, '').slice(0, 5).toUpperCase();
  return prefix + '-' + datePart + '-' + randPart;
}

function isActiveFlag_(v) {
  const s = String(v || '').trim().toUpperCase();
  return ['YES', 'Y', 'TRUE', '1', 'ACTIVE'].indexOf(s) >= 0;
}

function isValidEmail_(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());
}

function cleanText_(v) {
  return String(v == null ? '' : v).trim();
}

function safeCell_(v) {
  const t = String(v == null ? '' : v).slice(0, 5000);
  return /^[=+@-]/.test(t) ? "'" + t : t;
}

function norm_(v) {
  return String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');
}

function esc_(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
