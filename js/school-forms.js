/**
 * LBSV Shivani Rasulapur — Enterprise Admission & Contact Form Handler
 * Supports Student Photo upload, optional Supporting Document attachments,
 * client-side size/type validation, idempotency requestId, and receipt card.
 */

(function () {
    const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
    const MAX_DOC_BYTES = 5 * 1024 * 1024;
    const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const ALLOWED_DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

    function readAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Could not read file: ' + file.name));
            reader.readAsDataURL(file);
        });
    }

    function formatBytes(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function showFeedback(form, message, type, receiptInfo) {
        let box = form.querySelector('.form-feedback');
        if (!box) {
            box = document.createElement('div');
            box.className = 'form-feedback';
            box.setAttribute('role', 'status');
            box.setAttribute('aria-live', 'polite');
            form.appendChild(box);
        }
        const iconMap = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            info: 'fa-info-circle'
        };
        box.className = `form-feedback show ${type}`;
        box.innerHTML = `<i class="fa ${iconMap[type] || 'fa-info-circle'}" aria-hidden="true"></i><div class="feedback-body"></div>`;
        const body = box.querySelector('.feedback-body');
        const p = document.createElement('div');
        p.textContent = message;
        body.appendChild(p);

        if (receiptInfo && receiptInfo.reference) {
            const details = document.createElement('div');
            details.style.marginTop = '8px';
            details.style.fontWeight = '700';
            details.textContent = 'Reference ID: ' + receiptInfo.reference + (receiptInfo.submittedAt ? '  |  Submitted: ' + receiptInfo.submittedAt : '');
            body.appendChild(details);
        }
        box.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    }

    // Live Student Photo Preview & Clear Button
    const photoInput = document.getElementById('studentPhoto');
    const photoPreviewImg = document.getElementById('photoPreviewImg');
    const photoPlaceholder = document.getElementById('photoPlaceholder');
    const photoMeta = document.getElementById('photoMeta');
    const clearPhotoBtn = document.getElementById('clearPhotoBtn');

    if (photoInput && photoPreviewImg && photoPlaceholder) {
        const resetPhoto = () => {
            photoInput.value = '';
            photoPreviewImg.src = '';
            photoPreviewImg.style.display = 'none';
            photoPlaceholder.style.display = 'flex';
            if (photoMeta) photoMeta.textContent = 'JPG, PNG or WebP (Max 3 MB) — Not mandatory, recommended for Admission PDF.';
            if (clearPhotoBtn) clearPhotoBtn.style.display = 'none';
        };
        photoInput.addEventListener('change', () => {
            const file = photoInput.files && photoInput.files[0];
            if (!file) { resetPhoto(); return; }
            if (!ALLOWED_PHOTO_TYPES.includes(file.type.toLowerCase())) {
                alert('Please select a JPG, PNG, or WebP image for the student photo.');
                resetPhoto();
                return;
            }
            if (file.size > MAX_PHOTO_BYTES) {
                alert('Student photo must be smaller than 3 MB. Selected file is ' + formatBytes(file.size) + '.');
                resetPhoto();
                return;
            }
            const reader = new FileReader();
            reader.onload = (e) => {
                photoPreviewImg.src = e.target.result;
                photoPreviewImg.style.display = 'block';
                photoPlaceholder.style.display = 'none';
                if (photoMeta) photoMeta.textContent = `${file.name} (${formatBytes(file.size)})`;
                if (clearPhotoBtn) clearPhotoBtn.style.display = 'inline-flex';
            };
            reader.readAsDataURL(file);
        });
        if (clearPhotoBtn) clearPhotoBtn.addEventListener('click', resetPhoto);
    }

    // Show selected filenames for optional document attachments
    document.querySelectorAll('.doc-file-input').forEach(input => {
        const labelEl = document.getElementById(input.dataset.metaTarget);
        input.addEventListener('change', () => {
            const file = input.files && input.files[0];
            if (!file) {
                if (labelEl) labelEl.textContent = 'Optional — PDF, JPG, PNG or WebP (Max 5 MB)';
                return;
            }
            if (!ALLOWED_DOC_TYPES.includes(file.type.toLowerCase())) {
                alert('Unsupported document format. Please upload PDF, JPG, PNG, or WebP.');
                input.value = '';
                if (labelEl) labelEl.textContent = 'Optional — PDF, JPG, PNG or WebP (Max 5 MB)';
                return;
            }
            if (file.size > MAX_DOC_BYTES) {
                alert('File exceeds 5 MB limit: ' + formatBytes(file.size));
                input.value = '';
                if (labelEl) labelEl.textContent = 'Optional — PDF, JPG, PNG or WebP (Max 5 MB)';
                return;
            }
            if (labelEl) labelEl.textContent = `Selected: ${file.name} (${formatBytes(file.size)})`;
        });
    });

    // Submit Handler for Admission & Contact Forms
    document.querySelectorAll('#admissionForm, #contactForm').forEach(form => {
        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (!window.LBSV_API_URL) {
                showFeedback(
                    form,
                    'Online submissions are not connected yet. Paste your deployed Apps Script Web App URL into js/site-config.js, or contact admin@lbsvshivani.com / +91 9423018596.',
                    'info'
                );
                return;
            }

            const button = form.querySelector('[type="submit"]');
            const originalHTML = button ? button.innerHTML : '';
            if (button) {
                button.disabled = true;
                button.innerHTML = '<i class="fa fa-hourglass-half" aria-hidden="true"></i> <span>Submitting &amp; generating PDF…</span>';
            }

            try {
                form.dataset.requestId ||= (crypto.randomUUID ? ('REQ-' + crypto.randomUUID().slice(0, 12).toUpperCase()) : ('REQ-' + Date.now()));
                const fd = new FormData(form);
                const payload = {
                    action: form.id === 'admissionForm' ? 'admission' : 'contact',
                    requestId: form.dataset.requestId
                };

                fd.forEach((value, key) => {
                    if (typeof value === 'string') payload[key] = value.trim();
                });

                // Combine First / Middle / Last Name into studentName for backend Sheet, Email & PDF compatibility
                if (form.id === 'admissionForm') {
                    const nameParts = [payload.firstName, payload.middleName, payload.lastName]
                        .map(s => String(s || '').trim())
                        .filter(Boolean);
                    if (!payload.firstName || !payload.lastName) {
                        throw new Error('Please enter both First Name and Last Name / Surname.');
                    }
                    payload.studentName = nameParts.join(' ');
                }

                // Encode optional student photo
                if (form.id === 'admissionForm' && photoInput && photoInput.files && photoInput.files[0]) {
                    const f = photoInput.files[0];
                    payload.studentPhoto = {
                        name: f.name,
                        type: f.type,
                        data: await readAsDataURL(f)
                    };
                }

                // Encode optional supporting document attachments
                if (form.id === 'admissionForm') {
                    const attachments = [];
                    const docInputs = form.querySelectorAll('.doc-file-input');
                    for (const inp of docInputs) {
                        if (inp.files && inp.files[0]) {
                            const f = inp.files[0];
                            attachments.push({
                                label: inp.dataset.docLabel || inp.name,
                                name: f.name,
                                type: f.type,
                                data: await readAsDataURL(f)
                            });
                        }
                    }
                    if (attachments.length) payload.attachments = attachments;
                }

                // Use text/plain to avoid CORS preflight failure with Google Apps Script Web Apps
                const response = await fetch(window.LBSV_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(payload)
                });
                const result = await response.json();
                if (result.status !== 'success') {
                    throw new Error(result.message || 'Submission could not be completed.');
                }

                const msg = form.id === 'admissionForm'
                    ? 'Your Admission Application has been saved to Google Drive with a formatted PDF and sent to the school office email.'
                    : 'Your message has been received and a formatted PDF record has been emailed to the school office.';
                showFeedback(form, msg, 'success', {
                    reference: result.reference,
                    submittedAt: result.submittedAt
                });

                form.reset();
                delete form.dataset.requestId;
                if (photoPreviewImg && photoPlaceholder) {
                    photoPreviewImg.src = '';
                    photoPreviewImg.style.display = 'none';
                    photoPlaceholder.style.display = 'flex';
                    if (clearPhotoBtn) clearPhotoBtn.style.display = 'none';
                    if (photoMeta) photoMeta.textContent = 'JPG, PNG or WebP (Max 3 MB) — Not mandatory, recommended for Admission PDF.';
                }
                form.querySelectorAll('.doc-file-meta').forEach(el => {
                    el.textContent = 'Optional — PDF, JPG, PNG or WebP (Max 5 MB)';
                });
            } catch (error) {
                showFeedback(
                    form,
                    error.message || 'Receipt could not be confirmed. Please retry or contact admin@lbsvshivani.com / +91 9423018596.',
                    'error'
                );
            } finally {
                if (button) {
                    button.disabled = false;
                    button.innerHTML = originalHTML;
                }
            }
        });
    });
})();
