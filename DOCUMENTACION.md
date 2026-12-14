# Gemelo Digital 3D de una pista de pádel

## 1. Qué hace el proyecto

Esta aplicación muestra una pista de pádel cubierta como un gemelo digital interactivo en el navegador. Permite:

- Visualizar una pista reglamentaria de **20 × 10 m** en 3D.
- Cambiar entre pista vacía, partido de individuales y partido de dobles.
- Encender, apagar y regular la intensidad de los cuatro focos.
- Activar o pausar la climatización.
- Cambiar el modo de climatización y sus objetivos de temperatura y humedad.
- Consultar el tiempo exterior de una ubicación mediante Open-Meteo.
- Observar la evolución de la temperatura interior y el consumo durante la sesión.
- Identificar qué datos proceden de una API y cuáles son simulados.

El proyecto no controla sensores ni equipos físicos. Los jugadores, la temperatura interior, la humedad interior, el consumo, la potencia HVAC y el vaho son estimaciones generadas por el programa.

## Propuesta y alcance

**Personas usuarias previstas:** la persona responsable de operar o mantener una instalación deportiva y quien presenta o evalúa el prototipo. Podrán cambiar escenarios y controles y observar en la escena y la telemetría el efecto del modelo.

**Mínimo viable:** escena 3D con dimensiones reglamentarias, ocupación manual, control de iluminación con ahorro automático, climatización simulada y consulta meteorológica con identificación del origen de los datos. El chat con Groq está implementado como ampliación; no es necesario para demostrar el gemelo mínimo.

| Funcionalidad | Criterio de aceptación |
|---|---|
| Representar la pista | Al abrir la página se ve una pista de 20 × 10 m; seleccionar una luz o el HVAC refleja la selección en la interfaz. |
| Cambiar ocupación | Vacía muestra 0 jugadores; individuales, 2 en lados opuestos; dobles, 4 y dos por lado. El panel coincide con la escena. |
| Controlar iluminación | Se puede seleccionar cada foco, encenderlo y regularlo. La escena y los vatios cambian de acuerdo con su estado e intensidad. |
| Simular clima interior | Activar frío o seco modifica las variables del modelo en los siguientes ticks; objetivos se limitan a los rangos indicados en esta memoria. |
| Mostrar clima exterior | La interfaz distingue referencia simulada de respuesta de Open-Meteo. Ante error conserva el último dato válido y comunica que está desactualizado o no disponible. |

**Fuera del alcance actual:** sensores o equipos físicos, cuentas, múltiples instalaciones, almacenamiento persistente del estado y control remoto de una pista real.

**Riesgos y comprobación temprana:**

| Riesgo | Cómo comprobarlo pronto | Alternativa simplificada |
|---|---|---|
| Rendimiento o incompatibilidad de WebGL | Probar al inicio el canvas, la cámara y las geometrías en el navegador objetivo. | Usar una vista 2D esquemática y mantener los controles y la simulación. |
| API meteorológica sin conexión o con respuesta inválida | Probar geocodificación, consulta y error antes de completar la telemetría. | Mostrar la referencia simulada o conservar el último dato válido, siempre etiquetado. |
| El modelo térmico no representa sensores reales | Contrastar límites y tendencias con casos manuales y etiquetar los resultados como estimaciones. | Mantener reglas cualitativas sencillas; no presentar estimaciones como medidas físicas. |

## 2. Tecnologías utilizadas

| Tecnología | Uso dentro del proyecto |
|---|---|
| React 18 | Construcción de la interfaz por componentes |
| TypeScript | Tipado del estado, acciones y datos del gemelo |
| Vite | Servidor de desarrollo y empaquetado |
| React Three Fiber | Integración de Three.js con React |
| Drei | Controles, sombras y entorno para la escena 3D |
| Three.js | Geometría, materiales, iluminación y cámara |
| Tailwind CSS | Base de configuración visual y PostCSS |
| CSS | Estilos específicos del diseño de la aplicación |
| Recharts | Gráficas seleccionables del historial de temperatura, humedad y potencia |
| Lucide React | Iconos de la interfaz |
| Vitest | Pruebas unitarias e integración HTTP del chat y Open-Meteo |
| Open-Meteo | Consulta de clima exterior y geocodificación |

