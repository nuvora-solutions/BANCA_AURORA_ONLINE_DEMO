/* 
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/ClientSide/javascript.js to edit this template
 */


"use strict";
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const money = cents => new Intl.NumberFormat("es-GT", {
        style: "currency",
        currency: "GTQ"
    }).format(cents / 100);

const dateTime = value => new Date(value).toLocaleString("es-GT");

const SESSION_KEY = "aurora-session-v1";
const IDLE_LIMIT = 10 * 60 * 1000;
const MAX_CENTS = 99999999999;

const SERVICES = [
    "Electricidad",
    "Agua potable",
    "Telefonía",
    "Internet",
    "Colegiaturas"
];

const PRIVATE_PAGES = [
    "panel",
    "transferencias",
    "pagos",
    "colegiaturas",
    "tarjetas",
    "prestamos",
    "solicitudes",
    "movimientos",
    "administracion", "reportes", "perfil", "metas", "soporte"
];

let db;
let currentUser = null;
let session = null;
let receipt = null;
let channel = null;
let demoApplications = [];
let balanceHidden = false;
const demoCardVisibility = {debit: false, credit: false};
const APPLICATIONS_KEY = "aurora-applications-v2";
const RECIPIENTS_KEY = "aurora-recipients-v1";
const TRANSFER_DRAFTS_KEY = "aurora-transfer-drafts-v1";
const TRANSFER_LIMIT_CENTS = 500000000; // Q 5,000,000 por operación (demo)
const DAILY_TRANSFER_LIMIT_CENTS = 1000000000; // Q 10,000,000 por día (demo)

function readLocalList(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(value) ? value : [];
    } catch (_) {
        return [];
    }
}
function writeLocalList(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}
function isAdmin() {
    return currentUser?.username === "admin";
}
function safeDate(value) {
    return value ? new Date(value) : new Date();
}
function addMonths(date, months) {
    const next = new Date(date);
    const dayOfMonth = next.getDate();
    next.setDate(1);
    next.setMonth(next.getMonth() + months);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(dayOfMonth, lastDay));
    return next;
}
function buildPaymentSchedule(application) {
    const amount = Number(application.data?.amount || 0);
    const months = Number(application.data?.term || 12);
    const rate = Number(application.data?.rate || 0.12) / 12;
    const payment = rate === 0 ? amount / months : amount * rate / (1 - Math.pow(1 + rate, -months));
    const first = addMonths(safeDate(application.approvedAt), 1);
    return Array.from({length: months}, (_, index) => ({
            number: index + 1,
            date: day(addMonths(first, index)),
            amount: Math.round(payment * 100) / 100,
            status: "Pendiente · demo"
        }));
}

// ======================================================
// UTILIDADES DE INTERFAZ Y VALIDACIÓN
// ======================================================

function element(tag, text, className) {
    const node = document.createElement(tag);

    if (text !== undefined) {
        node.textContent = text;
    }

    if (className) {
        node.className = className;
    }

    return node;
}

function notify(message, error = false) {
    $("#notice").textContent = message;
    $("#notice").classList.toggle("error", error);
}

function friendly(error) {
    if (error.name === "ConstraintError") {
        return "Ese usuario, correo, DPI o referencia ya existe.";
    }

    if (error.name === "QuotaExceededError") {
        return "El navegador no tiene espacio para guardar los datos.";
    }

    if (error.name === "AbortError") {
        return "La operación se canceló. No se guardaron cambios parciales.";
    }

    return error.message || "No fue posible completar la operación.";
}

function assert(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function day(value = new Date()) {
    const d = new Date(value);

    return (
            `${d.getFullYear()}-` +
            `${String(d.getMonth() + 1).padStart(2, "0")}-` +
            `${String(d.getDate()).padStart(2, "0")}`
            );
}

// Convierte quetzales a centavos enteros, sin operar con decimales.
function cents(value) {
    const text = String(value).trim();

    assert(
            /^\d{1,9}([.,]\d{1,2})?$/.test(text),
            "Ingresa un monto positivo con un máximo de dos decimales, " +
            "sin separadores de miles."
            );

    const [whole, fraction = ""] = text.replace(",", ".").split(".");

    const result =
            Number(whole) * 100 +
            Number(fraction.padEnd(2, "0"));

    assert(
            Number.isSafeInteger(result) &&
            result > 0 &&
            result <= MAX_CENTS,
            "El monto debe ser mayor que cero y estar dentro del límite permitido."
            );

    return result;
}

function facts(container, pairs) {
    container.replaceChildren();

    for (const [label, value] of pairs) {
        container.append(
                element("dt", label),
                element("dd", String(value))
                );
    }
}

// Todos los textos del usuario se muestran mediante textContent.
function movementTable(rows, caption) {
    if (!rows.length) {
        return element(
                "p",
                "No hay movimientos para esta consulta.",
                "empty"
                );
    }

    const table = element("table");
    table.append(element("caption", caption));

    const head = element("thead");
    const line = element("tr");

    const titles = [
        "Fecha",
        "Referencia / cuenta",
        "Descripción",
        "Débito",
        "Crédito",
        "Saldo",
        "Boleta"
    ];

    for (const title of titles) {
        const th = element("th", title);
        th.scope = "col";
        line.append(th);
    }

    head.append(line);

    const body = element("tbody");

    for (const row of rows) {
        const tr = element("tr");
        const ref = element("td");

        ref.append(
                element("span", row.reference),
                element("br"),
                element("small", row.account)
                );

        tr.append(
                element("td", dateTime(row.date)),
                ref,
                element("td", row.description),
                element(
                        "td",
                        row.delta < 0 ? money(-row.delta) : "—",
                        "amount debit"
                        ),
                element(
                        "td",
                        row.delta > 0 ? money(row.delta) : "—",
                        "amount credit"
                        ),
                element("td", money(row.balance), "amount")
                );
        const receiptCell = element("td");
        const receiptButton = element("button", "Ver boleta", "movement-receipt-button");
        receiptButton.type = "button";
        receiptButton.addEventListener("click", () => {
            const pairs = [["Referencia", row.reference], ["Fecha", dateTime(row.date)], ["Operación", row.type], ["Cuenta relacionada", row.account], ["Detalle", row.description], [row.delta < 0 ? "Débito" : "Crédito", money(Math.abs(row.delta))], ["Saldo después del movimiento", money(row.balance)], ["Estado", "Registrado · Simulación"]];
            printDocument("Boleta de movimiento", pairs);
        });
        receiptCell.append(receiptButton);
        tr.append(receiptCell);
        body.append(tr);
    }

    table.append(head, body);
    return table;
}

// ======================================================
// CONTRASEÑAS
// ======================================================

// PBKDF2 con sal aleatoria.
// La aplicación sigue siendo una demostración local manipulable.

function hex(bytes) {
    return [...bytes]
            .map(byte => byte.toString(16).padStart(2, "0"))
            .join("");
}

async function passwordHash(
        password,
        salt = hex(crypto.getRandomValues(new Uint8Array(16)))
        ) {
    const key = await crypto.subtle.importKey(
            "raw",
            new TextEncoder().encode(password),
            "PBKDF2",
            false,
            ["deriveBits"]
            );

    const saltBytes = new Uint8Array(
            salt.match(/.{2}/g).map(pair => parseInt(pair, 16))
            );

    const bits = await crypto.subtle.deriveBits(
            {
                name: "PBKDF2",
                hash: "SHA-256",
                salt: saltBytes,
                iterations: 100000
            },
            key,
            256
            );

    return {
        salt,
        hash: hex(new Uint8Array(bits))
    };
}

// ======================================================
// BASE DE DATOS INDEXEDDB
// ======================================================

function request(req) {
    return new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

// Dentro de work solo se esperan solicitudes IndexedDB.
// Nunca se espera una consulta de red ni un diálogo.
async function transaction(names, mode, work) {
    const tx = db.transaction(names, mode);

    const done = new Promise((resolve, reject) => {
        tx.oncomplete = resolve;

        tx.onabort = () => reject(
                    tx.error ||
                    new DOMException("Operación cancelada", "AbortError")
                    );

        tx.onerror = () => {
        };
    });

    try {
        const result = await work(tx);
        await done;
        return result;
    } catch (error) {
        try {
            tx.abort();
        } catch (_) {
            // La transacción puede haber terminado.
        }

        await done.catch(() => {
        });
        throw error;
    }
}

function openDatabase() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open("BancoAuroraAcademico", 1);

        req.onupgradeneeded = () => {
            const database = req.result;

            const users = database.createObjectStore(
                    "users",
                    {keyPath: "username"}
            );

            users.createIndex("email", "email", {unique: true});
            users.createIndex("dpi", "dpi", {unique: true});

            const accounts = database.createObjectStore(
                    "accounts",
                    {keyPath: "number"}
            );

            accounts.createIndex("owner", "owner");

            const movements = database.createObjectStore(
                    "movements",
                    {
                        keyPath: "id",
                        autoIncrement: true
                    }
            );

            movements.createIndex("account", "account");

            const operations = database.createObjectStore(
                    "operations",
                    {keyPath: "reference"}
            );

            operations.createIndex("bill", "bill", {unique: true});
        };

        req.onsuccess = () => {
            const database = req.result;

            database.onversionchange = () => {
                database.close();
                notify("La base de datos cambió. Recarga esta página.", true);
            };

            resolve(database);
        };

        req.onerror = () => reject(req.error);

        req.onblocked = () => notify(
                    "Cierra otras pestañas de esta aplicación y vuelve a intentar.",
                    true
                    );
    });
}

function getUser(username) {
    return transaction(
            ["users"],
            "readonly",
            tx => request(tx.objectStore("users").get(username))
    );
}

async function addAccount(tx, number, owner, type, balance) {
    const account = {
        number,
        owner,
        type,
        balance,
        active: true,
        openingAmount: balance
    };

    await request(tx.objectStore("accounts").add(account));

    await request(
            tx.objectStore("movements").add({
        account: number,
        reference: crypto.randomUUID(),
        date: new Date().toISOString(),
        type: "Apertura",
        description: "Saldo inicial ficticio",
        delta: balance,
        balance
    })
            );

    return account;
}

// Datos iniciales insertados una sola vez.
async function seed() {
    if (await getUser("admin")) {
        return;
    }

    const adminPassword = await passwordHash("2026");
    const demoPassword = await passwordHash("Demo2026");

    await transaction(
            ["users", "accounts", "movements"],
            "readwrite",
            async tx => {
                const users = tx.objectStore("users");

                // Evita duplicados si dos pestañas inicializan simultáneamente.
                if (await request(users.get("admin"))) {
                    return;
                }

                await request(
                        users.add({
                            username: "admin",
                            firstName: "Administrador",
                            lastName: "Aurora",
                            email: "admin@example.com",
                            dpi: "1000000000001",
                            phone: "55550001",
                            address: "Ciudad de Guatemala, dirección ficticia",
                            ...adminPassword
                        })
                        );

                await request(
                        users.add({
                            username: "demo",
                            firstName: "Cliente",
                            lastName: "Demo",
                            email: "demo@example.com",
                            dpi: "1000000000002",
                            phone: "55550002",
                            address: "Dirección ficticia de demostración",
                            ...demoPassword
                        })
                        );

                await addAccount(
                        tx,
                        "1001001001",
                        "admin",
                        "Monetaria",
                        2500000
                        );

                await addAccount(
                        tx,
                        "1001001002",
                        "admin",
                        "Ahorro",
                        800000
                        );

                await addAccount(
                        tx,
                        "2002002001",
                        "demo",
                        "Monetaria",
                        1200000
                        );
            }
    );
}

// ======================================================
// REGISTRO DE CLIENTES
// ======================================================

function validateRegistration(data) {
    const names = /^[\p{L}\p{M}][\p{L}\p{M} '\u2019-]*$/u;

    for (const field of ["firstName", "lastName"]) {
        assert(
                data[field].length >= 2 &&
                data[field].length <= 60 &&
                names.test(data[field]),
                "Nombres y apellidos deben tener entre 2 y 60 caracteres válidos."
                );
    }

    assert(
            /^\d{13}$/.test(data.dpi),
            "El DPI ficticio debe tener 13 dígitos. Solo se valida su formato."
            );

    assert(
            /^\d{8}$/.test(data.phone),
            "El teléfono debe tener 8 dígitos."
            );

    assert(
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) &&
            data.email.length <= 100,
            "Ingresa un correo válido."
            );

    assert(
            /^[a-z0-9_]{4,24}$/.test(data.username),
            "El usuario debe tener de 4 a 24 letras, números o guiones bajos."
            );

    assert(
            data.address.length >= 8 &&
            data.address.length <= 160,
            "La dirección debe tener entre 8 y 160 caracteres."
            );

    assert(
            data.password.length >= 8 &&
            data.password.length <= 128 &&
            /[a-z]/i.test(data.password) &&
            /\d/.test(data.password),
            "La contraseña debe tener de 8 a 128 caracteres, una letra y un número."
            );

    assert(
            data.password === data.confirmation,
            "Las contraseñas no coinciden."
            );

    assert(
            data.terms === "on",
            "Debes aceptar los términos de la simulación."
            );
}

async function register(data) {
    const trimmedFields = [
        "firstName",
        "lastName",
        "dpi",
        "phone",
        "address"
    ];

    for (const field of trimmedFields) {
        data[field] = data[field].trim();
    }

    data.username = data.username.trim().toLowerCase();
    data.email = data.email.trim().toLowerCase();

    validateRegistration(data);

    const credentials = await passwordHash(data.password);
    const user = {...data, ...credentials};

    delete user.password;
    delete user.confirmation;
    delete user.terms;

    return transaction(
            ["users", "accounts", "movements"],
            "readwrite",
            async tx => {
                const users = tx.objectStore("users");

                assert(
                        !await request(users.get(user.username)),
                        "El nombre de usuario ya está registrado."
                        );

                assert(
                        !await request(users.index("email").get(user.email)),
                        "El correo ya está registrado."
                        );

                assert(
                        !await request(users.index("dpi").get(user.dpi)),
                        "El DPI ya está registrado."
                        );

                let number;

                do {
                    number = String(
                            3000000000 +
                            crypto.getRandomValues(new Uint32Array(1))[0]
                            );
                } while (
                        await request(tx.objectStore("accounts").get(number))
                        );

                await request(users.add(user));

                await addAccount(
                        tx,
                        number,
                        user.username,
                        "Monetaria",
                        100000
                        );

                return {user, number};
            }
    );
}

