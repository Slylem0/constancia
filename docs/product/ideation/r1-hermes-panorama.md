# Ronda 1 · Panorama de proyectos vistos y zonas saturadas

Corte: 7 de diciembre de 2026. Muestra cualitativa e intencional de fichas públicas; **no** es un censo de submissions ni permite estimar frecuencias de todo el hackathon. Las fichas describen lo que sus autores declararon, no una auditoría de que el despliegue siga activo. El concurso *Amplify Your Ideas* arranca hoy: por tanto no presento proyectos de este certamen como si ya estuvieran entregados.[1]

## Antecedentes concretos de Amplify y hackathons vecinos

| Dónde | Proyecto ya publicado | Lo que ocupa del espacio de ideas |
|---|---|---|
| DEV, 30 Days of Amplify 2024 | Prescripify, ganador; E-Waste-Calculator y Stroop Test, finalistas | Dictado de recetas y gestión de citas; reciclaje electrónico con puntos; test cognitivo digital. La crónica describe 139 participantes: ese número corresponde **a ese evento**, no al mercado entero.[2][55][56] |
| Devpost, AWS Amplify Hackathon | ai-powered-amplify-hackathon-app | Identificación de objetos en imágenes con Rekognition; incluso el autor dice que partió de un ejemplo de AWS. La integración cloud por sí sola no hace original la idea.[21] |
| DEV, AppSync × Amplify | Pomodoro app | Temporizador y flujo de eventos con AppSync, DynamoDB, Lambda, S3 y Amplify: productividad genérica, aunque el detalle técnico sea sólido.[23] |
| DEV, AWS Amplify Fullstack TypeScript Challenge | TrackNChat | Centraliza números de seguimiento y agrega chatbot Lex; Cognito, DynamoDB y AppSync no bastan como propuesta diferencial.[24] |
| Devpost, hackathon estudiantil con Amplify | Counter Conflict | Calendario de exámenes que evita choques; declara asistente conversacional y Bedrock como siguiente paso, no confundir un roadmap con algo ya implementado.[22] |
| Devpost, AWS AI Agent Global Hackathon 2025 | Smart Sticky Notes | Notas que se agrupan, extraen vencimientos y generan recordatorios/digest mediante Bedrock; evitar otro tablero que «organiza todo con IA».[25] |
| Devpost, hackathon de agentes de IA | Agentic Job Search; Lumix AI | Matching de empleo a partir del CV y agente de tutorías/calificación; ambos espacios ya tienen ejemplos publicados.[45][46] |
| Builder Center, Zero to Shipped 2026 | SkillBridge AI; Unforged | Orientación laboral con Bedrock; verificación de pagos a partir del correo firmado del banco, no una mera captura. El segundo muestra un patrón más interesante: **evidencia específica → decisión verificable**.[48][61] |

**Lectura de la muestra:** se repiten el asistente sobre información personal, la orientación de carrera/estudio, el organizador de tareas y la clasificación «inteligente» de entradas. Esto es una observación de los ejemplos enlazados, **no** una afirmación estadística sobre todos los proyectos de IA de 2025–2026.[24][25][45] La ficha de concurso de AWS ya enumera reuniones resumidas, lista de compras, match de tutores y portafolio como ejemplos de categorías: un clon literal compite incluso con el propio texto de ejemplo.[1]

## Clichés adicionales a evitar (además de los del brief)