La combinación de React y TypeScript permite mantener la interfaz y la simulación sincronizadas mediante un estado central. React Three Fiber evita trabajar directamente con una escena Three.js imperativa dentro de React.

## 3. Requisitos e instalación

Se necesita una versión compatible de Node.js:

- Node.js `20.19+`
- o Node.js `22.12+`

La versión recomendada está fijada en `.nvmrc`:

```bash
cd proyecto-avanzado/padel-digital-twin
nvm use
npm install
```

Si no se utiliza `nvm`, se puede comprobar la versión con:

```bash
node --version
```

## 4. Cómo ejecutar el proyecto

Servidor de desarrollo:

```bash
npm run dev
```

Vite mostrará la dirección local de acceso, normalmente `http://localhost:5173`.

Compilar una versión de producción:

```bash
npm run build
```

La salida se genera en `dist/`.

Previsualizar la compilación:

```bash
npm run preview
```

Ejecutar las pruebas automatizadas:

```bash
npm test
```

## 5. Cómo funciona la aplicación

### Estado central

El estado completo vive en `CourtDigitalTwinState`, definido en `src/types/twin.ts`. Contiene:

- Metadatos de la pista y estado de pausa.
- Escenario de ocupación y número de jugadores.
- Cuatro focos y su potencia.
- Valores interiores simulados.
- Configuración de climatización.
- Datos meteorológicos exteriores.
- Elemento seleccionado.
- Últimos 30 puntos del historial.

Las acciones se procesan mediante `twinReducer` en `src/lib/simulation.ts`. La interfaz no modifica los valores manualmente: envía una acción y el reducer devuelve el nuevo estado.

### Simulación temporal

`useTwinSimulation` ejecuta un `tick` cada segundo. En cada tick se calcula:

- Evolución de la temperatura interior.
- Evolución de la humedad interior.
- Potencia de iluminación.
- Potencia de climatización.
- Consumo acumulado.
- Nivel de vaho de los cristales.
- Nuevo punto de telemetría.

También puede pausarse el modelo temporal desde el panel de control.

### Recorrido de una interacción

Por ejemplo, al cambiar de pista vacía a dobles:

1. `ControlPanel` envía la acción `set-scenario`.
2. `twinReducer` cambia la ocupación a cuatro jugadores.
3. React vuelve a renderizar la aplicación.
4. `PadelCourt3D` muestra los cuatro jugadores.
5. El panel muestra el nuevo estado de ocupación.
6. Si el ahorro automático está activo, el modelo enciende los cuatro focos al 100 %.
7. El siguiente tick recalcula calor, humedad y consumo.

Al cambiar la intensidad de un foco:

1. El control envía `set-light-intensity`.
2. El estado actualiza ese foco concreto.
3. El reducer recalcula la potencia total.
4. La escena cambia el color, brillo y `SpotLight` asociados.

## 6. Reglas del modelo

### Iluminación y ahorro energético

Cada foco tiene una potencia nominal de 400 W. La potencia total se calcula según si están encendidos y su intensidad.

Si el ahorro automático está activo:

- Con jugadores en pista, los focos pasan a 100 %.
- Después de 10 segundos de pista vacía, pasan a 20 %.
- Después de 20 segundos vacía, se apagan.

### Climatización

Se ofrecen tres modos:

- **Auto:** regula temperatura y humedad.
- **Frío:** prioriza la reducción de temperatura.
- **Seco:** prioriza la reducción de humedad y aumenta la evaporación del vaho.

Los objetivos están acotados a los siguientes rangos:

- Temperatura: 16–28 °C.
- Humedad: 35–65 %.

La potencia asociada al modelo es 1250 W en modo automático, 1400 W en frío y 900 W en modo seco.

### Temperatura, humedad y vaho

La temperatura interior combina:

- Calor aportado por los jugadores.
- Calor emitido por la iluminación.
- Intercambio con la temperatura exterior.
- Refrigeración procedente de la climatización.

La humedad aumenta con la ocupación y varía según la humedad exterior. La climatización puede reducirla según el modo elegido.

El nivel de vaho se calcula comparando el punto de rocío interior con una temperatura estimada de la superficie de los cristales. Cuando el punto de rocío supera esa superficie, aumenta el riesgo de condensación.

## 7. Datos reales y datos simulados