// ======================================================
// SESIONES
// ======================================================

function requireSession() {
    assert(
            currentUser &&
            session &&
            Date.now() - session.at < IDLE_LIMIT,
            "Tu sesión venció. Vuelve a ingresar."
            );

    return currentUser.username;
}

function logout(message = "Sesión cerrada.") {
    demoApplications = [];
    const appList = $("#applicationList");
    if (appList)
        appList.innerHTML = '<div class="application-empty"><span>✧</span><strong>Todavía no hay solicitudes</strong><p>Completa uno de los formularios para ver aquí el resultado de demostración.</p></div>';
    if ($("#applicationCount"))
        $("#applicationCount").textContent = "0 SOLICITUDES";
    currentUser = null;
    session = null;
    receipt = null;

    sessionStorage.removeItem(SESSION_KEY);

    for (const dialog of $$("dialog[open]")) {
        dialog.close("cancel");
    }

    for (const form of $$("form:not([method='dialog'])")) {
        form.reset();
    }

    const targets = [
        "#printArea",
        "#receiptData",
        "#registrationSummary",
        "#confirmationData",
        "#accountCards",
        "#clientData",
        "#recentTable",
        "#historyTable"
    ];

    for (const target of targets) {
        $(target).replaceChildren();
    }

    $("#totalBalance").textContent = "";
    $("#greeting").textContent = "Mi banca";

    $$(".form-error").forEach(node => {
        node.textContent = "";
    });

    $("#sessionWarning").hidden = true;

    notify(message);
    location.hash = "login";

    route().catch(error => notify(friendly(error), true));
}

function activity() {
    if (!session) {
        return;
    }

    if (Date.now() - session.at >= IDLE_LIMIT) {
        logout("Tu sesión terminó por inactividad.");
        return;
    }

    if (Date.now() - session.at > 3000) {
        session.at = Date.now();

        sessionStorage.setItem(
                SESSION_KEY,
                JSON.stringify(session)
                );

        $("#sessionWarning").hidden = true;
    }
}

// ======================================================
// CONSULTA Y PRESENTACIÓN DE CUENTAS
// ======================================================

async function snapshot(username = requireSession()) {
    return transaction(
            ["accounts", "movements"],
            "readonly",
            async tx => {
                const accounts = await request(
                        tx.objectStore("accounts")
                        .index("owner")
                        .getAll(username)
                        );

                const rows = [];

                for (const account of accounts) {
                    rows.push(
                            ...await request(
                                    tx.objectStore("movements")
                                    .index("account")
                                    .getAll(account.number)
                                    )
                            );
                }

                return {
                    accounts,
                    rows: rows.sort((a, b) => a.id - b.id)
                };
            }
    );
}

async function refresh() {
    const username = requireSession();
    const {accounts, rows} = await snapshot(username);

    if (currentUser?.username !== username) {
        return;
    }

    $("#greeting").textContent = `Hola, ${currentUser.firstName}`;
    const displayName = `${currentUser.firstName} ${currentUser.lastName}`.trim().toUpperCase();
    const holderDebit = $("#debitHolder");
    const holderCredit = $("#creditHolder");
    if (holderDebit)
        holderDebit.textContent = displayName;
    if (holderCredit)
        holderCredit.textContent = displayName;

    $("#totalBalance").textContent = money(
            accounts.reduce(
                    (total, account) => total + account.balance,
                    0
                    )
            );
    if ($("#totalBalance"))
        $("#totalBalance").dataset.realValue = $("#totalBalance").textContent;

    facts($("#clientData"), [
        ["Cliente", `${currentUser.firstName} ${currentUser.lastName}`],
        ["Usuario", username],
        ["Correo", currentUser.email],
        ["Teléfono", currentUser.phone]
    ]);

    $("#accountCards").replaceChildren();

    for (const account of accounts) {
        const card = element("article", undefined, "card");
        card.append(
                element("h3", `Cuenta ${account.type}`),
                element("p", account.number, "muted"),
                element("p", money(account.balance), "account-amount"),
                element("small", "Saldo disponible · GTQ")
                );

        $("#accountCards").append(card);
    }

    for (const select of $$(".account-select")) {
        const previous = select.value;
        select.replaceChildren();

        for (const account of accounts.filter(item => item.active)) {
            const option = element(
                    "option",
                    `${account.number} · ${account.type} · ${money(account.balance)}`
                    );
            option.value = account.number;
            select.append(option);
        }

        if (
                accounts.some(
                        account => account.number === previous && account.active
                )
                ) {
            select.value = previous;
        }
    }

    $("#recentTable").replaceChildren(
            movementTable(
                    rows.slice(-6).reverse(),
                    "Últimos movimientos de tus cuentas"
                    )
            );

    const filters = $("#filterForm").elements;

    if (!filters.from.value) {
        filters.from.value = rows.length ? day(rows[0].date) : day();
    }

    if (!filters.to.value) {
        filters.to.value = day();
    }
}

// ======================================================
// NAVEGACIÓN ENTRE VISTAS
// ======================================================

async function route() {
    let page = location.hash.slice(1) || "inicio";

    if (
            PRIVATE_PAGES.includes(page) &&
            (
                    !currentUser ||
                    !session ||
                    Date.now() - session.at >= IDLE_LIMIT
                    )
            ) {
        if (currentUser) {
            logout("Tu sesión terminó por inactividad.");
        }

        location.hash = "login";
        page = "login";
    }

    const validPages = [
        "inicio",
        "login",
        "registro",
        "resumen",
        ...PRIVATE_PAGES
    ];

    if (!validPages.includes(page)) {
        page = "inicio";
    }

    if (page === "administracion" && !isAdmin()) {
        notify("Esta sección está reservada al usuario administrador.", true);
        page = "panel";
        location.hash = "panel";
    }

    const isPrivate = PRIVATE_PAGES.includes(page);
    const adminLink = $("#adminNavLink");
    if (adminLink)
        adminLink.hidden = !isAdmin();

    $$(".view, .private-view").forEach(view => {
        view.hidden = view.id !== page;
    });

    $("#banking").hidden = !isPrivate;

    $$("[data-public]").forEach(node => {
        node.hidden = Boolean(currentUser);
    });

    $$("[data-private]").forEach(node => {
        node.hidden = !currentUser;
    });

    $$(".sidebar a").forEach(link => {
        if (link.hash === `#${page}`) {
            link.setAttribute("aria-current", "page");
        } else {
            link.removeAttribute("aria-current");
        }
    });

    if (isPrivate) {
        await refresh();
        if (!isAdmin())
            renderCustomerNotifications();

        await renderExtra(page);
        if (page === "movimientos") {
            await showHistory();
        }
        if (["solicitudes", "tarjetas", "prestamos"].includes(page)) {
            renderUserApplications();
        }
        if (page === "administracion" && isAdmin()) {
            renderAdminApplications();
            await renderAdminAccounts();
        }
    }

    $("#main").focus({preventScroll: true});
}

// ======================================================
// CONFIRMACIÓN Y OPERACIONES BANCARIAS
// ======================================================

function confirmOperation(pairs) {
    facts($("#confirmationData"), pairs);

    const dialog = $("#confirmDialog");
    dialog.returnValue = "cancel";

    return new Promise(resolve => {
        dialog.addEventListener(
                "close",
                () => resolve(dialog.returnValue === "accept"),
                {once: true}
        );

        dialog.showModal();
    });
}

// Saldos y movimientos se guardan en una única transacción.
// El saldo se comprueba nuevamente dentro de la escritura.
async function performOperation(op) {
    const username = requireSession();

    assert(
            ["Transferencia", "Pago"].includes(op.type),
            "Tipo de operación inválido."
            );

    assert(
            Number.isSafeInteger(op.amount) &&
            op.amount > 0 &&
            op.amount <= MAX_CENTS,
            "Monto inválido."
            );

    assert(
            typeof op.reference === "string" &&
            op.reference.length === 36,
            "Referencia inválida."
            );

    assert(
            /^\d{10}$/.test(op.source),
            "Cuenta de origen inválida."
            );

    if (op.type === "Transferencia") {
        assert(
                /^\d{10}$/.test(op.destination) &&
                op.source !== op.destination,
                "El destino debe ser otra cuenta válida de 10 dígitos."
                );

        assert(["Banco Aurora", "Banco Nacional", "Banco Metropolitano", "Cooperativa Horizonte"].includes(op.bank), "Banco destino inválido.");
        assert(typeof op.recipientName === "string" && (op.recipientName === "" || /^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,59}$/u.test(op.recipientName)), "El nombre del destinatario no es válido.");
        assert(op.amount <= TRANSFER_LIMIT_CENTS, "Supera el límite de Q 5,000,000 por transferencia demo.");
        assert(
                typeof op.concept === "string" &&
                op.concept.length <= 100,
                "El concepto es demasiado largo."
                );
    } else {
        assert(
                SERVICES.includes(op.service),
                "Selecciona un servicio válido."
                );

        assert(
                /^[A-Z0-9-]{4,24}$/.test(op.invoice),
                "La referencia de factura es inválida."
                );
    }

    return transaction(
            ["accounts", "movements", "operations"],
            "readwrite",
            async tx => {
                const operations = tx.objectStore("operations");

                assert(
                        !await request(operations.get(op.reference)),
                        "Esta operación ya fue procesada."
                        );

                const accounts = tx.objectStore("accounts");
                const source = await request(accounts.get(op.source));

                assert(
                        source &&
                        source.owner === username &&
                        source.active,
                        "La cuenta de origen no está disponible para este cliente."
                        );

                assert(
                        source.balance >= op.amount,
                        "Saldo insuficiente para completar la operación."
                        );

                if (op.type === "Transferencia") {
                    const allOperations = await request(operations.getAll());
                    const today = day();
                    const transfersToday = allOperations.filter(item => item.username === username && item.type === "Transferencia" && day(item.date) === today);
                    const totalToday = transfersToday.reduce((sum, item) => sum + item.amount, 0);
                    assert(totalToday + op.amount <= DAILY_TRANSFER_LIMIT_CENTS, "Superaste el límite diario de Q 10,000,000 en transferencias demo.");
                    const duplicate = transfersToday.some(item => item.source === op.source && item.destination === op.destination && item.bank === op.bank && item.amount === op.amount && Date.now() - new Date(item.date).getTime() < 60000);
                    assert(!duplicate, "Ya registraste una transferencia igual durante el último minuto. Revisa tu historial.");
                }
                let destination;
                let bill;

                if (op.type === "Transferencia") {
                    if (!op.bank || op.bank === "Banco Aurora") {
                        destination = await request(accounts.get(op.destination));
                        assert(destination && destination.active, "La cuenta de destino de Banco Aurora no existe o está inactiva.");
                        assert(Number.isSafeInteger(destination.balance + op.amount) && destination.balance + op.amount <= MAX_CENTS, "La cuenta de destino supera el saldo máximo de la demostración.");
                    } else {
                        assert(["Banco Nacional", "Banco Metropolitano", "Cooperativa Horizonte"].includes(op.bank), "Selecciona un banco destino válido.");
                    }
                } else {
                    bill = `${username}|${op.service}|${op.invoice}`;

                    assert(
                            !await request(operations.index("bill").get(bill)),
                            "Esta factura ya fue pagada por este cliente."
                            );
                }

                assert(
                        requireSession() === username,
                        "La sesión cambió. Vuelve a ingresar."
                        );

                const date = new Date().toISOString();

                const description = op.type === "Transferencia"
                        ? (`Transferencia ${op.bank && op.bank !== "Banco Aurora" ? "interbancaria a " + op.bank : "a Banco Aurora"} · Cuenta ${op.destination}` + (op.recipientName ? ` · ${op.recipientName}` : "") + (op.concept ? " · " + op.concept : ""))
                        : `${op.service} · Factura ${op.invoice}` + (op.concept ? ` · ${op.concept}` : "");

                source.balance -= op.amount;

                await request(accounts.put(source));

                await request(
                        tx.objectStore("movements").add({
                    account: source.number,
                    reference: op.reference,
                    date,
                    type: op.type,
                    description,
                    delta: -op.amount,
                    balance: source.balance
                })
                        );

                if (destination) {
                    destination.balance += op.amount;

                    await request(accounts.put(destination));

                    await request(
                            tx.objectStore("movements").add({
                        account: destination.number,
                        reference: op.reference,
                        date,
                        type: op.type,
                        description:
                                `Transferencia de ${source.number}` +
                                (op.concept ? ": " + op.concept : ""),
                        delta: op.amount,
                        balance: destination.balance
                    })
                            );
                }

                const record = {
                    ...op,
                    username,
                    date,
                    balance: source.balance,
                    description
                };

                if (bill) {
                    record.bill = bill;
                }

                await request(operations.add(record));

                return record;
            }
    );
}


