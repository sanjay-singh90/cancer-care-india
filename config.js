/**
 * ============================================================================
 * config.js — App Configuration, Starter Lists & Verified Website Resolver
 * ============================================================================
 */

window.CCN_CONFIG = {
    LIVE_API_PROXY_URL: "https://cancer-care-proxy.sanjaysingh90.workers.dev",
    CLIENT_CACHE_TTL_MS: 7 * 24 * 60 * 60 * 1000, // 7 days local browser cache

    CURATED_CANCERS: [
        "Mucosal Melanoma",
        "Cutaneous Melanoma",
        "Triple-Negative Breast Cancer (TNBC)",
        "HER2+ Breast Cancer",
        "Non-Small Cell Lung Cancer (NSCLC)",
        "Small Cell Lung Cancer (SCLC)",
        "Oral Cavity / Head & Neck Cancer",
        "Acute Myeloid Leukemia (AML)",
        "Chronic Myeloid Leukemia (CML)",
        "Multiple Myeloma",
        "Hodgkin / Non-Hodgkin Lymphoma",
        "Colorectal Cancer",
        "Gallbladder Cancer",
        "Hepatocellular Carcinoma (Liver Cancer)",
        "Pancreatic Cancer",
        "Gastric (Stomach) Cancer",
        "Esophageal Cancer",
        "Prostate Cancer",
        "Cervical Cancer",
        "Ovarian Cancer",
        "Endometrial (Uterine) Cancer",
        "Renal Cell Carcinoma (Kidney Cancer)",
        "Bladder Cancer",
        "Glioblastoma / Brain Tumor",
        "Osteosarcoma / Soft Tissue Sarcoma",
        "Thyroid Cancer",
        "Pediatric Leukemia (ALL)"
    ],

    CURATED_TREATMENTS: [
        "TIL Therapy (Tumor-Infiltrating Lymphocytes / Lifileucel)",
        "Immunotherapy (Anti-PD-1 / PD-L1 / CTLA-4 / LAG-3)",
        "CAR-T Cell Therapy",
        "TCR-T / Engineered Cellular Therapy",
        "Targeted Therapy (TKI / BRAF / c-KIT / EGFR / ALK / PARP)",
        "Antibody-Drug Conjugates (ADCs)",
        "Bispecific Antibodies (BiTEs / Tebentafusp)",
        "Oncolytic Virus Therapy (T-VEC) & Cancer Vaccines (mRNA)",
        "Proton Beam Therapy",
        "Carbon-Ion / Heavy-Ion Particle Therapy",
        "Radioligand Therapy / Theranostics (Lu-177 PSMA / PRRT)",
        "Robotic / Organ-Preserving Onco-Surgery",
        "HIPEC / PIPAC & Cytoreductive Surgery",
        "Bone Marrow / Stem Cell Transplant (BMT / HSCT)",
        "CyberKnife / Stereotactic Radiosurgery (SRS / SBRT)",
        "IMRT / IGRT / VMAT Radiation Therapy",
        "Brachytherapy / Interstitial Radiation",
        "TACE / TARE (Y-90 Radioembolization)",
        "RFA / Microwave / Cryoablation",
        "Hormone / Endocrine Therapy",
        "Chemotherapy / Systemic Therapy",
        "Photodynamic Therapy (PDT) & Hyperthermia",
        "Clinical Trial / Investigational Therapy"
    ],

    CURATED_DEPARTMENTS: [
        "Medical Oncology",
        "Surgical Oncology",
        "Radiation Oncology",
        "Head & Neck Oncology",
        "Breast Oncology",
        "Thoracic Oncology",
        "GI & HPB Oncology",
        "Gynecologic Oncology",
        "Uro-Oncology",
        "Hemato-Oncology & BMT",
        "Bone & Soft Tissue / Melanoma DMG",
        "Neuro-Oncology",
        "Pediatric Oncology"
    ],

    POPULAR_COUNTRIES: [
        "United States",
        "United Kingdom",
        "Germany",
        "Singapore",
        "Canada",
        "Australia",
        "Japan",
        "France",
        "Switzerland",
        "South Korea",
        "Netherlands",
        "Italy",
        "Spain",
        "United Arab Emirates",
        "Thailand",
        "Malaysia",
        "Brazil",
        "Other (Type Country)"
    ],

    /**
     * Verified official root URLs for major Indian & Global cancer hospitals.
     * Prevents broken AI-guessed domains or 404 subpages.
     */
    VERIFIED_HOSPITAL_WEBSITES: [
        // --- INDIA ---
        { match: ["actrec"], url: "https://actrec.gov.in/" },
        { match: ["tata memorial", "tmc mumbai", "tmh mumbai"], url: "https://tmc.gov.in/" },
        { match: ["tata medical center", "tmc kolkata"], url: "https://tmckolkata.com/" },
        { match: ["hbchrc", "homi bhabha cancer"], url: "https://tmc.gov.in/" },
        { match: ["aiims", "brairch", "nci jhajjar", "national cancer institute"], url: "https://www.aiims.edu/" },
        { match: ["kidwai"], url: "https://kmio.karnataka.gov.in/" },
        { match: ["adyar", "cancer institute (wia)"], url: "https://cancerinstitutewia.org/" },
        { match: ["regional cancer centre", "rcc thiruvananthapuram", "rcc trivandrum"], url: "https://www.rcctvm.gov.in/" },
        { match: ["cmc vellore", "christian medical college"], url: "https://www.cmch-vellore.edu/" },
        { match: ["rajiv gandhi cancer", "rgcirc"], url: "https://www.rgcirc.org/" },
        { match: ["pgimer"], url: "https://pgimer.edu.in/" },
        { match: ["jipmer"], url: "https://jipmer.edu.in/" },
        { match: ["sgpgi", "sanjay gandhi postgraduate"], url: "https://sgpgims.org.in/" },
        { match: ["basavatarakam", "indo american cancer"], url: "https://induscancer.com/" },
        { match: ["gujarat cancer", "gcri"], url: "https://www.gcriindia.org/" },
        { match: ["borooah", "bbci"], url: "https://www.bbcionline.org/" },
        { match: ["chittaranjan national cancer", "cnci"], url: "https://www.cnci.ac.in/" },
        { match: ["mahavir cancer"], url: "https://www.mahavircancersansthan.com/" },
        { match: ["acharya harihar"], url: "https://ahpgic.in/" },
        { match: ["apollo proton"], url: "https://proton.apollohospitals.com/" },
        { match: ["apollo cancer", "apollo hospital"], url: "https://www.apollohospitals.com/" },
        { match: ["medanta"], url: "https://www.medanta.org/" },
        { match: ["blk-max", "blk max"], url: "https://www.blkmaxhospital.com/" },
        { match: ["max super", "max hospital", "max healthcare"], url: "https://www.maxhealthcare.in/" },
        { match: ["fortis"], url: "https://www.fortishealthcare.com/" },
        { match: ["hcg"], url: "https://www.hcgoncology.com/" },
        { match: ["manipal hospital"], url: "https://www.manipalhospitals.com/" },
        { match: ["kokilaben"], url: "https://www.kokilabenhospital.com/" },
        { match: ["hinduja"], url: "https://www.hindujahospital.com/" },
        { match: ["amrita"], url: "https://www.amritahospitals.org/" },
        { match: ["narayana", "mazumdar shaw", "dharamshila"], url: "https://www.narayanahealth.org/" },
        { match: ["aster"], url: "https://www.asterhospitals.in/" },
        { match: ["artemis"], url: "https://www.artemishospitals.com/" },
        { match: ["yashoda"], url: "https://www.yashodahospitals.com/" },
        { match: ["kims"], url: "https://www.kimshospitals.com/" },
        { match: ["ruby hall"], url: "https://rubyhall.com/" },
        { match: ["deenanath", "deena nath"], url: "https://www.dmhospital.org/" },
        { match: ["american oncology"], url: "https://www.americanoncology.com/" },
        { match: ["sir ganga ram"], url: "https://sgrh.com/" },
        { match: ["jaslok"], url: "https://www.jaslokhospital.net/" },
        { match: ["nanavati"], url: "https://www.nanavatimaxhospital.org/" },

        // --- GLOBAL APEX CANCER CENTERS ---
        { match: ["md anderson"], url: "https://www.mdanderson.org/" },
        { match: ["memorial sloan kettering", "mskcc"], url: "https://www.mskcc.org/" },
        { match: ["mayo clinic"], url: "https://www.mayoclinic.org/" },
        { match: ["dana-farber", "dana farber"], url: "https://www.dana-farber.org/" },
        { match: ["johns hopkins", "sidney kimmel"], url: "https://www.hopkinsmedicine.org/kimmel-cancer-center" },
        { match: ["cleveland clinic"], url: "https://my.clevelandclinic.org/" },
        { match: ["stanford cancer"], url: "https://stanfordhealthcare.org/" },
        { match: ["ucsf"], url: "https://cancer.ucsf.edu/" },
        { match: ["fred hutch"], url: "https://www.fredhutch.org/" },
        { match: ["city of hope"], url: "https://www.cityofhope.org/" },
        { match: ["royal marsden"], url: "https://www.royalmarsden.nhs.uk/" },
        { match: ["christie nhs", "the christie"], url: "https://www.christie.nhs.uk/" },
        { match: ["uclh", "university college london hospital"], url: "https://www.uclh.nhs.uk/" },
        { match: ["gustave roussy"], url: "https://www.gustaveroussy.fr/en" },
        { match: ["institut curie"], url: "https://curie.fr/en" },
        { match: ["charite", "charité"], url: "https://www.charite.de/en/" },
        { match: ["heidelberg", "nct heidelberg"], url: "https://www.nct-heidelberg.de/en.html" },
        { match: ["national cancer centre singapore", "nccs"], url: "https://www.nccs.com.sg/" },
        { match: ["national university cancer institute", "ncis singapore"], url: "https://www.ncis.com.sg/" },
        { match: ["princess margaret"], url: "https://www.uhn.ca/PrincessMargaret" },
        { match: ["peter maccallum", "peter mac"], url: "https://www.petermac.org/" },
        { match: ["national cancer center japan", "national cancer center hospital"], url: "https://www.ncc.go.jp/en/" },
        { match: ["samsung medical center"], url: "https://www.samsunghospital.com/gb/language/english/main/index.do" },
        { match: ["asan medical center"], url: "https://eng.amc.seoul.kr/" },
        { match: ["netherlands cancer institute", "antoni van leeuwenhoek"], url: "https://www.nki.nl/" },
        { match: ["karolinska"], url: "https://www.karolinska.se/en/" },
        { match: ["bumrungrad"], url: "https://www.bumrungrad.com/" }
    ]
};

/**
 * Resolves a guaranteed working website link for any hospital.
 */
window.resolveHospitalWebsite = function resolveHospitalWebsite(hospital, groundedDomains = []) {
    const nameLow = String(hospital?.name || "").toLowerCase();
    for (const entry of window.CCN_CONFIG.VERIFIED_HOSPITAL_WEBSITES) {
        if (entry.match.some(k => nameLow.includes(k))) {
            return { url: entry.url, verified: true, isSearchFallback: false };
        }
    }

    if (hospital?.website && Array.isArray(groundedDomains) && groundedDomains.length > 0) {
        try {
            const raw = String(hospital.website).trim();
            const candidate = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
            const parsed = new URL(candidate);
            const hostClean = parsed.hostname.replace(/^www\./, "").toLowerCase();
            if (groundedDomains.some(gd => gd.includes(hostClean) || hostClean.includes(gd))) {
                return { url: parsed.origin + "/", verified: true, isSearchFallback: false };
            }
        } catch {}
    }

    const q = `${hospital?.name || ""} ${hospital?.city || ""} ${hospital?.country || ""} official website`.trim();
    return {
        url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
        verified: false,
        isSearchFallback: true
    };
};