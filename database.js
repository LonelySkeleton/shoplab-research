
const SUPABASE_URL =
    "https://cynqgwztutoqyuowbtax.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_29TVYTCslXZYx5NCIfqrIg_GQyYSwvU";

async function savePrimary(data) {
    const body = JSON.stringify({p_data: data});
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
        const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/shoplab_submit_v11", {
            method: "POST",
            headers: {apikey: SUPABASE_KEY, "Content-Type": "application/json"},
            body, redirect: "error", cache: "no-store",
            keepalive: new Blob([body]).size <= 30000,
            signal: controller.signal
        });
        let result;
        try { result = await response.json(); } catch {}
        if (response.status === 200 && result?.verified === true &&
            result.participant_id === data.experiment.participantId &&
            result.completed_at === data.completedAt) return;
        const err = new Error("Unverified submission");
        err.status = response.status;
        if (/^[A-Z0-9_]{3,30}$/.test(result?.code || "")) err.code = result.code;
        throw err;
    } finally { clearTimeout(timeout); }
}

function backupConfigured() {
    try {
        const url = new URL(SHOPLAB_BACKUP_URL);
        return url.protocol === "https:" && url.origin === SHOPLAB_BACKUP_URL;
    } catch { return false; }
}

async function mirror(data) {
    if (!backupConfigured()) throw new Error("Missing backup URL");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 19000);
    try {
        const body = JSON.stringify(data);
        const response = await fetch(SHOPLAB_BACKUP_URL + "/submit", {
            method: "POST", headers: {"Content-Type":"text/plain;charset=UTF-8"},
            body, credentials: "omit", redirect: "error", signal: controller.signal,
            keepalive: new Blob([body]).size <= 30000
        });
        if (response.status === 200) {
            const receipt = await response.json();
            if (receipt.stored === true && receipt.id === data.experiment.participantId &&
                receipt.completedAt === data.completedAt) return;
        }
        const err = new Error("Backup unavailable");
        err.status = response.status;
        throw err;
    } finally { clearTimeout(timeout); }
}

async function saveToDatabase(data) {
    // Старое согласие не распространяется на резервное хранилище.
    if (data.consent?.consentVersion !== "draft-v9") {
        await savePrimary(data);
        return "primary";
    }
    const primary = savePrimary(data).then(() => "primary");
    const backup = mirror(data).then(() => "backup");
    // Успех одного канала не прерывает второй запрос.
    return new Promise((resolve,reject) => {
        let failures = 0;
        const errors = [];
        // Если первой ответила основная база, даём резервной до трёх секунд
        // до показа благодарности. Сам запрос продолжается до своего тайм-аута.
        let grace, primaryDone=false, backupFailed=false;
        for (const job of [primary, backup]) job.then(channel => {
            if (channel === "backup") {
                clearTimeout(grace);
                resolve(channel);
            } else {
                primaryDone = true;
                if (backupFailed) resolve(channel);
                else grace = setTimeout(() => resolve(channel), 3000);
            }
        }, err => {
            if (job === backup) {
                backupFailed=true;
                if (primaryDone) { clearTimeout(grace); resolve("primary"); }
            }
            errors.push(err);
            if (++failures === 2) reject(errors.find(e => !e.status || e.status >= 500 || [408,429].includes(e.status)) || errors[0]);
        });
    });
}
