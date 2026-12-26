/**
 * ============================================================================
 * map.js — On-Demand Interactive Care Map Modal (Leaflet + OpenStreetMap)
 * Isolated module: handles map modal open/close, markers, and PIN/city distance sort.
 * ============================================================================
 */

window.CCN = window.CCN || {};

window.CCN.map = {
    ensureMap() {
        const st = window.CCN.state;
        if (st.map) {
            setTimeout(() => st.map.invalidateSize(), 150);
            return;
        }
        st.map = L.map("careMap", { scrollWheelZoom: false }).setView([22.5, 79.0], 4);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors"
        }).addTo(st.map);
        st.markerLayer = L.layerGroup().addTo(st.map);
    },

    updateMap(hospitals) {
        const modal = document.getElementById("mapModal");
        // Only render Leaflet tiles/markers when modal is actually open (prevents hidden-size glitches)
        if (!modal || modal.classList.contains("hidden")) return;

        const st = window.CCN.state;
        const { escapeHtml } = window.CCN.utils;
        this.ensureMap();
        st.markerLayer.clearLayers();
        const bounds = [];

        (hospitals || []).forEach(h => {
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

            const site = window.resolveHospitalWebsite(h, st.groundedDomains);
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
            marker.addTo(st.markerLayer);
            bounds.push([lat, lng]);
        });

        (st.trials || []).forEach(t => {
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
                    `).addTo(st.markerLayer);
                    bounds.push([s.lat, s.lng]);
                }
            });
        });

        if (bounds.length > 0) {
            st.map.fitBounds(bounds, { padding: [30, 30], maxZoom: st.scope === "World" ? 4 : 9 });
        } else {
            st.map.setView(st.scope === "India" ? [22.5, 79.0] : [20, 10], st.scope === "India" ? 5 : 2);
        }
    },

    openModal() {
        const modal = document.getElementById("mapModal");
        if (!modal) return;
        modal.classList.remove("hidden");
        setTimeout(() => {
            const list = window.CCN.hospitals ? window.CCN.hospitals.getFiltered() : window.CCN.state.hospitals;
            this.updateMap(list);
            if (window.CCN.state.map) window.CCN.state.map.invalidateSize();
        }, 120);
    },

    closeModal() {
        document.getElementById("mapModal")?.classList.add("hidden");
    },

    async sortByPinOrCity() {
        const { showToast } = window.CCN.utils;
        const st = window.CCN.state;
        const q = document.getElementById("pinInput")?.value.trim();
        if (!q) return showToast("Enter a PIN/ZIP code or city name.");

        showToast("Finding location...");
        try {
            const cc = st.scope === "India" ? "&countrycodes=in" : "";
            const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json${cc}&limit=1&q=${encodeURIComponent(q)}`);
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
                st.userCoords = { lat: Number(data[0].lat), lng: Number(data[0].lon) };
                window.CCN.hospitals.render();
                showToast(`Sorted by distance from ${q}`);
            } else {
                showToast("Location not found. Try a city name.");
            }
        } catch {
            showToast("Could not look up location.");
        }
    }
};