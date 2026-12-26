/**
 * ============================================================================
 * utils.js — Shared App State & Pure Utility Helpers
 * Isolated module so every feature shares one clean state and helper API.
 * ============================================================================
 */

window.CCN = window.CCN || {};

window.CCN.state = {
    lang: "en",
    scope: "India",          // "India" | "Country" | "World"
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
    selectedTreatmentFilter: "",
    selectedTreatmentCategory: "",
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
    window.CCN.state.savedHospitals = JSON.parse(localStorage.getItem("cci_saved_hospitals") || "[]");
    window.CCN.state.savedTrials = JSON.parse(localStorage.getItem("cci_saved_trials") || "[]");
    window.CCN.state.lang = localStorage.getItem("ccn_lang") || "en";
} catch {}

window.CCN.utils = {
    toastTimer: null,

    escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    showToast(msg) {
        const el = document.getElementById("toast");
        if (!el) return;
        el.textContent = msg;
        el.classList.remove("hidden");
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
    },

    copyTextSafe(text) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand("copy");
            this.showToast("Copied to clipboard!");
        } catch {
            this.showToast("Could not copy automatically.");
        }
        document.body.removeChild(ta);
    },

    haversineKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
        return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    },

    getActiveCountryLabel() {
        const st = window.CCN.state;
        if (st.scope === "India") return "India";
        if (st.scope === "World") return "Worldwide";
        const sel = document.getElementById("countrySelect")?.value;
        if (sel === "Other (Type Country)") {
            return document.getElementById("customCountryInput")?.value.trim() || "International";
        }
        return sel || "United States";
    },

    switchToTab(targetTab) {
        document.querySelectorAll(".tab-btn").forEach(b => {
            const active = b.getAttribute("data-tab") === targetTab;
            b.className = active
                ? "tab-btn shrink-0 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-brand-600 text-white shadow-sm"
                : "tab-btn shrink-0 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50";
        });
        document.querySelectorAll(".tab-panel").forEach(p => {
            p.classList.toggle("hidden", p.id !== `tab-${targetTab}`);
        });
    },

    /**
     * Matches a hospital's actual treatmentsOffered against a selected standard
     * treatment name/category without modifying or inventing hospital data.
     */
    hospitalOffersTreatment(hospital, treatmentName, treatmentCategory = "") {
        const offered = Array.isArray(hospital?.treatmentsOffered) ? hospital.treatmentsOffered : [];
        if (!offered.length || !treatmentName) return false;

        const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
        const offeredJoined = norm(offered.join(" | "));
        const targetNorm = norm(treatmentName);
        if (!targetNorm) return false;

        if (offeredJoined.includes(targetNorm)) return true;

        const modalityGroups = [
            ["til", "tumor infiltrating", "lifileucel"],
            ["car-t", "car t", "cart"],
            ["tcr-t", "tcr t"],
            ["proton"],
            ["carbon-ion", "carbon ion", "heavy-ion", "particle"],
            ["cyberknife", "srs", "sbrt", "stereotactic"],
            ["hipec", "pipac", "cytoreductive"],
            ["bmt", "bone marrow", "stem cell", "hsct"],
            ["radioligand", "theranostics", "lu-177", "prrt"],
            ["immunotherapy", "anti-pd-1", "pd-1", "pd-l1", "ctla-4", "checkpoint", "pembrolizumab", "nivolumab", "ipilimumab"],
            ["targeted", "tki", "braf", "c-kit", "kit", "egfr", "alk", "parp", "imatinib", "dasatinib", "nilotinib"],
            ["adc", "antibody-drug", "antibody drug"],
            ["bispecific", "bite", "tebentafusp"],
            ["robotic", "surgery", "resection", "surgical"],
            ["radiation", "radiotherapy", "imrt", "igrt", "vmat", "brachytherapy"],
            ["chemotherapy", "systemic", "chemo"],
            ["clinical trial", "trial"]
        ];

        const catNorm = norm(treatmentCategory);
        for (const group of modalityGroups) {
            const targetHas = group.some(k => targetNorm.includes(k) || (catNorm && catNorm.includes(k)));
            if (targetHas) {
                if (group.some(k => offeredJoined.includes(k))) return true;
                if (["til", "car-t", "tcr-t", "proton", "carbon-ion", "hipec", "bmt", "radioligand"].includes(group[0])) {
                    return false;
                }
            }
        }

        const stopWords = new Set(["therapy", "treatment", "cancer", "systemic", "based", "with", "from", "select", "standard"]);
        const tokens = targetNorm.split(" ").filter(w => w.length >= 4 && !stopWords.has(w));
        return tokens.length > 0 && tokens.some(tok => offeredJoined.includes(tok));
    }
};