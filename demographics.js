const form = document.getElementById("demographics-form");
const questions = document.getElementById("adult-questions");
const { ageGroup, onlineShoppingExperience, onlineOrderFrequency } = form.elements;

function checkAge() {
    if (ageGroup.selectedOptions[0]?.hasAttribute("data-underage")) {
        clearPreviousSession();
        form.reset();
        questions.hidden = true;
        window.location.replace("ineligible.html");
        return false;
    }
    questions.hidden = !ageGroup.value;
    return Boolean(ageGroup.value);
}

function updateFrequency() {
    const neverPurchased = onlineShoppingExperience.selectedOptions[0]?.hasAttribute("data-never");
    if (neverPurchased) {
        onlineOrderFrequency.selectedIndex = 1;
    } else if (onlineOrderFrequency.disabled) {
        onlineOrderFrequency.value = "";
    }
    onlineOrderFrequency.disabled = Boolean(neverPurchased);
}

function restoreForm() {
    const consent = JSON.parse(sessionStorage.getItem("shoplab_consent") || "null");
    if (!consent?.accepted) {
        window.location.replace("index.html");
        return;
    }
    if (sessionStorage.getItem("shoplab_experiment")) {
        window.location.replace("catalog.html");
        return;
    }
    const previous = JSON.parse(sessionStorage.getItem("shoplab_demographics") || "{}");
    onlineOrderFrequency.disabled = false;
    for (const select of form.querySelectorAll("select")) {
        select.value = previous[select.name] || "";
    }
    for (const option of form.querySelectorAll('input[type="radio"]')) {
        option.checked = previous[option.name] === option.value;
    }
    checkAge();
    updateFrequency();
}

window.addEventListener("pageshow", restoreForm);
ageGroup.addEventListener("change", checkAge);
onlineShoppingExperience.addEventListener("change", updateFrequency);

form.addEventListener("submit", function(event) {
    event.preventDefault();
    if (!checkAge() || !sessionStorage.getItem("shoplab_consent")) {
        return;
    }
    const demographics = Object.fromEntries(new FormData(form));
    // Disabled controls are omitted from FormData.
    demographics.onlineOrderFrequency = onlineOrderFrequency.value;
    sessionStorage.setItem("shoplab_demographics", JSON.stringify(demographics));
    window.location.href = "preferences.html";
});
