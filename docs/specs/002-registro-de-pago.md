---
id: 002
titulo: Registro de pago como versión inmutable
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Registro de pago como versión inmutable

## Problema
La trabajadora no tiene ningún registro de lo que cobra. Para que un pago pueda confirmarse,
tiene que existir antes como un dato concreto (importe, fecha, testigo) que no cambie después de
forma silenciosa. Si cambia, tiene que ser una versión nueva (crítica de Codex: "vincular dos
confirmaciones a una versión inmutable de importe y fecha").

## Usuario y momento de uso
Marisol, el sábado a las 18:00, recién cobrada: abre la app, registra "S/ 450, hoy, efectivo,
Sra. Patricia" y comparte el enlace de confirmación por WhatsApp. Tiene que caber en menos de
30 segundos con una mano.

## Alcance
- Incluye:
  - formulario de pago;
  - creación del pago con su versión 1;
  - enlace de confirmación para compartir;
  - historial de pagos de la trabajadora con su estado.
- No incluye:
  - lectura de capturas con IA (spec 007);
  - pagos recurrentes automáticos;
  - adjuntar archivos o fotos.

## Criterios de aceptación

- **AC-1:** Dada una trabajadora con un vínculo activo, cuando registra un pago con testigo,
  importe, moneda, fecha, método y nota opcional válidos, entonces se crean un pago y su
  versión 1. La autora de la versión es la trabajadora, y esa autoría cuenta como su
  confirmación. El estado del pago es `declarado`.
- **AC-2:** Dado el formulario, cuando el importe es ≤ 0, no es numérico o supera 1 000 000,
  entonces se rechaza con un mensaje en el campo y no se crea nada. Los importes se guardan como
  enteros en la unidad mínima (céntimos).
- **AC-3:** Dado el formulario, cuando la fecha del pago es posterior a hoy (hora del servidor,
  zona horaria de la trabajadora), entonces se rechaza.
- **AC-4:** Dado el formulario, cuando la moneda no está en la lista permitida (PEN, MXN, COP,
  CLP, ARS, USD), entonces se rechaza. La moneda por defecto es PEN.
- **AC-5:** Dado el formulario, cuando el método no es uno de `efectivo`, `billetera`,
  `transferencia` u `otro`, entonces se rechaza.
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

## Notas de diseño y técnicas
- Modelo conceptual: `pago` (identidad estable) → `version_pago` (importe, moneda, fecha,
  método, nota, autor, número de versión, hash; nunca se modifica) → `confirmacion` (spec 003).
  La inmutabilidad y el hash están en la spec 004.
- El estado del pago se deriva de la versión vigente y de sus confirmaciones; no se guarda como
  un campo editable.
- ADR-001: Postgres con RLS; la escritura pasa por la Data API o por una ruta de servidor SSR,
  según decida el arquitecto.

## Cómo se demuestra
Escena 0:20–0:50 del video. En la URL pública, una cuenta de demostración registra un pago y ve
"declarado: falta la confirmación de tu testigo".
