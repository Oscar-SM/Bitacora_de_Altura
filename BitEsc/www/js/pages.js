/* =========================================================
   CRAGLOG · pages.js
   Un controlador por página. Cada <body> lleva data-page="..."
   y aquí se rellena con los datos que devuelve DB.
   ========================================================= */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = App.esc;
  const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
  const lugar = (v) => v.sector + (v.ubicacion ? ', ' + v.ubicacion : '');

  function mostrarError(elemento, mensaje) {
    elemento.textContent = mensaje;
    elemento.hidden = !mensaje;
  }

  /* ---------------------------------------------------------
     INICIO
     --------------------------------------------------------- */
  function inicio() {
    const usuario = DB.obtenerUsuario();
    const r = DB.resumen(App.hoy().slice(0, 7));
    const top = DB.topVias(7);

    $('saludo').textContent = '¡Hola, ' + usuario.nombre + '!';
    $('mensaje').textContent = r.total
      ? 'Llevas ' + plural(r.total, 'vía', 'vías') + ' en tu cuaderno. ¿Qué vas a encadenar hoy?'
      : 'Tu cuaderno está vacío. Añade tu primera vía con el botón naranja.';
    $('total').textContent = r.total;
    $('este-mes').textContent = r.este_mes;
    $('grado-max').textContent = top.length ? top[0].grado : '—';

    $('top-vias').innerHTML = top.length
      ? top.map(function (v) {
          const tipo = App.TIPO[v.tipo];
          return '<a class="route" href="./view/detalle-via.html?id=' + v.id + '">' +
            '<div class="grade">' + esc(v.grado) + '</div>' +
            '<div class="route-info"><h4>' + esc(v.nombre) + '</h4>' +
            '<p class="place">' + App.ICONO.pin + esc(lugar(v)) + '</p></div>' +
            '<div class="route-meta"><time>' + App.fechaCorta(v.fecha_insert) + '</time>' +
            '<span class="badge ' + tipo.badge + '">' + tipo.etiqueta + '</span></div></a>';
        }).join('')
      : '<p class="vacio">Aún no hay vías con grado para mostrar. <a href="./view/nueva-via.html">Añadir una vía</a></p>';
  }

  /* ---------------------------------------------------------
     MIS VÍAS
     --------------------------------------------------------- */
  function misVias() {
    let orden = 'desc';
    let tipo = 'todas';
    let texto = '';

    function tarjeta(v) {
      const t = App.TIPO[v.tipo];
      return '<a href="detalle-via.html?id=' + v.id + '" class="log-card" data-type="' + t.clave + '">' +
        '<div><h4>' + esc(v.nombre) + '</h4><p class="place">' + App.ICONO.pin + esc(v.sector) + '</p></div>' +
        '<span class="grade-tag">' + esc(v.grado) + '</span>' +
        '<div class="tags"><span class="badge ' + t.badge + '">' + t.etiqueta + '</span>' + App.chipsEstado(v) + '</div></a>';
    }

    function pintar() {
      const todas = DB.listarVias(orden);
      const q = texto.trim().toLowerCase();
      const visibles = todas.filter(function (v) {
        return (tipo === 'todas' || App.TIPO[v.tipo].clave === tipo) &&
          (!q || (v.nombre + ' ' + v.sector).toLowerCase().includes(q));
      });
      $('subtitulo').textContent = plural(todas.length, 'vía registrada', 'vías registradas');
      $('lista').innerHTML = visibles.length
        ? visibles.map(tarjeta).join('')
        : '<p class="vacio">' + (todas.length
            ? 'Ninguna vía coincide con el filtro.'
            : 'Aún no has registrado ninguna vía. <a href="nueva-via.html">Añadir la primera</a>') + '</p>';
    }

    document.querySelector('.chips').addEventListener('change', function (e) {
      tipo = e.target.id.replace('f-', '');
      pintar();
    });
    $('buscar').addEventListener('input', function (e) { texto = e.target.value; pintar(); });
    $('orden').addEventListener('click', function () {
      orden = orden === 'desc' ? 'asc' : 'desc';
      $('orden').querySelector('.ico:last-child').style.transform = orden === 'asc' ? 'rotate(180deg)' : '';
      pintar();
    });
    pintar();
  }

  /* ---------------------------------------------------------
     DETALLE DE VÍA
     --------------------------------------------------------- */
  function detalle() {
    const via = DB.obtenerVia(App.param('id'));
    const cont = $('detalle');

    if (!via) {
      $('registro').textContent = '';
      cont.innerHTML = '<p class="vacio">No se encontró esta vía. <a href="mis-vias.html">Volver a Mis Vías</a></p>';
      return;
    }

    const tipo = App.TIPO[via.tipo];
    $('registro').textContent = 'Registro #' + via.id;

    const fila = (nombre, valor) => '<div class="kv"><span>' + nombre + '</span><div class="kv-value"><strong>' + esc(valor) + '</strong></div></div>';
    const filaEstado = (nombre, si, claseSi, chipSi, chipNo) =>
      '<div class="kv"><span>' + nombre + '</span><div class="kv-value">' +
      (si ? '<strong class="' + claseSi + '">SÍ</strong>' + chipSi : '<strong>NO</strong>' + chipNo) +
      '</div></div>';

    let html =
      '<section class="cover photo"' + App.estiloFoto(via.sector_foto) + '>' +
        '<div class="cover-info"><span class="thumb photo"' + App.estiloFoto(via.sector_foto) + '></span>' +
        '<div><h2>' + esc(via.nombre) + '</h2><p>' + esc(via.ubicacion ? via.sector + ' (' + via.ubicacion + ')' : via.sector) + '</p></div>' +
        '<span class="badge ' + tipo.badge + '">' + tipo.etiqueta + '</span></div></section>' +
      '<section class="info-row">' +
        '<div class="info-box"><span class="stat-label">GRADO</span><strong class="info-value orange">' + esc(via.grado) + '</strong></div>' +
        '<div class="info-box"><span class="stat-label">FECHA</span><strong class="info-value">' + App.fechaDetalle(via.fecha_insert) + '</strong></div>' +
      '</section>';

    if (via.encadenada !== null) {
      html += '<section class="panel"><h2 class="panel-title">ESTADO DEL PEGUE</h2>' +
        filaEstado('Encadenada', via.encadenada, 'yes',
          '<span class="status status--ok">' + App.ICONO.ok + 'Encadenada</span>',
          '<span class="status status--fail">' + App.ICONO.fallo + 'No encadenada</span>') +
        filaEstado('A vista', via.a_vista, 'onsight',
          '<span class="status status--onsight">' + App.ICONO.vista + 'A vista</span>', '') +
        '</section>';
    }

    let filas = fila('Equipamiento', via.equipamiento || '—');
    if (via.tipo === 'Via_Larga') {
      filas += fila('Nº de largos', via.numeros_largos) +
        fila('Tiempo empleado', App.verTiempo(via.tiempo)) +
        fila('Grado obligado', via.grado_obligado || '—');
    }
    if (via.tipo === 'Otro') filas += fila('Modalidad', via.nombre_modalidad);
    html += '<section class="panel"><h2 class="panel-title">DETALLES</h2>' + filas + '</section>';

    html += '<section class="panel"><h2 class="panel-title">NOTAS Y COMENTARIOS</h2>' +
      '<p class="notes">' + esc(via.observaciones || 'Sin notas.') + '</p></section>' +
      '<div class="btn-row">' +
        '<a href="nueva-via.html?id=' + via.id + '" class="btn btn--ghost">' +
          '<svg class="ico" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>Editar Vía</a>' +
        '<button type="button" class="btn btn--danger" id="borrar">' + App.ICONO.fallo + 'Eliminar</button>' +
      '</div>';

    cont.innerHTML = html;

    $('borrar').addEventListener('click', function () {
      App.confirmar({
        titulo: '¿Seguro que quieres eliminar la vía?',
        mensaje: '"' + via.nombre + '" se borrará para siempre. No se puede deshacer.',
        textoOk: 'Eliminar',
        peligro: true
      }).then(function (acepta) {
        if (!acepta) return;
        DB.borrarVia(via.id);
        location.href = 'mis-vias.html';
      });
    });
  }

  /* ---------------------------------------------------------
     NUEVA VÍA / EDITAR VÍA
     --------------------------------------------------------- */
  function nuevaVia() {
    const editarId = Number(App.param('id')) || null;
    const sectores = DB.listarSectores();
    const existeOpcion = (select, valor) => [...select.options].some((o) => o.value === valor);

    // Sectores desde la base de datos
    const selectSector = $('sector');
    selectSector.innerHTML = '<option value="" selected disabled>' +
      (sectores.length ? 'Seleccionar sector...' : 'Aún no hay sectores') + '</option>' +
      sectores.map((s) => '<option value="' + s.id + '">' + esc(s.nombre) + '</option>').join('');
    $('sin-sectores').hidden = sectores.length > 0;

    // Muestra solo los bloques del tipo elegido (data-tipo="deportiva larga"...)
    function mostrarTipo() {
      const tipo = document.querySelector('input[name="tipo"]:checked').value;
      document.querySelectorAll('[data-tipo]').forEach(function (bloque) {
        bloque.hidden = !bloque.dataset.tipo.split(' ').includes(tipo);
      });
    }
    document.querySelectorAll('input[name="tipo"]').forEach((r) => r.addEventListener('change', mostrarTipo));

    // Regla de la base de datos: a vista implica encadenada
    const encadenada = $('chk-encadenada');
    const aVista = $('chk-avista');
    aVista.addEventListener('change', () => { if (aVista.checked) encadenada.checked = true; });
    encadenada.addEventListener('change', () => { if (!encadenada.checked) aVista.checked = false; });

    $('fecha').value = App.hoy();

    // Modo edición: se rellena con los datos guardados
    if (editarId) {
      const v = DB.obtenerVia(editarId);
      if (!v) { location.replace('mis-vias.html'); return; }
      $('titulo').textContent = 'Editar Vía';
      $('subtitulo').textContent = 'Modificar registro #' + v.id;
      $('guardar').textContent = 'Guardar cambios';
      $('nombre').value = v.nombre;
      selectSector.value = String(v.id_sector);
      if (v.equipamiento && !existeOpcion($('equipo'), v.equipamiento)) {
        $('equipo').add(new Option(v.equipamiento, v.equipamiento));
      }
      if (v.equipamiento) $('equipo').value = v.equipamiento;
      $('fecha').value = v.fecha_insert;
      $('notas').value = v.observaciones || '';
      $('t-' + App.TIPO[v.tipo].clave).checked = true;
      if (v.encadenada !== null) {
        encadenada.checked = v.encadenada === 1;
        aVista.checked = v.a_vista === 1;
      }
      const poner = (select, valor) => {
        if (!existeOpcion(select, valor)) select.add(new Option(valor, valor));
        select.value = valor;
      };
      if (v.tipo === 'Deportiva') poner($('grado-dep'), v.grado);
      if (v.tipo === 'Via_Larga') {
        poner($('grado'), v.grado);
        $('largos').value = v.numeros_largos;
        $('obligado').value = v.grado_obligado || '';
        $('tiempo').value = v.tiempo == null ? '' : App.verTiempo(v.tiempo);
      }
      if (v.tipo === 'Otro') {
        $('modalidad').value = v.nombre_modalidad;
        $('grado-otro').value = v.grado;
      }
    }
    mostrarTipo();

    $('form').addEventListener('submit', function (e) {
      e.preventDefault();
      mostrarError($('error'), '');
      try {
        const tipo = App.TIPO_DE_CLAVE[document.querySelector('input[name="tipo"]:checked').value];
        const d = {
          nombre: $('nombre').value,
          id_sector: Number(selectSector.value),
          equipamiento: $('equipo').value,
          fecha_insert: $('fecha').value,
          observaciones: $('notas').value,
          tipo: tipo
        };
        if (tipo === 'Deportiva') {
          d.grado = $('grado-dep').value;
          d.encadenada = encadenada.checked;
          d.a_vista = aVista.checked;
        }
        if (tipo === 'Via_Larga') {
          const minutos = App.leerTiempo($('tiempo').value);
          if (Number.isNaN(minutos)) throw new Error('El tiempo no es válido. Prueba con 7h 45m o solo minutos.');
          d.grado = $('grado').value;
          d.numeros_largos = Number($('largos').value);
          d.tiempo = minutos;
          d.grado_obligado = $('obligado').value;
        }
        if (tipo === 'Otro') {
          d.nombre_modalidad = $('modalidad').value;
          d.grado = $('grado-otro').value;
        }
        let id = editarId;
        if (editarId) DB.actualizarVia(editarId, d);
        else id = DB.crearVia(d);
        location.href = 'detalle-via.html?id=' + id;
      } catch (err) {
        mostrarError($('error'), err.message);
        $('error').scrollIntoView({ block: 'center' });
      }
    });
  }

  /* ---------------------------------------------------------
     ESTADÍSTICAS
     --------------------------------------------------------- */
  function estadisticas() {
    const anio = new Date().getFullYear();
    const r = DB.resumen(App.hoy().slice(0, 7));
    $('k-total').textContent = r.total;
    $('k-deportiva').textContent = r.deportiva;
    $('k-larga').textContent = r.via_larga;
    $('k-otros').textContent = r.otro;

    // Distribución de grados (barras: ancho relativo al grado más repetido)
    const grados = DB.distribucionGrados(8);
    const maxGrado = Math.max(1, ...grados.map((g) => g.n));
    const calor = (orden) => orden >= DB.gradoOrden('8a') ? ' bar-row--hot' : orden >= DB.gradoOrden('7a') ? ' bar-row--mid' : '';
    $('grados').innerHTML = grados.length
      ? grados.map(function (g) {
          return '<div class="bar-row' + calor(g.grado_orden) + '"><span class="bar-label">' + esc(g.grado) + '</span>' +
            '<div class="bar"><i style="--w:' + Math.round(g.n / maxGrado * 100) + '%"></i></div>' +
            '<span class="bar-num">' + g.n + '</span></div>';
        }).join('')
      : '<p class="vacio">Aún no hay vías con grado.</p>';

    // Actividad mensual del año en curso
    const nombresMes = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const meses = DB.actividadMensual(anio);
    const maxMes = Math.max(...meses);
    $('titulo-meses').textContent = 'Actividad mensual (vías registradas en ' + anio + ')';
    $('meses').innerHTML = meses.map(function (n, i) {
      const alto = maxMes ? Math.max(4, Math.round(n / maxMes * 100)) : 4;
      return '<div class="month' + (maxMes && n === maxMes ? ' on' : '') + '" title="' + n + '">' +
        '<div class="col"><i style="--h:' + alto + '%"></i></div><span>' + nombresMes[i] + '</span></div>';
    }).join('');

    // Anillos
    const e = DB.efectividad();
    const pct = (n) => e.con_estado ? Math.round(n / e.con_estado * 100) : 0;
    const pEnc = pct(e.encadenadas), pVista = pct(e.a_vista);
    $('pct-enc').textContent = pEnc + '%';
    $('anillo-enc').style.setProperty('--p', pEnc);
    $('pct-vista').textContent = pVista + '%';
    $('anillo-vista').style.setProperty('--p', pVista);

    // Escuelas más visitadas
    const top = DB.topSectores(3);
    $('escuelas').innerHTML = top.length
      ? top.map(function (s) {
          return '<div class="school"><span class="photo"' + App.estiloFoto(s.foto) + '></span>' +
            '<div class="school-info"><strong>' + esc(s.nombre) + '</strong><small>' + esc(s.ubicacion || '') + '</small></div>' +
            '<span class="count">' + plural(s.num_vias, 'vía', 'vías') + '</span></div>';
        }).join('')
      : '<p class="vacio">Aún no hay vías registradas.</p>';
  }

  /* ---------------------------------------------------------
     PERFIL
     --------------------------------------------------------- */
  function perfil() {
    const usuario = DB.obtenerUsuario();
    const aviso = (texto, esError) => {
      $('aviso').textContent = texto;
      $('aviso').className = esError ? 'error' : 'notes';
      $('aviso').hidden = !texto;
    };

    function pintarCabecera(u) {
      $('nombre-mostrado').textContent = u.nombre;
      $('nombre').value = u.nombre;
      const foto = App.fotoSegura(u.foto);
      $('avatar').classList.toggle('avatar--foto', !!foto);
      $('avatar').style.backgroundImage = foto ? "url('" + foto + "')" : '';
      const sector = DB.topSectores(1)[0];
      $('descripcion').textContent = 'Escalador local' + (sector ? ' • ' + sector.nombre : '');
    }
    pintarCabecera(usuario);

    // Nombre
    $('nombre').addEventListener('change', function () {
      try {
        DB.guardarUsuario({ nombre: $('nombre').value });
        pintarCabecera(DB.obtenerUsuario());
        aviso('', false);
      } catch (err) {
        aviso(err.message, true);
        $('nombre').value = DB.obtenerUsuario().nombre;
      }
    });

    // Foto de perfil
    $('foto-input').addEventListener('change', function (e) {
      const archivo = e.target.files[0];
      if (!archivo) return;
      App.imagenADataURL(archivo, 400)
        .then(function (foto) { DB.guardarUsuario({ foto: foto }); pintarCabecera(DB.obtenerUsuario()); aviso('', false); })
        .catch(function (err) { aviso(err.message, true); });
      e.target.value = '';
    });

    // Tema
    const radio = $('th-' + usuario.tema);
    if (radio) radio.checked = true;
    document.querySelectorAll('input[name="tema"]').forEach(function (r) {
      r.addEventListener('change', function () {
        DB.guardarUsuario({ tema: r.value });
        App.aplicarTema(r.value);
      });
    });

    // Copia de seguridad
    $('exportar').addEventListener('click', function () {
      App.descargar('craglog-copia-' + App.hoy() + '.json', DB.exportar());
      aviso('Copia de seguridad generada.', false);
    });
    $('importar').addEventListener('click', function () { $('importar-input').click(); });
    $('importar-input').addEventListener('change', function (e) {
      const archivo = e.target.files[0];
      e.target.value = '';
      if (!archivo) return;
      archivo.text().then(function (texto) {
        return App.confirmar({
          titulo: '¿Importar esta copia de seguridad?',
          mensaje: 'Se reemplazarán todos tus datos actuales por los del archivo.',
          textoOk: 'Importar',
          peligro: true
        }).then(function (acepta) {
          if (!acepta) return;
          DB.importar(texto);
          location.reload();
        });
      }).catch(function (err) { aviso(err.message, true); });
    });
  }

  /* ---------------------------------------------------------
     SECTORES
     --------------------------------------------------------- */
  function sectores() {
    let foto = null;

    function pintar() {
      const lista = DB.listarSectores();
      $('contador').textContent = plural(lista.length, 'Escuela', 'Escuelas');
      $('lista').innerHTML = lista.length
        ? lista.map(function (s) {
            const detalle = plural(s.num_vias, 'vía', 'vías') + (s.ubicacion ? ' · ' + s.ubicacion : '');
            return '<article class="sector"><span class="photo"' + App.estiloFoto(s.foto) + '></span>' +
              '<div class="sector-info"><h4>' + esc(s.nombre) + '</h4><p>' + esc(detalle) + '</p>' +
              (s.descripcion ? '<p>' + esc(s.descripcion) + '</p>' : '') + '</div>' +
              '<button type="button" class="delete-btn" data-id="' + s.id + '" aria-label="Eliminar ' + esc(s.nombre) + '">' + App.ICONO.borrar + '</button></article>';
          }).join('')
        : '<p class="vacio">Aún no tienes sectores. Añade el primero con el formulario.</p>';
    }

    $('lista').addEventListener('click', function (e) {
      const boton = e.target.closest('.delete-btn');
      if (!boton) return;
      const s = DB.listarSectores().find((x) => x.id === Number(boton.dataset.id));
      if (!s) return;
      App.confirmar({
        titulo: '¿Seguro que quieres eliminar el sector?',
        mensaje: '"' + s.nombre + '" se borrará para siempre. No se puede deshacer.',
        textoOk: 'Eliminar',
        peligro: true
      }).then(function (acepta) {
        if (!acepta) return;
        try {
          DB.borrarSector(s.id);
          mostrarError($('error-lista'), '');
          pintar();
        } catch (err) {
          mostrarError($('error-lista'), err.message);
        }
      });
    });

    $('foto').addEventListener('change', function (e) {
      const archivo = e.target.files[0];
      if (!archivo) return;
      App.imagenADataURL(archivo, 800)
        .then(function (data) { foto = data; $('foto-nombre').textContent = 'Foto seleccionada: ' + archivo.name; mostrarError($('error'), ''); })
        .catch(function (err) { foto = null; $('foto-nombre').textContent = 'Formatos JPG o PNG (Max 5MB)'; mostrarError($('error'), err.message); });
    });

    $('form').addEventListener('submit', function (e) {
      e.preventDefault();
      try {
        DB.crearSector({
          nombre: $('escuela').value,
          ubicacion: $('ubicacion').value,
          descripcion: $('descripcion').value,
          foto: foto
        });
        $('form').reset();
        foto = null;
        $('foto-nombre').textContent = 'Formatos JPG o PNG (Max 5MB)';
        mostrarError($('error'), '');
        mostrarError($('error-lista'), '');
        pintar();
      } catch (err) {
        mostrarError($('error'), err.message);
      }
    });

    pintar();
  }

  const paginas = {
    inicio: inicio, 'mis-vias': misVias, detalle: detalle, 'nueva-via': nuevaVia,
    estadisticas: estadisticas, perfil: perfil, sectores: sectores
  };
  const pagina = paginas[document.body.dataset.page];
  if (pagina) pagina();
})();
