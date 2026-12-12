function clearPreviousSession() {
    const keys = [
        "shoplab_consent",
        "shoplab_demographics",
        "shoplab_preferences",
        "shoplab_experiment",
        "shoplab_cart",
        "shoplab_events",
        "shoplab_result",
        "shoplab_complete",
        "shoplab_upload_status"
    ];

    keys.forEach(function(key) {
        sessionStorage.removeItem(key);
    });
}