function updateTransferPreview() {
    const form = document.querySelector("#transferForm");
    if (!form)
        return;
    const field = key => form.elements[key]?.value?.trim() || "";
    const source = field("source"), destination = field("destination"), amount = field("amount");
    const option = [...form.elements.source.options].find(x => x.value === source);
    const match = option?.textContent?.match(/Q\s?([\d,]+\.\d{2})/);
    const available = match ? Number(match[1].replaceAll(",", "")) : null;
    const parsed = /^\d{1,9}([.,]\d{1,2})?$/.test(amount) ? Number(amount.replace(",", ".")) : NaN;
    const valid = Number.isFinite(parsed) && parsed > 0 && parsed <= TRANSFER_LIMIT_CENTS / 100;
    const text = (id, value) => {
        const el = document.querySelector(id);
        if (el)
            el.textContent = value;
    };
    text("#transferAvailable", available === null ? "Selecciona una cuenta" : `Q ${available.toLocaleString("es-GT", {minimumFractionDigits: 2})}`);
    text("#transferAmountPreview", valid ? `Q ${parsed.toLocaleString("es-GT", {minimumFractionDigits: 2})}` : "Q 0.00");
    text("#transferRemaining", available === null || !valid ? "—" : `Q ${(available - parsed).toLocaleString("es-GT", {minimumFractionDigits: 2})}`);
    const err = !amount ? "" : !valid ? "Ingresa un monto positivo válido, máximo Q 5,000,000." : available !== null && parsed > available ? "El monto supera tu saldo disponible." : "";
    text("#transferAmountError", err);
    text("#transferDestinationError", !destination ? "" : !/^\d{10}$/.test(destination) ? "La cuenta debe tener exactamente 10 dígitos." : destination === source ? "No puedes transferir a la misma cuenta." : "");
    const name = field("recipientName");
    text("#transferNameError", !name ? "" : !/^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,59}$/u.test(name) ? "Usa entre 2 y 60 caracteres válidos." : "");
}

function receiptPairs(record) {
    return [
        ["Referencia", record.reference],
        ["Fecha", dateTime(record.date)],
        ["Operación", record.type],
        ["Cuenta de origen", record.source],
        ...(record.type === "Transferencia" ? [["Banco destino", record.bank || "Banco Aurora"], ["Cuenta destino", record.destination], ...(record.recipientName ? [["Destinatario", record.recipientName]] : [])] : []),
        ["Detalle", record.description],
        ["Monto", money(record.amount)],
        ["Saldo disponible", money(record.balance)],
        ["Estado", record.type === "Transferencia" && record.bank !== "Banco Aurora" ? "Registrada · Interbancaria simulada (sin envío real)" : "Completada · Simulación"]
    ];
}

async function submitOperation(form, type) {
    requireSession();

    const data = Object.fromEntries(new FormData(form));

    const op = {
        type,
        source: data.source,
        amount: cents(data.amount),
        reference: crypto.randomUUID()
    };

    if (type === "Transferencia") {
        op.destination = data.destination.trim();
        op.bank = data.bank || "Banco Aurora";
        op.recipientName = (data.recipientName || "").trim();
        op.concept = data.concept.trim();
        assert(op.amount <= TRANSFER_LIMIT_CENTS, "El máximo por transferencia demo es Q 5,000,000.");

        assert(
                /^\d{10}$/.test(op.destination),
                "La cuenta de destino debe tener 10 dígitos."
                );

        assert(
                op.source !== op.destination,
                "La cuenta de destino debe ser distinta de la de origen."
                );
    } else {
        op.service = data.service;
        op.invoice = data.invoice.trim().toUpperCase();
        op.concept = data.concept || (data.school ? `${data.school.trim()} · ${data.schoolFee || "Colegiatura"}` : "");
    }

    const pairs = [
        ["Operación", type],
        ["Cuenta de origen", op.source],
        [
            type === "Transferencia" ? `Destino · ${op.bank}` : "Servicio",
            op.destination || op.service
        ],
        [
            type === "Transferencia" ? "Concepto" : "Factura",
            op.concept || op.invoice || "Sin concepto"
        ],
        ["Monto", money(op.amount)],
        ...(type === "Transferencia" ? [["Destinatario", op.recipientName || "No especificado"], ["Comisión demo", money(0)], ["Total a debitar", money(op.amount)]] : [])
    ];

    if (!await confirmOperation(pairs)) {
        return;
    }

    receipt = await performOperation(op);
    try {
        extraAdd("notices", {message: `${type} registrada por ${money(op.amount)} (simulación).`, read: false});
    } catch (_) { /* La operación bancaria ya fue confirmada. */
    }

    // Desde aquí, la operación ya está guardada.
    form.reset();
    if (type === "Transferencia")
        updateTransferPreview();

    facts($("#receiptData"), receiptPairs(receipt));
    $("#receiptDialog").showModal();

    notify("Operación completada y registrada correctamente.");
    channel?.postMessage("updated");

    try {
        await refresh();
    } catch (_) {
        notify(
                "Operación guardada. Recarga la página para actualizar los saldos."
                );
    }
}

// ======================================================
// MOVIMIENTOS Y ESTADOS DE CUENTA
// ======================================================

async function historyData() {
    const username = requireSession();
    const form = $("#filterForm");

    assert(
            form.reportValidity(),
            "Completa los filtros de fecha y cuenta."
            );

    const data = Object.fromEntries(new FormData(form));

    assert(
            data.from <= data.to,
            "La fecha inicial no puede ser posterior a la fecha final."
            );

    const {accounts, rows} = await snapshot(username);

    const account = accounts.find(
            item => item.number === data.account
    );

    assert(account, "No tienes acceso a esta cuenta.");

    const all = rows.filter(
            row => row.account === account.number
    );

    const opening = all
            .filter(row => day(row.date) < data.from)
            .reduce((sum, row) => sum + row.delta, 0);

    const period = all.filter(
            row =>
        day(row.date) >= data.from &&
                day(row.date) <= data.to
    );

    const credits = period
            .filter(row => row.delta > 0)
            .reduce((sum, row) => sum + row.delta, 0);

    const debits = period
            .filter(row => row.delta < 0)
            .reduce((sum, row) => sum - row.delta, 0);

    return {
        account,
        data,
        opening,
        period,
        credits,
        debits,
        closing: opening + credits - debits
    };
}

async function showHistory() {
    const {data, period} = await historyData();
    const search = data.search.trim().toLocaleLowerCase("es");

    const rows = period.filter(
            row =>
        (!data.type || row.type === data.type) &&
                `${row.reference} ${row.description}`
                .toLocaleLowerCase("es")
                .includes(search)
    );

    $("#historyTable").replaceChildren(
            movementTable(
                    rows.reverse(),
                    `${rows.length} movimiento(s) · Más recientes primero`
                    )
            );
}

function printDocument(title, pairs, rows) {
    const area = $("#printArea");
    const details = element("dl", undefined, "facts");

    facts(details, pairs);

    area.replaceChildren(
            element("h1", "Banco Aurora"),
            element("h2", title),
            details
            );

    if (rows) {
        area.append(
                movementTable(
                        rows,
                        "Movimientos del período · Orden cronológico"
                        )
                );
    }

    area.append(
            element(
                    "p",
                    `Generado: ${dateTime(new Date())} · ` +
                    "Documento académico sin validez bancaria. Moneda: GTQ."
                    )
            );

    window.print();
}

async function printStatement() {
    const result = await historyData();
    requireSession();

    printDocument(
            "Estado de cuenta",
            [
                [
                    "Titular",
                    `${currentUser.firstName} ${currentUser.lastName}`
                ],
                ["Cuenta", result.account.number],
                ["Período", `${result.data.from} a ${result.data.to}`],
                ["Saldo inicial", money(result.opening)],
                ["Total de créditos", money(result.credits)],
                ["Total de débitos", money(result.debits)],
                ["Saldo final", money(result.closing)]
            ],
            result.period
            );
}

// ======================================================
// CONTROL DE FORMULARIOS
// ======================================================

function recordApplication(title, detail, icon, data = {}) {
    requireSession();
    const all = readLocalList(APPLICATIONS_KEY);
    const item = {
        id: crypto.randomUUID(), username: currentUser.username, title, detail, icon,
        date: new Date().toISOString(), status: "Pendiente de revisión", data,
        approvedAt: null, schedule: [], adminNote: ""
    };
    all.unshift(item);
    writeLocalList(APPLICATIONS_KEY, all);
    renderUserApplications();
    return item;
}

function renderCustomerNotifications() {
    const panel = $("#customerNotificationsPanel");
    const list = $("#customerNotificationsList");
    if (!panel || !list || !currentUser || isAdmin())
        return;
    const items = readLocalList(APPLICATIONS_KEY)
            .filter(item => item.username === currentUser.username && ["Aprobada", "Rechazada"].includes(item.status))
            .sort((a, b) => new Date(b.reviewedAt || b.approvedAt || b.date) - new Date(a.reviewedAt || a.approvedAt || a.date));
    panel.hidden = items.length === 0;
    const count = $("#customerNotificationCount");
    if (count)
        count.textContent = `${items.length} NOVEDAD${items.length === 1 ? "" : "ES"}`;
    list.replaceChildren();
    items.slice(0, 4).forEach(item => {
        const message = element("article", undefined, `customer-notification ${item.status === "Rechazada" ? "notification-rejected" : "notification-approved"}`);
        const icon = element("span", item.status === "Rechazada" ? "!" : "✓", "customer-notification-icon");
        const copy = element("div", undefined, "customer-notification-copy");
        copy.append(element("strong", item.status === "Rechazada" ? `Solicitud denegada · ${item.title}` : `Solicitud aprobada · ${item.title}`));
        copy.append(element("p", item.adminNote || (item.status === "Aprobada" ? "Tu producto demo ha sido aprobado. Consulta los detalles en el panel." : "Tu solicitud fue denegada. Consulta el comentario en Solicitudes.")));
        copy.append(element("small", `Actualizado ${day(item.reviewedAt || item.approvedAt || item.date)}`));
        const link = element("a", "Ver detalles ↗", "customer-notification-link");
        link.href = "#solicitudes";
        message.append(icon, copy, link);
        list.append(message);
    });
}

function renderApprovedProducts() {
    if (!currentUser)
        return;
    const applications = readLocalList(APPLICATIONS_KEY).filter(item => item.username === currentUser.username && item.status === "Aprobada");
    const cardPanel = $("#approvedProductCardsPanel");
    const cardList = $("#approvedProductCards");
    const approvedCards = applications.filter(item => item.title.includes("Tarjeta"));
    if (cardPanel && cardList) {
        cardPanel.hidden = approvedCards.length === 0;
        cardList.replaceChildren();
        approvedCards.forEach((item, index) => {
            const isCredit = item.title.toLowerCase().includes("crédito");
            const lastFour = String(item.cardLastFour || String(6200 + index * 137).slice(-4)).padStart(4, "0");
            const card = element("article", undefined, `payment-card ${isCredit ? "payment-card-aurora" : "payment-card-obsidian"}`);
            const top = element("div", undefined, "payment-card-top");
            const brand = element("span", "AURORA✦", "payment-card-brand");
            top.append(brand, element("span", `${isCredit ? "CRÉDITO" : "DÉBITO"} · APROBADA`, "payment-card-type"));
            const chip = element("div", undefined, "payment-card-chip");
            chip.append(element("i"));
            const number = element("div", `••••  ••••  ••••  ${lastFour}`, "payment-card-number");
            const bottom = element("div", undefined, "payment-card-bottom");
            const holder = element("div");
            holder.append(element("small", "TITULAR"), element("strong", String(item.data?.holder || `${currentUser.firstName} ${currentUser.lastName}`).toUpperCase()));
            bottom.append(holder, element("span", "◉◉", "payment-card-network"));
            card.append(top, chip, number, bottom, element("span", "A", "payment-card-watermark"));
            const wrap = element("article", undefined, "approved-card-wrap");
            const meta = element("div", undefined, "approved-product-meta");
            meta.append(element("strong", item.title), element("span", `Aprobada el ${day(item.approvedAt)} · Activación estimada ${day(addMonths(safeDate(item.approvedAt), 1))}`));
            if (isCredit)
                meta.append(element("span", `Límite ilustrativo: ${money(Number(item.data?.limit || 0) * 100)} · Corte estimado: día 25`));
            wrap.append(card, meta);
            cardList.append(wrap);
        });
    }

    const loanPanel = $("#approvedLoansPanel");
    const loanList = $("#approvedLoansList");
    const loans = applications.filter(item => item.title.includes("Préstamo"));
    if (loanPanel && loanList) {
        loanPanel.hidden = loans.length === 0;
        loanList.replaceChildren();
        loans.forEach(item => {
            const card = element("article", undefined, "approved-loan-card");
            const header = element("div", undefined, "approved-loan-head");
            const heading = element("div");
            heading.append(element("span", "AURORA FLEX · PRODUCTO APROBADO", "detail-overline"), element("h3", `Préstamo personal · ${money(Number(item.data?.amount || 0) * 100)}`));
            header.append(heading, element("span", "✓ APROBADO", "application-record-status is-approved"));
            const details = element("div", undefined, "approved-loan-details");
            details.append(element("span", `Fecha de aprobación: ${day(item.approvedAt)}`), element("span", `Plazo: ${Number(item.data?.term || 12)} meses`), element("span", `Motivo: ${item.data?.purpose || "No especificado"}`));
            card.append(header, details);
            const scheduleBox = element("div", undefined, "payment-schedule");
            scheduleBox.append(element("strong", "Calendario de pagos estimado"));
            (item.schedule || []).forEach(installment => scheduleBox.append(element("p", `Cuota ${installment.number} · Vence ${installment.date} · ${money(Math.round(installment.amount * 100))} · ${installment.status}`)));
            card.append(scheduleBox);
            loanList.append(card);
        });
    }
}

