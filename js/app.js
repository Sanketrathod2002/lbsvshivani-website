/**
 * LBSV Shivani Rasulapur — UI & Dynamic Content Loader
 * Loads Updates, Notices, Gallery Photos & Settings from backend.
 */

document.addEventListener("DOMContentLoaded", () => {
    initMobileMenu();
    initNavbarScrollState();
    initScrollProgressAndTopBtn();
    initGalleryFeatures();
    fetchDynamicData();
    fetchDynamicGallery();
    fetchDynamicSettings();
});

function lbsvEscapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
}

function lbsvSafeUrl(u) {
    try {
        const p = new URL(String(u), location.href);
        return (p.protocol === "https:" || p.protocol === "http:") ? p.href : "#";
    } catch { return "#"; }
}

function initMobileMenu() {
    const toggle = document.getElementById("mobile-menu");
    const navMenu = document.getElementById("nav-menu");
    if (!toggle || !navMenu) return;

    const icon = toggle.querySelector("i");
    const setOpen = (isOpen) => {
        navMenu.classList.toggle("active", isOpen);
        navMenu.classList.toggle("show", isOpen);
        toggle.setAttribute("aria-expanded", String(isOpen));
        if (icon) {
            icon.classList.toggle("fa-bars", !isOpen);
            icon.classList.toggle("fa-times", isOpen);
        }
    };

    toggle.addEventListener("click", (e) => {
        e.stopPropagation();
        setOpen(!(navMenu.classList.contains("active") || navMenu.classList.contains("show")));
    });
    navMenu.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => { if (window.innerWidth <= 1180) setOpen(false); });
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && (navMenu.classList.contains("active") || navMenu.classList.contains("show"))) {
            setOpen(false); toggle.focus();
        }
    });
    document.addEventListener("click", (e) => {
        if (!navMenu.contains(e.target) && !toggle.contains(e.target)) {
            if (navMenu.classList.contains("active") || navMenu.classList.contains("show")) setOpen(false);
        }
    });
}

function initNavbarScrollState() {
    const navbar = document.querySelector(".navbar");
    if (!navbar) return;
    const onScroll = () => navbar.classList.toggle("scrolled", window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
}

function initScrollProgressAndTopBtn() {
    let bar = document.querySelector(".scroll-progress");
    if (!bar) {
        bar = document.createElement("div");
        bar.className = "scroll-progress";
        bar.setAttribute("aria-hidden", "true");
        document.body.prepend(bar);
    }
    let topBtn = document.querySelector(".back-to-top");
    if (!topBtn) {
        topBtn = document.createElement("button");
        topBtn.type = "button";
        topBtn.className = "back-to-top";
        topBtn.setAttribute("aria-label", "Back to top");
        topBtn.innerHTML = '<i class="fa fa-arrow-up" aria-hidden="true"></i>';
        document.body.appendChild(topBtn);
    }
    topBtn.addEventListener("click", () => window.scrollTo(0, 0));
    const update = () => {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.width = (docHeight > 0 ? Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100)) : 0) + "%";
        topBtn.classList.toggle("visible", window.scrollY > 360);
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
}

let lbsvLightboxModal = null;
function ensureLightbox() {
    if (lbsvLightboxModal) return lbsvLightboxModal;
    const modal = document.createElement("div");
    modal.className = "lbsv-lightbox";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Expanded image preview");
    modal.innerHTML = `<button type="button" class="lbsv-lightbox-close" aria-label="Close">&times;</button><figure><img src="" alt=""><figcaption></figcaption></figure>`;
    document.body.appendChild(modal);
    const close = () => { modal.classList.remove("open"); document.body.style.overflow = ""; };
    modal.querySelector(".lbsv-lightbox-close").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal.classList.contains("open")) close(); });
    lbsvLightboxModal = modal;
    return modal;
}

function bindLightboxLink(link) {
    if (link.dataset.lbBound) return;
    const href = link.getAttribute("href") || "";
    if (!href || href.startsWith("#")) return;
    link.dataset.lbBound = "1";
    link.addEventListener("click", (e) => {
        e.preventDefault();
        const modal = ensureLightbox();
        const thumb = link.querySelector("img");
        modal.querySelector("img").src = href;
        modal.querySelector("img").alt = thumb ? thumb.alt : "";
        modal.querySelector("figcaption").textContent = thumb ? thumb.alt : "";
        modal.classList.add("open");
        document.body.style.overflow = "hidden";
    });
}

