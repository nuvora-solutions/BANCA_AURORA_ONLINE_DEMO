# BANCO AURORA
## Sistema de Banca en Línea

**Aplicación web de gestión y administración bancaria desarrollada con HTML5, CSS3 y JavaScript.**

---

## 1. Descripción del proyecto

Banco Aurora es una aplicación web que simula el funcionamiento de una plataforma de servicios bancarios digitales. El sistema fue desarrollado como proyecto final del curso de Programación II, con el propósito de aplicar conocimientos de desarrollo web, programación JavaScript, administración de información y diseño de interfaces.

La aplicación integra diferentes herramientas que permiten al usuario interactuar con un entorno bancario, consultar información de sus cuentas, realizar operaciones simuladas, administrar productos financieros y dar seguimiento a solicitudes.

El sistema también incorpora un módulo administrativo desde el cual es posible supervisar las cuentas de los clientes, revisar solicitudes y gestionar las operaciones relacionadas con los productos bancarios.

La interfaz fue diseñada para ofrecer una experiencia de navegación organizada, adaptable y funcional, manteniendo una separación entre las herramientas disponibles para clientes y administradores.

## 2. Objetivos del proyecto

### Objetivo general

Desarrollar una aplicación web que represente el funcionamiento de un sistema de banca en línea, integrando herramientas de gestión de usuarios, administración de cuentas, operaciones financieras simuladas y control administrativo.

### Objetivos específicos

- Implementar una interfaz web organizada y adaptable a diferentes dispositivos.
- Desarrollar un sistema de registro e inicio de sesión con validación de información.
- Implementar mecanismos de almacenamiento local para conservar los datos de la aplicación.
- Incorporar funcionalidades de consulta y administración de cuentas bancarias.
- Desarrollar módulos para realizar transferencias y pagos simulados.
- Implementar un sistema de solicitudes de productos financieros con procesos de aprobación y rechazo.
- Integrar un panel administrativo para la supervisión de clientes y cuentas.

## 3. Módulos y funcionalidades

La aplicación se encuentra organizada en dos áreas principales: el entorno del cliente y el entorno administrativo.

### 3.1. Página principal

Es el punto de entrada de la aplicación. Presenta la identidad visual de Banco Aurora y permite conocer los servicios disponibles antes de ingresar al sistema.

Incluye:
- Presentación institucional.
- Información general de los servicios.
- Sección de experiencia bancaria.
- Acceso al inicio de sesión.
- Registro de nuevos clientes.
- Navegación hacia las diferentes secciones públicas.

### 3.2. Registro y autenticación

Permite gestionar el acceso de los usuarios a la plataforma.

Sus principales características son:
- Registro de nuevos clientes.
- Validación de los datos ingresados.
- Inicio de sesión.
- Verificación de credenciales.
- Identificación del tipo de usuario.
- Control de acceso a las secciones privadas.
- Cierre de sesión.

### 3.3. Panel principal del cliente

Proporciona una vista general de la información bancaria del usuario.

Desde este apartado es posible acceder a las diferentes herramientas del sistema, consultar información de las cuentas y visualizar los productos disponibles.

### 3.4. Gestión de cuentas

Permite consultar y administrar las cuentas bancarias registradas en el sistema.

Incluye:
- Cuentas monetarias.
- Cuentas de ahorro.
- Consulta de saldos.
- Información de las cuentas.
- Solicitud de cuentas adicionales.
- Consulta del estado de las solicitudes.

### 3.5. Transferencias

Este módulo permite realizar operaciones de transferencia dentro del entorno de demostración.

Entre sus funcionalidades se encuentran:
- Registro de destinatarios.
- Administración de destinatarios.
- Selección de cuentas de origen.
- Ingreso de información de transferencia.
- Validación de operaciones.
- Registro de movimientos.
- Gestión de transferencias pendientes o borradores.

### 3.6. Pagos y colegiaturas

Integra herramientas para representar el pago de diferentes servicios.

**Pagos de servicios:**
- Registro de información del servicio.
- Ingreso de referencias de pago.
- Selección de cuenta.
- Validación de datos.
- Registro de operaciones.

**Pago de colegiaturas:**
- Registro de la institución educativa.
- Ingreso de referencias.
- Selección de cuenta de origen.
- Confirmación de la operación.

### 3.7. Movimientos y comprobantes

Permite consultar las operaciones registradas en las cuentas.

