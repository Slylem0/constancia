# DESIGN.md — Constancia

Sistema de diseño base. Tokens ejecutables: `design/prototipos/tokens.css`.
Prototipos de referencia: `design/prototipos/verificador.html` (con `#integro`, `#parcial` y
`#alterado`) y `design/prototipos/certificado.html`. Flujos: `docs/product/flujos.md`.

---

## 1. Concepto: el talonario con papel carbón

En el Perú (y en casi toda América Latina) un recibo de verdad se escribe en un talonario con
papel carbón: el original para quien paga y la copia azul para quien cobra. **Dos hojas, dos
partes, un mismo pago.** Constancia hace lo mismo con un toque en el móvil.

Esa imagen ordena todo el sistema:

- **Confirmado por ambas partes** = hoja con su copia en carbón detrás (desplazada abajo a la
  derecha, en `--carbon-copia`).
- **Declarado por una sola parte** = hoja sola con borde punteado. No es "malo"; es menos
  prueba, y se ve.
- **Alterado** = hoja rota (borde en zigzag). Es el único rojo del sistema.

La copia en carbón es el elemento memorable. No se usa como adorno: solo aparece donde de verdad
hay dos confirmaciones. Si un componente no representa algo confirmado por las dos partes, no
lleva copia.

### Nombre
Se mantiene **Constancia**. Tiene tres sentidos y los tres sirven: *constancia* es el documento
que acredita algo (constancia de trabajo), es la cualidad de quien persevera (seis años
trabajando) y suena a "constar" (que quede escrito). Se escribe en minúsculas en la firma de
marca, **constancia**, como una palabra cotidiana y no como una institución.

### Lo que no somos
- No es un sello del Estado ni de un banco: sin escudos, sin sellos circulares con estrellas,
  sin guilloches de billete, sin dorados. El documento lo dice explícitamente al pie.
- No es "fintech": sin degradados, sin tarjetas de crédito flotando, sin verde neón.
- No es una app "para pobres": sin ilustraciones infantiles ni tono asistencialista. Es un
  documento serio del que su dueña está orgullosa.

---

## 2. Voz y tono

Escribimos como habla una persona de confianza que sabe de papeles: clara, respetuosa, sin
jerga.

| Regla | Sí | No |
|---|---|---|
| Tú, no usted, con la trabajadora y la empleadora (Perú urbano; revisar en piloto) | "Anota un pago" | "Registre su transacción" |
| Verbos concretos, frase corta | "Confirma que pagaste S/ 450 el 14 de octubre" | "Valide la operación pendiente" |
| Decir lo que se verifica y lo que no | "Confirmado por las dos partes" | "Ingreso verificado", "certificado oficial" |
| Nombrar por lo que la gente entiende | "huella del documento" | "hash", "digest", "cadena" |
| Los errores dicen qué pasó y qué hacer | "No hay conexión. Tu pago se guardó en el teléfono y se enviará solo." | "Error de red" |
| Sin culpas en una discrepancia | "Este documento no coincide con el registro" | "Documento falsificado" |
| La acción se llama igual en todo el flujo | botón "Confirmar pago" → aviso "Pago confirmado" | "Enviar" → "Listo" |

Palabras reservadas, que tienen un solo significado en toda la app:
- **Confirmado**: lo anotó una parte y lo aprobó la otra, cada una desde su propia cuenta.
- **Declarado**: lo anotó una parte y la otra todavía no lo ha confirmado.
- **Discutido**: la otra parte dijo que no está de acuerdo (con su motivo).
- **Corregido**: existe una versión nueva, confirmada otra vez por las dos partes. La versión
  anterior sigue visible.
- **No coincide**: un documento compartido es distinto del registro. Nunca decimos "falso" ni
  "fraude".

Nunca prometemos "ingreso verificado". Decimos "pagos confirmados por ambas partes" (ver la
crítica de la ronda 3, `docs/product/ideation/r3-codex.md`).

### i18n
- Todo texto vive en archivos de mensajes (`es`, luego `pt-BR` y `en`). Ningún texto en código.
- Diseñar con un 30 % de holgura de longitud (el portugués y el inglés de interfaz crecen).
  Ningún botón con ancho fijo.
- Fechas, monedas y números con `Intl` según el idioma y el país: `S/ 1 850` (es-PE),
  `R$ 1.850,00` (pt-BR). La moneda es la del registro, no la del idioma.
