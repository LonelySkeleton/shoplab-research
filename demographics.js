const form = document.getElementById("demographics-form");
const consent = JSON.parse(sessionStorage.getItem("shoplab_consent") || "null");

if (!consent?.accepted) {
    window.location.replace("index.html");
}

const previous = JSON.parse(sessionStorage.getItem("shoplab_demographics") || "{}");
for (const select of form.querySelectorAll("select")) {
    select.value = previous[select.name] || "";
}

const frequency = form.elements.onlineOrderFrequency;
const experience = form.elements.onlineShoppingExperience;

function validateShoppingHistory() {
    const hasOrders = frequency.selectedOptions[0]?.hasAttribute("data-orders");
    const neverPurchased = experience.selectedOptions[0]?.hasAttribute("data-never");
    experience.setCustomValidity(hasOrders && neverPurchased
        ? "Вы указали заказы за последние три месяца. Проверьте оба ответа о покупках."
        : "");
}

form.addEventListener("change", validateShoppingHistory);
validateShoppingHistory();
form.addEventListener("submit", function(event) {
    event.preventDefault();
    if (sessionStorage.getItem("shoplab_experiment")) {
        window.location.replace("catalog.html");
        return;
    }
    const demographics = Object.fromEntries(new FormData(form));
    sessionStorage.setItem("shoplab_demographics", JSON.stringify(demographics));
    window.location.href = "preferences.html";
});