1. «Agente que busca empleos, lee CV y propone trayectoria»: Agentic Job Search y SkillBridge AI ya cubren ese terreno. Solo volver si hay un hecho externo verificable y una acción distinta al consejo.[45][48]
2. «Coach educativo/idiomas con quizzes y conversación»: Lumix AI demuestra el camino tutor-agente; un nuevo avatar no es diferenciación.[46]
3. «Notas adhesivas que se clasifican solas, extraen tareas y avisan»: Smart Sticky Notes ya ofrece esa secuencia.[25]
4. «Pomodoro o calendario académico con IA añadida»: Pomodoro app y Counter Conflict muestran ambas mitades; el aporte debe estar en una restricción real que el calendario convencional no resuelve.[23][22]
5. «Buscador universal de paquetes con chat»: TrackNChat ya es exactamente centralización de tracking más conversación.[24]
6. «Escanear imagen y etiquetar objetos»: la demo de Rekognition citada es un ejemplo adaptado; hace falta que la etiqueta desencadene una intervención concreta y evaluable.[21]
7. «Reciclaje con puntos y medallas»: E-Waste-Calculator ya ocupa el registro de e-waste con recompensa.[2][56]
8. «Generador de recetas clínicas o test cognitivo»: Prescripify y Stroop Test los preceden; además exigen validación clínica y protección de datos que no caben bien en cuatro semanas.[2][55][57]
9. «Mapa de rutas accesibles con ascensores averiados» sin más: RideAble ya propone rutas y fallas en tiempo real, y Metro de Santiago publica estado de ascensores. La oportunidad, si la hay, es en datos faltantes o trazabilidad, **no** replicar el mapa.[59][58]

## Consecuencias para nuestra propuesta

- Apostar por un **instante de pérdida comprobable** (se cae la cita, se discute un daño, desaparece un ticket), una entrada concreta y un resultado de 20 segundos. La frase «usa múltiples agentes» no demuestra impacto ni originalidad.
- Separar honestamente precedente y novedad: «no encontré este flujo preciso en esta muestra» **no equivale** a «nadie lo ha hecho». Cada idea del documento hermano incluye alternativa existente y riesgo de colisión.
- **Alerta de plataforma/coste:** el brief habla de Amplify **Gen 2** (Cognito/AppSync/DynamoDB), pero la página del concurso remite al **nuevo Amplify** anunciado el 30 de noviembre de 2026: `amplifygen3`, PostgreSQL/Auth/API y plan Basic de USD 0.[1][9][11] Confirmar en las reglas definitivas si Gen 2 califica; no prometer arquitectura Gen 2 como requisito oficial ni migrar a ciegas. Basic se pausa al agotar cuotas y otros servicios AWS, incluidos S3 y Bedrock, se facturan aparte; Bedrock no es «gratis porque Amplify es gratis».[11][20] El MVP de las ideas propuestas evita inferencia y servicios adicionales de coste incierto, y exige comprobar cuotas/plan antes de construir.

## Sources

[1] https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas
[2] https://dev.to/aws-builders/30-days-of-amplify-2024-3n72
[9] https://aws.amazon.com/blogs/aws/aws-builds-new-paths-from-idea-to-app-for-developers
[11] https://aws.amazon.com/amplify/pricing
[20] https://aws.amazon.com/bedrock/pricing
[21] https://devpost.com/software/aa-oxwpnr
[22] https://devpost.com/software/counter-conflict
[23] https://dev.to/aws-builders/stacking-serverless-data-structures-for-a-pomodoro-app-on-aws-2622
[24] https://dev.to/radghost/tracknchat-look-up-your-tracking-numbers-in-one-place-53eb
[25] https://devpost.com/software/tbd-tfwecx
[45] https://devpost.com/software/agentic-job-search
[46] https://devpost.com/software/lumix-ai
[48] https://builder.aws.com/content/3Jp7IkZY42Fas2WWl3TbW2HIbbk/skillbridge-ai-turning-skill-gaps-into-clear-career-paths-with-amazon-bedrock
[55] https://devpost.com/software/prescripify
[56] https://devpost.com/software/e-waste-calculator-eco-saver-app
[57] https://devpost.com/software/stroop-test-app
[58] https://www.metro.cl/comunidad/accesibilidad-ascensores
[59] https://devpost.com/software/rideable
[61] https://builder.aws.com/content/3JztvFTHp1kaXp1h1nDiCkKltr4/a-payment-screenshot-is-a-picture-here-is-how-i-made-the-banks-signed-email-the-judge