function renderUserApplications() {
    const list = $("#applicationList");
    const count = $("#applicationCount");
    if (!list || !currentUser)
        return;
    const items = readLocalList(APPLICATIONS_KEY).filter(item => item.username === currentUser.username);
    if (count)
        count.textContent = `${items.length} SOLICITUD${items.length === 1 ? "" : "ES"}`;
    list.replaceChildren();
    if (!items.length) {
        list.append(element("div", "Todavía no tienes solicitudes. Envía una solicitud y aquí podrás consultar su estado.", "application-empty"));
        renderApprovedProducts();
        return;
    }
    for (const item of items) {
        const row = element("article", undefined, "application-record");
        row.append(element("span", item.icon || "✧", "application-record-icon"));
        const copy = element("div", undefined, "application-record-copy");
        copy.append(element("strong", item.title), element("small", `${item.detail} · Enviada: ${dateTime(item.date)}`));
        if (item.status === "Rechazada") {
            const message = element("div", undefined, "admin-customer-message rejected-message");
            message.append(element("strong", "✉ Mensaje de Banco Aurora"), element("p", item.adminNote || "Tu solicitud fue denegada. Contacta con soporte para más información."), element("small", `Revisada por administración · ${day(item.reviewedAt || item.date)}`));
            copy.append(message);
        } else if (item.adminNote) {
            const message = element("div", undefined, "admin-customer-message approved-message");
            message.append(element("strong", "✉ Mensaje de Banco Aurora"), element("p", item.adminNote), element("small", `Actualizado · ${day(item.reviewedAt || item.approvedAt || item.date)}`));
            copy.append(message);
        }
        if (item.status === "Aprobada" && item.title.includes("Cuenta")) {
            const accountBox = element("div", undefined, "payment-schedule");
            accountBox.append(element("strong", "Tu nueva cuenta ya está disponible"));
            accountBox.append(element("p", `Número de cuenta: ${item.accountNumber || "Asignación demo pendiente"} · Tipo: ${item.data?.accountType || item.title.replace("Cuenta de ", "")} · Apertura: ${money(Math.round(Number(item.data?.openingAmount || 0) * 100))}`));
            accountBox.append(element("p", `Aprobada el ${day(item.approvedAt)}. La cuenta ya aparece en el panel y se puede elegir en transferencias y pagos.`));
            copy.append(accountBox);
        } else if (item.status === "Aprobada" && item.title.includes("Préstamo")) {
            const scheduleBox = element("div", undefined, "payment-schedule");
            scheduleBox.append(element("strong", "Calendario de cuotas (demo)"));
            for (const installment of (item.schedule || []))
                scheduleBox.append(element("p", `Cuota ${installment.number} · Vence ${installment.date} · ${money(Math.round(installment.amount * 100))} · ${installment.status}`));
            copy.append(scheduleBox);
        } else if (item.status === "Aprobada" && item.title.includes("Tarjeta")) {
            const dates = element("div", undefined, "payment-schedule");
            dates.append(element("strong", "Tu tarjeta ya aparece en Mis tarjetas"));
            dates.append(element("p", `Aprobación: ${day(item.approvedAt)} · Activación estimada: ${day(addMonths(safeDate(item.approvedAt), 1))}`));
            if (item.title.includes("crédito"))
                dates.append(element("p", `Límite ilustrativo: ${money(Number(item.data?.limit || 0) * 100)} · Corte estimado: día 25 · Pago estimado: día 10 del mes siguiente.`));
            copy.append(dates);
        }
        row.append(copy, element("span", item.status, `application-record-status ${item.status === "Aprobada" ? "is-approved" : item.status === "Rechazada" ? "is-rejected" : ""}`));
        list.append(row);
    }
    renderApprovedProducts();
}

function renderAdminApplications() {
    const list = $("#adminApplicationList");
    if (!list || !isAdmin())
        return;
    const items = readLocalList(APPLICATIONS_KEY);
    const pending = items.filter(item => item.status === "Pendiente de revisión").length;
    const approved = items.filter(item => item.status === "Aprobada").length;
    const rejected = items.filter(item => item.status === "Rechazada").length;
    $("#adminPendingCount").textContent = pending;
    $("#adminApprovedCount").textContent = approved;
    $("#adminRejectedCount").textContent = rejected;
    list.replaceChildren();
    if (!items.length) {
        list.append(element("div", "No hay solicitudes de clientes todavía.", "application-empty"));
        return;
    }
    for (const item of items) {
        const row = element("article", undefined, "application-record admin-application-record");
        row.append(element("span", item.icon || "✧", "application-record-icon"));
        const copy = element("div", undefined, "application-record-copy");
        copy.append(element("strong", `${item.title} · @${item.username}`), element("small", `${item.detail} · Recibida: ${dateTime(item.date)}`));
        if (item.status === "Aprobada" && item.schedule?.length)
            copy.append(element("small", `Calendario creado: ${item.schedule.length} cuotas.`));
        if (item.adminNote)
            copy.append(element("small", `Último comentario: ${item.adminNote}`));
        row.append(copy, element("span", item.status, `application-record-status ${item.status === "Aprobada" ? "is-approved" : item.status === "Rechazada" ? "is-rejected" : ""}`));
        if (item.status === "Pendiente de revisión") {
            const actions = element("div", undefined, "admin-application-actions admin-review-box");
            const note = element("textarea", undefined, "admin-review-note");
            note.rows = 2;
            note.maxLength = 300;
            note.placeholder = "Comentario para el cliente (obligatorio si rechazas)…";
            note.setAttribute("aria-label", `Comentario de administración para ${item.username}`);
            const approve = element("button", "✓ Aprobar producto", "button");
            approve.type = "button";
            approve.addEventListener("click", async () => {
                approve.disabled = true;
                reject.disabled = true;
                try {
                    await updateApplication(item.id, "Aprobada", note.value.trim());
                } catch (error) {
                    notify(friendly(error), true);
                } finally {
                    approve.disabled = false;
                    reject.disabled = false;
                }
            });
            const reject = element("button", "Denegar solicitud", "secondary");
            reject.type = "button";
            reject.addEventListener("click", async () => {
                reject.disabled = true;
                approve.disabled = true;
                try {
                    await updateApplication(item.id, "Rechazada", note.value.trim());
                } catch (error) {
                    notify(friendly(error), true);
                    note.focus();
                } finally {
                    reject.disabled = false;
                    approve.disabled = false;
                }
            });
            actions.append(note, approve, reject);
            row.append(actions);
        }
        list.append(row);
    }
}

async function updateApplication(id, status, note = "") {
    assert(isAdmin(), "Solo el administrador puede resolver solicitudes.");
    const items = readLocalList(APPLICATIONS_KEY);
    const item = items.find(entry => entry.id === id);
    assert(item && item.status === "Pendiente de revisión", "La solicitud ya fue procesada o no existe.");
    if (status === "Rechazada")
        assert(note.trim().length >= 8, "Escribe un motivo claro de al menos 8 caracteres para denegar la solicitud.");

    const previousStatus = item.status;
    try {
        const reviewedAt = new Date().toISOString();
        if (status === "Aprobada" && item.title.includes("Cuenta")) {
            // Crear la cuenta y su movimiento de apertura en una única transacción IndexedDB.
            const created = await transaction(["accounts", "movements"], "readwrite", async tx => {
                const accountsStore = tx.objectStore("accounts");
                const existing = await request(accountsStore.getAll());
                const alreadyCreated = existing.find(account => account.applicationId === item.id);
                if (alreadyCreated)
                    return alreadyCreated;
                let number = "";
                do {
                    number = `30${String(Math.floor(10000000 + Math.random() * 89999999))}`;
                } while (existing.some(account => account.number === number));
                const openingAmount = Math.round(Number(item.data?.openingAmount || 0) * 100);
                const accountType = String(item.data?.accountType || (item.title.includes("monetaria") ? "Monetaria" : "Ahorro"));
                const account = {number, owner: item.username, type: accountType, balance: openingAmount, active: true, openingAmount, applicationId: item.id, createdAt: reviewedAt};
                await request(accountsStore.add(account));
                await request(tx.objectStore("movements").add({account: number, reference: crypto.randomUUID(), date: reviewedAt, type: "Apertura de cuenta", description: `Apertura aprobada por administración · ${accountType}`, delta: openingAmount, balance: openingAmount}));
                return account;
            });
            item.accountNumber = created.number;
            item.product = {type: "account", accountNumber: created.number, accountType: created.type, openingAmount: created.openingAmount};
        }

        item.status = status;
        item.reviewedAt = reviewedAt;
        item.approvedAt = status === "Aprobada" ? reviewedAt : null;
        item.adminNote = note.trim() || (status === "Aprobada" ? (item.title.includes("Cuenta") ? "Tu solicitud de cuenta fue aprobada. La cuenta ya está disponible en Mis cuentas." : "Tu solicitud fue aprobada. Consulta las fechas y detalles en tu panel.") : "");
        if (status === "Aprobada" && item.title.includes("Préstamo")) {
            item.schedule = buildPaymentSchedule(item);
            item.product = {type: "loan", approvedAmount: Number(item.data?.amount || 0), term: Number(item.data?.term || 12), rate: Number(item.data?.rate || 0.12)};
        }
        if (status === "Aprobada" && item.title.includes("Tarjeta")) {
            item.cardLastFour = String(Math.floor(1000 + Math.random() * 9000));
            item.product = {type: item.title.toLowerCase().includes("crédito") ? "credit-card" : "debit-card", issuedDemoAt: item.approvedAt};
        }
        writeLocalList(APPLICATIONS_KEY, items);
        renderAdminApplications();
        notify(`Solicitud ${status.toLowerCase()} correctamente. ${status === "Rechazada" ? "El comentario quedó enviado al panel del cliente." : item.title.includes("Cuenta") ? `Se creó la cuenta ${item.accountNumber} y quedó disponible para el cliente.` : "El producto demo aparecerá en el panel del cliente."}`);
        channel?.postMessage("updated");
    } catch (error) {
        item.status = previousStatus;
        writeLocalList(APPLICATIONS_KEY, items);
        renderAdminApplications();
        throw error;
}
}

async function renderAdminAccounts() {
    const list = $("#adminAccountsList");
    if (!list || !isAdmin())
        return;
    const search = String($("#adminAccountSearch")?.value || "").trim().toLowerCase();
    const result = await transaction(["users", "accounts"], "readonly", async tx => ({
            users: await request(tx.objectStore("users").getAll()),
            accounts: await request(tx.objectStore("accounts").getAll())
        }));
    const users = new Map(result.users.map(user => [user.username, user]));
    const clientAccounts = result.accounts.filter(account => account.owner !== "admin");
    const clientOwners = new Set(clientAccounts.map(account => account.owner));
    const customerCount = $("#adminCustomerCount");
    if (customerCount)
        customerCount.textContent = clientOwners.size;
    const totalAccounts = $("#adminTotalAccounts");
    if (totalAccounts)
        totalAccounts.textContent = clientAccounts.length;
    const totalBalance = $("#adminTotalBalance");
    if (totalBalance)
        totalBalance.textContent = money(clientAccounts.reduce((sum, account) => sum + Number(account.balance || 0), 0));
    const rows = clientAccounts.map(account => ({account, user: users.get(account.owner)})).filter(({account, user}) => {
        const haystack = `${account.number} ${account.owner} ${account.type} ${user?.firstName || ""} ${user?.lastName || ""} ${user?.email || ""}`.toLowerCase();
        return haystack.includes(search);
    });
    const count = $("#adminAccountCount");
    if (count)
        count.textContent = `${rows.length} CUENTA${rows.length === 1 ? "" : "S"}`;
    list.replaceChildren();
    if (!rows.length) {
        list.append(element("div", "No se encontraron cuentas de clientes con ese criterio.", "application-empty"));
        return;
    }
    rows.forEach(({account, user}) => {
        const card = element("article", undefined, "admin-account-record");
        const head = element("div", undefined, "admin-account-head");
        const owner = element("div", undefined, "admin-account-owner");
        owner.append(element("span", "◎", "admin-account-avatar"), element("div"));
        const ownerCopy = owner.lastChild;
        ownerCopy.append(element("strong", `${user?.firstName || account.owner} ${user?.lastName || ""}`.trim()), element("small", `@${account.owner} · ${user?.email || "Sin correo"}`));
        head.append(owner, element("span", account.active ? "● ACTIVA" : "○ INACTIVA", `admin-account-state ${account.active ? "active" : "inactive"}`));
        const form = element("form", undefined, "admin-account-edit-form");
        const numberField = element("label", "Número de cuenta");
        const numberInput = element("input");
        numberInput.value = account.number;
        numberInput.readOnly = true;
        numberField.append(numberInput);
        const typeField = element("label", "Tipo de cuenta");
        const typeSelect = element("select");
        ["Monetaria", "Ahorro", "Nómina", "Estudiantil"].forEach(type => typeSelect.add(new Option(type, type)));
        typeSelect.value = account.type;
        typeField.append(typeSelect);
        const openingField = element("label", "Monto de apertura (Q)");
        const openingInput = element("input");
        openingInput.type = "number";
        openingInput.min = "0";
        openingInput.max = "999999999";
        openingInput.step = "0.01";
        openingInput.value = (Number(account.openingAmount ?? account.balance ?? 0) / 100).toFixed(2);
        openingInput.required = true;
        openingField.append(openingInput);
        const balanceField = element("label", "Saldo actual (Q)");
        const balanceInput = element("input");
        balanceInput.type = "number";
        balanceInput.min = "0";
        balanceInput.max = "999999999";
        balanceInput.step = "0.01";
        balanceInput.value = (Number(account.balance || 0) / 100).toFixed(2);
        balanceInput.required = true;
        balanceField.append(balanceInput);
        const stateField = element("label", "Estado");
        const stateSelect = element("select");
        stateSelect.add(new Option("Activa", "true"));
        stateSelect.add(new Option("Inactiva", "false"));
        stateSelect.value = String(account.active !== false);
        stateField.append(stateSelect);
        const actions = element("div", undefined, "admin-account-actions");
        const save = element("button", "Guardar cambios", "button");
        save.type = "submit";
        const remove = element("button", "Eliminar cuenta", "secondary danger-button");
        remove.type = "button";
        form.append(numberField, typeField, openingField, balanceField, stateField, actions);
        actions.append(save, remove);
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (!isAdmin())
                return;
            const value = Number(balanceInput.value);
            const openingValue = Number(openingInput.value);
            if (!Number.isFinite(value) || value < 0 || value > 999999999 || !Number.isFinite(openingValue) || openingValue < 0 || openingValue > 999999999) {
                notify("Ingresa montos válidos entre Q0 y Q999,999,999.", true);
                return;
            }
            const newBalance = Math.round(value * 100);
            const newOpeningAmount = Math.round(openingValue * 100);
            try {
                await transaction(["accounts", "movements"], "readwrite", async tx => {
                    const store = tx.objectStore("accounts");
                    const latest = await request(store.get(account.number));
                    assert(latest, "La cuenta ya no existe.");
                    const oldBalance = Number(latest.balance || 0);
                    latest.balance = newBalance;
                    latest.type = typeSelect.value;
                    latest.active = stateSelect.value === "true";
                    latest.openingAmount = newOpeningAmount;
                    await request(store.put(latest));
                    if (oldBalance !== newBalance)
                        await request(tx.objectStore("movements").add({account: latest.number, reference: crypto.randomUUID(), date: new Date().toISOString(), type: "Ajuste administrativo", description: `Ajuste de saldo por administrador: ${money(oldBalance)} → ${money(newBalance)}`, delta: newBalance - oldBalance, balance: newBalance}));
                });
                notify("Cuenta actualizada. El ajuste quedó reflejado en los movimientos de demostración.");
                await renderAdminAccounts();
            } catch (error) {
                notify(friendly(error), true);
            }
        });
        remove.addEventListener("click", async () => {
            if (!isAdmin() || !confirm(`¿Eliminar la cuenta ${account.number} de @${account.owner}? Esta acción no se puede deshacer en la demo.`))
                return;
            try {
                await transaction(["accounts", "movements"], "readwrite", async tx => {
                    const accountStore = tx.objectStore("accounts");
                    const latest = await request(accountStore.get(account.number));
                    assert(latest, "La cuenta ya fue eliminada.");
                    const movements = await request(tx.objectStore("movements").index("account").getAll(account.number));
                    for (const movement of movements)
                        await request(tx.objectStore("movements").delete(movement.id));
                    await request(accountStore.delete(account.number));
                });
                notify(`Cuenta ${account.number} eliminada de la demo.`);
                await renderAdminAccounts();
            } catch (error) {
                notify(friendly(error), true);
            }
        });
        card.append(head, element("div", `Cuenta ${account.number} · Saldo actual ${money(account.balance)} · Apertura ${money(account.openingAmount ?? account.balance)}`, "admin-account-balance"), form);
        list.append(card);
    });
}

