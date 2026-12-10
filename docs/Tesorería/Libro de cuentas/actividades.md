# Actividades y presupuesto

Al empezar el curso, el equipo decide cuánto espera ingresar y gastar: es el
**presupuesto**. Durante el curso, el libro compara lo presupuestado con lo
**real** en tres sitios: la hoja **Presupuesto**, la hoja **Cuentas** y una
hoja para cada actividad.

## La hoja Presupuesto

[![Hoja Presupuesto con el resumen por secciones y la tabla de partidas](../../assets/img/actividades/03.png)](../../assets/img/actividades/03.png)

- Arriba, un **resumen por secciones** (Operaciones, Actividades,
  Financiación, Donaciones) que se calcula solo.
- Desde la fila 11, la **tabla de partidas**: ingresos a la izquierda (columnas
  A a D) y gastos a la derecha (E a H). Cada partida tiene su código, su
  descripción y el **importe presupuestado**.

### Poner los importes del presupuesto

Escribe en la columna **Importe presupuestado** de cada partida la cantidad
que aprobó el equipo o la asamblea. La columna **Sección** se rellena sola a
partir del código.

### Añadir una partida

Se pueden añadir partidas **en cualquier momento**, también a mitad de curso
(por ejemplo, para un seguro que no estaba previsto):

1. En el panel de tesorería, pulsa **＋ Nueva partida o subpartida** (o menú
   **Tesorería → ＋ Nueva partida o subpartida…**). Se abre la ventana en la
   pestaña **Partida**.
2. Escribe el **nombre** y elige la **sección** (Operaciones, Actividades,
   Financiación o Donaciones).
3. Elige si es **de ingresos, de gastos o de los dos**. Con «los dos» se crean
   dos partidas con el mismo número (`I24` y `G24`), como las de una
   actividad.
4. Si quieres, escribe ya el **importe presupuestado**. Si no, lo pones luego
   en la hoja Presupuesto.
5. Abajo ves qué código tendrá. Pulsa **Crear la partida**.

    [![Ventana con la pestaña Partida: Seguros, sección Operaciones, solo gastos](../../assets/img/actividades/05.png)](../../assets/img/actividades/05.png)

La partida se añade al final de su lado de la tabla del Presupuesto y aparece
sola en los desplegables de Caja, en las ventanas y en Cuentas.

!!! success "Desde el asiento que estás apuntando"

    No hace falta salir a crearla antes. En las ventanas de asientos (gasto
    por transferencia, efectivo, completar movimientos…), la lista de
    partidas acaba siempre con **＋ Nueva partida…**, y la de subpartidas con
    **＋ Nueva subpartida…**:

    [![Buscador de partidas sin resultados para seguro, con la opción Nueva partida de gastos](../../assets/img/actividades/07.png)](../../assets/img/actividades/07.png)

    Se abre esta misma ventana y, al crear la partida (o al pulsar **Volver al
    asiento**), vuelves al asiento con todo lo que llevabas escrito y lo nuevo
    ya elegido:

    [![Ventana de asientos recuperada, con la subpartida G23S elegida](../../assets/img/actividades/08.png)](../../assets/img/actividades/08.png)

    Lo único que no se guarda por el camino es el archivo de la factura, si ya
    lo habías elegido: la ventana te avisa para que lo elijas otra vez. Si al
    crear una hoja nueva la ventana desaparece (Sheets recarga la página), no
    se pierde nada: abre otra vez la misma opción y lo recuperarás.

!!! info "Si es de Actividades o de Financiación"

    En esas dos secciones, la ventana ofrece también **crear su hoja** de
    actividad o de financiación (ver abajo), con sus subpartidas por defecto.
    Viene marcado; desmárcalo si es una partida general que no necesita hoja.

??? info "Añadirla a mano en la hoja Presupuesto"

    También puedes escribirla directamente: en la primera fila vacía de su
    lado de la tabla, el **código** (`I` o `G`, el número de la sección y un
    número que no esté usado: `G15`), la **descripción** y el importe.

## La hoja Cuentas

Es igual que Presupuesto, pero con lo que **de verdad** se ha ingresado y
gastado en cada partida. **No se escribe nada en ella**: se rellena sola.