Incluye:
- Historial de movimientos.
- Información de las transacciones.
- Fechas y referencias de operaciones.
- Consulta de movimientos registrados.
- Comprobantes de operaciones.

### 3.8. Tarjetas bancarias

Este apartado permite consultar los productos relacionados con tarjetas y realizar solicitudes.

Se contemplan:
- Tarjetas de débito.
- Tarjetas de crédito.
- Consulta de productos autorizados.
- Seguimiento de solicitudes.
- Visualización de información de tarjetas disponibles.

### 3.9. Solicitudes y préstamos

El sistema incorpora un módulo para gestionar solicitudes de productos bancarios.

Permite:
- Solicitar préstamos personales.
- Consultar opciones de financiamiento.
- Realizar simulaciones de cuotas.
- Solicitar tarjetas de débito.
- Solicitar tarjetas de crédito.
- Solicitar cuentas adicionales.
- Consultar el estado de las solicitudes.
- Visualizar respuestas y observaciones administrativas.

Las solicitudes pueden ser revisadas desde el módulo de administración.

### 3.10. Administración

Este módulo está destinado al usuario administrador y permite supervisar diferentes elementos del sistema.

Sus funcionalidades incluyen:
- Consulta de clientes registrados.
- Visualización de cuentas bancarias.
- Búsqueda de clientes y cuentas.
- Modificación de información de las cuentas.
- Gestión de montos de apertura y saldos.
- Revisión de solicitudes pendientes.
- Aprobación de solicitudes.
- Rechazo de solicitudes.
- Registro de observaciones para los clientes.
- Consulta de solicitudes aprobadas y rechazadas.

### 3.11. Reportes y herramientas adicionales

La aplicación también incorpora herramientas complementarias para ampliar la experiencia de uso.

Entre ellas:
- Reportes de operaciones.
- Resumen de actividad financiera.
- Metas de ahorro.
- Gestión del perfil.
- Centro de soporte.
- Notificaciones del sistema.

## 4. Tecnologías y herramientas utilizadas

Para el desarrollo de Banco Aurora se utilizaron tecnologías orientadas al desarrollo de aplicaciones web.

| Tecnología | Implementación |
|---|---|
| HTML5 | Estructuración de páginas y componentes. |
| CSS3 | Diseño visual, estilos, animaciones y adaptación de pantalla. |
| JavaScript | Lógica de programación, validaciones y operaciones del sistema. |
| IndexedDB | Administración y almacenamiento de información estructurada. |
| LocalStorage | Persistencia de información auxiliar. |
| SessionStorage | Administración de información temporal de sesión. |
| Google Fonts | Integración de tipografías. |
| Visual Studio Code | Entorno de desarrollo. |
| Git y GitHub | Control de versiones y alojamiento del código fuente. |
| GitHub Pages | Publicación de la aplicación web. |

## 5. Arquitectura y almacenamiento de información

Banco Aurora utiliza una arquitectura de aplicación web del lado del cliente. La lógica principal se ejecuta mediante JavaScript y la información se conserva utilizando mecanismos de almacenamiento proporcionados por el navegador.

### IndexedDB

Se utiliza como mecanismo principal para almacenar información estructurada.

La base de datos se identifica como `BancoAuroraAcademico` y utiliza los siguientes almacenes:

- `users`: información de los usuarios registrados.
- `accounts`: información de las cuentas bancarias.
- `movements`: historial de movimientos.
- `operations`: registro de operaciones y referencias.

También se utilizan índices para facilitar la consulta de determinados registros.

### LocalStorage

Se emplea para conservar información auxiliar que debe mantenerse disponible después de recargar la aplicación.

### SessionStorage

Se utiliza para gestionar información temporal relacionada con la sesión activa.

**Consideración:** El almacenamiento se realiza en el navegador donde se ejecuta la aplicación. Por lo tanto, los datos no se sincronizan automáticamente entre diferentes dispositivos o navegadores.

## 6. Estructura de directorios

El proyecto está organizado de la siguiente manera:

```text
BANCA_AURORA_ONLINE_DEMO/
│
├── assets/
│   │
│   ├── css/
│   │   └── styles.css
│   │
│   └── js/
│       ├── app.js
│       └── loader.js
│
├── pages/
│   │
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

### Descripción de los directorios

**assets/**

Contiene los recursos necesarios para la presentación y funcionamiento de la aplicación.

- `css/styles.css`: contiene los estilos visuales y las reglas de adaptación de la interfaz.
- `js/app.js`: contiene la lógica principal, validaciones, operaciones y administración de datos.
- `js/loader.js`: se encarga de cargar dinámicamente las diferentes páginas HTML.

**pages/**

Contiene las vistas que conforman la aplicación.

**pages/banca/**

Agrupa las secciones correspondientes a las operaciones y herramientas disponibles dentro del entorno bancario.

**index.html**

Es el documento principal desde el cual se inicia y carga la aplicación.

## 7. Instalación y ejecución

Para ejecutar Banco Aurora en un entorno local, se requiere un navegador web moderno y un servidor local compatible con archivos HTML estáticos.

### Requisitos

- Windows, Linux o macOS.
- Visual Studio Code u otro editor de código.
- Google Chrome, Microsoft Edge o navegador compatible.
- Extensión Live Server o un servidor web local equivalente.

### Procedimiento de instalación

1. Descargar el repositorio desde GitHub.
2. Extraer los archivos en una carpeta local.
3. Abrir la carpeta del proyecto desde Visual Studio Code.
4. Verificar que se mantenga la estructura original de directorios.
5. Instalar la extensión Live Server si todavía no está disponible.
6. Abrir el archivo `index.html`.
7. Seleccionar la opción **Open with Live Server**.
8. Acceder a la dirección local proporcionada por la extensión.

La aplicación utiliza solicitudes `fetch()` para cargar sus diferentes vistas HTML, por lo que debe ejecutarse mediante un servidor local y no directamente desde el sistema de archivos.

## 8. Credenciales de demostración

Para facilitar la evaluación del sistema, se incluyen dos usuarios iniciales que se generan automáticamente al inicializar la base de datos.

| Tipo de usuario | Nombre de usuario | Contraseña |
|---|---|---|
| Administrador | `admin` | `2026` |
| Cliente | `demo` | `Demo2026` |

**Recomendación:** Ingresar primero con el administrador para conocer las herramientas de gestión y posteriormente utilizar el usuario cliente para explorar las funcionalidades bancarias.

Las credenciales anteriores son exclusivamente para pruebas y demostraciones académicas.

## 9. Publicación del proyecto

La aplicación se encuentra preparada para su publicación mediante GitHub Pages, utilizando los archivos estáticos del repositorio.

**Repositorio:** BANCA_AURORA_ONLINE_DEMO

**Plataforma de alojamiento:** GitHub

**Servicio de publicación:** GitHub Pages

Para acceder a la versión publicada, se debe utilizar la dirección configurada en la sección Pages del repositorio.

## 10. Consideraciones y limitaciones

Banco Aurora constituye una simulación de un entorno bancario y no representa una institución financiera real.

Es importante considerar los siguientes aspectos:

- No existe conexión con bancos comerciales.
- Las transferencias y los pagos son operaciones simuladas.
- Los préstamos no representan financiamiento real.
- Las tarjetas no tienen validez para realizar compras.
- Los datos utilizados son ficticios.
- La información se almacena localmente en el navegador.
- No existe un servidor centralizado para sincronizar la información entre usuarios.
- El sistema está destinado a fines académicos y de demostración.

Por motivos de seguridad, no deben introducirse contraseñas bancarias, números de tarjetas reales ni información financiera personal.

## 11. Conclusión

El desarrollo de Banco Aurora permitió integrar diferentes conocimientos relacionados con la programación y el diseño de aplicaciones web. Durante su elaboración se trabajó con la estructuración de documentos HTML, la creación de interfaces mediante CSS, la implementación de funcionalidades con JavaScript y la administración de información mediante almacenamiento local.

Asimismo, la organización del proyecto en diferentes módulos permitió desarrollar una aplicación con funcionalidades diferenciadas para clientes y administradores.

El resultado es una plataforma de demostración que reúne distintas operaciones bancarias en un mismo entorno y permite poner en práctica los conocimientos adquiridos durante el curso.

---

## 12. Información del desarrollador

**Desarrollador:** Diego Estuardo Zabala Toc

**Proyecto:** Banco Aurora – Sistema de Banca en Línea

**Curso:** Programación II

**Año:** 2026

**Repositorio:** BANCA_AURORA_ONLINE_DEMO

---

*Banco Aurora | Proyecto académico de desarrollo web.*