function bindForm(selector, handler) {
    const form = $(selector);
    let busy = false;

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (busy || !form.reportValidity()) {
            return;
        }

        busy = true;

        const button = form.querySelector('button[type="submit"], button:not([type]), input[type="submit"]');
        if (!button) {
            busy = false;
            form.querySelector(".form-error").textContent = "El formulario no tiene un botón de envío.";
            return;
        }
        const label = button.textContent;

        button.disabled = true;
        button.textContent = "Procesando…";

        form.setAttribute("aria-busy", "true");
        form.querySelector(".form-error").textContent = "";

        try {
            await handler(form);
        } catch (error) {
            form.querySelector(".form-error").textContent = friendly(error);
        } finally {
            busy = false;
            button.disabled = false;
            button.textContent = label;
            form.removeAttribute("aria-busy");
        }
    });
}

// ======================================================
// INICIALIZACIÓN
// ======================================================

async function start() {
    assert(
            window.isSecureContext && window.crypto?.subtle,
            "Abre el proyecto con el servidor local de NetBeans " +
            "(localhost) o mediante HTTPS."
            );

    assert(
            window.indexedDB,
            "Este navegador no permite IndexedDB."
            );

    db = await openDatabase();
    await seed();

    // Recuperar una sesión existente en esta pestaña.
    try {
        const saved = JSON.parse(
                sessionStorage.getItem(SESSION_KEY)
                );

        if (
                saved &&
                typeof saved.user === "string" &&
                Number.isFinite(saved.at) &&
                saved.at <= Date.now() &&
                Date.now() - saved.at < IDLE_LIMIT
                ) {
            currentUser = await getUser(saved.user);

            if (currentUser) {
                session = saved;
            }
        }
    } catch (_) {
        sessionStorage.removeItem(SESSION_KEY);
    }

    initExtraForms();
    bindForm("#registerForm", async form => {
        const {user, number} = await register(
                Object.fromEntries(new FormData(form))
                );

        facts($("#registrationSummary"), [
            ["Cliente", `${user.firstName} ${user.lastName}`],
            ["DPI ficticio", user.dpi],
            ["Correo", user.email],
            ["Teléfono", user.phone],
            ["Dirección", user.address],
            ["Usuario", user.username],
            ["Cuenta", number],
            ["Saldo inicial", money(100000)]
        ]);

        form.reset();

        $("#loginForm").elements.username.value = user.username;
        location.hash = "resumen";

        notify("Registro completado. Ya puedes iniciar sesión.");
    });

    bindForm("#loginForm", async form => {
        const data = Object.fromEntries(new FormData(form));

        const user = await getUser(
                data.username.trim().toLowerCase()
                );

        const credentials = await passwordHash(
                data.password,
                user?.salt
                );

        assert(
                user && credentials.hash === user.hash,
                "Usuario o contraseña incorrectos."
                );

        const newSession = {
            user: user.username,
            at: Date.now()
        };

        sessionStorage.setItem(
                SESSION_KEY,
                JSON.stringify(newSession)
                );

        currentUser = user;
        session = newSession;
        renderRecipients();
        updateTransferHint();
        updateTransferPreview();

        form.reset();
        $("#filterForm").reset();
        $("#registrationSummary").replaceChildren();

        notify("");
        location.hash = "panel";
    });

    bindForm(
            "#transferForm",
            form => submitOperation(form, "Transferencia")
    );

    bindForm(
            "#paymentForm",
            form => submitOperation(form, "Pago")
    );

    bindForm("#tuitionForm", async form => {
        const data = Object.fromEntries(new FormData(form));
        const conceptInput = document.createElement("input");
        conceptInput.type = "hidden";
        conceptInput.name = "concept";
        conceptInput.value = `${data.school.trim()} · ${data.schoolFee}`;
        form.append(conceptInput);
        try {
            await submitOperation(form, "Pago");
        } finally {
            conceptInput.remove();
        }
    });

    bindForm("#debitRequestForm", async form => {
        const data = Object.fromEntries(new FormData(form));
        recordApplication("Tarjeta de débito", `Titular: ${data.holder.trim()} · Estilo: ${data.style}`, "💳", {holder: data.holder.trim(), style: data.style});
        form.reset();
        notify("Solicitud de tarjeta de débito registrada en esta demostración.");
    });
    bindForm("#creditRequestForm", async form => {
        const data = Object.fromEntries(new FormData(form));
        recordApplication("Tarjeta de crédito", `Titular: ${data.holder.trim()} · Límite ilustrativo: ${money(Number(data.limit) * 100)}`, "✦", {holder: data.holder.trim(), limit: Number(data.limit)});
        form.reset();
        notify("Solicitud de tarjeta de crédito registrada como simulación.");
    });
    bindForm("#loanRequestForm", async form => {
        const data = Object.fromEntries(new FormData(form));
        recordApplication("Préstamo personal", `${money(Number(data.amount) * 100)} · Motivo: ${data.purpose}`, "🏡", {amount: Number(data.amount), purpose: data.purpose, term: Number($("#loanTerm")?.value || 12), rate: Number($("#loanRate")?.value || 0.12)});
        form.reset();
        notify("Solicitud de préstamo guardada solo como ejemplo de interfaz.");
    });
    bindForm("#accountRequestForm", async form => {
        const data = Object.fromEntries(new FormData(form));
        const openingAmount = Number(data.openingAmount);
        assert(Number.isFinite(openingAmount) && openingAmount >= 0 && openingAmount <= 50000, "El monto de apertura debe estar entre Q0 y Q50,000.");
        const pending = readLocalList(APPLICATIONS_KEY).some(item => item.username === currentUser.username && item.title.includes("Cuenta") && item.data?.accountType === data.accountType && item.status === "Pendiente de revisión");
        assert(!pending, `Ya tienes una solicitud pendiente para una cuenta ${data.accountType.toLowerCase()}. Espera la respuesta del administrador.`);
        recordApplication(`Cuenta ${data.accountType.toLowerCase()}`, `Apertura solicitada: ${money(Math.round(openingAmount * 100))} · Uso: ${data.purpose}`, "🏦", {accountType: data.accountType, openingAmount, purpose: data.purpose});
        form.reset();
        notify("Solicitud de cuenta registrada. Cuando el administrador la apruebe, aparecerá en Mis cuentas.");
    });

    bindForm("#filterForm", showHistory);

    $("#logout").addEventListener("click", () => logout());

    const transferForm = $("#transferForm");
    const recipientSelect = $("#savedRecipient");
    const bankSelect = $("#transferBank");
    function renderRecipients() {
        if (!recipientSelect || !currentUser)
            return;
        const old = recipientSelect.value;
        recipientSelect.replaceChildren(new Option("Elegir destinatario guardado…", ""));
        readLocalList(RECIPIENTS_KEY).filter(item => item.owner === currentUser.username).forEach(item => {
            recipientSelect.add(new Option(`${item.name} · ${item.bank} · ${item.account}`, item.id));
        });
        if ([...recipientSelect.options].some(option => option.value === old))
            recipientSelect.value = old;
    }
    renderRecipients();
    recipientSelect?.addEventListener("change", () => {
        const item = readLocalList(RECIPIENTS_KEY).find(entry => entry.id === recipientSelect.value && entry.owner === currentUser?.username);
        if (!item || !transferForm)
            return;
        transferForm.elements.destination.value = item.account;
        transferForm.elements.bank.value = item.bank;
        $("#recipientName").value = item.name;
        updateTransferHint();
    });
    function updateTransferHint() {
        if (!bankSelect)
            return;
        $("#transferHint").textContent = bankSelect.value === "Banco Aurora"
                ? "Las transferencias internas requieren una cuenta Aurora existente. Prueba con 2002002001 para enviar al usuario Demo."
                : "Transferencia interbancaria ficticia: se registra el débito y la boleta, pero no se acredita ninguna cuenta externa ni se envía dinero real.";
    }
    bankSelect?.addEventListener("change", updateTransferHint);
    bankSelect?.addEventListener("change", updateTransferPreview);
    $("#saveRecipient")?.addEventListener("click", () => {
        try {
            requireSession();
            const name = $("#recipientName").value.trim();
            const account = transferForm.elements.destination.value.trim();
            const bank = transferForm.elements.bank.value;
            assert(/^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,59}$/u.test(name), "El nombre debe tener de 2 a 60 caracteres válidos.");
            assert(/^\d{10}$/.test(account), "Ingresa una cuenta de destino de 10 dígitos.");
            const recipients = readLocalList(RECIPIENTS_KEY);
            if (recipients.some(item => item.owner === currentUser.username && item.account === account && item.bank === bank))
                throw new Error("Ese destinatario ya está guardado.");
            const item = {id: crypto.randomUUID(), owner: currentUser.username, name, account, bank};
            recipients.unshift(item);
            writeLocalList(RECIPIENTS_KEY, recipients);
            renderRecipients();
            recipientSelect.value = item.id;
            notify("Destinatario guardado para futuras transferencias.");
        } catch (error) {
            notify(friendly(error), true);
        }
    });
    // Panel de transferencias: resumen, destinatarios, favoritos y borradores programados.
    const transferPreview = () => updateTransferPreview();
    ["input", "change"].forEach(eventName => transferForm?.addEventListener(eventName, transferPreview));
    function recipientItems() {
        return readLocalList(RECIPIENTS_KEY).filter(x => x.owner === currentUser?.username);
    }
    function drawRecipientManager() {
        const box = $("#recipientManager");
        if (!box)
            return;
        box.replaceChildren();
        const query = ($("#recipientSearch")?.value || "").toLowerCase();
        recipientItems().filter(x => `${x.name} ${x.bank} ${x.account}`.toLowerCase().includes(query)).sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite))).forEach(item => {
            const line = element("div", undefined, "recipient-entry");
            const info = element("span", `${item.favorite ? "★ " : ""}${item.name} · ${item.bank} · ${item.account}`);
            const choose = element("button", "Usar", "secondary small");
            choose.type = "button";
            choose.onclick = () => {
                transferForm.elements.bank.value = item.bank;
                transferForm.elements.destination.value = item.account;
                $("#recipientName").value = item.name;
                updateTransferHint();
                updateTransferPreview();
            };
            const fav = element("button", item.favorite ? "★" : "☆", "secondary small");
            fav.type = "button";
            fav.title = "Favorito";
            fav.onclick = () => {
                const all = readLocalList(RECIPIENTS_KEY);
                const found = all.find(x => x.id === item.id && x.owner === currentUser?.username);
                if (found) {
                    found.favorite = !found.favorite;
                    writeLocalList(RECIPIENTS_KEY, all);
                    drawRecipientManager();
                }
            };
            const edit = element("button", "Editar", "secondary small");
            edit.type = "button";
            edit.onclick = () => {
                const name = prompt("Nuevo nombre del destinatario", item.name);
                if (name === null)
                    return;
                const clean = name.trim();
                if (!/^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,59}$/u.test(clean)) {
                    notify("Nombre inválido (2 a 60 caracteres).", true);
                    return;
                }
                const all = readLocalList(RECIPIENTS_KEY);
                const found = all.find(x => x.id === item.id && x.owner === currentUser?.username);
                if (found) {
                    found.name = clean;
                    writeLocalList(RECIPIENTS_KEY, all);
                    renderRecipients();
                    drawRecipientManager();
                }
            };
            const del = element("button", "Eliminar", "secondary small");
            del.type = "button";
            del.onclick = () => {
                if (!confirm("¿Eliminar este destinatario guardado?"))
                    return;
                writeLocalList(RECIPIENTS_KEY, readLocalList(RECIPIENTS_KEY).filter(x => !(x.id === item.id && x.owner === currentUser?.username)));
                renderRecipients();
                drawRecipientManager();
            };
            line.append(info, choose, fav, edit, del);
            box.append(line);
        });
        if (!box.children.length)
            box.append(element("p", "No hay destinatarios que coincidan.", "hint"));
    }
    $("#recipientSearch")?.addEventListener("input", drawRecipientManager);
    $("#manageRecipients")?.addEventListener("click", () => {
        const panel = $("#recipientPanel");
        panel.hidden = !panel.hidden;
        if (!panel.hidden)
            drawRecipientManager();
    });
    $("#saveRecipient")?.addEventListener("click", () => setTimeout(drawRecipientManager, 0));
    function draftItems() {
        return readLocalList(TRANSFER_DRAFTS_KEY).filter(x => x.owner === currentUser?.username);
    }
    function renderDrafts() {
        const box = $("#transferDrafts");
        if (!box)
            return;
        box.replaceChildren();
        draftItems().forEach(item => {
            const line = element("div", undefined, "recipient-entry");
            line.append(element("span", `${item.date} · ${item.bank} · ${item.destination} · ${item.amount} Q · Pendiente demo`));
            const use = element("button", "Cargar para revisar", "secondary small");
            use.type = "button";
            use.onclick = () => {
                Object.entries(item).forEach(([key, value]) => {
                    const control = transferForm.elements[key];
                    if (control)
                        control.value = value;
                });
                updateTransferPreview();
                notify("Borrador cargado. Revisa y confirma manualmente; no se debita automáticamente.");
            };
            const del = element("button", "Cancelar", "secondary small");
            del.type = "button";
            del.onclick = () => {
                writeLocalList(TRANSFER_DRAFTS_KEY, readLocalList(TRANSFER_DRAFTS_KEY).filter(x => x.id !== item.id || x.owner !== currentUser?.username));
                renderDrafts();
            };
            line.append(use, del);
            box.append(line);
        });
        if (!box.children.length)
            box.append(element("p", "No hay transferencias programadas pendientes.", "hint"));
    }
    $("#scheduleTransfer")?.addEventListener("click", () => {
        try {
            requireSession();
            const data = Object.fromEntries(new FormData(transferForm));
            assert(/^\d{10}$/.test(data.destination) && data.destination !== data.source, "Verifica la cuenta destino.");
            assert(cents(data.amount) <= TRANSFER_LIMIT_CENTS, "Monto superior al límite demo.");
            assert(data.scheduleDate && data.scheduleDate > day(), "Selecciona una fecha futura.");
            const drafts = readLocalList(TRANSFER_DRAFTS_KEY);
            drafts.push({id: crypto.randomUUID(), owner: currentUser.username, date: data.scheduleDate, source: data.source, bank: data.bank, destination: data.destination, recipientName: data.recipientName, amount: data.amount, concept: data.concept});
            writeLocalList(TRANSFER_DRAFTS_KEY, drafts);
            renderDrafts();
            notify("Transferencia programada como borrador. No se ejecutará automáticamente.");
        } catch (e) {
            notify(friendly(e), true);
        }
    });
    $("#transferHistoryButton")?.addEventListener("click", async() => {
        try {
            requireSession();
            const rows = await transaction(["operations"], "readonly", tx => request(tx.objectStore("operations").getAll()));
            const filtered = rows.filter(x => x.username === currentUser.username && x.type === "Transferencia").sort((a, b) => b.date.localeCompare(a.date));
            const box = $("#transferHistory");
            box.replaceChildren();
            filtered.slice(0, 40).forEach(item => {
                const line = element("div", undefined, "recipient-entry");
                line.append(element("span", `${dateTime(item.date)} · ${item.bank} · ${item.destination} · ${money(item.amount)}`));
                const repeat = element("button", "Repetir", "secondary small");
                repeat.type = "button";
                repeat.onclick = () => {
                    for (const key of ["source", "bank", "destination", "recipientName", "concept"])
                        if (transferForm.elements[key])
                            transferForm.elements[key].value = item[key] || ""; transferForm.elements.amount.value = (item.amount / 100).toFixed(2);
                    updateTransferPreview();
                    notify("Datos cargados; confirma nuevamente para registrar otra operación.");
                };
                const receiptButton = element("button", "Boleta", "secondary small");
                receiptButton.type = "button";
                receiptButton.onclick = () => printDocument("Boleta de transferencia", receiptPairs(item));
                line.append(repeat, receiptButton);
                box.append(line);
            });
            if (!filtered.length)
                box.append(element("p", "Todavía no hay transferencias.", "hint"));
        } catch (e) {
            notify(friendly(e), true);
        }
    });
    // Actualizar al cambiar de cuenta, iniciar sesión o volver a esta sección.
    document.addEventListener("click", event => {
        if (event.target.closest('a[href="#transferencias"]'))
            setTimeout(() => {
                updateTransferPreview();
                renderDrafts();
                drawRecipientManager();
            }, 200);
    });
    renderDrafts();
    $$("[data-service]").forEach(button => button.addEventListener("click", () => {
            const service = $("#paymentForm [name='service']");
            if (service)
                service.value = button.dataset.service;
            $$("[data-service]").forEach(item => item.classList.toggle("is-selected", item === button));
            $("#paymentForm [name='invoice']")?.focus();
            notify(`${button.dataset.service}: completa la factura y el monto para continuar.`);
        }));
    $("#refreshApplications")?.addEventListener("click", () => {
        renderAdminApplications();
        renderAdminAccounts();
    });
    $("#refreshAdminAccounts")?.addEventListener("click", renderAdminAccounts);
    $("#adminAccountSearch")?.addEventListener("input", () => renderAdminAccounts().catch(error => notify(friendly(error), true)));

    $("#closeReceipt").addEventListener(
            "click",
            () => $("#receiptDialog").close()
    );

    $("#printReceipt").addEventListener("click", () => {
        try {
            requireSession();

            assert(
                    receipt,
                    "No hay un comprobante disponible."
                    );

            $("#receiptDialog").close();

            printDocument(
                    "Comprobante de operación",
                    receiptPairs(receipt)
                    );
        } catch (error) {
            notify(friendly(error), true);
        }
    });

    $("#statementButton").addEventListener("click", async () => {
        $("#filterForm .form-error").textContent = "";

        try {
            await printStatement();
        } catch (error) {
            $("#filterForm .form-error").textContent = friendly(error);
        }
    });

    $$("[data-toggle]").forEach(button => {
        button.addEventListener("click", () => {
            const input = document.getElementById(
                    button.dataset.toggle
                    );

            const show = input.type === "password";

            input.type = show ? "text" : "password";

            button.textContent = show
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña";

            button.setAttribute("aria-pressed", String(show));
        });
    });

    window.addEventListener("hashchange", () => {
        route().catch(error => notify(friendly(error), true));
    });
    window.addEventListener("storage", event => {
        if (event.key === APPLICATIONS_KEY) {
            if (isAdmin() && location.hash === "#administracion") {
                renderAdminApplications();
                renderAdminAccounts();
            }
            if (currentUser && !isAdmin())
                renderCustomerNotifications();
            if (currentUser && ["#solicitudes", "#tarjetas", "#prestamos"].includes(location.hash))
                renderUserApplications();
        }
        if (event.key === RECIPIENTS_KEY && currentUser)
            renderRecipients();
    });

    document.addEventListener("pointerdown", activity);
    document.addEventListener("keydown", activity);

    setInterval(() => {
        if (!session) {
            return;
        }

        const remaining = IDLE_LIMIT - (Date.now() - session.at);

        if (remaining <= 0) {
            logout("Tu sesión terminó por inactividad.");
        } else {
            $("#sessionWarning").hidden = remaining > 60000;
        }
    }, 5000);

    // Actualiza los saldos si otra pestaña realiza una operación.
    if ("BroadcastChannel" in window) {
        channel = new BroadcastChannel("aurora-updates");

        channel.onmessage = async () => {
            if (!currentUser) {
                return;
            }

            try {
                await refresh();

                if (location.hash === "#movimientos") {
                    await showHistory();
                }
            } catch (error) {
                notify(friendly(error), true);
            }
        };
    }

    notify("");
    await route();
}

