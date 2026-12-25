/**
 * ============================================================================
 * app.js — Main Application Controller
 * ============================================================================
 */

(function () {
    const state = {
        lang: "en",
        scope: "India",
        countryQuery: "United States",
        cancerQuery: "",
        primaryCancerType: "",
        locationQuery: "",
        sectorQuery: "",
        pmjayOnly: false,
        trialOnly: false,
        treatmentQuery: "",
        deptQuery: "",
        selectedHospitalFilter: "",
        selectedTrialFilter: "",
        activeSectorPill: "",
        userCoords: null,
        carePlan: null,
        groundedDomains: [],
        hospitals: [],
        trials: [],
        savedHospitals: [],
        savedTrials: [],
        map: null,
        markerLayer: null
    };

    try {
        state.savedHospitals = JSON.parse(localStorage.getItem("cci_saved_hospitals") || "[]");
        state.savedTrials = JSON.parse(localStorage.getItem("cci_saved_trials") || "[]");
        state.lang = localStorage.getItem("ccn_lang") || "en";
    } catch {}

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    let toastTimer = null;
    function showToast(msg) {
        const el = document.getElementById("toast");
        el.textContent = msg;
        el.classList.remove("hidden");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
    }

    function copyTextSafe(text) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand("copy");
            showToast("Copied to clipboard!");
        } catch {
            showToast("Could not copy automatically.");
        }
        document.body.removeChild(ta);
    }

    function haversineKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
        return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }

    function persistShortlist() {
        try {
            localStorage.setItem("cci_saved_hospitals", JSON.stringify(state.savedHospitals));
            localStorage.setItem("cci_saved_trials", JSON.stringify(state.savedTrials));
        } catch {}
        document.getElementById("shortlistCount").textContent =
            String(state.savedHospitals.length + state.savedTrials.length);
    }

    function getActiveCountryLabel() {
        if (state.scope === "India") return "India";
        if (state.scope === "World") return "Worldwide";
        const sel = document.getElementById("countrySelect").value;
        if (sel === "Other (Type Country)") {
            return document.getElementById("customCountryInput").value.trim() || "International";
        }
        return sel || "United States";
    }

    function populateStarterLists() {
        const addOpts = (id, items) => {
            const sel = document.getElementById(id);
            items.forEach(item => {
                const opt = document.createElement("option");
                opt.value = item;
                opt.textContent = item;
                sel.appendChild(opt);
            });
        };
        addOpts("listCancerSelect", window.CCN_CONFIG.CURATED_CANCERS);
        addOpts("listTreatmentSelect", window.CCN_CONFIG.CURATED_TREATMENTS);
        addOpts("listDeptSelect", window.CCN_CONFIG.CURATED_DEPARTMENTS);
        addOpts("countrySelect", window.CCN_CONFIG.POPULAR_COUNTRIES);
    }

    function refreshDynamicHospitalList() {
        const sel = document.getElementById("listHospitalSelect");
        const prev = sel.value;
        sel.innerHTML = '<option value="">-- All Discovered Hospitals --</option>';
        const seen = new Set();
        state.hospitals.forEach(h => {
            if (h.name && !seen.has(h.name)) {
                seen.add(h.name);
                const opt = document.createElement("option");
                opt.value = h.name;
                opt.textContent = `${h.name} (${h.city || h.country || ""})`;
                sel.appendChild(opt);
            }
        });
        if (seen.has(prev)) sel.value = prev;
    }

    function renderFinancialAid() {
        const grid = document.getElementById("aidCardsGrid");
        if (state.scope === "India") {
            grid.innerHTML = `
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-extrabold text-slate-900">Ayushman Bharat (PM-JAY)</h3>
                    <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">Up to ₹5 lakh/year cashless coverage for eligible families across empaneled government and private cancer hospitals in India.</p>
                    <a href="https://hospitals.pmjay.gov.in/" target="_blank" rel="noopener noreferrer" class="inline-block mt-3 text-xs font-bold text-brand-700 hover:underline">Verify Empaneled Hospitals &nearr;</a>
                </div>
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-extrabold text-slate-900">Rashtriya Arogya Nidhi (RAN) &amp; HMCPF</h3>
                    <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">Central Government financial assistance (up to ₹15 lakh) for eligible patients treated at Government Super-Speciality &amp; Regional Cancer Centres.</p>
                    <a href="https://mohfw.gov.in/" target="_blank" rel="noopener noreferrer" class="inline-block mt-3 text-xs font-bold text-brand-700 hover:underline">MoHFW Guidelines &nearr;</a>
                </div>
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-extrabold text-slate-900">Pharma Patient Assistance Programs (PAPs)</h3>
                    <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">Ask the hospital's Medical Social Worker (MSW) about manufacturer PAPs for targeted/immunotherapy drugs and Indian Cancer Society support.</p>
                    <a href="https://www.indiancancersociety.org/" target="_blank" rel="noopener noreferrer" class="inline-block mt-3 text-xs font-bold text-brand-700 hover:underline">Indian Cancer Society &nearr;</a>
                </div>
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-extrabold text-slate-900">ORS Online Govt OPD Portal</h3>
                    <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">Book AIIMS and Government hospital OPD appointments online directly through India's official ORS portal.</p>
                    <a href="https://ors.gov.in/" target="_blank" rel="noopener noreferrer" class="inline-block mt-3 text-xs font-bold text-brand-700 hover:underline">Open ORS Portal &nearr;</a>
                </div>`;
        } else {
            grid.innerHTML = `
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-extrabold text-slate-900">International Second Opinions (Remote)</h3>
                    <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">Top global centers (MD Anderson, MSKCC, Mayo Clinic, Royal Marsden, Gustave Roussy, Tata Memorial Navya) offer remote pathology &amp; tumor-board second opinions without needing to travel first.</p>
                </div>
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-extrabold text-slate-900">Global Clinical Trial Access</h3>
                    <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">Many Phase II/III clinical trials cover study drugs and trial-related tests at zero cost. Check both ClinicalTrials.gov and the WHO ICTRP global registry.</p>
                    <a href="https://trialsearch.who.int/" target="_blank" rel="noopener noreferrer" class="inline-block mt-3 text-xs font-bold text-brand-700 hover:underline">Open WHO ICTRP Registry &nearr;</a>
                </div>
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-extrabold text-slate-900">Hospital Financial Assistance &amp; Charity Care</h3>
                    <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">Non-profit and academic cancer centers worldwide maintain International Patient Services and Charity Care / sliding-scale financial counselors — always ask for a written cost estimate before travel.</p>
                </div>
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-extrabold text-slate-900">Global Cancer Advocacy &amp; Foundations</h3>
                    <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">Disease-specific foundations (e.g., Melanoma Research Foundation, LLS, CancerCare, UICC) provide free patient navigation, travel grants, and drug co-pay aid.</p>
                    <a href="https://www.uicc.org/" target="_blank" rel="noopener noreferrer" class="inline-block mt-3 text-xs font-bold text-brand-700 hover:underline">UICC Global Cancer Network &nearr;</a>
                </div>`;
        }
    }

    function ensureMap() {
        if (state.map) {
            setTimeout(() => state.map.invalidateSize(), 180);
            return;
        }
        state.map = L.map("careMap", { scrollWheelZoom: false }).setView([22.5, 79.0], 4);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors"
        }).addTo(state.map);
        state.markerLayer = L.layerGroup().addTo(state.map);
    }

    function updateMap(hospitals) {
        const mapModal = document.getElementById("mapModal");
        if (!mapModal || mapModal.classList.contains("hidden")) return;
        ensureMap();
        state.markerLayer.clearLayers();
        const bounds = [];

        hospitals.forEach(h => {
            const lat = Number(h.lat);
            const lng = Number(h.lng);
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85 || Math.abs(lng) > 180) return;

            const isTrial = /trial/i.test(h.matchBasis || "");
            const color = isTrial
                ? "#4f46e5"
                : /gov|public/i.test(h.category || "")
                    ? "#059669"
                    : /trust|non-profit|nonprofit/i.test(h.category || "")
                        ? "#d97706"
                        : "#0284c7";

            const site = window.resolveHospitalWebsite(h, state.groundedDomains);
            const marker = L.circleMarker([lat, lng], {
                radius: 8,
                fillColor: color,
                color: "#ffffff",
                weight: 2,
                opacity: 1,
                fillOpacity: 0.92
            });

            marker.bindPopup(`
                <div style="min-width:190px;font-family:Inter,sans-serif;">
                    <div style="font-weight:800;font-size:13px;color:#0f172a;">${escapeHtml(h.name)}</div>
                    <div style="font-size:11px;color:#475569;margin-top:2px;">${escapeHtml([h.city, h.state, h.country].filter(Boolean).join(", "))}</div>
                    <div style="font-size:11px;color:#0f766e;font-weight:600;margin-top:4px;">${escapeHtml(h.department || "Oncology")}</div>
                    <div style="margin-top:6px;">
                        <a href="${escapeHtml(site.url)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;font-weight:700;color:#0d9488;text-decoration:underline;">
                            ${site.isSearchFallback ? "Find Official Website" : "Official Website"} &nearr;
                        </a>
                    </div>
                </div>
            `);
            marker.addTo(state.markerLayer);
            bounds.push([lat, lng]);
        });

        state.trials.forEach(t => {
            (t.sites || []).forEach(s => {
                if (Number.isFinite(s.lat) && Number.isFinite(s.lng)) {
                    L.circleMarker([s.lat, s.lng], {
                        radius: 6,
                        fillColor: "#4f46e5",
                        color: "#ffffff",
                        weight: 1.5,
                        fillOpacity: 0.85
                    }).bindPopup(`
                        <div style="min-width:180px;font-family:Inter,sans-serif;">
                            <div style="font-size:10px;font-weight:800;color:#4f46e5;">CLINICAL TRIAL SITE</div>
                            <div style="font-weight:700;font-size:12px;color:#0f172a;">${escapeHtml(s.facility)}</div>
                            <div style="font-size:11px;color:#475569;">${escapeHtml([s.city, s.country].filter(Boolean).join(", "))}</div>
                            <a href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;font-weight:700;color:#4f46e5;">${escapeHtml(t.nctId)} &nearr;</a>
                        </div>
                    `).addTo(state.markerLayer);
                    bounds.push([s.lat, s.lng]);
                }
            });
        });

        setTimeout(() => {
            if (!state.map) return;
            state.map.invalidateSize();
            if (bounds.length > 0) {
                state.map.fitBounds(bounds, { padding: [30, 30], maxZoom: state.scope === "World" ? 4 : 9 });
            } else {
                state.map.setView(state.scope === "India" ? [22.5, 79.0] : [20, 10], state.scope === "India" ? 5 : 2);
            }
        }, 180);
    }

    function getFilteredHospitals() {
        let list = [...state.hospitals];
        if (state.activeSectorPill) {
            list = list.filter(h => new RegExp(state.activeSectorPill, "i").test(h.category || ""));
        }
        if (state.selectedHospitalFilter) {
            list = list.filter(h => h.name === state.selectedHospitalFilter);
        }
        if (state.selectedTrialFilter === "TRIAL_SITES_ONLY") {
            list = list.filter(h => /trial/i.test(h.matchBasis || "") || /trial/i.test((h.treatmentsOffered || []).join(" ")));
        }
        if (state.userCoords) {
            list = list.map(h => {
                const lat = Number(h.lat), lng = Number(h.lng);
                const dist = (Number.isFinite(lat) && Number.isFinite(lng))
                    ? haversineKm(state.userCoords.lat, state.userCoords.lng, lat, lng)
                    : null;
                return { ...h, _distanceKm: dist };
            }).sort((a, b) => (a._distanceKm ?? 999999) - (b._distanceKm ?? 999999));
        }
        return list;
    }

    function renderHospitals() {
        const grid = document.getElementById("hospitalsGrid");
        const filtered = getFilteredHospitals();
        document.getElementById("tabCountHospitals").textContent = String(filtered.length);
        document.getElementById("hospitalFilterSummary").textContent =
            `Showing ${filtered.length} qualified hospital${filtered.length === 1 ? "" : "s"} (${getActiveCountryLabel()})`;

        updateMap(filtered);

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center">
                    <p class="text-sm font-bold text-slate-700">No hospitals match the current filter.</p>
                    <p class="text-xs text-slate-500 mt-1">Switch sector back to "All", try "+ Load More Qualified Hospitals", or expand to Worldwide.</p>
                </div>`;
            return;
        }

        grid.innerHTML = filtered.map(h => {
            const origIndex = state.hospitals.findIndex(item => item.name === h.name);
            const isSaved = state.savedHospitals.some(s => s.name === h.name);
            const siteInfo = window.resolveHospitalWebsite(h, state.groundedDomains);
            const searchFallback = `https://www.google.com/search?q=${encodeURIComponent([h.name, h.city, h.country, "official website"].filter(Boolean).join(" "))}`;
            const doctors = Array.isArray(h.doctors) ? h.doctors : [];
            const treatments = Array.isArray(h.treatmentsOffered) ? h.treatmentsOffered : [];
            const schemes = Array.isArray(h.schemes) ? h.schemes : [];

            const sectorBadge = /gov|public/i.test(h.category || "")
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : /trust|non-profit|nonprofit/i.test(h.category || "")
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-sky-50 text-sky-800 border-sky-200";

            const matchBasis = h.matchBasis || "Treats Specific Subtype";
            const matchBadge = /trial/i.test(matchBasis)
                ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                : /primary/i.test(matchBasis)
                    ? "bg-slate-100 text-slate-700 border-slate-200"
                    : "bg-teal-50 text-teal-800 border-teal-200";

            const locText = [h.city, h.state, h.country].filter(Boolean).join(", ");

            return `
            <article class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div class="space-y-3">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${sectorBadge}">${escapeHtml(h.category || "Hospital")}</span>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${matchBadge}">${escapeHtml(matchBasis)}</span>
                                ${h.pmjay && state.scope === "India" ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white">PM-JAY</span>` : ""}
                                ${Number.isFinite(h._distanceKm) ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-white">${h._distanceKm} km</span>` : ""}
                            </div>
                            <h3 class="text-base font-extrabold text-slate-900 leading-snug">${escapeHtml(h.name)}</h3>
                            <p class="text-xs text-slate-500 mt-0.5">&#128205; ${escapeHtml(locText)}</p>
                        </div>
                        <button type="button" data-save-hospital="${origIndex}"
                            class="save-hosp-btn shrink-0 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${isSaved ? "bg-brand-600 text-white border-brand-600" : "bg-slate-50 hover:bg-brand-50 text-slate-700 border-slate-200"}">
                            ${isSaved ? "&#9733; Saved" : "&#9734; Save"}
                        </button>
                    </div>

                    <div class="p-3 rounded-xl bg-brand-50/70 border border-brand-100">
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-brand-700">Matched Department / DMG</div>
                        <div class="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">${escapeHtml(h.department || "Oncology Department")}</div>
                        ${h.whyRecommended ? `<p class="text-xs text-slate-600 mt-1">${escapeHtml(h.whyRecommended)}</p>` : ""}
                    </div>

                    ${treatments.length ? `
                    <div>
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Treatments Offered Here</div>
                        <div class="flex flex-wrap gap-1.5">
                            ${treatments.map(t => `<span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold">${escapeHtml(t)}</span>`).join("")}
                        </div>
                    </div>` : ""}

                    <div>
                        <div class="flex items-center justify-between gap-2 mb-1.5">
                            <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Relevant Department Doctors (${doctors.length})</span>
                            <button type="button" data-more-doctors="${origIndex}" class="more-doctors-btn text-[11px] font-bold text-brand-700 hover:underline">
                                + Find More Doctors
                            </button>
                        </div>
                        <div class="space-y-2">
                            ${doctors.length ? doctors.map(d => `
                                <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                                    <div class="flex flex-wrap items-baseline justify-between gap-1">
                                        <span class="text-xs font-extrabold text-slate-900">${escapeHtml(d.name)}</span>
                                        ${d.department ? `<span class="text-[10px] font-bold text-brand-700">${escapeHtml(d.department)}</span>` : ""}
                                    </div>
                                    ${d.role ? `<div class="text-[11px] text-slate-600 font-medium">${escapeHtml(d.role)}</div>` : ""}
                                    ${d.focus ? `<div class="text-[11px] text-slate-600 mt-0.5"><span class="font-semibold text-slate-700">Focus:</span> ${escapeHtml(d.focus)}</div>` : ""}
                                    ${d.bookingInfo ? `<div class="text-[11px] text-emerald-700 mt-0.5"><span class="font-semibold">Booking:</span> ${escapeHtml(d.bookingInfo)}</div>` : ""}
                                </div>
                            `).join("") : `<p class="text-xs text-slate-500">Tap "+ Find More Doctors" to load relevant specialists.</p>`}
                        </div>
                    </div>

                    ${schemes.length ? `
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-[10px] font-bold uppercase text-slate-400">Schemes:</span>
                        ${schemes.map(s => `<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[10px] font-semibold">${escapeHtml(s)}</span>`).join("")}
                    </div>` : ""}
                </div>

                <!-- Verified Website Links -->
                <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="flex flex-wrap items-center gap-3">
                        ${h.phone ? `<a href="tel:${escapeHtml(h.phone)}" class="font-semibold text-slate-700 hover:text-brand-700">&#128222; ${escapeHtml(h.phone)}</a>` : ""}
                        <a href="${escapeHtml(siteInfo.url)}" target="_blank" rel="noopener noreferrer" class="font-bold text-brand-700 hover:underline">
                            ${siteInfo.verified ? "Official Website ✓" : "Find Official Website"} &nearr;
                        </a>
                        ${siteInfo.verified ? `<a href="${escapeHtml(searchFallback)}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-slate-500 hover:text-brand-700 hover:underline">Google</a>` : ""}
                    </div>
                    <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([h.name, h.city, h.country].filter(Boolean).join(" "))}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-semibold text-slate-500 hover:text-slate-800">
                        Directions &rarr;
                    </a>
                </div>
            </article>`;
        }).join("");

        grid.querySelectorAll(".save-hosp-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const hosp = state.hospitals[Number(btn.getAttribute("data-save-hospital"))];
                if (!hosp) return;
                const i = state.savedHospitals.findIndex(s => s.name === hosp.name);
                if (i >= 0) {
                    state.savedHospitals.splice(i, 1);
                    showToast("Removed from Care Plan");
                } else {
                    state.savedHospitals.push(hosp);
                    showToast("Saved to Care Plan");
                }
                persistShortlist();
                renderHospitals();
            });
        });

        grid.querySelectorAll(".more-doctors-btn").forEach(btn => {
            btn.addEventListener("click", () => handleFindMoreDoctors(Number(btn.getAttribute("data-more-doctors")), btn));
        });
    }

    function renderTreatmentsAndTests() {
        const plan = state.carePlan || {};
        const treatments = Array.isArray(plan.allTreatments) ? plan.allTreatments : [];
        const tests = Array.isArray(plan.essentialTests) ? plan.essentialTests : [];
        const questions = Array.isArray(plan.questionsForDoctor) ? plan.questionsForDoctor : [];

        document.getElementById("tabCountTreatments").textContent = String(treatments.length);

        document.getElementById("treatmentsList").innerHTML = treatments.length
            ? treatments.map(t => {
                const avail = t.availabilityInRegion || t.availabilityInIndia || "Select Apex Centers";
                const availClass = /widely/i.test(avail)
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : /trial|emerging/i.test(avail)
                        ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                        : "bg-amber-50 text-amber-800 border-amber-200";
                return `
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-[10px] font-extrabold uppercase tracking-wider text-brand-700">${escapeHtml(t.category || "Therapy")}</span>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${availClass}">${escapeHtml(avail)}</span>
                    </div>
                    <div class="text-sm font-extrabold text-slate-900 mt-1">${escapeHtml(t.name)}</div>
                    <p class="text-xs text-slate-600 mt-1 leading-relaxed">${escapeHtml(t.details || "")}</p>
                </div>`;
            }).join("")
            : `<p class="text-xs text-slate-500">No treatment details loaded yet.</p>`;

        document.getElementById("testsList").innerHTML = tests.length
            ? tests.map(test => `
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs font-extrabold text-slate-900">${escapeHtml(test.name)}</div>
                    <p class="text-[11px] text-slate-600 mt-0.5">${escapeHtml(test.why || "")}</p>
                </div>`).join("")
            : `<p class="text-xs text-slate-500">Ask your oncologist about pathology review &amp; molecular biomarker profiling.</p>`;

        document.getElementById("questionsList").innerHTML = questions.length
            ? questions.map(q => `<li>${escapeHtml(q)}</li>`).join("")
            : `<li>What is the exact stage and biomarker profile of this cancer?</li>`;
    }

    function renderClinicalTrials() {
        const container = document.getElementById("trialsList");
        let trials = [...state.trials];

        if (state.selectedTrialFilter === "RECRUITING") {
            trials = trials.filter(t => t.status === "RECRUITING");
        } else if (state.selectedTrialFilter === "ACTIVE_NOT_RECRUITING") {
            trials = trials.filter(t => t.status === "ACTIVE_NOT_RECRUITING");
        }

        document.getElementById("tabCountTrials").textContent = String(trials.length);
        document.getElementById("trialTipsText").textContent =
            state.carePlan?.trialTips ||
            state.carePlan?.indianTrialTips ||
            "Live clinical trials are fetched directly from ClinicalTrials.gov.";

        if (trials.length === 0) {
            container.innerHTML = `
                <div class="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2">
                    <p class="text-sm font-bold text-slate-800">No matching trials found in ${escapeHtml(getActiveCountryLabel())} right now.</p>
                    <p class="text-xs text-slate-500">Try expanding your search scope to <strong>Worldwide</strong> or check the CTRI / WHO ICTRP registries above.</p>
                </div>`;
            return;
        }

        container.innerHTML = trials.map((t, idx) => {
            const isSaved = state.savedTrials.some(s => s.nctId === t.nctId);
            const statusClass = t.status === "RECRUITING"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-slate-100 text-slate-700 border-slate-200";
            return `
            <article class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-2.5">
                <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${statusClass}">${escapeHtml(t.status.replace(/_/g, " "))}</span>
                        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-800">${escapeHtml(t.nctId)}</span>
                        <span class="text-[11px] font-semibold text-slate-500">${escapeHtml(t.phases)}</span>
                    </div>
                    <button type="button" data-save-trial="${idx}"
                        class="save-trial-btn px-2.5 py-1 rounded-lg border text-xs font-bold ${isSaved ? "bg-indigo-600 text-white border-indigo-600" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50"}">
                        ${isSaved ? "&#9733; Saved" : "&#9734; Save Trial"}
                    </button>
                </div>

                <h4 class="text-sm font-extrabold text-slate-900 leading-snug">${escapeHtml(t.title)}</h4>

                ${t.interventions.length ? `
                <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[10px] font-bold uppercase text-slate-400">Interventions:</span>
                    ${t.interventions.map(iv => `<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">${escapeHtml(iv)}</span>`).join("")}
                </div>` : ""}

                ${t.sites.length ? `
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 mb-1">Participating Hospitals / Sites (${t.sites.length})</div>
                    <ul class="space-y-1 text-xs text-slate-700">
                        ${t.sites.slice(0, 6).map(s => `<li><span class="font-bold">${escapeHtml(s.facility)}</span>${s.city ? " — " + escapeHtml(s.city) : ""}${s.country ? ", " + escapeHtml(s.country) : ""}</li>`).join("")}
                    </ul>
                </div>` : ""}

                <div class="pt-1">
                    <a href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-indigo-700 hover:underline">
                        View Full Protocol &amp; Eligibility on ClinicalTrials.gov &nearr;
                    </a>
                </div>
            </article>`;
        }).join("");

        container.querySelectorAll(".save-trial-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const t = trials[Number(btn.getAttribute("data-save-trial"))];
                if (!t) return;
                const i = state.savedTrials.findIndex(s => s.nctId === t.nctId);
                if (i >= 0) {
                    state.savedTrials.splice(i, 1);
                    showToast("Removed trial from Care Plan");
                } else {
                    state.savedTrials.push(t);
                    showToast("Saved trial to Care Plan");
                }
                persistShortlist();
                renderClinicalTrials();
            });
        });
    }

    async function runFullSearch() {
        const cancer = document.getElementById("cancerInput").value.trim();
        if (!cancer) {
            showToast("Please enter a cancer type to search.");
            return;
        }

        state.cancerQuery = cancer;
        state.countryQuery = getActiveCountryLabel();
        state.locationQuery = document.getElementById("locationInput").value.trim();
        state.sectorQuery = document.getElementById("sectorSelect").value;
        state.pmjayOnly = state.scope === "India" && document.getElementById("pmjayCheckbox").checked;
        state.trialOnly = document.getElementById("trialOnlyCheckbox").checked;
        state.treatmentQuery = document.getElementById("listTreatmentSelect").value;
        state.deptQuery = document.getElementById("listDeptSelect").value;
        state.selectedHospitalFilter = "";
        state.activeSectorPill = "";
        document.getElementById("listHospitalSelect").value = "";

        document.getElementById("welcomeState").classList.add("hidden");
        document.getElementById("errorBanner").classList.add("hidden");
        document.getElementById("noticeBanner").classList.add("hidden");
        document.getElementById("resultsContainer").classList.add("hidden");
        document.getElementById("loadingState").classList.remove("hidden");

        const trialsPromise = window.CCN_API.fetchClinicalTrials(
            state.cancerQuery,
            state.scope,
            state.scope === "Country" ? state.countryQuery : ""
        );

        let carePlan = null;
        try {
            carePlan = await window.CCN_API.callCareApi({
                mode: "care_plan",
                cancerQuery: state.cancerQuery,
                scope: state.scope,
                countryQuery: state.countryQuery,
                locationQuery: state.locationQuery,
                sectorQuery: state.sectorQuery,
                pmjayOnly: state.pmjayOnly,
                trialOnly: state.trialOnly,
                treatmentQuery: state.treatmentQuery,
                deptQuery: state.deptQuery,
                lang: state.lang
            });
            // Auto-grow local fallback whenever new live hospitals are discovered
            if (carePlan && Array.isArray(carePlan.hospitals) && carePlan.hospitals.length > 0) {
                window.CCN_API.saveToAutoFallback(carePlan.hospitals, state.cancerQuery, carePlan.primaryCancerType);
            }
        } catch {
            carePlan = null;
        }

        const trials = await trialsPromise;
        state.trials = trials || [];

        // Last-Resort Fallback: if live AI proxy fails, combine live ClinicalTrials.gov sites
        // + verified India & Worldwide fallback-centers.json + auto-saved local discoveries
        if (!carePlan) {
            const fallbackPlan = await window.CCN_API.getFallbackCarePlan({
                cancerQuery: state.cancerQuery,
                scope: state.scope,
                countryQuery: state.countryQuery,
                locationQuery: state.locationQuery,
                sectorQuery: state.sectorQuery,
                pmjayOnly: state.pmjayOnly
            });

            const combinedMap = new Map();
            // Prioritize live recruiting trial sites first if available
            state.trials.forEach(t => {
                (t.sites || []).forEach(s => {
                    if (s.facility && !combinedMap.has(s.facility.toLowerCase())) {
                        combinedMap.set(s.facility.toLowerCase(), {
                            name: s.facility,
                            city: s.city,
                            state: s.state,
                            country: s.country,
                            lat: s.lat,
                            lng: s.lng,
                            category: "Trial Center",
                            matchBasis: "Active Clinical Trial Site",
                            department: "Clinical Research & Oncology",
                            whyRecommended: `Participating site for ${t.nctId}: ${t.title}`,
                            treatmentsOffered: t.interventions,
                            doctors: []
                        });
                    }
                });
            });

            (fallbackPlan.hospitals || []).forEach(h => {
                const k = String(h.name || "").toLowerCase();
                if (k && !combinedMap.has(k)) combinedMap.set(k, h);
            });

            carePlan = {
                ...fallbackPlan,
                hospitals: Array.from(combinedMap.values())
            };

            const notice = document.getElementById("noticeBanner");
            notice.textContent = "Live search is temporarily busy, so we are showing verified fallback cancer centers" +
                (state.trials.length > 0 ? " along with live ClinicalTrials.gov trial sites." : ".");
            notice.classList.remove("hidden");
        }

        state.carePlan = carePlan;
        state.primaryCancerType = carePlan.primaryCancerType || "";
        state.hospitals = Array.isArray(carePlan.hospitals) ? carePlan.hospitals : [];

        state.groundedDomains = (Array.isArray(carePlan.sources) ? carePlan.sources : [])
            .map(s => {
                try { return new URL(s.uri).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; }
            })
            .filter(Boolean);

        document.getElementById("resultCancerBadge").textContent = state.cancerQuery;
        document.getElementById("resultScopeBadge").textContent = getActiveCountryLabel();

        const primaryBadge = document.getElementById("resultPrimaryBadge");
        if (state.primaryCancerType) {
            primaryBadge.textContent = `Primary Type: ${state.primaryCancerType}`;
            primaryBadge.classList.remove("hidden");
        } else {
            primaryBadge.classList.add("hidden");
        }

        document.getElementById("expandWorldQuickBtn").classList.toggle("hidden", state.scope === "World");
        document.getElementById("toggleMapBtn").classList.remove("hidden");
        document.getElementById("cancerOverviewText").textContent = carePlan.cancerOverview || "";

        document.getElementById("loadingState").classList.add("hidden");
        document.getElementById("resultsContainer").classList.remove("hidden");
        document.getElementById("loadMoreStatus").textContent = "";

        refreshDynamicHospitalList();
        renderFinancialAid();
        renderHospitals();
        renderTreatmentsAndTests();
        renderClinicalTrials();
    }

    async function handleFindMoreDoctors(hospIndex, btnEl) {
        const hosp = state.hospitals[hospIndex];
        if (!hosp) return;

        const prevLabel = btnEl.textContent;
        btnEl.textContent = "Searching...";
        btnEl.disabled = true;

        try {
            const existingNames = (hosp.doctors || []).map(d => d.name).filter(Boolean);
            const res = await window.CCN_API.callCareApi({
                mode: "hospital_doctors",
                cancerQuery: state.cancerQuery,
                hospitalQuery: [hosp.name, hosp.city, hosp.country].filter(Boolean).join(", "),
                deptQuery: hosp.department || state.deptQuery || "",
                excludeDoctors: existingNames,
                lang: state.lang
            });

            const newDocs = Array.isArray(res?.doctors) ? res.doctors : [];
            const seen = new Set(existingNames.map(n => n.toLowerCase().trim()));
            let added = 0;

            if (!Array.isArray(hosp.doctors)) hosp.doctors = [];
            newDocs.forEach(d => {
                const key = String(d?.name || "").toLowerCase().trim();
                if (key && !seen.has(key)) {
                    seen.add(key);
                    hosp.doctors.push(d);
                    added++;
                }
            });

            if (added > 0) {
                window.CCN_API.saveToAutoFallback([hosp], state.cancerQuery, state.primaryCancerType);
            }
            renderHospitals();
            showToast(added > 0 ? `Added ${added} more relevant specialist(s)!` : "No additional unique specialists found.");
        } catch {
            btnEl.textContent = prevLabel;
            btnEl.disabled = false;
            showToast("Could not load more doctors right now.");
        }
    }

    async function handleLoadMoreHospitals() {
        const btn = document.getElementById("loadMoreHospitalsBtn");
        const statusEl = document.getElementById("loadMoreStatus");
        btn.disabled = true;
        btn.textContent = "Searching more qualified hospitals...";

        try {
            const existingNames = state.hospitals.map(h => h.name).filter(Boolean);
            const res = await window.CCN_API.callCareApi({
                mode: "more_hospitals",
                cancerQuery: state.cancerQuery,
                scope: state.scope,
                countryQuery: getActiveCountryLabel(),
                locationQuery: state.locationQuery,
                sectorQuery: state.sectorQuery,
                pmjayOnly: state.pmjayOnly,
                trialOnly: state.trialOnly,
                treatmentQuery: state.treatmentQuery,
                deptQuery: state.deptQuery,
                excludeHospitals: existingNames,
                lang: state.lang
            });

            const incoming = Array.isArray(res?.hospitals) ? res.hospitals : [];
            const seen = new Set(existingNames.map(n => n.toLowerCase().trim()));
            let added = 0;

            incoming.forEach(h => {
                const key = String(h?.name || "").toLowerCase().trim();
                if (key && !seen.has(key)) {
                    seen.add(key);
                    state.hospitals.push(h);
                    added++;
                }
            });

            if (added > 0) {
                window.CCN_API.saveToAutoFallback(incoming, state.cancerQuery, state.primaryCancerType);
            }
            refreshDynamicHospitalList();
            renderHospitals();
            statusEl.textContent = added > 0
                ? `Added ${added} more qualified hospitals (Total: ${state.hospitals.length}).`
                : "No additional unique qualified hospitals found for these filters.";
        } catch {
            statusEl.textContent = "Could not load additional hospitals right now.";
        } finally {
            btn.disabled = false;
            window.CCN_I18N.applyLanguage(state.lang);
        }
    }

    function openShortlistModal() {
        const modal = document.getElementById("shortlistModal");
        const content = document.getElementById("shortlistContent");

        if (!state.savedHospitals.length && !state.savedTrials.length) {
            content.innerHTML = `<p class="text-sm text-slate-500 text-center py-8">No hospitals or trials saved yet.</p>`;
        } else {
            const hospHtml = state.savedHospitals.map(h => {
                const site = window.resolveHospitalWebsite(h, state.groundedDomains);
                return `
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs font-extrabold text-brand-700 uppercase">Saved Hospital</div>
                    <div class="text-sm font-extrabold text-slate-900 mt-0.5">${escapeHtml(h.name)} (${escapeHtml([h.city, h.country].filter(Boolean).join(", "))})</div>
                    <div class="text-xs text-slate-600 mt-0.5">Dept: ${escapeHtml(h.department || "Oncology")}</div>
                    <a href="${escapeHtml(site.url)}" target="_blank" rel="noopener noreferrer" class="text-xs text-brand-700 font-bold hover:underline">Website &nearr;</a>
                </div>`;
            }).join("");

            const trialHtml = state.savedTrials.map(t => `
                <div class="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                    <div class="text-xs font-extrabold text-indigo-700 uppercase">Saved Clinical Trial (${escapeHtml(t.nctId)})</div>
                    <div class="text-sm font-bold text-slate-900 mt-0.5">${escapeHtml(t.title)}</div>
                    <a href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-indigo-700 hover:underline mt-1 inline-block">View Protocol &nearr;</a>
                </div>`).join("");

            content.innerHTML = hospHtml + trialHtml;
        }
        modal.classList.remove("hidden");
    }

    function setScope(newScope) {
        state.scope = newScope;
        document.querySelectorAll(".scope-btn").forEach(btn => {
            const active = btn.getAttribute("data-scope") === newScope;
            btn.className = active
                ? "scope-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-600 text-white shadow-xs"
                : "scope-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200";
        });
        document.getElementById("countryPickerWrap").classList.toggle("hidden", newScope !== "Country");
        document.getElementById("pmjayWrap").classList.toggle("hidden", newScope !== "India");
    }

    document.addEventListener("DOMContentLoaded", () => {
        populateStarterLists();
        persistShortlist();

        const langSelect = document.getElementById("langSelect");
        langSelect.value = state.lang;
        window.CCN_I18N.applyLanguage(state.lang);

        langSelect.addEventListener("change", () => {
            state.lang = window.CCN_I18N.applyLanguage(langSelect.value);
            if (state.carePlan && state.cancerQuery) {
                runFullSearch();
            }
        });

        document.querySelectorAll(".scope-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                setScope(btn.getAttribute("data-scope"));
                if (state.carePlan && state.cancerQuery) runFullSearch();
            });
        });

        document.getElementById("countrySelect").addEventListener("change", e => {
            document.getElementById("customCountryInput")
                .classList.toggle("hidden", e.target.value !== "Other (Type Country)");
        });

        document.getElementById("expandWorldQuickBtn").addEventListener("click", () => {
            setScope("World");
            runFullSearch();
        });

        document.getElementById("searchForm").addEventListener("submit", e => {
            e.preventDefault();
            runFullSearch();
        });

        document.getElementById("toggleListsBtn").addEventListener("click", () => {
            document.getElementById("listsPanel").classList.toggle("hidden");
        });

        document.getElementById("applyListsBtn").addEventListener("click", () => {
            const pickedCancer = document.getElementById("listCancerSelect").value;
            if (pickedCancer) document.getElementById("cancerInput").value = pickedCancer;
            state.selectedHospitalFilter = document.getElementById("listHospitalSelect").value;
            state.selectedTrialFilter = document.getElementById("listTrialSelect").value;

            if (!state.carePlan || pickedCancer || document.getElementById("listTreatmentSelect").value || document.getElementById("listDeptSelect").value) {
                if (document.getElementById("cancerInput").value.trim()) runFullSearch();
                else showToast("Select a Cancer from List 1 or type a cancer name above.");
            } else {
                renderHospitals();
                renderClinicalTrials();
                showToast("Applied list filters!");
            }
        });

        document.getElementById("clearListsBtn").addEventListener("click", () => {
            ["listCancerSelect", "listTreatmentSelect", "listDeptSelect", "listHospitalSelect", "listTrialSelect"]
                .forEach(id => { document.getElementById(id).value = ""; });
            state.treatmentQuery = "";
            state.deptQuery = "";
            state.selectedHospitalFilter = "";
            state.selectedTrialFilter = "";
            if (state.carePlan) {
                renderHospitals();
                renderClinicalTrials();
            }
            showToast("List filters cleared.");
        });

        document.querySelectorAll(".tab-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const target = btn.getAttribute("data-tab");
                document.querySelectorAll(".tab-btn").forEach(b => {
                    const active = b.getAttribute("data-tab") === target;
                    b.className = active
                        ? "tab-btn shrink-0 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-brand-600 text-white shadow-sm"
                        : "tab-btn shrink-0 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50";
                });
                document.querySelectorAll(".tab-panel").forEach(p => {
                    p.classList.toggle("hidden", p.id !== `tab-${target}`);
                });
            });
        });

        document.querySelectorAll(".sector-pill").forEach(pill => {
            pill.addEventListener("click", () => {
                state.activeSectorPill = pill.getAttribute("data-sector-pill") || "";
                document.querySelectorAll(".sector-pill").forEach(p => {
                    const active = (p.getAttribute("data-sector-pill") || "") === state.activeSectorPill;
                    p.className = active
                        ? "sector-pill px-2.5 py-1 rounded-full text-xs font-bold bg-slate-900 text-white"
                        : "sector-pill px-2.5 py-1 rounded-full text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50";
                });
                renderHospitals();
            });
        });

        // Open/Close Map Modal
        const mapModal = document.getElementById("mapModal");
        document.getElementById("toggleMapBtn").addEventListener("click", () => {
            mapModal.classList.toggle("hidden");
            if (!mapModal.classList.contains("hidden")) {
                updateMap(getFilteredHospitals());
            }
        });

        document.getElementById("closeMapBtn").addEventListener("click", () => {
            mapModal.classList.add("hidden");
        });

        mapModal.addEventListener("click", e => {
            if (e.target === mapModal) mapModal.classList.add("hidden");
        });

        document.getElementById("findNearestBtn").addEventListener("click", async () => {
            const q = document.getElementById("pinInput").value.trim();
            if (!q) return showToast("Enter a PIN/ZIP code or city name.");
            showToast("Finding location...");
            try {
                const cc = state.scope === "India" ? "&countrycodes=in" : "";
                const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json${cc}&limit=1&q=${encodeURIComponent(q)}`);
                const data = await res.json();
                if (Array.isArray(data) && data.length > 0) {
                    state.userCoords = { lat: Number(data[0].lat), lng: Number(data[0].lon) };
                    renderHospitals();
                    showToast(`Sorted by distance from ${q}`);
                } else {
                    showToast("Location not found. Try a city name.");
                }
            } catch {
                showToast("Could not look up location.");
            }
        });

        document.getElementById("loadMoreHospitalsBtn").addEventListener("click", handleLoadMoreHospitals);

        document.getElementById("copyQuestionsBtn").addEventListener("click", () => {
            const qs = state.carePlan?.questionsForDoctor || [];
            if (!qs.length) return;
            copyTextSafe(`Questions for Oncologist (${state.cancerQuery}):\n` + qs.map((q, i) => `${i + 1}. ${q}`).join("\n"));
        });

        document.getElementById("openShortlistBtn").addEventListener("click", openShortlistModal);
        document.getElementById("closeShortlistBtn").addEventListener("click", () => {
            document.getElementById("shortlistModal").classList.add("hidden");
        });
        document.getElementById("clearShortlistBtn").addEventListener("click", () => {
            state.savedHospitals = [];
            state.savedTrials = [];
            persistShortlist();
            openShortlistModal();
            if (state.carePlan) {
                renderHospitals();
                renderClinicalTrials();
            }
            showToast("Care Plan cleared.");
        });
        document.getElementById("copyCareBriefBtn").addEventListener("click", () => {
            const lines = ["*Cancer Care Navigator — Saved Care Plan*"];
            if (state.cancerQuery) lines.push(`Diagnosis: ${state.cancerQuery} (${getActiveCountryLabel()})`);
            if (state.savedHospitals.length) {
                lines.push("", "*Shortlisted Hospitals:*");
                state.savedHospitals.forEach((h, i) => {
                    const site = window.resolveHospitalWebsite(h, state.groundedDomains);
                    lines.push(`${i + 1}. ${h.name} (${h.city || h.country || ""}) — ${h.department || "Oncology"} | ${site.url}`);
                });
            }
            if (state.savedTrials.length) {
                lines.push("", "*Saved Clinical Trials:*");
                state.savedTrials.forEach((t, i) => lines.push(`${i + 1}. ${t.nctId}: ${t.title} (${t.url})`));
            }
            copyTextSafe(lines.join("\n"));
        });
    });
})();