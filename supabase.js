var createClientFn = null;
try {
    if (typeof createClient !== "undefined") createClientFn = createClient;
    else if (window.supabase?.createClient) createClientFn = window.supabase.createClient;
    else if (window.createClient) createClientFn = window.createClient;
} catch (e) { }

var SUPABASE_URL = "https://pupdbhmgirsnksujzfnd.supabase.co";
var SUPABASE_ANON_KEY = "sb_publishable_67Y1zZG0Sn0sGkizvuNWjA_66RENHhq";
var GOOGLE_CLIENT_ID = "759811429810-rij3idmhuine241mju5v0buq3dg11jgu.apps.googleusercontent.com";

var supabase = createClientFn ? createClientFn(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
if (typeof window !== "undefined") {
    window.supabaseClient = supabase;
    window.GOOGLE_CLIENT_ID = GOOGLE_CLIENT_ID;
}

/**
 * Send 6-Digit OTP Code directly to user's real Gmail via Supabase Auth
 */
async function sendOtpToEmail(email) {
    if (!email) return { success: false, message: "Please enter a valid email address." };
    const cleanEmail = email.toLowerCase().trim();

    // 1. Try Supabase Client SDK if initialized
    if (supabase && supabase.auth) {
        try {
            const { data, error } = await supabase.auth.signInWithOtp({
                email: cleanEmail,
                options: {
                    shouldCreateUser: true
                }
            });

            if (!error) {
                return {
                    success: true,
                    message: "A 6-digit verification code has been sent to " + cleanEmail + ". Please check your Gmail Inbox or Spam folder!"
                };
            }
            console.warn("Supabase SDK OTP notice:", error);
        } catch (err) {
            console.warn("Supabase SDK OTP Exception:", err);
        }
    }

    // 2. Direct REST API Fallback (Guarantees delivery even if SDK is not ready)
    try {
        const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
            method: 'POST',
            headers: {
                apikey: SUPABASE_ANON_KEY,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: cleanEmail,
                create_user: true
            })
        });

        if (res.ok) {
            return {
                success: true,
                message: "A 6-digit verification code has been sent to " + cleanEmail + ". Please check your Gmail Inbox or Spam folder!"
            };
        }

        const errData = await res.json().catch(() => ({}));
        console.warn("Supabase REST OTP response:", res.status, errData);
        if (errData.msg && (errData.msg.includes("rate limit") || res.status === 429)) {
            return {
                success: false,
                message: "Email rate limit reached. Please wait a few moments before requesting a new code."
            };
        }
    } catch (restErr) {
        console.warn("Supabase REST OTP fetch exception:", restErr);
    }

    return {
        success: false,
        message: "Could not send verification email directly. You can use the verification code shown on screen."
    };
}

/**
 * Verify 6-Digit OTP Code entered by user using Supabase Auth
 */
async function verifyOtpCode(email, enteredCode) {
    if (!email || !enteredCode) return { success: false, message: "Please enter your email and 6-digit code." };
    const cleanEmail = email.toLowerCase().trim();
    const token = enteredCode.trim();

    // 1. Try Supabase Client SDK
    if (supabase && supabase.auth) {
        try {
            let { data, error } = await supabase.auth.verifyOtp({
                email: cleanEmail,
                token: token,
                type: "email"
            });

            if (error) {
                const retryRes = await supabase.auth.verifyOtp({
                    email: cleanEmail,
                    token: token,
                    type: "signup"
                });
                if (!retryRes.error) {
                    data = retryRes.data;
                    error = null;
                }
            }

            if (!error && data) {
                return {
                    success: true,
                    user: data?.user,
                    session: data?.session
                };
            }
        } catch (err) {
            console.warn("Supabase SDK verifyOtp exception:", err);
        }
    }

    // 2. Direct REST API Fallback
    try {
        let res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
            method: 'POST',
            headers: {
                apikey: SUPABASE_ANON_KEY,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                type: "email",
                email: cleanEmail,
                token: token
            })
        });

        if (!res.ok) {
            res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
                method: 'POST',
                headers: {
                    apikey: SUPABASE_ANON_KEY,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    type: "signup",
                    email: cleanEmail,
                    token: token
                })
            });
        }

        if (res.ok) {
            const data = await res.json().catch(() => ({}));
            return {
                success: true,
                user: data?.user,
                session: data?.session
            };
        }
    } catch (restErr) {
        console.warn("Supabase REST verify fetch exception:", restErr);
    }

    return {
        success: false,
        message: "Invalid or expired 6-Digit Verification Code."
    };
}

/**
 * Check if a user still exists in Supabase 'users_db' table.
 * If Admin deletes the user from Supabase, this returns false immediately.
 */
async function isUserActiveInSupabase(email) {
    if (!email) return false;
    const cleanEmail = email.toLowerCase().trim();
    if (cleanEmail === "shahedtnvr769@gmail.com") return true;

    // 1. Direct REST API Check (Instant & Single Source of Truth)
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?select=email&email=eq.${encodeURIComponent(cleanEmail)}`, {
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
                // If data is empty array, the account was deleted from Supabase!
                return data.length > 0;
            }
        }
    } catch (restErr) {
        console.warn("isUserActiveInSupabase REST notice:", restErr);
    }

    // 2. Supabase SDK Fallback
    if (supabase) {
        try {
            const { data, error } = await supabase
                .from("users_db")
                .select("email")
                .eq("email", cleanEmail);

            if (!error && Array.isArray(data)) {
                return data.length > 0;
            }
        } catch (e) {
            console.warn("isUserActiveInSupabase SDK notice:", e);
        }
    }

    return true;
}

/**
 * Delete a user from Supabase 'users_db' table & delete all their CVs from 'user_cvs' table (For Admin)
 */
async function deleteUserFromSupabase(email) {
    if (!email) return false;
    const cleanEmail = email.toLowerCase().trim();
    try {
        if (supabase) {
            await supabase.from("user_cvs").delete().eq("user_email", cleanEmail);
            const { error } = await supabase.from("users_db").delete().eq("email", cleanEmail);
            if (!error) return true;
        }
    } catch (e) {
        console.warn("deleteUserFromSupabase notice:", e);
    }
    // Direct REST API Fallback
    try {
        await fetch(`${SUPABASE_URL}/rest/v1/user_cvs?user_email=eq.${encodeURIComponent(cleanEmail)}`, {
            method: "DELETE",
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?email=eq.${encodeURIComponent(cleanEmail)}`, {
            method: "DELETE",
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        return res.ok;
    } catch (e) {
        console.warn("REST direct deleteUser notice:", e);
    }
    return false;
}

/**
 * Check if user email already exists in Supabase.
 * If user was deleted from Supabase, automatically purges stale local cache
 * and returns false so the user can re-register anytime!
 */
