---
id: 007
titulo: Lectura asistida de la captura de pago (IA, deseable)
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Lectura asistida de la captura de pago (IA, deseable)

> Prioridad **deseable**: solo se construye si las specs 001–006 están terminadas y en verde el
> 1 de enero de 2027. Si se recorta, el producto no pierde su promesa.

## Problema
Cuando el pago llega por Yape o por transferencia, la trabajadora ya tiene una captura. Copiar el
importe y la fecha a mano en un teléfono de gama baja es lento y da errores. La IA puede proponer
los campos, pero **nunca es la fuente de verdad**: la trabajadora revisa y envía, y el testigo
confirma.

## Usuario y momento de uso
Marisol recibe un Yape de S/ 450, pulsa "Usar captura", elige la imagen y ve el formulario ya
relleno para revisarlo.

## Alcance
- Incluye:
  - subir una imagen en el formulario de pago;
  - la propuesta de importe, moneda, fecha y método;
  - campos editables;
  - un cupo diario;
  - un modo manual si falla;
  - un set de evaluación.
- No incluye:
  - guardar la imagen;
  - verificar que la captura sea auténtica;
  - leer comprobantes en papel o fotos de billetes.

## Criterios de aceptación

- **AC-1:** Dada una trabajadora en el formulario de pago, cuando sube una imagen JPG o PNG de
  ≤ 5 MB, entonces en ≤ 10 s ve el importe, la moneda, la fecha y el método propuestos, editables,
  con la marca "Sugerido: revísalo".
- **AC-2:** Dada una propuesta de la IA, cuando la trabajadora no pulsa "Registrar pago",
  entonces no se crea ningún pago ni versión. Hay un test que comprueba que no existe ningún
  camino en el que la respuesta del modelo escriba en la base.
- **AC-3:** Dada una imagen procesada, cuando termina la petición, entonces la imagen no se
  guarda en ningún almacenamiento persistente (ni en la base ni en S3).
- **AC-4:** Dada una trabajadora que ya hizo 10 lecturas hoy (cupo guardado en Postgres), cuando
  pide la undécima, entonces ve "Llegaste al límite de hoy; completa el formulario a mano", y no
  se llama al modelo.
- **AC-5:** Dado que el modelo falla, tarda más de 10 s o devuelve algo que no cumple el esquema,
  cuando ocurre, entonces el formulario queda vacío y utilizable, con el aviso "No pudimos leer
  la captura".
- **AC-6:** Dado un pago registrado a partir de una propuesta, cuando se crea la versión,
  entonces guarda `origen = sugerido_ia` (o `manual` si no hubo lectura). El campo no se muestra
  al verificador.
- **AC-7:** Dado el set de evaluación de ≥ 10 capturas sintéticas, sin datos reales, en
  `tests/evals/capturas/` con sus valores esperados, cuando se ejecuta la evaluación, entonces el
  importe es correcto en ≥ 8 de 10 y la fecha en ≥ 8 de 10.
- **AC-8:** Dada la llamada al modelo, cuando se hace, entonces usa el único modelo fijado en la
  integración de Bedrock (ADR-001), con un tope de tokens de salida, y el prompt vive en su propio
  archivo versionado (PDD).

## Notas de diseño y técnicas
- ADR-001: Bedrock como integración de primera parte del nuevo Amplify, llamado desde una ruta de
  servidor SSR. Modelo con visión de bajo costo (lo elige el arquitecto) y una AWS Budget con
  alertas en USD 1 y USD 5. El coste va declarado en el artículo.
- **Abierto:** confirmar que el modelo elegido acepta imágenes y su coste por imagen antes de
  aprobar la spec.

## Cómo se demuestra
Si entra, un plano de 5 s dentro de la escena 0:20–0:50: la captura se convierte en el
formulario relleno y Marisol corrige un campo antes de enviar. El mensaje para el jurado: "la IA
propone, dos personas confirman".
