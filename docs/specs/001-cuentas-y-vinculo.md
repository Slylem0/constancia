---
id: 001
titulo: Cuentas y vínculo trabajadora–testigo
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Cuentas y vínculo trabajadora–testigo

> Rev. 2 (2026-12-07): acceso sin contraseña con código de 6 dígitos (ADR-002 §7); el plan Basic
> sí envía correos de Auth; autorización de datos según la Ley 1581 de 2012 (Colombia).

## Problema
Una co-firma solo vale si la confirma **otra cuenta**, distinta de la de la trabajadora. Si ella
pudiera abrir el enlace y confirmar sus propios pagos, la constancia no valdría nada (crítica A1
de `r3-pm.md`). Hace falta que cada testigo tenga su propia cuenta y un vínculo explícito con la
trabajadora.

## Usuario y momento de uso
- **Trabajadora** (Marisol, trabajo del hogar por días en Bogotá; aplica igual a cualquier oficio
  con clientes recurrentes): crea su cuenta el primer día y manda por WhatsApp una invitación a
  cada empleadora o cliente.
- **Testigo** (la señora Patricia): abre la invitación en el navegador interno de WhatsApp, entra
  con el código de 6 dígitos que le llega al correo, sin crear contraseña, y acepta ser testigo
  de Marisol.

## Alcance
- Incluye:
  - alta e inicio de sesión sin contraseña: código de 6 dígitos por correo (principal) y enlace
    mágico (alternativa);
  - autorización de tratamiento de datos (Ley 1581 de 2012) en el alta;
  - invitación por enlace de un solo uso;
  - aceptación de la invitación;
  - lista de vínculos;
  - abandono del vínculo por el testigo.
- No incluye:
  - contraseñas ni passkeys en producción;
  - verificación de identidad legal (cédula);
  - SMS o WhatsApp automáticos (el enlace lo comparte la trabajadora);
  - correos de invitación enviados por la app;
  - recuperación de cuenta más allá de lo que trae el proveedor de autenticación.

## Criterios de aceptación

- **AC-1:** Dado un visitante sin cuenta, cuando escribe su correo, recibe un código de 6 dígitos
  y lo introduce antes de que caduque (10 minutos), entonces se crea una cuenta con el correo
  marcado como verificado y su fecha de alta (hora del servidor). No se le pide contraseña.
- **AC-2:** Dado un código de 6 dígitos caducado o incorrecto, cuando el visitante lo introduce,
  entonces no se abre la sesión y ve "El código no es válido o venció; pide otro".
- **AC-3:** Dada una cuenta recién creada, cuando completa su perfil, entonces no puede continuar
  sin aceptar la autorización de tratamiento de datos (finalidad, derechos y enlace al aviso de
  privacidad, Ley 1581 de 2012), y la aceptación queda registrada con la hora del servidor.
- **AC-4:** Dada una trabajadora con sesión, cuando crea una invitación con un nombre visible
  para el testigo ("Sra. Patricia"), entonces obtiene un enlace con un token impredecible
  (≥ 128 bits de entropía) que caduca a los 7 días, y un botón "Compartir por WhatsApp".
- **AC-5:** Dado un enlace de invitación válido abierto sin sesión, cuando el visitante intenta
  aceptarlo, entonces el sistema le pide entrar con su correo y el código antes de aceptar, en la
  misma pestaña, y no crea el vínculo hasta entonces.
- **AC-6:** Dada una invitación creada por la trabajadora T, cuando la cuenta T (o cualquier
  cuenta con el mismo correo que T) intenta aceptarla, entonces el sistema la rechaza con el
  mensaje "No puedes ser tu propio testigo" y no crea el vínculo.
- **AC-7:** Dada una invitación ya usada o caducada, cuando alguien intenta aceptarla, entonces
  el sistema la rechaza y no crea el vínculo.
- **AC-8:** Dada una cuenta con sesión y correo verificado, distinta de la trabajadora, cuando
  abre una invitación válida, entonces ve el nombre visible con el que aparecerá en las
  constancias ("Sra. Patricia") y el texto "Confirmarás los pagos que le haces. No es un
  contrato.". Cuando pulsa "Acepto", se crea un vínculo activo trabajadora–testigo con la fecha
  de aceptación, la invitación queda marcada como usada y queda registrada su autorización para
  que ese nombre visible y su fecha de alta aparezcan en las constancias que emita la trabajadora.
- **AC-9:** Dados dos vínculos (T1–W1 y T2–W2), cuando W1 consulta pagos o vínculos por la Data
  API, entonces solo obtiene filas del vínculo T1–W1 (RLS). Una consulta dirigida a datos de T2
  devuelve 0 filas.
- **AC-10:** Dado un vínculo activo, cuando el testigo lo abandona, entonces el vínculo pasa a
  `inactivo` y el testigo ya no puede confirmar pagos nuevos, pero sus confirmaciones anteriores
  se conservan intactas.
- **AC-11:** Dada una trabajadora con sesión, cuando abre "Mis testigos", entonces ve cada vínculo
  con el nombre visible, el estado (activo, inactivo o invitación pendiente) y la fecha.
- **AC-12:** Dada una trabajadora, cuando crea 3 invitaciones y las 3 se aceptan, entonces tiene
  3 vínculos activos independientes.
- **AC-13:** Dada una trabajadora que ya creó 5 invitaciones hoy, cuando intenta crear la sexta,
  entonces ve "Llegaste al límite de invitaciones de hoy" y no se crea.

## Notas de diseño y técnicas
- Plataforma: ADR-001 (aceptado) y ADR-002 (propuesta). Auth sin contraseña en `production`:
  `emailOtp` (6 dígitos, 10 min) como principal y `magicLink` como alternativa. El código
  mantiene la sesión en el navegador interno de WhatsApp; el enlace mágico la abriría en otro.
- **Resuelto (antes abierto):** el plan Basic **sí envía** los correos de Auth, desde un remitente
  compartido (~100 al día por cuenta; plantillas en español). El primer inicio con código verifica
  el correo. Las invitaciones **no** son correos de la app: la trabajadora comparte el enlace por
  WhatsApp, así que no gastan ese cupo.
- Formato del enlace de invitación: `/unirse#i=<token>` (página estática; `docs/architecture.md` §5.1).
- Una misma cuenta puede ser trabajadora en un vínculo y testigo en otro. El rol depende del
  vínculo, no de la cuenta.
- Ley 1581 de 2012: la autorización debe ser previa, expresa e informada. El texto del aviso de
  privacidad lo redacta el equipo de contenido; el mecanismo de registro lo decide el arquitecto.
- Pantallas: entrada con correo y código, "Mis testigos", "Invitar testigo" (botón "Compartir por
  WhatsApp" con `wa.me`/Web Share) y la página de aceptación de la invitación.

## Cómo se demuestra
En el video (0:20–0:50), la señora Patricia entra desde su propio teléfono con el código de 6
dígitos. En la URL pública, el jurado puede crear dos cuentas, invitar y aceptar, y comprobar que
una cuenta no puede ser testigo de sí misma.
