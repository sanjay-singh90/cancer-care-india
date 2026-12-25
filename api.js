/**
 * ============================================================================
 * api.js — Network Layer with Normalized 7-Day Cache, 3-Day Trial Cache,
 *          and Self-Updating India + Worldwide Last-Resort Fallback
 * ============================================================================
 */

window.CCN_API = {
    TRIALS_CACHE_TTL_MS: 3 * 24 * 60 * 60 * 1000, // 3 days for ClinicalTrials.gov
    AUTO_FALLBACK_KEY: "ccn_auto_fallback_v1",
    AUTO_FALLBACK_MAX_ITEMS: 150,
    _staticFallbackCache: null,

    normalizeText(val) {
        return String(val || "")
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    },

    buildCacheKey(payload) {
        const norm = {
            cancer: this.normalizeText(payload.cancerQuery),
            country: this.normalizeText(payload.countryQuery),
            dept: this.normalizeText(payload.deptQuery),
            lang: this.normalizeText(payload.lang || "en") || "en",
            loc: this.normalizeText(payload.locationQuery),
            mode: this.normalizeText(payload.mode || "care_plan") || "care_plan",
            pmjay: Boolean(payload.pmjayOnly),
            scope: this.normalizeText(payload.scope || "india") || "india",
            sector: this.normalizeText(payload.sectorQuery),
            treat: this.normalizeText(payload.treatmentQuery),
            trial: Boolean(payload.trialOnly)
        };
        return "ccn_cache_v6_" + JSON.stringify(norm);
    },

    readLocalCache(key, ttlMs) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.savedAt || !parsed.data) return null;
            if (Date.now() - parsed.savedAt > ttlMs) {
                localStorage.removeItem(key);
                return null;
            }
            return parsed.data;
        } catch {
            return null;
        }
    },

    writeLocalCache(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
        } catch {}
    },

    /**
     * Automatically grows a local offline fallback store whenever live searches
     * discover new hospitals (India or Worldwide).
     */
    saveToAutoFallback(hospitals, cancerQuery, primaryType) {
        if (!Array.isArray(hospitals) || hospitals.length === 0) return;
        try {
            const existing = JSON.parse(localStorage.getItem(this.AUTO_FALLBACK_KEY) || "[]");
            const byName = new Map();
            existing.forEach(item => {
                if (item && item.name) byName.set(item.name.toLowerCase().trim(), item);
            });

            const cancerTokens = [
                ...this.normalizeText(cancerQuery).split(" "),
                ...this.normalizeText(primaryType).split(" ")
            ].filter(w => w.length > 2);

            hospitals.forEach(h => {
                if (!h || !h.name) return;
                const key = h.name.toLowerCase().trim();
                const prev = byName.get(key);
                const mergedSpecs = new Set([
                    ...(prev?.specialties || []),
                    ...cancerTokens
                ]);
                byName.set(key, {
                    name: h.name,
                    city: h.city || prev?.city || "",
                    state: h.state || prev?.state || "",
                    country: h.country || prev?.country || "",
                    lat: Number.isFinite(Number(h.lat)) ? Number(h.lat) : prev?.lat,
                    lng: Number.isFinite(Number(h.lng)) ? Number(h.lng) : prev?.lng,
                    category: h.category || prev?.category || "Hospital",
                    pmjay: Boolean(h.pmjay || prev?.pmjay),
                    department: h.department || prev?.department || "Oncology",
                    whyRecommended: h.whyRecommended || prev?.whyRecommended || "",
                    treatmentsOffered: Array.isArray(h.treatmentsOffered) && h.treatmentsOffered.length
                        ? h.treatmentsOffered.slice(0, 8)
                        : (prev?.treatmentsOffered || []),
                    doctors: Array.isArray(h.doctors) && h.doctors.length
                        ? h.doctors.slice(0, 3)
                        : (prev?.doctors || []),
                    phone: h.phone || prev?.phone || "",
                    website: h.website || prev?.website || "",
                    schemes: Array.isArray(h.schemes) && h.schemes.length ? h.schemes.slice(0, 4) : (prev?.schemes || []),
                    specialties: Array.from(mergedSpecs).slice(0, 20),
                    savedAt: Date.now()
                });
            });

            const mergedList = Array.from(byName.values())
                .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
                .slice(0, this.AUTO_FALLBACK_MAX_ITEMS);

            localStorage.setItem(this.AUTO_FALLBACK_KEY, JSON.stringify(mergedList));
        } catch {}
    },

    async loadStaticFallbackData() {
        if (this._staticFallbackCache) return this._staticFallbackCache;
        try {
            const res = await fetch("fallback-centers.json?v=1");
            if (!res.ok) return { india: [], worldwide: [] };
            const json = await res.json();
            this._staticFallbackCache = {
                india: Array.isArray(json.india) ? json.india : [],
                worldwide: Array.isArray(json.worldwide) ? json.worldwide : []
            };
            return this._staticFallbackCache;
        } catch {
            return { india: [], worldwide: [] };
        }
    },

    /**
     * Last-resort fallback: merges static India + Worldwide JSON with any
     * auto-saved hospitals from previous live searches on this device.
     */
    async getFallbackCarePlan({ cancerQuery, scope, countryQuery, locationQuery, sectorQuery, pmjayOnly }) {
        const staticData = await this.loadStaticFallbackData();
        let autoSaved = [];
        try {
            autoSaved = JSON.parse(localStorage.getItem(this.AUTO_FALLBACK_KEY) || "[]");
        } catch {
            autoSaved = [];
        }

        // Combine static + auto-saved (auto-saved takes priority if same hospital name)
        const poolMap = new Map();
        const addPool = list => {
            (list || []).forEach(h => {
                if (h && h.name) poolMap.set(h.name.toLowerCase().trim(), h);
            });
        };

        if (scope === "India") {
            addPool(staticData.india);
            addPool(autoSaved.filter(h => !h.country || /india/i.test(h.country)));
        } else if (scope === "Country" && countryQuery) {
            const cLow = countryQuery.toLowerCase();
            addPool([...staticData.india, ...staticData.worldwide].filter(h =>
                String(h.country || "").toLowerCase().includes(cLow)
            ));
            addPool(autoSaved.filter(h =>
                String(h.country || "").toLowerCase().includes(cLow)
            ));
            // If specific country has no offline match yet, include global apex centers so user never hits an empty screen
            if (poolMap.size === 0) {
                addPool(staticData.worldwide);
            }
        } else {
            // Worldwide
            addPool(staticData.worldwide);
            addPool(staticData.india.slice(0, 6));
            addPool(autoSaved);
        }

        let list = Array.from(poolMap.values());

        if (sectorQuery) {
            const rx = new RegExp(sectorQuery, "i");
            const filtered = list.filter(h => rx.test(h.category || ""));
            if (filtered.length > 0) list = filtered;
        }
        if (pmjayOnly && scope === "India") {
            const pm = list.filter(h => h.pmjay);
            if (pm.length > 0) list = pm;
        }
        if (locationQuery) {
            const locLow = this.normalizeText(locationQuery);
            const locMatches = list.filter(h =>
                this.normalizeText(`${h.city} ${h.state} ${h.country}`).includes(locLow)
            );
            if (locMatches.length > 0) list = locMatches;
        }

        const qTokens = this.normalizeText(cancerQuery).split(" ").filter(w => w.length > 2);
        list = list
            .map(h => {
                const hay = this.normalizeText([
                    ...(h.specialties || []),
                    h.department,
                    ...(h.treatmentsOffered || [])
                ].join(" "));
                let score = (h.specialties || []).includes("all") ? 1 : 0;
                qTokens.forEach(tok => { if (hay.includes(tok)) score += 3; });
                return {
                    ...h,
                    matchBasis: score >= 3 ? "Treats Specific Subtype" : "Treats Primary Cancer Type",
                    _score: score
                };
            })
            .sort((a, b) => b._score - a._score)
            .slice(0, 14);

        return {
            _isFallback: true,
            cancerOverview: `Showing verified ${scope === "World" ? "worldwide" : (scope === "Country" ? countryQuery : "Indian")} comprehensive cancer centers and saved offline data for ${cancerQuery} while live search reconnects.`,
            primaryCancerType: "",
            hospitals: list,
            allTreatments: [
                { category: "Surgery", name: "Multidisciplinary Onco-Surgery", details: "Site-specific surgical evaluation by a dedicated oncology team.", availabilityInRegion: "Widely Available" },
                { category: "Systemic Therapy", name: "Chemotherapy, Targeted Therapy & Immunotherapy", details: "Biomarker-guided systemic treatment options based on pathology and molecular testing.", availabilityInRegion: "Widely Available" },
                { category: "Radiation Therapy", name: "IMRT / IGRT / SBRT & Particle Therapy", details: "Precision radiation modalities including Proton or Carbon-Ion therapy at select apex centers.", availabilityInRegion: "Select Apex Centers" },
                { category: "Clinical Trials / Emerging", name: "Clinical Trials & Cellular Therapies (TIL / CAR-T)", details: "Check the Clinical Trials tab for live recruiting studies on ClinicalTrials.gov and CTRI.", availabilityInRegion: "Clinical Trials / Emerging" }
            ],
            essentialTests: [
                { name: "Expert Pathology & IHC Review", why: "Confirms exact cancer subtype before starting treatment." },
                { name: "Next-Generation Sequencing (NGS) / Molecular Biomarker Panel", why: "Identifies targetable mutations and immunotherapy eligibility." }
            ],
            questionsForDoctor: [
                "Has my biopsy been reviewed by a subspecialty oncology pathologist?",
                "Which molecular or biomarker tests should be completed before finalizing my treatment plan?",
                "Am I eligible for targeted therapy, immunotherapy, or an active clinical trial?",
                "What financial aid, government schemes, or patient assistance programs are available here?"
            ],
            trialTips: "Live clinical trials are fetched directly from ClinicalTrials.gov and CTRI India even when AI search is busy."
        };
    },

    async callCareApi(payload) {
        const isCacheable = (payload.mode || "care_plan") === "care_plan";
        const cacheKey = isCacheable ? this.buildCacheKey(payload) : null;

        if (isCacheable && cacheKey) {
            const cached = this.readLocalCache(cacheKey, window.CCN_CONFIG.CLIENT_CACHE_TTL_MS);
            if (cached) {
                return { ...cached, _fromLocalCache: true };
            }
        }

        const res = await fetch(window.CCN_CONFIG.LIVE_API_PROXY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(json.error || `Proxy HTTP ${res.status}`);
        }

        const fromEdgeCache = res.headers.get("X-CCN-Cache") === "HIT";
        const enriched = { ...json, _fromEdgeCache: fromEdgeCache };

        if (isCacheable && cacheKey && Array.isArray(json.hospitals) && json.hospitals.length > 0) {
            this.writeLocalCache(cacheKey, enriched);
        }

        return enriched;
    },

    async fetchClinicalTrials(cancerQuery, scope, countryQuery) {
        const cacheKey = "ccn_trials_v1_" + JSON.stringify({
            cancer: this.normalizeText(cancerQuery),
            scope: this.normalizeText(scope || "india"),
            country: this.normalizeText(countryQuery)
        });

        const cached = this.readLocalCache(cacheKey, this.TRIALS_CACHE_TTL_MS);
        if (cached) return cached;

        const params = new URLSearchParams({
            "query.cond": cancerQuery,
            "pageSize": "20",
            "format": "json"
        });

        if (scope === "India") {
            params.set("query.locn", "India");
        } else if (scope === "Country" && countryQuery) {
            params.set("query.locn", countryQuery);
        }

        const url = `https://clinicaltrials.gov/api/v2/studies?${params.toString()}`;
        try {
            const res = await fetch(url);
            if (!res.ok) return [];
            const json = await res.json();
            const studies = Array.isArray(json.studies) ? json.studies : [];
            const targetCountry = scope === "India" ? "India" : (scope === "Country" ? countryQuery : "");

            const mapped = studies.map(st => {
                const p = st.protocolSection || {};
                const idMod = p.identificationModule || {};
                const statusMod = p.statusModule || {};
                const designMod = p.designModule || {};
                const armsMod = p.armsInterventionsModule || {};
                const locMod = p.contactsLocationsModule || {};

                const allSites = (locMod.locations || []).map(l => ({
                    facility: l.facility || "Clinical Trial Center",
                    city: l.city || "",
                    state: l.state || "",
                    country: l.country || "",
                    status: l.status || statusMod.overallStatus || "",
                    lat: l.geoPoint?.lat,
                    lng: l.geoPoint?.lon
                }));

                const matchedSites = targetCountry
                    ? allSites.filter(s => s.country.toLowerCase().includes(targetCountry.toLowerCase()))
                    : allSites;

                return {
                    nctId: idMod.nctId || "",
                    title: idMod.briefTitle || idMod.officialTitle || "Clinical Trial",
                    status: statusMod.overallStatus || "UNKNOWN",
                    phases: (designMod.phases || []).join(", ") || "Phase N/A",
                    interventions: (armsMod.interventions || []).map(i => i.name).filter(Boolean).slice(0, 4),
                    sites: matchedSites.length > 0 ? matchedSites : allSites.slice(0, 6),
                    url: idMod.nctId ? `https://clinicaltrials.gov/study/${idMod.nctId}` : "https://clinicaltrials.gov/"
                };
            });

            this.writeLocalCache(cacheKey, mapped);
            return mapped;
        } catch {
            return [];
        }
    }
};