- Las palabras reservadas de arriba se traducen una vez en un glosario y no se parafrasean:
  pt-BR *confirmado por ambas as partes / declarado / contestado / corrigido / não confere*;
  en *confirmed by both / declared / disputed / corrected / doesn't match*.

---

## 3. Tokens

### Color

| Token | Hex | Uso | Contraste |
|---|---|---|---|
| `--papel` | `#FBFBF8` | fondo de página | — |
| `--hoja` | `#FFFFFF` | superficies: recibo, documento | — |
| `--tinta` | `#1B2140` | texto principal, isotipo | 15.1:1 sobre papel |
| `--tinta-2` | `#4A5070` | texto secundario | 7.6:1 |
| `--tinta-3` | `#6B7090` | solo texto ≥ 16 px que no sea esencial | 4.7:1 |
| `--linea` / `--linea-fuerte` | `#D9DBE5` / `#B4B8CC` | renglones, bordes | — |
| `--carbon` | `#3634A8` | marca y acción principal (azul del papel carbón y del lápiz tinta) | 9.5:1 sobre blanco |
| `--carbon-copia` | `#C9CBF2` | la copia detrás de lo confirmado. **Solo** ahí | decorativo |
| `--carbon-tenue` | `#EEEEFB` | fondo de pastillas y hover del botón secundario | — |
| `--confirmado` / `-fondo` | `#1E7047` / `#E4F3EA` | ambas partes confirmaron | 6.1:1 · 5.3:1 sobre su fondo |
| `--declarado` / `-fondo` | `#8A5300` / `#FDF1DC` | una sola parte | 6.3:1 · 5.7:1 |
| `--discutido` / `-fondo` | `#8F3B12` / `#FBE8DC` | la otra parte no está de acuerdo | 6.3:1 sobre su fondo |
| `--alterado` / `-fondo` | `#B3261E` / `#FBE4E2` | el documento no coincide con el registro | 6.5:1 · 5.4:1 |

Reglas:
1. **El color nunca va solo.** Cada estado de verdad lleva su icono (dos hojas, hoja punteada,
   hoja rota) y su palabra. Debe entenderse en escala de grises y con daltonismo.
2. El rojo `--alterado` se usa solo para integridad rota. Los errores de formulario usan
   `--alterado` en texto pequeño junto al campo, nunca un banner rojo grande.
3. El verde no es la marca. La marca es el azul carbón; el verde significa una sola cosa.
4. Modo oscuro: no en el MVP (el certificado es un papel; el verificador se ve una vez). Los
   tokens están nombrados por función para añadirlo después.

### Tipografía

| Rol | Familia | Por qué |
|---|---|---|
| Títulos, nombre de la persona, cifras grandes | **Zilla Slab** 600 | Losa sobria, de formulario y de máquina de escribir: da peso de documento sin parecer banco ni Estado. |
| Interfaz y texto | **Atkinson Hyperlegible Next** 400/700 | Diseñada para baja visión: distingue 0/O, 1/l/I. Marisol lee montos en una pantalla pequeña a pleno sol. |
| Huella y código del documento | monoespaciada del sistema | Solo para la huella, que se compara carácter por carácter. |

Escala (rem, base 16): `--t-xs` 14 · `--t-s` 16 · `--t-m` 18 (cuerpo en móvil) · `--t-l` 22 ·
`--t-xl` 28 · `--t-2xl` 36 · `--t-3xl` 48.
- El cuerpo mínimo es 18 px en móvil. 14 px solo para metadatos, nunca para acciones ni montos.
- Montos y conteos con `font-variant-numeric: tabular-nums`.
- Sentence case siempre. Sin mayúsculas sostenidas en etiquetas.
- Rendimiento en 3G: autoalojar las dos familias en WOFF2 con subconjunto latino (~45 KB en
  total, 3 archivos), `font-display: swap`, y precargar solo Atkinson 400. La interfaz debe
  verse bien con las fuentes de respaldo (`system-ui`, `Georgia`).

### Espaciado, radios y sombras
- Espaciado en base 4: `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64` (`--e-1` … `--e-8`). Margen lateral
  móvil: 16.
- Radios: los papeles casi no se redondean (`--r-papel` 3 px); los controles un poco
  (`--r-control` 10 px); solo las pastillas son redondas. La jerarquía de radios distingue
  "documento" de "botón".