### Datos obtenidos de Open-Meteo

El hook `useWeatherApi` consulta dos servicios de Open-Meteo:

- API de geocodificación para buscar una ciudad.
- API meteorológica para obtener las condiciones actuales.

Se obtiene, como mínimo:

- Temperatura exterior.
- Humedad relativa.
- Sensación térmica.
- Punto de rocío.
- Precipitación.
- Viento y dirección.
- Nubosidad.
- Presión.
- Código meteorológico.
- Hora de observación.

La consulta inicial usa Madrid como ubicación de referencia. Después, la persona usuaria puede escribir otra ciudad en el panel.

La API se actualiza cada diez minutos. Durante una petición se conserva la última observación válida si existe. Ante un error, la interfaz muestra `DATO EN CACHÉ` o `SIN CONEXIÓN`.

### Datos simulados

No hay hardware instalado ni sensores reales conectados. Son simulados:

- Presencia de jugadores.
- Temperatura interior.
- Humedad interior.
- Potencia y consumo HVAC.
- Potencia de iluminación.
- Energía acumulada.
- Condensación en los cristales.
- Estado de los relés y el sistema automático.

Esto se indica visualmente en la interfaz y no debe presentarse como información procedente de una instalación real.

## 8. Estructura real del proyecto

```text
padel-digital-twin/
├── README.md
├── DOCUMENTACION.md
├── index.html
├── server/
│   ├── app.js
│   ├── app.test.js
│   ├── chat.js
│   ├── chat.test.js
│   └── index.js
├── src/
│   ├── components/
│   │   ├── scene/
│   │   │   └── PadelCourt3D.tsx
│   │   └── ui/
│   │       ├── ControlPanel.tsx
│   │       ├── CourtChat.tsx
│   │       ├── DataBadge.tsx
│   │       └── TelemetryPanel.tsx
│   ├── hooks/
│   │   ├── useSavedSetup.ts
│   │   ├── useWeatherApi.test.ts
│   │   ├── useTwinSimulation.ts
│   │   └── useWeatherApi.ts
│   ├── lib/
│   │   ├── climate.ts
│   │   ├── courtChatContext.ts
│   │   ├── courtLayout.ts
│   │   ├── history.test.ts
│   │   ├── history.ts
│   │   ├── savedSetup.test.ts
│   │   ├── savedSetup.ts
│   │   ├── simulation.test.ts
│   │   └── simulation.ts
│   ├── types/
│   │   ├── chat.ts
│   │   └── twin.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── server/
│   ├── chat.js
│   ├── chat.test.js
│   └── index.js
├── .env.example
├── .gitignore
├── .nvmrc
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig*.json
└── vite.config.ts
```

### Responsabilidad de cada parte

- `App.tsx`: organiza el diseño general y conecta el simulador, la escena, los controles y la telemetría.
- `PadelCourt3D.tsx`: crea y representa toda la geometría 3D.
- `ControlPanel.tsx`: permite cambiar ocupación, luces, HVAC y pausa.
- `CourtChat.tsx`: proporciona el cuadro de chat y los estados de carga y error.
- `TelemetryPanel.tsx`: presenta datos interiores/exteriores, permite alternar las gráficas y exportar el histórico CSV.
- `useTwinSimulation.ts`: mantiene el intervalo de un segundo.
- `useSavedSetup.ts`: guarda y restaura la configuración de pista en el navegador; muestra errores de almacenamiento.
- `useWeatherApi.ts`: gestiona búsqueda, actualización y errores de Open-Meteo.
- `simulation.ts`: contiene las reglas, las acciones del modelo y la restauración de controles.
- `history.ts`: define variables de gráfica y genera el CSV de telemetría.
- `savedSetup.ts`: serializa y valida configuraciones guardadas con versión de esquema.
- `courtChatContext.ts`: construye la instantánea actual y tipada que acompaña cada pregunta del chat.
- `courtLayout.ts`: calcula las posiciones de los jugadores.
- `climate.ts`: calcula punto de rocío y describe el tiempo.
- `twin.ts`: define los tipos del estado y las acciones.
- `server/index.js`: carga el entorno e inicia el proxy Node que consulta a Groq.
- `server/app.js`: crea las rutas HTTP del proxy, inyectables para pruebas de integración.
- `server/chat.js`: valida el historial y la instantánea de pista, y define el alcance del asistente.

