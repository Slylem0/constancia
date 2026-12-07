---
id: 005
titulo: Constancia compartible con divulgación selectiva y caducidad
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Constancia compartible con divulgación selectiva y caducidad

## Problema
El historial solo abre puertas si la trabajadora puede enseñárselo a un tercero **sin exponer
todo**. Además, lo que el tercero recibe tiene que quedar congelado y llevar un código (digest)
con el que pueda comprobar después que nadie lo cambió: el ancla externa que pide Codex.

## Usuario y momento de uso
Marisol, frente al arrendador o el día anterior, elige "últimos 3 meses, Sra. Patricia y Sr.
Luis, válida 30 días", y comparte un QR o un enlace por WhatsApp, o imprime la constancia.

## Alcance
- Incluye:
  - elegir el periodo, los testigos y la vigencia;
  - emitir una constancia congelada con su digest;
  - enlace con token y QR;
  - versión imprimible;
  - lista de constancias emitidas;
  - revocación.
- No incluye:
  - pagos individuales en la constancia;
  - promedios, puntuaciones o proyecciones;
  - firma digital legal;
  - envío automático al verificador.

## Criterios de aceptación

- **AC-1:** Dada una trabajadora con pagos, cuando elige un periodo (inicio ≤ fin, máximo 12
  meses), al menos un testigo y una vigencia de 7, 30 o 90 días, y pulsa "Emitir", entonces se
  crea una constancia con:
  - por cada mes del periodo, el número de pagos `confirmados` y el total confirmado por moneda;
  - el número de testigos distintos con al menos un pago confirmado;
  - el número de pagos `declarados` sin confirmar y `en desacuerdo` en el periodo;
  - por testigo: el nombre visible y la fecha de alta de su cuenta;
  - la fecha de emisión y la de caducidad (hora del servidor);
  - el digest SHA-256 de la serialización canónica de todo lo anterior.
- **AC-2:** Dada una constancia emitida, cuando después se confirma, corrige o declara cualquier
  pago del periodo, entonces la constancia emitida **no cambia**: su contenido y su digest siguen
  siendo los mismos.
- **AC-3:** Dado el cálculo de AC-1, cuando un pago está `declarado` o `en desacuerdo`, entonces
  no suma en los totales confirmados y solo aparece en los contadores separados.
- **AC-4:** Dados pagos en dos monedas, cuando se emite la constancia, entonces los totales se
  muestran por moneda y nunca se suman entre sí.
- **AC-5:** Dada una constancia emitida, cuando se genera su enlace, entonces este contiene un
  token impredecible (≥ 128 bits de entropía) y se muestra también como QR.
- **AC-6:** Dada una constancia, cuando la trabajadora abre la versión imprimible, entonces el
  documento muestra el digest completo y un código corto (los primeros 16 caracteres hex en
  4 grupos, por ejemplo `3F9A-1C07-B2E4-9D10`) junto a la URL y al QR.
- **AC-7:** Dada una constancia activa, cuando la trabajadora pulsa "Revocar", entonces queda
  revocada con la fecha (hora del servidor), y la vista pública muestra solo "Revocada el …"
  (spec 006).
- **AC-8:** Dada una trabajadora, cuando abre "Mis constancias", entonces ve cada una con el
  periodo, los testigos, el estado (activa, vencida o revocada) y el código corto.
- **AC-9:** Dada una constancia, cuando se serializa su contenido, entonces no incluye correos,
  ids internos de las cuentas ni pagos individuales.
- **AC-10:** Dada una cuenta que no es la trabajadora dueña, cuando intenta emitir o revocar una
  constancia de esa trabajadora, entonces se rechaza.
- **AC-11:** Dado un periodo sin pagos confirmados, cuando la trabajadora intenta emitir,
  entonces ve el aviso "No hay pagos confirmados por ambas partes en este periodo" y no se emite.

## Notas de diseño y técnicas
- La constancia es una fila inmutable (spec 004, AC-1 y AC-2) con el contenido congelado y su
  digest. La serialización canónica y sus vectores siguen las reglas de la spec 004.
- La caducidad se evalúa **al leer**, con la hora del servidor. No necesita un scheduler, que el
  nuevo Amplify no tiene (ADR-001).
- El texto "Qué significa / qué no significa" se fija en la spec 006 y es el mismo en la versión
  imprimible.

## Cómo se demuestra
Escena 1:25–1:50 del video. En la URL pública hay una constancia de demostración (marcada como
"datos de demostración") que el jurado puede abrir.
