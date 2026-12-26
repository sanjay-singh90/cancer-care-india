/**
 * ============================================================================
 * treatments-trials.js — Treatments & Tests, Verbatim Clinical Trials & Aid
 * Isolated module: treatment-to-hospital jump links, exact registry trials,
 * and region-aware financial aid cards.
 * ============================================================================
 */

window.CCN = window.CCN || {};

window.CCN.treatmentsTrials = {
    renderTreatmentsAndTests() {
        const st = window.CCN.state;
        const { escapeHtml, hospitalOffersTreatment, switchToTab } = window.CCN.utils;
        const plan = st.carePlan || {};
        const treatments = Array.isArray(plan.allTreatments) ? plan.allTreatments : [];
        const tests = Array.isArray(plan.essentialTests) ? plan.essentialTests : [];
        const questions = Array.isArray(plan.questionsForDoctor) ? plan.questionsForDoctor : [];

        document.getElementById("tabCountTreatments").textContent = String(treatments.length);

        const treatmentsEl = document.getElementById("treatmentsList");
        treatmentsEl.innerHTML = treatments.length
            ? treatments.map((t, idx) => {
                const avail = t.availabilityInRegion || t.availabilityInIndia || "Select Apex Centers";
                const availClass = /widely/i.test(avail)
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : /trial|emerging/i.test(avail)
                        ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                        : "bg-amber-50 text-amber-800 border-amber-200";
                const matchedCount = st.hospitals.filter(h => hospitalOffersTreatment(h, t.name, t.category)).length;
                return `
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-[10px] font-extrabold uppercase tracking-wider text-brand-700">${escapeHtml(t.category || "Therapy")}</span>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${availClass}">${escapeHtml(avail)}</span>
                    </div>
                    <div class="text-sm font-extrabold text-slate-900">${escapeHtml(t.name)}</div>
                    <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(t.details || "")}</p>
                    <div class="pt-1">
                        <button type="button" data-treatment-idx="${idx}"
                            class="view-treatment-hospitals-btn inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-900 hover:underline">
                            <span>${matchedCount > 0
                                ? `View Hospitals Offering This (${matchedCount} matched)`
                                : "Find Hospitals Offering This Treatment"}</span>
                            <span>&rarr;</span>
                        </button>
                    </div>
                </div>`;
            }).join("")
            : `<p class="text-xs text-slate-500">No treatment details loaded yet.</p>`;

        treatmentsEl.querySelectorAll(".view-treatment-hospitals-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                const t = treatments[Number(btn.getAttribute("data-treatment-idx"))];
                if (!t) return;
                st.selectedTreatmentFilter = t.name || "";
                st.selectedTreatmentCategory = t.category || "";
                st.activeSectorPill = "";
                st.selectedHospitalFilter = "";

                switchToTab("hospitals");
                window.CCN.hospitals.render();
                document.getElementById("tab-hospitals")?.scrollIntoView({ behavior: "smooth", block: "start" });

                if (window.CCN.hospitals.getFiltered().length === 0) {
                    await window.CCN.hospitals.loadMoreHospitals(t.name);
                }
            });
        });

        document.getElementById("testsList").innerHTML = tests.length
            ? tests.map(test => `
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs font-extrabold text-slate-900">${escapeHtml(test.name)}</div>
                    <p class="text-[11px] text-slate-600 mt-0.5">${escapeHtml(test.why || "")}</p>
                </div>`).join("")
            : `<p class="text-xs text-slate-500">Ask your oncologist about pathology review &amp; molecular biomarker profiling.</p>`;

        const cleanQuestions = questions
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

        document.getElementById("questionsList").innerHTML = cleanQuestions.length
            ? cleanQuestions.map(q => `<li>${escapeHtml(q)}</li>`).join("")
            : `<li>What is the exact stage and biomarker profile of this cancer?</li>`;
    },

    renderClinicalTrials() {
        const st = window.CCN.state;
        const { escapeHtml, getActiveCountryLabel, showToast } = window.CCN.utils;
        const container = document.getElementById("trialsList");
        let trials = [...st.trials];

        if (st.selectedTrialFilter === "RECRUITING") {
            trials = trials.filter(t => t.status === "RECRUITING");
        } else if (st.selectedTrialFilter === "ACTIVE_NOT_RECRUITING") {
            trials = trials.filter(t => t.status === "ACTIVE_NOT_RECRUITING");
        }

        document.getElementById("tabCountTrials").textContent = String(trials.length);
        document.getElementById("trialTipsText").textContent =
            st.carePlan?.trialTips ||
            st.carePlan?.indianTrialTips ||
            "Live clinical trials are shown verbatim directly from ClinicalTrials.gov (100% free, no quota limit).";

        if (trials.length === 0) {
            container.innerHTML = `
                <div class="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2">
                    <p class="text-sm font-bold text-slate-800">No matching trials found in ${escapeHtml(getActiveCountryLabel())} right now.</p>
                    <p class="text-xs text-slate-500">Try expanding your search scope to <strong>Worldwide</strong> or check the CTRI / WHO ICTRP registries above.</p>
                </div>`;
            return;
        }

        const qLow = (st.cancerQuery || "").toLowerCase().trim();

        container.innerHTML = trials.map((t, idx) => {
            const isSaved = st.savedTrials.some(s => s.nctId === t.nctId);
            const statusClass = t.status === "RECRUITING"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-slate-100 text-slate-700 border-slate-200";
            const conditions = Array.isArray(t.conditions) ? t.conditions : [];
            const exactListed = qLow && (
                conditions.some(c => c.toLowerCase().includes(qLow)) ||
                String(t.title || "").toLowerCase().includes(qLow)
            );
            const honestyBadge = exactListed
                ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">Exact Search Term Listed in Registry</span>`
                : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">Primary / Broader Condition Listed in Registry</span>`;

            return `
            <article class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-2.5">
                <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${statusClass}">${escapeHtml(t.status.replace(/_/g, " "))}</span>
                        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-800">${escapeHtml(t.nctId)}</span>
                        <span class="text-[11px] font-semibold text-slate-500">${escapeHtml(t.phases)}</span>
                        ${honestyBadge}
                    </div>
                    <button type="button" data-save-trial="${idx}"
                        class="save-trial-btn px-2.5 py-1 rounded-lg border text-xs font-bold ${isSaved ? "bg-indigo-600 text-white border-indigo-600" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50"}">
                        ${isSaved ? "&#9733; Saved" : "&#9734; Save Trial"}
                    </button>
                </div>

                <h4 class="text-sm font-extrabold text-slate-900 leading-snug">${escapeHtml(t.title)}</h4>

                ${conditions.length ? `
                <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[10px] font-bold uppercase text-slate-400">Conditions Listed in Trial:</span>
                    ${conditions.slice(0, 6).map(c => `<span class="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">${escapeHtml(c)}</span>`).join("")}
                </div>` : ""}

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
                const i = st.savedTrials.findIndex(s => s.nctId === t.nctId);
                if (i >= 0) {
                    st.savedTrials.splice(i, 1);
                    showToast("Removed trial from Care Plan");
                } else {
                    st.savedTrials.push(t);
                    showToast("Saved trial to Care Plan");
                }
                window.CCN.careplan.persist();
                this.renderClinicalTrials();
            });
        });
    },

    renderFinancialAid() {
        const grid = document.getElementById("aidCardsGrid");
        if (!grid) return;

        if (window.CCN.state.scope === "India") {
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
};