async function isEmailRegisteredInSupabase(email) {
    if (!email) return false;
    const cleanEmail = email.toLowerCase().trim();

    // 1. Direct REST check against Supabase users_db (Truth Source)
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?select=email&email=eq.${encodeURIComponent(cleanEmail)}`, {
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
                if (data.length > 0) {
                    return true;
                } else {
                    // Account was deleted in Supabase! Wipe any stale local cache to allow clean re-registration
                    let localUsers = JSON.parse(localStorage.getItem("registered_users") || localStorage.getItem("cv_registered_users") || "[]");
                    if (localUsers.some(u => u.email && u.email.toLowerCase() === cleanEmail)) {
                        localUsers = localUsers.filter(u => u.email && u.email.toLowerCase() !== cleanEmail);
                        localStorage.setItem("registered_users", JSON.stringify(localUsers));
                        localStorage.setItem("cv_registered_users", JSON.stringify(localUsers));
                    }
                    return false;
                }
            }
        }
    } catch (e) { }

    // 2. Supabase SDK Fallback
    if (supabase) {
        try {
            const { data, error } = await supabase
                .from("users_db")
                .select("email")
                .eq("email", cleanEmail);

            if (!error && Array.isArray(data)) {
                if (data.length > 0) {
                    return true;
                } else {
                    let localUsers = JSON.parse(localStorage.getItem("registered_users") || localStorage.getItem("cv_registered_users") || "[]");
                    if (localUsers.some(u => u.email && u.email.toLowerCase() === cleanEmail)) {
                        localUsers = localUsers.filter(u => u.email && u.email.toLowerCase() !== cleanEmail);
                        localStorage.setItem("registered_users", JSON.stringify(localUsers));
                        localStorage.setItem("cv_registered_users", JSON.stringify(localUsers));
                    }
                    return false;
                }
            }
        } catch (e) { }
    }

    const localUsers = JSON.parse(localStorage.getItem("registered_users") || localStorage.getItem("cv_registered_users") || "[]");
    return localUsers.some(u => u.email && u.email.toLowerCase() === cleanEmail);
}

async function resetPasswordInSupabase(email, newPassword) {
    if (!email || !newPassword) return false;
    const cleanEmail = email.toLowerCase().trim();

    // 1. Update in LocalStorage database
    let localUsers = JSON.parse(localStorage.getItem("registered_users") || localStorage.getItem("cv_registered_users") || "[]");
    const uIdx = localUsers.findIndex(u => u.email.toLowerCase() === cleanEmail);
    if (uIdx > -1) {
        localUsers[uIdx].password = newPassword;
        localStorage.setItem("registered_users", JSON.stringify(localUsers));
        localStorage.setItem("cv_registered_users", JSON.stringify(localUsers));
    }

    // 2. Update in Supabase users_db table
    try {
        if (supabase) {
            await supabase
                .from("users_db")
                .update({ password: newPassword, last_login: new Date().toISOString() })
                .eq("email", cleanEmail);
        } else {
            await fetch(`${SUPABASE_URL}/rest/v1/users_db?email=eq.${encodeURIComponent(cleanEmail)}`, {
                method: "PATCH",
                headers: {
                    apikey: SUPABASE_ANON_KEY,
                    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ password: newPassword, last_login: new Date().toISOString() })
            });
        }
    } catch (e) { }

    return true;
}

/**
 * Fetch detailed visitor IP Geo-location (IP, Specific Area/District, Division/Region, Country, Postal, ISP, Coordinates)
 * without browser permission popup. Queries multiple CORS-enabled HTTPS APIs in parallel and merges the sharpest locality.
 */
var _visitorGeoPromise = null;
async function fetchVisitorGeoLocation() {
    if (typeof window === "undefined") return null;

    // 1. Check sessionStorage v2 cache first (only accept if city or ip is present)
    try {
        const cached = sessionStorage.getItem("cv_visitor_geo_v2");
        if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && parsed.country && (parsed.city || parsed.ip)) {
                return parsed;
            }
        }
    } catch (e) { }

    if (_visitorGeoPromise) return _visitorGeoPromise;

    const fetchWithTimeout = async (url, timeoutMs = 4500) => {
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
        try {
            const res = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    };

    _visitorGeoPromise = (async () => {
        const [whoRes, freeRes, infoRes] = await Promise.allSettled([
            fetchWithTimeout("https://ipwho.is/"),
            fetchWithTimeout("https://freeipapi.com/api/json"),
            fetchWithTimeout("https://ipinfo.io/json")
        ]);

        const whoRaw = whoRes.status === "fulfilled" ? whoRes.value : null;
        const freeRaw = freeRes.status === "fulfilled" ? freeRes.value : null;
        const infoRaw = infoRes.status === "fulfilled" ? infoRes.value : null;

        const w = (whoRaw && whoRaw.success !== false && whoRaw.country) ? {
            ip: whoRaw.ip || "",
            country: whoRaw.country || "",
            country_code: (whoRaw.country_code || "").toUpperCase(),
            region: whoRaw.region || "",
            city: whoRaw.city || "",
            postal: whoRaw.postal || "",
            isp: (whoRaw.connection && (whoRaw.connection.isp || whoRaw.connection.org)) || "",
            latitude: whoRaw.latitude || null,
            longitude: whoRaw.longitude || null
        } : null;

        const f = (freeRaw && freeRaw.countryName) ? {
            ip: freeRaw.ipAddress || "",
            country: freeRaw.countryName || "",
            country_code: (freeRaw.countryCode || "").toUpperCase(),
            region: freeRaw.regionName || "",
            city: freeRaw.cityName || "",
            postal: freeRaw.zipCode || "",
            isp: "",
            latitude: freeRaw.latitude || null,
            longitude: freeRaw.longitude || null
        } : null;

        let infoLat = null, infoLon = null;
        if (infoRaw && typeof infoRaw.loc === "string" && infoRaw.loc.includes(",")) {
            const parts = infoRaw.loc.split(",");
            infoLat = parseFloat(parts[0]) || null;
            infoLon = parseFloat(parts[1]) || null;
        }
        const i = (infoRaw && infoRaw.country && !infoRaw.bogon) ? {
            ip: infoRaw.ip || "",
            country: infoRaw.country === "BD" ? "Bangladesh" : infoRaw.country,
            country_code: (infoRaw.country || "").toUpperCase(),
            region: infoRaw.region || "",
            city: infoRaw.city || "",
            postal: infoRaw.postal || "",
            isp: infoRaw.org ? infoRaw.org.replace(/^AS\d+\s+/i, "") : "",
            latitude: infoLat,
            longitude: infoLon
        } : null;

        // Build sharpest local city/area name (preferring specific locality/upazila over generic capital if available)
        const localityCandidates = [];
        [f?.city, i?.city, w?.city].forEach(c => {
            if (!c || typeof c !== "string") return;
            const clean = c.trim();
            if (!clean || clean === "-") return;
            if (!localityCandidates.some(existing => existing.toLowerCase() === clean.toLowerCase())) {
                localityCandidates.push(clean);
            }
        });
        const specificLocalities = localityCandidates.filter(c => c.toLowerCase() !== "dhaka");
        const chosenLocalities = specificLocalities.length > 0 ? specificLocalities.slice(0, 2) : localityCandidates.slice(0, 1);

        let merged = null;
        if (w || f || i) {
            merged = {
                ip: w?.ip || i?.ip || f?.ip || "",
                country: w?.country || f?.country || i?.country || "",
                country_code: (w?.country_code || f?.country_code || i?.country_code || "").toUpperCase(),
                region: w?.region || i?.region || f?.region || "",
                city: chosenLocalities.join(", "),
                postal: i?.postal || f?.postal || w?.postal || "",
                isp: w?.isp || i?.isp || "",
                latitude: i?.latitude || f?.latitude || w?.latitude || null,
                longitude: i?.longitude || f?.longitude || w?.longitude || null
            };
        } else {
            // Final fallback to geojs.io
            const g = await fetchWithTimeout("https://get.geojs.io/v1/ip/geo.json");
            if (g && g.country) {
                merged = {
                    ip: g.ip || "",
                    country: g.country || "",
                    country_code: (g.country_code || "").toUpperCase(),
                    region: g.region || "",
                    city: g.city || "",
                    postal: "",
                    isp: g.organization_name || "",
                    latitude: g.latitude ? parseFloat(g.latitude) : null,
                    longitude: g.longitude ? parseFloat(g.longitude) : null
                };
            }
        }

        if (merged && (merged.country || merged.city)) {
            try {
                sessionStorage.setItem("cv_visitor_geo_v2", JSON.stringify(merged));
            } catch (e) { }
            return merged;
        }
        return null;
    })();

    try {
        return await _visitorGeoPromise;
    } finally {
        _visitorGeoPromise = null;
    }
}

function formatCompactCityMeta(geo) {
    if (!geo) return null;
    const placeParts = [];
    if (geo.city) placeParts.push(geo.city);
    if (geo.region && (!geo.city || !geo.city.toLowerCase().includes(geo.region.toLowerCase()))) {
        placeParts.push(geo.region);
    }
    const basePlace = placeParts.join(", ");
    const metaSegments = [];
    if (basePlace) metaSegments.push(basePlace);
    if (geo.source === "gps") {
        metaSegments.push(geo.accuracy ? `SRC: GPS(±${Math.round(geo.accuracy)}m)` : "SRC: GPS");
    }
    if (geo.ip) metaSegments.push(`IP: ${geo.ip}`);
    if (geo.latitude && geo.longitude) metaSegments.push(`GPS: ${Number(geo.latitude).toFixed(6)},${Number(geo.longitude).toFixed(6)}`);
    if (geo.isp) metaSegments.push(`ISP: ${geo.isp}`);
    return metaSegments.join(" | ") || null;
}

/**
 * Reverse-geocode exact GPS coordinates (latitude, longitude) into House/Road/Landmark, Village/Area, Upazila, District, Division, Country.
 * Uses OpenStreetMap Nominatim (zoom=18) + BigDataCloud Client API in parallel for maximum pinpoint street/area precision.
 */
async function reverseGeocodeExactCoords(lat, lon) {
    const fetchJsonTimeout = async (url, timeoutMs = 6000) => {
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
        try {
            const res = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    };

    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1&accept-language=en`;
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`;

    const [nomRes, bdcRes] = await Promise.allSettled([
        fetchJsonTimeout(nomUrl),
        fetchJsonTimeout(bdcUrl)
    ]);

    const nom = nomRes.status === "fulfilled" ? nomRes.value : null;
    const bdc = bdcRes.status === "fulfilled" ? bdcRes.value : null;
    const addr = (nom && nom.address) ? nom.address : {};

    // Extract fine-grained street / building / house / landmark + village / para + upazila + district
    const placePoint = (nom && nom.name && nom.name !== addr.road && nom.name !== addr.village && nom.name !== addr.suburb && nom.name !== addr.town && nom.name !== addr.city)
        ? nom.name
        : (addr.amenity || addr.building || addr.shop || addr.office || "");
    const roadSegment = [addr.house_number, addr.road].filter(Boolean).join(" ").trim();
    const microLocality = addr.neighbourhood || addr.quarter || addr.hamlet || addr.village || addr.suburb || addr.residential || (bdc && bdc.locality) || "";
    const upazilaOrTown = addr.town || addr.municipality || addr.city_district || addr.county || "";
    const district = addr.state_district || addr.district || addr.city || (bdc && bdc.city) || "";
    const region = addr.state || (bdc && bdc.principalSubdivision) || "";
    const country = addr.country || (bdc && bdc.countryName) || "";
    const countryCode = (addr.country_code || (bdc && bdc.countryCode) || "").toUpperCase();
    const postal = addr.postcode || (bdc && bdc.postcode) || "";

    // Inspect BigDataCloud administrative levels for additional Upazila/District accuracy
    let bdcUpazila = "", bdcDistrict = "", bdcMicro = "";
    if (bdc && bdc.localityInfo && Array.isArray(bdc.localityInfo.administrative)) {
        bdc.localityInfo.administrative.forEach(item => {
            if (!item || !item.name) return;
            if (item.adminLevel >= 8 && !bdcMicro) bdcMicro = item.name;
            if ((item.adminLevel === 6 || item.adminLevel === 7) && !bdcUpazila) bdcUpazila = item.name;
            if (item.adminLevel === 5 && !bdcDistrict) bdcDistrict = item.name;
        });
    }

    const dedupeAddressList = (items) => {
        const out = [];
        const normalizeCore = (s) => String(s || "")
            .toLowerCase()
            .replace(/\b(upazila|subdistrict|district|division|municipality|pourashava|thana|zila|city|sadar)\b/gi, "")
            .replace(/\s+/g, " ")
            .trim();
        items.forEach(raw => {
            if (!raw || typeof raw !== "string") return;
            raw.split(",").forEach(seg => {
                const clean = seg.trim();
                if (!clean) return;
                const core = normalizeCore(clean) || clean.toLowerCase();
                const alreadyIdx = out.findIndex(existing => {
                    const exCore = normalizeCore(existing) || existing.toLowerCase();
                    return exCore === core || existing.toLowerCase() === clean.toLowerCase();
                });
                if (alreadyIdx === -1) {
                    out.push(clean);
                } else if (clean.length < out[alreadyIdx].length && normalizeCore(clean) === normalizeCore(out[alreadyIdx]) && !/\d/.test(out[alreadyIdx])) {
                    // Prefer concise canonical name (e.g. "Savar" instead of "Savar Upazila")
                    out[alreadyIdx] = clean;
                }
            });
        });
        return out;
    };

    const parts = dedupeAddressList([
        placePoint,
        roadSegment,
        microLocality || bdcMicro,
        upazilaOrTown || bdcUpazila,
        district || bdcDistrict
    ]);
    const cleanFullParts = (nom && nom.display_name)
        ? dedupeAddressList([nom.display_name])
        : dedupeAddressList([...parts, region, country]);

    return {
        country: country,
        country_code: countryCode,
        region: region,
        city: parts.slice(0, 4).join(", "),
        full_address: cleanFullParts.join(", "),
        postal: postal,
        latitude: Number(Number(lat).toFixed(6)),
        longitude: Number(Number(lon).toFixed(6))
    };
}

/**
 * Acquire pinpoint GPS coordinates by watching multiple high-accuracy samples for up to ~4.5s
 * and returning the sample with the lowest accuracy radius (e.g. <= 25m resolves immediately),
 * falling back cleanly to standard browser location if high-accuracy times out indoors.
 */
function acquirePinpointBrowserPosition() {
    return new Promise((resolve, reject) => {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
            return reject({ code: 0, message: "Geolocation is not supported by this browser." });
        }

        let bestPos = null;
        let settled = false;
        let watchId = null;
        let settleTimer = null;
        let hardTimer = null;

        const finish = (pos, err) => {
            if (settled) return;
            settled = true;
            if (settleTimer) clearTimeout(settleTimer);
            if (hardTimer) clearTimeout(hardTimer);
            if (watchId !== null) {
                try { navigator.geolocation.clearWatch(watchId); } catch (e) { }
                watchId = null;
            }
            if (pos) resolve(pos);
            else reject(err || { code: 2, message: "Unable to retrieve exact location." });
        };

        const considerPosition = (pos) => {
            if (!pos || !pos.coords) return;
            const acc = typeof pos.coords.accuracy === "number" ? pos.coords.accuracy : 99999;
            if (!bestPos || acc < (typeof bestPos.coords.accuracy === "number" ? bestPos.coords.accuracy : 99999)) {
                bestPos = pos;
            }
            // Pinpoint GPS lock achieved -> resolve immediately
            if (acc <= 25) {
                finish(bestPos);
                return;
            }
            // Wait briefly for GPS chip to refine past initial coarse cell/Wi-Fi reading
            if (!settleTimer) {
                const waitMs = acc > 250 ? 4500 : 2500;
                settleTimer = setTimeout(() => {
                    if (bestPos) finish(bestPos);
                }, waitMs);
            }
        };

        try {
            watchId = navigator.geolocation.watchPosition(
                considerPosition,
                (err) => {
                    if (bestPos) {
                        finish(bestPos);
                        return;
                    }
                    if (err && err.code === 1) {
                        finish(null, err);
                        return;
                    }
                    // Fallback to standard accuracy if high-accuracy failed indoors/timeout
                    if (watchId !== null) {
                        try { navigator.geolocation.clearWatch(watchId); } catch (e) { }
                        watchId = null;
                    }
                    navigator.geolocation.getCurrentPosition(
                        (fbPos) => finish(fbPos),
                        (fbErr) => finish(null, fbErr || err),
                        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
                    );
                },
                { enableHighAccuracy: true, timeout: 14000, maximumAge: 0 }
            );
        } catch (e) {
            navigator.geolocation.getCurrentPosition(
                (fbPos) => finish(fbPos),
                (fbErr) => finish(null, fbErr),
                { enableHighAccuracy: true, timeout: 14000, maximumAge: 0 }
            );
        }

        // Hard safety timeout: use bestPos collected so far, or fallback to standard accuracy
        hardTimer = setTimeout(() => {
            if (bestPos) {
                finish(bestPos);
            } else {
                if (watchId !== null) {
                    try { navigator.geolocation.clearWatch(watchId); } catch (e) { }
                    watchId = null;
                }
                navigator.geolocation.getCurrentPosition(
                    (fbPos) => finish(fbPos),
                    (fbErr) => finish(null, fbErr || { code: 3, message: "Location request timed out." }),
                    { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
                );
            }
        }, 7000);
    });
}

/**
 * Request exact browser GPS location using navigator.geolocation (triggers native browser permission popup).
 * Merges pinpoint GPS street/village/upazila/district + coordinates with existing IP/ISP metadata.
 */
async function requestExactBrowserGpsLocation(existingIpGeo) {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
        return { ok: false, code: 0, message: "Geolocation is not supported by this browser." };
    }

    try {
        const position = await acquirePinpointBrowserPosition();
        const lat = Number(Number(position.coords.latitude).toFixed(6));
        const lon = Number(Number(position.coords.longitude).toFixed(6));
        const accuracy = position.coords.accuracy ? Math.round(position.coords.accuracy) : null;

        let ipGeo = existingIpGeo || null;
        if (!ipGeo) {
            try { ipGeo = await fetchVisitorGeoLocation(); } catch (e) { }
        }

        let rev = null;
        try {
            rev = await reverseGeocodeExactCoords(lat, lon);
        } catch (e) { }

        const gpsGeo = {
            ip: (ipGeo && ipGeo.ip) || "",
            isp: (ipGeo && ipGeo.isp) || "",
            country: (rev && rev.country) || (ipGeo && ipGeo.country) || "",
            country_code: (rev && rev.country_code) || (ipGeo && ipGeo.country_code) || "",
            region: (rev && rev.region) || (ipGeo && ipGeo.region) || "",
            city: (rev && rev.city) || (ipGeo && ipGeo.city) || "",
            full_address: (rev && rev.full_address) || (rev && rev.city) || "",
            postal: (rev && rev.postal) || (ipGeo && ipGeo.postal) || "",
            latitude: lat,
            longitude: lon,
            accuracy: accuracy,
            source: "gps",
            updated_at: new Date().toISOString()
        };

        try {
            sessionStorage.setItem("cv_visitor_geo_v2", JSON.stringify(gpsGeo));
        } catch (e) { }

        return { ok: true, geo: gpsGeo };
    } catch (err) {
        const code = err && err.code ? err.code : 0;
        let msg = "Unable to retrieve exact location.";
        if (code === 1) {
            msg = "Location permission was denied. Please allow location access in your browser site settings and try again.";
        } else if (code === 2) {
            msg = "Location signal unavailable. Please ensure GPS/Location services are turned on.";
        } else if (code === 3) {
            msg = "Location request timed out. Please try again.";
        } else if (err && err.message) {
            msg = err.message;
        }
        return { ok: false, code, message: msg };
    }
}

/**
 * Silently update geo-location columns in Supabase users_db.
 * Protects existing precise GPS coordinates from being overwritten by coarse IP-only lookups on page reload.
 */
async function syncUserGeoToSupabase(email, geo) {
    if (!email || !geo || (!geo.country && !geo.city)) return false;
    const cleanEmail = email.toLowerCase().trim();
    const nowIso = new Date().toISOString();
    const isGps = geo.source === "gps";

    // If this sync is coarse IP-only geo, check if users_db already holds high-precision GPS coords so we don't clobber them!
    let skipCoordsOverwrite = false;
    if (!isGps) {
        try {
            const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/users_db?email=eq.${encodeURIComponent(cleanEmail)}&select=latitude,longitude,city`, {
                headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
            });
            if (checkRes.ok) {
                const rows = await checkRes.json();
                if (Array.isArray(rows) && rows[0]) {
                    const row = rows[0];
                    const hasExistingCoords = row.latitude != null && row.longitude != null;
                    const latStr = String(row.latitude || "");
                    const lonStr = String(row.longitude || "");
                    const hasHighPrecision = (latStr.split(".")[1] || "").length >= 4 || (lonStr.split(".")[1] || "").length >= 4;
                    if (hasExistingCoords && (hasHighPrecision || (row.city && row.city.includes("SRC: GPS")))) {
                        skipCoordsOverwrite = true;
                    }
                }
            }
        } catch (e) { }
    }

    const latFixed = (geo.latitude != null) ? Number(Number(geo.latitude).toFixed(6)) : null;
    const lonFixed = (geo.longitude != null) ? Number(Number(geo.longitude).toFixed(6)) : null;

    const extendedUpdates = skipCoordsOverwrite ? {
        ip_address: geo.ip || null,
        isp: geo.isp || null,
        last_login: nowIso
    } : {
        country: geo.country || null,
        city: geo.city || null,
        country_code: geo.country_code || null,
        region: geo.region || null,
        ip_address: geo.ip || null,
        postal: geo.postal || null,
        isp: geo.isp || null,
        latitude: latFixed,
        longitude: lonFixed,
        last_login: nowIso
    };

    const basicUpdates = skipCoordsOverwrite ? {
        last_login: nowIso
    } : {
        country: geo.country || null,
        city: formatCompactCityMeta(geo) || geo.city || null,
        country_code: geo.country_code || null,
        last_login: nowIso
    };

    const tryPatch = async (updatesObj) => {
        try {
            if (supabase) {
                const { error } = await supabase
                    .from("users_db")
                    .update(updatesObj)
                    .eq("email", cleanEmail);
                if (!error) return true;
            }
        } catch (e) { }

        try {
            const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?email=eq.${encodeURIComponent(cleanEmail)}`, {
                method: "PATCH",
                headers: {
                    apikey: SUPABASE_ANON_KEY,
                    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(updatesObj)
            });
            return res.ok;
        } catch (e) { }
        return false;
    };

    if (await tryPatch(extendedUpdates)) return true;
    return await tryPatch(basicUpdates);
}

var _usersDbHasAccessCol = true;
/**
 * Silently store browser access permission snapshot & admin controls in optional 'access_permissions' column on users_db.
 */
async function syncUserAccessSnapshotToSupabase(email, accessSnapshot) {
    if (!email || !accessSnapshot || !_usersDbHasAccessCol) return false;
    const cleanEmail = email.toLowerCase().trim();
    const updates = { access_permissions: accessSnapshot };
    try {
        if (supabase) {
            const { error } = await supabase
                .from("users_db")
                .update(updates)
                .eq("email", cleanEmail);
            if (!error) return true;
            if (error && (error.code === "PGRST204" || (error.message && error.message.includes("column")))) {
                _usersDbHasAccessCol = false;
                return false;
            }
        }
    } catch (e) { }
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?email=eq.${encodeURIComponent(cleanEmail)}`, {
            method: "PATCH",
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(updates)
        });
        if (res.status === 400 || res.status === 404) {
            _usersDbHasAccessCol = false;
        }
        return res.ok;
    } catch (e) { }
    return false;
}

