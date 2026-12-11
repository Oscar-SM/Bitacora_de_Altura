# Planteamiento de base de datos: app de escalada (CragLog)

App móvil de uso personal y local (un único usuario). Modelo de datos en **SQLite**
(`dasedaros.sql`).

## Cómo guarda los datos la app

La app es HTML/CSS/JS sin servidor. SQLite no está disponible dentro de una página web
normal, así que `js/db.js` guarda **las mismas tablas** en el almacenamiento local del
dispositivo (`localStorage`) y cada función de `DB` equivale a una consulta de
`dasedaros.sql` (bloques `-- name:`). El resto de la app solo habla con `DB`.

Al empaquetar como app nativa (Capacitor, etc.) basta con reescribir `db.js` usando el
plugin SQLite y ejecutar esas mismas consultas; las páginas no cambian (salvo que las
funciones pasarían a ser asíncronas).

## Reglas generales

- Cada tabla principal tiene un `id` autoincremental como clave primaria.
- Activar las claves foráneas en cada conexión: `PRAGMA foreign_keys = ON`.
- SQLite no tiene `ENUM` real: se simula con una restricción `CHECK`.
- Las fechas se guardan como texto `AAAA-MM-DD`.

## Tablas

### Usuario
Perfil y ajustes personales. Una sola fila (`CHECK (id = 1)`), sin relación con otras tablas.

| Campo | Notas |
|-------|-------|
| id | PK, siempre 1 |
| nombre | |
| foto | Imagen del perfil |
| tema | `oscuro`, `montana` o `libreta` |

### Sector

| Campo | Notas |
|-------|-------|
| id | PK, autoincremental |
| nombre | Único (sin distinguir mayúsculas) |
| foto | Imagen del sector |
| ubicacion | Texto libre |
| descripcion | Opcional |

### Via

| Campo | Notas |
|-------|-------|
| id | PK, autoincremental |
| nombre | |
| id_sector | FK a Sector (`ON DELETE RESTRICT`) |
| equipamiento | Equipada, Semiequipada o Clásica |
| fecha_insert | Día en que se registra la vía |
| observaciones | Notas |
| tipo | `Deportiva`, `Via_Larga` u `Otro` |

### Tablas por tipo (una por modalidad)

`id_via` es **PK y FK a la vez** (1 a 1 con Via), con `ON DELETE CASCADE`.

| Tabla | Campos |
|-------|--------|
| Deportiva | id_via, encadenada, a_vista, grado |
| Via_Larga | id_via, numeros_largos, tiempo (minutos), grado, grado_obligado |
| Otro | id_via, nombre_modalidad, grado |

### Vista `vista_via`
Une una vía con su sector y su tabla por tipo, y calcula `grado_orden` (5a = 30 … 9c+ = 59)
para ordenar por dificultad. Los grados que no siguen ese formato (K3, V+…) no se comparan.

## Reglas de negocio

- Encadenada y a vista solo existen en las vías deportivas. A vista implica encadenada (`CHECK` en Deportiva).
- Una vía solo tiene fila en la tabla que corresponde a su `tipo` (lo garantiza la app al
  guardar y al importar).
- Solo puede existir una fila en Usuario (`CHECK (id = 1)`).

## Decisiones tomadas

1. Borrar un sector con vías: `RESTRICT` (hay que borrar o mover antes las vías).
2. Ubicación: texto libre.
3. Temas: `oscuro`, `montana`, `libreta`.
4. Única fila en Usuario: `CHECK (id = 1)`.
5. Encadenada y A_vista: dos columnas, con la regla "a vista implica encadenada".
6. Fotos: se reducen (máx. 800 px) y se guardan en el propio registro (en una app nativa
   podrían guardarse como archivos y dejar solo la ruta).

## Ampliaciones previstas (no incluidas todavía)

- Proyectos.
- Vías favoritas.