## 9. Arquitectura simplificada

```text
Controles React
      │
      │ acciones
      ▼
twinReducer + estado central
      │
      ├──► escena 3D
      │
      ├──► panel de controles
      │
      └──► telemetría e historial

Open-Meteo ──► useWeatherApi ──► estado exterior
                                      │
                                      ▼
                              cálculo de clima interior

CourtChat ──► POST /api/chat + instantánea actual ──► proxy Node ──► Groq
                                   │
                                   └── clave GROQ_API_KEY solo en el servidor

Controles ──► Guardar/Restaurar ──► localStorage (solo configuración)
Historial en memoria ──► gráficas seleccionables y exportación CSV
```

El gemelo digital no tiene backend de negocio ni base de datos. El estado dinámico y el historial de telemetría permanecen en memoria y se reinician al recargar; la configuración solo se conserva si la persona pulsa Guardar, y se restaura automáticamente desde `localStorage` al volver a abrir la página. El servidor Node sirve únicamente como proxy del chat con Groq.

### Contratos y recorridos de datos externos

- **Chat:** `CourtChat` envía `POST /api/chat` con `{ "messages": [...], "context": { ... } }`. `courtChatContext.ts` prepara una instantánea actual de ocupación, focos, HVAC, telemetría interior simulada y meteorología exterior; no envía el estado entero del gemelo. El servidor valida rangos y enumeraciones, recalcula las potencias y añade los datos al contexto de Groq como JSON, explícitamente no como instrucciones. La respuesta es `200 { "reply": "..." }`. Errores relevantes: `400` entrada/contexto inválido, `413` cuerpo demasiado grande, `429` límite local, `502` fallo del proveedor, `503` falta clave y `504` timeout. La clave vive en `.env` del servidor, no en React.
- **Tiempo:** `useWeatherApi` consulta la API de geocodificación y la API meteorológica de Open-Meteo. Valida las medidas antes de enviarlas al reducer. Si una actualización falla, muestra el error y conserva la observación válida anterior; no convierte el error en una nueva lectura.
- **Escenario:** `ControlPanel` despacha `set-scenario`; `twinReducer` calcula ocupación/luces y React propaga el estado a la escena 3D y la telemetría. Guardar serializa ocupación, focos, HVAC y objetivos; al iniciar, el esquema y los rangos se validan antes de restaurar la configuración al reducer. El botón Restaurar permite volver a la copia guardada durante la misma sesión. No conserva datos meteorológicos, lecturas ni historial.

## 10. Cómo hacer cambios habituales

- Para cambiar una regla de simulación: editar `src/lib/simulation.ts`.
- Para añadir una acción: añadir su tipo en `src/types/twin.ts` y manejarla en `twinReducer`.
- Para añadir una medida visual: ampliar el estado, calcularla en `simulation.ts` y mostrarla en `TelemetryPanel.tsx`.
- Para modificar la pista o sus elementos 3D: editar `src/components/scene/PadelCourt3D.tsx`.
- Para modificar controles: editar `src/components/ui/ControlPanel.tsx`.
- Para cambiar el formato o contenido de los datos del tiempo: editar `src/hooks/useWeatherApi.ts` y `src/lib/climate.ts`.
- Para cambiar colores o distribución: editar `src/index.css`.

## 11. Pruebas

Las pruebas automatizadas se ejecutan con Vitest y cubren:

- Posición de jugadores en individuales y dobles.
- Activación automática de iluminación.
- Detección de pista vacía.
- Atenuación y apagado de luces tras 10 y 20 segundos.
- Historia limitada a los últimos 30 puntos.
- Conservación del origen simulado de las mediciones interiores.
- Escalado de potencia con la intensidad.
- Límites de temperatura y humedad objetivo.
- Potencia y efecto del modo de climatización seco.
- Riesgo de condensación según humedad exterior e interior.
- Serialización, validación y restauración de configuraciones de pista.
- Exportación CSV de las tres variables con escape de valores.
- Contrato HTTP del chat con respuestas simuladas del proveedor, errores de validación, falta de clave y errores HTTP de Groq.
- Conversión de observaciones Open-Meteo, errores HTTP y medidas inválidas.