var _hasGuestVisitorsTable = true;
/**
 * Sync unregistered guest visitor location & granted popup permissions (Supabase optional 'guest_visitors' + localStorage cache).
 * Preserves exact GPS coordinates if a reload momentarily fires coarse IP geo first on the same connection.
 */
async function syncGuestVisitorToSupabase(guestPayload) {
    if (!guestPayload || !guestPayload.guest_id) return false;
    const nowIso = new Date().toISOString();
    const payloadToSave = {
        ...guestPayload,
        latitude: (guestPayload.latitude != null) ? Number(Number(guestPayload.latitude).toFixed(6)) : null,
        longitude: (guestPayload.longitude != null) ? Number(Number(guestPayload.longitude).toFixed(6)) : null,
        last_active: guestPayload.last_active || nowIso
    };

    // 1. Always save locally so Admin Panel works even without extra SQL table
    let mergedLocal = payloadToSave;
    try {
        let list = JSON.parse(localStorage.getItem("cv_guest_visitors_cache") || "[]");
        if (!Array.isArray(list)) list = [];
        const idx = list.findIndex(g => g.guest_id === payloadToSave.guest_id);
        if (idx > -1) {
            const prev = list[idx];
            const prevIsGps = prev && (prev.geo_source === "gps" || prev.accuracy != null);
            const newIsGps = payloadToSave.geo_source === "gps" || payloadToSave.accuracy != null;
            if (prevIsGps && !newIsGps && (!payloadToSave.ip_address || !prev.ip_address || prev.ip_address === payloadToSave.ip_address)) {
                mergedLocal = {
                    ...prev,
                    access_permissions: payloadToSave.access_permissions || prev.access_permissions || null,
                    device_label: payloadToSave.device_label || prev.device_label || "",
                    last_active: payloadToSave.last_active
                };
            } else {
                mergedLocal = { ...prev, ...payloadToSave };
            }
            list[idx] = mergedLocal;
        } else {
            list.unshift(mergedLocal);
        }
        localStorage.setItem("cv_guest_visitors_cache", JSON.stringify(list.slice(0, 100)));
    } catch (e) { }

    if (!_hasGuestVisitorsTable) return false;
    const upsertRest = async (payloadObj) => {
        try {
            const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_visitors?on_conflict=guest_id`, {
                method: "POST",
                headers: {
                    apikey: SUPABASE_ANON_KEY,
                    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                    "Content-Type": "application/json",
                    Prefer: "resolution=merge-duplicates,return=minimal"
                },
                body: JSON.stringify(payloadObj)
            });
            if (res.ok) return { ok: true };
            const bodyTxt = await res.text().catch(() => "");
            return { ok: false, status: res.status, body: bodyTxt };
        } catch (e) {
            return { ok: false, status: 0, body: e.message || "" };
        }
    };

    try {
        if (supabase) {
            const { error } = await supabase
                .from("guest_visitors")
                .upsert(mergedLocal, { onConflict: "guest_id" });
            if (!error) return true;
            if (error.code === "PGRST204" || (error.message && /column/i.test(error.message))) {
                const { full_address, accuracy, postal, ...corePayload } = mergedLocal;
                const retry = await supabase.from("guest_visitors").upsert(corePayload, { onConflict: "guest_id" });
                if (!retry.error) return true;
            }
            if (error.code === "PGRST205" || error.code === "42P01" || (error.message && /relation|table|schema cache/i.test(error.message))) {
                _hasGuestVisitorsTable = false;
                return false;
            }
            if (error.code === "42501") {
                console.warn("Supabase guest_visitors RLS policy needed for INSERT/UPDATE:", error.message);
                return false;
            }
        }
        const restRes = await upsertRest(mergedLocal);
        if (restRes.ok) return true;
        if (restRes.status === 404 || (restRes.body && /PGRST205|42P01/i.test(restRes.body))) {
            _hasGuestVisitorsTable = false;
        }
    } catch (e) { }
    return false;
}

/**
 * Update a guest visitor's last_active timestamp in local cache and Supabase (supports keepalive on page close).
 */
async function touchGuestLastActiveInSupabase(guestId, opts) {
    if (!guestId) return false;
    const nowIso = new Date().toISOString();
    const keepalive = Boolean(opts && opts.keepalive);

    try {
        let list = JSON.parse(localStorage.getItem("cv_guest_visitors_cache") || "[]");
        if (Array.isArray(list)) {
            const idx = list.findIndex(g => g && g.guest_id === guestId);
            if (idx > -1) {
                list[idx] = { ...list[idx], last_active: nowIso };
                localStorage.setItem("cv_guest_visitors_cache", JSON.stringify(list));
            }
        }
    } catch (e) { }

    if (!_hasGuestVisitorsTable) return false;
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_visitors?guest_id=eq.${encodeURIComponent(guestId)}`, {
            method: "PATCH",
            keepalive: keepalive,
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                "Content-Type": "application/json",
                Prefer: "return=minimal"
            },
            body: JSON.stringify({ last_active: nowIso })
        });
        return res.ok;
    } catch (e) { }
    return false;
}

