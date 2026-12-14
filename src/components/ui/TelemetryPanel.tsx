import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Cloud,
  CloudRain,
  CloudSun,
  Download,
  Droplets,
  Gauge,
  MapPin,
  Navigation,
  Search,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { describeWeatherCode, getWindDirection } from '../../lib/climate';
import { historyMetrics, historyToCsv, type HistoryMetric } from '../../lib/history';
import type { CourtDigitalTwinState } from '../../types/twin';
import type { WeatherStatus } from '../../hooks/useWeatherApi';
import { DataBadge } from './DataBadge';

interface TelemetryPanelProps {
  state: CourtDigitalTwinState;
  weatherStatus: WeatherStatus;
  weatherError: string | null;
  isSearching: boolean;
  onSearchLocation: (query: string) => Promise<void>;
}

function getWeatherStatusLabel(status: WeatherStatus): string {
  switch (status) {
    case 'ready':
      return 'ACTUALIZADO';
    case 'refreshing':
      return 'ACTUALIZANDO';
    case 'stale':
      return 'DATO EN CACHÉ';
    case 'error':
      return 'SIN CONEXIÓN';
    case 'loading':
      return 'CARGANDO';
  }
}

export function TelemetryPanel({
  state,
  weatherStatus,
  weatherError,
  isSearching,
  onSearchLocation,
}: TelemetryPanelProps) {
  const [locationQuery, setLocationQuery] = useState(state.climate.outdoorWeather.location.name);
  const [historyMetric, setHistoryMetric] = useState<HistoryMetric>('temperature');
  const outdoor = state.climate.outdoorWeather;
  const climate = state.climate;
  const activeMetric = historyMetrics[historyMetric];
  const temperatureDelta = climate.indoorTempC - outdoor.temperatureC;
  const totalPowerWatts = state.lighting.powerWatts + climate.hvacPowerWatts;
  const formattedLocation = [
    outdoor.location.name,
    outdoor.location.region,
    outdoor.location.country,
  ]
    .filter(Boolean)
    .join(', ');

  useEffect(() => {
    setLocationQuery(state.climate.outdoorWeather.location.name);
  }, [state.climate.outdoorWeather.location.name]);

  const submitLocation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSearchLocation(locationQuery);
  };

  const downloadHistory = () => {
    if (state.history.length === 0) return;

    const blob = new Blob([historyToCsv(state.history)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${state.metadata.courtId.toLowerCase()}-telemetria.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <aside className="telemetry-panel">
      <div className="panel-heading">
        <div>
          <div className="eyebrow"><Activity size={13} /> TELEMETRÍA</div>
          <h2>Condiciones de pista</h2>
        </div>
        <span className="panel-heading__live"><span /> EN VIVO</span>
      </div>

      <div className="climate-card">
        <div className="climate-card__top">
          <div className="metric-icon metric-icon--lime"><Thermometer size={17} /></div>
          <DataBadge source="simulated" compact />
        </div>
        <div className="climate-card__value">{climate.indoorTempC.toFixed(1)}<span>°C</span></div>
        <div className="climate-card__label">Temperatura interior estimada</div>
        <div className="metric-track"><span style={{ width: `${Math.min(100, Math.max(0, (climate.indoorTempC / 35) * 100))}%` }} /></div>
        <div className="climate-card__foot">
          <span><Droplets size={12} /> {climate.indoorHumidityPct.toFixed(0)}% · objetivo {climate.targetHumidityPct}%</span>
          <span className="trend trend--up"><ArrowUpRight size={13} /> {temperatureDelta >= 0 ? '+' : ''}{temperatureDelta.toFixed(1)}° ext.</span>
        </div>
      </div>

      <form className="weather-location" onSubmit={submitLocation}>
        <div className="weather-location__heading">
          <span><MapPin size={13} /> Ubicación meteorológica</span>
          <span className={`weather-status weather-status--${weatherStatus}`}>
            <i />
            {getWeatherStatusLabel(weatherStatus)}
          </span>
        </div>
        <div className="weather-location__field">
          <input
            type="search"
            value={locationQuery}
            onChange={(event) => setLocationQuery(event.target.value)}
            placeholder="Buscar ciudad…"
            aria-label="Ciudad para consultar el tiempo exterior"
          />
          <button type="submit" disabled={isSearching} aria-label="Buscar ubicación">
            <Search size={14} />
          </button>
        </div>
        <p className="weather-location__caption">
          {isSearching
            ? 'Buscando ubicación…'
            : `${formattedLocation} · ${
                outdoor.observedAt
                  ? `observado ${outdoor.observedAt.replace('T', ' ')}`
                  : 'referencia simulada'
              }`}
        </p>
        {weatherError && <p className="weather-location__error" role="alert">{weatherError}</p>}
      </form>

      <div className="telemetry-grid">
        <div className="telemetry-tile">
          <div className="telemetry-tile__head">
            <span className="metric-icon metric-icon--blue"><CloudSun size={15} /></span>
            <DataBadge source={outdoor.source} compact />
          </div>
          <div className="telemetry-tile__value">{outdoor.temperatureC.toFixed(1)}°<small>C</small></div>
          <div className="telemetry-tile__label">{describeWeatherCode(outdoor.weatherCode)}</div>
          <div className="telemetry-tile__sub"><Droplets size={11} /> {outdoor.relativeHumidityPct}% humedad</div>
        </div>
        <div className="telemetry-tile">
          <div className="telemetry-tile__head">
            <span className="metric-icon metric-icon--amber"><Gauge size={15} /></span>
            <span className="micro-label">TOTAL ACTUAL</span>
          </div>
          <div className="telemetry-tile__value">{(totalPowerWatts / 1000).toFixed(2)}<small>kW</small></div>
          <div className="telemetry-tile__label">Consumo instantáneo</div>
          <div className="telemetry-tile__sub">
            <Wind size={11} /> Luz {(state.lighting.powerWatts / 1000).toFixed(1)} · HVAC {(climate.hvacPowerWatts / 1000).toFixed(1)} kW
          </div>
        </div>
      </div>

      <div className="weather-details" aria-label="Medidas meteorológicas exteriores">
        <div className="weather-detail">
          <Thermometer size={12} />
          <span>Sensación <strong>{outdoor.apparentTemperatureC.toFixed(1)}°</strong></span>
        </div>
        <div className="weather-detail">
          <Droplets size={12} />
          <span>Punto de rocío <strong>{outdoor.dewPointC.toFixed(1)}°</strong></span>
        </div>
        <div className="weather-detail">
          <Navigation size={12} />
          <span>Viento <strong>{outdoor.windSpeedKmh.toFixed(0)} km/h {getWindDirection(outdoor.windDirectionDeg)}</strong></span>
        </div>
        <div className="weather-detail">
          <CloudRain size={12} />
          <span>Lluvia <strong>{outdoor.precipitationMm.toFixed(1)} mm</strong></span>
        </div>
        <div className="weather-detail">
          <Cloud size={12} />
          <span>Nubosidad <strong>{outdoor.cloudCoverPct}%</strong></span>
        </div>
        <div className="weather-detail">
          <Gauge size={12} />
          <span>Presión <strong>{outdoor.pressureHpa.toFixed(0)} hPa</strong></span>
        </div>
      </div>

      <section className="chart-card" aria-label={activeMetric.title}>
        <div className="chart-card__heading">
          <div>
            <h3>Ambiente interior</h3>
            <p>Últimas 30 muestras · modelo estimado</p>
          </div>
          <button
            className="chart-download"
            type="button"
            onClick={downloadHistory}
            disabled={state.history.length === 0}
            aria-label="Descargar historial completo en CSV"
            title="Descargar historial completo en CSV"
          >
            <Download size={13} />
          </button>
        </div>
        <div className="chart-controls" role="group" aria-label="Variable del gráfico">
          {(Object.keys(historyMetrics) as HistoryMetric[]).map((metric) => (
            <button
              key={metric}
              type="button"
              className={`chart-metric${historyMetric === metric ? ' chart-metric--active' : ''}`}
              aria-pressed={historyMetric === metric}
              onClick={() => setHistoryMetric(metric)}
            >
              {historyMetrics[metric].shortLabel}
            </button>
          ))}
        </div>
        <div className="chart-wrap">
          {state.history.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={state.history} margin={{ top: 8, right: 4, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="historyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={activeMetric.color} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={activeMetric.color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#344139" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="time" tick={{ fill: '#78857b', fontSize: 9 }} tickLine={false} axisLine={false} minTickGap={20} />
                <YAxis
                  width={34}
                  domain={['dataMin - 1', 'dataMax + 1']}
                  tick={{ fill: '#78857b', fontSize: 9 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => `${Number(value.toFixed(1))}${activeMetric.unit}`}
                />
                <Tooltip
                  contentStyle={{ background: '#202a23', border: '1px solid #39483e', borderRadius: 8, color: '#edf2e8', fontSize: 11 }}
                  labelStyle={{ color: '#aab4a9' }}
                  formatter={(value: number) => [`${value.toFixed(1)} ${activeMetric.unit}`, activeMetric.label]}
                />
                <Area
                  type="monotone"
                  dataKey={historyMetric}
                  stroke={activeMetric.color}
                  strokeWidth={2}
                  fill="url(#historyFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="chart-empty" role="status">Esperando la primera muestra de telemetría…</p>
          )}
        </div>
        <div className="chart-card__foot">
          <span><span className="chart-legend__dot" style={{ background: activeMetric.color }} /> {activeMetric.label} simulada · {activeMetric.unit}</span>
          <span>{state.history.length.toString().padStart(2, '0')} muestras</span>
        </div>
      </section>

      <div className={`fog-status ${climate.glassFogLevel > 0.65 ? 'fog-status--high' : ''}`}>
        <div className="fog-status__icon"><Droplets size={15} /></div>
        <div className="fog-status__copy">
          <strong>Condensación en vidrio</strong>
          <span>
            {climate.glassFogLevel > 0.65
              ? 'Atención · visibilidad reducida'
              : climate.glassFogLevel > 0.08
                ? 'Vaho detectado en cristales'
                : 'Cristales despejados'}
          </span>
        </div>
        <div className="fog-meter" aria-label={`Vaho ${Math.round(climate.glassFogLevel * 100)} por ciento`}>
          <span style={{ width: `${Math.round(climate.glassFogLevel * 100)}%` }} />
        </div>
        <span className="fog-value">{Math.round(climate.glassFogLevel * 100)}%</span>
      </div>
      <div className="telemetry-note"><ArrowDownRight size={12} /> El interior se estima con un modelo térmico; no hay sensores físicos conectados.</div>
    </aside>
  );
}
