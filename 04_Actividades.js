/*******************************************************************
 * JMV — TESORERÍA · Hojas de actividad
 *
 * Todo se crea desde la ventana «Nueva actividad, partida o subpartida»
 * (Partidas.html; en el panel, grupo «Presupuesto y actividades»):
 *
 *   - Actividad: una hoja "Act · <título>" para un par de partidas (una
 *     de ingresos y otra de gastos; puede faltar una de las dos).
 *   - Financiación: la misma hoja ("Fin · <título>") para una actividad
 *     con fin lucrativo, con partidas de la sección 3 y otras
 *     subpartidas por defecto (ACT.TIPOS).
 *     En las dos, por defecto crea también sus partidas en el
 *     Presupuesto: el primer número libre a la vez en I y G de la
 *     sección 2 o 3, con el título como descripción y sin importe
 *     (siguientePartidaLibre(), añadirPartida()). También se puede
 *     elegir una partida que ya exista.
 *   - Partida: de cualquier sección, de ingresos, de gastos o la pareja,
 *     con su importe. En las secciones 2 y 3 crea también su hoja si se
 *     deja marcada la casilla (planDePartida()).
 *   - Subpartida: va a la hoja de su partida; una partida sin hoja la
 *     estrena, sea de la sección que sea (planDeSubpartida()).
 *
 * La hoja tiene:
 *
 *   - Resumen: presupuestado (de Presupuesto), real (de Caja) y
 *     diferencia, de ingresos, gastos y balance.
 *   - Subpartidas: código, descripción y presupuesto se escriben aquí;
 *     el real sale de Caja. Por defecto, en una actividad, las de la
 *     partida de gastos con A (Alojamiento), M (Manutención),
 *     T (Transporte) y MT (Material): G21A, G21M…; en una de
 *     financiación, V (Ventas) en ingresos y MT (Material) y
 *     P (Promoción) en gastos: I31V, G31MT, G31P. Son las que luego se
 *     ofrecen en Caja.
 *   - Movimientos: los asientos de Caja de esas partidas, con FILTER.
 *
 * Todo lo copiado está protegido. Las columnas a partir de la N son
 * libres para cálculos de la actividad. Ojo: los movimientos se
 * recalculan, así que una columna libre debe ser una FÓRMULA de su fila
 * (=J28*2), no un dato tecleado: si entra un asiento anterior en Caja,
 * las filas bajan y un dato tecleado quedaría al lado de otro asiento.
 *
 * La hoja se reconoce por sus metadatos (ACT.META), no por su nombre:
 * se puede renombrar. El valor del metadato es el tipo ('financiacion';
 * '1' es una actividad, como las creadas antes de que hubiera tipos).
 *******************************************************************/

const ACT = {
  META: 'tesoreria.actividad',
  CELDA_TITULO: 'B1', CELDA_INGRESOS: 'B2', CELDA_GASTOS: 'B3',
  FILA_SUB_CAB: 10, PRIMERA_SUB: 11, FILAS_SUB: 12,
  FILA_SIN_SUB: 23,   // 23: ingresos sin subpartida; 24: gastos sin subpartida
  FILA_MOV_TITULO: 26, FILA_MOV_CAB: 27, PRIMERA_MOV: 28,
  COLUMNAS_MOV: ['ID Transacción', 'Fecha', 'Fecha de pago', 'Concepto Banco', 'Descripción', 'Partida',
                 'Subpartida', 'ID socio', 'Proveedor', 'Cantidad', 'Factura', 'Método de pago'],
  PRIMERA_COLUMNA_LIBRE: 14,   // N
  COLUMNAS: 40,
  // Por tipo de hoja. seccion: partidas existentes que se ofrecen ('' =
  // todas). seccionNueva: donde se crean sus partidas nuevas. Las
  // subpartidas son sufijos del código de la partida.
  NUEVA: '+nueva',   // valor del desplegable: crear la partida
  TIPOS: {
    actividad: {
      meta: '1', prefijo: 'Act · ', etiqueta: 'Actividad',
      seccion: '', seccionNueva: 2, ejemplo: 'Convivencia de otoño',
      subpartidas: { ingresos: [], gastos: [['A', 'Alojamiento'], ['M', 'Manutención'], ['T', 'Transporte'], ['MT', 'Material']] },
      textoSubpartidas: 'Crear las subpartidas de gastos por defecto (Alojamiento, Manutención, Transporte y Material)'
    },
    financiacion: {
      meta: 'financiacion', prefijo: 'Fin · ', etiqueta: 'Actividad de financiación',
      seccion: '3.', seccionNueva: 3, ejemplo: 'Lotería de Navidad',
      subpartidas: { ingresos: [['V', 'Ventas']], gastos: [['MT', 'Material'], ['P', 'Promoción']] },
      textoSubpartidas: 'Crear las subpartidas por defecto (Ventas en ingresos; Material y Promoción en gastos)'
    }
  }
};

