PRAGMA foreign_keys = ON;

/* =========================================================
   ESQUEMA
   ========================================================= */

CREATE TABLE Usuario (
    id      INTEGER PRIMARY KEY CHECK (id = 1),      -- solo puede existir la fila 1
    nombre  TEXT NOT NULL,
    foto    TEXT,                                    -- imagen del perfil (ruta o data URL)
    tema    TEXT NOT NULL DEFAULT 'oscuro'
            CHECK (tema IN ('oscuro', 'montana', 'libreta'))
);

CREATE TABLE Sector (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre       TEXT NOT NULL UNIQUE COLLATE NOCASE,
    foto         TEXT,
    ubicacion    TEXT,                               -- texto libre (provincia, zona...)
    descripcion  TEXT
);

CREATE TABLE Via (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre         TEXT NOT NULL,
    id_sector      INTEGER NOT NULL,
    equipamiento   TEXT,
    fecha_insert   TEXT NOT NULL DEFAULT (date('now')),   -- AAAA-MM-DD
    observaciones  TEXT,
    tipo           TEXT NOT NULL
                   CHECK (tipo IN ('Deportiva', 'Via_Larga', 'Otro')),
    FOREIGN KEY (id_sector) REFERENCES Sector(id)
        ON DELETE RESTRICT                           -- no se borra un sector con vías
);

CREATE TABLE Deportiva (
    id_via      INTEGER PRIMARY KEY,
    encadenada  INTEGER NOT NULL DEFAULT 0 CHECK (encadenada IN (0, 1)),
    a_vista     INTEGER NOT NULL DEFAULT 0 CHECK (a_vista IN (0, 1)),
    grado       TEXT NOT NULL,
    FOREIGN KEY (id_via) REFERENCES Via(id) ON DELETE CASCADE,
    CHECK (a_vista = 0 OR encadenada = 1)            -- a vista implica encadenada
);

CREATE TABLE Via_Larga (
    id_via          INTEGER PRIMARY KEY,
    numeros_largos  INTEGER NOT NULL CHECK (numeros_largos > 0),
    tiempo          INTEGER CHECK (tiempo IS NULL OR tiempo > 0),   -- en minutos
    grado           TEXT NOT NULL,
    grado_obligado  TEXT,
    FOREIGN KEY (id_via) REFERENCES Via(id) ON DELETE CASCADE
);

CREATE TABLE Otro (
    id_via            INTEGER PRIMARY KEY,
    nombre_modalidad  TEXT NOT NULL,
    grado             TEXT NOT NULL,                 -- sin CHECK: depende de la modalidad
    FOREIGN KEY (id_via) REFERENCES Via(id) ON DELETE CASCADE
);

/* Vista: una vía con los datos de su sector y de su tabla por tipo.
   grado_orden convierte los grados tipo 6b+ en un número para poder ordenar
   (5a = 30 ... 9c+ = 59). Los grados que no siguen ese formato (K3, V+...)
   quedan en NULL y no se comparan. */
CREATE VIEW vista_via AS
SELECT x.*,
       CASE WHEN x.grado GLOB '[1-9][abc]' OR x.grado GLOB '[1-9][abc]+'
            THEN (CAST(substr(x.grado, 1, 1) AS INTEGER) * 3
                  + unicode(substr(x.grado, 2, 1)) - 97) * 2
                 + (substr(x.grado, 3, 1) = '+')
       END AS grado_orden
FROM (
    SELECT v.id, v.nombre, v.id_sector, v.equipamiento, v.fecha_insert,
           v.observaciones, v.tipo,
           s.nombre AS sector, s.ubicacion, s.foto AS sector_foto,
           COALESCE(d.grado, l.grado, o.grado)      AS grado,
           d.encadenada, d.a_vista,
           l.numeros_largos, l.tiempo, l.grado_obligado,
           o.nombre_modalidad
    FROM Via v
    JOIN Sector s            ON s.id = v.id_sector
    LEFT JOIN Deportiva d    ON d.id_via = v.id
    LEFT JOIN Via_Larga l    ON l.id_via = v.id
    LEFT JOIN Otro o         ON o.id_via = v.id
) x;