start().catch(error => {
    notify(`No se pudo iniciar: ${friendly(error)}`, true);
});

// Interacciones de la banca privada: tarjetas, préstamos y solicitudes simuladas.
document.addEventListener("DOMContentLoaded", () => {
    const balance = document.getElementById("totalBalance");
    const balanceToggle = document.getElementById("toggleBalance");
    balanceToggle?.addEventListener("click", () => {
        if (!balance)
            return;
        balanceHidden = !balanceHidden;
        balance.dataset.realValue ??= balance.textContent;
        balance.textContent = balanceHidden ? "Q ••••••" : balance.dataset.realValue;
        balanceToggle.textContent = balanceHidden ? "◎" : "◉";
        balanceToggle.setAttribute("aria-pressed", String(balanceHidden));
        balanceToggle.setAttribute("aria-label", balanceHidden ? "Mostrar saldo" : "Ocultar saldo");
    });
    document.querySelectorAll("[data-reveal]").forEach(button => {
        button.addEventListener("click", () => {
            const type = button.dataset.reveal;
            const number = document.querySelector(`[data-card-number="${type}"]`);
            if (!number)
                return;
            demoCardVisibility[type] = !demoCardVisibility[type];
            number.textContent = demoCardVisibility[type]
                    ? (type === "debit" ? "4532  ••••  ••••  2048" : "5218  ••••  ••••  7316")
                    : (type === "debit" ? "••••  ••••  ••••  2048" : "••••  ••••  ••••  7316");
            button.textContent = demoCardVisibility[type] ? "Ocultar número demo" : "Mostrar número demo";
        });
    });
    const amount = document.getElementById("loanAmount");
    const term = document.getElementById("loanTerm");
    const rate = document.getElementById("loanRate");
    const amountLabel = document.getElementById("loanAmountLabel");
    const monthly = document.getElementById("loanMonthly");
    const principalLabel = document.getElementById("loanPrincipal");
    const interestLabel = document.getElementById("loanInterest");
    const gtq = value => new Intl.NumberFormat("es-GT", {style: "currency", currency: "GTQ", maximumFractionDigits: 2}).format(value);
    const updateLoan = () => {
        if (!amount || !term || !rate || !monthly)
            return;
        const principal = Number(amount.value);
        const months = Number(term.value);
        const monthlyRate = Number(rate.value) / 12;
        const payment = monthlyRate === 0 ? principal / months : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
        const interest = Math.max(0, payment * months - principal);
        if (amountLabel)
            amountLabel.textContent = gtq(principal).replace("GTQ", "Q");
        monthly.textContent = gtq(payment).replace("GTQ", "Q");
        if (principalLabel)
            principalLabel.textContent = gtq(principal).replace("GTQ", "Q");
        if (interestLabel)
            interestLabel.textContent = gtq(interest).replace("GTQ", "Q");
    };
    [amount, term, rate].forEach(input => input?.addEventListener("input", updateLoan));
    updateLoan();
    const helpDialog = document.getElementById("helpDialog");
    const openHelp = () => {
        if (helpDialog?.showModal)
            helpDialog.showModal();
    };
    document.getElementById("sidebarHelp")?.addEventListener("click", openHelp);
    document.getElementById("quickHelp")?.addEventListener("click", openHelp);
});

// Microinteracciones visuales de la página pública (independientes de las operaciones bancarias).
document.addEventListener("DOMContentLoaded", () => {
    const track = document.getElementById("showcaseTrack");
    const dots = Array.from(document.querySelectorAll(".carousel-dot"));
    const prev = document.getElementById("showcasePrev");
    const next = document.getElementById("showcaseNext");
    let slideIndex = 0;
    const showSlide = (index) => {
        if (!track || !dots.length)
            return;
        slideIndex = (index + dots.length) % dots.length;
        track.style.transform = `translateX(-${slideIndex * 100}%)`;
        dots.forEach((dot, i) => {
            dot.classList.toggle("active", i === slideIndex);
            if (i === slideIndex)
                dot.setAttribute("aria-current", "true");
            else
                dot.removeAttribute("aria-current");
        });
    };
    prev?.addEventListener("click", () => showSlide(slideIndex - 1));
    next?.addEventListener("click", () => showSlide(slideIndex + 1));
    dots.forEach((dot) => dot.addEventListener("click", () => showSlide(Number(dot.dataset.slide))));

    const navToggle = document.getElementById("navToggle");
    const nav = document.getElementById("mainNav");
    navToggle?.addEventListener("click", () => {
        const opened = nav?.classList.toggle("open") ?? false;
        navToggle.setAttribute("aria-expanded", String(opened));
        navToggle.setAttribute("aria-label", opened ? "Cerrar menú" : "Abrir menú");
    });
    nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
            nav.classList.remove("open");
            navToggle?.setAttribute("aria-expanded", "false");
            navToggle?.setAttribute("aria-label", "Abrir menú");
        }));
});


