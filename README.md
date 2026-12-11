# 🧗 CragLog · Bitácora de Altura

> *No pierdas tus memorias.*

Cuaderno de escalada personal, pensado para móvil y de uso local (un único usuario).
Registra las vías que escalas, organízalas por sector y consulta tus estadísticas,
todo **sin conexión y sin servidor**.

## ✨ Funcionalidades

- **Registro de vías** de tres modalidades:
  - *Deportiva*: grado, encadenada y a vista.
  - *Vía larga*: número de largos, tiempo, grado y grado obligado.
  - *Otro*: modalidad libre (bloque, hielo, etc.) con su propio grado.
- **Sectores / escuelas**: nombre, foto, ubicación y descripción.
- **Inicio**: total de vías, vías del mes, grado máximo y tus 7 vías más duras.
- **Estadísticas**: distribución de grados, actividad mensual, efectividad,
  porcentaje a vista y escuelas más visitadas.
- **Perfil** personalizable: nombre, foto y 3 temas visuales (`oscuro`, `montana`, `libreta`).
- **Copia de seguridad**: exporta e importa todos tus datos en JSON.
- **100 % offline**: los datos nunca salen del dispositivo.

## 🛠️ Tecnologías

- HTML5, CSS3 y JavaScript vanilla (sin frameworks ni dependencias).
- Almacenamiento en `localStorage` con un modelo relacional equivalente a SQLite.
- Tipografías incluidas en local: *Outfit* y *JetBrains Mono* (licencia OFL).

## 📁 Estructura

```
BitEsc/
├── index.html          # Pantalla de inicio
├── view/               # Resto de pantallas (mis vías, nueva vía, detalle,
│                       #   sectores, estadísticas, perfil)
├── CSS/style.css       # Estilos y temas
├── js/
│   ├── db.js           # Capa de datos (equivale a las consultas del .sql)
│   ├── app.js          # Utilidades compartidas
│   └── pages.js        # Lógica de cada pantalla
├── fonts/              # Tipografías locales
└── docs/
    ├── dasedaros.sql   # Esquema SQLite y consultas
    ├── desc.md         # Diseño de la base de datos
    └── datos-ejemplo.json  # Datos de ejemplo para importar
```

## 🗄️ Modelo de datos

Tablas: `Usuario`, `Sector`, `Via` y una tabla por modalidad (`Deportiva`,
`Via_Larga`, `Otro`), con relación 1 a 1 con `Via`. Incluye la vista `vista_via`,
que calcula un orden numérico de dificultad (5a = 30 … 9c+ = 59).

Reglas de negocio destacadas:
- *A vista* implica *encadenada*.
- No se puede borrar un sector que tenga vías (`ON DELETE RESTRICT`).
- Solo existe una fila de usuario.

Más detalle en [`docs/desc.md`](docs/desc.md).

## 🗺️ Próximos pasos

- Proyectos (vías pendientes de encadenar).
- Vías favoritas.
- Empaquetar como app nativa con Capacitor, sustituyendo `db.js` por el plugin SQLite.
  Las pantallas no cambian, solo pasarían a ser asíncronas las llamadas a `DB`.