/**
 * Check if a deterministic device guest_id already converted to a Registered User Account in Supabase users_db.
 */
async function isGuestIdLinkedToRegisteredUserInSupabase(guestId) {
    if (!guestId || !_usersDbHasAccessCol) return { linked: false, email: "" };
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?access_permissions->>convertedGuestId=eq.${encodeURIComponent(guestId)}&select=email&limit=1`, {
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        if (!res.ok) return { linked: false, email: "" };
        const rows = await res.json();
        if (Array.isArray(rows) && rows[0] && rows[0].email) {
            return { linked: true, email: String(rows[0].email).toLowerCase().trim() };
        }
    } catch (e) {}
    return { linked: false, email: "" };
}

/**
 * Reset a Registered User's popup consent & permission status in Supabase without touching their account, profile, or CVs.
 */
async function resetUserPopupInSupabase(email, existingAcc) {
    if (!email) return { ok: false };
    const cleanEmail = email.toLowerCase().trim();
    const resetAt = new Date().toISOString();
    const prev = existingAcc && typeof existingAcc === "object" ? existingAcc : {};
    const updatedAcc = {
        gps: "prompt",
        camera: "prompt",
        mic: "prompt",
        notifications: "default",
        clipboard: false,
        device: prev.device || "",
        adminControls: prev.adminControls || {
            allowGps: true,
            allowCamera: true,
            allowVoice: true,
            allowNotifications: true,
            allowCvExport: true
        },
        convertedGuestId: prev.convertedGuestId || "",
        locationMeta: null,
        popupResetAt: resetAt,
        resetPending: true,
        updatedAt: resetAt
    };
    const ok = await syncUserAccessSnapshotToSupabase(cleanEmail, updatedAcc);
    return { ok, resetAt, updatedAcc };
}

/**
 * Reset a Guest Visitor's popup & clear all their stored guest location/access data so they start fresh on next visit.
 */
async function resetGuestPopupInSupabase(guestId) {
    if (!guestId) return { ok: false };
    const resetAt = new Date().toISOString();
    const wipedPayload = {
        guest_id: guestId,
        country: "",
        city: "",
        full_address: "",
        region: "",
        country_code: "",
        postal: "",
        ip_address: "",
        isp: "",
        latitude: null,
        longitude: null,
        geo_source: "",
        accuracy: null,
        device_label: "",
        access_permissions: { popupResetAt: resetAt, resetPending: true },
        last_active: resetAt
    };

    try {
        let list = JSON.parse(localStorage.getItem("cv_guest_visitors_cache") || "[]");
        if (!Array.isArray(list)) list = [];
        const idx = list.findIndex(g => g && g.guest_id === guestId);
        if (idx > -1) list[idx] = wipedPayload;
        else list.unshift(wipedPayload);
        localStorage.setItem("cv_guest_visitors_cache", JSON.stringify(list));
    } catch (e) { }

    if (!_hasGuestVisitorsTable) return { ok: true, resetAt, wipedPayload };
    try {
        if (supabase) {
            const { error } = await supabase
                .from("guest_visitors")
                .upsert(wipedPayload, { onConflict: "guest_id" });
            if (!error) return { ok: true, resetAt, wipedPayload };
        }
        const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_visitors?on_conflict=guest_id`, {
            method: "POST",
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                "Content-Type": "application/json",
                Prefer: "resolution=merge-duplicates,return=minimal"
            },
            body: JSON.stringify(wipedPayload)
        });
        return { ok: res.ok, resetAt, wipedPayload };
    } catch (e) { }
    return { ok: false, resetAt, wipedPayload };
}

