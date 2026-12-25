/**
 * ============================================================================
 * api.js — Network Layer with 7-Day Client Cache + Free Public Fallbacks
 * ============================================================================
 */

window.CCN_API = {
    buildCacheKey(payload) {
        const norm = {
            mode: payload.mode || "care_plan",
            cancer: String(payload.cancerQuery || "").toLowerCase().trim(),
            scope: payload.scope || "India",
            country: String(payload.countryQuery || "").toLowerCase().trim(),
            loc: String(payload.locationQuery || "").toLowerCase().trim(),
            sector: String(payload.sectorQuery || "").toLowerCase().trim(),
            pmjay: Boolean(payload.pmjayOnly),
            trial: Boolean(payload.trialOnly),
            treat: String(payload.treatmentQuery || "").toLowerCase().trim(),
            dept: String(payload.deptQuery || "").toLowerCase().trim(),
            lang: payload.lang || "en"
        };
        return "ccn_cache_v4_" + JSON.stringify(norm);
    },

    readLocalCache(key) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.savedAt || !parsed.data) return null;
            if (Date.now() - parsed.savedAt > window.CCN_CONFIG.CLIENT_CACHE_TTL_MS) {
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

    async callCareApi(payload) {
        const isCacheable = (payload.mode || "care_plan") === "care_plan";
        const cacheKey = isCacheable ? this.buildCacheKey(payload) : null;

        if (isCacheable && cacheKey) {
            const cached = this.readLocalCache(cacheKey);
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

            return studies.map(st => {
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
        } catch {
            return [];
        }
    }
};