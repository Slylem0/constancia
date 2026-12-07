---
id: 006
titulo: Vista pública del verificador
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Vista pública del verificador

## Problema
El arrendador decide en un minuto, sin instalar nada ni crear una cuenta. Tiene que entender qué
respalda la constancia y, sobre todo, **qué no respalda**, y poder comprobar que el papel que le
dieron coincide con lo que dice el sistema.

## Usuario y momento de uso
El Sr. Ramírez escanea el QR con la cámara de su teléfono mientras Marisol espera en la puerta.

## Alcance
- Incluye:
  - página pública por token;
  - agregados de la constancia;
  - el recuadro fijo "Qué significa / qué no significa";
  - la comprobación del digest en el navegador;
  - la comparación con el código impreso;
  - los estados de vencida, revocada e inexistente;
  - un modo degradado si el backend no responde.
- No incluye:
  - cuentas para verificadores;
  - contactar al testigo desde la app;
  - descargar los datos en bruto.

## Criterios de aceptación

- **AC-1:** Dado un token válido de una constancia activa, cuando un visitante sin sesión abre la
  URL, entonces ve:
  - el nombre de la trabajadora;
  - el periodo;
  - los agregados por mes;
  - el número de testigos distintos, con su nombre visible y la fecha de alta de su cuenta;
  - los contadores de pagos sin confirmar y en desacuerdo;
  - la fecha de emisión y la de caducidad.
- **AC-2:** Dada la vista de AC-1, cuando se renderiza, entonces incluye literalmente este texto:
  - **Qué significa:** "Cada pago contado aquí lo registró {trabajadora} y lo confirmó, con el
    mismo importe y la misma fecha, la cuenta de su testigo."
  - **Qué no significa:** "No verificamos identidades legales ni el origen del dinero, y no
    podemos impedir que dos personas se pongan de acuerdo para declarar un pago falso. Úsela
    como evidencia complementaria."
- **AC-3:** Dada la vista de AC-1, cuando el navegador recalcula el SHA-256 del contenido
  recibido, entonces muestra "El contenido coincide con el código {código corto}" si es igual al
  digest guardado, y "El contenido NO coincide" en rojo si no lo es. Hay un test con un contenido
  alterado en la respuesta.
- **AC-4:** Dada la vista de AC-1, cuando el visitante escribe el código corto del papel (con o
  sin guiones, sin distinguir mayúsculas), entonces ve "Coincide con el papel" si es igual al
  prefijo del digest, y "No coincide con el papel" si no.
- **AC-5:** Dada una constancia vencida (hora del servidor posterior a la caducidad), cuando se
  abre la URL, entonces solo se muestra "Esta constancia venció el {fecha}", sin ningún dato.
- **AC-6:** Dada una constancia revocada, cuando se abre la URL, entonces solo se muestra "Esta
  constancia fue revocada por su titular el {fecha}", sin ningún dato.
- **AC-7:** Dado un token inexistente o mal formado, cuando se abre la URL, entonces se muestra
  la misma página genérica "Constancia no encontrada", sin revelar si existió.
- **AC-8:** Dado un visitante sin sesión, cuando consulta directamente por la Data API las tablas
  de pagos, versiones, confirmaciones o cuentas, entonces obtiene 0 filas o un error de permisos.
- **AC-9:** Dado un viewport de 360 px de ancho, cuando se carga la vista, entonces no hay
  desplazamiento horizontal y el recuadro de AC-2 se ve sin desplegar nada (test e2e).
- **AC-10:** Dado que el backend no responde (pausado o caído), cuando se abre la URL, entonces
  la página carga desde la CDN y muestra "El servicio está en pausa; inténtelo en unos minutos",
  no un error en blanco.

## Notas de diseño y técnicas
- La página no requiere login. El acceso anónimo se limita, por RLS o por una ruta de servidor,
  a leer **una** constancia por su token (ADR-001).
- La comprobación del digest se hace en el navegador con Web Crypto, sobre la misma
  serialización canónica de la spec 004.
- AC-10 cumple la mitigación 1 del ADR-001.

## Cómo se demuestra
Escena 1:50–2:20 del video: el arrendador escanea, lee los agregados y el recuadro, y el código
del papel coincide. En la URL pública, el jurado abre la constancia de demostración desde un
enlace en el README.