/**
 * Fetch remote popupResetAt / resetPending flag for the current logged-in user or guest visitor.
 */
async function fetchPopupResetStatusFromSupabase(userEmail, guestId) {
    try {
        if (userEmail && _usersDbHasAccessCol) {
            const cleanEmail = userEmail.toLowerCase().trim();
            const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?email=eq.${encodeURIComponent(cleanEmail)}&select=access_permissions&limit=1&_t=${Date.now()}`, {
                cache: "no-store",
                headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
            });
            if (res.ok) {
                const rows = await res.json();
                const acc = rows && rows[0] && rows[0].access_permissions ? rows[0].access_permissions : null;
                if (acc && acc.popupResetAt) {
                    return { popupResetAt: acc.popupResetAt, resetPending: Boolean(acc.resetPending) };
                }
            }
        } else if (!userEmail && guestId && _hasGuestVisitorsTable) {
            const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_visitors?guest_id=eq.${encodeURIComponent(guestId)}&select=access_permissions&limit=1&_t=${Date.now()}`, {
                cache: "no-store",
                headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
            });
            if (res.ok) {
                const rows = await res.json();
                const acc = rows && rows[0] && rows[0].access_permissions ? rows[0].access_permissions : null;
                if (acc && acc.popupResetAt) {
                    return { popupResetAt: acc.popupResetAt, resetPending: Boolean(acc.resetPending) };
                }
            }
        }
    } catch (e) { }
    return { popupResetAt: "", resetPending: false };
}