// Interacciones adicionales de la experiencia Aurora 2.0.
document.addEventListener("DOMContentLoaded", () => {
    const body = document.body;
    const themeToggle = document.getElementById("themeToggle");
    themeToggle?.addEventListener("click", () => {
        const enabled = body.classList.toggle("aurora-night");
        themeToggle.setAttribute("aria-pressed", String(enabled));
        themeToggle.textContent = enabled ? "☀" : "☾";
        themeToggle.title = enabled ? "Cambiar a modo claro" : "Cambiar a modo nocturno";
    });
    const helpDialog = document.getElementById("helpDialog");
    const openHelp = () => {
        if (helpDialog?.showModal)
            helpDialog.showModal();
    };
    const closeHelp = () => helpDialog?.close();
    document.getElementById("openHelp")?.addEventListener("click", openHelp);
    document.getElementById("floatingHelp")?.addEventListener("click", openHelp);
    document.getElementById("closeHelp")?.addEventListener("click", closeHelp);
    document.getElementById("closeHelpBottom")?.addEventListener("click", closeHelp);
    document.getElementById("helpLoginLink")?.addEventListener("click", closeHelp);
    helpDialog?.addEventListener("click", (event) => {
        if (event.target === helpDialog)
            closeHelp();
    });

    const income = document.getElementById("budgetIncome"), expenses = document.getElementById("budgetExpenses"), savings = document.getElementById("budgetSavings");
    const remaining = document.getElementById("budgetRemaining"), fill = document.getElementById("budgetMeterFill"), feedback = document.getElementById("budgetFeedback");
    const reset = document.getElementById("budgetReset");
    const formatGTQ = (value) => new Intl.NumberFormat("es-GT", {style: "currency", currency: "GTQ"}).format(value);
    const updateBudget = () => {
        if (!income || !expenses || !savings || !remaining || !fill || !feedback)
            return;
        const safeValue = (input) => Math.max(0, Math.min(999999, Number(input.value) || 0));
        const total = safeValue(income), spent = safeValue(expenses), save = safeValue(savings), left = total - spent - save;
        remaining.textContent = formatGTQ(left);
        remaining.style.color = left < 0 ? "#ffb4a9" : "#d6ff85";
        fill.style.width = `${total > 0 ? Math.max(0, Math.min(100, (spent + save) / total * 100)) : (spent + save > 0 ? 100 : 0)}%`;
        fill.style.background = left < 0 ? "linear-gradient(90deg,#ff8f83,#ffd0a5)" : "linear-gradient(90deg,#76e7bb,#d6ff85)";
        if (left < 0)
            feedback.textContent = "Tu plan supera el ingreso simulado. Ajusta gastos o meta de ahorro. 🧩";
        else if (total === 0)
            feedback.textContent = "Añade un ingreso simulado para empezar a planificar. 🌱";
        else if (left === 0)
            feedback.textContent = "Todo está asignado. Revisa si quieres dejar un margen para imprevistos. ✨";
        else
            feedback.textContent = "¡Tu plan deja dinero disponible! Puedes ajustar los valores y probar otras opciones. 🎉";
    };
    [income, expenses, savings].forEach((input) => input?.addEventListener("input", updateBudget));
    reset?.addEventListener("click", () => {
        if (!income || !expenses || !savings)
            return;
        income.value = "5000";
        expenses.value = "3200";
        savings.value = "500";
        updateBudget();
    });
    updateBudget();
    document.getElementById("backToTop")?.addEventListener("click", () => window.scrollTo({top: 0, behavior: "smooth"}));
    const nav = document.getElementById("mainNav");
    nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
            nav.classList.remove("open");
            document.getElementById("navToggle")?.setAttribute("aria-expanded", "false");
        }));
});


