---
id: 002
titulo: Registro de pago como versión inmutable
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Registro de pago como versión inmutable

> Rev. 2 (2026-12-07): Colombia como país de referencia (COP por defecto, medios de pago locales);
> zona horaria guardada en el perfil (ADR-002); topes de importe por moneda.

## Problema
La trabajadora no tiene ningún registro de lo que cobra. Para que un pago pueda confirmarse,
tiene que existir antes como un dato concreto (importe, fecha, testigo) que no cambie después de
forma silenciosa. Si cambia, tiene que ser una versión nueva (crítica de Codex: "vincular dos
confirmaciones a una versión inmutable de importe y fecha").

## Usuario y momento de uso
Marisol, el martes a las 17:00, recién cobrada en casa de la señora Patricia: abre la app,
registra "$ 95.000, hoy, efectivo, Sra. Patricia" y comparte el enlace de confirmación por
WhatsApp. Tiene que caber en menos de 30 segundos con una mano.

## Alcance
- Incluye:
  - formulario de pago;
  - creación del pago con su versión 1;
  - enlace de confirmación para compartir;
  - historial de pagos de la trabajadora con su estado;
  - zona horaria de la trabajadora en su perfil.
- No incluye:
  - lectura de capturas con IA (spec 007, pendiente de D4);
  - pagos recurrentes automáticos;
  - adjuntar archivos o fotos;
  - integración con Nequi, Daviplata o bancos.

## Criterios de aceptación

- **AC-1:** Dada una trabajadora con un vínculo activo, cuando registra un pago con testigo,
  importe, moneda, fecha, método y nota opcional válidos, entonces se crean un pago y su
  versión 1. La autora de la versión es la trabajadora, y esa autoría cuenta como su
  confirmación. El estado del pago es `declarado`.
- **AC-2:** Dado el formulario, cuando el importe es ≤ 0, no es numérico o supera el tope de su
  moneda (20 000 000 en COP, CLP y ARS; 100 000 en PEN, MXN y USD, en unidades enteras de la
  moneda), entonces se rechaza con un mensaje en el campo y no se crea nada. En COP el importe se
  escribe y se muestra en pesos enteros, sin centavos (`$ 95.000`); un valor con decimales se
  rechaza. Los importes se guardan como enteros en la unidad mínima de ISO 4217.
- **AC-3:** Dada una trabajadora cuyo perfil tiene la zona horaria `America/Bogota`, cuando
  registra un pago con una fecha posterior a "hoy" calculado con la hora del servidor en esa zona
  horaria, entonces se rechaza. Un pago con fecha de hoy en Bogotá se acepta aunque en UTC ya sea
  el día siguiente.
- **AC-4:** Dado el formulario, cuando la moneda no está en la lista permitida (COP, PEN, MXN,
  CLP, ARS, USD), entonces se rechaza. La moneda por defecto es COP.
- **AC-5:** Dado el formulario, cuando el método no es uno de `efectivo`, `billetera`,
  `transferencia` u `otro`, entonces se rechaza. La interfaz los muestra como "Efectivo",
  "Nequi o Daviplata", "Transferencia (Bancolombia u otro banco)" y "Otro".
- **AC-6:** Dada una nota de más de 140 caracteres, cuando se envía, entonces se rechaza.
- **AC-7:** Dado un vínculo inactivo o ajeno, cuando la trabajadora intenta registrar un pago con
  ese testigo, entonces se rechaza y no se crea nada.
- **AC-8:** Dado un pago creado, cuando la trabajadora pulsa "Pedir confirmación", entonces
  obtiene una URL que lleva a ese pago y que solo puede usar el testigo del vínculo (spec 003).
  La URL no contiene el importe ni la fecha.
- **AC-9:** Dado que ya existe un pago con el mismo testigo, la misma fecha y el mismo importe,
  cuando la trabajadora registra otro igual, entonces ve el aviso "Ya registraste un pago igual.
  ¿Es otro pago?" y puede continuar. No se bloquea.
- **AC-10:** Dada una trabajadora con pagos, cuando abre "Mis pagos", entonces ve cada pago con
  el testigo, el importe y la fecha de la versión vigente, y su estado (`declarado`,
  `confirmado`, `en desacuerdo`), ordenados por fecha descendente.
- **AC-11:** Dado un pago registrado, cuando se guarda, entonces la marca de tiempo
  `declarado_en` la pone el servidor, no el cliente.
- **AC-12:** Dada una cuenta nueva, cuando crea su perfil, entonces su zona horaria queda
  guardada en el perfil, con `America/Bogota` por defecto, y solo acepta identificadores IANA
  válidos. La trabajadora puede cambiarla desde su perfil.
- **AC-13:** Dada una trabajadora que ya creó 60 versiones de pago hoy, cuando intenta registrar
  otro pago, entonces se rechaza con "Llegaste al límite de registros de hoy".

## Notas de diseño y técnicas
- Modelo conceptual: `pago` (identidad estable) → `version_pago` (importe, moneda, fecha,
  método, nota, autor, número de versión, hash; nunca se modifica) → `confirmacion` (spec 003).
  La inmutabilidad y el hash están en la spec 004.
- El estado del pago se deriva de la versión vigente y de sus confirmaciones; no se guarda como
  un campo editable.
- ADR-002 (propuesta): la escritura pasa por la función `registrar_pago` (RPC `security definer`),
  que valida el vínculo, la fecha con la zona horaria del perfil (`perfil.zona_horaria`), la cuota
  diaria e inserta la versión 1 y la confirmación de la autora.
- `metodo = billetera` cubre Nequi y Daviplata; no guardamos cuál de las dos para no ampliar el
  modelo. Si el piloto muestra que hace falta, se decide después.

## Cómo se demuestra
Escena 0:20–0:50 del video. En la URL pública, una cuenta de demostración registra un pago y ve
"declarado: falta la confirmación de tu testigo".
