# BANCO AURORA
### Sistema de Banca en Línea

Banco Aurora es una aplicación web desarrollada como proyecto final del curso de Programación II. Su propósito es simular el funcionamiento de una plataforma bancaria, integrando diferentes operaciones y servicios financieros en un entorno digital.

El sistema permite gestionar usuarios, consultar cuentas, realizar transferencias simuladas, registrar pagos y administrar solicitudes de productos bancarios. También incorpora un módulo administrativo para supervisar las cuentas y gestionar las solicitudes realizadas por los clientes.

---

## 1. Información general

| Campo | Descripción |
|---|---|
| Nombre del proyecto | Banco Aurora |
| Tipo de proyecto | Aplicación web |
| Área | Desarrollo web |
| Curso | Programación II |
| Desarrollador | Diego Estuardo Zabala Toc |
| Año de desarrollo | 2026 |

## 2. Funcionalidades

El sistema cuenta con dos tipos de acceso: cliente y administrador. Cada uno dispone de diferentes herramientas según sus permisos.

**Módulo de clientes**
- Registro e inicio de sesión.
- Consulta de cuentas y saldos.
- Gestión de cuentas monetarias y de ahorro.
- Transferencias entre cuentas.
- Administración de destinatarios.
- Pago de servicios básicos y colegiaturas.
- Consulta del historial de movimientos.
- Solicitud de tarjetas de débito y crédito.
- Solicitud de préstamos.
- Solicitud de cuentas adicionales.
- Consulta del estado de las solicitudes.
- Visualización de comprobantes de operaciones.
- Gestión de metas de ahorro y perfil personal.

**Módulo administrativo**
- Consulta de clientes y cuentas registradas.
- Modificación de información de las cuentas.
- Ajustes de saldos y montos de apertura.
- Revisión de solicitudes bancarias.
- Aprobación o rechazo de solicitudes.
- Registro de observaciones para los clientes.
- Administración de productos solicitados.

## 3. Tecnologías utilizadas

Para el desarrollo de Banco Aurora se utilizaron las siguientes tecnologías:

| Tecnología | Aplicación |
|---|---|
| HTML5 | Estructura de las páginas. |
| CSS3 | Diseño y presentación de la interfaz. |
| JavaScript | Lógica del sistema y funcionalidades. |
| IndexedDB | Almacenamiento de usuarios, cuentas y movimientos. |
| LocalStorage | Almacenamiento de información auxiliar y solicitudes. |
| SessionStorage | Gestión de información de sesión. |
| Google Fonts | Integración de tipografías. |

## 4. Estructura del proyecto

El proyecto está organizado en diferentes directorios para facilitar el mantenimiento y la identificación de sus componentes.

```text
BANCA_AURORA_ONLINE_DEMO/
│
├── assets/
│   ├── css/
│   │   └── styles.css
│   │
│   └── js/
│       ├── app.js
│       └── loader.js
│
├── pages/
│   ├── banca/
│   │   ├── administracion.html
│   │   ├── colegiaturas.html
│   │   ├── metas.html
│   │   ├── movimientos.html
│   │   ├── pagos.html
│   │   ├── panel.html
│   │   ├── perfil.html
│   │   ├── prestamos.html
│   │   ├── reportes.html
│   │   ├── solicitudes.html
│   │   ├── soporte.html
│   │   ├── tarjetas.html
│   │   └── transferencias.html
│   │
│   ├── banking.html
│   ├── inicio.html
│   ├── login.html
│   ├── registro.html
│   └── resumen.html
│
└── index.html
```

## 5. Instalación y ejecución

Para ejecutar el proyecto en un entorno local, es necesario contar con un navegador web y un editor de código.

1. Descargar el repositorio desde GitHub.
2. Extraer los archivos del proyecto.
3. Abrir la carpeta en Visual Studio Code.
4. Instalar la extensión Live Server.
5. Abrir el archivo `index.html`.
6. Seleccionar la opción **Open with Live Server**.

Una vez iniciado el servidor local, la aplicación estará disponible desde el navegador.

## 6. Usuarios de demostración

El sistema incorpora usuarios de prueba para facilitar la revisión de sus funcionalidades.

| Tipo de acceso | Usuario | Contraseña |
|---|---|---|
| Administrador | admin | 2026 |
| Cliente | demo | Demo2026 |

Los usuarios y las cuentas de demostración se inicializan automáticamente cuando se ejecuta la aplicación por primera vez.

## 7. Almacenamiento de información

La aplicación utiliza mecanismos de almacenamiento del navegador para conservar la información generada durante su funcionamiento.

- **IndexedDB:** almacena los usuarios, las cuentas bancarias y los movimientos.
- **LocalStorage:** conserva solicitudes, destinatarios y otros datos auxiliares.
- **SessionStorage:** administra los datos relacionados con la sesión activa.

Esto permite utilizar las funcionalidades principales sin necesidad de implementar un servidor de base de datos externo.

## 8. Consideraciones del sistema

Banco Aurora es una aplicación desarrollada exclusivamente con fines académicos. Su funcionamiento representa una simulación de los servicios de una institución bancaria.

Las operaciones realizadas no representan transacciones financieras reales. No existe conexión con entidades bancarias, plataformas de pago ni servicios financieros externos.

Los datos utilizados durante las pruebas son ficticios y se almacenan en el navegador del usuario.

## 9. Objetivo del proyecto

Aplicar los conocimientos adquiridos durante el curso de Programación II mediante el desarrollo de una aplicación web que integre diferentes funcionalidades de un sistema bancario.

El desarrollo permitió trabajar con tecnologías de programación web, manipulación de datos, validaciones, almacenamiento local, control de acceso y diseño de interfaces.

---

**Desarrollado por:**  
Diego Estuardo Zabala Toc

**Proyecto Final – Programación II**  
2026
