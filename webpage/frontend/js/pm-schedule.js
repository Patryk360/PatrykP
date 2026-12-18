"use strict";
const versionElement = document.getElementById("pmScheduleVersion");

const loadVersion = async () => {
    try {
        const response = await fetch("/api/pm-schedule/version", {
            headers: { Accept: "application/json" }
        });
        if (!response.ok) {
            throw new Error("Version request failed with " + response.status);
        }
        const data = await response.json();
        if (data.appApkAvailable && data.appVersion) {
            let text = "Wersja " + data.appVersion;
            if (Number.isFinite(data.appApkSizeBytes) && data.appApkSizeBytes > 0) {
                const sizeMb = (data.appApkSizeBytes / 1024 / 1024).toFixed(1).replace(".", ",");
                text += " · " + sizeMb + " MB";
            }
            versionElement.textContent = text;
        } else {
            versionElement.textContent = "Wersja sprawdzana przy pobieraniu";
        }
    } catch (error) {
        versionElement.textContent = "Wersja sprawdzana przy pobieraniu";
    }
};

loadVersion();