### Comprobación manual

1. Ejecutar `npm run dev`.
2. Comprobar que se carga la escena 3D.
3. Cambiar de dobles a individuales y después a pista vacía.
4. Comprobar que cambian jugadores, ocupación y potencia.
5. Seleccionar un foco y modificar su intensidad.
6. Activar la climatización y probar los modos automático, frío y seco.
7. Cambiar los objetivos de temperatura y humedad.
8. Buscar una ciudad en el panel meteorológico.
9. Comprobar que los datos exteriores cambian y mantienen su origen de API.
10. Pausar y reanudar la simulación.
11. Guardar una configuración, cambiar el escenario y restaurarla; recargar y confirmar que sigue disponible.
12. Cambiar entre temperatura, humedad y potencia y descargar el CSV.
13. Probar la página a 320 px y comprobar el foco visible, el enlace para saltar al contenido y los nombres accesibles del menú.
14. Desactivar WebGL en el navegador y comprobar que aparece la pista 2D.
15. Ejecutar `npm test` y `npm run build`.

## 12. Limitaciones conocidas

- Los datos interiores no proceden de sensores físicos.
- No hay cuentas ni persistencia del estado dinámico o la telemetría. Solo se conserva en `localStorage` la configuración guardada expresamente.
- Al recargar, se pierden el historial y los cambios no guardados.
- El modelo térmico es educativo y no representa una validación física.
- El clima exterior depende de la conexión a Internet y Open-Meteo.
- La escena 3D requiere WebGL; si no está disponible, se muestra una vista 2D esquemática.
- Las mediciones exteriores pueden aparecer en caché si la API deja de responder.

## 13. Posibles ampliaciones

- Conectar sensores IoT reales.
- Guardar telemetría histórica en almacenamiento local o una base de datos.
- Comparar varias pistas desde un panel general.
- Añadir autenticación y perfiles.
- Simular fallos de sensores o equipos.
- Exportar informes agregados de consumo.

## 14. Asistente IA de la pista

El botón de ayuda abre un chat que responde en español y está orientado a la pista de pádel, el gemelo digital, sus controles y sus datos. El componente visual está en `src/components/ui/CourtChat.tsx`. En cada envío, `App.tsx` construye con `courtChatContext.ts` una instantánea del estado actual; por tanto, el chat recibe las actualizaciones de la simulación y del clima en cada pregunta, no solo al abrirse.

La instantánea incluye ocupación, estado e intensidad de los cuatro focos, su potencia, modo y potencia HVAC, objetivos ambientales, temperatura/humedad/vaho/energía interiores, potencia total y meteorología exterior con ubicación, observación, origen y estado de actualización. El servidor valida tipos, rangos, focos esperados y coherencia de potencias, y solo entonces pasa un objeto reducido a Groq. Los datos interiores y la ocupación son simulados; los meteorológicos se describen como reales únicamente cuando proceden de Open-Meteo. Ante datos obsoletos se instruye al modelo para que lo comunique. El navegador es la fuente de esta instantánea y no equivale a sensores físicos.

Las peticiones se envían a `/api/chat`; el servidor Node en `server/index.js` añade las instrucciones de contexto y llama a Groq usando el modelo `openai/gpt-oss-20b`. Para preguntas sobre el estado o consumo actuales, se instruye explícitamente al asistente a responder con los campos de la instantánea y a aclarar que son valores simulados, no lecturas de sensores físicos.

La clave de Groq se configura solo en el servidor:

1. Revoca cualquier clave que se haya compartido en una conversación y crea una nueva.
2. Copia `.env.example` como `.env`.
3. Añade la clave nueva en `GROQ_API_KEY` dentro de `.env`.
4. Ejecuta `npm run dev`, que inicia Vite y el servidor del chat. Si ya estaba iniciado, reinícialo para que lea la nueva variable.

`.env` está excluido de Git. La clave no se entrega al navegador. El servidor valida los mensajes, limita su longitud y el historial, restringe la frecuencia de peticiones y aplica instrucciones para que el modelo rechace temas ajenos a la pista. En desarrollo, `node --watch` reinicia el servidor cuando cambian sus archivos; tras cambiar el comando de inicio hay que reiniciar una sesión de desarrollo que ya estaba ejecutándose. Esta limitación de tema depende del comportamiento del modelo y no constituye una garantía absoluta. El chat requiere conexión a Internet y una clave de Groq válida; su historial solo dura mientras está abierta la página.

