# JR

Organizador personal: calendario, tareas, proyectos, notas, finanzas y recordatorios.
Es una app web instalable, sin dependencias ni compilación. Los datos se guardan solo en el dispositivo.

- `core.js`: fechas, repeticiones, carga rápida y avisos.
- `finanzas.js`: resumen del mes, presupuesto y conversión de datos viejos. Pruebas: `node --test tests/finanzas.test.js`
- `app.js`: pantallas y acciones.
- `sw.js`: uso sin internet y notificaciones.
- `version.js`: correr `node version.js` antes de publicar cualquier cambio, para que la app instalada ofrezca **Actualizar**.
