"use strict";

(async () => {
    try {

        while (document.querySelector("[data-page]")) {
            const containers = [...document.querySelectorAll("[data-page]")];
            const fragments = await Promise.all(containers.map(async (container) => {
                const name = container.dataset.page;
                const response = await fetch(`pages/${name}.html`);
                if (!response.ok)
                    throw new Error(`No se pudo cargar ${name}: ${response.status}`);
                return response.text();
            }));
            containers.forEach((container, index) => {
                container.outerHTML = fragments[index];
            });
        }
        const script = document.createElement("script");
        script.src = "assets/js/app.js";
        script.onload = () => document.dispatchEvent(new Event("DOMContentLoaded"));
        script.onerror = () => {
            throw new Error("No se pudo cargar app.js");
        };
        document.body.appendChild(script);
    } catch (error) {
        console.error(error);
        const notice = document.querySelector("#notice");
        if (notice)
            notice.textContent = `Error al cargar la aplicación: ${error.message}`;
    }
})();