Para producción hay que desplegar también el servidor Node, configurar `GROQ_API_KEY` como variable de entorno del servidor y dirigir las peticiones `/api` a ese servidor. Publicar únicamente la carpeta `dist/` no proporciona el endpoint del chat.

## 15. Decisiones técnicas y alternativas

| Necesidad | Decisión aplicada | Alternativa considerada | Motivo y consecuencia |
|---|---|---|---|
| Interfaz y estado | React + TypeScript + `useReducer` | JavaScript sin framework o un store externo | Los componentes reaccionan a una única fuente de estado y TypeScript ayuda a tipar acciones. A cambio, se añade el coste de framework y compilación; un store externo no era necesario para este tamaño. |
| Escena tridimensional | Three.js con React Three Fiber y Drei | Escena 2D o Three.js imperativo | La escena 3D es el objetivo del proyecto y R3F la integra con React. WebGL y la carga del bundle requieren un navegador compatible y pueden rendir peor en equipos modestos. |
| Controles y presentación | CSS propio, base Tailwind y componentes React | Framework de componentes visuales | El diseño puede adaptarse al HUD de la pista sin añadir otro sistema visual. Hay que mantener los estilos de la aplicación. |
| Simulación | Reducer en memoria, tick cada segundo | Zustand u otro store; guardar cada tick | El estado es pequeño y local a una pista. La página pierde cambios e historial al recargar; no se necesita persistencia para la demostración. |
| Clima exterior | Open-Meteo | Solo datos de referencia simulados | Añade contexto meteorológico sin API key. Requiere Internet, puede fallar y la atribución de datos debe respetar CC BY 4.0. |
| Asistente IA | API Node propia como proxy hacia Groq | Llamar a Groq directamente desde React | El proxy evita exponer `GROQ_API_KEY` al navegador. A cambio, el chat requiere ejecutar y desplegar un servidor y depende de la disponibilidad/cuota del proveedor. |
| Gráfica | Recharts con selector de temperatura, humedad o potencia; CSV para las 30 muestras | SVG propio | Recharts acelera la visualización y añade tamaño al bundle. Se grafica una variable cada vez para mantener unidades legibles; el CSV incluye las tres. |
| Persistencia | Estado e historial volátiles; configuración guardada manualmente en `localStorage` | Persistencia automática o base de datos remota | Se pueden repetir configuraciones en el mismo navegador sin persistir medidas. Una base de datos permitiría compartir pistas e historial, pero requeriría servidor y controles de acceso. |

El proyecto no incorpora una base de datos. El historial de telemetría se limita a las últimas 30 muestras de la sesión y se reinicia al recargar. El chat tampoco se persiste; solo la configuración guardada expresamente queda en el navegador.

## 16. Seguimiento del trabajo y cambios de criterio

El repositorio contiene el código y los documentos actuales, pero no un registro fiable del tiempo invertido en cada hito ni actas de revisiones docentes. Para no atribuir horas o aprobaciones que no constan, se indica explícitamente que faltan esos datos:

| Hito (estimación inicial) | Estado verificable ahora | Evidencia | Horas reales |
|---|---|---|---|
| Idea y alcance (3 h estimadas) | Alcance y criterios documentados en esta memoria; aprobación docente no registrada | Sección «Propuesta y alcance» | No registradas |
| Decisiones y arquitectura (3 h) | Decisiones, datos y recorridos documentados | Secciones 9 y 15 | No registradas |
| Prototipo técnico (4 h) | Escena R3F, navegación y modelo central están implementados | `src/components/scene/PadelCourt3D.tsx`, `src/lib/simulation.ts` | No registradas |
| Desarrollo principal (7 h) | Escenarios, focos, clima simulado, telemetría, Open-Meteo y chat implementados | `src/components/`, `src/hooks/`, `server/` | No registradas |
| Integración y pruebas (4 h) | Suite automatizada, build y pruebas manuales de interfaz ejecutados; resultados en sección 17 | `npm test`, `npm run build`, navegador | No registradas |
| Documentación y presentación (4 h) | Memoria actualizada; exposición oral y revisión docente pendientes de registrar | Este documento y lista de demostración final | No registradas |

