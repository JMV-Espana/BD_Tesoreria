/*******************************************************************
 * JMV — TESORERÍA · Diagnóstico y pruebas
 *
 * diagnostico(): comprueba configuración, carpetas, BD Socios, la
 * estructura del libro y la calidad de Caja. No cambia nada.
 *
 * pruebasTesoreria(): casos con datos INVENTADOS de la lógica pura
 * (lectura de extractos, identificación de socios, plan de
 * sincronización, informes). Se ejecuta desde el menú y también en
 * Node (pruebas/ejecutar.js). Nunca pongas aquí nombres reales sacados
 * de un extracto: este archivo está en git.
 *******************************************************************/

function diagnostico() {
  const r = diagnosticoDelLibro(libro(), { pruebas: true });
  const errores = r.filter(x => x.charAt(0) === '✖').length;
  SpreadsheetApp.getUi().alert(errores ? `Diagnóstico: ${errores} errores` : 'Diagnóstico: todo en orden',
    r.join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}

/**
 * Las líneas del diagnóstico (✔ ⚠ ✖ ℹ) de un libro, sin ventanas: la
 * consola lo pasa por todos los centros. op.pruebas: ejecutar también
 * pruebasTesoreria() (no hace falta en cada centro: el código es el mismo).
 */
function diagnosticoDelLibro(ss, op) {
  op = op || {};
  return conLibro(ss, () => diagnosticoInterno(ss, op));
}

function diagnosticoInterno(ss, op) {
  const r = [];
  if (op.pruebas) { try { registrarPrograma(ss); } catch (e) { /* solo lectura */ } }
  const ok = t => r.push('✔ ' + t), aviso = t => r.push('⚠ ' + t), error = t => r.push('✖ ' + t);

  // Archivos del proyecto.
  const funciones = { leerCaja: () => leerCaja, leerExtracto: () => leerExtracto, identificarSocio: () => identificarSocio,
    planificarSincronizacion: () => planificarSincronizacion, calcularInforme: () => calcularInforme,
    hojasDeActividad: () => hojasDeActividad, saldosALaFecha: () => saldosALaFecha, datosDeAsientos: () => datosDeAsientos };
  const faltan = Object.keys(funciones).filter(k => { try { return typeof funciones[k]() !== 'function'; } catch (e) { return true; } });
  if (faltan.length) error('Faltan funciones (¿falta algún archivo del proyecto?): ' + faltan.join(', '));

  // Versión de la estructura y configuración del centro (hoja Ajustes).
  const version = parseInt(mapaDeAjustes()[AJUSTES.VERSION], 10) || 0;
  if (version < VERSION_ESTRUCTURA) error(`La estructura del libro es de la versión ${version || 'antigua'} y el programa espera la `
    + `${VERSION_ESTRUCTURA}: Tesorería → Ejercicio → Reparar fórmulas, formatos y protecciones.`);
  const fila = k => `«${CONFIG_EN_AJUSTES[k][0]}»`;
  ['CARPETA_FACTURAS', 'CARPETA_EXTRACTOS', 'CARPETA_INFORMES'].forEach(k => {
    if (!config(k)) error(`Falta ${fila(k)} en Ajustes: Tesorería → Ejercicio → Reparar la rellena sola.`);
  });
  if (!config('ID_BD_SOCIOS')) r.push(`ℹ Sin base de socios (${fila('ID_BD_SOCIOS')} vacío en Ajustes): las cuotas se apuntan sin `
    + 'reconocer al socio ni conciliar. Si el centro tiene BD Socios, pega allí su enlace.');
  ['NOMBRE_CENTRO', 'CODIGO_CENTRO'].forEach(k => { if (!config(k)) aviso(`${fila(k)} está vacío en Ajustes (sale en los informes).`); });
  ['IBAN_CUENTA', 'TITULAR_CUENTA'].forEach(k => { if (!config(k)) aviso(`${fila(k)} está vacío en Ajustes: lo pondrá el primer extracto que importes.`); });

  // Carpetas.
  ['CARPETA_FACTURAS', 'CARPETA_EXTRACTOS', 'CARPETA_INFORMES'].forEach(k => {
    if (!config(k)) return;
    try {
      const c = DriveApp.getFolderById(config(k));
      const acceso = c.getSharingAccess();
      if (acceso === DriveApp.Access.ANYONE || acceso === DriveApp.Access.ANYONE_WITH_LINK) {
        error(`La carpeta de ${k} («${c.getName()}») está compartida con cualquiera que tenga el enlace.`);
      } else ok(`${k}: «${c.getName()}».`);
    } catch (e) { error(`${k}: no se puede abrir la carpeta (${e.message}).`); }
  });
  try { Drive.Files.list({ pageSize: 1, supportsAllDrives: true, includeItemsFromAllDrives: true }); ok('Servicio avanzado de Drive activo.'); }
  catch (e) { error('El servicio avanzado de Drive no responde (hace falta para leer los .xls): ' + e.message); }

  // Estructura.
  Object.keys(HOJAS).forEach(k => { if (!ss.getSheetByName(HOJAS[k])) error(`Falta la hoja «${HOJAS[k]}»: Tesorería → Ejercicio → Crear estructura.`); });
  const caja = ss.getSheetByName(HOJAS.CAJA);
  if (caja) {
    const cab = caja.getRange(CAJA.FILA_CABECERA, 1, 1, CAJA.COLUMNAS.length).getValues()[0].map(x => String(x).trim());
    const mal = CAJA.COLUMNAS.filter((c, i) => cab[i] !== c);
    if (mal.length) error(`La cabecera de Caja no es la esperada (${mal.join(', ')}): no muevas ni insertes columnas en Caja. `
      + 'Tesorería → Ejercicio → Reparar.');
    ['SALDO_INICIAL_BANCO', 'SALDO_INICIAL_EFECTIVO'].forEach(n => {
      if (!ss.getNamedRanges().some(x => x.getName() === n)) error(`Falta el rango con nombre ${n}: Tesorería → Ejercicio → Reparar.`);
    });
  }

  let aj = null;
  try { aj = leerAjustes(ss); ok(`Ejercicio ${aj.ejercicio}: del ${fechaCorta(aj.inicio)} al ${fechaCorta(aj.fin)}; curso ${aj.curso || '¿?'}.`); }
  catch (e) { error(e.message); }

  let partidas = null;
  try {
    partidas = leerPartidas(ss);
    const todas = partidas.ingresos.map(p => ['I', p.codigo]).concat(partidas.gastos.map(p => ['G', p.codigo]));
    const malas = todas.filter(x => !PATRON_PARTIDA.test(x[1]) || x[1].charAt(0) !== x[0]).map(x => x[1]);
    if (malas.length) error('Códigos de partida no válidos en el Presupuesto: ' + malas.join(', '));
    const vistos = {}, rep = [];
    todas.forEach(x => { if (vistos[x[1]]) rep.push(x[1]); vistos[x[1]] = true; });
    if (rep.length) error('Partidas repetidas en el Presupuesto: ' + rep.join(', '));
    if (!malas.length && !rep.length) ok(`Presupuesto: ${partidas.ingresos.length} partidas de ingresos y ${partidas.gastos.length} de gastos.`);
    if (aj) Object.keys(aj.tramos).forEach(t => {
      if (!partidas.ingresos.some(p => p.codigo === aj.tramos[t])) error(`Ajustes: la partida de cuotas del tramo ${t} (${aj.tramos[t] || 'vacía'}) no está en el Presupuesto.`);
    });
  } catch (e) { error('Presupuesto: ' + e.message); }

  // BD Socios.
  if (config('ID_BD_SOCIOS') && aj) {
    try {
      const bd = abrirBdSocios();
      ['Socios', 'Familias', 'Inscripciones', 'Pagos'].forEach(t => tablaDeBdSocios(bd, t));
      const ins = tablaDeBdSocios(bd, 'Inscripciones').filas.filter(i => String(i.Curso_id).trim() === aj.curso);
      if (!ins.length) aviso(`BD Socios no tiene inscripciones del curso ${aj.curso}.`);
      else ok(`BD Socios: «${bd.getName()}», ${ins.length} inscripciones del curso ${aj.curso}.`);
      const sinPartida = {};
      ins.forEach(i => { const t = String(i.Tramo_cuota || '').trim(); if (t && !aj.tramos[t]) sinPartida[t] = true; });
      if (Object.keys(sinPartida).length) aviso('Tramos de cuota sin partida en Ajustes: ' + Object.keys(sinPartida).join(', '));
    } catch (e) { error('BD Socios: ' + e.message); }
  }

  // Calidad de Caja.
  if (caja && aj) {
    const filas = leerCaja(ss);
    const sinId = filas.filter(f => !f.id).length;
    if (sinId) aviso(`${sinId} filas de Caja sin ID (o sin Fecha): Tesorería → Caja → Asignar los ID que falten.`);
    const vistos = {}, rep = [];
    filas.forEach(f => { if (f.id && vistos[f.id]) rep.push(f.id); vistos[f.id] = true; });
    if (rep.length) error('ID de transacción repetidos en Caja: ' + rep.join(', '));
    let desorden = 0;
    for (let i = 1; i < filas.length; i++) {
      if (filas[i].fechaEfectiva && filas[i - 1].fechaEfectiva && filas[i].fechaEfectiva < filas[i - 1].fechaEfectiva) desorden++;
    }
    if (desorden) aviso(`Caja no está ordenada por fecha de pago (${desorden} saltos): Tesorería → Caja → Ordenar.`);
    const desc = descuadresDeSaldo(filas, saldosIniciales(ss));
    if (desc.length) aviso(`El saldo no coincide con el del banco en ${desc.length} filas (la primera, ${desc[0].id}).`);
    const fuera = filas.filter(f => f.fecha && f.fechaEfectiva && (f.fechaEfectiva < aj.inicio || f.fechaEfectiva > aj.fin));
    const viejas = filas.filter(f => f.pendiente && f.fecha && diasEntre(f.fecha, new Date()) > 30);
    if (viejas.length) aviso(`${viejas.length} transferencias pendientes desde hace más de un mes: ${viejas.slice(0, 5).map(f => f.id).join(', ')}. `
      + '¿Se ordenaron en el banco? ¿Se ha importado el extracto que las trae? Tesorería → Nuevo gasto por transferencia… → Pendientes.');
    if (fuera.length) aviso(`${fuera.length} asientos con fecha de pago fuera del ejercicio: ${fuera.slice(0, 5).map(f => f.id).join(', ')}.`);
    if (partidas) {
      const conocidas = {};
      partidas.ingresos.concat(partidas.gastos).forEach(p => { conocidas[p.codigo] = true; });
      conocidas[CAJA.TRASPASO] = true;
      conocidas[CAJA.EJERCICIO_ANTERIOR] = true;
      const raras = filas.filter(f => f.partida && !conocidas[f.partida]).map(f => f.partida);
      if (raras.length) error('Partidas en Caja que no están en el Presupuesto: ' + raras.filter((x, i) => raras.indexOf(x) === i).join(', '));
    }
    const sueltas = emparejarTraspasos(filas).sueltas;
    if (sueltas.length) aviso(`Traspasos sin su otra pata (banco ↔ efectivo, mismo importe con signo contrario): `
      + sueltas.slice(0, 8).map(f => f.id || 'fila ' + f.fila).join(', ') + (sueltas.length > 8 ? '…' : '')
      + '. Tesorería → ⇄ Traspaso entre banco y efectivo, o corrige la que esté mal.');
    const subMal = filas.filter(f => f.subpartida && f.subpartida.indexOf(f.partida) !== 0);
    if (subMal.length) aviso(`${subMal.length} asientos con una subpartida que no es de su partida (en rojo en Caja).`);
    const socioMal = filas.filter(f => f.idSocio && !idsDeCelda(f.idSocio));
    if (socioMal.length) aviso(`${socioMal.length} asientos con un ID de socio mal escrito (en rojo en Caja).`);
    const pendSocios = filas.filter(f => f.bdSocios.charAt(0) === '⚠').length;
    if (pendSocios) aviso(`${pendSocios} asientos con algo que resolver con BD Socios (en naranja en Caja).`);
    const sinPartida = filas.filter(f => f.cantidad !== null && !f.partida).length;
    if (sinPartida) aviso(`${sinPartida} asientos sin partida.`);
    ok(`Caja: ${filas.length} asientos.`);
  }

  const sinc = disparadoresDelLibro(ss, 'sincronizacionAutomatica').length > 0;
  r.push((sinc ? '✔ ' : 'ℹ ') + 'Sincronización automática con BD Socios: ' + (sinc ? 'instalada.' : 'no instalada (opcional).'));

  if (op.pruebas) {
    const p = pruebasTesoreria();
    if (p.fallos.length) error(`Pruebas: fallan ${p.fallos.length} de ${p.total}. Tesorería → Diagnóstico → Ejecutar las pruebas.`);
    else ok(`Pruebas: los ${p.total} casos correctos.`);
  }
  return r;
}

function ejecutarPruebas() {
  const p = pruebasTesoreria();
  SpreadsheetApp.getUi().alert('Pruebas',
    p.fallos.length ? `Fallan ${p.fallos.length} de ${p.total}:\n\n` + p.fallos.join('\n\n') : `Los ${p.total} casos correctos.`,
    SpreadsheetApp.getUi().ButtonSet.OK);
}


// ==================================================================
// PRUEBAS (puras, datos inventados)
// ==================================================================

function pruebasTesoreria() {
  const casos = [];
  const caso = (nombre, obtenido, esperado) => casos.push({ nombre: nombre, obtenido: obtenido, esperado: esperado });
  const D = (d, m, a) => new Date(a, m - 1, d);

  // --- IDs ---
  caso('ID siguiente del día', siguienteIdTransaccion(D(15, 10, 2026), ['20261015-01', '20261015-02', '20261014-05']), '20261015-03');
  caso('ID primero del día', siguienteIdTransaccion(D(1, 9, 2026), ['20261015-01']), '20260901-01');
  const filaParaOrdenar = (pago, id) => {
    const v = new Array(CAJA.COLUMNAS.length).fill('');
    v[colCaja('ID Transacción') - 1] = id; v[colCaja('Fecha de pago') - 1] = pago;
    return v;
  };
  caso('Orden de Caja: por fecha de pago, estable, vacías al final', ordenDeCaja([
    filaParaOrdenar(D(3, 9, 2026), 'a'), filaParaOrdenar('', ''), filaParaOrdenar(D(1, 9, 2026), 'b'),
    filaParaOrdenar(D(3, 9, 2026), 'c'), filaParaOrdenar(D(1, 9, 2026), 'd')]), [2, 4, 0, 3, 1]);
  caso('Orden de Caja: ya ordenada', ordenDeCaja([filaParaOrdenar(D(1, 9, 2026), 'a'), filaParaOrdenar(D(2, 9, 2026), 'b')]), [0, 1]);
  caso('Número español', numeroDeTexto('-1.234,56 €'), -1234.56);
  caso('Fecha dd/mm/aaaa', fechaCompacta(fechaDeTexto('07/10/2026')), '20261007');

  // --- Extracto ---
  const filas = [
    [], ['', '', 'Titular', 'Saldo disponible'], ['', '', 'ASOCIACION DE PRUEBA', '1.084,50 EUR'], [],
    ['', '', 'Cuenta'], ['', '', 'ES00 1234 5678 90 1234567890'],
    ['Movimientos Fecha desde 25/08/2026 Fecha Hasta 10/09/2026'],
    ['Fecha Operación', 'Fecha Valor', 'Concepto', 'Importe', 'Divisa', 'Saldo', 'Divisa', 'Código'],
    ['05/09/2026', '05/09/2026', 'Ingreso Anonimo En Cajero Automatico 0049 El 05/09/2026. Concepto: 2026 2027 Cuota Jmv000007. Ordenante: Juventudes Marianas Vicencianas Espa&#xfffd;a.', 30, 'EUR', 1084.5, 'EUR', '043'],
    ['02/09/2026', '02/09/2026', 'Pago Con Tarjeta En Papeleria Central', -15.5, 'EUR', 1054.5, 'EUR', '012'],
    ['02/09/2026', '01/09/2026', 'Transferencia Inmediata De Ana Ruiz Gil, Concepto Lucia Gomez Cuota26', 20, 'EUR', 1070, 'EUR', '071'],
    ['28/08/2026', '28/08/2026', 'Transferencia De Pedro Prueba, Concepto Abanicos', 50, 'EUR', 1050, 'EUR', '071']
  ];
  const ext = leerExtracto(filas);
  caso('Extracto: movimientos', ext.movimientos.length, 4);
  caso('Extracto: orden cronológico', ext.movimientos.map(m => m.importe), [50, 20, -15.5, 30]);
  caso('Extracto: cadena de saldos', ext.avisos, []);
  caso('Extracto: cuenta', compactar(ext.cuenta), 'ES0012345678901234567890');
  caso('Extracto: titular', ext.titular, 'ASOCIACION DE PRUEBA');
  caso('Extracto: entidades', ext.movimientos[3].concepto.indexOf('&#') < 0, true);
  caso('Saldo inicial desde el extracto', saldoInicialDesdeExtracto(ext, D(1, 9, 2026)).saldo, 1050);
  caso('Método: tarjeta', metodoDeConcepto('Pago Con Tarjeta En Papeleria'), 'Tarjeta');
  caso('Método: cajero', metodoDeConcepto(ext.movimientos[3].concepto), 'Ingreso en cajero');
  caso('Método: transferencia', metodoDeConcepto('Transferencia Inmediata De X, Concepto Y'), 'Transferencia');
  caso('Método: retirada de cajero', metodoDeConcepto('Reintegro Efectivo Cajero 0049 El 03/10/2026', -50), 'Retirada en cajero');
  caso('Número "1.000"', numeroDeTexto('1.000'), 1000);
  caso('Número "70,5"', numeroDeTexto('70,5'), 70.5);

  const filaCaja = o => Object.assign({ fila: 0, id: '', fecha: null, partida: '', subpartida: '', idSocio: '',
    cantidad: null, factura: '', metodo: '', fechaPago: null, saldoExtracto: null, bdSocios: '', huella: '',
    descripcion: '', proveedor: '', cif: '', cuentaAbono: '', titular: '', asunto: '', conceptoBanco: '', pendiente: false }, o,
    { fechaEfectiva: o.pendiente ? null : (o.fechaPago || o.fecha), esEfectivo: o.metodo === CAJA.EFECTIVO });
  const yaImportado = ext.movimientos[1];
  const plan = planificarImportacion(ext.movimientos.map(m => Object.assign({}, m)), [
    filaCaja({ fila: 4, id: '20260901-01', fecha: D(1, 9, 2026), cantidad: -15.5, metodo: 'Tarjeta' }),
    filaCaja({ fila: 5, id: '20260902-01', fecha: D(2, 9, 2026), cantidad: 20, huella: huellaDeMovimiento(yaImportado) + '#1' })
  ], D(1, 9, 2026), D(31, 8, 2027, 23));
  caso('Importar: fuera del ejercicio', plan.fuera.length, 1);
  caso('Importar: ya importado (aunque esté dividido)', plan.duplicados.length, 1);
  caso('Importar: apuntado a mano antes', plan.fusiones.map(x => x.id), ['20260901-01']);
  caso('Importar: nuevos', plan.nuevos.map(m => m.importe), [30]);
  // Dos ingresos de 20 el mismo día con un cargo de -20 entre medias:
  // misma fecha, importe y saldo. Son dos movimientos distintos.
  const gemelos = [
    { fecha: D(5, 10, 2026), importe: 20, saldo: 120, concepto: 'Transferencia De A, Concepto Uno' },
    { fecha: D(5, 10, 2026), importe: -20, saldo: 100, concepto: 'Traspaso: Pagos' },
    { fecha: D(5, 10, 2026), importe: 20, saldo: 120, concepto: 'Transferencia De A, Concepto Dos' }];
  caso('Importar: mismo día, importe y saldo', planificarImportacion(gemelos, [], D(1, 9, 2026), D(31, 8, 2027)).nuevos.length, 3);

  // --- Identificación ---
  const cand = (id, nombre, apellidos, familia, tutores, tramo, cuota) =>
    ({ id: 'JMV-00000' + id, nombre: nombre, apellidos: apellidos, familia: familia, tutores: tutores, tramo: tramo, cuota: cuota });
  const ctx = { curso: '2026-2027', titular: 'Juventudes Marianas Vicencianas España', candidatos: [
    cand(1, 'Lucía', 'Gómez Ruiz', 'FAM-1', ['Ana Ruiz Gil'], '10-15', 20),
    cand(2, 'Pablo', 'Gómez Ruiz', 'FAM-1', ['Ana Ruiz Gil'], '16-30', 30),
    cand(3, 'Juan Pedro', 'Serrano Vidal', 'FAM-2', ['Rosa Vidal Mora'], '10-15', 20),
    cand(4, 'Pedro Antonio', 'Serrano Vidal', 'FAM-2', ['Rosa Vidal Mora'], '10-15', 20),
    cand(5, 'María Isabel', 'Robles Pardo', 'FAM-3', ['Carmen Pardo Soler'], '10-15', 20),
    cand(6, 'Hugo', 'Fernández Castillo', 'FAM-4', ['Diana Castillo Rey'], '10-15', 20),
    cand(7, 'Sofía', 'Navarro Gil', 'FAM-5', ['Marta Gil Prieto'], '16-30', 30),
    cand(8, 'Andrés', 'Molina Yáñez', '', [], '16-30', 30),
    cand(9, 'Clara Inés', 'Ortega Luna', 'FAM-6', ['Clara María Luna Vega'], '16-30', 30)
  ] };
  const id = (texto, importe) => identificarSocio(texto, importe, ctx).ids;
  const T = 'Transferencia Inmediata De ';
  caso('Socio: nombre y un apellido', id(T + 'Ana Ruiz Gil, Concepto Lucia Gomez Cuota26', 20), ['JMV-000001']);
  caso('Socio: hermanos, nombre compuesto', id(T + 'Rosa Vidal Mora, Concepto Serrano Vidal Juan Pedro Cuota 26', 20), ['JMV-000003']);
  caso('Socio: hermanos, ambiguo', id(T + 'Rosa Vidal Mora, Concepto Serrano Vidal Pedro', 20), []);
  caso('Socio: todo pegado', id(T + 'Carmen Pardo Soler, Concepto Mariaisabelroblespardo', 20), ['JMV-000005']);
  caso('Socio: apellidos pegados', id(T + 'Diana Castillo Rey, Concepto Hugo Fernandezcastillo', 20), ['JMV-000006']);
  caso('Socio: "cuota" pegada al nombre', id(T + 'Diana Castillo Rey, Concepto Fernandez Castillo Hugocuota 2026', 20), ['JMV-000006']);
  caso('Socio: separado con puntos y guiones bajos', id(T + 'Diana Castillo Rey, Concepto Fernandez_castillo.hugo.cuota26', 20), ['JMV-000006']);
  caso('Socio: número de socio', id('Ingreso Anonimo En Cajero 0049 El 07/10/2026. Concepto: 2026 2027 Cuota Jmv000007. Ordenante: Marta Gil Prieto.', 30), ['JMV-000007']);
  caso('Socio: número contra nombre de otro', id(T + 'Ana Ruiz Gil, Concepto Cuota JMV-000007 Lucia Gomez', 20), []);
  caso('Socio: "JMV 2026" no es un número de socio', idsDeSocioEnTexto('Cuota JMV 2026-2027'), []);
  caso('Socio: número corto', idsDeSocioEnTexto('cuota jmv130'), ['JMV-000130']);
  caso('Socio: adulto que paga lo suyo', id('Transferencia De Andres Molina Yañez, .', 30), ['JMV-000008']);
  caso('Socio: por tutor, un hijo', id('Transferencia De Carmen Pardo Soler, .', 20), ['JMV-000005']);
  caso('Socio: por tutor, dos hijos y su suma', id('Transferencia De Ana Ruiz Gil, .', 50), ['JMV-000001', 'JMV-000002']);
  caso('Socio: por tutor, importe que no cuadra', id('Transferencia De Ana Ruiz Gil, .', 20), []);
  caso('Socio: tutora con el nombre de su hija', id('Transferencia De Clara Maria Luna Vega, .', 30), ['JMV-000009']);
  caso('Socio: ingreso de la propia asociación', id('Transferencia De Juventudes Marianas Vicencianas, Concepto Cuota Sofia Navarro', 30), ['JMV-000007']);
  caso('Socio: dos en el mismo concepto', id(T + 'Ana Ruiz Gil, Concepto Gomez Ruiz Lucia y Pablo', 50), ['JMV-000001', 'JMV-000002']);
  caso('Socio: "Mari" no es "María"', id(T + 'Pedro Prueba Uno, Concepto Pago de Mari Robles Pardo', 20), []);
  caso('Socio: solo apellidos deja pista', identificarSocio(T + 'Pedro Prueba Uno, Concepto Pago de Mari Robles Pardo', 20, ctx).pista.indexOf('JMV-000005') >= 0, true);
  caso('Socio: Daniel no es Daniela', identificarSocio(T + 'X Y, Concepto Daniel Gomez Ruiz', 20,
    { curso: '2026-2027', titular: '', candidatos: [cand(1, 'Daniela', 'Gómez Ruiz', 'F', [], '10-15', 20)] }).ids, []);

  // --- ¿Es de verdad una cuota? (importe, lo que debe, la palabra «cuota») ---
  // Con nombres inventados. Lo que debe cada uno sale de BD Socios (sin
  // los pagos que vienen de Caja) y de lo que Caja ya le asigna.
  const ctxDeuda = () => {
    const c = { curso: '2026-2027', titular: '', tramos: { '10-15': 'I11', '16-30': 'I12' }, candidatos: [
      cand(1, 'Lucía', 'Gómez Ruiz', 'FAM-1', ['Ana Ruiz Gil'], '10-15', 20),
      cand(2, 'Pablo', 'Gómez Ruiz', 'FAM-1', ['Ana Ruiz Gil'], '16-30', 30),
      cand(7, 'Sofía', 'Navarro Gil', 'FAM-5', ['Marta Gil Prieto'], '16-30', 30),
      cand(8, 'Andrés', 'Molina Yáñez', '', [], '16-30', null),
      Object.assign(cand(9, 'Clara Inés', 'Ortega Luna', 'FAM-6', [], '16-30', 30), { exenta: true })] };
    anotarDeudas(c.candidatos, [
      { ID_INSCRIPCION: 'JMV-000007@2026-2027', Importe: 30, Referencia: '' },                  // pagada en BD Socios
      { ID_INSCRIPCION: 'JMV-000002@2026-2027', Importe: 30, Referencia: 'TES-20261001-01' },   // de Caja: no cuenta aquí
      { ID_INSCRIPCION: 'JMV-000001@2026-2027', Importe: '', Referencia: '' }                   // de Tally, sin conciliar
    ], [filaCaja({ id: '20261001-01', cantidad: 10, idSocio: 'JMV-000002', metodo: 'Transferencia' })], '2026-2027');
    return c;
  };
  caso('Cuota: lo que debe cada uno', ctxDeuda().candidatos.map(c => c.debe), [20, 20, 0, null, 0]);
  const movCuota = (concepto, importe, c) => identificarMovimiento({ concepto: T + 'Ana Ruiz Gil, Concepto ' + concepto, importe: importe }, c);
  const tipo = r => r.ids.length ? r.ids.join(',') : (r.sospecha ? r.sospecha.tipo : '');
  caso('Cuota: nombre, «cuota» e importe que debe', tipo(movCuota('Cuota Lucia Gomez', 20, ctxDeuda())), 'JMV-000001');
  caso('Cuota: un pago parcial también lo es', tipo(movCuota('Cuota Lucia Gomez', 10, ctxDeuda())), 'JMV-000001');
  caso('Cuota: más de lo que debe, no', tipo(movCuota('Cuota Lucia Gomez', 50, ctxDeuda())), 'importe');
  caso('Cuota: debe lo que queda tras Caja', tipo(movCuota('Cuota Pablo Gomez', 30, ctxDeuda())), 'importe');
  caso('Cuota: ya pagada, no', tipo(movCuota('Cuota Sofia Navarro', 30, ctxDeuda())), 'pagada');
  caso('Cuota: exenta, no', tipo(movCuota('Cuota Clara Ines Ortega', 30, ctxDeuda())), 'pagada');
  caso('Cuota: sin la palabra «cuota», a confirmar', tipo(movCuota('Lucia Gomez', 20, ctxDeuda())), 'sinCuota');
  caso('Cuota: «cuota» pegada vale', tipo(movCuota('Gomez_ruiz.lucia.cuota26', 20, ctxDeuda())), 'JMV-000001');
  caso('Cuota: el número de socio sin «cuota», a confirmar', tipo(movCuota('Jmv000001 Lucia', 20, ctxDeuda())), 'sinCuota');
  caso('Cuota: sin importe de cuota no se mira el importe', tipo(identificarMovimiento(
    { concepto: 'Transferencia De Andres Molina Yañez, Concepto Cuota', importe: 75 }, ctxDeuda())), 'JMV-000008');
  caso('Cuota: catequista que ingresa lo de una actividad', (() => {
    const r = identificarMovimiento({ concepto: 'Transferencia De Andres Molina Yañez, Concepto Rifa navidad', importe: 140 }, ctxDeuda());
    return [r.ids, r.sospecha.tipo, r.sospecha.ids, r.nota.indexOf('Sin asignar') === 0];
  })(), [[], 'sinCuota', ['JMV-000008'], true]);
  caso('Cuota: lo asignado se descuenta para el siguiente', (() => {
    const c = ctxDeuda();
    return [tipo(movCuota('Cuota Lucia Gomez', 20, c)), tipo(movCuota('Cuota Lucia Gomez', 20, c))];
  })(), ['JMV-000001', 'pagada']);
  caso('Cuota: sospechoso lleva partida por si se confirma', movCuota('Lucia Gomez', 20, ctxDeuda()).sospecha.partida, 'I11');
  caso('Cuota: tras importar, sin partida (ingresos también; sin los sospechosos)', movimientosSinPartida([
    filaCaja({ id: 'A', cantidad: -12, metodo: 'Tarjeta', huella: 'h' }),
    filaCaja({ id: 'B', cantidad: 140, metodo: 'Transferencia', huella: 'h' }),
    filaCaja({ id: 'C', cantidad: 20, metodo: 'Transferencia', huella: 'h' }),
    filaCaja({ id: 'D', cantidad: 20, metodo: 'Transferencia', partida: 'I11', idSocio: 'JMV-000001', huella: 'h' }),
    filaCaja({ id: 'E', cantidad: 5, metodo: CAJA.EFECTIVO })
  ], ['C'], ['B']).map(x => x.id + (x.nuevo ? '*' : '')), ['A', 'B*']);

  // --- Traspasos entre banco y efectivo ---
  const ingresoCentro = { fecha: D(7, 10, 2026), importe: 50, saldo: 600,
    concepto: 'Ingreso Anonimo En Cajero 0049 El 07/10/2026. Concepto: Navarro Sofia Cuota26. Ordenante: Juventudes Marianas Vicencianas Espa�a.' };
  const ingresoFamilia = { fecha: D(7, 10, 2026), importe: 20, saldo: 620,
    concepto: 'Ingreso Anonimo En Cajero 0049 El 07/10/2026. Concepto: Cuota Jmv000001. Ordenante: Ana Ruiz Gil.' };
  const retirada = { fecha: D(9, 10, 2026), importe: -100, saldo: 520, concepto: 'Reintegro Efectivo Cajero 0049 El 09/10/2026' };
  caso('Traspaso: retirada de cajero', tipoDeTraspaso(retirada), 'retirada');
  // Una familia que ingresa en el cajero sin identificarse sale con la
  // asociación como ordenante: sin traspaso declarado por tesorería, es un cobro.
  const sinDeclarar = planificarTraspasos(planificarImportacion([ingresoCentro, ingresoFamilia].map(m => Object.assign({}, m)),
    [], D(1, 9, 2026), D(31, 8, 2027)), []);
  caso('Traspaso: ingreso en cajero no declarado es un cobro', sinDeclarar.nuevos.map(m => m.traspaso), [null, null]);
  const marcadoAMano = [filaCaja({ fila: 9, id: '20261007-01', fecha: D(7, 10, 2026), cantidad: 50, partida: CAJA.TRASPASO,
    metodo: 'Ingreso en cajero' })];
  const declarado = planificarTraspasos(planificarImportacion([Object.assign({}, ingresoCentro)], marcadoAMano,
    D(1, 9, 2026), D(31, 8, 2027)), marcadoAMano);
  caso('Traspaso: fila del banco marcada a mano, se crea la de efectivo', declarado.fusiones.map(x => x.m.traspaso.espejo), [true]);

  // La pata de efectivo de la retirada no estaba: se crea. La del ingreso
  // ya se había apuntado a mano: se empareja.
  const cajaT = [
    filaCaja({ fila: 4, id: '20261006-01', fecha: D(6, 10, 2026), cantidad: -50, partida: CAJA.TRASPASO, metodo: CAJA.EFECTIVO }),
    filaCaja({ fila: 5, id: '20261001-01', fecha: D(1, 10, 2026), cantidad: 30, metodo: CAJA.EFECTIVO, idSocio: 'JMV-000007' })
  ];
  const planT = planificarTraspasos(planificarImportacion([ingresoCentro, ingresoFamilia, retirada].map(m => Object.assign({}, m)),
    cajaT, D(1, 9, 2026), D(31, 8, 2027)), cajaT);
  caso('Traspaso: plan del importador', planT.nuevos.map(m => m.traspaso && [m.traspaso.tipo, m.traspaso.espejo, m.traspaso.pareja || '']),
    [['ingreso', false, '20261006-01'], null, ['retirada', true, '']]);
  const espejo = filaDeEfectivoDelTraspaso(planT.nuevos[2], '20261009-01', '20261009-02');
  caso('Traspaso: la pata de efectivo', [espejo[colCaja('Cantidad') - 1], espejo[colCaja('Método de pago') - 1], espejo[colCaja('Partida') - 1]],
    [100, CAJA.EFECTIVO, CAJA.TRASPASO]);
  caso('Traspaso: el concepto nombra una cuota ya apuntada en efectivo', notaDeTraspaso(planT.nuevos[0], ctx, cajaT).charAt(0) !== '⚠', true);
  caso('Traspaso: el concepto nombra una cuota sin apuntar', notaDeTraspaso(planT.nuevos[0], ctx, cajaT.slice(0, 1)).charAt(0), '⚠');
  const emp = emparejarTraspasos([
    filaCaja({ fila: 1, id: 'b1', fecha: D(7, 10, 2026), cantidad: 50, partida: CAJA.TRASPASO, metodo: 'Ingreso en cajero' }),
    filaCaja({ fila: 2, id: 'e1', fecha: D(6, 10, 2026), cantidad: -50, partida: CAJA.TRASPASO, metodo: CAJA.EFECTIVO }),
    filaCaja({ fila: 3, id: 'b2', fecha: D(9, 10, 2026), cantidad: -100, partida: CAJA.TRASPASO, metodo: 'Retirada en cajero' })]);
  caso('Traspaso: patas sueltas', emp.sueltas.map(f => f.id), ['b2']);
  caso('Traspaso: nunca lleva ID de socio', !!pagosDeseados(filaCaja({ id: 'x', cantidad: 50, partida: CAJA.TRASPASO,
    idSocio: 'JMV-000001' }), {}, '2026-2027').error, true);

  // --- Sincronización ---
  const aj = { curso: '2026-2027', inicio: D(1, 9, 2026), fin: new Date(2027, 7, 31, 23, 59, 59),
               tramos: { '10-15': 'I11', '16-30': 'I12', '31+': 'I13' } };
  const ins = [
    { ID_INSCRIPCION: 'JMV-000001@2026-2027', Importe_cuota: 20, Tramo_cuota: '10-15' },
    { ID_INSCRIPCION: 'JMV-000002@2026-2027', Importe_cuota: 30, Tramo_cuota: '16-30' },
    { ID_INSCRIPCION: 'JMV-000003@2026-2027', Importe_cuota: 20, Tramo_cuota: '10-15' }
  ];
  const pagos = [
    { _fila: 2, ID_PAGO: 'PAG-000001', ID_INSCRIPCION: 'JMV-000001@2026-2027', ID_SOCIO: 'JMV-000001', Importe: '',
      Medio: 'Transferencia', Referencia: '', Conciliado: 'No', Notas: 'Formulario.' },
    { _fila: 3, ID_PAGO: 'PAG-000002', ID_INSCRIPCION: 'JMV-000003@2026-2027', ID_SOCIO: 'JMV-000003', Importe: 30,
      Medio: 'Transferencia', Referencia: 'TES-20260910-01', Conciliado: 'Sí', Notas: SOCIOS.MARCA_CREADO + ' Creado.' }
  ];
  const caja = [
    filaCaja({ fila: 4, id: '20260905-01', fecha: D(5, 9, 2026), cantidad: 20, metodo: 'Transferencia', idSocio: 'JMV-000001' }),
    filaCaja({ fila: 5, id: '20260910-01', fecha: D(10, 9, 2026), cantidad: 30, metodo: 'Transferencia', idSocio: 'JMV-000002' }),
    filaCaja({ fila: 6, id: '20260911-01', fecha: D(11, 9, 2026), cantidad: 20, metodo: 'Transferencia', idSocio: 'JMV-000009' }),
    filaCaja({ fila: 7, id: '20260912-01', fecha: D(12, 9, 2026), cantidad: 40, metodo: 'Transferencia', idSocio: 'JMV-000001, JMV-000002' })
  ];
  const s = planificarSincronizacion(caja, pagos, ins, aj, D(18, 10, 2026));
  caso('Sincronizar: concilia el pago de Tally', s.cambiar.filter(c => c.ID_PAGO === 'PAG-000001')
    .map(c => [c.cambios.Importe, c.cambios.Referencia, c.cambios.Conciliado]), [[20, 'TES-20260905-01', 'Sí']]);
  caso('Sincronizar: borra lo creado si cambia el socio', s.borrar.map(b => b.ID_PAGO), ['PAG-000002']);
  caso('Sincronizar: crea el pago nuevo', s.crear.map(c => [c.registro.ID_INSCRIPCION, c.registro.Importe]), [['JMV-000002@2026-2027', 30]]);
  caso('Sincronizar: sin inscripción y suma que no cuadra', Object.keys(s.errores).sort(), ['6', '7']);
  caso('Sincronizar: partida por tramo', s.partidas, { 4: 'I11', 5: 'I12' });
  caso('Sincronizar: inscripciones a recalcular', s.afectadas.slice().sort(),
    ['JMV-000001@2026-2027', 'JMV-000002@2026-2027', 'JMV-000003@2026-2027']);

  // La segunda pasada, con BD Socios ya al día, no hace nada.
  const despues = [
    Object.assign({}, pagos[0], { Importe: 20, Referencia: 'TES-20260905-01', Conciliado: 'Sí' }),
    { _fila: 4, ID_PAGO: 'PAG-000003', ID_INSCRIPCION: 'JMV-000002@2026-2027', ID_SOCIO: 'JMV-000002', Importe: 30,
      Medio: 'Transferencia', Referencia: 'TES-20260910-01', Conciliado: 'Sí', Fecha: D(10, 9, 2026), Notas: SOCIOS.MARCA_CREADO + ' Creado.' }
  ];
  const s2 = planificarSincronizacion(caja.slice(0, 2), despues, ins, aj, D(18, 10, 2026));
  caso('Sincronizar: segunda pasada sin cambios', [s2.cambiar.length, s2.crear.length, s2.borrar.length], [0, 0, 0]);
  // Si se borra el ID de socio, se desconcilia el de Tally.
  const s3 = planificarSincronizacion([filaCaja({ fila: 4, id: '20260905-01', fecha: D(5, 9, 2026), cantidad: 20, metodo: 'Transferencia' })],
    despues.slice(0, 1), ins, aj, D(18, 10, 2026));
  caso('Sincronizar: quitar el socio desconcilia', s3.cambiar.map(c => [c.cambios.Referencia, c.cambios.Conciliado]), [['', 'No']]);
  caso('Cuota: regla de BD Socios', [estadoDeCuota(20, 20, ''), estadoDeCuota(10, 20, ''), estadoDeCuota(0, 20, ''),
    estadoDeCuota(0, 20, 'Exención total')], ['Sí', 'Parcial', 'No', 'Exenta']);

  // --- Informes ---
  const partidas = {
    ingresos: [{ codigo: 'I11', descripcion: 'Cuotas', seccion: SECCIONES[0], importe: 100 },
               { codigo: 'I21', descripcion: 'Actividades', seccion: SECCIONES[1], importe: 200 }],
    gastos: [{ codigo: 'G21', descripcion: 'Actividades', seccion: SECCIONES[1], importe: 150 }]
  };
  const mov = [
    filaCaja({ id: 'a', fecha: D(5, 9, 2026), cantidad: 20, partida: 'I11', idSocio: 'JMV-000001', metodo: 'Transferencia' }),
    filaCaja({ id: 'b', fecha: D(6, 9, 2026), cantidad: -60, partida: 'G21', subpartida: 'G21T', metodo: 'Tarjeta', descripcion: 'Autobús' }),
    filaCaja({ id: 'c', fecha: D(7, 9, 2026), cantidad: 80, partida: 'I21', metodo: CAJA.EFECTIVO }),
    filaCaja({ id: 'd', fecha: D(8, 9, 2026), cantidad: -80, partida: CAJA.TRASPASO, metodo: CAJA.EFECTIVO }),
    filaCaja({ id: 'e', fecha: D(8, 9, 2026), cantidad: 80, partida: CAJA.TRASPASO, metodo: 'Ingreso en cajero' }),
    filaCaja({ id: 'f', fecha: D(9, 9, 2026), cantidad: 5, metodo: 'Transferencia' }),
    filaCaja({ id: 'g', fecha: D(1, 12, 2026), cantidad: -10, partida: 'G21', metodo: 'Tarjeta', factura: 'http://x' })
  ];
  const inf = calcularInforme(mov, partidas, { banco: 1000, efectivo: 10 }, D(30, 11, 2026));
  caso('Informe: saldos finales', inf.saldos.final, { banco: 1045, efectivo: 10, total: 1055 });
  caso('Informe: cuadra', inf.cuadre.diferencia, 0);
  caso('Informe: real por partida', inf.ingresos.map(p => p.real).concat(inf.gastos.map(p => p.real)), [20, 80, 60]);
  caso('Informe: sin partida', inf.sinPartida, { n: 1, importe: 5 });
  caso('Informe: pagos sin factura', inf.gastosSinFactura.map(m => m.id), ['b']);
  caso('Informe: nunca el concepto del banco', inf.movimientos[0].concepto, 'Cuota de socio');
  const act = calcularInformeActividad(mov, { titulo: 'Convivencia', nombre: 'Act · Convivencia', ingresos: 'I21', gastos: 'G21',
    subpartidas: [{ codigo: 'G21T', descripcion: 'Transporte', presupuesto: 50 }] }, partidas, D(31, 12, 2026));
  caso('Actividad: resumen', act.resumen, { presI: 200, realI: 80, presG: 150, realG: 70, presB: 50, realB: 10 });
  caso('Actividad: subpartida', act.subpartidas.map(x => [x.codigo, x.real, x.diferencia]), [['G21T', 60, 10]]);
  caso('Actividad: sin subpartida', act.sinSubpartida, { ingresos: 80, gastos: 10 });
  caso('Subpartidas por defecto: actividad', subpartidasPorDefecto('actividad', 'I21', 'G21').map(x => x[0]),
    ['G21A', 'G21M', 'G21T', 'G21MT']);
  caso('Subpartidas por defecto: financiación', subpartidasPorDefecto('financiacion', 'I31', 'G31'),
    [['I31V', 'Ventas'], ['G31MT', 'Material'], ['G31P', 'Promoción']]);
  caso('Subpartidas por defecto: sin partida de ingresos', subpartidasPorDefecto('financiacion', '', 'G31').map(x => x[0]),
    ['G31MT', 'G31P']);
  const sembradas = { ingresos: PRESUPUESTO.INGRESOS.map(x => ({ codigo: x[0] })), gastos: PRESUPUESTO.GASTOS.map(x => ({ codigo: x[0] })) };
  caso('Partida nueva: actividad y financiación', [siguientePartidaLibre(sembradas, 2), siguientePartidaLibre(sembradas, 3)], [3, 2]);
  caso('Partida nueva: libre en los dos lados', siguientePartidaLibre({ ingresos: [{ codigo: 'I21' }, { codigo: 'I23' }],
    gastos: [{ codigo: 'G24' }, { codigo: 'G31' }] }, 2), 5);
  caso('Partida nueva: sección vacía', siguientePartidaLibre({ ingresos: [{ codigo: 'I11' }], gastos: [] }, 3), 1);

  // --- Ventana de partidas: partida y subpartida nuevas ---
  const conDesc = lista => lista.map(x => ({ codigo: x[0], descripcion: x[1], seccion: SECCIONES[parseInt(x[0].charAt(1), 10) - 1] }));
  const presu = { ingresos: conDesc(PRESUPUESTO.INGRESOS.concat([['I23', 'Convivencia de otoño']])),
                  gastos: conDesc(PRESUPUESTO.GASTOS.concat([['G23', 'Convivencia de otoño']])) };
  const hojasAct = [{ nombre: 'Act · Convivencia de otoño', tipo: 'actividad', titulo: 'Convivencia de otoño', ingresos: 'I23', gastos: 'G23',
    subpartidas: [{ codigo: 'G23A', descripcion: 'Alojamiento' }, { codigo: 'G23T', descripcion: 'Transporte' }] }];
  const pp = planDePartida({ seccion: 1, lado: 'gastos', descripcion: '  Seguros ', importeGastos: '120,50' }, presu, []);
  caso('Partida: solo gastos, con importe', [pp.errores, pp.partidas, pp.hoja],
    [[], [{ codigo: 'G15', descripcion: 'Seguros', importe: 120.5 }], null]);
  const pa = planDePartida({ seccion: 2, lado: 'ambos', descripcion: 'Campamento: verano', hoja: true, subpartidas: true }, presu, []);
  caso('Partida: pareja de actividad con su hoja', [pa.partidas.map(x => [x.codigo, x.importe]), pa.hoja],
    [[['I24', ''], ['G24', '']], { tipo: 'actividad', nombre: 'Act · Campamento verano', titulo: 'Campamento verano',
      ingresos: 'I24', gastos: 'G24', subpartidas: true }]);
  caso('Partida: de financiación, solo ingresos', planDePartida({ seccion: 3, lado: 'ingresos', descripcion: 'Lotería', hoja: true }, presu, []).hoja,
    { tipo: 'financiacion', nombre: 'Fin · Lotería', titulo: 'Lotería', ingresos: 'I32', gastos: '', subpartidas: false });
  caso('Partida: en Operaciones nunca crea hoja', planDePartida({ seccion: 1, lado: 'ambos', descripcion: 'Rifa', hoja: true }, presu, []).hoja, null);
  caso('Partida: errores', [
    planDePartida({ seccion: '', lado: 'gastos', descripcion: 'X' }, presu, []).errores,
    planDePartida({ seccion: 1, lado: '', descripcion: '' }, presu, []).errores,
    planDePartida({ seccion: 1, lado: 'gastos', descripcion: 'material', importeGastos: 'mucho' }, presu, []).errores,
    planDePartida({ seccion: 2, lado: 'ambos', descripcion: 'Pascua', hoja: true }, presu, ['Act · Pascua']).errores
  ], [['Elige la sección.'],
    ['Elige si la partida es de ingresos, de gastos o de los dos.', 'Falta el nombre de la partida.'],
    ['El importe presupuestado de gastos no es un número válido.', 'Ya existe G12 · Material.'],
    ['Ya hay una hoja llamada «Act · Pascua». Cambia el nombre o desmarca la casilla de la hoja.']]);

  const ps = planDeSubpartida({ partida: 'G23', sufijo: 's', descripcion: 'Seguros', presupuesto: '40' }, presu, hojasAct, []);
  caso('Subpartida: a la hoja de su partida', [ps.errores, ps.codigo, ps.presupuesto, ps.hoja, ps.nueva],
    [[], 'G23S', 40, 'Act · Convivencia de otoño', null]);
  const pn = planDeSubpartida({ partida: 'G12 · Material', sufijo: 'Pá', descripcion: 'Papelería' }, presu, hojasAct, ['Act · Material']);
  caso('Subpartida: partida sin hoja la estrena, con su pareja', [pn.errores, pn.codigo, pn.presupuesto, pn.nueva],
    [[], 'G12PA', '', { tipo: 'actividad', nombre: 'Act · Material (G12)', titulo: 'Material', ingresos: 'I12', gastos: 'G12' }]);
  caso('Subpartida: en Donaciones, hoja de actividad con su pareja', planDeSubpartida(
    { partida: 'I41', sufijo: 'P', descripcion: 'Parroquia' }, presu, hojasAct, []).nueva,
    { tipo: 'actividad', nombre: 'Act · Donaciones recibidas', titulo: 'Donaciones recibidas', ingresos: 'I41', gastos: 'G41' });
  caso('Subpartida: sección 3', planDeSubpartida({ partida: 'G31', sufijo: 'P', descripcion: 'Promoción' }, presu, hojasAct, []).nueva.tipo,
    'financiacion');
  caso('Subpartida: la pareja con hoja propia no entra', planDeSubpartida({ partida: 'G22', sufijo: 'X', descripcion: 'X' }, presu,
    hojasAct.concat([{ nombre: 'Act · Encuentro', ingresos: 'I22', gastos: '', subpartidas: [] }]), []).nueva,
    { tipo: 'actividad', nombre: 'Act · Actividades JMV externas', titulo: 'Actividades JMV externas', ingresos: '', gastos: 'G22' });
  caso('Subpartida: errores', [
    planDeSubpartida({ partida: 'G23', sufijo: 'T', descripcion: 'Taxi' }, presu, hojasAct, []).errores,
    planDeSubpartida({ partida: 'G23', sufijo: 'T2', descripcion: '' }, presu, hojasAct, []).errores,
    planDeSubpartida({ partida: 'G99', sufijo: 'A', descripcion: 'A', presupuesto: 'x' }, presu, hojasAct, []).errores,
    planDeSubpartida({ partida: 'I23', sufijo: 'Z', descripcion: 'Z' }, presu, [Object.assign({}, hojasAct[0],
      { subpartidas: Array.from({ length: ACT.FILAS_SUB }, (x, i) => ({ codigo: 'G23' + String.fromCharCode(65 + i) })) })], []).errores
  ], [['Ya existe la subpartida G23T, en la hoja «Act · Convivencia de otoño».'],
    ['Después del código de la partida van de 1 a 4 letras (sin números): G23S, G12P…', 'Falta el nombre de la subpartida.'],
    ['La partida G99 no está en el Presupuesto.', 'El presupuesto no es un número válido.'],
    [`La hoja «Act · Convivencia de otoño» ya tiene sus ${ACT.FILAS_SUB} subpartidas. Borra alguna que no se use.`]]);
  const dv = datosDeVentanaDePartidas(presu, hojasAct, 'subpartida');
  caso('Ventana de partidas: pestaña, números libres y subpartidas usadas', [dv.pestaña, dv.libres, dv.hojas[0].subpartidas,
    datosDeVentanaDePartidas(presu, [], 'otra').pestaña], ['subpartida', [5, 4, 2, 2], ['G23A', 'G23T'], 'actividad']);
  caso('Ventana de partidas: desde un asiento, con su lado', [dv.vuelta, datosDeVentanaDePartidas(presu, [], 'partida', { lado: 'G', partida: 'G23' }).vuelta,
    datosDeVentanaDePartidas(presu, [], 'partida', { lado: 'X' }).vuelta], [null, { lado: 'G', partida: 'G23' }, null]);
  caso('Volver al asiento: solo lo del lado del asiento', [codigoDeVuelta({ lado: 'G' }, 'G24', ''), codigoDeVuelta({ lado: 'G' }, 'G23', 'G23S'),
    codigoDeVuelta({ lado: 'I' }, 'G24', ''), codigoDeVuelta({ lado: 'I' }, '', '')],
    [{ partida: 'G24', subpartida: '' }, { partida: 'G23', subpartida: 'G23S' }, null, null]);
  // Crear una hoja de actividad desde una ventana no puede escribir
  // fórmulas: tendría que cambiar el idioma y Sheets recargaría la página.
  const llamadas = [];
  const rango = new Proxy({}, { get: (t, k) => (...args) => { llamadas.push(k); return rango; } });
  escribirValoresDeActividad({ getRange: () => rango }, 'Pascua', 'I24', 'G24', [['G24A', 'Alojamiento', 50]], 'Actividad');
  caso('Hoja de actividad copiada: solo valores, nunca fórmulas', llamadas.filter(k => /formula|validation/i.test(k)), []);
  caso('Subpartida: el plan dice su partida', planDeSubpartida({ partida: 'G23', sufijo: 'S', descripcion: 'Seguros' }, presu, hojasAct, []).partida, 'G23');
  caso('Tipo de hoja por su metadato', [tipoDeActividad('1'), tipoDeActividad('financiacion'), tipoDeActividad('')],
    ['actividad', 'financiacion', 'actividad']);
  caso('Saldos a una fecha', saldosALaFecha(mov, { banco: 1000, efectivo: 10 }, D(31, 8, 2027)), { banco: 1035, efectivo: 10 });
  caso('Descuadre con el banco', descuadresDeSaldo([
    filaCaja({ id: 'x', fecha: D(2, 9, 2026), cantidad: 20, saldoExtracto: 1020 }),
    filaCaja({ id: 'y', fecha: D(3, 9, 2026), cantidad: 10, saldoExtracto: 1031 })], { banco: 1000, efectivo: 0 }).map(x => x.id), ['y']);

  // --- Ejercicio anterior: ya está en el saldo inicial ---
  // Banco real a 1/9: 1.000. Llega el 5/9 un cobro de 50 del curso pasado,
  // que tesorería ya sumó al saldo inicial (B1 = 1.050).
  const EA = CAJA.EJERCICIO_ANTERIOR;
  const filasEA = [
    filaCaja({ fila: 4, id: 'a', fecha: D(3, 9, 2026), cantidad: 20, partida: 'I11', metodo: 'Transferencia', saldoExtracto: 1020 }),
    filaCaja({ fila: 5, id: 'b', fecha: D(5, 9, 2026), cantidad: 50, partida: EA, metodo: 'Transferencia', saldoExtracto: 1070,
      idSocio: 'JMV-000001' }),
    filaCaja({ fila: 6, id: 'c', fecha: D(6, 9, 2026), cantidad: -10, partida: 'G21', metodo: 'Tarjeta', saldoExtracto: 1060, factura: 'x' })
  ];
  caso('Ejercicio anterior: cuadra con el banco antes y después de llegar', descuadresDeSaldo(filasEA, { banco: 1050, efectivo: 0 }), []);
  caso('Ejercicio anterior: sin marcar, descuadra', descuadresDeSaldo(filasEA.map(f => Object.assign({}, f, { partida: '' })),
    { banco: 1050, efectivo: 0 }).length > 0, true);
  const infEA = calcularInforme(filasEA, partidas, { banco: 1050, efectivo: 0 }, D(30, 9, 2026));
  caso('Ejercicio anterior: el informe no lo ve', [infEA.saldos.final.banco, infEA.cuadre.diferencia, infEA.movimientos.length, infEA.sinPartida.n],
    [1060, 0, 2, 0]);
  caso('Ejercicio anterior: no mueve el saldo de cierre', saldosALaFecha(filasEA, { banco: 1050, efectivo: 0 }, D(31, 8, 2027)),
    { banco: 1060, efectivo: 0 });
  caso('Ejercicio anterior: no va a BD Socios (sin error)', pagosDeseados(filasEA[1], {}, '2026-2027'), { asignaciones: [] });
  const sEA = planificarSincronizacion([filasEA[1]], [Object.assign({}, despues[0], { Referencia: 'TES-b' })], ins, aj, D(18, 10, 2026));
  caso('Ejercicio anterior: deshace lo que la importación había enlazado', sEA.cambiar.map(c => c.cambios.Conciliado), ['No']);

  // --- Desplegables con nombre y menú ---
  caso('Desplegable: deja solo el código', [codigoDeOpcion('G21 · Convivencia de otoño'), codigoDeOpcion('G21A · Alojamiento (Convivencia)'),
    codigoDeOpcion('G21'), codigoDeOpcion(CAJA.TRASPASO), codigoDeOpcion('')], ['G21', 'G21A', 'G21', CAJA.TRASPASO, '']);
  caso('Desplegable de subpartidas: con nombre y luego los códigos', opcionesDeSubpartidas(listaDeSubpartidas([
    { titulo: 'Convivencia', subpartidas: [{ codigo: 'G21T', descripcion: 'Transporte' }, { codigo: 'G21A', descripcion: 'Alojamiento' }] },
    { titulo: 'Rastrillo', subpartidas: [{ codigo: 'I31V', descripcion: '' }, { codigo: 'G21A', descripcion: 'Repetida' }] }])),
    ['G21A · Alojamiento (Convivencia)', 'G21T · Transporte (Convivencia)', 'I31V · (Rastrillo)', 'G21A', 'G21T', 'I31V']);
  caso('Menú: quita lo que no existe y los separadores sobrantes', limpiarMenu(['-', ['A', 'a'], '-', '-', ['B', 'no'],
    { sub: 'S', entradas: [['C', 'no']] }, '-', ['D', 'd'], '-'], n => n !== 'no'), [['A', 'a'], '-', ['D', 'd']]);
  caso('Menú: todas sus funciones existen', limpiarMenu(entradasDelMenu(), n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })
    .length, entradasDelMenu().length);

  // --- Validaciones de la ventana de asientos ---
  const ibanBueno = 'GB82 WEST 1234 5698 7654 32';   // el ejemplo de la norma ISO 13616
  caso('IBAN: válido, con espacios o seguido', [ibanValido(ibanBueno), ibanValido(compactar(ibanBueno))], [true, true]);
  caso('IBAN: una errata', ibanValido('GB82 WEST 1234 5698 7654 33'), false);
  caso('IBAN: español incompleto', ibanValido('E' + 'S91 2100 0418 4502 0005 133'), false);
  caso('IBAN: formato', formatoIban('gb82west12345698765432'), 'GB82 WEST 1234 5698 7654 32');
  caso('CIF/NIF', ['12345678Z', '12345678A', 'X1234567L', 'B12345674', 'B12345675', 'Q1234567D', 'Q12345674', 'FR123456']
    .map(documentoFiscalValido), [true, false, true, true, false, true, false, null]);
  caso('Texto para el banco', textoParaBanco('  Cañas y albóndigas: 1ª cena € '), 'Canas y albondigas: 1 cena');
  caso('Asunto: empieza por el ID', asuntoDeTransferencia('20261015-01', 'Material convivencia'), '20261015-01 Material convivencia');
  caso('Asunto: sin el ID dos veces', asuntoDeTransferencia('20261015-01', '20261015-01 Material'), '20261015-01 Material');
  caso('Asunto: como mucho 140', asuntoDeTransferencia('20261015-01', 'x'.repeat(300)).length, ASIENTOS.ASUNTO_MAX);
  caso('ID de asiento en el concepto', [
    idsDeAsientoEnConcepto('Transferencia A Favor De Papeleria Central Sl, Concepto 20261015-01 Material'),
    idsDeAsientoEnConcepto('Transf. A Favor De X Concepto 2026101502'),
    idsDeAsientoEnConcepto('Pago Con Tarjeta El 05/09/2026 Ref 123456789012'),
    idsDeAsientoEnConcepto('Concepto 20261399-01')], [['20261015-01'], ['20261015-02'], [], []]);
  caso('Método: transferencia que dice «compra»', metodoDeConcepto('Transferencia A Favor De X, Concepto 20261015-01 Compra De Material', -20),
    'Transferencia');

  // --- Transferencias pendientes ---
  const fp = filaDeCaja((() => {
    const v = new Array(CAJA.COLUMNAS.length).fill('');
    v[colCaja('ID Transacción') - 1] = '20261015-01'; v[colCaja('Fecha') - 1] = D(15, 10, 2026);
    v[colCaja('Cantidad') - 1] = -125.4; v[colCaja('Fecha de pago') - 1] = CAJA.PENDIENTE;
    v[colCaja('Método de pago') - 1] = 'Transferencia';
    return v;
  })(), 9);
  caso('Pendiente: se lee de la hoja', [fp.pendiente, fp.fechaEfectiva, fp.fechaPago], [true, null, null]);
  const conPendientes = [
    filaCaja({ fila: 4, id: '20261001-01', fecha: D(1, 10, 2026), cantidad: 20, partida: 'I11', metodo: 'Transferencia', saldoExtracto: 1020, huella: 'h1' }),
    filaCaja({ fila: 5, id: '20261015-01', fecha: D(15, 10, 2026), cantidad: -125.4, partida: 'G21', metodo: 'Transferencia', pendiente: true }),
    filaCaja({ fila: 6, id: '20261016-01', fecha: D(16, 10, 2026), cantidad: -80, partida: 'G12', metodo: 'Transferencia', pendiente: true })
  ];
  caso('Pendiente: no mueve el saldo ni descuadra', [saldosALaFecha(conPendientes, { banco: 1000, efectivo: 0 }, D(31, 8, 2027)).banco,
    descuadresDeSaldo(conPendientes, { banco: 1000, efectivo: 0 }).length], [1020, 0]);
  caso('Pendiente: no sale en el informe a fecha', calcularInforme(conPendientes, partidas, { banco: 1000, efectivo: 0 }, D(31, 8, 2027))
    .movimientos.map(m => m.id), ['20261001-01']);
  const planP = planificarImportacion([
    { fecha: D(30, 10, 2026), importe: -125.4, saldo: 894.6, concepto: 'Transferencia A Favor De Papeleria Central Sl, Concepto 20261015-01 Material' },
    { fecha: D(2, 11, 2026), importe: -80, saldo: 814.6, concepto: 'Pago Con Tarjeta En Libreria Del Centro' },
    { fecha: D(20, 11, 2026), importe: -80, saldo: 734.6, concepto: 'Transferencia A Favor De Imprenta Sol, Concepto Carteles' }
  ], conPendientes, D(1, 9, 2026), D(31, 8, 2027));
  caso('Pendiente: se reconoce por el ID del concepto, aunque sea semanas después',
    planP.fusiones.map(x => [x.id, x.pendiente, fechaCompacta(x.m.fecha)]), [['20261015-01', true, '20261030'], ['20261016-01', true, '20261120']]);
  caso('Pendiente: un pago con tarjeta del mismo importe no es la transferencia', planP.nuevos.map(m => m.importe), [-80]);
  const planOtro = planificarImportacion([{ fecha: D(30, 10, 2026), importe: -125, saldo: 895,
    concepto: 'Transferencia A Favor De Papeleria Central Sl, Concepto 20261015-01 Material' }], conPendientes, D(1, 9, 2026), D(31, 8, 2027));
  caso('Pendiente: el ID con otro importe no se fusiona y avisa', [planOtro.fusiones.length, /20261015-01/.test(planOtro.nuevos[0].aviso || '')], [0, true]);

  // --- Qué listas de la ventana ---
  caso('Ventana: qué falta en cada asiento', [
    filaCaja({ cantidad: -12, metodo: 'Tarjeta', huella: 'h' }),
    filaCaja({ cantidad: -12, metodo: 'Tarjeta', partida: 'G12', huella: 'h' }),
    filaCaja({ cantidad: -12, metodo: 'Tarjeta', partida: 'G12', factura: 'x' }),
    filaCaja({ cantidad: -3, metodo: 'Cargo bancario', huella: 'h' }),
    filaCaja({ cantidad: -50, metodo: 'Retirada en cajero', partida: CAJA.TRASPASO }),
    filaCaja({ cantidad: -80, metodo: 'Transferencia', partida: 'G12', pendiente: true }),
    filaCaja({ cantidad: -5, metodo: CAJA.EFECTIVO, partida: 'G12' }),
    filaCaja({ cantidad: 20, metodo: 'Transferencia' }),
    filaCaja({ cantidad: 20, metodo: 'Transferencia', partida: 'I11' }),
    filaCaja({ cantidad: 20, metodo: 'Transferencia', idSocio: 'JMV-000001' })
  ].map(f => { const c = clasificarAsiento(f); return [c.completar, c.factura, c.pendiente].map(Number).join(''); }),
    ['110', '010', '000', '100', '000', '011', '010', '100', '000', '000']);
  const ctxV = ctxDeValidacion(conPendientes, { ingresos: [{ codigo: 'I11', descripcion: 'Cuotas' }],
    gastos: [{ codigo: 'G21', descripcion: 'Actividades' }, { codigo: 'G12', descripcion: 'Material' }] },
    [{ codigo: 'G21T', descripcion: 'Transporte', actividad: 'Convivencia' }],
    { inicio: D(1, 9, 2026), fin: new Date(2027, 7, 31, 23, 59, 59), curso: '2026-2027' }, { banco: 1000, efectivo: 10 });
  const ventana = contextoDeVentana(conPendientes, { ingresos: [], gastos: [] }, [], { ejercicio: '2026-2027', inicio: D(1, 9, 2026),
    fin: D(31, 8, 2027), curso: '2026-2027' }, { banco: 1000, efectivo: 0 }, D(25, 11, 2026), {});
  caso('Ventana: sin fechas como objeto (google.script.run no las pasa)', /\d{4}-\d{2}-\d{2}T/.test(JSON.stringify(ventana)), false);
  caso('Ventana: las dos transferencias pendientes', ventana.asientos.filter(a => a.pendiente).map(a => a.id), ['20261015-01', '20261016-01']);

  const tr = { fecha: '2026-11-25', importe: '125,40', proveedor: 'Papelería Central SL', cif: 'B12345674', cuentaAbono: ibanBueno,
    partida: 'G21 · Actividades', subpartida: 'G21T', descripcion: 'Material de la convivencia', asunto: '' };
  const pt = planDeTransferencia(tr, ctxV);
  caso('Transferencia: se apunta pendiente, en negativo, con titular y cuenta', [pt.errores, pt.valores['Cantidad'], pt.valores['Fecha de pago'],
    pt.valores['Titular'], pt.valores['Cuenta de abono'], pt.valores['Partida'], pt.textoAsunto],
    [[], -125.4, CAJA.PENDIENTE, 'Papelería Central SL', 'GB82 WEST 1234 5698 7654 32', 'G21', 'Material de la convivencia']);
  caso('Transferencia: lo que falta o está mal', planDeTransferencia(Object.assign({}, tr, { cuentaAbono: 'GB82 WEST 1234', partida: '',
    subpartida: 'G21T', proveedor: '', fecha: '2027-09-02' }), ctxV).errores.length, 5);
  caso('Transferencia: subpartida de otra partida', planDeTransferencia(Object.assign({}, tr, { partida: 'G12' }), ctxV).errores,
    ['La subpartida G21T no es de la partida G12.']);
  caso('Transferencia: CIF dudoso solo avisa', [planDeTransferencia(Object.assign({}, tr, { cif: 'B12345675' }), ctxV).errores.length,
    planDeTransferencia(Object.assign({}, tr, { cif: 'B12345675' }), ctxV).avisos.length], [0, 1]);

  const ctxSocios = Object.assign({}, ctxV, { sociosEnCaja: { 'JMV-000002': ['20260910-01'] } });
  const pe = planDeEfectivo({ tipo: 'cuotas', fecha: '2026-10-07', cuotas: [
    { idSocio: 'jmv-000001', importe: '20', partida: 'I11' }, { idSocio: 'JMV-000002', importe: 30, partida: 'I99' }] }, ctxSocios);
  caso('Efectivo: una fila por cuota, con su socio', pe.filas.map(v => [v['ID socio'], v['Cantidad'], v['Partida'], v['Método de pago']]),
    [['JMV-000001', 20, 'I11', CAJA.EFECTIVO], ['JMV-000002', 30, '', CAJA.EFECTIVO]]);
  caso('Efectivo: avisa de partida desconocida y de socio ya en Caja', pe.avisos.length, 2);
  caso('Efectivo: socio repetido', planDeEfectivo({ tipo: 'cuotas', fecha: '2026-10-07', cuotas: [
    { idSocio: 'JMV-000001', importe: 20 }, { idSocio: 'JMV-000001', importe: 20 }] }, ctxV).errores, ['JMV-000001 está dos veces.']);
  const pg = planDeEfectivo({ tipo: 'gasto', fecha: '2026-10-07', importe: '12,5', partida: 'G12', descripcion: 'Cinta' }, ctxV);
  caso('Efectivo: gasto en negativo y aviso si la caja se queda en negativo', [pg.errores, pg.filas[0]['Cantidad'], pg.avisos.length], [[], -12.5, 1]);

  // --- Cambios en un asiento que ya existe ---
  const tarjeta = filaCaja({ fila: 7, id: '20261102-01', fecha: D(2, 11, 2026), cantidad: -80, metodo: 'Tarjeta', huella: 'h',
    partida: 'G21', subpartida: 'G21T' });
  const pc = planDeCambios(tarjeta, { partida: { antes: 'G21', despues: 'G12 · Material' }, descripcion: { antes: '', despues: ' Libros ' } }, ctxV);
  caso('Cambios: partida nueva quita la subpartida de la otra', [pc.errores, pc.escribir], [[],
    { 'Partida': 'G12', 'Descripción': 'Libros', 'Subpartida': '' }]);
  caso('Cambios: lo del banco no se toca', planDeCambios(tarjeta, { importe: { antes: -80, despues: '70' } }, ctxV).errores.length, 1);
  caso('Cambios: si la hoja ha cambiado, no se guarda', planDeCambios(tarjeta, { descripcion: { antes: 'Otra cosa', despues: 'x' } }, ctxV).conflictos,
    ['Descripción']);
  const pend = conPendientes[1];
  caso('Cambios: en una pendiente, importe y asunto', planDeCambios(pend, { importe: { antes: -125.4, despues: '130' },
    asunto: { antes: '', despues: 'Material ñandú' } }, ctxV).escribir, { 'Cantidad': -130, 'Asunto transferencia': '20261015-01 Material nandu' });
  caso('Cambios: una pendiente no se queda sin IBAN', planDeCambios(pend, { cuentaAbono: { antes: '', despues: '' } }, ctxV).errores.length, 1);

  // --- Gastos que no llevan factura (movimientos entre cuentas de JMV, devoluciones) ---
  const devolucion = textoSinFactura(CAJA.MOTIVOS_SIN_FACTURA[1]);
  caso('Sin factura: se reconoce, también escrito a mano', ['No requiere · Devolución a una familia o particular', 'no requiere',
    ' NO REQUIERE: interno', 'https://drive.google.com/file/d/x', 'No', ''].map(noRequiereFactura), [true, true, true, false, false, false]);
  caso('Sin factura: no está en «Facturas que faltan»', [clasificarAsiento(filaCaja({ cantidad: -40, metodo: 'Transferencia', partida: 'G12',
    factura: devolucion })).factura, clasificarAsiento(filaCaja({ cantidad: -40, metodo: 'Transferencia', partida: 'G12' })).factura], [false, true]);
  const ptSin = planDeTransferencia(Object.assign({}, tr, { sinFactura: 'no requiere · devolución a una familia o particular' }), ctxV);
  caso('Sin factura: al apuntar la transferencia', [ptSin.errores, ptSin.valores['Factura'], pt.valores['Factura']], [[], devolucion, '']);
  caso('Sin factura: motivo que no lo es', planDeTransferencia(Object.assign({}, tr, { sinFactura: 'Porque sí' }), ctxV).errores.length, 1);
  caso('Sin factura: gasto en efectivo', planDeEfectivo({ tipo: 'gasto', fecha: '2026-10-07', importe: '5', partida: 'G12', descripcion: 'Devolución',
    sinFactura: devolucion }, ctxV).filas[0]['Factura'], devolucion);
  caso('Sin factura: marcar y desmarcar un asiento', [
    planDeCambios(tarjeta, { sinFactura: { antes: '', despues: devolucion } }, ctxV).escribir,
    planDeCambios(Object.assign({}, tarjeta, { factura: devolucion }), { sinFactura: { antes: devolucion, despues: '' } }, ctxV).escribir],
    [{ 'Factura': devolucion }, { 'Factura': '' }]);
  caso('Sin factura: nunca pisa una factura de verdad', planDeCambios(Object.assign({}, tarjeta, { factura: 'https://drive.google.com/x' }),
    { sinFactura: { antes: '', despues: devolucion } }, ctxV).errores.length, 1);
  caso('Sin factura: la ventana lo ve aparte del enlace', (a => [a.factura, a.sinFactura])(asientoParaVentana(
    filaCaja({ id: 'x', cantidad: -40, factura: devolucion }))), ['', devolucion]);
  const infSin = calcularInforme([
    filaCaja({ id: 'h', fecha: D(6, 9, 2026), cantidad: -30, partida: 'G21', metodo: 'Transferencia', factura: devolucion }),
    filaCaja({ id: 'i', fecha: D(6, 9, 2026), cantidad: -30, partida: 'G21', metodo: 'Transferencia' })],
    { ingresos: [], gastos: [{ codigo: 'G21', descripcion: 'Actividades', presupuesto: 0 }] }, { banco: 100, efectivo: 0 }, D(30, 11, 2026));
  caso('Sin factura: el informe no lo cuenta como pago sin factura', [infSin.gastosSinFactura.map(m => m.id),
    infSin.movimientos.map(m => m.factura)], [['i'], [CAJA.SIN_FACTURA, '']]);

  // --- Varios centros: configuración, partidas comunes, consola ---
  const idFalso = 'IdDePruebaInventadoNoEsDeNadie0';
  caso('ID de Drive: enlace de carpeta, de archivo, suelto o vacío', [
    idDeDrive(`https://drive.google.com/drive/folders/${idFalso}?usp=sharing`),
    idDeDrive(`https://docs.google.com/spreadsheets/d/${idFalso}/edit#gid=0`), idDeDrive(idFalso), idDeDrive('')],
    [idFalso, idFalso, idFalso, '']);
  caso('Menú: con la consola, todas sus funciones existen', limpiarMenu(entradasDelMenu(true),
    n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } }).length, entradasDelMenu(true).length);
  caso('Partida nacional: común, del centro por sección, no válida', ['I12', 'G23', 'I32', 'G14', 'I15', CAJA.TRASPASO, 'X1']
    .map(partidaNacional), ['I12', 'G21', 'I31', 'G13', 'I14', '', '']);
  caso('Partidas comunes: todas las por defecto lo son', Object.keys(NACIONAL.POR_DEFECTO).every(k => esPartidaComun(NACIONAL.POR_DEFECTO[k])), true);
  const presCentro = { ingresos: [{ codigo: 'I11', descripcion: 'Cuotas', seccion: SECCIONES[0], importe: 100 },
      { codigo: 'I21', descripcion: 'Actividades', seccion: SECCIONES[1], importe: 50 },
      { codigo: 'I23', descripcion: 'Convivencia', seccion: SECCIONES[1], importe: 300 }],
    gastos: [{ codigo: 'G21', descripcion: 'Actividades', seccion: SECCIONES[1], importe: 40 },
      { codigo: 'G23', descripcion: 'Convivencia', seccion: SECCIONES[1], importe: 400 }] };
  const movCentro = [
    filaCaja({ id: 'a', fecha: D(5, 9, 2026), cantidad: 20, partida: 'I11', metodo: 'Transferencia' }),
    filaCaja({ id: 'b', fecha: D(6, 9, 2026), cantidad: 250, partida: 'I23', metodo: 'Transferencia' }),
    filaCaja({ id: 'c', fecha: D(7, 9, 2026), cantidad: 30, partida: 'I21', metodo: CAJA.EFECTIVO }),
    filaCaja({ id: 'd', fecha: D(8, 9, 2026), cantidad: -100, partida: 'G23', metodo: 'Tarjeta' }),
    filaCaja({ id: 'e', fecha: D(9, 9, 2026), cantidad: -10, partida: 'G32', metodo: 'Tarjeta' }),
    filaCaja({ id: 'f', fecha: D(10, 9, 2026), cantidad: -80, partida: 'G23', metodo: 'Transferencia', pendiente: true })];
  const rn = resumenNacional(movCentro, presCentro, { banco: 500, efectivo: 0 }, D(30, 9, 2026));
  caso('Informe nacional: la convivencia cuenta en Actividades de centro', [rn.ingresos.I21, rn.gastos.G21],
    [{ presupuesto: 350, real: 280 }, { presupuesto: 440, real: 100 }]);
  caso('Informe nacional: partida que no está en el Presupuesto, en la común de su sección', rn.gastos.G31, { presupuesto: 0, real: 10 });
  caso('Informe nacional: saldos sin lo pendiente', rn.saldos, { banco: 660, efectivo: 30, total: 690 });
  const vn = valoresDelInformeNacional(rn);
  caso('Informe nacional: cada fila tiene su valor', filasDelInformeNacional().filter(f => !f.titulo)
    .filter(f => vn[f.clave] === undefined && f.clave.indexOf(':') < 0).map(f => f.clave), []);
  caso('Informe nacional: resultado', vn.resultado, 190);
  caso('Ejercicio: nombre del libro', [nombreDeEjercicio(2026), nombreDeEjercicio(2099)], ['Ejercicio 26-27', 'Ejercicio 99-00']);
  caso('Consola: solo los centros del piloto', [{ Activo: 'Sí' }, { Activo: 'si' }, { Activo: 'No' }, { Activo: '' }].map(esCentroActivo),
    [true, true, false, false]);
  caso('Resumen del libro: listas y saldos', (() => { const x = resumenDelLibro(movCentro, { banco: 500, efectivo: 0 },
    { ejercicio: '2026-2027' }); return [x.pendientes, x.completar, x.facturas, x.saldos.banco]; })(), [1, 0, 3, 660]);

  const sinBd = planDeEfectivo({ tipo: 'cuotas', fecha: '2026-10-07', cuotas: [
    { idSocio: '', nombre: ' Familia  Pérez ', partida: 'I11', importe: '20' }, { idSocio: '', nombre: 'Ana', partida: '', importe: '30' }] }, ctxV);
  caso('Efectivo sin base de socios: con nombre y tramo, sin ID', [sinBd.filas.map(v => [v['Titular'], v['Partida'], v['ID socio'] || '']),
    sinBd.errores.length], [[['Familia Pérez', 'I11', '']], 1]);
  caso('Efectivo sin base de socios: el nombre no sale en el informe', conceptoParaInforme(filaCaja({ descripcion: 'Cuota 2026-2027',
    titular: 'Familia Pérez', partida: 'I11' }), {}), 'Cuota 2026-2027');

  const fallos = casos.filter(c => JSON.stringify(c.obtenido) !== JSON.stringify(c.esperado))
    .map(c => `${c.nombre}: esperaba ${JSON.stringify(c.esperado)}, sale ${JSON.stringify(c.obtenido)}`);
  return { total: casos.length, fallos: fallos };
}
