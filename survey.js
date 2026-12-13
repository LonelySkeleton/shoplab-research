
const surveyForm = document.getElementById("survey-form");

const experiment = getActiveExperiment();

const existingResult = JSON.parse(
    sessionStorage.getItem("shoplab_result") || "null"
);

const consent = JSON.parse(
    sessionStorage.getItem("shoplab_consent") || "null"
);

if (!experiment || !consent || consent.accepted !== true) {
    window.location.replace("index.html");
} else if (existingResult && ![SHOPLAB_VERSION, "shoplab-4.1", "shoplab-4.0-choice-measures", "shoplab-3.9-price-details"].includes(existingResult.studyVersion)) {
    window.location.replace("index.html");
} else if (!existingResult) {
    window.location.replace("catalog.html");
}

let completedData = JSON.parse(
    sessionStorage.getItem("shoplab_complete") || "null"
);


if (
    completedData &&
    sessionStorage.getItem(
        "shoplab_upload_status"
    ) === "saved"
) {
    surveyForm.classList.add("hidden");

    document.getElementById("finish")
        .classList.remove("hidden");

    document.getElementById("survey-intro")
        .classList.add("hidden");

    const statusMessage =
        document.getElementById(
            "save-status-message"
        );

    if (statusMessage) {
        statusMessage.textContent =
            "Результаты уже были успешно сохранены.";
    }
}


