# 🎾 Gemelo Digital 3D: Pista de Pádel Inteligente (Indoor)

> **Documento de Diseño Técnico, Arquitectura y Guía de Implementación**  
> **Tiempo estimado de desarrollo:** 25 horas  
> **Enfoque:** Visualización 3D interactiva en navegador con simulación física básica e integración meteorológica híbrida.

---

## 1. Descripción del Proyecto

Este proyecto consiste en el desarrollo de un **Gemelo Digital interactivo en 3D** de una pista de pádel cubierta (*indoor*). La aplicación permite visualizar el estado operativo y ambiental de la instalación en tiempo real, interactuar con sus componentes físicos (focos LED, climatización/extractores y ocupación de pista) y observar cómo las variables se relacionan entre sí de forma coherente.

La propuesta, las funcionalidades del mínimo viable, los criterios de aceptación, las decisiones, la arquitectura, las pruebas y el seguimiento se detallan en la [memoria de evaluación](./DOCUMENTACION.md).

### Objetivos principales
*   Representar espacialmente en 3D una pista de pádel reglamentaria ($20\text{ m} \times 10\text{ m}$) con sus elementos clave.
*   Vincular una única fuente de datos (*Single Source of Truth*) con la escena 3D para garantizar coherencia total entre estado lógico y representación visual.
*   Simular relaciones físicas comprensibles (ocupación $\rightarrow$ calor/humedad $\rightarrow$ condensación en cristales $\rightarrow$ climatización).
*   Diferenciar explícitamente qué datos son **simulados** y qué datos proceden de fuentes **reales** (API meteorológica externa).

---

## 2. Tecnologías utilizadas

