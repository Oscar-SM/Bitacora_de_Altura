/* =========================================================
   CRAGLOG · db.js
   Capa de datos de la app. Guarda las mismas tablas que
   docs/dasedaros.sql (Usuario, Sector, Via, Deportiva,
   Via_Larga, Otro) en el almacenamiento local del dispositivo,
   y cada función corresponde a una consulta de ese archivo.
   El resto de la app solo habla con el objeto DB.
   ========================================================= */
const DB = (function () {
  'use strict';

  const KEY = 'craglog_db';
  const TIPOS = ['Deportiva', 'Via_Larga', 'Otro'];
  const TEMAS = ['oscuro', 'montana', 'libreta'];
  const SUBTABLAS = ['Deportiva', 'Via_Larga', 'Otro'];
  const TABLA_DE_TIPO = { Deportiva: 'Deportiva', Via_Larga: 'Via_Larga', Otro: 'Otro' };

  /* ---------- Estado ---------- */
  function vacia() {
    return {
      app: 'CragLog',
      version: 1,
      seq: { Sector: 0, Via: 0 },
      Usuario: [{ id: 1, nombre: 'Escalador', foto: null, tema: 'oscuro' }],
      Sector: [], Via: [], Deportiva: [], Via_Larga: [], Otro: []
    };
  }

  let cache = null;

  function cargar() {
    if (cache) return cache;
    let datos = null;
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
      if (raw) datos = JSON.parse(raw);
    } catch (e) { datos = null; }
    if (datos) {
      try { validar(datos); cache = datos; } catch (e) { cache = null; }
      if (!cache) {
        // Datos dañados: se guarda copia por si hay que recuperarlos a mano.
        try { localStorage.setItem(KEY + '_dañada', raw); } catch (e) { /* sin espacio */ }
      }
    }
    if (!cache) cache = vacia();
    return cache;
  }

  function guardar() {
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
    } catch (e) {
      cache = null; // se vuelve a leer lo último guardado
      throw new Error('No se pudo guardar: el almacenamiento del dispositivo está lleno o no disponible.');
    }
  }

  /* ---------- Validación (las mismas reglas que el esquema SQL) ---------- */
  function fail(msg) { throw new Error(msg); }
  const esEntero = (n) => Number.isInteger(n);
  const esTexto = (t) => typeof t === 'string' && t.trim() !== '';
  const esFecha = (f) => {
    if (typeof f !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return false;
    const d = new Date(f + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === f;
  };
  const esBit = (b) => b === 0 || b === 1;

  // Copias antiguas guardaban encadenada/a_vista en Via_Larga: ya no existen ahí.
  function normalizar(d) {
    if (d && Array.isArray(d.Via_Larga)) {
      d.Via_Larga.forEach(function (r) { delete r.encadenada; delete r.a_vista; });
    }
  }

  function validar(d) {
    normalizar(d);
    if (!d || typeof d !== 'object') fail('El archivo no tiene el formato de CragLog.');
    ['Usuario', 'Sector', 'Via', 'Deportiva', 'Via_Larga', 'Otro'].forEach((t) => {
      if (!Array.isArray(d[t])) fail('Falta la tabla ' + t + '.');
    });

    if (d.Usuario.length !== 1 || d.Usuario[0].id !== 1) fail('Usuario debe tener exactamente una fila.');
    if (!esTexto(d.Usuario[0].nombre)) fail('El usuario necesita un nombre.');
    if (!TEMAS.includes(d.Usuario[0].tema)) fail('Tema no válido.');

    const sectores = new Map();
    const nombres = new Set();
    d.Sector.forEach((s) => {
      if (!esEntero(s.id) || sectores.has(s.id)) fail('Sector con id no válido o repetido.');
      if (!esTexto(s.nombre)) fail('Hay un sector sin nombre.');
      const clave = s.nombre.trim().toLowerCase();
      if (nombres.has(clave)) fail('Sector repetido: ' + s.nombre);
      nombres.add(clave);
      sectores.set(s.id, s);
    });

    const vias = new Map();
    d.Via.forEach((v) => {
      if (!esEntero(v.id) || vias.has(v.id)) fail('Vía con id no válido o repetido.');
      if (!esTexto(v.nombre)) fail('Hay una vía sin nombre.');
      if (!sectores.has(v.id_sector)) fail('La vía "' + v.nombre + '" apunta a un sector que no existe.');
      if (!TIPOS.includes(v.tipo)) fail('Tipo de vía no válido en "' + v.nombre + '".');
      if (!esFecha(v.fecha_insert)) fail('Fecha no válida en "' + v.nombre + '".');
      vias.set(v.id, v);
    });

    const conFila = new Set();
    SUBTABLAS.forEach((tabla) => {
      d[tabla].forEach((r) => {
        const v = vias.get(r.id_via);
        if (!v) fail('Hay datos de ' + tabla + ' sin vía asociada.');
        if (TABLA_DE_TIPO[v.tipo] !== tabla) fail('La vía "' + v.nombre + '" está en la tabla ' + tabla + ' pero es de tipo ' + v.tipo + '.');
        if (conFila.has(r.id_via)) fail('La vía "' + v.nombre + '" tiene datos duplicados.');
        conFila.add(r.id_via);
        if (!esTexto(r.grado)) fail('Falta el grado de "' + v.nombre + '".');
        if (tabla === 'Deportiva') {
          if (!esBit(r.encadenada) || !esBit(r.a_vista)) fail('Encadenada/A vista no válidos en "' + v.nombre + '".');
          if (r.a_vista === 1 && r.encadenada === 0) fail('"' + v.nombre + '": una vía a vista tiene que estar encadenada.');
        }
        if (tabla === 'Via_Larga') {
          if (!esEntero(r.numeros_largos) || r.numeros_largos <= 0) fail('Nº de largos no válido en "' + v.nombre + '".');
          if (r.tiempo != null && (!esEntero(r.tiempo) || r.tiempo <= 0)) fail('Tiempo no válido en "' + v.nombre + '".');
        }
        if (tabla === 'Otro' && !esTexto(r.nombre_modalidad)) fail('Falta la modalidad de "' + v.nombre + '".');
      });
    });
    vias.forEach((v) => { if (!conFila.has(v.id)) fail('La vía "' + v.nombre + '" no tiene datos de su tipo.'); });

    // Contadores de AUTOINCREMENT: nunca por debajo del id más alto.
    d.seq = d.seq || {};
    d.seq.Sector = Math.max(d.seq.Sector || 0, ...d.Sector.map((s) => s.id), 0);
    d.seq.Via = Math.max(d.seq.Via || 0, ...d.Via.map((v) => v.id), 0);
  }

  const fotoValida = (f) => (typeof f === 'string' && f.startsWith('data:image/')) ? f : null;
  const limpio = (t) => (typeof t === 'string' && t.trim() !== '') ? t.trim() : null;

  /* ---------- Grados ---------- */
  // Igual que grado_orden en la vista SQL: 5a = 30 ... 9c+ = 59; otros formatos = null.
  function gradoOrden(g) {
    const m = /^([1-9])([abc])(\+?)$/.exec(g || '');
    return m ? (Number(m[1]) * 3 + (m[2].charCodeAt(0) - 97)) * 2 + (m[3] ? 1 : 0) : null;
  }

  /* ---------- Vista: una vía con su sector y su tabla por tipo (vista_via) ---------- */
  function vistaVia(v) {
    const t = cargar();
    const s = t.Sector.find((x) => x.id === v.id_sector);
    const d = t.Deportiva.find((x) => x.id_via === v.id);
    const l = t.Via_Larga.find((x) => x.id_via === v.id);
    const o = t.Otro.find((x) => x.id_via === v.id);
    const e = d || l || o;
    const grado = e ? e.grado : null;
    return {
      id: v.id, nombre: v.nombre, id_sector: v.id_sector, equipamiento: v.equipamiento,
      fecha_insert: v.fecha_insert, observaciones: v.observaciones, tipo: v.tipo,
      sector: s.nombre, ubicacion: s.ubicacion, sector_foto: s.foto,
      grado: grado,
      encadenada: d ? d.encadenada : null,
      a_vista: d ? d.a_vista : null,
      numeros_largos: l ? l.numeros_largos : null,
      tiempo: l ? l.tiempo : null,
      grado_obligado: l ? l.grado_obligado : null,
      nombre_modalidad: o ? o.nombre_modalidad : null,
      grado_orden: gradoOrden(grado)
    };
  }

  // ORDER BY grado_orden IS NULL, grado_orden DESC|ASC, fecha_insert DESC, id DESC
  function comparar(dir) {
    return (a, b) => {
      const an = a.grado_orden === null, bn = b.grado_orden === null;
      if (an !== bn) return an ? 1 : -1;
      if (!an && a.grado_orden !== b.grado_orden) return dir * (b.grado_orden - a.grado_orden);
      if (a.fecha_insert !== b.fecha_insert) return a.fecha_insert < b.fecha_insert ? 1 : -1;
      return b.id - a.id;
    };
  }

  function todasLasVias() { return cargar().Via.map(vistaVia); }

  /* =====================================================
     CONSULTAS (cada una equivale a un "-- name:" del SQL)
     ===================================================== */

  // listar_vias_desc / listar_vias_asc
  function listarVias(orden) {
    return todasLasVias().sort(comparar(orden === 'asc' ? -1 : 1));
  }

  // obtener_via
  function obtenerVia(id) {
    const v = cargar().Via.find((x) => x.id === Number(id));
    return v ? vistaVia(v) : null;
  }

  // top_vias
  function topVias(n) {
    return todasLasVias().filter((v) => v.grado_orden !== null).sort(comparar(1)).slice(0, n);
  }

  // resumen
  function resumen(mes) {
    const vias = cargar().Via;
    return {
      total: vias.length,
      deportiva: vias.filter((v) => v.tipo === 'Deportiva').length,
      via_larga: vias.filter((v) => v.tipo === 'Via_Larga').length,
      otro: vias.filter((v) => v.tipo === 'Otro').length,
      este_mes: vias.filter((v) => v.fecha_insert.slice(0, 7) === mes).length
    };
  }

  // distribucion_grados
  function distribucionGrados(n) {
    const cuenta = new Map();
    todasLasVias().filter((v) => v.grado_orden !== null).forEach((v) => {
      const c = cuenta.get(v.grado) || { grado: v.grado, grado_orden: v.grado_orden, n: 0 };
      c.n++;
      cuenta.set(v.grado, c);
    });
    return [...cuenta.values()].sort((a, b) => b.grado_orden - a.grado_orden).slice(0, n);
  }

  // actividad_mensual: devuelve 12 posiciones (enero..diciembre)
  function actividadMensual(anio) {
    const meses = new Array(12).fill(0);
    cargar().Via.forEach((v) => {
      if (v.fecha_insert.slice(0, 4) === String(anio)) meses[Number(v.fecha_insert.slice(5, 7)) - 1]++;
    });
    return meses;
  }

  // efectividad
  function efectividad() {
    const con = todasLasVias().filter((v) => v.encadenada !== null);
    return {
      con_estado: con.length,
      encadenadas: con.reduce((a, v) => a + v.encadenada, 0),
      a_vista: con.reduce((a, v) => a + v.a_vista, 0)
    };
  }

  // listar_sectores
  function listarSectores() {
    const t = cargar();
    return t.Sector
      .map((s) => ({
        id: s.id, nombre: s.nombre, foto: s.foto, ubicacion: s.ubicacion, descripcion: s.descripcion,
        num_vias: t.Via.filter((v) => v.id_sector === s.id).length
      }))
      .sort((a, b) => a.nombre.toLowerCase().localeCompare(b.nombre.toLowerCase()));
  }

  // top_sectores
  function topSectores(n) {
    return listarSectores()
      .filter((s) => s.num_vias > 0)
      .sort((a, b) => b.num_vias - a.num_vias || a.nombre.toLowerCase().localeCompare(b.nombre.toLowerCase()))
      .slice(0, n);
  }

  /* =====================================================
     ESCRITURAS
     ===================================================== */

  function obtenerUsuario() {
    return Object.assign({}, cargar().Usuario[0]);
  }

  function guardarUsuario(cambios) {
    const t = cargar();
    const u = Object.assign({}, t.Usuario[0]);
    if ('nombre' in cambios) {
      if (!esTexto(cambios.nombre)) fail('El nombre no puede estar vacío.');
      u.nombre = cambios.nombre.trim();
    }
    if ('foto' in cambios) u.foto = fotoValida(cambios.foto);
    if ('tema' in cambios) {
      if (!TEMAS.includes(cambios.tema)) fail('Tema no válido.');
      u.tema = cambios.tema;
    }
    t.Usuario[0] = u;
    guardar();
  }

  function crearSector(d) {
    const t = cargar();
    if (!esTexto(d.nombre)) fail('El sector necesita un nombre.');
    const nombre = d.nombre.trim();
    if (t.Sector.some((s) => s.nombre.toLowerCase() === nombre.toLowerCase())) fail('Ya existe un sector llamado "' + nombre + '".');
    const id = ++t.seq.Sector;
    t.Sector.push({ id, nombre, foto: fotoValida(d.foto), ubicacion: limpio(d.ubicacion), descripcion: limpio(d.descripcion) });
    guardar();
    return id;
  }

  // ON DELETE RESTRICT
  function borrarSector(id) {
    const t = cargar();
    const n = t.Via.filter((v) => v.id_sector === id).length;
    if (n > 0) fail('No se puede eliminar: el sector tiene ' + n + (n === 1 ? ' vía' : ' vías') + '. Elimina o cambia de sector esas vías primero.');
    t.Sector = t.Sector.filter((s) => s.id !== id);
    guardar();
  }

  // Comprueba los datos de una vía y los separa en fila de Via + fila de su tabla por tipo.
  function prepararVia(d) {
    const t = cargar();
    if (!esTexto(d.nombre)) fail('La vía necesita un nombre.');
    if (!t.Sector.some((s) => s.id === d.id_sector)) fail('Elige un sector.');
    if (!TIPOS.includes(d.tipo)) fail('Tipo de vía no válido.');
    if (!esFecha(d.fecha_insert)) fail('La fecha no es válida.');
    if (!esTexto(d.grado)) fail('Indica el grado.');

    const via = {
      nombre: d.nombre.trim(), id_sector: d.id_sector, equipamiento: limpio(d.equipamiento),
      fecha_insert: d.fecha_insert, observaciones: limpio(d.observaciones), tipo: d.tipo
    };
    const sub = { grado: d.grado.trim() };

    if (d.tipo === 'Deportiva') {
      sub.encadenada = d.encadenada ? 1 : 0;
      sub.a_vista = d.a_vista ? 1 : 0;
      if (sub.a_vista && !sub.encadenada) fail('Una vía a vista tiene que estar encadenada.');
    }
    if (d.tipo === 'Via_Larga') {
      if (!esEntero(d.numeros_largos) || d.numeros_largos <= 0) fail('El nº de largos tiene que ser un número mayor que 0.');
      if (d.tiempo != null && (!esEntero(d.tiempo) || d.tiempo <= 0)) fail('El tiempo no es válido.');
      sub.numeros_largos = d.numeros_largos;
      sub.tiempo = d.tiempo == null ? null : d.tiempo;
      sub.grado_obligado = limpio(d.grado_obligado);
    }
    if (d.tipo === 'Otro') {
      if (!esTexto(d.nombre_modalidad)) fail('Indica la modalidad.');
      sub.nombre_modalidad = d.nombre_modalidad.trim();
    }
    return { via, sub };
  }

  function quitarSubfilas(t, id) {
    SUBTABLAS.forEach((tabla) => { t[tabla] = t[tabla].filter((r) => r.id_via !== id); });
  }

  function crearVia(d) {
    const t = cargar();
    const { via, sub } = prepararVia(d);
    const id = ++t.seq.Via;
    t.Via.push(Object.assign({ id }, via));
    t[TABLA_DE_TIPO[via.tipo]].push(Object.assign({ id_via: id }, sub));
    guardar();
    return id;
  }

  function actualizarVia(id, d) {
    const t = cargar();
    const actual = t.Via.find((v) => v.id === id);
    if (!actual) fail('La vía ya no existe.');
    const { via, sub } = prepararVia(d);
    Object.assign(actual, via);
    quitarSubfilas(t, id);
    t[TABLA_DE_TIPO[via.tipo]].push(Object.assign({ id_via: id }, sub));
    guardar();
  }

  // ON DELETE CASCADE
  function borrarVia(id) {
    const t = cargar();
    t.Via = t.Via.filter((v) => v.id !== id);
    quitarSubfilas(t, id);
    guardar();
  }

  /* ---------- Copia de seguridad ---------- */
  function exportar() {
    return JSON.stringify(Object.assign({}, cargar(), { exportado: new Date().toISOString() }), null, 1);
  }

  function importar(texto) {
    let datos;
    try { datos = JSON.parse(texto); } catch (e) { fail('El archivo no es un JSON válido.'); }
    validar(datos);
    cache = datos;
    guardar();
  }

  return {
    gradoOrden,
    listarVias, obtenerVia, topVias, resumen, distribucionGrados, actividadMensual,
    efectividad, listarSectores, topSectores,
    obtenerUsuario, guardarUsuario, crearSector, borrarSector,
    crearVia, actualizarVia, borrarVia, exportar, importar
  };
})();
