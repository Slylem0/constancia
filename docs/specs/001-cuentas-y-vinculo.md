---
id: 001
titulo: Cuentas y vínculo trabajadora–testigo
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Cuentas y vínculo trabajadora–testigo

## Problema
Una co-firma solo vale si la confirma **otra cuenta**, distinta de la de la trabajadora. Si ella
pudiera abrir el enlace y confirmar sus propios pagos, la constancia no valdría nada (crítica A1
de `r3-pm.md`). Hace falta que cada testigo tenga su propia cuenta y un vínculo explícito con la
trabajadora.

## Usuario y momento de uso
- **Trabajadora** (Marisol): crea su cuenta el primer día y manda por WhatsApp una invitación a
  cada empleadora.
- **Testigo** (Sra. Patricia): abre la invitación en su teléfono, crea su cuenta o entra con la
  que ya tiene, y acepta ser testigo de Marisol.

## Alcance
- Incluye:
  - alta e inicio de sesión de la trabajadora y del testigo;
  - invitación por enlace de un solo uso;
  - aceptación de la invitación;
  - lista de vínculos;
  - abandono del vínculo por el testigo.
- No incluye:
  - verificación de identidad legal;
  - SMS o WhatsApp automáticos (el enlace lo comparte la trabajadora);
  - recuperación de cuenta más allá de lo que trae el proveedor de autenticación.

## Criterios de aceptación

- **AC-1:** Dado un visitante sin cuenta, cuando se registra como trabajadora con correo y
  credencial válidos, entonces se crea una cuenta con rol `trabajadora` y su fecha de alta
  (hora del servidor).
- **AC-2:** Dada una trabajadora con sesión, cuando crea una invitación con un nombre visible
  para el testigo ("Sra. Patricia"), entonces obtiene un enlace con un token impredecible
  (≥ 128 bits de entropía) que caduca a los 7 días.
- **AC-3:** Dado un enlace de invitación válido abierto sin sesión, cuando el visitante intenta
  aceptarlo, entonces el sistema le exige crear una cuenta o iniciar sesión antes de aceptar, y
  no crea el vínculo hasta entonces.
- **AC-4:** Dada una invitación creada por la trabajadora T, cuando la cuenta T intenta
  aceptarla, entonces el sistema la rechaza con el mensaje "No puedes ser tu propio testigo" y
  no crea el vínculo.
- **AC-5:** Dada una invitación ya usada o caducada, cuando alguien intenta aceptarla, entonces
  el sistema la rechaza y no crea el vínculo.
- **AC-6:** Dada una cuenta con sesión distinta de la trabajadora, cuando acepta una invitación
  válida, entonces se crea un vínculo activo trabajadora–testigo con la fecha de aceptación, y la
  invitación queda marcada como usada.
- **AC-7:** Dados dos vínculos (T1–W1 y T2–W2), cuando W1 consulta pagos o vínculos por la Data
  API, entonces solo obtiene filas del vínculo T1–W1 (RLS). Una consulta dirigida a datos de T2
  devuelve 0 filas.
- **AC-8:** Dado un vínculo activo, cuando el testigo lo abandona, entonces el vínculo pasa a
  `inactivo` y el testigo ya no puede confirmar pagos nuevos, pero sus confirmaciones anteriores
  se conservan intactas.
- **AC-9:** Dada una trabajadora con sesión, cuando abre "Mis testigos", entonces ve cada vínculo
  con el nombre visible, el estado (activo, inactivo o invitación pendiente) y la fecha.
- **AC-10:** Dada una trabajadora, cuando crea 3 invitaciones y las 3 se aceptan, entonces tiene
  3 vínculos activos independientes.

## Notas de diseño y técnicas
- Plataforma: ADR-001 (nuevo Amplify, Better Auth gestionado, Postgres con RLS, Data API). El
  método de inicio de sesión (contraseña, enlace mágico o passkey) lo decide el arquitecto.
  **Abierto:** si el plan Basic permite enviar correos de verificación. Si no, la constancia
  mostrará solo la fecha de alta de la cuenta, no "correo verificado".
- Una misma cuenta puede ser trabajadora en un vínculo y testigo en otro. El rol depende del
  vínculo, no de la cuenta.
- Pantallas: registro/inicio de sesión, "Mis testigos", "Invitar testigo" (botón "Compartir por
  WhatsApp" con `wa.me`/Web Share) y la página de aceptación de la invitación.

## Cómo se demuestra
En el video (0:20–0:50), la Sra. Patricia entra desde su propio teléfono. En la URL pública, el
jurado puede crear dos cuentas, invitar y aceptar, y comprobar que una cuenta no puede ser
testigo de sí misma.
