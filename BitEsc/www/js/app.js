/* =========================================================
   CRAGLOG · app.js
   Utilidades compartidas por todas las páginas.
   Se carga en el <head> (después de db.js) para aplicar el
   tema antes de que se pinte la página.
   ========================================================= */
const App = (function () {
  'use strict';

  // Tema guardado en Usuario.tema
  function aplicarTema(tema) {
    document.documentElement.dataset.tema = tema;
  }
  aplicarTema(DB.obtenerUsuario().tema);

  /* ---------- Texto ---------- */
  function esc(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Parámetro de la URL (?id=3)
  function param(nombre) {
    return new URLSearchParams(location.search).get(nombre);
  }

  /* ---------- Fechas (siempre AAAA-MM-DD, hora local) ---------- */
  function iso(d) {
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  const hoy = () => iso(new Date());
  const ayer = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d); };

  // "Hoy", "Ayer" o dd/mm/aaaa
  function fechaCorta(f) {
    if (f === hoy()) return 'Hoy';
    if (f === ayer()) return 'Ayer';
    return f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4);
  }
  // dd/mm/aa
  function fechaDetalle(f) {
    return f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(2, 4);
  }

  /* ---------- Tiempo de una vía larga (se guarda en minutos) ---------- */
  // Acepta "7h 45m", "7h", "45m", "7:45" o solo minutos ("465"). Vacío = null.
  function leerTiempo(texto) {
    const t = String(texto || '').trim().toLowerCase();
    if (t === '') return null;
    let m;
    if ((m = /^(\d+)\s*h(?:\s*(\d+)\s*m?)?$/.exec(t))) return Number(m[1]) * 60 + Number(m[2] || 0);
    if ((m = /^(\d+):(\d{1,2})$/.exec(t))) return Number(m[1]) * 60 + Number(m[2]);
    if ((m = /^(\d+)\s*m?$/.exec(t))) return Number(m[1]);
    return NaN;
  }
  function verTiempo(min) {
    if (min == null) return '—';
    const h = Math.floor(min / 60), m = min % 60;
    if (h && m) return h + 'h ' + m + 'm';
    return h ? h + 'h' : m + 'm';
  }

  /* ---------- Tipos de vía ---------- */
  const TIPO = {
    Deportiva: { clave: 'deportiva', etiqueta: 'DEPORTIVA', badge: 'badge--sport' },
    Via_Larga: { clave: 'larga', etiqueta: 'VÍA LARGA', badge: 'badge--long' },
    Otro:      { clave: 'otros', etiqueta: 'OTROS', badge: 'badge--other' }
  };
  const TIPO_DE_CLAVE = { deportiva: 'Deportiva', larga: 'Via_Larga', otros: 'Otro' };

  /* ---------- Iconos (los mismos SVG de las páginas) ---------- */
  const ico = (trazo) => '<svg class="ico" viewBox="0 0 24 24">' + trazo + '</svg>';
  const ICONO = {
    pin: ico('<path d="M12 22s8-7 8-12a8 8 0 10-16 0c0 5 8 12 8 12z"/><circle cx="12" cy="10" r="3"/>'),
    ok: ico('<path d="M5 13l4 4L19 7"/>'),
    fallo: ico('<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>'),
    vista: ico('<path d="M2 20L9 6l4 7 3-4 6 11z"/>'),
    borrar: ico('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>')
  };

  // Chips de estado de una vía (solo Deportiva y Vía larga tienen estado)
  function chipsEstado(via) {
    if (via.encadenada === null) return '';
    const chips = [via.encadenada
      ? '<span class="status status--ok">' + ICONO.ok + 'Encadenada</span>'
      : '<span class="status status--fail">' + ICONO.fallo + 'No encadenada</span>'];
    if (via.a_vista) chips.push('<span class="status status--onsight">' + ICONO.vista + 'A vista</span>');
    return '<div class="status-group">' + chips.join('') + '</div>';
  }

  /* ---------- Fotos ---------- */
  // Solo se aceptan imágenes en formato data URL
  const fotoSegura = (f) => (typeof f === 'string' && f.startsWith('data:image/')) ? f : '';

  // Atributo style para pintar una foto como fondo (vacío si no hay foto)
  function estiloFoto(f) {
    const s = fotoSegura(f);
    return s ? ' style="background-image:url(\'' + s + '\')"' : '';
  }

  // Reduce una imagen elegida por el usuario para que ocupe poco al guardarla
  function imagenADataURL(archivo, maxLado) {
    maxLado = maxLado || 800;
    return new Promise(function (resolve, reject) {
      if (!archivo || !/^image\/(png|jpeg)$/.test(archivo.type)) {
        reject(new Error('Elige una imagen JPG o PNG.'));
        return;
      }
      if (archivo.size > 5 * 1024 * 1024) {
        reject(new Error('La imagen pesa más de 5 MB.'));
        return;
      }
      const lector = new FileReader();
      lector.onerror = function () { reject(new Error('No se pudo leer la imagen.')); };
      lector.onload = function () {
        const img = new Image();
        img.onerror = function () { reject(new Error('No se pudo abrir la imagen.')); };
        img.onload = function () {
          const escala = Math.min(1, maxLado / Math.max(img.width, img.height));
          const lienzo = document.createElement('canvas');
          lienzo.width = Math.round(img.width * escala);
          lienzo.height = Math.round(img.height * escala);
          lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
          resolve(lienzo.toDataURL('image/jpeg', 0.75));
        };
        img.src = lector.result;
      };
      lector.readAsDataURL(archivo);
    });
  }

  /* ---------- Ventana de confirmación con el diseño de la app ---------- */
  // Devuelve una promesa: true si el usuario acepta, false si cancela
  // (botón Cancelar, tecla Escape o toque fuera de la ventana).
  function confirmar(opciones) {
    return new Promise(function (resolve) {
      const anterior = document.activeElement;
      const fondo = document.createElement('div');
      fondo.className = 'modal-fondo';
      fondo.innerHTML =
        '<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="modal-titulo" aria-describedby="modal-texto">' +
          '<h2 id="modal-titulo">' + esc(opciones.titulo) + '</h2>' +
          '<p id="modal-texto">' + esc(opciones.mensaje || '') + '</p>' +
          '<div class="btn-row">' +
            '<button type="button" class="btn btn--ghost" id="modal-cancelar">Cancelar</button>' +
            '<button type="button" class="btn ' + (opciones.peligro ? 'btn--danger' : 'btn--primary') + '" id="modal-ok">' + esc(opciones.textoOk || 'Aceptar') + '</button>' +
          '</div>' +
        '</div>';
      const cancelar = fondo.querySelector('#modal-cancelar');
      const ok = fondo.querySelector('#modal-ok');

      function cerrar(respuesta) {
        document.removeEventListener('keydown', teclas);
        fondo.remove();
        if (anterior && anterior.focus) anterior.focus();
        resolve(respuesta);
      }
      function teclas(e) {
        if (e.key === 'Escape') { cerrar(false); return; }
        if (e.key === 'Tab') { // el foco se queda dentro de la ventana
          e.preventDefault();
          (document.activeElement === cancelar ? ok : cancelar).focus();
        }
      }
      fondo.addEventListener('click', function (e) { if (e.target === fondo) cerrar(false); });
      cancelar.addEventListener('click', function () { cerrar(false); });
      ok.addEventListener('click', function () { cerrar(true); });
      document.addEventListener('keydown', teclas);
      document.body.appendChild(fondo);
      cancelar.focus();
    });
  }

  /* ---------- Descargar un archivo de texto ---------- */
  function descargar(nombre, texto) {
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(function () { URL.revokeObjectURL(enlace.href); }, 1000);
  }

  return {
    aplicarTema, esc, param, hoy, fechaCorta, fechaDetalle, leerTiempo, verTiempo,
    TIPO, TIPO_DE_CLAVE, ICONO, chipsEstado, fotoSegura, estiloFoto, imagenADataURL, confirmar, descargar
  };
})();
