import { ArrowUpRight, CirclePause, CirclePlay, Lightbulb, Power, RotateCcw, Save, Snowflake, Users, Zap } from 'lucide-react';
import type { Dispatch } from 'react';
import type { CourtDigitalTwinState, HvacMode, ScenarioId, TwinAction } from '../../types/twin';

interface ControlPanelProps {
  state: CourtDigitalTwinState;
  dispatch: Dispatch<TwinAction>;
  hasSavedSetup: boolean;
  setupNotice: { kind: 'success' | 'error'; message: string } | null;
  onSaveSetup: () => void;
  onRestoreSetup: () => void;
}

const scenarios: { id: ScenarioId; label: string; players: string }[] = [
  { id: 'empty', label: 'Pista vacía', players: '0 jugadores' },
  { id: 'singles', label: 'Individuales', players: '2 jugadores' },
  { id: 'doubles', label: 'Dobles', players: '4 jugadores' },
];

const hvacModes: { id: HvacMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'cool', label: 'Frío' },
  { id: 'dry', label: 'Seco' },
];

export function ControlPanel({
  state,
  dispatch,
  hasSavedSetup,
  setupNotice,
  onSaveSetup,
  onRestoreSetup,
}: ControlPanelProps) {
  const selectedLight = state.lighting.zones.find((zone) => zone.id === state.selectedElement);
  const activeScenario =
    state.occupancy.playersCount === 0
      ? 'empty'
      : state.occupancy.playersCount === 2
        ? 'singles'
        : state.occupancy.playersCount === 4
          ? 'doubles'
          : null;

  return (
    <section className="control-panel">
      <div className="control-panel__intro">
        <div className="eyebrow"><Zap size={13} /> ESCENARIOS</div>
        <h2>Control de pista</h2>
        <p>Modifica la ocupación y observa la respuesta del gemelo digital.</p>
      </div>

      <div className="scenario-control" role="group" aria-label="Escenarios de ocupación">
        {scenarios.map((scenario, index) => (
          <button
            className={`scenario-button${activeScenario === scenario.id ? ' scenario-button--active' : ''}`}
            key={scenario.id}
            onClick={() => dispatch({ type: 'set-scenario', scenario: scenario.id })}
          >
            <span className="scenario-button__icon"><Users size={15} /></span>
            <span className="scenario-button__copy">
              <strong>{scenario.label}</strong>
              <small>{scenario.players}</small>
            </span>
            {activeScenario === scenario.id && <span className="scenario-button__number">0{index + 1}</span>}
          </button>
        ))}
      </div>

      <div className="light-selector" role="group" aria-label="Seleccionar foco para controlarlo">
        {state.lighting.zones.map((zone) => {
          const isSelected = state.selectedElement === zone.id;
          return (
            <button
              className={`light-selector__button${isSelected ? ' light-selector__button--active' : ''}`}
              key={zone.id}
              type="button"
              aria-label={`Seleccionar foco ${zone.label}, ${zone.on ? 'encendido' : 'apagado'}`}
              aria-pressed={isSelected}
              onClick={() => dispatch({ type: 'select-element', element: zone.id })}
            >
              <span>{zone.label}</span>
              <small>{zone.on ? 'Encendido' : 'Apagado'}</small>
            </button>
          );
        })}
      </div>

      {selectedLight && (
        <div className="light-inspector">
          <div className="light-inspector__title">
            <span className="metric-icon metric-icon--amber"><Lightbulb size={15} /></span>
            <span><strong>Foco {selectedLight.label}</strong><small>{selectedLight.id} · 400 W nominales</small></span>
          </div>
          <button
            className={`light-power-button${selectedLight.on ? ' light-power-button--on' : ''}`}
            onClick={() => dispatch({ type: 'toggle-light', lightId: selectedLight.id })}
            aria-label={selectedLight.on ? 'Apagar foco seleccionado' : 'Encender foco seleccionado'}
            aria-pressed={selectedLight.on}
          >
            <Power size={14} />
          </button>
          <label className="light-intensity">
            <span>Intensidad <strong>{selectedLight.on ? selectedLight.intensity : 0}%</strong></span>
            <input
              type="range"
              min="0"
              max="100"
              step="10"
              value={selectedLight.on ? selectedLight.intensity : 0}
              onChange={(event) =>
                dispatch({
                  type: 'set-light-intensity',
                  lightId: selectedLight.id,
                  intensity: Number(event.target.value),
                })
              }
              aria-label={`Intensidad del foco ${selectedLight.label}`}
            />
          </label>
        </div>
      )}

      <div className="control-divider" />

      <button
        className={`system-control${state.climate.hvacActive ? ' system-control--active' : ''}`}
        onClick={() => dispatch({ type: 'toggle-hvac' })}
        aria-pressed={state.climate.hvacActive}
      >
        <span className="system-control__icon system-control__icon--climate"><Snowflake size={17} /></span>
        <span className="system-control__copy">
          <strong>Climatización</strong>
          <small>
            {state.climate.hvacActive
              ? `${hvacModes.find(({ id }) => id === state.climate.hvacMode)?.label} · ${state.climate.hvacPowerWatts} W`
              : 'Sistema en espera'}
          </small>
        </span>
        <span className={`switch${state.climate.hvacActive ? ' switch--on' : ''}`}><span /></span>
      </button>
      <div className={`hvac-settings${state.climate.hvacActive ? ' hvac-settings--active' : ''}`}>
        <div className="hvac-mode-control" role="group" aria-label="Modo de climatización">
          {hvacModes.map((mode) => (
            <button
              key={mode.id}
              className={`hvac-mode-button${state.climate.hvacMode === mode.id ? ' hvac-mode-button--active' : ''}`}
              onClick={() => dispatch({ type: 'set-hvac-mode', mode: mode.id })}
              aria-pressed={state.climate.hvacMode === mode.id}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <label className="hvac-target">
          <span>Temperatura objetivo <strong>{state.climate.targetTempC.toFixed(1)} °C</strong></span>
          <input
            type="range"
            min="16"
            max="28"
            step="0.5"
            value={state.climate.targetTempC}
            onChange={(event) =>
              dispatch({ type: 'set-target-temperature', temperature: Number(event.target.value) })
            }
            aria-label="Temperatura objetivo del sistema"
          />
        </label>
        <label className="hvac-target">
          <span>Humedad objetivo <strong>{state.climate.targetHumidityPct}%</strong></span>
          <input
            type="range"
            min="35"
            max="65"
            step="1"
            value={state.climate.targetHumidityPct}
            onChange={(event) =>
              dispatch({ type: 'set-target-humidity', humidity: Number(event.target.value) })
            }
            aria-label="Humedad objetivo del sistema"
          />
        </label>
      </div>
      <button
        className={`system-control${state.metadata.autoEnergySaving ? ' system-control--active' : ''}`}
        onClick={() => dispatch({ type: 'toggle-energy-saving' })}
        aria-pressed={state.metadata.autoEnergySaving}
      >
        <span className="system-control__icon system-control__icon--energy"><Lightbulb size={17} /></span>
        <span className="system-control__copy">
          <strong>Ahorro automático</strong>
          <small>{state.metadata.autoEnergySaving ? 'Presencia → iluminación' : 'Control manual'}</small>
        </span>
        <span className={`switch${state.metadata.autoEnergySaving ? ' switch--on' : ''}`}><span /></span>
      </button>

      <div className="setup-actions" role="group" aria-label="Guardar configuración de pista">
        <button type="button" className="setup-action" onClick={onSaveSetup}>
          <Save size={13} /> Guardar
        </button>
        <button
          type="button"
          className="setup-action"
          onClick={onRestoreSetup}
          disabled={!hasSavedSetup}
        >
          <RotateCcw size={13} /> Restaurar
        </button>
      </div>
      {setupNotice && (
        <p
          className={`setup-notice setup-notice--${setupNotice.kind}`}
          role={setupNotice.kind === 'error' ? 'alert' : 'status'}
        >
          {setupNotice.message}
        </p>
      )}

      <div className="control-panel__bottom">
        <div className="occupancy-indicator">
          <span className={`occupancy-indicator__pulse${state.occupancy.playersCount ? ' occupancy-indicator__pulse--on' : ''}`} />
          <span><strong>{state.occupancy.playersCount}</strong> / 4 en pista</span>
        </div>
        <button
          className="pause-button"
          onClick={() => dispatch({ type: 'toggle-pause' })}
          aria-label={state.metadata.paused ? 'Reanudar simulación' : 'Pausar simulación'}
        >
          {state.metadata.paused ? <CirclePlay size={16} /> : <CirclePause size={16} />}
          {state.metadata.paused ? 'Reanudar' : 'Pausar'}
        </button>
      </div>
      <div className="panel-footnote"><ArrowUpRight size={12} /> Los escenarios alimentan una única fuente de estado.</div>
    </section>
  );
}
