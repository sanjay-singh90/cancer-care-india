/**
 * ============================================================================
 * hospitals.js — Hospital Cards, Strict Honesty Badges, Doctors & Load More
 * Isolated module: handles hospital filtering, rendering, doctor verification
 * links, "+ Find More Doctors", and strict treatment-availability loading.
 * ============================================================================
 */

window.CCN = window.CCN || {};

window.CCN.hospitals = {
    refreshDynamicHospitalList() {
        const st = window.CCN.state;
        const sel = document.getElementById("listHospitalSelect");
        if (!sel) return;
        const prev = sel.value;
        sel.innerHTML = '<option value="">-- All Discovered Hospitals --</option>';
        const seen = new Set();
        st.hospitals.forEach(h => {
            if (h && h.name && !seen.has(h.name)) {
                seen.add(h.name);
                const opt = document.createElement("option");
                opt.value = h.name;
                opt.textContent = `${h.name} (${h.city || h.country || ""})`;
                sel.appendChild(opt);
            }
        });
        if (seen.has(prev)) sel.value = prev;
    },

    getFiltered() {
        const st = window.CCN.state;
        const { haversineKm, hospitalOffersTreatment } = window.CCN.utils;
        let list = [...st.hospitals];

        if (st.activeSectorPill) {
            list = list.filter(h => new RegExp(st.activeSectorPill, "i").test(h.category || ""));
        }
        if (st.selectedHospitalFilter) {
            list = list.filter(h => h.name === st.selectedHospitalFilter);
        }
        if (st.selectedTreatmentFilter) {
            list = list.filter(h =>
                hospitalOffersTreatment(h, st.selectedTreatmentFilter, st.selectedTreatmentCategory)
            );
        }
        if (st.selectedTrialFilter === "TRIAL_SITES_ONLY") {
            list = list.filter(h =>
                /trial/i.test(h.matchBasis || "") || /trial/i.test((h.treatmentsOffered || []).join(" "))
            );
        }
        if (st.userCoords) {
            list = list.map(h => {
                const lat = Number(h.lat);
                const lng = Number(h.lng);
                const dist = (Number.isFinite(lat) && Number.isFinite(lng))
                    ? haversineKm(st.userCoords.lat, st.userCoords.lng, lat, lng)
                    : null;
                return { ...h, _distanceKm: dist };
            }).sort((a, b) => (a._distanceKm ?? 999999) - (b._distanceKm ?? 999999));
        }
        return list;
    },

    render() {
        const st = window.CCN.state;
        const { escapeHtml, getActiveCountryLabel, hospitalOffersTreatment, showToast } = window.CCN.utils;
        const grid = document.getElementById("hospitalsGrid");
        if (!grid) return;

        const filtered = this.getFiltered();
        const tabCountEl = document.getElementById("tabCountHospitals");
        if (tabCountEl) tabCountEl.textContent = String(filtered.length);

        const loadMoreBtn = document.getElementById("loadMoreHospitalsBtn");
        if (loadMoreBtn) {
            loadMoreBtn.classList.toggle("hidden", Boolean(st.selectedTreatmentFilter));
        }

        const regionLabel = getActiveCountryLabel();
        const checkedKey = `${st.selectedTreatmentFilter}|${st.scope}|${regionLabel}`;
        const alreadyCheckedTreatment = Boolean(
            st.selectedTreatmentFilter && st.treatmentSearchCheckedKey === checkedKey
        );

        const summaryEl = document.getElementById("hospitalFilterSummary");
        if (summaryEl) {
            if (st.selectedTreatmentFilter) {
                summaryEl.innerHTML = `
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-800 border border-brand-200 font-bold">
                            Treatment Filter: ${escapeHtml(st.selectedTreatmentFilter)} (${filtered.length} matched)
                        </span>
                        ${filtered.length > 0 ? `
                        <button id="searchMoreForTreatmentBtn" type="button" class="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold">
                            + Search More Hospitals Offering This
                        </button>` : ""}
                        <button id="clearTreatmentFilterBtn" type="button" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold">
                            Clear Treatment Filter &times;
                        </button>
                    </div>`;
                document.getElementById("clearTreatmentFilterBtn")?.addEventListener("click", () => {
                    st.selectedTreatmentFilter = "";
                    st.selectedTreatmentCategory = "";
                    const statusEl = document.getElementById("loadMoreStatus");
                    if (statusEl) statusEl.textContent = "";
                    this.render();
                });
                document.getElementById("searchMoreForTreatmentBtn")?.addEventListener("click", () => {
                    this.loadMoreHospitals(st.selectedTreatmentFilter);
                });
            } else {
                summaryEl.textContent =
                    `Showing ${filtered.length} qualified hospital${filtered.length === 1 ? "" : "s"} (${regionLabel})`;
            }
        }

        if (window.CCN.map) window.CCN.map.updateMap(filtered);

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2.5">
                    <p class="text-sm font-bold text-slate-800">
                        ${st.selectedTreatmentFilter
                            ? (alreadyCheckedTreatment
                                ? `No hospitals were found in ${escapeHtml(regionLabel)} that offer "${escapeHtml(st.selectedTreatmentFilter)}".`
                                : `None of the currently loaded hospitals in ${escapeHtml(regionLabel)} explicitly list "${escapeHtml(st.selectedTreatmentFilter)}".`)
                            : "No hospitals match the current filter."}
                    </p>
                    <p class="text-xs text-slate-500">
                        ${st.selectedTreatmentFilter
                            ? (alreadyCheckedTreatment
                                ? "This treatment may only be available at specialized international centers or via clinical trials."
                                : "Run a live check for centers offering this specific treatment, or clear the filter to return to all hospitals for this cancer.")
                            : 'Switch sector back to "All", try "+ Load More Qualified Hospitals", or expand to Worldwide.'}
                    </p>
                    ${st.selectedTreatmentFilter ? `
                    <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
                        ${!alreadyCheckedTreatment ? `
                        <button id="emptySearchTreatmentBtn" type="button" class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold">
                            Search Live in ${escapeHtml(regionLabel)} for This Treatment &rarr;
                        </button>` : ""}
                        ${st.scope !== "World" ? `
                        <button id="emptySearchWorldTreatmentBtn" type="button" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
                            &#127760; Search Worldwide for This Treatment &rarr;
                        </button>` : ""}
                        <button id="emptyClearTreatmentBtn" type="button" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
                            Clear Treatment Filter (Back to Case Hospitals)
                        </button>
                    </div>` : ""}
                </div>`;
            document.getElementById("emptySearchTreatmentBtn")?.addEventListener("click", () => {
                this.loadMoreHospitals(st.selectedTreatmentFilter);
            });
            document.getElementById("emptySearchWorldTreatmentBtn")?.addEventListener("click", () => {
                this.loadMoreHospitals(st.selectedTreatmentFilter, "World");
            });
            document.getElementById("emptyClearTreatmentBtn")?.addEventListener("click", () => {
                st.selectedTreatmentFilter = "";
                st.selectedTreatmentCategory = "";
                const statusEl = document.getElementById("loadMoreStatus");
                if (statusEl) statusEl.textContent = "";
                this.render();
            });
            return;
        }

        grid.innerHTML = filtered.map(h => {
            const origIndex = st.hospitals.findIndex(item => item.name === h.name);
            const isSaved = st.savedHospitals.some(s => s.name === h.name);
            const siteInfo = window.resolveHospitalWebsite(h, st.groundedDomains);
            const searchFallback = `https://www.google.com/search?q=${encodeURIComponent([h.name, h.city, h.country, "official website"].filter(Boolean).join(" "))}`;
            const doctors = Array.isArray(h.doctors) ? h.doctors : [];
            const treatments = Array.isArray(h.treatmentsOffered) ? h.treatmentsOffered : [];
            const schemes = Array.isArray(h.schemes) ? h.schemes : [];

            const sectorBadge = /gov|public/i.test(h.category || "")
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : /trust|non-profit|nonprofit/i.test(h.category || "")
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-sky-50 text-sky-800 border-sky-200";

            // Honest default: never falsely claim "Treats Specific Subtype" if unlabeled
            const matchBasis = h.matchBasis || "Treats Primary Cancer Type (Subtype Not Explicitly Listed)";
            const matchBadge = /trial/i.test(matchBasis)
                ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                : /explicitly lists/i.test(matchBasis)
                    ? "bg-teal-50 text-teal-800 border-teal-200"
                    : "bg-slate-100 text-slate-700 border-slate-200";

            const locText = [h.city, h.state, h.country].filter(Boolean).join(", ");

            return `
            <article class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div class="space-y-3">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${sectorBadge}">${escapeHtml(h.category || "Hospital")}</span>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${matchBadge}">${escapeHtml(matchBasis)}</span>
                                ${h.pmjay && st.scope === "India" ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white">PM-JAY</span>` : ""}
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
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-brand-700">Department / DMG Listed</div>
                        <div class="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">${escapeHtml(h.department || "Oncology Department")}</div>
                        ${h.whyRecommended ? `<p class="text-xs text-slate-600 mt-1">${escapeHtml(h.whyRecommended)}</p>` : ""}
                    </div>

                    ${treatments.length ? `
                    <div>
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Treatments Offered Here for This Case</div>
                        <div class="flex flex-wrap gap-1.5">
                            ${treatments.map(t => {
                                const isHighlighted = st.selectedTreatmentFilter &&
                                    hospitalOffersTreatment({ treatmentsOffered: [t] }, st.selectedTreatmentFilter, st.selectedTreatmentCategory);
                                const chipClass = isHighlighted
                                    ? "bg-brand-600 text-white border border-brand-700"
                                    : "bg-slate-100 text-slate-700";
                                return `<span class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${chipClass}">${escapeHtml(t)}</span>`;
                            }).join("")}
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
                            ${doctors.length ? doctors.map(d => {
                                const docVerifyUrl = `https://www.google.com/search?q=${encodeURIComponent([d.name, h.name, h.city, "oncology OPD"].filter(Boolean).join(" "))}`;
                                return `
                                <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                                    <div class="flex flex-wrap items-baseline justify-between gap-1">
                                        <span class="text-xs font-extrabold text-slate-900">${escapeHtml(d.name)}</span>
                                        ${d.department ? `<span class="text-[10px] font-bold text-brand-700">${escapeHtml(d.department)}</span>` : ""}
                                    </div>
                                    ${d.role ? `<div class="text-[11px] text-slate-600 font-medium">${escapeHtml(d.role)}</div>` : ""}
                                    ${d.focus ? `<div class="text-[11px] text-slate-600 mt-0.5"><span class="font-semibold text-slate-700">Documented Specialty:</span> ${escapeHtml(d.focus)}</div>` : ""}
                                    ${d.bookingInfo ? `<div class="text-[11px] text-emerald-700 mt-0.5"><span class="font-semibold">Booking:</span> ${escapeHtml(d.bookingInfo)}</div>` : ""}
                                    <div class="mt-1.5">
                                        <a href="${escapeHtml(docVerifyUrl)}" target="_blank" rel="noopener noreferrer"
                                            class="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 hover:underline">
                                            Verify Profile &amp; OPD &nearr;
                                        </a>
                                    </div>
                                </div>`;
                            }).join("") : `<p class="text-xs text-slate-500">No verified doctors loaded yet — tap "+ Find More Doctors" or check the hospital's official website.</p>`}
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
                const hosp = st.hospitals[Number(btn.getAttribute("data-save-hospital"))];
                if (!hosp) return;
                const i = st.savedHospitals.findIndex(s => s.name === hosp.name);
                if (i >= 0) {
                    st.savedHospitals.splice(i, 1);
                    showToast("Removed from Care Plan");
                } else {
                    st.savedHospitals.push(hosp);
                    showToast("Saved to Care Plan");
                }
                window.CCN.careplan.persist();
                this.render();
            });
        });

        grid.querySelectorAll(".more-doctors-btn").forEach(btn => {
            btn.addEventListener("click", () => this.findMoreDoctors(Number(btn.getAttribute("data-more-doctors")), btn));
        });
    },

    async findMoreDoctors(hospIndex, btnEl) {
        const st = window.CCN.state;
        const { showToast } = window.CCN.utils;
        const hosp = st.hospitals[hospIndex];
        if (!hosp) return;

        const prevLabel = btnEl.textContent;
        btnEl.textContent = "Verifying...";
        btnEl.disabled = true;

        try {
            const existingNames = (hosp.doctors || []).map(d => d.name).filter(Boolean);
            const res = await window.CCN_API.callCareApi({
                mode: "hospital_doctors",
                cancerQuery: st.cancerQuery,
                hospitalQuery: [hosp.name, hosp.city, hosp.country].filter(Boolean).join(", "),
                deptQuery: hosp.department || st.deptQuery || "",
                excludeDoctors: existingNames,
                lang: st.lang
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
                window.CCN_API.saveToAutoFallback([hosp], st.cancerQuery, st.primaryCancerType);
            }
            this.render();
            showToast(added > 0 ? `Added ${added} verified specialist(s)!` : "No additional verified specialists found.");
        } catch {
            btnEl.textContent = prevLabel;
            btnEl.disabled = false;
            showToast("Could not load more doctors right now.");
        }
    },

    async loadMoreHospitals(overrideTreatment = "", overrideScope = "") {
        const st = window.CCN.state;
        const { getActiveCountryLabel, hospitalOffersTreatment, showToast } = window.CCN.utils;
        const btn = document.getElementById("loadMoreHospitalsBtn");
        const statusEl = document.getElementById("loadMoreStatus");
        const targetTreatment = typeof overrideTreatment === "string" && overrideTreatment.trim()
            ? overrideTreatment.trim()
            : st.treatmentQuery;
        const effectiveScope = overrideScope || st.scope;
        const effectiveCountry = effectiveScope === "World" ? "Worldwide" : getActiveCountryLabel();

        if (btn) {
            btn.disabled = true;
            btn.textContent = targetTreatment
                ? `Searching hospitals offering ${targetTreatment}...`
                : "Searching more qualified hospitals...";
        }
        if (statusEl) {
            statusEl.textContent = targetTreatment
                ? `Checking ${effectiveCountry} for hospitals that actually offer "${targetTreatment}"...`
                : "Searching more qualified hospitals...";
        }

        try {
            const existingNames = st.hospitals.map(h => h.name).filter(Boolean);
            const res = await window.CCN_API.callCareApi({
                mode: "more_hospitals",
                cancerQuery: st.cancerQuery,
                scope: effectiveScope,
                countryQuery: effectiveCountry,
                locationQuery: effectiveScope === "World" ? "" : st.locationQuery,
                sectorQuery: st.sectorQuery,
                pmjayOnly: effectiveScope === "India" ? st.pmjayOnly : false,
                trialOnly: st.trialOnly,
                treatmentQuery: targetTreatment,
                deptQuery: st.deptQuery,
                excludeHospitals: existingNames,
                lang: st.lang
            });

            const incoming = Array.isArray(res?.hospitals) ? res.hospitals : [];
            const seen = new Set(existingNames.map(n => n.toLowerCase().trim()));
            const validToAdd = [];

            incoming.forEach(h => {
                const key = String(h?.name || "").toLowerCase().trim();
                if (!key || seen.has(key)) return;
                // Strict guard: when searching for a specific treatment, NEVER add hospitals that do not offer it
                if (targetTreatment && !hospitalOffersTreatment(h, targetTreatment, st.selectedTreatmentCategory)) {
                    return;
                }
                seen.add(key);
                validToAdd.push(h);
                st.hospitals.push(h);
            });

            if (targetTreatment) {
                if (effectiveScope === "World" && validToAdd.length > 0) {
                    st.scope = "World";
                }
                st.treatmentSearchCheckedKey = `${targetTreatment}|${st.scope}|${getActiveCountryLabel()}`;
            }

            if (validToAdd.length > 0) {
                window.CCN_API.saveToAutoFallback(validToAdd, st.cancerQuery, st.primaryCancerType);
            }
            this.refreshDynamicHospitalList();
            this.render();
            if (window.CCN.treatmentsTrials) window.CCN.treatmentsTrials.renderTreatmentsAndTests();

            if (statusEl) {
                if (targetTreatment) {
                    statusEl.textContent = validToAdd.length > 0
                        ? `Found ${validToAdd.length} hospital${validToAdd.length === 1 ? "" : "s"} offering "${targetTreatment}".`
                        : `No hospitals were found in ${effectiveCountry} offering "${targetTreatment}".`;
                } else {
                    statusEl.textContent = validToAdd.length > 0
                        ? `Added ${validToAdd.length} more qualified hospitals (Total: ${st.hospitals.length}).`
                        : "No additional unique qualified hospitals found for these filters.";
                }
            }
            if (targetTreatment && validToAdd.length === 0) {
                showToast(`No hospitals found in ${effectiveCountry} for this treatment.`);
            }
        } catch {
            if (statusEl) statusEl.textContent = "Could not load additional hospitals right now.";
        } finally {
            if (btn) {
                btn.disabled = false;
                window.CCN_I18N.applyLanguage(st.lang);
            }
        }
    }
};