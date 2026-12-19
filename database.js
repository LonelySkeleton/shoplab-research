
const SUPABASE_URL =
    "https://cynqgwztutoqyuowbtax.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_29TVYTCslXZYx5NCIfqrIg_GQyYSwvU";

async function saveToDatabase(data, plain = false) {
    const body = JSON.stringify({
        participant_id: data.experiment.participantId,
        group_code: data.experiment.group,
        payload: data
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
        const response = await fetch(SUPABASE_URL + "/rest/v1/shoplab_results" +
            (plain ? "" : "?on_conflict=participant_id"), {
            method: "POST",
            headers: {
                apikey: SUPABASE_KEY,
                "Content-Type": "application/json",
                Prefer: plain ? "return=minimal" : "resolution=ignore-duplicates,return=minimal"
            },
            body,
            redirect: "error",
            keepalive: new Blob([body]).size <= 60000,
            signal: controller.signal
        });
        if (response.status === 201 || response.status === 204) return;
        const err = new Error("HTTP " + response.status);
        err.status = response.status;
        try {
            const json = await response.json();
            if (/^[A-Z0-9_]{3,30}$/.test(json.code || "")) err.code = json.code;
        } catch { /* Нет JSON */ }
        // Обычная вставка совместима с прежней схемой и правами INSERT.
        if (!plain && ["42P10", "42501"].includes(err.code)) {
            return saveToDatabase(data, true);
        }
        throw err;
    } catch (error) {
        if (plain) error.plain = true;
        throw error;
    } finally { clearTimeout(timeout); }
}