- Una sola sombra, `--sombra-papel` (papel apoyado en la mesa). La copia en carbón **no es una
  sombra**: es una segunda hoja sólida desplazada 5 px (`--copia-desfase`), sin desenfoque.
- Área táctil mínima: 48 × 48 px (`--toque-min`).

### Movimiento
Un solo momento con movimiento: al confirmar un pago, la copia en carbón se desliza desde detrás
de la hoja (200 ms, ease-out). Es el "clic" del producto. El sello del verificador aparece con
un fundido de 450 ms. Nada más se anima. Se respeta `prefers-reduced-motion`.

---

## 4. Marca

Archivos en `design/brand/`:

| Archivo | Uso |
|---|---|
| `constancia-isotipo.svg` | isotipo a color: la C en tinta y su copia en carbón |
| `constancia-isotipo-mono.svg` | una tinta: la copia se dibuja como trama diagonal (calco) |
| `constancia-logo.svg` | firma horizontal isotipo + palabra |
| `constancia-favicon.svg` | 16–64 px, trazo más grueso y copia más desplazada |

- **Idea en una frase:** una C y su copia en papel carbón. El arco abierto es el tiempo (los
  meses de trabajo) y las dos C son las dos partes.
- Entre la C y su copia hay un filete de papel (`--papel`) para que se lean dos hojas y no una
  sombra paralela.
- Palabra: Zilla Slab 600, minúsculas, interletrado −0.01 em. **Pendiente para producción:**
  convertir el texto del SVG a trazos (dentro de `<img>` el SVG no carga fuentes web). Mientras
  tanto, en HTML la firma se compone con `.marca` (isotipo + texto), ver `tokens.css`.
- Espacio libre alrededor: la altura de la "c" minúscula. Tamaño mínimo del isotipo: 16 px.
- No: rotar, cambiar el color de la copia, poner la copia arriba a la izquierda, encerrarla
  en un círculo o escudo.

---

## 5. Componentes base

### Botón
| Variante | Aspecto | Uso |
|---|---|---|
| Principal | fondo `--carbon`, texto blanco 18/700, alto 48–56, radio 10 | una por pantalla: "Anotar pago", "Confirmar pago", "Compartir" |
| Secundario | borde 2 px `--carbon`, fondo hoja | "Descargar PDF", "No estoy de acuerdo" |
| Texto | solo texto `--carbon` subrayado al pasar | "Ver versión anterior" |

Estados: hover (más oscuro), foco (anillo 3 px `--foco` + 2 px de separación), pulsado,
deshabilitado (40 % de opacidad y la razón escrita debajo; nunca un botón muerto sin
explicación), cargando (spinner a la izquierda, el texto cambia a gerundio: "Confirmando…",
y el ancho no salta). Ancho completo en móvil. Sin flechas `→` en los botones.

### Campo
- Etiqueta siempre visible arriba (no placeholder como etiqueta), 16/700.
- Caja de 56 px de alto, borde 2 px `--linea-fuerte`, radio 10, texto 20 px.
- **Monto:** teclado numérico (`inputmode="decimal"`), prefijo de moneda fijo dentro de la
  caja (`S/`), cifra en Zilla Slab 28.
- **Fecha:** por defecto "Hoy" con chips "Ayer" y "Otra fecha". Nadie debería abrir un
  calendario para el caso común.
- **Quién pagó:** lista de las personas ya conectadas, como botones grandes con su nombre.
- Error: borde y mensaje en `--alterado`, debajo del campo, con icono y qué hacer: "Escribe el
  monto. Por ejemplo, 450".
- Ayuda: debajo, `--tinta-2`, 16 px.

### Tarjeta de pago (el recibo)
Hoja blanca con radio 3. Arriba: monto (Zilla Slab 28) y fecha. Abajo: quién pagó y el estado.

| Estado | Hoja | Etiqueta | Acción visible |
|---|---|---|---|
| **Borrador sin conexión** | borde punteado `--linea-fuerte` | "Guardado en tu teléfono, se enviará al tener señal" | — |
| **Declarado, esperando** | borde punteado `--declarado` | icono hoja punteada + "Esperando que Sra. Rosa confirme" | "Recordarle" (comparte el enlace otra vez) |
| **Confirmado** | hoja con copia en carbón detrás | icono dos hojas + "Confirmado por ti y por Sra. Rosa" + fecha de confirmación | — |
| **Discutido** | borde sólido `--discutido`, sin copia | "Sra. Rosa no está de acuerdo: «Fueron S/ 400»" | "Corregir" / "Mantener mi versión" |
| **Corregido** | hoja con copia + marca "v2" | "Corregido el 16 oct. Antes: S/ 650" (tachado, enlace a la versión anterior) | "Ver versiones" |