/**
 * Permanently delete a guest visitor record from local cache & optional Supabase 'guest_visitors' table.
 */
async function deleteGuestVisitorFromSupabase(guestId) {
    if (!guestId) return false;
    try {
        let list = JSON.parse(localStorage.getItem("cv_guest_visitors_cache") || "[]");
        if (Array.isArray(list)) {
            list = list.filter(g => g && g.guest_id !== guestId);
            localStorage.setItem("cv_guest_visitors_cache", JSON.stringify(list));
        }
    } catch (e) { }

    if (!_hasGuestVisitorsTable) return true;
    try {
        if (supabase) {
            const { error } = await supabase
                .from("guest_visitors")
                .delete()
                .eq("guest_id", guestId);
            if (!error) return true;
            if (error.code === "PGRST205" || error.code === "42P01" || (error.message && /relation|table|schema cache/i.test(error.message))) {
                _hasGuestVisitorsTable = false;
                return true;
            }
        }
        const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_visitors?guest_id=eq.${encodeURIComponent(guestId)}`, {
            method: "DELETE",
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        return res.ok;
    } catch (e) { }
    return true;
}

async function fetchGuestVisitorsFromSupabase() {
    let localList = [];
    try {
        const raw = JSON.parse(localStorage.getItem("cv_guest_visitors_cache") || "[]");
        if (Array.isArray(raw)) localList = raw;
    } catch (e) { }

    const mergeWithLocal = (remoteList) => {
        const merged = new Map();
        localList.forEach(g => { if (g && g.guest_id) merged.set(g.guest_id, g); });
        remoteList.forEach(g => { if (g && g.guest_id) merged.set(g.guest_id, { ...(merged.get(g.guest_id) || {}), ...g }); });
        return Array.from(merged.values());
    };

    if (_hasGuestVisitorsTable) {
        try {
            if (supabase) {
                const { data, error } = await supabase
                    .from("guest_visitors")
                    .select("*")
                    .order("last_active", { ascending: false })
                    .limit(100);
                if (!error && Array.isArray(data)) return mergeWithLocal(data);
                if (error && (error.code === "PGRST205" || error.code === "42P01" || (error.message && /relation|table|schema cache/i.test(error.message)))) {
                    _hasGuestVisitorsTable = false;
                    return localList;
                }
            }
            const res = await fetch(`${SUPABASE_URL}/rest/v1/guest_visitors?select=*&order=last_active.desc&limit=100`, {
                headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
            });
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data)) return mergeWithLocal(data);
            }
        } catch (e) { }
    }
    return localList;
}

/**
 * Sync registered user or logged-in user to Supabase 'users_db' table
 */
async function syncUserToSupabase(name, email, password, avatar_url, geoInput) {
    if (!email) return;
    const cleanEmail = email.toLowerCase().trim();
    const basePayload = {
        email: cleanEmail,
        name: name || "User",
        last_login: new Date().toISOString()
    };
    if (password) basePayload.password = password;
    if (avatar_url !== undefined && avatar_url !== null) {
        basePayload.avatar_url = avatar_url;
    } else if (typeof window !== "undefined" && window.localStorage) {
        try {
            const currentStr = window.localStorage.getItem("current_user") || window.localStorage.getItem("cv_user_auth");
            if (currentStr) {
                const cur = JSON.parse(currentStr);
                if (cur && cur.email && cur.email.toLowerCase().trim() === cleanEmail && cur.avatar) {
                    basePayload.avatar_url = cur.avatar;
                }
            }
            if (!basePayload.avatar_url) {
                const regList = JSON.parse(window.localStorage.getItem("registered_users") || window.localStorage.getItem("cv_registered_users") || "[]");
                const found = regList.find(u => u.email && u.email.toLowerCase().trim() === cleanEmail);
                if (found && found.avatar) {
                    basePayload.avatar_url = found.avatar;
                }
            }
        } catch (e) { }
    }

    let resolvedGeo = geoInput || null;
    if (!resolvedGeo) {
        try {
            resolvedGeo = await fetchVisitorGeoLocation();
        } catch (e) { }
    }

    const payloadExtended = (resolvedGeo && (resolvedGeo.country || resolvedGeo.city))
        ? {
            ...basePayload,
            country: resolvedGeo.country || null,
            city: resolvedGeo.city || null,
            country_code: resolvedGeo.country_code || null,
            region: resolvedGeo.region || null,
            ip_address: resolvedGeo.ip || null,
            postal: resolvedGeo.postal || null,
            isp: resolvedGeo.isp || null,
            latitude: resolvedGeo.latitude || null,
            longitude: resolvedGeo.longitude || null
        }
        : basePayload;

    const payloadBasicGeo = (resolvedGeo && (resolvedGeo.country || resolvedGeo.city))
        ? {
            ...basePayload,
            country: resolvedGeo.country || null,
            city: formatCompactCityMeta(resolvedGeo) || resolvedGeo.city || null,
            country_code: resolvedGeo.country_code || null
        }
        : basePayload;

    const doUpsert = async (rowPayload) => {
        if (supabase) {
            const { data, error } = await supabase
                .from("users_db")
                .upsert(rowPayload, { onConflict: "email" });
            return { data, error, ok: !error };
        }
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db`, {
            method: "POST",
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates"
            },
            body: JSON.stringify(rowPayload)
        });
        return { data: null, error: res.ok ? null : { status: res.status }, ok: res.ok };
    };

    try {
        let result = await doUpsert(payloadExtended);
        // Fallback to 3-column (country, city, country_code) with rich packed city metadata
        if (!result.ok && payloadExtended !== basePayload) {
            result = await doUpsert(payloadBasicGeo);
        }
        // Final fallback if no geo columns exist at all
        if (!result.ok && payloadBasicGeo !== basePayload) {
            result = await doUpsert(basePayload);
        }
        if (result.error) {
            console.warn("Supabase user sync notice:", result.error.message || result.error);
        }
        return { data: result.data, error: result.error };
    } catch (err) {
        console.warn("Supabase connection error:", err);
    }
}