**Cambios verificables durante el desarrollo:** se añadió un servidor Node para mantener la clave de Groq fuera del navegador; tras un `404` con el modelo inicial, se cambió al modelo `openai/gpt-oss-20b`; se añadió selección de focos por teclado además de la escena; y se aclaró que la gráfica actual muestra temperatura, no humedad y potencia. Completa las horas y las revisiones con el registro real antes de entregar; no las estimes retrospectivamente como si fueran medidas.

## 17. Matriz de aceptación y resultados de pruebas

La suite automatizada cubre reglas del reducer, formación de jugadores, límites de objetivos, climatización, iluminación automática, vaho y validación de los mensajes del chat. Los resultados reproducibles y las comprobaciones manuales se anotan por separado:

| Criterio / prueba | Pasos | Resultado esperado | Resultado observado |
|---|---|---|---|
| Escena 20 × 10 m | Abrir la aplicación y comprobar la vista 3D y sus cotas | Se representa una pista 3D y se indican 20 m × 10 m | Comprobado en navegador: aparecen la escena y ambas cotas. |
| Ocupación | Elegir pista vacía, individuales y dobles | 0, 2 y 4 jugadores; individuales en lados opuestos y dobles dos por lado | Comprobado en navegador: el indicador cambió 0 → 2 → 4; pruebas automatizadas de posiciones superadas. |
| Selección/control de focos | Enfocar con teclado cada botón de foco, pulsar Enter y cambiar encendido/intensidad | Se selecciona el foco, aparece su inspector y la potencia se recalcula | Comprobado con teclado: `Tab` llegó a Noroeste y `Enter` lo seleccionó, mostrando el inspector. Pruebas de reducer para intensidad superadas. |
| Ahorro de iluminación | Elegir pista vacía y dejar avanzar los ticks | Baja al 20 % a los 10 s y se apaga a los 20 s | Automatizado: prueba de atenuación y apagado superada. |
| Climatización y límites | Activar HVAC, elegir modo seco y modificar objetivos | El modo modifica la evolución; temperatura queda entre 16–28 °C y humedad entre 35–65 % | Automatizado: efecto del modo seco, potencia y límites superados. En navegador: HVAC activo en modo seco mostró 900 W. |
| Histórico, selector y CSV | Alternar variables y descargar las últimas 30 muestras | Temperatura, humedad y potencia total se pueden revisar individualmente; CSV contiene las tres series y encabezados | Automatizado: conversión CSV y escape de valores probados. En navegador: selector de humedad/potencia visible y operable. |
| Guardar/restaurar | Guardar individuales, cambiar a dobles y restaurar; recargar | Se restaura ocupación, focos y configuración HVAC sin sustituir el tiempo actual ni el historial | Automatizado: serialización, validación y reducer. En navegador: guardado/restauración devolvió 2 jugadores y la copia se aplicó automáticamente tras recargar. |
| Meteorología y fallo | Cargar observación, cambiar ubicación y forzar una respuesta HTTP 503 | Se distinguen datos reales/simulados; ante fallo se conserva la observación válida y se indica el estado | Automatizado: mapeo, HTTP fallido y medidas inválidas. En navegador: error 503 mostró `DATO EN CACHÉ` y mantuvo la observación previa. |
| Validación y contexto del chat | Enviar telemetría válida e inválida por HTTP y simular respuesta del proveedor | Solo se envía al proveedor la instantánea actual validada; solicitudes inválidas se rechazan | Pruebas HTTP verifican valores actuales en el contexto de Groq y el rechazo de ocupación inconsistente; sin llamada real a Groq. |
| Móvil y accesibilidad | Abrir a 320 px, navegar con teclado y desactivar WebGL | Sin desbordamiento horizontal; navegación nombrada y acceso a una vista alternativa 2D | En navegador: ancho de documento 320 px; enlaces conservan nombres accesibles; con WebGL desactivado se mostró la vista 2D. No se ejecutó una auditoría con lector de pantalla. |
| Respuesta real de Groq | Enviar una pregunta de pista con clave válida | Se muestra una respuesta dentro del ámbito | Pendiente de prueba de integración con Groq después del cambio de modelo; depende de credenciales, red y cuota. No se guarda la clave ni se presenta esta fila como aprobada. |

