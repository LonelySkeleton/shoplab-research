const button = document.getElementById("restore");
const info = document.getElementById("status");
button.onclick = async () => {
    const file = document.getElementById("copy").files[0];
    if (!file) { info.textContent = "Выберите файл."; return; }
    button.disabled = true;
    try {
        let data;
        try { data = JSON.parse(await file.text()); } catch {}
        if (!data?.consent?.accepted || !data.experiment?.participantId || !data.survey || !data.choice || !data.completedAt) {
            info.textContent = "Файл не похож на завершённую анкету ShopLab.";
            return;
        }
        info.textContent = "Проверяем ответы. Не закрывайте страницу.";
        await savePrimary(data);
        info.textContent = "Запись в базе совпадает с файлом. Код участника — " + data.experiment.participantId;
    } catch (e) {
        info.textContent = e.status === 409 ? "Обнаружено несовпадение. Исходная запись не изменена. Свяжитесь с исследователем." :
           "Проверить запись не удалось. Сохраните файл и повторите попытку позже. " + (e.status || "") + " " + (e.code || "");
    } finally { button.disabled = false; }
};