/** Tipo de hoja ('actividad' o 'financiacion') a partir del valor del metadato. */
function tipoDeActividad(valorMeta) {
  return Object.keys(ACT.TIPOS).find(k => ACT.TIPOS[k].meta === String(valorMeta)) || 'actividad';
}

/** [[código, descripción]] de las subpartidas por defecto de una hoja nueva. Pura. */
function subpartidasPorDefecto(tipo, ing, gas) {
  const s = ACT.TIPOS[tipo].subpartidas;
  return (ing ? s.ingresos.map(x => [ing + x[0], x[1]]) : [])
    .concat(gas ? s.gastos.map(x => [gas + x[0], x[1]]) : []);
}

function esHojaDeActividad(h) {
  try { return h.getDeveloperMetadata().some(m => m.getKey() === ACT.META); }
  catch (e) { return false; }
}

/** [{ hoja, nombre, tipo, titulo, ingresos, gastos, subpartidas: [{ codigo, descripcion, presupuesto }] }] */
function hojasDeActividad(ss) {
  return (ss || libro()).getSheets().filter(esHojaDeActividad).map(h => {
    const meta = h.getDeveloperMetadata().find(m => m.getKey() === ACT.META);
    const cab = h.getRange('B1:B3').getValues();
    const subs = h.getRange(ACT.PRIMERA_SUB, 1, ACT.FILAS_SUB, 3).getValues()
      .filter(f => String(f[0]).trim() !== '')
      .map(f => ({ codigo: String(f[0]).trim().toUpperCase(), descripcion: String(f[1] || '').trim(),
                   presupuesto: numeroDeTexto(f[2]) || 0 }));
    return { hoja: h, nombre: h.getName(), tipo: tipoDeActividad(meta ? meta.getValue() : ''), titulo: String(cab[0][0] || h.getName()).trim(),
      ingresos: String(cab[1][0] || '').trim().toUpperCase(), gastos: String(cab[2][0] || '').trim().toUpperCase(),
      subpartidas: subs };
  });
}


// ==================================================================
// CREAR
// ==================================================================

// La ventana «Partidas.html» tiene cuatro pestañas: Actividad y
// Financiación (hoja + sus partidas, nuevas o ya existentes), Partida
// (de cualquier sección; en la 2 y la 3 puede crear también su hoja) y
// Subpartida (va a la hoja de su partida; si no tiene, se crea).

const PESTAÑAS_DE_PARTIDAS = ['actividad', 'financiacion', 'partida', 'subpartida'];

function abrirNuevaActividad() { abrirVentanaDePartidas('actividad'); }
function abrirNuevaFinanciacion() { abrirVentanaDePartidas('financiacion'); }
function abrirNuevaPartida() { abrirVentanaDePartidas('partida'); }
function abrirNuevaSubpartida() { abrirVentanaDePartidas('subpartida'); }

/**
 * vuelta: si se viene de la ventana de asientos (irANuevaPartida()),
 * { lado: 'I'|'G', partida }: al crear, se vuelve a ella.
 */
function abrirVentanaDePartidas(pestaña, vuelta) {
  const ss = libro();
  const t = HtmlService.createTemplateFromFile('Partidas');
  t.datos = JSON.stringify(datosDeVentanaDePartidas(leerPartidas(ss), hojasDeActividad(ss).map(actividadSimple),
    typeof pestaña === 'string' ? pestaña : '', vuelta));
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(540).setHeight(590), 'Nueva actividad, partida o subpartida');
}

/** Una hoja de actividad sin el objeto Sheet (para la ventana y las funciones puras). */
function actividadSimple(a) {
  return { nombre: a.nombre, tipo: a.tipo, titulo: a.titulo, ingresos: a.ingresos, gastos: a.gastos,
    subpartidas: a.subpartidas.map(s => ({ codigo: s.codigo, descripcion: s.descripcion })) };
}

/** Lo que necesita Partidas.html. Pura. */
function datosDeVentanaDePartidas(partidas, actividades, pestaña, vuelta) {
  const lista = xs => xs.map(x => ({ codigo: x.codigo, descripcion: x.descripcion, seccion: x.seccion }));
  const tipos = {};
  Object.keys(ACT.TIPOS).forEach(k => {
    const T = ACT.TIPOS[k];
    tipos[k] = { prefijo: T.prefijo, ejemplo: T.ejemplo, textoSubpartidas: T.textoSubpartidas,
      seccion: T.seccion, seccionNueva: T.seccionNueva };
  });
  return {
    pestaña: PESTAÑAS_DE_PARTIDAS.indexOf(pestaña) >= 0 ? pestaña : 'actividad',
    secciones: SECCIONES,
    partidas: { ingresos: lista(partidas.ingresos), gastos: lista(partidas.gastos) },
    libres: [1, 2, 3, 4].map(s => siguientePartidaLibre(partidas, s)),
    hojas: actividades.map(a => ({ nombre: a.nombre, tipo: a.tipo, ingresos: a.ingresos, gastos: a.gastos,
      subpartidas: a.subpartidas.map(s => s.codigo) })),
    tipos: tipos, nueva: ACT.NUEVA, maxSubpartidas: ACT.FILAS_SUB,
    vuelta: vuelta && (vuelta.lado === 'I' || vuelta.lado === 'G') ? { lado: vuelta.lado, partida: String(vuelta.partida || '') } : null
  };
}