function initGalleryFeatures() {
    const filterButtons = document.querySelectorAll(".filter-btn[data-filter]");
    if (filterButtons.length) {
        filterButtons.forEach(btn => {
            btn.addEventListener("click", () => {
                const chosen = btn.dataset.filter;
                filterButtons.forEach(b => {
                    b.classList.toggle("active", b === btn);
                    b.setAttribute("aria-pressed", String(b === btn));
                });
                document.querySelectorAll("[data-category]").forEach(item => {
                    item.hidden = !(chosen === "all" || item.dataset.category === chosen);
                });
            });
        });
    }
    document.querySelectorAll(".life-card a[href], .gallery-photo[href], .mosaic-card a[href]").forEach(bindLightboxLink);
}

async function fetchDynamicData() {
    const tickerTrack = document.getElementById("dynamic-ticker");
    const noticesElement = document.getElementById("dynamic-notices");
    if ((!tickerTrack && !noticesElement) || !window.LBSV_API_URL) return;
    try {
        const res = await fetch(window.LBSV_API_URL + "?action=updates");
        if (!res.ok) return;
        const data = await res.json();
        if (tickerTrack && Array.isArray(data.updates) && data.updates.length) {
            tickerTrack.innerHTML = data.updates.filter(i => i && i.text)
                .map(i => `<span>${lbsvEscapeHTML(i.text)}</span>`)
                .join('<span class="ticker-sep" aria-hidden="true"></span>');
        }
        if (noticesElement && Array.isArray(data.notices) && data.notices.length) {
            noticesElement.innerHTML = "";
            data.notices.filter(n => n && n.text).forEach(n => {
                const li = document.createElement("li");
                li.innerHTML = `<span class="notice-badge">${lbsvEscapeHTML(n.category || "Notice")}</span>${lbsvEscapeHTML(n.text)}`;
                noticesElement.appendChild(li);
            });
        }
    } catch (_) {}
}

/** Dynamically appends admin-uploaded Gallery photos from Google Sheet/Drive */
async function fetchDynamicGallery() {
    const grid = document.querySelector(".life-grid[data-dynamic-gallery]");
    if (!grid || !window.LBSV_API_URL) return;
    try {
        const res = await fetch(window.LBSV_API_URL + "?action=gallery");
        if (!res.ok) return;
        const data = await res.json();
        if (!Array.isArray(data.images) || !data.images.length) return;
        const activeFilterBtn = document.querySelector(".filter-btn.active");
        const activeFilter = activeFilterBtn ? activeFilterBtn.dataset.filter : "all";
        data.images.forEach(img => {
            if (!img || !img.url) return;
            const cat = ["campus", "achievements", "culture"].includes(String(img.category).toLowerCase())
                ? String(img.category).toLowerCase() : "campus";
            const article = document.createElement("article");
            article.className = "life-card";
            article.dataset.category = cat;
            article.hidden = !(activeFilter === "all" || activeFilter === cat);
            const url = lbsvSafeUrl(img.url);
            article.innerHTML = `<a href="${lbsvEscapeHTML(url)}"><img src="${lbsvEscapeHTML(url)}" alt="${lbsvEscapeHTML(img.caption || img.title)}" loading="lazy"></a><div><h3>${lbsvEscapeHTML(img.title)}</h3><p>${lbsvEscapeHTML(img.caption || "")}</p></div>`;
            grid.prepend(article);
            bindLightboxLink(article.querySelector("a"));
        });
    } catch (_) {}
}

/** Applies optional admin-managed school settings (phone/email/hours) */
async function fetchDynamicSettings() {
    if (!window.LBSV_API_URL) return;
    try {
        const res = await fetch(window.LBSV_API_URL + "?action=settings");
        if (!res.ok) return;
        const data = await res.json();
        const s = data.settings || {};
        if (s.office_phone) {
            document.querySelectorAll('[data-setting="office_phone"]').forEach(el => {
                el.textContent = s.office_phone;
                if (el.tagName === "A") el.href = "tel:" + s.office_phone.replace(/\s+/g, "");
            });
        }
        if (s.office_email) {
            document.querySelectorAll('[data-setting="office_email"]').forEach(el => {
                el.textContent = s.office_email;
                if (el.tagName === "A") el.href = "mailto:" + s.office_email;
            });
        }
    } catch (_) {}
}