// EXTENSIONES AURORA PRO: datos locales de demostración, separados por usuario.
const EXTRA_PREFIX = "aurora-pro-v1:";
function extraRead(kind, scope = requireSession()) {
    try {
        const v = JSON.parse(localStorage.getItem(EXTRA_PREFIX + kind + ":" + scope) || "[]");
        return Array.isArray(v) ? v : [];
    } catch {
        return [];
}
}
function extraWrite(kind, rows, scope = requireSession()) {
    localStorage.setItem(EXTRA_PREFIX + kind + ":" + scope, JSON.stringify(rows));
}
function extraAdd(kind, item, scope = requireSession()) {
    const rows = extraRead(kind, scope);
    rows.unshift({id: crypto.randomUUID(), date: new Date().toISOString(), ...item});
    extraWrite(kind, rows, scope);
}
function extraNode(tag, txt, cls) {
    return element(tag, txt, cls);
}
function extraCard(title, description) {
    const card = extraNode("article", undefined, "card");
    card.append(extraNode("h3", title), extraNode("p", description, "muted"));
    return card;
}
function extraDownload(filename, content, type) {
    const blob = new Blob([content], {type});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
let extraReportRows = [];
async function renderExtra(page) {
    if (!currentUser)
        return;
    if (page === "perfil") {
        const f = $("#profileForm");
        for (const name of ["firstName", "lastName", "email", "phone", "address"])
            f.elements[name].value = currentUser[name] || ""; }
    if (page === "metas")
        renderGoals();
    if (page === "soporte")
        renderTickets();
    if (page === "tarjetas")
        renderCardSettings();
    if (page === "panel")
        renderOperationNotices();
    if (page === "reportes")
        await renderReports();
    if (page === "administracion" && isAdmin())
        await renderAdminExtras();
}
function renderGoals() {
    const out = $("#goalsList");
    out.replaceChildren();
    for (const g of extraRead("goals")) {
        const card = extraCard(g.name, `${Number(g.saved).toFixed(2)} / Q ${Number(g.target).toFixed(2)}`); const progress = extraNode("progress");
        progress.max = Number(g.target);
        progress.value = Math.min(Number(g.saved), Number(g.target));
        progress.setAttribute("aria-label", "Progreso de ahorro");
        const form = extraNode("form");
        form.className = "goal-add-form";
        form.innerHTML = '<label>Agregar ahorro ficticio (Q)<input type="number" min="0.01" max="999999" step="0.01" required></label><button>Agregar</button>';
        form.addEventListener("submit", e => {
            e.preventDefault();
            const n = Number(form.querySelector("input").value);
            if (!Number.isFinite(n) || n <= 0 || n > 999999)
                return;
            const rows = extraRead("goals");
            const item = rows.find(x => x.id === g.id);
            if (!item)
                return;
            item.saved = Math.min(item.target, Math.round((Number(item.saved) + n) * 100) / 100);
            extraWrite("goals", rows);
            renderGoals();
        });
        const del = extraNode("button", "Eliminar", "secondary");
        del.type = "button";
        del.addEventListener("click", () => {
            if (!confirm("¿Eliminar esta meta de prueba?"))
                return;
            extraWrite("goals", extraRead("goals").filter(x => x.id !== g.id));
            renderGoals();
        });
        const edit = extraNode("button", "Editar meta", "secondary");
        edit.type = "button";
        edit.addEventListener("click", () => {
            const name = prompt("Nombre de la meta:", g.name);
            if (name === null)
                return;
            const targetText = prompt("Nuevo objetivo (Q):", String(g.target));
            if (targetText === null)
                return;
            const target = Number(targetText);
            if (name.trim().length < 2 || name.trim().length > 60 || !Number.isFinite(target) || target <= 0 || target > 999999 || target < Number(g.saved)) {
                notify("Revisa el nombre y el objetivo (no puede ser menor al ahorro actual).", true);
                return;
            }
            const rows = extraRead("goals");
            const item = rows.find(x => x.id === g.id);
            if (!item)
                return;
            item.name = name.trim();
            item.target = Math.round(target * 100) / 100;
            extraWrite("goals", rows);
            renderGoals();
            notify("Meta actualizada.");
        });
        card.append(progress, form, edit, del);
        out.append(card);
    }
    if (!out.children.length)
        out.append(extraCard("Sin metas todavía", "Crea una meta para comenzar."));
}
function supportCommentForm(ticket, owner, adminMode = false) {
    const form = extraNode("form");
    form.className = "support-comment-form";
    const label = extraNode("label", adminMode ? "Responder al cliente" : "Agregar comentario");
    const area = extraNode("textarea");
    area.required = true;
    area.minLength = 2;
    area.maxLength = 1000;
    area.placeholder = "Escribe tu respuesta o comentario…";
    const send = extraNode("button", "Enviar comentario");
    send.type = "submit";
    label.append(area);
    form.append(label, send);
    form.addEventListener("submit", e => {
        e.preventDefault();
        try {
            requireSession();
            if (adminMode)
                assert(isAdmin(), "Solo administración puede responder por clientes.");
            else
                assert(owner === currentUser.username, "No puedes comentar otro ticket.");
            const message = area.value.trim();
            assert(message.length >= 2 && message.length <= 1000, "El comentario debe tener entre 2 y 1000 caracteres.");
            const rows = extraRead("tickets", owner);
            const item = rows.find(x => x.id === ticket.id);
            assert(item, "No se encontró el ticket.");
            item.comments = Array.isArray(item.comments) ? item.comments : [];
            item.comments.push({id: crypto.randomUUID(), author: adminMode ? "Administración" : owner, message, date: new Date().toISOString()});
            if (!adminMode && item.status === "Resuelto")
                item.status = "Reabierto";
            extraWrite("tickets", rows, owner);
            extraAdd("notices", {message: adminMode ? `Nueva respuesta de soporte: ${item.subject}` : `Comentario enviado en: ${item.subject}`, read: false}, owner);
            if (adminMode)
                renderAdminExtras();
            else
                renderTickets();
            notify("Comentario enviado y guardado correctamente (demo local).");
        } catch (err) {
            notify(friendly(err), true);
        }
    });
    return form;
}
function supportTicketCard(ticket, owner, adminMode = false) {
    const card = extraCard(`${ticket.subject} · ${ticket.status || "Abierto"}`, `${ticket.category} · ${dateTime(ticket.date)} · ${ticket.message}`);
    const thread = extraNode("div", undefined, "support-thread");
    thread.append(extraNode("h4", "Conversación"));
    for (const c of (Array.isArray(ticket.comments) ? ticket.comments : [])) {
        const item = extraNode("div", undefined, "support-comment"); item.append(extraNode("strong", `${c.author} · ${dateTime(c.date)}`), extraNode("p", c.message));
        thread.append(item);
    }
    card.append(thread, supportCommentForm(ticket, owner, adminMode));
    return card;
}
function renderTickets() {
    const out = $("#ticketsList");
    if (!out)
        return;
    out.replaceChildren();
    for (const t of extraRead("tickets")) {
        out.append(supportTicketCard(t, currentUser.username)); }
    if (!out.children.length)
        out.append(extraCard("Sin consultas", "Tus solicitudes de soporte aparecerán aquí."));
}
function renderCardSettings() {
    const out = $("#cardSettings");
    out.replaceChildren();
    const rows = extraRead("cards");
    for (const kind of ["debit", "credit"]) {
        const setting = rows.find(x => x.kind === kind) || {kind, blocked: false, limit: 3000}; const card = extraCard(kind === "debit" ? "Débito demo" : "Crédito demo", setting.blocked ? "Bloqueada (simulación)" : "Activa (simulación)");
        const toggle = extraNode("button", setting.blocked ? "Desbloquear" : "Bloquear", "secondary");
        toggle.type = "button";
        toggle.addEventListener("click", () => {
            const list = extraRead("cards").filter(x => x.kind !== kind);
            list.push({...setting, blocked: !setting.blocked});
            extraWrite("cards", list);
            extraAdd("notices", {message: `Tarjeta ${kind}: estado modificado (demo).`, read: false});
            renderCardSettings();
        });
        const label = extraNode("label", "Límite ilustrativo (Q)");
        const input = extraNode("input");
        input.type = "number";
        input.min = "100";
        input.max = "50000";
        input.step = "100";
        input.value = setting.limit;
        const save = extraNode("button", "Guardar límite", "secondary");
        save.type = "button";
        save.addEventListener("click", () => {
            const n = Number(input.value);
            if (!Number.isFinite(n) || n < 100 || n > 50000) {
                notify("Límite entre Q100 y Q50,000.", true);
                return;
            }
            const list = extraRead("cards").filter(x => x.kind !== kind);
            list.push({...setting, blocked: (extraRead("cards").find(x => x.kind === kind) || setting).blocked, limit: n});
            extraWrite("cards", list);
            renderCardSettings();
            notify("Límite ficticio guardado.");
        });
        label.append(input);
        card.append(toggle, label, save);
        out.append(card);
    }
}
function renderOperationNotices() {
    const out = $("#operationNotices");
    out.replaceChildren();
    const rows = extraRead("notices");
    for (const n of rows.slice(0, 30)) {
        const line = extraNode("p", `${n.read ? "✓" : "●"} ${dateTime(n.date)} · ${n.message}`); out.append(line);
    }
    if (!rows.length)
        out.append(extraNode("p", "Sin notificaciones todavía.", "muted"));
}
function reportFilteredRows() {
    const from = $("#reportFrom")?.value || "";
    const to = $("#reportTo")?.value || "";
    const account = $("#reportAccount")?.value || "";
    const type = $("#reportType")?.value || "all";
    const includeOpening = $("#reportOpening")?.value === "include";
    return extraReportRows.filter(r => {
        if (!includeOpening && r.type === "Apertura")
            return false;
        const d = String(r.date || "").slice(0, 10);
        if (from && d < from || to && d > to || account && r.account !== account)
            return false;
        if (type === "income" && r.delta <= 0 || type === "expense" && r.delta >= 0)
            return false;
        return true;
    });
}
function reportTotals(rows) {
    return {
        incoming: rows.filter(r => r.delta > 0).reduce((s, r) => s + r.delta, 0),
        outgoing: rows.filter(r => r.delta < 0).reduce((s, r) => s - r.delta, 0)
    };
}
function reportColumn(label, value, max, kind) {
    const column = extraNode("div", undefined, "aurora-column " + kind);
    const height = value > 0 ? Math.max(3, Math.round(value / max * 100)) : 0;
    const bar = extraNode("div", undefined, "aurora-column-bar");
    bar.style.height = `${height}%`;
    bar.title = `${label}: ${money(value)}`;
    bar.setAttribute("aria-label", `${label}: ${money(value)}`);
    const valueLabel = extraNode("strong", money(value), "aurora-column-value");
    const caption = extraNode("span", label, "aurora-column-caption");
    column.append(valueLabel, bar, caption);
    return column;
}
function renderReportDonut(incoming, outgoing) {
    const host = $("#reportDonut");
    if (!host)
        return;
    host.replaceChildren();
    const total = incoming + outgoing;
    const percentage = total ? Math.round(incoming / total * 100) : 0;
    const circle = extraNode("div", undefined, "aurora-donut");
    circle.style.setProperty("--portion", `${percentage}%`);
    circle.setAttribute("role", "img");
    circle.setAttribute("aria-label", `Entradas ${percentage} por ciento y salidas ${100 - percentage} por ciento del total de movimientos`);
    const center = extraNode("div", undefined, "aurora-donut-center");
    center.append(extraNode("strong", total ? `${percentage}%` : "—"), extraNode("small", "Entradas"));
    circle.append(center);
    const description = extraNode("div", undefined, "aurora-donut-copy");
    description.append(extraNode("h4", "Distribución de movimientos"), extraNode("p", "Compara qué parte de los movimientos corresponde a entradas y salidas."));
    const legend = extraNode("div", undefined, "aurora-donut-legend");
    for (const [kind, label, value] of [["income", "Entradas", incoming], ["expense", "Salidas", outgoing]]) {
        const line = extraNode("div", undefined, "aurora-donut-line");
        const name = extraNode("span", label);
        const dot = extraNode("i", undefined, "report-dot " + kind);
        name.prepend(dot);
        line.append(name, extraNode("strong", money(value)));
        legend.append(line);
    }
    description.append(legend);
    host.append(circle, description);
}
async function renderReports() {
    const data = await snapshot();
    extraReportRows = data.rows;
    const accountSelect = $("#reportAccount");
    if (accountSelect) {
        const previous = accountSelect.value;
        accountSelect.replaceChildren(new Option("Todas mis cuentas", ""));
        for (const a of data.accounts)
            accountSelect.add(new Option(`${a.type} · ${a.number}`, a.number));
        accountSelect.value = [...accountSelect.options].some(o => o.value === previous) ? previous : "";
    }
    refreshReportView();
}
function refreshReportView() {
    const from = $("#reportFrom")?.value || "";
    const to = $("#reportTo")?.value || "";
    const error = $("#reportFilterError");
    const invalid = !!(from && to && from > to);
    if (error) {
        error.hidden = !invalid;
        error.textContent = invalid ? "La fecha inicial no puede ser posterior a la fecha final. Corrige las fechas." : "";
    }
    const rows = invalid ? [] : reportFilteredRows();
    const {incoming, outgoing} = reportTotals(rows);
    renderReportDonut(incoming, outgoing);
    const summary = $("#reportSummary");
    summary.replaceChildren();
    for (const [name, value] of [
    ["↓ Dinero que entró", money(incoming)],
    ["↑ Dinero que salió", money(outgoing)],
    ["= Resultado de movimientos", money(incoming - outgoing)],
    ["Operaciones realizadas", String(rows.length)]
    ])
        summary.append(extraCard(name, value));
    $("#reportCount").textContent = `${rows.length} movimientos en el período seleccionado`;
    const insight = $("#reportInsight");
    if (insight) {
        insight.replaceChildren();
        const difference = incoming - outgoing;
        const title = !rows.length ? "No encontramos movimientos" : difference > 0 ? "Entró más dinero del que salió" : difference < 0 ? "Salió más dinero del que entró" : "Entró y salió la misma cantidad";
        const explanation = !rows.length
                ? "Cambia las fechas o selecciona «Todo el historial» para ver más resultados."
                : `En esta selección registraste ${money(incoming)} de entradas y ${money(outgoing)} de salidas. La diferencia es ${money(difference)}.`;
        insight.append(extraNode("strong", title), extraNode("p", explanation));
    }
    const months = new Map();
    for (const r of rows) {
        const month = String(r.date || "").slice(0, 7);
        if (!/^\d{4}-\d{2}$/.test(month))
            continue;
        if (!months.has(month))
            months.set(month, {income: 0, expense: 0});
        months.get(month)[r.delta >= 0 ? "income" : "expense"] += Math.abs(r.delta);
    }
    const chart = $("#reportChart");
    chart.replaceChildren();
    const values = [...months].sort((a, b) => a[0].localeCompare(b[0]));
    const max = Math.max(1, ...values.flatMap(([, v]) => [v.income, v.expense]));
    if (values.length) {
        const scroll = extraNode("div", undefined, "aurora-chart-scroll");
        const plot = extraNode("div", undefined, "aurora-chart-plot");
        const grid = extraNode("div", undefined, "aurora-chart-grid");
        for (const percent of [100, 75, 50, 25, 0]) {
            const line = extraNode("div", undefined, "aurora-grid-line");
            line.style.bottom = `${percent}%`;
            line.append(extraNode("span", money(Math.round(max * percent / 100))));
            grid.append(line);
        }
        plot.append(grid);
        for (const [month, totals] of values) {
            const group = extraNode("div", undefined, "aurora-chart-month");
            const yearMonth = new Date(`${month}-02T12:00:00`);
            const title = yearMonth.toLocaleDateString("es-GT", {month: "short", year: "numeric"});
            const bars = extraNode("div", undefined, "aurora-chart-pair");
            bars.append(reportColumn("Entradas", totals.income, max, "income"), reportColumn("Salidas", totals.expense, max, "expense"));
            group.append(bars, extraNode("strong", title, "aurora-chart-month-label"));
            plot.append(group);
        }
        scroll.append(plot);
        chart.append(scroll);
        chart.append(extraNode("p", "Pasa el cursor sobre las barras o tócalas para ver los montos. Si hay muchos meses, desliza el gráfico horizontalmente.", "aurora-chart-tip"));
    } else {
        chart.append(extraNode("p", "No hay movimientos en este período. Prueba otra fecha o cuenta.", "muted"));
    }
    const body = $("#reportDetails");
    body.replaceChildren();
    for (const r of rows.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 100)) {
        const tr = document.createElement("tr");
        const fields = [dateTime(r.date), r.account, r.type || "Movimiento", r.description || "—", r.delta > 0 ? money(r.delta) : "—", r.delta < 0 ? money(-r.delta) : "—"];
        for (const value of fields)
            tr.append(extraNode("td", String(value)));
        body.append(tr);
    }
    if (!rows.length) {
        const tr = document.createElement("tr"), td = extraNode("td", "Sin resultados para los filtros elegidos.");
        td.colSpan = 6;
        tr.append(td);
        body.append(tr);
    }
}
async function renderAdminExtras() {
    requireSession();
    if (!isAdmin())
        return;
    const data = await transaction(["users", "accounts", "movements"], "readonly", async tx => ({users: await request(tx.objectStore("users").getAll()), accounts: await request(tx.objectStore("accounts").getAll()), movements: await request(tx.objectStore("movements").getAll())}));
    const out = $("#adminExtraSummary");
    out.replaceChildren();
    for (const [name, value] of [["Usuarios", data.users.length], ["Cuentas", data.accounts.length], ["Movimientos", data.movements.length]])
        out.append(extraCard(name, String(value))); const tickets = $("#adminTickets");
    tickets.replaceChildren();
    tickets.append(extraNode("h3", "Tickets de soporte"));
    for (const u of data.users) {
        for (const t of extraRead("tickets", u.username)) {
            const card = supportTicketCard(t, u.username, true); card.prepend(extraNode("p", `Cliente: ${u.username}`, "muted"));
            if (t.status !== "Resuelto") {
                const b = extraNode("button", "Marcar resuelto", "secondary");
                b.type = "button";
                b.addEventListener("click", () => {
                    const list = extraRead("tickets", u.username);
                    const item = list.find(x => x.id === t.id);
                    if (item)
                        item.status = "Resuelto";
                    extraWrite("tickets", list, u.username);
                    extraAdd("notices", {message: `Soporte: ${t.subject} resuelto (demo).`, read: false}, u.username);
                    renderAdminExtras();
                });
                card.append(b);
            }
            tickets.append(card);
        }
    }
}
function initExtraForms() {
    bindForm("#profileForm", async form => {
        requireSession();
        const d = Object.fromEntries(new FormData(form));
        const user = {...currentUser, ...d};
        for (const k of ["firstName", "lastName", "email", "phone", "address"])
            user[k] = String(user[k] || "").trim(); user.email = user.email.toLowerCase();
        validateProfileFields(user);
        await transaction(["users"], "readwrite", async tx => {
            const store = tx.objectStore("users");
            const existing = await request(store.index("email").get(user.email));
            assert(!existing || existing.username === user.username, "Ese correo ya pertenece a otro usuario.");
            await request(store.put(user));
        });
        currentUser = user;
        notify("Datos personales actualizados y guardados.");
        await refresh();
    });
    bindForm("#passwordForm", async form => {
        requireSession();
        const d = Object.fromEntries(new FormData(form));
        const old = await passwordHash(d.oldPassword, currentUser.salt);
        assert(old.hash === currentUser.hash, "La contraseña actual no coincide.");
        assert(d.newPassword.length >= 8 && d.newPassword.length <= 128 && /[a-z]/i.test(d.newPassword) && /\d/.test(d.newPassword), "Usa 8 a 128 caracteres, una letra y un número.");
        assert(d.newPassword === d.confirmPassword, "La confirmación no coincide.");
        const next = {...currentUser, ...await passwordHash(d.newPassword)};
        await transaction(["users"], "readwrite", tx => request(tx.objectStore("users").put(next)));
        currentUser = next;
        form.reset();
        notify("Contraseña de demostración actualizada.");
    });
    bindForm("#goalForm", async form => {
        const d = Object.fromEntries(new FormData(form));
        const target = Number(d.target), saved = Number(d.saved);
        assert(d.name.trim().length >= 2 && d.name.trim().length <= 60, "Nombre de meta inválido.");
        assert(Number.isFinite(target) && target > 0 && target <= 999999 && Number.isFinite(saved) && saved >= 0 && saved <= target, "Revisa el objetivo y ahorro inicial.");
        extraAdd("goals", {name: d.name.trim(), target, saved});
        form.reset();
        renderGoals();
        notify("Meta creada.");
    });
    bindForm("#supportForm", async form => {
        const d = Object.fromEntries(new FormData(form));
        assert(d.subject.trim().length >= 3 && d.subject.length <= 80 && d.message.trim().length >= 10 && d.message.length <= 1000, "Completa asunto y descripción válidos.");
        extraAdd("tickets", {subject: d.subject.trim(), category: d.category, message: d.message.trim(), status: "Abierto"});
        extraAdd("notices", {message: "Ticket de soporte registrado (demo).", read: false});
        form.reset();
        renderTickets();
        notify("Solicitud registrada.");
    });
    $("#markNoticesRead")?.addEventListener("click", () => {
        const rows = extraRead("notices");
        rows.forEach(x => x.read = true);
        extraWrite("notices", rows);
        renderOperationNotices();
    });
    for (const id of ["reportFrom", "reportTo", "reportAccount", "reportType", "reportOpening"])
        $("#" + id)?.addEventListener("change", refreshReportView);
    $$("[data-report-period]").forEach(button => button.addEventListener("click", () => {
            const period = button.dataset.reportPeriod;
            const now = new Date();
            const localDate = d => day(d);
            let from = "", to = "";
            if (period === "month") {
                from = localDate(new Date(now.getFullYear(), now.getMonth(), 1));
                to = localDate(now);
            } else if (period === "previous") {
                from = localDate(new Date(now.getFullYear(), now.getMonth() - 1, 1));
                to = localDate(new Date(now.getFullYear(), now.getMonth(), 0));
            } else if (period === "90") {
                const before = new Date(now);
                before.setDate(before.getDate() - 89);
                from = localDate(before);
                to = localDate(now);
            }
            $("#reportFrom").value = from;
            $("#reportTo").value = to;
            $$("[data-report-period]").forEach(b => b.classList.toggle("report-preset-active", b === button));
            refreshReportView();
        }));
    $("#reportClear")?.addEventListener("click", () => {
        for (const id of ["reportFrom", "reportTo", "reportAccount"])
            $("#" + id).value = "";
        $("#reportType").value = "all";
        $("#reportOpening").value = "exclude";
        $$("[data-report-period]").forEach(b => b.classList.remove("report-preset-active"));
        refreshReportView();
    });
    $("#exportReport")?.addEventListener("click", () => {
        requireSession();
        const from = $("#reportFrom").value, to = $("#reportTo").value;
        if (from && to && from > to) {
            notify("Corrige las fechas del reporte.", true);
            return;
        }
        const quote = v => '"' + String(v??"").replaceAll('"', '""') + '"';
        const csv = ["Fecha,Referencia,Tipo,Descripción,Importe centavos,Saldo centavos", ...reportFilteredRows().map(r => [r.date, r.reference, r.type, r.description, r.delta, r.balance].map(quote).join(","))].join("\r\n");
        extraDownload("aurora-reporte.csv", "\ufeff" + csv, "text/csv;charset=utf-8");
    });
    $("#printReport")?.addEventListener("click", async() => {
        requireSession();
        const from = $("#reportFrom").value, to = $("#reportTo").value;
        if (from && to && from > to) {
            notify("Corrige las fechas del reporte.", true);
            return;
        }
        const filtered = reportFilteredRows();
        const totals = reportTotals(filtered);
        printDocument("Reporte financiero de demostración", [["Usuario", currentUser.username], ["Movimientos", filtered.length], ["Entradas", money(totals.incoming)], ["Salidas", money(totals.outgoing)], ["Diferencia", money(totals.incoming - totals.outgoing)]], filtered.slice().reverse());
    });
}
function validateProfileFields(d) {
    const names = /^[\p{L}\p{M}][\p{L}\p{M} '\u2019-]*$/u;
    for (const field of ["firstName", "lastName"])
        assert(d[field].trim().length >= 2 && d[field].length <= 60 && names.test(d[field]), "Nombre o apellido inválido."); assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) && d.email.length <= 100, "Correo inválido.");
    assert(/^\d{8}$/.test(d.phone), "Teléfono inválido.");
    assert(d.address.trim().length >= 8 && d.address.length <= 160, "Dirección inválida.");
}