Resultados automatizados ejecutados para esta entrega: `npm test` — **26 pruebas superadas en 6 archivos**; `npm run build` — **compilación correcta**; `git diff --check` — sin errores. La compilación muestra el aviso de Vite de que el bundle JavaScript supera 500 kB; no bloquea la build y conviene optimizarlo si el rendimiento lo requiere.

### Comprobación de teclado y lector

1. Recorrer con `Tab` los botones de los escenarios y luego los cuatro botones de foco.
2. Seleccionar un foco con `Enter` o `Espacio`; comprobar su nombre accesible, estado pulsado y el inspector.
3. Cambiar su estado y su intensidad desde el inspector, sin pulsar la escena 3D.
4. Comprobar que los controles de clima y pausa también se alcanzan por teclado.

Los selectores de foco y de gráfica son botones nativos con nombre accesible y `aria-pressed`. El menú mantiene nombres accesibles incluso cuando se ocultan sus etiquetas visuales en pantallas estrechas. La escena ofrece un resumen para tecnologías de asistencia y una vista 2D cuando falla WebGL; los controles esenciales de iluminación y HVAC son HTML y no requieren interacción con el canvas.

## 18. Accesibilidad, recursos y atribuciones

### Accesibilidad

Los escenarios, focos, HVAC, pausa, gráficas, guardado/restauración y chat se pueden operar con controles HTML y tienen etiquetas accesibles. La selección de focos desde el panel permite usarlos sin apuntar al canvas 3D. El enlace «Saltar al gemelo digital» permite omitir la navegación; se respeta `prefers-reduced-motion` y se ha comprobado el layout hasta 320 px sin desbordamiento horizontal. La comprobación con lector de pantalla y una revisión completa de contraste siguen siendo pruebas manuales pendientes.

### Recursos y licencias

| Recurso o dependencia | Procedencia y licencia | Uso / atribución |
|---|---|---|
| Datos meteorológicos Open-Meteo | [Open-Meteo licence](https://open-meteo.com/en/licence), CC BY 4.0 | Datos exteriores. El pie de la aplicación enlaza a Open-Meteo y a la licencia. |
| DM Sans, Manrope, IBM Plex Mono | [Google Fonts](https://fonts.google.com/); fuentes [DM Sans](https://github.com/googlefonts/dm-fonts), [Manrope](https://github.com/tau-OS/manrope-fonts) e [IBM Plex](https://github.com/IBM/plex), SIL Open Font License 1.1 | Cargadas desde Google Fonts en `src/index.css`; requieren conexión para descargar la fuente, con fuentes genéricas como fallback. |
| React, Three.js, React Three Fiber, Drei, Recharts, Vite, Tailwind CSS, Vitest y Concurrently | Licencias MIT indicadas por sus paquetes instalados | Interfaz, escena 3D, gráfica, build y pruebas. |
| Lucide React | Licencia ISC indicada por el paquete | Iconos de la interfaz. |
| Geometría de la pista, jugadores y mobiliario | Construida con primitivas Three.js en el propio proyecto | No se importan modelos 3D, imágenes o sonidos de terceros. |
| API de Groq | [Modelos](https://console.groq.com/docs/models) y [Chat Completions API](https://console.groq.com/docs/api-reference#chat-create) | Proveedor del chat; requiere clave privada del servidor y conexión a Internet. |

No se deben subir `.env`, claves de API ni datos personales. La atribución visible de Open-Meteo está en el pie de la aplicación; la licencia de los datos se enlaza allí.

## 19. Demostración final

1. Explicar el propósito y los cinco criterios del mínimo viable.
2. Mostrar la pista 3D y cambiar los escenarios de ocupación.
3. Seleccionar un foco con el panel y enseñar la potencia y el ahorro automático.
4. Activar HVAC, probar el modo seco y explicar que las medidas interiores son simuladas.
5. Mostrar la etiqueta de Open-Meteo y cómo se comunica un error o dato obsoleto.
6. Explicar el recorrido `control → acción → reducer → escena/telemetría` y `chat → proxy Node → Groq`.
7. Ejecutar `npm test` y `npm run build`; declarar las limitaciones y cualquier prueba externa aún no ejecutada.
