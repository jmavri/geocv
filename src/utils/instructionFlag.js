// src/utils/instructionProgress.js
const KEY = "geocv:instructionCompleted";

/** Prüft, ob localStorage nutzbar ist (Privacy/Blocked/SSR). */
function hasLocalStorage() {
    try {
        if (typeof window === "undefined") return false;
        const t = "__ls_test__";
        window.localStorage.setItem(t, "1");
        window.localStorage.removeItem(t);
        return true;
    } catch {
        return false;
    }
}

function setCookie(name, value, days = 365) {
    const d = new Date();
    d.setTime(d.getTime() + days * 24 * 60 * 60 * 1000);
    const expires = `; expires=${d.toUTCString()}`;
    const path = "; path=/";
    const sameSite = "; samesite=lax";
    const secure = location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(String(value))}${expires}${path}${sameSite}${secure}`;
}

function getCookie(name) {
    const n = `${encodeURIComponent(name)}=`;
    const parts = document.cookie.split("; ");
    for (const p of parts) {
        if (p.indexOf(n) === 0) return decodeURIComponent(p.substring(n.length));
    }
    return null;
}

function delCookie(name) {
    document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; samesite=lax`;
}

/** Liest den aktuellen Status (true/false) oder null, wenn nicht gesetzt. */
export function getInstructionCompleted() {
    try {
        if (hasLocalStorage()) {
        const v = localStorage.getItem(KEY);
        if (v === "true") return true;
        if (v === "false") return false;
        }
    } catch {}
    // Fallback: Cookie
    const c = getCookie(KEY);
    if (c === "true") return true;
    if (c === "false") return false;
    return null;
}

/** Setzt den Status; nutzt localStorage, fällt auf Cookie zurück. */
export function setInstructionCompleted(done, opts = {}) {
    const { ttlDays = 365, prefer = "localStorage" } = opts;
    const val = done ? "true" : "false";
    try {
        if (prefer === "localStorage" && hasLocalStorage()) {
        localStorage.setItem(KEY, val);
        } else {
        setCookie(KEY, val, ttlDays);
        }
    } catch {
        // Fallback auf Cookie
        setCookie(KEY, val, ttlDays);
    }
    }

/** Löscht das Flag (für „Neu starten“). */
export function resetInstructionFlag() {
    try {
        if (hasLocalStorage()) localStorage.removeItem(KEY);
    } catch {}
    delCookie(KEY);
}