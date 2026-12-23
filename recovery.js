(() => {
    const box = document.getElementById("recovery");
    const note = document.getElementById("browser-note");
    if (/Telegram|Instagram|FBAN|FBAV|; wv\)/i.test(navigator.userAgent) || window.Telegram?.WebApp || /t\.me|telegram\.org/i.test(document.referrer)) {
        note.classList.remove("hidden");
    }
    const queue = ShopDelivery.pending();
    if (!queue.length) return;
    box.classList.remove("hidden");
    const message = document.getElementById("recovery-message");
    const button = document.getElementById("recovery-retry");
    function next() {
        const data = queue.shift();
        if (!data) {
            message.textContent = "Сервер подтвердил получение ответов. Повторно проходить исследование не нужно.";
            button.classList.add("hidden");
            return;
        }
        const retry = ShopDelivery.run(data, (text, waiting) => {
            message.textContent = text;
            button.classList.toggle("hidden", waiting);
        }, () => {
            try {
                const saved = JSON.parse(sessionStorage.getItem("shoplab_complete"));
                if (saved?.experiment?.participantId === data.experiment.participantId)
                    sessionStorage.setItem("shoplab_upload_status", "saved-v12");
            } catch {}
            next();
        });
        button.onclick = retry;
        retry();
    }
    next();
})();
if (!backupConfigured()) {
    document.getElementById("setup-warning").hidden = false;
    document.querySelector('#consent-form button[type="submit"]').disabled = true;
}
