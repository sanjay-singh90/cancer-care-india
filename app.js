/**
 * ============================================================================
 * app.js — Slim Main Controller (Search Orchestration & Event Wiring)
 * Delegates rendering & logic to utils.js, map.js, hospitals.js,
 * treatments-trials.js, and careplan.js.
 * ============================================================================
 */

(function () {
    const st = window.CCN.state;
    const { escapeHtml, showToast, copyTextSafe, getActiveCountryLabel, switchToTab } = window.CCN.utils;

    function populateStarterLists() {
        const addOpts = (id, items) => {
            const sel = document.getElementById(id);
            if (!sel) return;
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

    function setScope(newScope) {
        st.scope = newScope;
        document.querySelectorAll(".scope-btn").forEach(btn => {
            const active = btn.getAttribute("data-scope") === newScope;
            btn.className = active
                ? "scope-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-600 text-white shadow-xs"
                : "scope-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200";
        });
        document.getElementById("countryPickerWrap").classList.toggle("hidden", newScope !== "Country");
        document.getElementById("pmjayWrap").classList.toggle("hidden", newScope !== "India");
    }

    function renderVerificationBanner(carePlan) {
        const badge = document.getElementById("verificationBadge");
        const toggleBtn = document.getElementById("toggleSourcesBtn");
        const sourcesList = document.getElementById("verifiedSourcesList");
        if (!badge || !toggleBtn || !sourcesList) return;

        const sources = Array.isArray(carePlan.sources) ? carePlan.sources : [];
        const isWebVerified = Boolean(carePlan?.meta?.webVerified && sources.length > 0);

        badge.classList.remove("hidden");
        sourcesList.classList.add("hidden");

        if (isWebVerified) {
            badge.className = "px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold";
            badge.textContent = "✓ Web-Checked via Live Search";
            toggleBtn.classList.remove("hidden");
            toggleBtn.textContent = `View Sources (${sources.length})`;
            sourcesList.innerHTML = sources.map(s =>
                `<li><a href="${escapeHtml(s.uri)}" target="_blank" rel="noopener noreferrer" class="text-brand-700 hover:underline">${escapeHtml(s.title || s.uri)} &nearr;</a></li>`
            ).join("");
        } else {
            badge.className = "px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold";
            badge.textContent = "⚠ Directory Summary — Verify Doctor & OPD on Hospital Site";
            toggleBtn.classList.add("hidden");
            sourcesList.innerHTML = "";
        }
    }

    async function runFullSearch() {
        const cancer = document.getElementById("cancerInput").value.trim();
        if (!cancer) return showToast("Please enter a cancer type to search.");

        st.cancerQuery = cancer;
        st.countryQuery = getActiveCountryLabel();
        st.locationQuery = document.getElementById("locationInput").value.trim();
        st.sectorQuery = document.getElementById("sectorSelect").value;
        st.pmjayOnly = st.scope === "India" && document.getElementById("pmjayCheckbox").checked;
        st.trialOnly = document.getElementById("trialOnlyCheckbox").checked;
        st.treatmentQuery = document.getElementById("listTreatmentSelect").value;
        st.deptQuery = document.getElementById("listDeptSelect").value;
        st.selectedHospitalFilter = "";
        st.selectedTreatmentFilter = "";
        st.selectedTreatmentCategory = "";
        st.activeSectorPill = "";
        document.getElementById("listHospitalSelect").value = "";

        document.getElementById("welcomeState").classList.add("hidden");
        document.getElementById("errorBanner").classList.add("hidden");
        document.getElementById("noticeBanner").classList.add("hidden");
        document.getElementById("resultsContainer").classList.add("hidden");
        document.getElementById("loadingState").classList.remove("hidden");

        const trialsPromise = window.CCN_API.fetchClinicalTrials(
            st.cancerQuery,
            st.scope,
            st.scope === "Country" ? st.countryQuery : ""
        );

        let carePlan = null;
        try {
            carePlan = await window.CCN_API.callCareApi({
                mode: "care_plan",
                cancerQuery: st.cancerQuery,
                scope: st.scope,
                countryQuery: st.countryQuery,
                locationQuery: st.locationQuery,
                sectorQuery: st.sectorQuery,
                pmjayOnly: st.pmjayOnly,
                trialOnly: st.trialOnly,
                treatmentQuery: st.treatmentQuery,
                deptQuery: st.deptQuery,
                lang: st.lang
            });
            if (Array.isArray(carePlan?.hospitals) && carePlan.hospitals.length > 0) {
                window.CCN_API.saveToAutoFallback(carePlan.hospitals, st.cancerQuery, carePlan.primaryCancerType || "");
            }
        } catch {
            // Fall through to last-resort fallback + live trials
        }

        const trials = await trialsPromise;
        st.trials = trials || [];

        if (!carePlan) {
            const fallbackPlan = await window.CCN_API.getFallbackCarePlan({
                cancerQuery: st.cancerQuery,
                scope: st.scope,
                countryQuery: st.countryQuery,
                locationQuery: st.locationQuery,
                sectorQuery: st.sectorQuery,
                pmjayOnly: st.pmjayOnly
            });

            // Merge live ClinicalTrials.gov trial-hosting hospitals
            const mergedMap = new Map();
            (fallbackPlan.hospitals || []).forEach(h => mergedMap.set(h.name.toLowerCase().trim(), h));
            st.trials.forEach(t => {
                (t.sites || []).forEach(s => {
                    const k = s.facility.toLowerCase().trim();
                    if (k && !mergedMap.has(k)) {
                        mergedMap.set(k, {
                            name: s.facility,
                            city: s.city,
                            state: s.state,
                            country: s.country,
                            lat: s.lat,
                            lng: s.lng,
                            category: "Trial Center",
                            matchBasis: "Active Clinical Trial Site",
                            department: "Clinical Research & Oncology",
                            whyRecommended: `Listed as trial site for ${t.nctId} on ClinicalTrials.gov`,
                            treatmentsOffered: t.interventions,
                            doctors: []
                        });
                    }
                });
            });

            fallbackPlan.hospitals = Array.from(mergedMap.values());
            carePlan = fallbackPlan;

            const notice = document.getElementById("noticeBanner");
            notice.textContent = "Live AI search is temporarily at capacity — showing verified India/Worldwide cancer centers and live ClinicalTrials.gov registries (0 API quota used).";
            notice.classList.remove("hidden");
        }

        st.carePlan = carePlan;
        st.primaryCancerType = carePlan.primaryCancerType || "";
        st.hospitals = Array.isArray(carePlan.hospitals) ? carePlan.hospitals : [];
        st.groundedDomains = (Array.isArray(carePlan.sources) ? carePlan.sources : [])
            .map(s => {
                try { return new URL(s.uri).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; }
            })
            .filter(Boolean);

        document.getElementById("resultCancerBadge").textContent = st.cancerQuery;
        document.getElementById("resultScopeBadge").textContent = getActiveCountryLabel();

        const primaryBadge = document.getElementById("resultPrimaryBadge");
        if (st.primaryCancerType) {
            primaryBadge.textContent = `Primary Type: ${st.primaryCancerType}`;
            primaryBadge.classList.remove("hidden");
        } else {
            primaryBadge.classList.add("hidden");
        }

        renderVerificationBanner(carePlan);
        document.getElementById("expandWorldQuickBtn").classList.toggle("hidden", st.scope === "World");
        document.getElementById("toggleMapBtn")?.classList.remove("hidden");
        document.getElementById("cancerOverviewText").textContent = carePlan.cancerOverview || "";

        document.getElementById("loadingState").classList.add("hidden");
        document.getElementById("resultsContainer").classList.remove("hidden");
        document.getElementById("loadMoreStatus").textContent = "";

        window.CCN.hospitals.refreshDynamicHospitalList();
        window.CCN.treatmentsTrials.renderFinancialAid();
        window.CCN.hospitals.render();
        window.CCN.treatmentsTrials.renderTreatmentsAndTests();
        window.CCN.treatmentsTrials.renderClinicalTrials();
    }

    document.addEventListener("DOMContentLoaded", () => {
        populateStarterLists();
        window.CCN.careplan.persist();

        const langSelect = document.getElementById("langSelect");
        langSelect.value = st.lang;
        window.CCN_I18N.applyLanguage(st.lang);

        langSelect.addEventListener("change", () => {
            st.lang = window.CCN_I18N.applyLanguage(langSelect.value);
            if (st.carePlan && st.cancerQuery) runFullSearch();
        });

        document.querySelectorAll(".scope-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                setScope(btn.getAttribute("data-scope"));
                if (st.carePlan && st.cancerQuery) runFullSearch();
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

        document.getElementById("toggleSourcesBtn")?.addEventListener("click", () => {
            document.getElementById("verifiedSourcesList")?.classList.toggle("hidden");
        });

        document.getElementById("toggleListsBtn").addEventListener("click", () => {
            document.getElementById("listsPanel").classList.toggle("hidden");
        });

        document.getElementById("applyListsBtn").addEventListener("click", () => {
            const pickedCancer = document.getElementById("listCancerSelect").value;
            if (pickedCancer) document.getElementById("cancerInput").value = pickedCancer;
            st.selectedHospitalFilter = document.getElementById("listHospitalSelect").value;
            st.selectedTrialFilter = document.getElementById("listTrialSelect").value;

            if (!st.carePlan || pickedCancer || document.getElementById("listTreatmentSelect").value || document.getElementById("listDeptSelect").value) {
                if (document.getElementById("cancerInput").value.trim()) runFullSearch();
                else showToast("Select a Cancer from List 1 or type a cancer name above.");
            } else {
                window.CCN.hospitals.render();
                window.CCN.treatmentsTrials.renderClinicalTrials();
                showToast("Applied list filters!");
            }
        });

        document.getElementById("clearListsBtn").addEventListener("click", () => {
            ["listCancerSelect", "listTreatmentSelect", "listDeptSelect", "listHospitalSelect", "listTrialSelect"]
                .forEach(id => { document.getElementById(id).value = ""; });
            st.treatmentQuery = "";
            st.deptQuery = "";
            st.selectedHospitalFilter = "";
            st.selectedTreatmentFilter = "";
            st.selectedTreatmentCategory = "";
            st.selectedTrialFilter = "";
            if (st.carePlan) {
                window.CCN.hospitals.render();
                window.CCN.treatmentsTrials.renderClinicalTrials();
            }
            showToast("List filters cleared.");
        });

        document.querySelectorAll(".tab-btn").forEach(btn => {
            btn.addEventListener("click", () => switchToTab(btn.getAttribute("data-tab")));
        });

        document.querySelectorAll(".sector-pill").forEach(pill => {
            pill.addEventListener("click", () => {
                st.activeSectorPill = pill.getAttribute("data-sector-pill") || "";
                document.querySelectorAll(".sector-pill").forEach(p => {
                    const active = (p.getAttribute("data-sector-pill") || "") === st.activeSectorPill;
                    p.className = active
                        ? "sector-pill px-2.5 py-1 rounded-full text-xs font-bold bg-slate-900 text-white"
                        : "sector-pill px-2.5 py-1 rounded-full text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50";
                });
                window.CCN.hospitals.render();
            });
        });

        // Map Modal Controls
        document.getElementById("toggleMapBtn")?.addEventListener("click", () => window.CCN.map.openModal());
        document.getElementById("closeMapBtn")?.addEventListener("click", () => window.CCN.map.closeModal());
        document.getElementById("mapModal")?.addEventListener("click", e => {
            if (e.target.id === "mapModal") window.CCN.map.closeModal();
        });
        document.getElementById("findNearestBtn")?.addEventListener("click", () => window.CCN.map.sortByPinOrCity());

        // Hospitals & Questions Controls
        document.getElementById("loadMoreHospitalsBtn")?.addEventListener("click", () => window.CCN.hospitals.loadMoreHospitals());
        document.getElementById("copyQuestionsBtn")?.addEventListener("click", () => {
            const rawQs = st.carePlan?.questionsForDoctor || [];
            const qs = rawQs
                .map(q => {
                    if (typeof q === "string") return q.trim();
                    if (q && typeof q === "object") {
                        const txt = q.question || q.text || q.q || q.title ||
                            Object.values(q).find(v => typeof v === "string" && v.trim());
                        return txt ? String(txt).trim() : "";
                    }
                    return "";
                })
                .filter(Boolean);
            if (!qs.length) return;
            copyTextSafe(`Questions for Oncologist (${st.cancerQuery}):\n` + qs.map((q, i) => `${i + 1}. ${q}`).join("\n"));
        });

        // Care Plan Modal Controls
        document.getElementById("openShortlistBtn")?.addEventListener("click", () => window.CCN.careplan.openModal());
        document.getElementById("closeShortlistBtn")?.addEventListener("click", () => window.CCN.careplan.closeModal());
        document.getElementById("clearShortlistBtn")?.addEventListener("click", () => window.CCN.careplan.clearAll());
        document.getElementById("copyCareBriefBtn")?.addEventListener("click", () => window.CCN.careplan.copyBrief());
    });
})();