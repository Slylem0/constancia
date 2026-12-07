---
id: 003
titulo: Confirmación, rechazo y corrección por el testigo
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Confirmación, rechazo y corrección por el testigo

## Problema
Lo que distingue a Constancia es que **dos personas reconocen el mismo pago**. El testigo tiene
que poder confirmar, decir que no coincide (y proponer el valor correcto) o decir que no lo
reconoce. Una corrección **no puede heredar** confirmaciones anteriores (crítica de Codex).

## Usuario y momento de uso
La Sra. Patricia recibe por WhatsApp el enlace de Marisol, lo abre en su teléfono y, en menos de
30 segundos, pulsa "Confirmo" o "No coincide".

## Alcance
- Incluye:
  - vista del pago para el testigo;
  - confirmar;
  - "No coincide" con una versión corregida;
  - "No reconozco este pago";
  - confirmación por la trabajadora de una versión que propuso el testigo;
  - historial de versiones visible para las dos partes.
- No incluye:
  - notificaciones automáticas;
  - tiempo real (se actualiza al recargar o con un sondeo de ≤ 10 s);
  - chat entre las partes.

## Criterios de aceptación

- **AC-1:** Dado el testigo W del pago P, con sesión, cuando abre el enlace de P, entonces ve
  el importe, la moneda, la fecha, el método, la nota, el número de versión y quién la creó.
- **AC-2:** Dado W en la versión vigente de P, cuando pulsa "Confirmo", entonces se guarda una
  confirmación con la cuenta de W, el id y el hash de esa versión y la hora del servidor, y P
  pasa a `confirmado`.
- **AC-3:** Dada una cuenta que no es el testigo de P (incluida la trabajadora de P), cuando
  intenta confirmar como testigo, entonces se rechaza y no se crea ninguna confirmación.
- **AC-4:** Dado W, que ya confirmó la versión vigente, cuando vuelve a confirmar, entonces no se
  crea una segunda confirmación (es idempotente).
- **AC-5:** Dado W en la versión vigente v1 de P, cuando pulsa "No coincide" e indica otro
  importe o fecha, entonces se crea la versión v2, con autor W y que cuenta como confirmación de
  W. La v1 pasa a `reemplazada` y P vuelve a `declarado`, pendiente de la trabajadora.
- **AC-6:** Después de AC-5, cuando se calcula el estado de P, entonces las confirmaciones de v1
  **no cuentan** para v2: P no está `confirmado` hasta que la trabajadora confirme v2.
- **AC-7:** Dada la trabajadora de P con v2 propuesta por W, cuando pulsa "Confirmo", entonces P
  pasa a `confirmado` con la versión v2.
- **AC-8:** Dado W en P, cuando pulsa "No reconozco este pago" (con motivo opcional de ≤ 140
  caracteres), entonces P pasa a `en desacuerdo`. Un pago en ese estado no cuenta en ninguna
  constancia.
- **AC-9:** Dada una petición de confirmación que se refiere a una versión que ya no es la
  vigente, cuando llega al servidor, entonces se rechaza con "El pago cambió; revisa la versión
  actual" y no se crea ninguna confirmación.
- **AC-10:** Dado un pago con varias versiones, cuando la trabajadora o el testigo abren su
  historial, entonces ven todas las versiones en orden, con su autor, la hora del servidor, qué
  campos cambiaron y las confirmaciones de cada una.
- **AC-11:** Dado un pago `confirmado`, cuando cualquiera de las dos partes registra una
  corrección, entonces se crea una versión nueva y el pago vuelve a `declarado`. La versión
  anterior conserva sus confirmaciones como historial, pero ya no es la vigente.
- **AC-12:** Dado un vínculo inactivo (spec 001, AC-8), cuando el testigo intenta confirmar o
  corregir un pago de ese vínculo, entonces se rechaza.

## Notas de diseño y técnicas
- Regla de estado (derivada, nunca guardada como campo editable):
  - `confirmado` si la versión vigente tiene confirmación de la trabajadora **y** del testigo;
  - `en desacuerdo` si el testigo marcó "No reconozco" y no hay una versión posterior;
  - `declarado` en cualquier otro caso.
- Toda confirmación guarda el hash de la versión (spec 004). Si el hash no coincide con la
  versión vigente, se aplica AC-9.
- Pantalla del testigo: dos botones grandes ("Confirmo" y "No coincide") y un enlace secundario
  ("No reconozco este pago"). Lo detalla el diseñador.

## Cómo se demuestra
Escena 0:50–1:25 del video: la discrepancia en dos móviles y la v1 visible como reemplazada.
En la URL pública, con dos cuentas de demostración, el jurado puede repetirlo.
