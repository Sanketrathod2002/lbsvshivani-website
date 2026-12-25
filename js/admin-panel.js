/**
 * LBSV Shivani Rasulapur — School Admin Console
 * Connects directly to Google Apps Script backend.
 */

(function () {
    const API_URL = window.LBSV_API_URL || '';
    const SESSION_KEY = 'lbsv_admin_session_live';
    const MAX_GALLERY_BYTES = 4 * 1024 * 1024;

    const state = {
        token: '', user: null, activeTab: 'overview',
        admissions: [], enquiries: [], updates: [], notices: [],
        videos: [], gallery: [], library: [], results: [],
        requests: [], users: [], settings: [], audit: [], driveLinks: null,
        dash: null
    };

    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));

    function safeUrl(u) {
        try {
            const p = new URL(String(u));
            return (p.protocol === 'https:' || p.protocol === 'http:') ? p.href : '#';
        } catch { return '#'; }
    }

    function extractYouTubeId(input) {
        const s = String(input || '').trim();
        if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
        const m = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        return m ? m[1] : '';
    }

    function statusClass(s) {
        const k = String(s || 'New').toLowerCase();
        if (['approved', 'verified', 'resolved', 'issued', 'yes'].includes(k)) return 'badge-ok';
        if (['rejected', 'no'].includes(k)) return 'badge-bad';
        if (['under review', 'in progress', 'ready', 'pending'].includes(k)) return 'badge-warn';
        return 'badge-info';
    }

    function readAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result));
            r.onerror = () => reject(new Error('Could not read file'));
            r.readAsDataURL(file);
        });
    }

    function downloadCSV(filename, rows) {
        if (!rows.length) { showToast('No records to export.', 'info'); return; }
        const keys = Object.keys(rows[0]).filter(k => k !== '_row');
        const csv = [keys.join(',')].concat(rows.map(r => keys.map(k => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(','))).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    async function apiCall(action, extra = {}) {
        if (!API_URL) throw new Error('Apps Script URL is missing in js/site-config.js.');
        const res = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(Object.assign({ action, token: state.token }, extra))
        });
        const data = await res.json();
        if (data.code === 'UNAUTHORIZED') {
            clearSession();
            showLoginView('Your session has expired. Please sign in again.');
            throw new Error(data.message);
        }
        if (data.status !== 'success') throw new Error(data.message || 'Operation failed.');
        return data;
    }

    function showToast(msg, type = 'ok') {
        const t = document.getElementById('admToast');
        if (!t) return;
        t.textContent = msg;
        t.className = 'adm-toast show ' + type;
        setTimeout(() => { t.className = 'adm-toast'; }, 4000);
    }

    function saveSession() {
        try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: state.token, user: state.user })); } catch (_) {}
    }

    function clearSession() {
        state.token = ''; state.user = null;
        try { sessionStorage.removeItem(SESSION_KEY); } catch (_) {}
    }

    function showLoginView(msg) {
        document.getElementById('loginScreen').style.display = 'flex';
        document.getElementById('adminShell').style.display = 'none';
        const alertEl = document.getElementById('loginAlert');
        if (msg) { document.getElementById('alertMessage').textContent = msg; alertEl.style.display = 'flex'; }
        else alertEl.style.display = 'none';
    }

    function showDashboardView() {
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('adminShell').style.display = 'grid';
        document.getElementById('sidebarUserName').textContent = state.user?.displayName || 'Administrator';
        document.getElementById('sidebarUserRole').textContent = (state.user?.role || 'Admin') + ' · ' + (state.user?.email || '');
        const usersBtn = document.querySelector('[data-tab="users"]');
        if (usersBtn) usersBtn.style.display = (state.user?.role !== 'Admin') ? 'none' : 'flex';
        switchTab('overview');
    }

    async function switchTab(tab) {
        state.activeTab = tab;
        document.querySelectorAll('.adm-nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
        document.querySelectorAll('.adm-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + tab));
        document.getElementById('admSidebar')?.classList.remove('open');

        try {
            if (tab === 'overview') {
                const res = await apiCall('admin_dashboard');
                state.dash = res;
                state.admissions = res.recentAdmissions || [];
                state.enquiries = res.recentEnquiries || [];
                state.audit = res.recentAudit || [];
            } else if (tab === 'admissions') state.admissions = (await apiCall('admin_get_admissions')).data || [];
            else if (tab === 'enquiries') state.enquiries = (await apiCall('admin_get_enquiries')).data || [];
            else if (tab === 'videos') state.videos = (await apiCall('admin_get_videos')).data || [];
            else if (tab === 'gallery') state.gallery = (await apiCall('admin_get_gallery')).data || [];
            else if (tab === 'updates') state.updates = (await apiCall('admin_get_updates')).data || [];
            else if (tab === 'notices') state.notices = (await apiCall('admin_get_notices')).data || [];
            else if (tab === 'library') state.library = (await apiCall('admin_get_library')).data || [];
            else if (tab === 'results') state.results = (await apiCall('admin_get_results')).data || [];
            else if (tab === 'requests') state.requests = (await apiCall('admin_get_manual_requests')).data || [];
            else if (tab === 'users') state.users = (await apiCall('admin_get_users')).data || [];
            else if (tab === 'settings') {
                state.driveLinks = (await apiCall('admin_get_drive_links')).data || null;
                state.settings = (await apiCall('admin_get_settings')).data || [];
            }
            renderActiveTab();
        } catch (err) {
            showToast(err.message, 'bad');
        }
    }

    function renderActiveTab() {
        ({
            overview: renderOverview, admissions: renderAdmissions, enquiries: renderEnquiries,
            videos: renderVideos, gallery: renderGallery, updates: renderUpdates,
            notices: renderNotices, library: renderLibrary, results: renderResults,
            requests: renderRequests, users: renderUsers, settings: renderSettings
        }[state.activeTab] || (() => {}))();
    }

    function renderOverview() {
        const s = state.dash?.stats || {};
        document.getElementById('kpiGrid').innerHTML = `
            <div class="kpi-card"><span>Admissions</span><strong>${esc(s.totalAdmissions ?? 0)}</strong><small>${esc(s.newAdmissions ?? 0)} new awaiting review</small></div>
            <div class="kpi-card gold"><span>Contact Forms</span><strong>${esc(s.totalEnquiries ?? 0)}</strong><small>${esc(s.openEnquiries ?? 0)} open enquiries</small></div>
            <div class="kpi-card"><span>YouTube Videos</span><strong>${esc(s.activeVideos ?? 0)}</strong><small>Published on website</small></div>
            <div class="kpi-card green"><span>Gallery Photos</span><strong>${esc(s.activeGallery ?? 0)}</strong><small>${esc(s.libraryItems ?? 0)} E-Library items</small></div>
            <div class="kpi-card gold"><span>Notices &amp; Updates</span><strong>${esc((s.activeNotices ?? 0) + (s.activeUpdates ?? 0))}</strong><small>${esc(s.activeNotices ?? 0)} notices · ${esc(s.activeUpdates ?? 0)} updates</small></div>
            <div class="kpi-card"><span>Doc Requests</span><strong>${esc(s.pendingRequests ?? 0)}</strong><small>Pending TC / Certificates</small></div>
        `;

        const counts = state.dash?.admissionBreakdown || {};
        const total = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
        const statuses = ['New', 'Under Review', 'Verified', 'Approved', 'Rejected'];
        document.getElementById('statusBreakdown').innerHTML = statuses.map(st => {
            const n = counts[st] || 0;
            const pct = Math.round((n / total) * 100);
            return `<div class="bar-row"><span>${st}</span><div class="bar-track"><div class="bar-fill ${statusClass(st)}" style="width:${pct}%"></div></div><strong>${n}</strong></div>`;
        }).join('');

        document.getElementById('auditBody').innerHTML = (state.audit || []).length
            ? state.audit.slice(0, 6).map(a => `<tr><td><small>${esc(a.Timestamp)}</small></td><td><strong>${esc(a.Action)}</strong></td><td>${esc(a.Details)}</td></tr>`).join('')
            : '<tr><td colspan="3" class="empty-cell">No activity recorded yet.</td></tr>';

        document.getElementById('recentAdmBody').innerHTML = (state.admissions || []).slice(0, 5).length
            ? state.admissions.slice(0, 5).map(a => `<tr><td><strong>${esc(a.ReferenceID)}</strong></td><td>${esc(a.StudentName)}</td><td>${esc(a.AdmissionClass)}</td><td><span class="adm-badge ${statusClass(a.Status)}">${esc(a.Status || 'New')}</span></td></tr>`).join('')
            : '<tr><td colspan="4" class="empty-cell">No admissions recorded yet.</td></tr>';

        document.getElementById('recentEnqBody').innerHTML = (state.enquiries || []).slice(0, 5).length
            ? state.enquiries.slice(0, 5).map(e => `<tr><td><strong>${esc(e.ReferenceID)}</strong></td><td>${esc(e.FullName)}</td><td>${esc(e.Subject)}</td><td><span class="adm-badge ${statusClass(e.Status)}">${esc(e.Status || 'New')}</span></td></tr>`).join('')
            : '<tr><td colspan="4" class="empty-cell">No enquiries recorded yet.</td></tr>';
    }

    function renderAdmissions() {
        const q = (document.getElementById('admSearch')?.value || '').toLowerCase();
        const st = document.getElementById('admStatusFilter')?.value || '';
        const list = state.admissions.filter(a => {
            const hay = `${a.ReferenceID} ${a.StudentName} ${a.ParentName} ${a.PhoneNo} ${a.AdmissionClass} ${a.Department}`.toLowerCase();
            return (!q || hay.includes(q)) && (!st || (a.Status || 'New') === st);
        });
        document.getElementById('admissionsBody').innerHTML = list.length ? list.map(a => `
            <tr>
                <td><strong>${esc(a.ReferenceID)}</strong><br><small>${esc(a.Timestamp)}</small></td>
                <td>${esc(a.StudentName)}<br><small>Parent: ${esc(a.ParentName)}</small></td>
                <td>${esc(a.AdmissionClass)}<br><small>${esc(a.Department)}</small></td>
                <td>${esc(a.PhoneNo)}</td>
                <td><span class="adm-badge ${statusClass(a.Status)}">${esc(a.Status || 'New')}</span></td>
                <td class="actions-cell">
                    <button type="button" class="btn-sm" onclick="LBSVAdmin.viewAdmission('${esc(a.ReferenceID)}')">Details</button>
                    ${a.PDFLink ? `<a class="btn-sm btn-gold" href="${esc(safeUrl(a.PDFLink))}" target="_blank" rel="noopener">PDF ↗</a>` : ''}
                </td>
            </tr>`).join('') : '<tr><td colspan="6" class="empty-cell">No admission records found.</td></tr>';
    }

    function renderEnquiries() {
        const q = (document.getElementById('enqSearch')?.value || '').toLowerCase();
        const st = document.getElementById('enqStatusFilter')?.value || '';
        const list = state.enquiries.filter(e => {
            const hay = `${e.ReferenceID} ${e.FullName} ${e.PhoneNo} ${e.Subject} ${e.Message}`.toLowerCase();
            return (!q || hay.includes(q)) && (!st || (e.Status || 'New') === st);
        });
        document.getElementById('enquiriesBody').innerHTML = list.length ? list.map(e => `
            <tr>
                <td><strong>${esc(e.ReferenceID)}</strong><br><small>${esc(e.Timestamp)}</small></td>
                <td>${esc(e.FullName)}<br><small>${esc(e.PhoneNo)}</small></td>
                <td>${esc(e.Subject)}<br><small>${esc(e.Department)}</small></td>
                <td><span class="adm-badge ${statusClass(e.Status)}">${esc(e.Status || 'New')}</span></td>
                <td class="actions-cell">
                    <button type="button" class="btn-sm" onclick="LBSVAdmin.viewEnquiry('${esc(e.ReferenceID)}')">View</button>
                    ${e.PDFLink ? `<a class="btn-sm btn-gold" href="${esc(safeUrl(e.PDFLink))}" target="_blank" rel="noopener">PDF ↗</a>` : ''}
                </td>
            </tr>`).join('') : '<tr><td colspan="5" class="empty-cell">No contact enquiries found.</td></tr>';
    }

    function renderVideos() {
        document.getElementById('videosGrid').innerHTML = state.videos.length ? state.videos.map(v => `
            <article class="media-admin-card">
                <img src="https://i.ytimg.com/vi/${esc(encodeURIComponent(v.YouTubeID))}/mqdefault.jpg" alt="${esc(v.Title)}" loading="lazy">
                <div class="media-admin-body">
                    <div class="media-meta-row"><span class="adm-badge badge-info">${esc(v.Category || 'Campus')}</span><span class="adm-badge ${statusClass(v.Published)}">${esc(v.Published)}</span></div>
                    <h4>${esc(v.Title)}</h4>
                    <small>ID: <code>${esc(v.YouTubeID)}</code></small>
                    <div class="actions-cell" style="margin-top:10px;">
                        <a class="btn-sm" href="https://www.youtube.com/watch?v=${esc(encodeURIComponent(v.YouTubeID))}" target="_blank" rel="noopener">Open ↗</a>
                        <button type="button" class="btn-sm" onclick="LBSVAdmin.editVideo('${esc(v.ID)}')">Edit</button>
                        <button type="button" class="btn-sm btn-danger" onclick="LBSVAdmin.deleteItem('Videos','${esc(v.ID)}')">Delete</button>
                    </div>
                </div>
            </article>`).join('') : '<p class="empty-cell">No YouTube videos found in the Videos sheet.</p>';
    }

    function renderGallery() {
        document.getElementById('galleryAdminGrid').innerHTML = state.gallery.length ? state.gallery.map(g => `
            <article class="media-admin-card">
                <img src="${esc(safeUrl(g.ImageURL))}" alt="${esc(g.Title)}" loading="lazy">
                <div class="media-admin-body">
                    <div class="media-meta-row"><span class="adm-badge badge-info">${esc(g.Category)}</span><span class="adm-badge ${statusClass(g.Published)}">${esc(g.Published)}</span></div>
                    <h4>${esc(g.Title)}</h4>
                    <small>${esc(g.Caption || '')}</small>
                    <div class="actions-cell" style="margin-top:10px;">
                        <button type="button" class="btn-sm" onclick="LBSVAdmin.editGallery('${esc(g.ID)}')">Edit</button>
                        <button type="button" class="btn-sm btn-danger" onclick="LBSVAdmin.deleteItem('Gallery','${esc(g.ID)}')">Delete</button>
                    </div>
                </div>
            </article>`).join('') : '<p class="empty-cell">No gallery images uploaded yet.</p>';
    }

    function renderUpdates() {
        document.getElementById('updatesBody').innerHTML = state.updates.length ? state.updates.map(u => `
            <tr><td><strong>${esc(u.ID)}</strong></td><td>${esc(u.Text)}</td><td>${esc(u.Priority)}</td><td><span class="adm-badge ${statusClass(u.Published)}">${esc(u.Published)}</span></td>
            <td class="actions-cell"><button type="button" class="btn-sm" onclick="LBSVAdmin.editUpdate('${esc(u.ID)}')">Edit</button><button type="button" class="btn-sm btn-danger" onclick="LBSVAdmin.deleteItem('Updates','${esc(u.ID)}')">Delete</button></td></tr>`).join('')
            : '<tr><td colspan="5" class="empty-cell">No updates found in Google Sheet.</td></tr>';
    }

    function renderNotices() {
        document.getElementById('noticesBody').innerHTML = state.notices.length ? state.notices.map(n => `
            <tr><td><strong>${esc(n.ID)}</strong><br><small>${esc(n.Date)}</small></td><td><span class="adm-badge badge-info">${esc(n.Category)}</span></td><td>${esc(n.Text)}</td><td><span class="adm-badge ${statusClass(n.Published)}">${esc(n.Published)}</span></td>
            <td class="actions-cell"><button type="button" class="btn-sm" onclick="LBSVAdmin.editNotice('${esc(n.ID)}')">Edit</button><button type="button" class="btn-sm btn-danger" onclick="LBSVAdmin.deleteItem('Notices','${esc(n.ID)}')">Delete</button></td></tr>`).join('')
            : '<tr><td colspan="5" class="empty-cell">No notices found in Google Sheet.</td></tr>';
    }

    function renderLibrary() {
        document.getElementById('libraryBody').innerHTML = state.library.length ? state.library.map(l => `
            <tr><td><strong>${esc(l.Chapter_Title)}</strong><br><small>${esc(l.Subject)} · ${esc(l.Category)}</small></td><td>${esc(l.Class)}<br><small>${esc(l.Institution)}</small></td><td><span class="adm-badge ${statusClass(l.Published)}">${esc(l.Published)}</span></td>
            <td class="actions-cell"><a class="btn-sm" href="${esc(safeUrl(l.Link))}" target="_blank" rel="noopener">Open ↗</a><button type="button" class="btn-sm btn-danger" onclick="LBSVAdmin.deleteItem('Library','${esc(l.ID)}')">Delete</button></td></tr>`).join('')
            : '<tr><td colspan="4" class="empty-cell">No E-Library materials found.</td></tr>';
    }

    function renderResults() {
        document.getElementById('resultsBody').innerHTML = state.results.length ? state.results.map(r => `
            <tr><td><strong>${esc(r.SeatNo)}</strong></td><td>${esc(r.StudentName)}</td><td>${esc(r.Course)} · ${esc(r.Term)}</td><td><strong>${esc(r.Percentage)}%</strong> (${esc(r.Grade)})</td><td><span class="adm-badge ${statusClass(r.Published)}">${esc(r.Published)}</span></td></tr>`).join('')
            : '<tr><td colspan="5" class="empty-cell">No published exam results yet.</td></tr>';
    }

    function renderRequests() {
        document.getElementById('requestsBody').innerHTML = state.requests.length ? state.requests.map(r => `
            <tr><td><strong>${esc(r.ReferenceID)}</strong><br><small>${esc(r.Timestamp)}</small></td><td>${esc(r.StudentName)}<br><small>GR: ${esc(r.GRNo)}</small></td><td>${esc(r.DocType)}<br><small>${esc(r.Course)}</small></td><td>${esc(r.StudentMobile)}</td>
            <td><select class="inline-select" onchange="LBSVAdmin.updateReqStatus('${esc(r.ReferenceID)}', this.value)">${['Pending', 'In Progress', 'Ready', 'Issued', 'Rejected'].map(o => `<option value="${o}" ${r.Status === o ? 'selected' : ''}>${o}</option>`).join('')}</select></td></tr>`).join('')
            : '<tr><td colspan="5" class="empty-cell">No document requests found.</td></tr>';
    }

    function renderUsers() {
        document.getElementById('usersBody').innerHTML = state.users.length ? state.users.map(u => `
            <tr><td><strong>${esc(u.DisplayName)}</strong></td><td>${esc(u.Email)}</td><td>${esc(u.Role)}</td><td><span class="adm-badge ${statusClass(u.Active)}">${esc(u.Active)}</span></td><td><small>${esc(u.LastLogin || 'Never')}</small></td></tr>`).join('')
            : '<tr><td colspan="5" class="empty-cell">No users found.</td></tr>';
    }

    function renderSettings() {
        const box = document.getElementById('driveLinksBox');
        if (!state.driveLinks) {
            box.innerHTML = `<p class="empty-cell">Drive folder links could not be loaded.</p>`;
        } else {
            box.innerHTML = `<div class="drive-links-grid">${Object.entries(state.driveLinks).filter(([, u]) => u).map(([k, u]) => `<a class="drive-link-card" href="${esc(safeUrl(u))}" target="_blank" rel="noopener"><i class="fa ${k === 'spreadsheet' ? 'fa-table' : 'fa-folder'}" aria-hidden="true"></i><span>${esc(k)}</span><small>Open in Drive ↗</small></a>`).join('')}</div>`;
        }
        const sMap = Object.fromEntries((state.settings || []).map(x => [x.Key, x.Value]));
        ['academic_session', 'admissions_open', 'office_phone', 'office_email', 'notification_email', 'office_hours'].forEach(k => {
            const el = document.getElementById('set_' + k);
            if (el && sMap[k] !== undefined) el.value = sMap[k];
        });
    }

    function openModal(title, html) {
        document.getElementById('admModalTitle').textContent = title;
        document.getElementById('admModalBody').innerHTML = html;
        document.getElementById('admModal').classList.add('open');
    }
    function closeModal() { document.getElementById('admModal').classList.remove('open'); }

    function renderDocLinks(raw) {
        const lines = String(raw || '').split('\n').map(s => s.trim()).filter(Boolean);
        if (!lines.length) return 'None uploaded';
        return lines.map(line => {
            const idx = line.indexOf(': http');
            if (idx > 0) {
                const label = line.slice(0, idx).trim();
                const url = safeUrl(line.slice(idx + 2).trim());
                return `<div><a href="${esc(url)}" target="_blank" rel="noopener" style="color:#0b4f9c;text-decoration:underline;font-weight:700;">${esc(label)} ↗</a></div>`;
            }
            return `<div>${esc(line)}</div>`;
        }).join('');
    }

    function viewAdmission(ref) {
        const a = state.admissions.find(x => x.ReferenceID === ref); if (!a) return;
        const nameParts = [a.FirstName, a.MiddleName, a.LastName].filter(Boolean).join(' ');
        openModal('Admission: ' + a.ReferenceID, `
            ${a.PhotoLink ? `<div class="detail-photo"><a href="${esc(safeUrl(a.PhotoLink))}" target="_blank" rel="noopener"><i class="fa fa-image" aria-hidden="true"></i> Open Student Photo ↗</a></div>` : ''}
            <dl class="detail-dl">
                <div><dt>Full Student Name</dt><dd>${esc(a.StudentName || nameParts)}</dd></div>
                <div><dt>First / Middle / Last</dt><dd>${esc(a.FirstName || '—')} / ${esc(a.MiddleName || '—')} / ${esc(a.LastName || '—')}</dd></div>
                <div><dt>DOB / Gender</dt><dd>${esc(a.DOB)} · ${esc(a.Gender)}</dd></div>
                <div><dt>Category / Blood</dt><dd>${esc(a.Category)} · ${esc(a.BloodGroup || '—')}</dd></div>
                <div><dt>Mother’s Name</dt><dd>${esc(a.MotherName || '—')}</dd></div>
                <div><dt>Hostel Enquiry</dt><dd>${esc(a.HostelRequired || 'No')}</dd></div>
                <div><dt>Parent / Guardian</dt><dd>${esc(a.ParentName)}</dd></div>
                <div><dt>Phone</dt><dd>${esc(a.PhoneNo)} ${a.AltPhone ? '/ ' + esc(a.AltPhone) : ''}</dd></div>
                <div><dt>Applicant Email</dt><dd>${esc(a.EmailId || '—')}</dd></div>
                <div><dt>Previous School</dt><dd>${esc(a.PrevSchool)} (${esc(a.Marks)})</dd></div>
                <div class="full"><dt>Stream &amp; Class</dt><dd>${esc(a.Department)} — ${esc(a.AdmissionClass)}</dd></div>
                <div class="full"><dt>Address</dt><dd>${esc(a.Address)}</dd></div>
                <div class="full"><dt>Uploaded Documents</dt><dd>${renderDocLinks(a.AttachmentsLinks)}</dd></div>
                <div class="full"><dt>Email Status</dt><dd>${esc(a.EmailStatus || '—')}</dd></div>
            </dl>
            <div class="modal-actions-bar">
                <select id="modalAdmStatus" class="inline-select">${['New', 'Under Review', 'Verified', 'Approved', 'Rejected'].map(o => `<option value="${o}" ${a.Status === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
                <button type="button" class="btn-adm-primary" onclick="LBSVAdmin.saveStatus('Admissions','${esc(a.ReferenceID)}','modalAdmStatus')">Save Status</button>
                ${a.PDFLink ? `<a class="btn-adm-gold" href="${esc(safeUrl(a.PDFLink))}" target="_blank" rel="noopener">Open Admission PDF ↗</a>` : ''}
            </div>`);
    }

    function viewEnquiry(ref) {
        const e = state.enquiries.find(x => x.ReferenceID === ref); if (!e) return;
        openModal('Enquiry: ' + e.ReferenceID, `
            <dl class="detail-dl">
                <div><dt>Name</dt><dd>${esc(e.FullName)}</dd></div>
                <div><dt>Phone</dt><dd>${esc(e.PhoneNo)}</dd></div>
                <div><dt>Email</dt><dd>${esc(e.EmailAdd || '—')}</dd></div>
                <div><dt>Department</dt><dd>${esc(e.Department || '—')}</dd></div>
                <div class="full"><dt>Subject</dt><dd>${esc(e.Subject)}</dd></div>
                <div class="full"><dt>Message</dt><dd style="white-space:pre-wrap;">${esc(e.Message)}</dd></div>
            </dl>
            <div class="modal-actions-bar">
                <select id="modalEnqStatus" class="inline-select">${['New', 'In Progress', 'Resolved'].map(o => `<option value="${o}" ${e.Status === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
                <button type="button" class="btn-adm-primary" onclick="LBSVAdmin.saveStatus('Enquiries','${esc(e.ReferenceID)}','modalEnqStatus')">Save Status</button>
                ${e.PDFLink ? `<a class="btn-adm-gold" href="${esc(safeUrl(e.PDFLink))}" target="_blank" rel="noopener">Open Enquiry PDF ↗</a>` : ''}
            </div>`);
    }

    async function saveStatus(sheet, ref, selId) {
        const status = document.getElementById(selId).value;
        try {
            await apiCall(sheet === 'Admissions' ? 'admin_update_admission_status' : 'admin_update_enquiry_status', { referenceId: ref, status });
            const arr = sheet === 'Admissions' ? state.admissions : state.enquiries;
            const item = arr.find(x => x.ReferenceID === ref); if (item) item.Status = status;
            closeModal(); renderActiveTab();
            showToast('Status updated in Google Sheet.');
        } catch (err) { showToast(err.message, 'bad'); }
    }

    async function updateReqStatus(ref, status) {
        try { await apiCall('admin_update_request_status', { referenceId: ref, status }); showToast('Updated request status.'); }
        catch (err) { showToast(err.message, 'bad'); }
    }

    async function deleteItem(sheet, id) {
        if (!confirm('Delete this item permanently from the live website and Google Sheet?')) return;
        const keyMap = { Updates: 'updates', Notices: 'notices', Videos: 'videos', Gallery: 'gallery', Library: 'library' };
        const actMap = { Updates: 'admin_delete_update', Notices: 'admin_delete_notice', Videos: 'admin_delete_video', Gallery: 'admin_delete_gallery', Library: 'admin_delete_library' };
        try {
            await apiCall(actMap[sheet], { id });
            state[keyMap[sheet]] = state[keyMap[sheet]].filter(x => x.ID !== id);
            renderActiveTab();
            showToast('Deleted from Google Sheet.');
        } catch (err) { showToast(err.message, 'bad'); }
    }

    function editUpdate(id) {
        const u = state.updates.find(x => x.ID === id); if (!u) return;
        document.getElementById('updId').value = u.ID;
        document.getElementById('updText').value = u.Text;
        document.getElementById('updPriority').value = u.Priority || 'Normal';
        document.getElementById('updPublished').value = u.Published || 'YES';
    }
    function editNotice(id) {
        const n = state.notices.find(x => x.ID === id); if (!n) return;
        document.getElementById('ntcId').value = n.ID;
        document.getElementById('ntcDate').value = n.Date;
        document.getElementById('ntcCategory').value = n.Category || 'General';
        document.getElementById('ntcText').value = n.Text;
        document.getElementById('ntcPublished').value = n.Published || 'YES';
    }
    function editVideo(id) {
        const v = state.videos.find(x => x.ID === id); if (!v) return;
        document.getElementById('vidId').value = v.ID;
        document.getElementById('vidUrl').value = 'https://www.youtube.com/watch?v=' + v.YouTubeID;
        document.getElementById('vidTitle').value = v.Title;
        document.getElementById('vidCategory').value = v.Category || 'Campus';
        document.getElementById('vidPublished').value = v.Published || 'YES';
        document.getElementById('vidThumbPreview').src = `https://i.ytimg.com/vi/${v.YouTubeID}/hqdefault.jpg`;
        document.getElementById('vidThumbPreview').style.display = 'block';
    }
    function editGallery(id) {
        const g = state.gallery.find(x => x.ID === id); if (!g) return;
        document.getElementById('galId').value = g.ID;
        document.getElementById('galTitle').value = g.Title;
        document.getElementById('galCaption').value = g.Caption || '';
        document.getElementById('galCategory').value = g.Category || 'campus';
        document.getElementById('galUrl').value = g.ImageURL || '';
        document.getElementById('galPublished').value = g.Published || 'YES';
    }

    window.LBSVAdmin = {
        switchTab, closeModal, viewAdmission, viewEnquiry, saveStatus, updateReqStatus,
        deleteItem, editUpdate, editNotice, editVideo, editGallery,
        exportAdmissions: () => downloadCSV('LBSV_Admissions.csv', state.admissions),
        exportEnquiries: () => downloadCSV('LBSV_Enquiries.csv', state.enquiries)
    };

    document.addEventListener('DOMContentLoaded', () => {
        const toggleBtn = document.getElementById('togglePasswordBtn');
        const pwInput = document.getElementById('password');
        toggleBtn?.addEventListener('click', () => {
            const show = pwInput.type === 'password';
            pwInput.type = show ? 'text' : 'password';
            toggleBtn.querySelector('i').className = show ? 'fa fa-eye-slash' : 'fa fa-eye';
        });

        document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btnLogin'), orig = btn.innerHTML;
            btn.disabled = true; btn.textContent = 'Signing in…';
            document.getElementById('loginAlert').style.display = 'none';
            try {
                const res = await fetch(API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({
                        action: 'admin_login',
                        adminId: document.getElementById('adminId').value.trim(),
                        password: pwInput.value
                    })
                });
                const data = await res.json();
                if (data.status !== 'success') throw new Error(data.message || 'Sign in failed.');
                state.token = data.token; state.user = data.user;
                saveSession(); pwInput.value = ''; showDashboardView();
            } catch (err) {
                showLoginView(err.message || 'Unable to connect to the server.');
                pwInput.value = '';
            } finally { btn.disabled = false; btn.innerHTML = orig; }
        });

        document.querySelectorAll('.adm-nav button[data-tab]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
        document.getElementById('admMenuBtn')?.addEventListener('click', () => document.getElementById('admSidebar')?.classList.toggle('open'));
        document.getElementById('logoutBtn')?.addEventListener('click', async () => {
            if (API_URL && state.token) { try { await apiCall('admin_logout'); } catch (_) {} }
            clearSession(); showLoginView();
        });

        ['admSearch', 'admStatusFilter'].forEach(id => document.getElementById(id)?.addEventListener('input', renderAdmissions));
        ['enqSearch', 'enqStatusFilter'].forEach(id => document.getElementById(id)?.addEventListener('input', renderEnquiries));

        document.getElementById('vidUrl')?.addEventListener('input', (e) => {
            const id = extractYouTubeId(e.target.value);
            const img = document.getElementById('vidThumbPreview');
            if (id) { img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; img.style.display = 'block'; }
            else img.style.display = 'none';
        });

        document.getElementById('videoForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const ytId = extractYouTubeId(document.getElementById('vidUrl').value);
            if (!ytId) { showToast('Enter a valid YouTube URL or 11-character ID.', 'bad'); return; }
            try {
                await apiCall('admin_save_video', {
                    id: document.getElementById('vidId').value.trim(),
                    youtubeUrl: document.getElementById('vidUrl').value.trim(),
                    title: document.getElementById('vidTitle').value.trim(),
                    category: document.getElementById('vidCategory').value,
                    published: document.getElementById('vidPublished').value
                });
                e.target.reset(); document.getElementById('vidId').value = ''; document.getElementById('vidThumbPreview').style.display = 'none';
                state.videos = (await apiCall('admin_get_videos')).data || [];
                renderVideos(); showToast('YouTube video saved and live on website!');
            } catch (err) { showToast(err.message, 'bad'); }
        });

        document.getElementById('galleryForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fileInput = document.getElementById('galFile');
            const payload = {
                id: document.getElementById('galId').value.trim(),
                title: document.getElementById('galTitle').value.trim(),
                caption: document.getElementById('galCaption').value.trim(),
                category: document.getElementById('galCategory').value,
                imageUrl: document.getElementById('galUrl').value.trim(),
                published: document.getElementById('galPublished').value
            };
            if (fileInput.files && fileInput.files[0]) {
                const f = fileInput.files[0];
                if (f.size > MAX_GALLERY_BYTES) { showToast('Image must be under 4 MB.', 'bad'); return; }
                payload.imageFile = { name: f.name, type: f.type, data: await readAsDataURL(f) };
            } else if (!payload.imageUrl) {
                showToast('Please upload a photo file or paste an image URL.', 'bad'); return;
            }
            const btn = e.target.querySelector('button[type="submit"]'); btn.disabled = true; btn.textContent = 'Uploading…';
            try {
                await apiCall('admin_save_gallery', payload);
                e.target.reset(); document.getElementById('galId').value = '';
                state.gallery = (await apiCall('admin_get_gallery')).data || [];
                renderGallery(); showToast('Image saved to Google Drive and published to Gallery!');
            } catch (err) { showToast(err.message, 'bad'); }
            finally { btn.disabled = false; btn.textContent = 'Save Image'; }
        });

        document.getElementById('updateForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiCall('admin_save_update', {
                    id: document.getElementById('updId').value.trim(),
                    text: document.getElementById('updText').value.trim(),
                    priority: document.getElementById('updPriority').value,
                    published: document.getElementById('updPublished').value
                });
                e.target.reset(); document.getElementById('updId').value = '';
                state.updates = (await apiCall('admin_get_updates')).data || [];
                renderUpdates(); showToast('Update published!');
            } catch (err) { showToast(err.message, 'bad'); }
        });

        document.getElementById('noticeForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiCall('admin_save_notice', {
                    id: document.getElementById('ntcId').value.trim(),
                    date: document.getElementById('ntcDate').value,
                    category: document.getElementById('ntcCategory').value,
                    text: document.getElementById('ntcText').value.trim(),
                    published: document.getElementById('ntcPublished').value
                });
                e.target.reset(); document.getElementById('ntcId').value = '';
                state.notices = (await apiCall('admin_get_notices')).data || [];
                renderNotices(); showToast('Notice published!');
            } catch (err) { showToast(err.message, 'bad'); }
        });

        document.getElementById('libraryForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiCall('admin_save_library', {
                    institution: document.getElementById('libInst').value,
                    className: document.getElementById('libClass').value.trim(),
                    subject: document.getElementById('libSubject').value.trim(),
                    category: document.getElementById('libCategory').value,
                    chapterTitle: document.getElementById('libTitle').value.trim(),
                    link: document.getElementById('libLink').value.trim(),
                    published: 'YES'
                });
                e.target.reset(); state.library = (await apiCall('admin_get_library')).data || [];
                renderLibrary(); showToast('Added to E-Library!');
            } catch (err) { showToast(err.message, 'bad'); }
        });

        document.getElementById('resultAdminForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiCall('admin_save_result', {
                    institution: document.getElementById('resInst').value,
                    course: document.getElementById('resCourse').value.trim(),
                    term: document.getElementById('resTerm').value,
                    seatNo: document.getElementById('resSeat').value.trim(),
                    motherName: document.getElementById('resMother').value.trim(),
                    studentName: document.getElementById('resName').value.trim(),
                    totalMarks: document.getElementById('resTotal').value.trim(),
                    percentage: document.getElementById('resPct').value.trim(),
                    grade: document.getElementById('resGrade').value.trim(),
                    published: 'YES'
                });
                e.target.reset(); state.results = (await apiCall('admin_get_results')).data || [];
                renderResults(); showToast('Result published!');
            } catch (err) { showToast(err.message, 'bad'); }
        });

        document.getElementById('userForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiCall('admin_save_user', {
                    displayName: document.getElementById('usrName').value.trim(),
                    email: document.getElementById('usrEmail').value.trim(),
                    role: document.getElementById('usrRole').value,
                    active: document.getElementById('usrActive').value,
                    password: document.getElementById('usrPass').value
                });
                e.target.reset(); state.users = (await apiCall('admin_get_users')).data || [];
                renderUsers(); showToast('User saved in Google Sheet.');
            } catch (err) { showToast(err.message, 'bad'); }
        });

        document.getElementById('settingsForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiCall('admin_save_settings', { settings: {
                    academic_session: document.getElementById('set_academic_session').value.trim(),
                    admissions_open: document.getElementById('set_admissions_open').value,
                    office_phone: document.getElementById('set_office_phone').value.trim(),
                    office_email: document.getElementById('set_office_email').value.trim(),
                    notification_email: document.getElementById('set_notification_email').value.trim(),
                    office_hours: document.getElementById('set_office_hours').value.trim()
                }});
                showToast('Website & notification settings saved!');
            } catch (err) { showToast(err.message, 'bad'); }
        });

        document.getElementById('btnTestEmailPdf')?.addEventListener('click', async (e) => {
            const btn = e.currentTarget, orig = btn.innerHTML;
            btn.disabled = true; btn.textContent = 'Sending test PDF…';
            try {
                const res = await apiCall('admin_test_email');
                showToast('Test email & PDF sent to ' + (res.sentTo || 'notification email') + '!');
            } catch (err) { showToast(err.message, 'bad'); }
            finally { btn.disabled = false; btn.innerHTML = orig; }
        });

        // Live backend health indicator on the sign-in screen
        const healthBadge = document.getElementById('backendHealthBadge');
        if (healthBadge && API_URL) {
            fetch(API_URL + '?action=health')
                .then(r => r.json())
                .then(d => {
                    if (d && (d.status === 'ok' || d.school)) {
                        healthBadge.style.background = '#ecfdf5';
                        healthBadge.style.borderColor = '#86efac';
                        healthBadge.style.color = '#166534';
                        healthBadge.innerHTML = '<i class="fa fa-check-circle" aria-hidden="true"></i><span>Backend Connected</span>';
                    } else {
                        throw new Error('Unexpected response');
                    }
                })
                .catch(() => {
                    healthBadge.style.background = '#fef2f2';
                    healthBadge.style.borderColor = '#fca5a5';
                    healthBadge.style.color = '#991b1b';
                    healthBadge.innerHTML = '<i class="fa fa-triangle-exclamation" aria-hidden="true"></i><span>Unable to reach backend</span>';
                });
        }

        document.getElementById('pwForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiCall('admin_change_password', {
                    currentPassword: document.getElementById('curPw').value,
                    newPassword: document.getElementById('newPw').value
                });
                e.target.reset(); showToast('Password updated!');
            } catch (err) { showToast(err.message, 'bad'); }
        });

        document.getElementById('admModal')?.addEventListener('click', (e) => { if (e.target.id === 'admModal') closeModal(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
        const ntcDate = document.getElementById('ntcDate'); if (ntcDate && !ntcDate.value) ntcDate.value = new Date().toISOString().slice(0, 10);

        try {
            const saved = sessionStorage.getItem(SESSION_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.token && parsed.user) { state.token = parsed.token; state.user = parsed.user; showDashboardView(); return; }
            }
        } catch (_) {}
        showLoginView();
    });
})();