En las listas se agrupa por mes con un subtotal confirmado por mes. Los pagos declarados no
suman al total confirmado y se muestran con su propio subtotal punteado.

### Sello de verificación
No es un sello circular oficial. Es una **banda** a lo ancho, con borde izquierdo de 8 px del
color del estado, icono de 48 px, titular en Zilla Slab 28–36 y una frase. Siempre es lo
primero de la página del verificador.

| Estado | Icono | Titular |
|---|---|---|
| Coincide | dos hojas + ✓ | "El documento coincide con el registro" |
| Coincide, poco confirmado (< 50 % confirmado) | hoja punteada + ! | "Coincide, pero casi todo lo declaró ella sola" |
| No coincide | hoja rota + ✕ | "Este documento no coincide con el registro" |
| Retirado por su dueña | hoja con esquina doblada | "Marisol retiró este documento" |
| Enlace no encontrado | — | "No encontramos este documento. Revisa el código: son 8 letras y números." |

Debajo del sello va siempre la sección **"Qué comprueba esta página y qué no"**, con dos ✓ y
dos ⊖. Es el núcleo de la honestidad visual y no se puede quitar.

### Certificado
- Hoja con copia en carbón detrás (en pantalla). Al imprimir o exportar a PDF, la copia
  desaparece y queda un papel limpio.
- Orden de lectura: firma de marca + número y versión → "Constancia de pagos recibidos" →
  **nombre de la persona** (lo más grande) → frase-resumen → tabla por mes (confirmados, solo
  declarados, total confirmado) → QR + URL corta + huella → aviso de lo que no es.
- La versión se imprime siempre ("Versión 3"): los documentos son inmutables y una corrección
  emite una versión nueva.
- Divulgación selectiva: no muestra nombres de empleadoras ni pagos individuales; la dueña
  decide qué se comparte.

---

## 6. Estados transversales

| Estado | Diseño | Texto de ejemplo |
|---|---|---|
| **Vacío (primer uso)** | una hoja punteada vacía y un botón principal | "Aquí van tus pagos. Anota el primero: solo necesitas el monto y quién te pagó." |
| **Vacío (sin empleadoras)** | ilustración no; texto + botón | "Invita a quien te paga para que confirme tus pagos. Le llega un enlace; no necesita instalar nada." |
| **Carga** | esqueletos con la forma real de las hojas (gris `--linea`), sin spinners a pantalla completa; si pasa de 3 s, un texto | "Cargando tus pagos…" |
| **Error** | en línea, junto a lo que falló, con acción | "No pudimos enviar la confirmación. Inténtalo otra vez." [Reintentar] |
| **Sin conexión** | franja fija arriba en `--tinta` con texto blanco; los pagos nuevos quedan como borrador punteado | "Sin conexión. Puedes seguir anotando; se enviará cuando vuelva la señal." |
| **Enlace vencido (empleadora)** | página simple | "Este enlace ya se usó o venció. Pídele a Marisol uno nuevo." |

Reglas: ninguna pantalla en blanco, ningún error sin acción y ninguna acción sin respuesta
visible en menos de 100 ms.

---

## 7. Accesibilidad y rendimiento (mínimos)

- WCAG 2.2 AA: contrastes de la tabla de color, foco visible siempre, objetivos de 48 px, zoom
  al 200 % sin scroll horizontal, `lang="es"` en el documento.
- Los estados se anuncian: el sello del verificador es `aria-live` ("polite"; "assertive" si no
  coincide). Las barras y gráficos tienen su equivalente en texto (`aria-label` con los números
  o una tabla).
- Lenguaje claro: frases de menos de 20 palabras, una idea por frase, sin siglas.
- Página del verificador: < 100 KB en total sin fuentes y usable antes de cargarlas. Sin
  librerías de gráficos: las barras son `div` con `flex`.
- Móvil primero: diseñar a 360 px de ancho y comprobar a 320 px.
