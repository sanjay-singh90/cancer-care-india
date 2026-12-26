/**
 * ============================================================================
 * careplan.js — Saved Care Plan Shortlist Modal & WhatsApp Brief Exporter
 * Isolated module: localStorage persistence, modal rendering, and brief copy.
 * ============================================================================
 */

window.CCN = window.CCN || {};

window.CCN.careplan = {
    persist() {
        const st = window.CCN.state;
        try {
            localStorage.setItem("cci_saved_hospitals", JSON.stringify(st.savedHospitals));
            localStorage.setItem("cci_saved_trials", JSON.stringify(st.savedTrials));
        } catch {}
        const countEl = document.getElementById("shortlistCount");
        if (countEl) {
            countEl.textContent = String(st.savedHospitals.length + st.savedTrials.length);
        }
    },

    openModal() {
        const st = window.CCN.state;
        const { escapeHtml } = window.CCN.utils;
        const modal = document.getElementById("shortlistModal");
        const content = document.getElementById("shortlistContent");
        if (!modal || !content) return;

        if (!st.savedHospitals.length && !st.savedTrials.length) {
            content.innerHTML = `<p class="text-sm text-slate-500 text-center py-8">No hospitals or trials saved yet.</p>`;
        } else {
            const hospHtml = st.savedHospitals.map(h => {
                const site = window.resolveHospitalWebsite(h, st.groundedDomains);
                return `
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs font-extrabold text-brand-700 uppercase">Saved Hospital</div>
                    <div class="text-sm font-extrabold text-slate-900 mt-0.5">${escapeHtml(h.name)} (${escapeHtml([h.city, h.country].filter(Boolean).join(", "))})</div>
                    <div class="text-xs text-slate-600 mt-0.5">Dept: ${escapeHtml(h.department || "Oncology")}</div>
                    <a href="${escapeHtml(site.url)}" target="_blank" rel="noopener noreferrer" class="text-xs text-brand-700 font-bold hover:underline">Website &nearr;</a>
                </div>`;
            }).join("");

            const trialHtml = st.savedTrials.map(t => `
                <div class="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                    <div class="text-xs font-extrabold text-indigo-700 uppercase">Saved Clinical Trial (${escapeHtml(t.nctId)})</div>
                    <div class="text-sm font-bold text-slate-900 mt-0.5">${escapeHtml(t.title)}</div>
                    <a href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-indigo-700 hover:underline mt-1 inline-block">View Protocol &nearr;</a>
                </div>`).join("");

            content.innerHTML = hospHtml + trialHtml;
        }
        modal.classList.remove("hidden");
    },

    closeModal() {
        document.getElementById("shortlistModal")?.classList.add("hidden");
    },

    clearAll() {
        const st = window.CCN.state;
        st.savedHospitals = [];
        st.savedTrials = [];
        this.persist();
        this.openModal();
        if (st.carePlan) {
            window.CCN.hospitals.render();
            window.CCN.treatmentsTrials.renderClinicalTrials();
        }
        window.CCN.utils.showToast("Care Plan cleared.");
    },

    copyBrief() {
        const st = window.CCN.state;
        const { getActiveCountryLabel, copyTextSafe } = window.CCN.utils;
        const lines = ["*Cancer Care Navigator — Saved Care Plan*"];
        if (st.cancerQuery) lines.push(`Diagnosis: ${st.cancerQuery} (${getActiveCountryLabel()})`);
        if (st.savedHospitals.length) {
            lines.push("", "*Shortlisted Hospitals:*");
            st.savedHospitals.forEach((h, i) => {
                const site = window.resolveHospitalWebsite(h, st.groundedDomains);
                lines.push(`${i + 1}. ${h.name} (${h.city || h.country || ""}) — ${h.department || "Oncology"} | ${site.url}`);
            });
        }
        if (st.savedTrials.length) {
            lines.push("", "*Saved Clinical Trials:*");
            st.savedTrials.forEach((t, i) => lines.push(`${i + 1}. ${t.nctId}: ${t.title} (${t.url})`));
        }
        copyTextSafe(lines.join("\n"));
    }
};