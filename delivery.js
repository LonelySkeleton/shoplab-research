// Только анкеты, отправку которых участник уже подтвердил.
const ShopDelivery = (() => {
    const prefix = "shoplab:pending:v10:";
    const ttl = 7 * 86400000;
    const key = data => prefix + data.experiment.participantId;
    function stash(data) {
        try {
            localStorage.setItem(key(data), JSON.stringify(data));
            return true;
        } catch { return false; }
    }
    function pending() {
        const list = [];
        try {
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (!k?.startsWith(prefix)) continue;
                try {
                    const d = JSON.parse(localStorage.getItem(k));
                    if (!d?.consent?.accepted || !d.experiment?.participantId ||
                        key(d) !== k || !d.survey || !d.choice || !Number.isFinite(Date.parse(d.completedAt))) continue;
                    if (Date.now() - Date.parse(d.completedAt) > ttl) localStorage.removeItem(k);
                    else list.push(d);
                } catch { /* Не мешаем обработке других анкет. */ }
            }
        } catch { /* Хранилище недоступно */ }
        return list;
    }
    function run(data, update, done) {
        let busy = false, finished = false, timer, attempts = 0, transient = true;
        const warning = event => { event.preventDefault(); event.returnValue = ""; };
        const online = () => { if (transient && !busy) retry(); };
        const resume = () => { if (!document.hidden && !timer && attempts < 4) online(); };
        function cleanup() {
            clearTimeout(timer);
            window.removeEventListener("online", online);
            document.removeEventListener?.("visibilitychange", resume);
            window.removeEventListener("beforeunload", warning);
        }
        async function send() {
            if (busy || finished) return;
            clearTimeout(timer);
            timer = null;
            if (navigator.onLine === false) {
                update("Нет подключения. При восстановлении связи отправка возобновится автоматически.", false);
                return;
            }
            busy = true;
            attempts++;
            update("Отправляем ответы. Попытка " + attempts + " из 4. Дождитесь подтверждения и не закрывайте страницу.", true);
            try {
                var channel = await saveToDatabase(data);
            } catch (e) {
                busy = false;
                transient = (!e.status || [408, 429].includes(e.status) || e.status >= 500);
                const reason = e.status === 200 ? "Не удалось сверить ответы с записью в базе" : e.status ? "HTTP " + e.status + (e.code ? " (" + e.code + ")" : "") :
                    "Сервер не подтвердил получение ответов";
                if (transient && attempts < 4) {
                    const seconds = e.status === 429 ? 30 : [2, 5, 12][attempts - 1];
                    update(reason + ". Следующая попытка через " + seconds + " с.", true);
                    timer = setTimeout(send, seconds * 1000);
                } else {
                    update(reason + (e.status === 409
                        ? ". Возможно, запись уже есть. Уточните у исследователя по коду участника."
                        : ". Сохраните копию ответов и повторите отправку позже."), false);
                }
                return;
            }
            finished = true;
            cleanup();
            try { localStorage.removeItem(key(data)); } catch {}
            done(channel);
        }
        function retry() {
            if (busy || finished) return;
            attempts = 0;
            transient = true;
            return send();
        }
        window.addEventListener("online", online);
        document.addEventListener?.("visibilitychange", resume);
        window.addEventListener("beforeunload", warning);
        return retry;
    }
    return { stash, pending, run };
})();
