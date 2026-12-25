# LBSV Digital School — Google Apps Script Backend

Powering all live services on `lbsvshivani.com` (Est. **1971** · UDISE `27071206402` · SSC `02.03.007` · HSC `02.03.002`).

## Key Capabilities
- **Flexible Live Google Sheet Login (`Users` tab):**
  - Matches any `Username` OR `Email` (case-insensitive, trimmed).
  - Supports flexible `Active` values (`YES`, `Y`, `TRUE`, `1`, `ACTIVE`).
  - Supports both salted SHA-256 hashes (`salt:hex`) **and** passwords typed directly into Google Sheet column `E` — automatically converting any plain-text cell into a secure salted SHA-256 hash on the very next sign-in!
- **Fast Cached Public APIs:**
  - Public GET endpoints (`updates`, `videos`, `gallery`, `settings`, `library`) are cached for 2 minutes in `CacheService` and auto-cleared immediately whenever an admin edits/deletes anything.
- **Official A4 Admission Form PDF with Fixed Passport Photo Box:**
  - Classic HTML table layout locked to **A4 (`@page { size: A4; margin: 10mm 11mm; }`)** with **Royal Blue (`#0b4f9c`) & Warm Amber (`#e07b16`)** letterhead.
  - Top-right **exact fixed-size passport frame (`110 × 138 px` / ~35×45 mm)** keeps the uploaded student photo properly sized and positioned on every PDF.
  - Displays **First Name, Middle Name, Last Name, Full Name**, parent details, previous academics, uploaded documents checklist, declaration, **For School Office Use Only** box, and **3-column signature block**.
- **Automated Email Notifications with PDF Attachments:**
  - Instant emails with attached formatted PDFs for **Admissions**, **Contact Enquiries**, and **Manual Document Requests**.
  - Editable `notification_email` (comma-separated recipients supported) and `send_applicant_ack` (`YES`/`NO`) in the `Settings` tab / Admin Console.
- **Built-in Maintenance & Diagnostics:**
  - `setupSchool()` — creates/safely migrates all 6 Drive folders + 12 Sheet tabs without losing data.
  - `testBackendHealth()` — checks Drive folders, row counts across all 12 sheets, and remaining daily email quota.
  - `testEmailAndPdf()` — sends a live test email with a sample formatted A4 Admission PDF.
  - `listAllUsers()` — inspects usernames, emails, roles, and password format without exposing secrets.
  - `backupNow()` — exports CSV backups of 8 core tabs into `06_Exports_&_Backups`.
  - `installDailySummaryTrigger()` — optional daily 8:00 AM summary email when pending items exist.

---

## Upgrade Steps (Keep Your Existing Live URL!)

1. Open your Google Sheet → **Extensions → Apps Script**.
2. Open **`Code.gs`**, select all (`Ctrl+A`), delete, and paste the full contents of **`apps-script/Code.gs`**.
3. Save (`Ctrl+S`).
4. Select **`setupSchool`** in the dropdown and click **Run** (migrates any new columns such as `PhotoFileID`, `PDFFileID`, `OfficeNotes`, and `send_applicant_ack` without deleting existing data).
5. Click **Deploy → Manage deployments → Edit (pencil icon)** on your existing Web App deployment.
   - Change **Version** to **New version** *(required!)*.
   - Execute as: **Me** | Who has access: **Anyone**.
   - Click **Deploy**. Your URL stays identical.
6. Sign in at `admin-login.html` with your live `Users` tab username/email and password (any plain-text password typed into column `E` will now succeed **and** auto-upgrade to a salted SHA-256 hash automatically!).
7. Open **Drive & Settings** → click **Send Test Email & PDF** to confirm email + PDF delivery.
