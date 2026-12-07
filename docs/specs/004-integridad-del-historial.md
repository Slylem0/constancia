---
id: 004
titulo: Integridad del historial (solo de añadido y cadena verificable)
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Integridad del historial (solo de añadido y cadena verificable)

> Rev. 2 (2026-12-07): sin `pgcrypto` (`sha256()` y `gen_random_uuid()` son nativas de Postgres);
> serialización canónica JSON RFC 8785 (JCS) con todos los valores como strings (ADR-002 §4).

## Problema
Un historial que cualquiera pueda editar en silencio no sirve como evidencia. La crítica de Codex
y la propia: una cadena de hashes sin un punto de verificación externo se puede recalcular
después de reescribirla. Esta spec cubre la parte interna (nadie edita ni borra por la app, y
cualquier alteración se detecta). La parte externa (el digest impreso en la constancia en poder
de un tercero) está en las specs 005 y 006.

## Usuario y momento de uso
No tiene pantalla propia para el usuario final. La usan el verificador (indirectamente, en la
spec 006), el jurado técnico que lee el repo y el artículo, y los tests.

## Alcance
- Incluye:
  - prohibir UPDATE y DELETE sobre versiones, confirmaciones y constancias emitidas;
  - un hash por versión, encadenado por vínculo;
  - la verificación de la cadena;
  - una serialización canónica documentada, con vectores de prueba.
- No incluye:
  - firma criptográfica con claves gestionadas;
  - un ancla pública externa diaria;
  - protección frente a un superusuario de la base (se declara como límite).

## Criterios de aceptación

- **AC-1:** Dada cualquier cuenta (trabajadora, testigo o anónima), cuando intenta un UPDATE o
  un DELETE sobre `version_pago`, `confirmacion` o `constancia` por la Data API, entonces la
  operación falla y las filas quedan intactas.
- **AC-2:** Dado el rol de base de datos que usa la aplicación (no superusuario), cuando ejecuta
  directamente en SQL un UPDATE o un DELETE sobre esas tablas, entonces la base de datos lo
  rechaza (por permisos o por trigger).
- **AC-3:** Dada una versión nueva, cuando se guarda, entonces su `hash` es el SHA-256 (en hex
  minúsculas) de los bytes UTF-8 de la serialización canónica JSON RFC 8785 (JCS) de: una
  etiqueta de formato (`v`), id del pago, número de versión, importe en la unidad mínima, moneda,
  fecha del pago, método, nota, id del autor, `creado_en` y `hash_anterior`.
  - **Todos los valores se serializan como strings** (también el importe y el número de versión),
    para que SQL y TypeScript produzcan exactamente el mismo texto.
  - Una nota vacía es `""`, nunca `null`.
  - `creado_en` va en UTC con microsegundos (`YYYY-MM-DDTHH:MM:SS.ffffffZ`).
  - `hash_anterior` es el hash de la versión guardada justo antes dentro del mismo vínculo.
  - En la primera versión de un vínculo, `hash_anterior` es la constante `GENESIS`.
- **AC-4:** Dados los vectores de prueba publicados en `docs/specs/004-vectores.json` (al menos
  3: una versión inicial, una corrección y una nota con caracteres no ASCII, por ejemplo
  "Pagó doña Patricia — 2 días"), cuando se calcula el hash con la implementación en SQL y con la
  de TypeScript, entonces ambas coinciden byte a byte con el esperado.
- **AC-5:** Dado un vínculo sin alteraciones, cuando se ejecuta la verificación de la cadena,
  entonces devuelve `íntegra` y el número de versiones comprobadas.
- **AC-6:** Dado un vínculo en el que un test, con superusuario y en una base de prueba, cambió
  el importe de la versión N, cuando se ejecuta la verificación, entonces devuelve
  `rota en la versión N`.
- **AC-7:** Dada una confirmación, cuando se guarda, entonces almacena el hash de la versión que
  confirma. Si ese hash no coincide con el recalculado de la versión, la verificación marca la
  confirmación como inválida.
- **AC-8:** Dadas dos versiones creadas a la vez en el mismo vínculo, cuando se guardan, entonces
  la cadena sigue siendo lineal, sin dos versiones con el mismo `hash_anterior`. Se prueba con
  escrituras concurrentes.
- **AC-9:** Dada cualquier fila de estas tablas, cuando se crea, entonces `creado_en` lo asigna
  el servidor; un valor enviado por el cliente se ignora.
- **AC-10:** Dada la migración de la base, cuando se aplica, entonces no requiere la extensión
  `pgcrypto`: el hash usa la función nativa `sha256()` de Postgres.

## Notas de diseño y técnicas
- ADR-001 (aceptado) y ADR-002 (propuesta, D2): el hash se calcula en un trigger `BEFORE INSERT`
  de `version_pago`, con `sha256()` nativo (sin `pgcrypto`) y JCS (RFC 8785) restringido a
  valores string. La cadena se serializa bloqueando la fila del vínculo y con restricciones
  `unique` (AC-8). Detalle en `docs/architecture.md` §3.3. Lo que exige esta spec es el resultado
  y los vectores de prueba.
- **Límite declarado** (va en el README y el artículo): un superusuario de la base podría
  reescribir la cadena entera y recalcular los hashes. Por eso el digest de cada constancia
  emitida queda impreso en manos del verificador (specs 005 y 006). No decimos "inmutable" sin
  matices.
- Esta es la sección técnica que diferencia el uso de Amplify Gen 3: integridad expresada en
  migraciones SQL y RLS, sin servicios extra.

## Cómo se demuestra
No se manipula la base en cámara. En el video se muestra un plano de 3 s de los tests de
integridad en verde. En el repo, los tests y los vectores de prueba son públicos.
