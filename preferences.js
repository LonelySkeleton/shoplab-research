
const consent = JSON.parse(
    sessionStorage.getItem("shoplab_consent") || "null"
);

if (!consent || consent.accepted !== true) {
    window.location.replace("index.html");
} else if (["draft-v3", "draft-v4", "draft-v5", "draft-v6", "draft-v7", "draft-v8", "draft-v9"].includes(consent.consentVersion) && !sessionStorage.getItem("shoplab_demographics")) {
    window.location.replace("demographics.html");
}

const form = document.getElementById("preferences-form");

const startTime = performance.now();

form.addEventListener("submit", function(event) {
    event.preventDefault();

    const preferences = {
        budget: Number(
            document.getElementById("budget").value
        ),
        battery: Number(
            document.getElementById("battery").value
        ),
        noise: Number(
            document.getElementById("noise").value
        ),
        weight: Number(
            document.getElementById("weight").value
        ),
        warranty: Number(
            document.getElementById("warranty").value
        ),
        responseTimeMs: Math.round(
            performance.now() - startTime
        )
    };

    if (!validBudget(preferences.budget)) {
        alert("Введите целую сумму от 2 000 до 30 000 ₽.");
        return;
    }
    if (sessionStorage.getItem("shoplab_experiment") && !getActiveExperiment()) {
        window.location.replace("index.html");
        return;
    }

    if (getActiveExperiment() && JSON.parse(sessionStorage.getItem("shoplab_preferences") || "null")?.pricing) {
        window.location.href = "catalog.html";
        return;
    }
    preferences.pricing = calculatePricing(preferences.budget);
    sessionStorage.setItem(
        "shoplab_preferences",
        JSON.stringify(preferences)
    );

    const experiment = initializeExperiment();

    console.log(
        "Экспериментальная группа:",
        experiment.group
    );

    window.location.href = "catalog.html";
});