/** Título válido como nombre de hoja (sin [ ] * ? / \ :). */
function tituloDeHoja(t) {
  return String(t || '').replace(/[\[\]*?\/\\:]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Importe opcional de la ventana: '' si está vacío, NaN si no es un número válido. */
function importeOpcional(v) {
  if (v === '' || v === null || v === undefined || String(v).trim() === '') return '';
  const n = numeroDeTexto(v);
  return n === null || n < 0 ? NaN : redondear(n);
}

/**
 * Lo llama Partidas.html (pestañas Actividad y Financiación). datos:
 * { tipo, titulo, ingresos, gastos, subpartidas }; ingresos o gastos =
 * ACT.NUEVA crea la partida en el Presupuesto, con el título como
 * descripción y sin importe.
 */
function crearHojaDeActividad(datos) {
  const ss = libro();
  const tipo = ACT.TIPOS[datos.tipo] ? datos.tipo : 'actividad';
  const T = ACT.TIPOS[tipo];
  const titulo = tituloDeHoja(datos.titulo);
  const nuevaI = datos.ingresos === ACT.NUEVA, nuevaG = datos.gastos === ACT.NUEVA;
  if (!titulo) throw new Error('Falta el título.');
  if (!datos.ingresos && !datos.gastos) throw new Error('Elige al menos una partida.');
  return conLockDePresupuesto(() => {
    const p = leerPartidas(ss);
    // El número se calcula ahora, no al abrir la ventana: alguien puede
    // haber añadido partidas mientras tanto.
    const num = siguientePartidaLibre(p, T.seccionNueva);
    const ing = nuevaI ? `I${T.seccionNueva}${num}` : String(datos.ingresos || '').trim().toUpperCase();
    const gas = nuevaG ? `G${T.seccionNueva}${num}` : String(datos.gastos || '').trim().toUpperCase();
    const comprobar = (codigo, lista) => {
      if (!codigo) return;
      const x = lista.find(y => y.codigo === codigo);
      if (!x) throw new Error(`${codigo} no está en el Presupuesto.`);
      if (T.seccion && x.seccion.indexOf(T.seccion) !== 0) throw new Error(`${codigo} no es de la sección «${SECCIONES.find(n => n.indexOf(T.seccion) === 0)}».`);
    };
    if (!nuevaI) comprobar(ing, p.ingresos);
    if (!nuevaG) comprobar(gas, p.gastos);
    const usada = hojasDeActividad(ss).find(a => (ing && !nuevaI && a.ingresos === ing) || (gas && !nuevaG && a.gastos === gas));
    const nombre = (T.prefijo + titulo).slice(0, 90);
    if (ss.getSheetByName(nombre)) throw new Error(`Ya hay una hoja llamada «${nombre}».`);

    const creadas = [];
    if (nuevaI) { añadirPartida(ss, ing, titulo); creadas.push(ing); }
    if (nuevaG) { añadirPartida(ss, gas, titulo); creadas.push(gas); }
    if (creadas.length) SpreadsheetApp.flush();
    anotarEnBorrador(datos.vuelta, datos.vuelta && datos.vuelta.lado === 'I' ? ing : gas, '');
    insertarHojaDeActividad(ss, tipo, nombre, titulo, ing, gas, datos.subpartidas ? subpartidasPorDefecto(tipo, ing, gas) : [],
      creadas.length ? `Partidas nuevas: ${creadas.join(', ')}` : '');
    return { nombre: nombre, partidasNuevas: creadas,
      aviso: usada ? `Ojo: la hoja «${usada.nombre}» ya usa alguna de estas partidas; las dos mostrarán los mismos asientos.` : '' };
  });
}

/**
 * Inserta y monta una hoja de actividad o de financiación (antes de
 * Ajustes), la protege, actualiza la lista de subpartidas y la deja
 * activa. subpartidas: [[código, descripción, presupuesto?]].
 */
function insertarHojaDeActividad(ss, tipo, nombre, titulo, ing, gas, subpartidas, detalle) {
  const T = ACT.TIPOS[tipo];
  const ajustes = ss.getSheetByName(HOJAS.AJUSTES);
  const posicion = ajustes ? ajustes.getIndex() - 1 : ss.getSheets().length;
  const plantilla = ss.getSheetByName(HOJAS.PLANTILLA_ACTIVIDAD);
  let h;
  if (plantilla) {
    // Lo normal: copiar la plantilla y escribir solo valores. Sin
    // conFormulasEnIngles(), que recarga la página y deja la ventana desde
    // la que se crea con «NetworkError» (CLAUDE.md §5).
    h = plantilla.copyTo(ss).setName(nombre);
    if (h.isSheetHidden()) h.showSheet();
    ss.setActiveSheet(h);
    ss.moveActiveSheet(posicion + 1);
    escribirValoresDeActividad(h, titulo, ing, gas, subpartidas, T.etiqueta);
  } else {
    // Libro sin reparar desde la versión 5: se monta aquí, con el cambio
    // de idioma (la ventana puede perder la conexión, pero la hoja se crea).
    h = ss.insertSheet(nombre, posicion);
    asegurarTamaño(h, 300, ACT.COLUMNAS);
    conFormulasEnIngles(ss, () => montarHojaDeActividad(h, titulo, ing, gas, subpartidas, T.etiqueta));
  }
  h.addDeveloperMetadata(ACT.META, T.meta);
  protegerHojaDeActividad(h);
  actualizarListaSubpartidas(ss);
  ss.setActiveSheet(h);
  registrar('INFO', `Hoja de ${tipo === 'financiacion' ? 'financiación' : 'actividad'} creada: ${nombre}`,
    `Ingresos ${ing || '—'} · Gastos ${gas || '—'}` + (detalle ? ` · ${detalle}` : ''));
  return h;
}

/** Lo que cambia el Presupuesto o crea hojas, de uno en uno. */
function conLockDePresupuesto(fn) {
  const lock = bloqueo();
  if (!lock.tryLock(30000)) throw new Error('Hay otra persona creando partidas u hojas en este momento. Prueba en un minuto.');
  try { return fn(); }
  finally { lock.releaseLock(); }
}


// ==================================================================
// PARTIDA NUEVA
// ==================================================================

/**
 * Qué hacer con una partida nueva. Pura.
 * datos: { seccion: 1-4, lado: 'ambos'|'ingresos'|'gastos', descripcion,
 *          importeIngresos, importeGastos, hoja: bool, subpartidas: bool }
 * → { errores, partidas: [{ codigo, descripcion, importe }],
 *     hoja: null | { tipo, nombre, titulo, ingresos, gastos, subpartidas } }
 * Las dos de una pareja llevan el mismo número (siguientePartidaLibre()).
 * La hoja solo se crea en las secciones de actividad y de financiación.
 */
function planDePartida(datos, partidas, nombresDeHojas) {
  const errores = [];
  const seccion = parseInt(datos.seccion, 10);
  const lados = { ambos: ['I', 'G'], ingresos: ['I'], gastos: ['G'] }[datos.lado];
  const descripcion = String(datos.descripcion || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  const importes = { I: importeOpcional(datos.importeIngresos), G: importeOpcional(datos.importeGastos) };
  if (!(seccion >= 1 && seccion <= 4)) errores.push('Elige la sección.');
  if (!lados) errores.push('Elige si la partida es de ingresos, de gastos o de los dos.');
  if (!descripcion) errores.push('Falta el nombre de la partida.');
  if (errores.length) return { errores: errores, partidas: [], hoja: null };

  const num = siguientePartidaLibre(partidas, seccion);
  const nuevas = lados.map(l => ({ codigo: `${l}${seccion}${num}`, descripcion: descripcion, importe: importes[l] }));
  nuevas.forEach(n => {
    if (n.importe !== n.importe) errores.push(`El importe presupuestado de ${n.codigo.charAt(0) === 'I' ? 'ingresos' : 'gastos'} no es un número válido.`);
    const lista = n.codigo.charAt(0) === 'I' ? partidas.ingresos : partidas.gastos;
    const igual = lista.find(x => x.codigo.charAt(1) === String(seccion) && normalizarTexto(x.descripcion) === normalizarTexto(descripcion));
    if (igual) errores.push(`Ya existe ${igual.codigo} · ${igual.descripcion}.`);
  });

  const tipo = Object.keys(ACT.TIPOS).find(k => ACT.TIPOS[k].seccionNueva === seccion);
  let hoja = null;
  if (datos.hoja && tipo) {
    const titulo = tituloDeHoja(descripcion);
    const nombre = (ACT.TIPOS[tipo].prefijo + titulo).slice(0, 90);
    if ((nombresDeHojas || []).indexOf(nombre) >= 0) errores.push(`Ya hay una hoja llamada «${nombre}». Cambia el nombre o desmarca la casilla de la hoja.`);
    const codigo = l => (nuevas.find(n => n.codigo.charAt(0) === l) || {}).codigo || '';
    hoja = { tipo: tipo, nombre: nombre, titulo: titulo, ingresos: codigo('I'), gastos: codigo('G'), subpartidas: !!datos.subpartidas };
  }
  return { errores: errores, partidas: nuevas, hoja: hoja };
}

/** Lo llama Partidas.html (pestaña Partida). */
function crearPartida(datos) {
  const ss = libro();
  return conLockDePresupuesto(() => {
    const plan = planDePartida(datos, leerPartidas(ss), ss.getSheets().map(h => h.getName()));
    if (plan.errores.length) throw new Error(plan.errores.join(' '));
    const filas = plan.partidas.map(n => añadirPartida(ss, n.codigo, n.descripcion, n.importe));
    const codigos = plan.partidas.map(n => n.codigo).join(' y ');
    if (datos.vuelta) anotarEnBorrador(datos.vuelta, (plan.partidas.find(n => n.codigo.charAt(0) === datos.vuelta.lado) || {}).codigo, '');
    if (plan.hoja) {
      SpreadsheetApp.flush();
      const H = plan.hoja;
      insertarHojaDeActividad(ss, H.tipo, H.nombre, H.titulo, H.ingresos, H.gastos,
        H.subpartidas ? subpartidasPorDefecto(H.tipo, H.ingresos, H.gastos) : [], `Partidas nuevas: ${codigos}`);
    } else {
      registrar('INFO', `Partida nueva: ${codigos}`, plan.partidas[0].descripcion);
      const h = ss.getSheetByName(HOJAS.PRESUPUESTO);
      ss.setActiveSheet(h);
      h.getRange(filas[0], plan.partidas[0].codigo.charAt(0) === 'I' ? 1 : 5, 1, 4).activate();
    }
    const mensaje = `${codigos} · ${plan.partidas[0].descripcion}: añadida${plan.partidas.length > 1 ? 's' : ''} al Presupuesto`
      + (plan.hoja ? `, con la hoja «${plan.hoja.nombre}».` : '.');
    ss.toast(mensaje, 'Partida nueva', 8);
    return { mensaje: mensaje };
  });
}


// ==================================================================
// SUBPARTIDA NUEVA
// ==================================================================

/**
 * Qué hacer con una subpartida nueva. Pura.
 * datos: { partida, sufijo, descripcion, presupuesto }
 * actividades: las hojas de actividad, sin el objeto Sheet (actividadSimple()).
 * → { errores, codigo, descripcion, presupuesto,
 *     hoja: nombre de la hoja de la partida, o null si hay que crearla,
 *     nueva: null | { tipo, nombre, titulo, ingresos, gastos } }
 * Una partida sin hoja la estrena: de financiación en la sección 3 y de
 * actividad en las demás, con su pareja I/G del mismo número si existe y
 * ninguna otra hoja la usa.
 */
function planDeSubpartida(datos, partidas, actividades, nombresDeHojas) {
  const errores = [];
  const partida = String(codigoDeOpcion(String(datos.partida || ''))).trim().toUpperCase();
  const todas = partidas.ingresos.concat(partidas.gastos);
  const x = todas.find(y => y.codigo === partida);
  const sufijo = normalizarTexto(datos.sufijo).replace(/\s+/g, '');
  const descripcion = String(datos.descripcion || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  const presupuesto = importeOpcional(datos.presupuesto);
  if (!x) errores.push(partida ? `La partida ${partida} no está en el Presupuesto.` : 'Elige la partida.');
  if (!/^[A-Z]{1,4}$/.test(sufijo)) errores.push('Después del código de la partida van de 1 a 4 letras (sin números): G23S, G12P…');
  if (!descripcion) errores.push('Falta el nombre de la subpartida.');
  if (presupuesto !== presupuesto) errores.push('El presupuesto no es un número válido.');
  const codigo = partida + sufijo;
  const res = { errores: errores, partida: partida, codigo: codigo, descripcion: descripcion, presupuesto: presupuesto, hoja: null, nueva: null };
  if (!x) return res;

  const repetida = actividades.find(a => a.subpartidas.some(s => s.codigo === codigo));
  if (repetida) errores.push(`Ya existe la subpartida ${codigo}, en la hoja «${repetida.nombre}».`);
  const suya = actividades.find(a => a.ingresos === partida || a.gastos === partida);
  if (suya) {
    if (suya.subpartidas.length >= ACT.FILAS_SUB)
      errores.push(`La hoja «${suya.nombre}» ya tiene sus ${ACT.FILAS_SUB} subpartidas. Borra alguna que no se use.`);
    res.hoja = suya.nombre;
    return res;
  }
  const tipo = partida.charAt(1) === '3' ? 'financiacion' : 'actividad';
  const pareja = (partida.charAt(0) === 'I' ? 'G' : 'I') + partida.slice(1);
  const conPareja = todas.some(y => y.codigo === pareja) && !actividades.some(a => a.ingresos === pareja || a.gastos === pareja);
  const titulo = tituloDeHoja(x.descripcion) || partida;
  const nombres = nombresDeHojas || [];
  let nombre = (ACT.TIPOS[tipo].prefijo + titulo).slice(0, 90);
  if (nombres.indexOf(nombre) >= 0) nombre = (ACT.TIPOS[tipo].prefijo + titulo).slice(0, 84) + ` (${partida})`;
  if (nombres.indexOf(nombre) >= 0) errores.push(`Ya hay una hoja llamada «${nombre}».`);
  const lado = l => partida.charAt(0) === l ? partida : (conPareja ? pareja : '');
  res.nueva = { tipo: tipo, nombre: nombre, titulo: titulo, ingresos: lado('I'), gastos: lado('G') };
  return res;
}

/** Lo llama Partidas.html (pestaña Subpartida). */
function crearSubpartida(datos) {
  const ss = libro();
  return conLockDePresupuesto(() => {
    const actividades = hojasDeActividad(ss);
    const plan = planDeSubpartida(datos, leerPartidas(ss), actividades.map(actividadSimple), ss.getSheets().map(h => h.getName()));
    if (plan.errores.length) throw new Error(plan.errores.join(' '));
    const fila = [plan.codigo, plan.descripcion, plan.presupuesto];
    anotarEnBorrador(datos.vuelta, plan.partida, plan.codigo);
    let mensaje;
    if (plan.nueva) {
      const N = plan.nueva;
      insertarHojaDeActividad(ss, N.tipo, N.nombre, N.titulo, N.ingresos, N.gastos, [fila], `Subpartida nueva: ${plan.codigo}`);
      mensaje = `Subpartida ${plan.codigo} · ${plan.descripcion} creada, con la hoja «${N.nombre}» para su partida.`;
    } else {
      const h = actividades.find(a => a.nombre === plan.hoja).hoja;
      const codigos = h.getRange(ACT.PRIMERA_SUB, 1, ACT.FILAS_SUB, 1).getValues();
      const libre = codigos.findIndex(f => String(f[0]).trim() === '');
      if (libre < 0) throw new Error(`La hoja «${plan.hoja}» ya tiene sus ${ACT.FILAS_SUB} subpartidas.`);
      const r = h.getRange(ACT.PRIMERA_SUB + libre, 1, 1, 3);
      r.setValues([fila]);
      actualizarListaSubpartidas(ss);
      ss.setActiveSheet(h);
      r.activate();
      registrar('INFO', `Subpartida nueva: ${plan.codigo}`, `${plan.descripcion} · hoja ${plan.hoja}`);
      mensaje = `Subpartida ${plan.codigo} · ${plan.descripcion} añadida a la hoja «${plan.hoja}».`;
    }
    ss.toast(mensaje, 'Subpartida nueva', 8);
    return { mensaje: mensaje };
  });
}

/**
 * La hoja de actividad vacía (sin título, partidas ni subpartidas), oculta.
 * La monta «Reparar», dentro de conFormulasEnIngles(); se rehace entera
 * para que siga siempre a montarHojaDeActividad(). Sin metadatos
 * ACT.META: no es una actividad.
 */
function montarPlantillaDeActividad(ss) {
  const vieja = ss.getSheetByName(HOJAS.PLANTILLA_ACTIVIDAD);
  if (vieja) ss.deleteSheet(vieja);
  const h = ss.insertSheet(HOJAS.PLANTILLA_ACTIVIDAD, ss.getSheets().length);
  asegurarTamaño(h, 300, ACT.COLUMNAS);
  montarHojaDeActividad(h, '', '', '', [], ACT.TIPOS.actividad.etiqueta);
  h.hideSheet();
  return h;
}

/** Lo que cambia de una hoja de actividad a otra: solo valores (sin fórmulas). */
function escribirValoresDeActividad(h, titulo, ing, gas, subpartidas, etiqueta) {
  h.getRange('A1').setValue(etiqueta || 'Actividad');
  h.getRange(ACT.CELDA_TITULO).setValue(titulo);
  h.getRange('B2:B3').setNumberFormat('@').setValues([[ing], [gas]]);
  if (subpartidas.length) h.getRange(ACT.PRIMERA_SUB, 1, subpartidas.length, 3)
    .setValues(subpartidas.map(x => [x[0], x[1], x[2] === undefined ? '' : x[2]]));
}

function montarHojaDeActividad(h, titulo, ing, gas, subpartidas, etiqueta) {
  const caja = HOJAS.CAJA, P = CAJA.PRIMERA_FILA;
  const cc = nombre => `${caja}!$${letraCaja(nombre)}$${P}:$${letraCaja(nombre)}`;
  const pres = HOJAS.PRESUPUESTO, PP = PRESUPUESTO.PRIMERA_FILA;
  const AZUL = '#6075BB', TURQUESA = '#18A2B5', GRIS = '#F3F3F3';

  // Cabecera.
  h.getRange('A1:A3').setValues([[etiqueta || 'Actividad'], ['Partida de ingresos'], ['Partida de gastos']]).setFontWeight('bold');
  h.getRange('B1').setValue(titulo).setFontSize(14).setFontWeight('bold');
  h.getRange('B2:B3').setNumberFormat('@').setValues([[ing], [gas]]);
  h.getRange('C2').setFormula(`=IF(B2="", "—", IFERROR(VLOOKUP(B2, ${pres}!$A$${PP}:$C, 3, FALSE), "⚠ No está en el Presupuesto"))`);
  h.getRange('C3').setFormula(`=IF(B3="", "—", IFERROR(VLOOKUP(B3, ${pres}!$E$${PP}:$G, 3, FALSE), "⚠ No está en el Presupuesto"))`);

  // Resumen.
  h.getRange('A5:D5').setValues([['Resumen', 'Presupuestado', 'Real', 'Diferencia']])
    .setFontWeight('bold').setBackground(AZUL).setFontColor('#FFFFFF');
  h.getRange('A6:A8').setValues([['Ingresos'], ['Gastos'], ['Balance']]).setFontWeight('bold');
  h.getRange('B6').setFormula(`=IF(B2="", 0, IFERROR(VLOOKUP(B2, ${pres}!$A$${PP}:$D, 4, FALSE), 0))`);
  h.getRange('B7').setFormula(`=IF(B3="", 0, IFERROR(VLOOKUP(B3, ${pres}!$E$${PP}:$H, 4, FALSE), 0))`);
  h.getRange('C6').setFormula(`=IF(B2="", 0, SUMIFS(${cc('Cantidad')}, ${cc('Partida')}, B2))`);
  h.getRange('C7').setFormula(`=IF(B3="", 0, -SUMIFS(${cc('Cantidad')}, ${cc('Partida')}, B3))`);
  h.getRange('B8').setFormula('=B6-B7');
  h.getRange('C8').setFormula('=C6-C7');
  h.getRange('D6:D8').setFormulas([['=C6-B6'], ['=C7-B7'], ['=C8-B8']]);
  h.getRange('A8:D8').setFontWeight('bold').setBorder(true, null, null, null, null, null);
  h.getRange('B6:D8').setNumberFormat(CAJA.FORMATO_EUROS);

  // Subpartidas.
  const S = ACT.PRIMERA_SUB, N = ACT.FILAS_SUB, U = S + N - 1;
  h.getRange(ACT.FILA_SUB_CAB, 1, 1, 5).setValues([['Subpartida', 'Descripción', 'Presupuestado', 'Real', 'Diferencia']])
    .setFontWeight('bold').setBackground(TURQUESA).setFontColor('#FFFFFF');
  h.getRange(S, 1, N, 1).setNumberFormat('@');
  if (subpartidas.length) h.getRange(S, 1, subpartidas.length, 3)
    .setValues(subpartidas.map(x => [x[0], x[1], x[2] === undefined ? '' : x[2]]));
  const formulas = [];
  for (let f = S; f <= U; f++) {
    formulas.push([`=IF($A${f}="",, IF(LEFT($A${f})="G", -1, 1)*SUMIFS(${cc('Cantidad')}, ${cc('Subpartida')}, $A${f}))`,
                   `=IF($A${f}="",, D${f}-C${f})`]);
  }
  h.getRange(S, 4, N, 2).setFormulas(formulas);
  h.getRange(S, 1, N, 3).setBackground('#FFF6E5');
  const F = ACT.FILA_SIN_SUB;
  h.getRange(F, 1, 2, 1).setValues([['Ingresos sin subpartida'], ['Gastos sin subpartida']]).setFontStyle('italic');
  h.getRange(F, 3, 2, 3).setFormulas([
    [`=B6-SUMIF($A$${S}:$A$${U}, "I*", $C$${S}:$C$${U})`, `=C6-SUMIF($A$${S}:$A$${U}, "I*", $D$${S}:$D$${U})`, `=D${F}-C${F}`],
    [`=B7-SUMIF($A$${S}:$A$${U}, "G*", $C$${S}:$C$${U})`, `=C7-SUMIF($A$${S}:$A$${U}, "G*", $D$${S}:$D$${U})`, `=D${F + 1}-C${F + 1}`]
  ]);
  h.getRange(S, 3, N + 3, 3).setNumberFormat(CAJA.FORMATO_EUROS);
  h.getRange(S, 1, N, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireFormulaSatisfied(`=OR(AND($B$2<>"", LEFT(A${S}, LEN($B$2))=$B$2, LEN(A${S})>LEN($B$2)), `
      + `AND($B$3<>"", LEFT(A${S}, LEN($B$3))=$B$3, LEN(A${S})>LEN($B$3)))`)
    .setAllowInvalid(false)
    .setHelpText('El código de la partida seguido de letras: G21A, G21M, I21V…').build());

  // Movimientos.
  const M = ACT.PRIMERA_MOV, C = ACT.COLUMNAS_MOV;
  h.getRange(ACT.FILA_MOV_TITULO, 1).setValue('Movimientos de Caja con estas partidas (no se editan aquí). '
    + 'A partir de la columna N puedes añadir tus columnas: mejor fórmulas de la misma fila que datos tecleados.')
    .setFontStyle('italic').setFontColor('#666666');
  h.getRange(ACT.FILA_MOV_CAB, 1, 1, C.length + 1).setValues([C.concat(['Acumulado'])])
    .setFontWeight('bold').setBackground(AZUL).setFontColor('#FFFFFF').setWrap(true);
  const cond = `((${cc('Partida')}=$B$2)*($B$2<>"")+(${cc('Partida')}=$B$3)*($B$3<>""))`;
  h.getRange(M, 1).setFormula(`=IFERROR(FILTER({${C.map(cc).join(', ')}}, ${cond}), "Todavía no hay asientos con estas partidas.")`);
  h.getRange(M, C.length + 1).setFormula(`=IFERROR(SCAN(0, FILTER(${cc('Cantidad')}, ${cond}), LAMBDA(a, x, a + x)), )`);
  const filas = h.getMaxRows() - M + 1;
  h.getRange(M, 2, filas, 2).setNumberFormat(CAJA.FORMATO_FECHA);
  h.getRange(M, C.indexOf('Cantidad') + 1, filas, 1).setNumberFormat(CAJA.FORMATO_EUROS);
  h.getRange(M, C.length + 1, filas, 1).setNumberFormat(CAJA.FORMATO_EUROS);
  h.getRange(M, 1, filas, C.length + 1).setBackground(GRIS);
  h.getRange(ACT.FILA_MOV_CAB, ACT.PRIMERA_COLUMNA_LIBRE, 1, 3).setBackground('#FFF6E5');

  [115, 95, 95, 300, 220, 75, 90, 110, 160, 95, 200, 120, 100].forEach((w, i) => h.setColumnWidth(i + 1, w));
  h.setColumnWidth(1, 170);
  h.setFrozenRows(0);
}

/**
 * Todo protegido (con aviso) salvo el título, las subpartidas y las
 * columnas libres.
 */
function protegerHojaDeActividad(h) {
  const p = h.protect().setDescription(PROTECCION + 'hoja de actividad (lo copiado de Caja y Presupuesto)');
  p.setUnprotectedRanges([
    h.getRange(ACT.CELDA_TITULO),
    h.getRange(ACT.PRIMERA_SUB, 1, ACT.FILAS_SUB, 3),
    h.getRange(1, ACT.PRIMERA_COLUMNA_LIBRE, h.getMaxRows(), h.getMaxColumns() - ACT.PRIMERA_COLUMNA_LIBRE + 1)
  ]);
  // De aviso, no estricta: otra persona de tesorería tiene que poder
  // trabajar con la hoja (ver «PROTECCIONES» en 00_Estructura.js).
  p.setWarningOnly(true);
}


// ==================================================================
// SUBPARTIDAS
// ==================================================================

function alEditarActividad(e) {
  const r = e.range;
  const fin = ACT.PRIMERA_SUB + ACT.FILAS_SUB - 1;
  // Código o descripción de una subpartida, o el título (sale en la lista).
  const subs = r.getColumn() <= 2 && r.getLastColumn() >= 1 && r.getLastRow() >= ACT.PRIMERA_SUB && r.getRow() <= fin;
  const titulo = r.getRow() <= 1 && r.getColumn() <= 2 && r.getLastColumn() >= 2;
  if (subs || titulo) actualizarListaSubpartidas(e.source);
}

/**
 * Reescribe la lista de subpartidas que ofrece Caja (en _Listas): primero
 * «G21A · Alojamiento (Convivencia de otoño)», para buscar por el nombre,
 * y después los códigos solos, que es lo que queda en la celda (ver
 * CAJA.SEPARADOR_OPCION).
 */
function actualizarListaSubpartidas(ss) {
  ss = ss || libro();
  const listas = ss.getSheetByName(HOJAS.LISTAS);
  if (!listas) return [];
  const subs = listaDeSubpartidas(hojasDeActividad(ss));
  const opciones = opcionesDeSubpartidas(subs);
  listas.getRange('B2:B').clearContent();
  if (opciones.length) {
    if (listas.getMaxRows() < opciones.length + 1) listas.insertRowsAfter(listas.getMaxRows(), opciones.length + 1 - listas.getMaxRows());
    listas.getRange(2, 2, opciones.length, 1).setValues(opciones.map(c => [c]));
  }
  return subs.map(s => s.codigo);
}

/** [{ codigo, descripcion, actividad }] sin repetir, por código. Pura. */
function listaDeSubpartidas(actividades) {
  const vistas = {}, subs = [];
  actividades.forEach(a => a.subpartidas.forEach(s => {
    if (vistas[s.codigo]) return;
    vistas[s.codigo] = true;
    subs.push({ codigo: s.codigo, descripcion: s.descripcion, actividad: a.titulo });
  }));
  return subs.sort((x, y) => x.codigo < y.codigo ? -1 : x.codigo > y.codigo ? 1 : 0);
}

/** Lo que ofrece el desplegable de Subpartida: con nombre y, al final, los códigos. Pura. */
function opcionesDeSubpartidas(subs) {
  const S = CAJA.SEPARADOR_OPCION;
  const nombre = s => [s.descripcion, s.actividad ? `(${s.actividad})` : ''].filter(Boolean).join(' ');
  return subs.map(s => nombre(s) ? s.codigo + S + nombre(s) : s.codigo)
    .concat(subs.filter(s => nombre(s)).map(s => s.codigo));
}

function actualizarListaSubpartidasAhora() {
  const c = actualizarListaSubpartidas(libro());
  libro().toast(
    c.length ? `${c.length} subpartidas: ${c.join(', ')}` : 'No hay subpartidas definidas.', 'Subpartidas', 6);
}