function downloadResults(data) {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob(
        [json],
        { type: "application/json;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "shoplab_" +
        data.experiment.participantId
            .replace(/[^a-zA-Z0-9-]/g, "") +
        ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const demographics = JSON.parse(sessionStorage.getItem("shoplab_demographics") || "null");
const unplannedFrequency = document.getElementById("unplanned-frequency");
const neverShoppedOnline = demographics?.onlineShoppingExperience === "Ещё не покупал(а) товары онлайн";
document.getElementById("unplanned-section").hidden = neverShoppedOnline;
unplannedFrequency.disabled = neverShoppedOnline;

const budgetReasonSection = document.getElementById("budget-reason-section");
const budgetReasonSelect = document.getElementById("budget-reason");
const budgetReasonOther = document.getElementById("budget-reason-other");
const budgetReasonOtherLabel = document.getElementById("budget-reason-other-label");
const exceededBudget = existingResult && Number(existingResult.finalPrice) > Number(existingResult.statedBudget);
if (exceededBudget) {
    budgetReasonSection.classList.remove("hidden");
    budgetReasonSelect.required = true;
}
budgetReasonSelect.addEventListener("change", function() {
    const showOther = budgetReasonSelect.value === "other";
    budgetReasonOther.classList.toggle("hidden", !showOther);
    budgetReasonOtherLabel.classList.toggle("hidden", !showOther);
    if (!showOther) budgetReasonOther.value = "";
});

surveyForm.addEventListener("submit", async function(event) {
    if (!experiment) {
        event.preventDefault();
        return;
    }

    event.preventDefault();

    const submitButton = surveyForm.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = "Сохранение...";
    if (completedData) {
        await submitCompletedResults();
        return;
}
    const survey = {
        choiceReason: document.getElementById("choice-reason").value.trim(),
        unplannedPurchaseFrequency: neverShoppedOnline ? null : unplannedFrequency.value,
        generalComment: document.getElementById("general-comment").value.trim() || null,
        difficulty: Number(
            document.getElementById("difficulty").value
        ),
        confidence: Number(
            document.getElementById("confidence").value
        ),
        noticed: document.getElementById("noticed").value,
        noticedDescription: document.getElementById(
            "noticed-description"
        ).value.trim(),
        recalledFinalPrice:
            document.getElementById("price-awareness").value === ""
                ? null
                : Number(
                    document.getElementById(
                        "price-awareness"
                    ).value
                ),
        budgetExcessReason: exceededBudget ? budgetReasonSelect.value : null,
        budgetExcessReasonOther: exceededBudget && budgetReasonSelect.value === "other"
            ? budgetReasonOther.value.trim() : null,
        questionnaireVersion: "4.2",
        perceivedPressure: Number(
            document.getElementById("pressure").value
        )
    };

    const alreadyCompleted = getEvents().some(
        event => event.eventType === "survey_completed"
    );

    if (!alreadyCompleted) {
        logEvent("survey_completed");
    }   

    const preferences = JSON.parse(
        sessionStorage.getItem("shoplab_preferences")
    );

    const choice = JSON.parse(
        sessionStorage.getItem("shoplab_result")
    );

    const events = getEvents();

    const catalogOpened = events.find(
        e => e.eventType === "catalog_opened"
    );

    const choiceConfirmed = events.find(
        e => e.eventType === "choice_confirmed"
    );

    const selections = events.filter(
        e => e.eventType === "product_selected"
    );

    const resets = events.filter(
        e => e.eventType === "selection_reset"
    );


    const cartAdditions = events.filter(
        e => e.eventType === "cart_item_added"
    );

    const cartRemovals = events.filter(
        e => e.eventType === "cart_item_removed"
    );

    const cartVisits = events.filter(
        e => e.eventType === "cart_opened"
    );

    const returnsToCatalog = events.filter(
        e => e.eventType === "returned_to_catalog"
    );

    const cartComparisons = events.filter(
        e => e.eventType === "cart_product_compared"
    );

    // A new visit or removal clears the radio selection in cart.js.
    let previousCartProduct = null;
    let numberOfCartProductSwitches = 0;
    for (const event of events) {
        if (event.eventType === "cart_opened" || event.eventType === "selection_reset") {
            previousCartProduct = null;
        } else if (event.eventType === "cart_product_compared") {
            const currentProduct = event.details.productId;
            if (previousCartProduct !== null && previousCartProduct !== currentProduct) {
                numberOfCartProductSwitches++;
            }
            previousCartProduct = currentProduct;
        }
    }

    const firstAddedProduct = cartAdditions[0]?.details.productId ?? null;
    const recalledPrice = survey.recalledFinalPrice;
    const priceError = recalledPrice === null ? null : recalledPrice - choice.finalPrice;

    const firstCartOpened = cartVisits[0] || null;

    const cartToConfirmationMs =
        firstCartOpened && choiceConfirmed
            ? new Date(choiceConfirmed.timestamp).getTime() -
            new Date(firstCartOpened.timestamp).getTime()
            : null;

    const uniqueProductsAdded = [
        ...new Set(
            cartAdditions.map(
                e => e.details.productId
            )
        )
    ];

    const firstComparedProduct =
        cartComparisons[0]?.details.productId || null;


    const decisionTimeMs =
        catalogOpened && choiceConfirmed
            ? new Date(choiceConfirmed.timestamp).getTime() -
              new Date(catalogOpened.timestamp).getTime()
            : null;
    
    const choiceAlignment = calculateChoiceAlignment(
        preferences,
        choice.selectedProduct
    );


    completedData = {
        consent,
        demographics,
        experiment,
        preferences,
        choice,
        survey,        
        pricing: getPricing(preferences),
        choiceAlignment,
        behavioralMeasures: {
            decisionTimeMs,

            firstAddedProduct,
            // Legacy field retained for exports from earlier study versions.
            firstSelectedProduct:
                selections[0]?.details.productId || null,

            numberOfSelections: selections.length,

            numberOfResets: resets.length,

            numberOfCartAdditions: cartAdditions.length,

            numberOfCartRemovals: cartRemovals.length,

            numberOfCartVisits: cartVisits.length,

            numberOfReturnsToCatalog:
                returnsToCatalog.length,

            numberOfCartProductSwitches,
            switchedCartProduct: numberOfCartProductSwitches > 0,

            numberOfUniqueProductsAdded:
                uniqueProductsAdded.length,

            uniqueProductsAdded,

            firstComparedProduct,

            cartToConfirmationMs,

            changedInitialCartSelection:
                firstComparedProduct === null
                    ? null
                    : firstComparedProduct !==
                    choice.selectedProduct,
            
            changedFirstAddedProduct:
                selections.length === 0
                    ? null
                    : selections[0].details.productId !==
                    choice.selectedProduct,

            openedPriceDetails: experiment.darkPattern === "hidden_costs"
                ? events.some(event => event.eventType === "price_details_opened")
                : null,
            priceRecallStatus: recalledPrice === null ? "not_remembered" : "reported",
            recalledPriceSignedError: priceError,
            recalledBaseInsteadOfFinal: recalledPrice === null
                ? null
                : recalledPrice === choice.basePrice && recalledPrice !== choice.finalPrice,
            recalledPriceAbsoluteError: priceError === null ? null : Math.abs(priceError),
            recalledPriceCorrect:
                survey.recalledFinalPrice === null
                    ? null
                    : survey.recalledFinalPrice ===
                    choice.finalPrice
        },


        events,
        completedAt: new Date().toISOString()
    };

    sessionStorage.setItem(
        "shoplab_complete",
        JSON.stringify(completedData)
    );

    const finish = document.getElementById("finish");

    
    await submitCompletedResults();

});


async function submitCompletedResults() {
    const finish = document.getElementById("finish");

    const submitButton = surveyForm.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = "Сохранение...";

    try {
        await saveToDatabase(completedData);

        sessionStorage.setItem(
            "shoplab_upload_status",
            "saved"
        );

        surveyForm.classList.add("hidden");
        finish.classList.remove("hidden");

        document.getElementById("survey-intro")
            .classList.add("hidden");

        const statusMessage =
            document.getElementById(
                "save-status-message"
            );

        if (statusMessage) {
            statusMessage.textContent =
                "Результаты успешно отправлены " +
                "в исследовательскую базу данных.";
        }

    } catch (error) {
        console.error("Ошибка сохранения:", error);

        sessionStorage.setItem(
            "shoplab_upload_status",
            "failed"
        );

        alert(
            "Не удалось подтвердить сохранение " +
            "результатов. Будет скачана " +
            "резервная копия."
        );

        downloadResults(completedData);

        submitButton.disabled = false;
        submitButton.textContent =
            "Повторить отправку результатов";
    }
}


document.getElementById("download-again")
    .addEventListener("click", function() {
        const data = completedData || JSON.parse(
            sessionStorage.getItem("shoplab_complete") || "null"
        );

        if (data) {
            downloadResults(data);
        }
    });