La aplicación implementa un stack web basado en componentes reactivos y geometría generada en código. Las alternativas consideradas y sus consecuencias están documentadas en la [memoria](./DOCUMENTACION.md#15-decisiones-técnicas-y-alternativas).

| Capa | Tecnología | Justificación |
| :--- | :--- | :--- |
| **Framework UI** | **React 18+ & TypeScript** | Tipado estricto para los modelos de sensores y gestión limpia del estado reactivo. |
| **Motor 3D** | **Three.js + React Three Fiber (R3F)** | Permite construir la escena 3D de forma declarativa con componentes React. |
| **Helpers 3D** | **@react-three/drei** | Cámara orbital (`OrbitControls`), textos 3D, sombras suaves e iluminación lista para usar. |
| **Estilos y Panel** | **Tailwind CSS + Lucide Icons** | Desarrollo rápido del HUD (panel lateral de control y telemetría) superpuesto al canvas 3D. |
| **Gráficos (Historial)** | **Recharts** | Gráficas seleccionables para temperatura, humedad y potencia total, con descarga del historial en CSV. |
| **Datos Externos** | **API Open-Meteo** | Sin API Key; aporta las condiciones meteorológicas exteriores de la ubicación y requiere conexión a Internet. |

---

## 3. Arquitectura y Modelo de Datos

La coherencia del gemelo digital depende de que la escena 3D **no almacene su propio estado**, sino que renderice exclusivamente lo que dicta el estado global de la aplicación.

### Estructura del Estado del Gemelo (`CourtDigitalTwinState`)

```json
{
  "metadata": {
    "courtId": "PISTA-01-INDOOR",
    "timestamp": "2026-12-03T17:30:00Z",
    "simulationMode": true,
    "autoEnergySaving": true
  },
  "occupancy": {
    "playersCount": 4,
    "status": "IN_MATCH",
    "source": "SIMULATED_PIR_CAMERA"
  },
  "lighting": {
    "zones": [
      { "id": "FOCO_NO", "on": true, "intensity": 100 },
      { "id": "FOCO_NE", "on": true, "intensity": 100 },
      { "id": "FOCO_SO", "on": true, "intensity": 100 },
      { "id": "FOCO_SE", "on": true, "intensity": 100 }
    ],
    "powerWatts": 1600,
    "source": "SIMULATED_RELAY"
  },
  "climate": {
    "indoorTempC": 22.4,
    "indoorHumidityPct": 68,
    "outdoorWeather": {
      "temperatureC": 14.0,
      "relativeHumidityPct": 58,
      "apparentTemperatureC": 14.0,
      "dewPointC": 5.5,
      "precipitationMm": 0.0,
      "windSpeedKmh": 7,
      "windDirectionDeg": 0,
      "cloudCoverPct": 20,
      "pressureHpa": 1013,
      "weatherCode": 1,
      "location": {
        "name": "Madrid",
        "region": "Comunidad de Madrid",
        "country": "España",
        "latitude": 40.4168,
        "longitude": -3.7038,
        "timezone": "Europe/Madrid"
      },
      "observedAt": null,
      "source": "simulated"
    },
    "indoorSource": "SIMULATED_THERMO_HYGROMETER",
    "hvacActive": false,
    "hvacMode": "auto",
    "hvacPowerWatts": 0,
    "targetTempC": 20.0,
    "targetHumidityPct": 55,
    "glassFogLevel": 0.45,
    "energyKwh": 0.42
  }
}
```

---

## 4. Diseño de la Escena 3D y Elementos Interactivos

La escena se construye con **geometrías primitivas** (`BoxGeometry`, `PlaneGeometry`, `CylinderGeometry`) a escala real ($1\text{ unidad} = 1\text{ metro}$):

1.  **Superficie de juego ($20 \times 10\text{ m}$):** Plano azul o verde con las líneas reglamentarias dibujadas mediante planos delgados blancos o textura canvas.
2.  **Cerramiento (Cristales y Malla):** Paredes perimetrales de $3\text{ m}$ a $4\text{ m}$ de altura usando materiales semitransparentes (`meshPhysicalMaterial`) para simular el vidrio templado y permitir modificar su opacidad/rugosidad cuando haya vaho.
3.  **Red central:** Plano con textura de rejilla en $z = 0$ de altura $0.88\text{ m}$ en el centro.
4.  **Torres de iluminación (4 esquinas):** Postes con cabezales seleccionables mediante clic (`onClick`). Cada foco emite una `SpotLight` apuntando al centro de la pista.
5.  **Jugadores (Presencia):** 0, 2 o 4 cápsulas/siluetas estilizadas posicionadas en los cuadrantes de juego cuando la pista está ocupada.
6.  **Unidad de Climatización / Extractor:** Módulo ubicado en una pared lateral seleccionable para abrir sus controles.

### Mapeo Visual $\leftrightarrow$ Datos (Reglas de Coherencia)

*   **Focos LED:** Si `on === false`, la luz 3D se apaga y el material emisivo del foco pasa a gris oscuro. Si `intensity` baja al 30%, la intensidad de `SpotLight` y el consumo en vatios disminuyen proporcionalmente.
*   **Presencia y Automatización:** Al añadir jugadores (`playersCount > 0`) con `autoEnergySaving: true`, los focos se encienden automáticamente al 100%. Si se vacía la pista, tras 10 segundos de simulación bajan al 20% (modo cortesía) y luego se apagan.
*   **Dinámica Térmica y Vaho (Simulación Física):**
    *   Cada jugador activo aporta calor y humedad por tick de simulación ($\Delta T > 0$, $\Delta H > 0$).
    *   El modelo estima la temperatura superficial del vidrio a partir de la diferencia térmica interior-exterior y el viento. La condensación aumenta cuando el punto de rocío interior supera esa temperatura; el `glassFogLevel` resultante modifica visualmente los cristales.
    *   La climatización ofrece modos automático, frío y seco, con objetivos de temperatura y humedad. Usa temperatura, humedad y viento exteriores para estimar la evolución interior; el modo seco reduce más la humedad y el vaho.

---

## 5. Transparencia de Datos: Realidad vs. Simulación

*(Sección obligatoria para la memoria y defensa del proyecto)*

Para cumplir con los principios de rigor en gemelos digitales, la interfaz mostrará siempre una insignia visible indicando el origen de cada dato:

*   **¿Qué representa la realidad?**
    *   Las dimensiones reglamentarias de la pista ($20 \times 10\text{ m}$), la distribución de los 4 puntos de luz y el comportamiento físico cualitativo (inercia térmica, condensación en vidrio por humedad y consumo eléctrico nominal de luminarias LED deportivas de $400\text{ W}$ por foco).
    *   Las condiciones meteorológicas exteriores —temperatura, humedad, sensación térmica, punto de rocío, precipitación, viento, nubosidad, presión y código meteorológico— obtenidas mediante consulta HTTP a **Open-Meteo** para la ubicación seleccionada. La interfaz incluye la hora de observación y distingue los datos reales de la referencia inicial simulada.
*   **¿Qué es simulado?**
    *   **Sensores de presencia (conteo de jugadores):** Simulados mediante los controles manuales de escenario ("Pista vacía", "Partido individuales", "Partido dobles").
    *   **Mediciones interiores (temperatura, humedad, potencia, consumo y vaho):** Calculadas mediante el bucle de simulación temporal (`tick` cada 1 segundo), no proceden de hardware IoT físico instalado en una pista real. Si falla una actualización meteorológica se conserva la última observación válida y se marca como desactualizada; no se presenta como una lectura nueva.

---

## 6. Plan de Trabajo (25 Horas)

Este es el reparto inicial estimado, no un registro de horas realizadas. El estado verificable de cada hito y las horas reales registradas se anotan en la [memoria de evaluación](./DOCUMENTACION.md#16-seguimiento-del-trabajo-y-cambios-de-criterio).

### Fase 1: Configuración y Escena 3D Base (6 horas)
*   **H1–H2:** Inicializar proyecto con Vite + React + TypeScript + Tailwind + `@react-three/fiber` y `@react-three/drei`.
*   **H3–H6:** Modelar con primitivas la pista ($20 \times 10\text{ m}$), líneas, red, cristales perimetrales, 4 postes con focos y configurar `OrbitControls` con límites de cámara para no atravesar el suelo.

### Fase 2: Estado Centralizado e Interactividad 3D (6 horas)
*   **H7–H9:** Crear el estado global de la pista (`useReducer` o Zustand) y conectar cada foco, cristal y jugador al estado.
*   **H10–H12:** Implementar selección por clic (`onClick` y efecto `hover`) sobre los focos, la pista y el módulo de clima para resaltar el elemento seleccionado y mostrar su ficha en el panel lateral.

### Fase 3: Motor de Simulación y Reglas de Coherencia (6 horas)
*   **H13–H15:** Programar el bucle de simulación (`setInterval`) que actualiza temperatura interior, humedad, nivel de vaho en los cristales y consumo acumulado en kWh según ocupación y climatización.
*   **H16–H18:** Implementar el modo de ahorro energético automático (vinculación presencia $\rightarrow$ iluminación) y los botones de escenarios rápidos.

### Fase 4: Ampliaciones y Documentación Final (7 horas)
*   **H19–H21:** Añadir historial de las últimas 30 medidas, selector de gráfica para temperatura/humedad/potencia y descarga CSV.
*   **H22–H23:** Conectar variables meteorológicas exteriores y geocodificación de ubicaciones mediante **Open-Meteo API**, con referencia inicial simulada y conservación explícita de la última observación válida ante fallos.
*   **H24–H25:** Pulido visual (etiquetas claras de `SIMULADO` vs `REAL`), pruebas de coherencia y redacción de la memoria final.

---

## 7. Estructura del proyecto

El árbol real de carpetas y la responsabilidad de cada parte están en la sección 8 de la [memoria de evaluación](./DOCUMENTACION.md#8-estructura-real-del-proyecto).

---

## 8. Primera implementación: puesta en marcha

La aplicación de esta primera iteración está en este directorio. Requiere Node.js 20.19+ o 22.12+; `.nvmrc` propone Node 22.12.0. Las dependencias se instalan localmente en `node_modules` y quedan fijadas en `package-lock.json`.

```bash
nvm use
npm install
npm run dev
```

Para validar la simulación y compilar la aplicación:

```bash
npm test
npm run build
```

Ya están implementados el modelo 3D interactivo a escala, los escenarios de ocupación, el control de iluminación y climatización, la simulación por segundo, el historial de telemetría y la consulta de Open-Meteo. El gráfico permite alternar temperatura, humedad y potencia total y descargar las muestras en CSV. Al pulsar Guardar se conserva la configuración en el almacenamiento local del navegador y se restaura automáticamente al volver a abrir la página; la telemetría sigue siendo temporal y se reinicia al recargar. Si WebGL no está disponible, se muestra una vista 2D con la ocupación y las luces. La escena 3D incluye césped por franjas, líneas reglamentarias, cristales con vaho, estructura de malla y red transversal detallada. En individuales, los jugadores aparecen en mitades opuestas y en diagonal.

### Asistente de la pista (Groq)

El botón de ayuda de la esquina superior derecha abre un chat enfocado en esta pista de pádel, el gemelo digital y sus controles. El servidor aplica instrucciones para rechazar preguntas ajenas a ese ámbito. Como con cualquier modelo de lenguaje, esta restricción se basa en instrucciones al modelo y no es una garantía matemática.

En cada pregunta el navegador envía una instantánea actual de ocupación, focos, climatización, medidas interiores simuladas, potencia y meteorología exterior. El servidor valida y reduce los datos antes de añadirlos al contexto de Groq; los valores interiores no proceden de sensores físicos y el clima exterior se marca según su origen y estado de actualización.

La clave de Groq debe permanecer en el servidor, nunca en el código del navegador. Copia el ejemplo de configuración y añade una **clave nueva**:

```bash
cp .env.example .env
```

Edita `.env` y sustituye el valor de `GROQ_API_KEY` por la clave nueva. No publiques ni compartas ese archivo. `.env` está excluido de Git; `.env.example` no contiene credenciales. Si una clave se ha pegado en una conversación, revócala desde Groq, genera otra y reinicia `npm run dev` después de configurarla.

`npm run dev` inicia Vite y el servidor Node local en paralelo; Node vigila los archivos del servidor y lo reinicia cuando cambian. Si ya tenías una sesión de desarrollo abierta antes de activar la recarga, detén y vuelve a ejecutar `npm run dev` una vez. Vite reenvía `/api/chat` al servidor, que incorpora las instrucciones de alcance, limita el tamaño del historial y las peticiones y llama a Groq con el modelo `openai/gpt-oss-20b`. La conversación no se guarda al cerrar o recargar la página. Para despliegues de producción también se necesita alojar el servidor Node y enrutar `/api` hacia él; no basta con publicar el contenido estático de `dist/`.

### Despliegue en Render desde GitHub

El repositorio incluye [`render.yaml`](./render.yaml) para desplegar la aplicación completa como un único servicio web: Render compila el frontend y el servidor Node sirve tanto la web como la API. GitHub Pages por sí solo no puede ejecutar el backend ni proteger la clave de Groq.

1. Sube el repositorio a GitHub.
2. En Render, crea un **Blueprint** y conecta este repositorio. Render detectará `render.yaml` y propondrá el servicio.
3. Antes de desplegar, introduce una clave Groq nueva en la variable secreta `GROQ_API_KEY` del servicio. No la añadas a Git ni a `render.yaml`.
4. Crea el servicio. Render instalará dependencias, ejecutará el build y publicará la URL; las siguientes actualizaciones de la rama conectada se desplegarán automáticamente.
5. Comprueba que `https://<tu-servicio>.onrender.com/api/health` responde con `ok: true`. Para que el chat también esté configurado debe indicar `configured: true`.

### Clima y climatización

El panel meteorológico permite buscar la ciudad del club y consulta Open-Meteo cada diez minutos. Muestra temperatura, humedad, sensación térmica, punto de rocío, precipitación, viento, nubosidad, presión, descripción del tiempo, ubicación y hora de observación. Los datos exteriores se identifican como reales o como referencia simulada; ante un error se conserva la última observación válida y se indica que puede estar desactualizada.

La climatización permite elegir modo automático, frío o seco y ajustar los objetivos de temperatura y humedad. El modelo usa el clima exterior, la ocupación y la iluminación para estimar la evolución interior y el riesgo de condensación en los cristales. Las temperaturas y humedades interiores, potencia HVAC, consumo y nivel de vaho son resultados simulados, no mediciones de sensores instalados. La consulta meteorológica inicial usa Madrid como referencia hasta que se busque la ubicación real del club.