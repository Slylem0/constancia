# Roadmap — de hoy a la entrega

Entrega: **viernes 15 ene 2027, 23:59 GMT-8**. Margen de seguridad: todo listo el **12 ene**.
El juicio dura hasta finales de febrero: la app tiene que seguir viva hasta entonces.

| Semana | Fechas | Fase | Salida (gate) |
|---|---|---|---|
| 0 | 7–13 dic | **Bases** | PRD, specs aprobadas, ADR-001/002 aceptados, DESIGN.md, arnés técnico (`npm run check`), esqueleto desplegado en Amplify, skill de Amplify instalado |
| 1 | 14–20 dic | **Núcleo** | Registro y confirmación de pagos con versiones; auth de trabajadora y testigo; piloto arranca con datos reales |
| 2 | 21–27 dic | **Verificación** | Certificado + página pública del verificador; carta con Bedrock; e2e del flujo completo |
| 3 | 28 dic–3 ene | **Pulido** | Diseño fino, accesibilidad, i18n, rendimiento, modo degradado, keep-alive; feedback del piloto incorporado |
| 4 | 4–10 ene | **Contar** | Video, artículo, README, capturas; simulación del jurado y correcciones |
| 5 | 11–15 ene | **Entrega** | Revisión final de requisitos, publicación en Builder Center (con Pablo) |

Reglas del calendario:
- Congelación de features el **3 ene**: después solo arreglos y pulido.
- El piloto con usuarias reales empieza lo antes posible (semana 1): genera las cifras del video.
- Cada semana cierra con una simulación del jurado (`judge-simulator`) sobre lo que exista.
