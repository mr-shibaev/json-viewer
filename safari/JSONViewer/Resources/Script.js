function show(enabled, useSettingsInsteadOfPreferences) {
    if (useSettingsInsteadOfPreferences) {
        document.getElementsByClassName('state-on')[0].innerText = "Fast JSON & XML Viewer’s extension is currently on. You can turn it off in the Extensions section of Safari Settings.";
        document.getElementsByClassName('state-off')[0].innerText = "Fast JSON & XML Viewer’s extension is currently off. You can turn it on in the Extensions section of Safari Settings.";
        document.getElementsByClassName('state-unknown')[0].innerText = "You can turn on Fast JSON & XML Viewer’s extension in the Extensions section of Safari Settings.";
        document.getElementsByClassName('open-preferences')[0].innerText = "Quit and Open Safari Settings…";
    }

    if (typeof enabled === "boolean") {
        document.body.classList.toggle(`state-on`, enabled);
        document.body.classList.toggle(`state-off`, !enabled);
    } else {
        document.body.classList.remove(`state-on`);
        document.body.classList.remove(`state-off`);
    }
}

function openPreferences() {
    webkit.messageHandlers.controller.postMessage("open-preferences");
}

document.querySelector("button.open-preferences").addEventListener("click", openPreferences);

// The donation. The app calls offer when the App Store has given the price, and thank after a purchase.
// The app from Homebrew calls offer with no price: its button opens the donation page.
const donate = document.querySelector("button.donate");

function offer(price) {
    if (price) donate.innerText = `Buy me a coffee: ${price}`;
    donate.hidden = false;
}

function thank() {
    document.querySelector(".thanks").hidden = false;
}

donate.addEventListener("click", () => webkit.messageHandlers.controller.postMessage("donate"));