/*Datos****************************************************************/
PRAGMA foreign_keys = ON;

INSERT INTO Usuario (id, nombre, foto, tema) VALUES (1, 'Escalador', NULL, 'oscuro');

INSERT INTO Sector (id, nombre, foto, ubicacion, descripcion) VALUES
(1, 'Siurana', NULL, 'Tarragona', 'Zona de escalada deportiva sobre roca caliza'),
(2, 'Montserrat', NULL, 'Barcelona', 'Macizo con vías largas y ferratas');

INSERT INTO Via (id, nombre, id_sector, equipamiento, fecha_insert, observaciones, tipo) VALUES
(1, 'La Rampa Azul', 1, 'Equipada', '2026-10-05', 'Muy buena de agarres', 'Deportiva'),
(2, 'Aresta Sur', 2, 'Semiequipada', '2026-10-12', 'Llevar casco y friends', 'Via_Larga'),
(3, 'Ferrata del Valle', 2, 'Equipada', '2026-10-20', 'Llevar kit de ferrata', 'Otro');

INSERT INTO Deportiva (id_via, encadenada, a_vista, grado) VALUES (1, 1, 1, '6b');
INSERT INTO Via_Larga (id_via, numeros_largos, tiempo, grado, grado_obligado)
VALUES (2, 4, 180, '6c', '6b/A1');
INSERT INTO Otro (id_via, nombre_modalidad, grado) VALUES (3, 'Vía ferrata', 'K3');


/*Consultas de la app**************************************************/
/* Cada bloque "-- name:" es una consulta que usa js/db.js.
   Parámetros con :nombre. */

-- name: listar_vias_desc
SELECT * FROM vista_via
ORDER BY grado_orden IS NULL, grado_orden DESC, fecha_insert DESC, id DESC;

-- name: listar_vias_asc
SELECT * FROM vista_via
ORDER BY grado_orden IS NULL, grado_orden ASC, fecha_insert DESC, id DESC;

-- name: obtener_via
SELECT * FROM vista_via WHERE id = :id;

-- name: top_vias
SELECT * FROM vista_via
WHERE grado_orden IS NOT NULL
ORDER BY grado_orden DESC, fecha_insert DESC, id DESC
LIMIT :n;

-- name: resumen
SELECT COUNT(*)                                   AS total,
       COALESCE(SUM(tipo = 'Deportiva'), 0)       AS deportiva,
       COALESCE(SUM(tipo = 'Via_Larga'), 0)       AS via_larga,
       COALESCE(SUM(tipo = 'Otro'), 0)            AS otro,
       COALESCE(SUM(substr(fecha_insert, 1, 7) = :mes), 0) AS este_mes
FROM Via;

-- name: distribucion_grados
SELECT grado, grado_orden, COUNT(*) AS n
FROM vista_via
WHERE grado_orden IS NOT NULL
GROUP BY grado
ORDER BY grado_orden DESC
LIMIT :n;

-- name: actividad_mensual
SELECT CAST(substr(fecha_insert, 6, 2) AS INTEGER) AS mes, COUNT(*) AS n
FROM Via
WHERE substr(fecha_insert, 1, 4) = :anio
GROUP BY mes
ORDER BY mes;

-- name: efectividad
SELECT COUNT(*)                         AS con_estado,
       COALESCE(SUM(encadenada), 0)     AS encadenadas,
       COALESCE(SUM(a_vista), 0)        AS a_vista
FROM vista_via
WHERE encadenada IS NOT NULL;

-- name: listar_sectores
SELECT s.id, s.nombre, s.foto, s.ubicacion, s.descripcion, COUNT(v.id) AS num_vias
FROM Sector s
LEFT JOIN Via v ON v.id_sector = s.id
GROUP BY s.id
ORDER BY s.nombre COLLATE NOCASE;

-- name: top_sectores
SELECT s.id, s.nombre, s.foto, s.ubicacion, s.descripcion, COUNT(v.id) AS num_vias
FROM Sector s
JOIN Via v ON v.id_sector = s.id
GROUP BY s.id
ORDER BY num_vias DESC, s.nombre COLLATE NOCASE
LIMIT :n;