[![Hoja Cuentas con los importes reales y las comprobaciones](../../assets/img/actividades/04.png)](../../assets/img/actividades/04.png)

Fíjate en las filas 7 a 9: son **comprobaciones**. Si alguna empieza por ⚠,
algo no cuenta en las cuentas. En el ejemplo, hay cinco asientos sin partida:
se arregla [completando los movimientos](completar-movimientos.md).

## Hojas de actividad

Cada actividad con dinero propio (una convivencia, un campamento, la lotería)
puede tener su hoja, con su presupuesto, lo real y la lista de sus
movimientos.

### Crear una hoja de actividad

1. En el panel de tesorería, pulsa **＋ Nueva actividad o financiación** (o
   menú **Tesorería → ＋ Nueva actividad o financiación…**). Se abre la
   ventana en la pestaña **Actividad**; para lotería, rastrillos y demás
   actividades para sacar fondos, pasa a la pestaña **Financiación**.
2. Escribe el **título** de la actividad.

    [![Ventana con la pestaña Actividad y el título Campamento de verano](../../assets/img/actividades/01.png)](../../assets/img/actividades/01.png)

3. Deja **Nueva partida** en ingresos y en gastos: el libro crea las dos
   partidas en el Presupuesto, con el título como descripción. Si la actividad
   ya tiene partidas, elígelas de la lista.
4. Deja marcada la casilla de **subpartidas por defecto**: crea alojamiento,
   manutención, transporte y material (o ventas, material y promoción, en una
   de financiación).
5. Pulsa **Crear la hoja**. Después, pon en el Presupuesto los importes de las
   partidas nuevas.

### Lo que hay en la hoja

[![Hoja de actividad con el resumen y las subpartidas](../../assets/img/actividades/02.png)](../../assets/img/actividades/02.png)

- **Resumen**: ingresos, gastos y balance, presupuestados y reales.
- **Subpartidas**: en las celdas de color crema puedes cambiar los nombres,
  añadir subpartidas nuevas (siempre empezando por el código de la partida,
  `G23` + letras: `G23S` para seguros; mejor con la ventana, ver abajo) y
  poner el presupuesto de cada una. Lo real se calcula solo.
- Más abajo, desde la fila 26, la **lista de movimientos** de la actividad,
  que se actualiza sola.

!!! info "Lo pendiente ya cuenta aquí"

    En el ejemplo, los gastos reales de la convivencia (185,40 €) incluyen la
    señal del albergue, que es una transferencia todavía
    [pendiente](pagar-transferencia.md#6-mientras-tanto-pendiente). Así ves lo
    comprometido, aunque el dinero no haya salido aún.

### Añadir una subpartida

1. En el panel, pulsa **＋ Nueva partida o subpartida** y pasa a la pestaña
   **Subpartida**.
2. Elige la **partida** y escribe el **nombre** de la subpartida. El
   **código** se propone solo (la partida y unas letras: `G23S`); puedes
   cambiar las letras.
3. Si quieres, pon su **presupuesto**.
4. Abajo ves en qué hoja irá. Pulsa **Crear la subpartida**.

    [![Ventana con la pestaña Subpartida: Seguro de la actividad en G23](../../assets/img/actividades/06.png)](../../assets/img/actividades/06.png)

!!! info "Si la partida todavía no tiene hoja"

    Las subpartidas viven en la hoja de su partida. Si la partida no tiene
    hoja (por ejemplo, `G12 · Material`), la ventana la **crea**: «Fin · …»
    si es de Financiación y «Act · …» en las demás, con su pareja de ingresos
    o gastos del mismo número si existe. Ahí verás el presupuesto y los
    movimientos de esa partida, como en cualquier actividad.

??? info "Columnas propias en la hoja de actividad"

    A partir de la columna **N** puedes añadir tus propios cálculos (por
    ejemplo, el coste por participante). Mejor con fórmulas que se refieran a
    su misma fila: la lista de movimientos se recoloca cada vez que entra uno
    nuevo, y un dato escrito a mano se quedaría al lado de otro movimiento.

<br>