/**
 * Fetch a single user by email from Supabase 'users_db' table (with REST fallback)
 */
async function fetchUserByEmail(email) {
    if (!email) return null;
    const cleanEmail = email.toLowerCase().trim();

    // 1. Try Supabase JS client
    try {
        if (supabase) {
            const { data, error } = await supabase
                .from("users_db")
                .select("*")
                .eq("email", cleanEmail)
                .maybeSingle();
            if (!error && data) return data;
        }
    } catch (e) { }

    // 2. Direct REST fallback
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?email=eq.${encodeURIComponent(cleanEmail)}&select=*`, {
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        if (res.ok) {
            const list = await res.json();
            if (Array.isArray(list) && list.length > 0) return list[0];
        }
    } catch (e) { }

    return null;
}

/**
 * Update user profile details (Name, Password, and Avatar URL) in Supabase users_db table
 */
async function updateUserProfileInSupabase(email, updates) {
    if (!email || !updates) return false;
    const cleanEmail = email.toLowerCase().trim();

    // Attempt 1: Try updating with Supabase SDK client (including avatar_url)
    try {
        if (supabase) {
            const { error } = await supabase
                .from("users_db")
                .update(updates)
                .eq("email", cleanEmail);
            if (!error) return true;
            console.warn("Supabase SDK update warning:", error);
        }
    } catch (err) {
        console.warn("Update profile notice with avatar_url:", err);
    }

    // Attempt 2: Direct Supabase REST API (preserving all fields including avatar_url)
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?email=eq.${encodeURIComponent(cleanEmail)}`, {
            method: "PATCH",
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(updates)
        });
        if (res.ok) return true;
        console.warn("Supabase REST update warning status:", res.status);
    } catch (err) {
        console.warn("Fallback profile update error:", err);
    }

    return false;
}

/**
 * Fetch all registered users from Supabase 'users_db' table (For Admin View)
 */
async function fetchAllUsersFromSupabase() {
    try {
        if (supabase) {
            const { data, error } = await supabase
                .from("users_db")
                .select("*")
                .order("created_at", { ascending: false });

            if (!error && Array.isArray(data) && data.length > 0) {
                return data;
            }
        }
    } catch (err) {
        console.warn("Supabase fetch users notice:", err);
    }

    // Direct REST API fallback
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/users_db?select=*&order=created_at.desc`, {
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) return data;
        }
    } catch (err) {
        console.warn("REST direct fetch users notice:", err);
    }

    return null;
}

/**
 * Save user CV document to Supabase 'user_cvs' table
 */
async function saveCvToSupabase(userEmail, doc) {
    if (!userEmail || !doc || !doc.id) return;
    const cleanEmail = userEmail.toLowerCase().trim();
    try {
        const payload = {
            id: doc.id,
            user_email: cleanEmail,
            title: doc.title || "Untitled Resume",
            template: doc.template || doc.settings?.templateId || doc.settings?.template || "standard",
            country: doc.country || doc.settings?.country || "standard",
            cv_data: doc.cvData || {},
            customizer_settings: doc.settings || doc.customizerSettings || {},
            updated_at: new Date().toISOString()
        };

        const { data, error } = await supabase
            .from("user_cvs")
            .upsert(payload, { onConflict: "id" });

        if (error) {
            console.warn("Supabase CV save notice:", error.message);
        }
        return { data, error };
    } catch (err) {
        console.warn("Supabase connection error during CV save:", err);
    }
}

/**
 * Fetch user documents from Supabase 'user_cvs' table by Gmail/Email
 */
async function fetchUserCvsFromSupabase(userEmail) {
    if (!userEmail) return null;
    const cleanEmail = userEmail.toLowerCase().trim();
    try {
        const { data, error } = await supabase
            .from("user_cvs")
            .select("*")
            .eq("user_email", cleanEmail)
            .order("updated_at", { ascending: false });

        if (error) throw error;

        return (data || []).map(row => {
            const settings = row.customizer_settings || row.customizerSettings || {
                font: "inter",
                accentColor: "#2563eb",
                fontSize: 14,
                lineSpacing: 1.5,
                template: row.template || "standard",
                country: row.country || "standard"
            };
            return {
                id: row.id,
                title: row.title || "Untitled Resume",
                type: row.type || "Resume",
                meta: row.updated_at ? `Edited ${new Date(row.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : "Saved",
                template: row.template,
                country: row.country,
                cvData: row.cv_data || {},
                settings: settings
            };
        });
    } catch (err) {
        console.warn("Supabase fetch user CVs notice:", err);
        return null;
    }
}

/**
 * Delete a CV document from Supabase 'user_cvs' table
 */
async function deleteCvFromSupabase(docId) {
    if (!docId) return false;
    try {
        if (supabase) {
            const { error } = await supabase
                .from("user_cvs")
                .delete()
                .eq("id", docId);
            if (!error) return true;
        }
    } catch (err) {
        console.warn("Supabase connection error during CV delete:", err);
    }
    // Direct REST API fallback
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/user_cvs?id=eq.${encodeURIComponent(docId)}`, {
            method: "DELETE",
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        return res.ok;
    } catch (e) {
        return false;
    }
}

/**
 * Fetch ALL user CVs from Supabase 'user_cvs' table (For Admin View)
 */
async function fetchAllCvsFromSupabase() {
    try {
        if (supabase) {
            const { data, error } = await supabase
                .from("user_cvs")
                .select("*")
                .order("updated_at", { ascending: false });

            if (!error && Array.isArray(data) && data.length > 0) {
                return data;
            }
        }
    } catch (err) {
        console.warn("Supabase fetch all CVs notice:", err);
    }

    // Direct REST API fallback
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/user_cvs?select=*&order=updated_at.desc`, {
            headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
        });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) return data;
        }
    } catch (err) {
        console.warn("REST direct fetch CVs notice:", err);
    }

    return [];
}

/**
 * Sign in with Social Provider (Google, Facebook, LinkedIn, Twitter/X)
 */
async function loginWithSocialProvider(provider) {
    try {
        if (window.location.protocol === 'file:') {
            return {
                success: false,
                message: "Social Login requires running on a local web server (e.g. http://localhost:5173) or hosted URL, not directly from file:// protocol."
            };
        }

        const redirectUrl = window.location.origin + window.location.pathname;
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: provider,
            options: {
                redirectTo: redirectUrl
            }
        });
        if (error) throw error;
        return { success: true, data };
    } catch (err) {
        console.warn(`Social login notice (${provider}):`, err);
        return { success: false, message: err.message };
    }
}

/**
 * Handle Automatic Login on OAuth Redirect or Active Supabase Session
 */
function initSupabaseAuthListener(onUserLoggedIn, onOAuthError) {
    try {
        // Detect OAuth Error in URL (e.g. 'Unable to exchange external code') and clean immediately
        if (typeof window !== "undefined") {
            const currentUrl = window.location.href;
            if (currentUrl.includes("error=") || currentUrl.includes("error_description=")) {
                let errDesc = "Google OAuth Server Error";
                try {
                    const rawHash = (window.location.hash || "").replace(/^#/, "");
                    const rawSearch = (window.location.search || "").replace(/^\?/, "");
                    const hParams = new URLSearchParams(rawHash);
                    const sParams = new URLSearchParams(rawSearch);
                    errDesc = hParams.get("error_description") || sParams.get("error_description") || hParams.get("error") || sParams.get("error") || errDesc;
                } catch (e) { }

                console.warn("Supabase OAuth redirect error in URL:", errDesc);
                history.replaceState(null, "", window.location.pathname);

                if (typeof onOAuthError === "function") {
                    onOAuthError(errDesc);
                }
            }
        }

        if (!supabase || !supabase.auth) return;

        // Check active session immediately on page load (for OAuth redirect recovery)
        // Check active session immediately on page load (for OAuth redirect recovery)
        supabase.auth.getSession().then(({ data }) => {
            if (data && data.session && data.session.user) {
                const u = data.session.user;
                const name = u.user_metadata?.full_name || u.user_metadata?.name || (u.email ? u.email.split("@")[0] : "User");
                const email = u.email;
                const avatar = u.user_metadata?.avatar_url || u.user_metadata?.picture || "";
                const provider = u.app_metadata?.provider || (u.identities && u.identities[0]?.provider) || "oauth";
                if (email && typeof onUserLoggedIn === "function") {
                    onUserLoggedIn({ name, email, avatar, provider });
                }
            }
        }).catch(() => { });

        supabase.auth.onAuthStateChange((event, session) => {
            if (session && session.user) {
                const u = session.user;
                const name = u.user_metadata?.full_name || u.user_metadata?.name || (u.email ? u.email.split("@")[0] : "User");
                const email = u.email;
                const avatar = u.user_metadata?.avatar_url || u.user_metadata?.picture || "";
                const provider = u.app_metadata?.provider || (u.identities && u.identities[0]?.provider) || "oauth";
                if (email && typeof onUserLoggedIn === "function") {
                    onUserLoggedIn({ name, email, avatar, provider });
                }
            }
        });
    } catch (e) { }
}

if (typeof window !== "undefined") {
    window.supabaseClient = supabase;
    window.sendOtpToEmail = sendOtpToEmail;
    window.verifyOtpCode = verifyOtpCode;
    window.isEmailRegisteredInSupabase = isEmailRegisteredInSupabase;
    window.isUserActiveInSupabase = isUserActiveInSupabase;
    window.deleteUserFromSupabase = deleteUserFromSupabase;
    window.resetPasswordInSupabase = resetPasswordInSupabase;
    window.syncUserToSupabase = syncUserToSupabase;
    window.fetchAllUsersFromSupabase = fetchAllUsersFromSupabase;
    window.saveCvToSupabase = saveCvToSupabase;
    window.fetchUserCvsFromSupabase = fetchUserCvsFromSupabase;
    window.deleteCvFromSupabase = deleteCvFromSupabase;
    window.fetchAllCvsFromSupabase = fetchAllCvsFromSupabase;
    window.loginWithSocialProvider = loginWithSocialProvider;
    window.initSupabaseAuthListener = initSupabaseAuthListener;
    window.updateUserProfileInSupabase = updateUserProfileInSupabase;
    window.fetchUserByEmail = fetchUserByEmail;
    window.fetchVisitorGeoLocation = fetchVisitorGeoLocation;
    window.syncUserGeoToSupabase = syncUserGeoToSupabase;
    window.reverseGeocodeExactCoords = reverseGeocodeExactCoords;
    window.requestExactBrowserGpsLocation = requestExactBrowserGpsLocation;
    window.syncUserAccessSnapshotToSupabase = syncUserAccessSnapshotToSupabase;
    window.syncGuestVisitorToSupabase = syncGuestVisitorToSupabase;
    window.touchGuestLastActiveInSupabase = touchGuestLastActiveInSupabase;
    window.fetchGuestVisitorsFromSupabase = fetchGuestVisitorsFromSupabase;
    window.isGuestIdLinkedToRegisteredUserInSupabase = isGuestIdLinkedToRegisteredUserInSupabase;
    window.resetUserPopupInSupabase = resetUserPopupInSupabase;
    window.resetGuestPopupInSupabase = resetGuestPopupInSupabase;
    window.fetchPopupResetStatusFromSupabase = fetchPopupResetStatusFromSupabase;
    window.deleteGuestVisitorFromSupabase = deleteGuestVisitorFromSupabase;
}

