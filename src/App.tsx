import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, CalendarDays, ChevronDown, CircleHelp, LayoutDashboard, Radio, ShieldCheck, Volleyball } from 'lucide-react';
import { PadelCourt3D } from './components/scene/PadelCourt3D';
import { ControlPanel } from './components/ui/ControlPanel';
import { CourtChat } from './components/ui/CourtChat';
import { TelemetryPanel } from './components/ui/TelemetryPanel';
import { useSavedSetup } from './hooks/useSavedSetup';
import { useTwinSimulation } from './hooks/useTwinSimulation';
import { useWeatherApi } from './hooks/useWeatherApi';
import { createCourtChatContext } from './lib/courtChatContext';

function App() {
  const { state, dispatch } = useTwinSimulation();
  const savedSetup = useSavedSetup(state, dispatch);
  const weather = useWeatherApi(dispatch);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const currentTime = new Date(state.metadata.timestamp);
  const chatContext = createCourtChatContext(state, weather.status);

  useEffect(() => {
    document.title = `Cancha — ${state.metadata.courtId}`;
  }, [state.metadata.courtId]);

  return (
    <main className="app-shell">
      <a className="skip-link" href="#court">Saltar al gemelo digital</a>
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Cancha, inicio">
          <span className="brand__mark"><Volleyball size={21} strokeWidth={1.7} /></span>
          <span className="brand__word">cancha<span>.</span></span>
        </a>
        <div className="sidebar__section-label">ESPACIO DE TRABAJO</div>
        <nav className="side-nav" aria-label="Navegación principal">
          <a className="side-nav__item side-nav__item--active" href="#overview" aria-label="Resumen">
            <LayoutDashboard size={17} /><span>Resumen</span><span className="side-nav__active-indicator" />
          </a>
          <a className="side-nav__item" href="#court" aria-label="Gemelo digital">
            <Activity size={17} /><span>Gemelo digital</span>
          </a>
          <a className="side-nav__item" href="#controls" aria-label="Escenarios">
            <CalendarDays size={17} /><span>Escenarios</span>
          </a>
          <a className="side-nav__item" href="#telemetry" aria-label="Telemetría">
            <Radio size={17} /><span>Telemetría</span>
          </a>
        </nav>

        <div className="sidebar__spacer" />
        <div className="sidebar-status">
          <div className="sidebar-status__top"><span className="sidebar-status__dot" /> SISTEMA OPERATIVO</div>
          <div className="sidebar-status__text">Todos los sensores virtuales responden.</div>
          <div className="sidebar-status__bar"><span /></div>
          <div className="sidebar-status__foot"><span>Uptime de simulación</span><strong>100%</strong></div>
        </div>
      </aside>

      <div className="main-content" id="overview">
        <header className="topbar">
          <div className="breadcrumb"><span>Instalaciones</span><span className="breadcrumb__slash">/</span><strong>Pista 01</strong><ChevronDown size={13} /></div>
          <div className="topbar__right">
            <span className="topbar__status"><span /> Gemelo sincronizado</span>
            <span className="topbar__divider" />
            <span className="topbar__date">{currentTime.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short' })}</span>
            <button
              className="icon-button"
              aria-label="Abrir asistente de la pista"
              aria-haspopup="dialog"
              aria-expanded={isChatOpen}
              onClick={() => setIsChatOpen(true)}
            >
              <CircleHelp size={17} />
            </button>
          </div>
        </header>

        <div className="dashboard">
          <section className="page-heading">
            <div className="page-heading__copy">
              <div className="eyebrow"><span className="eyebrow__line" /> CENTRO DE CONTROL <span className="eyebrow__muted">/ 01</span></div>
              <h1>Tu pista,<br /><em>en otra dimensión.</em></h1>
              <p>Un reflejo vivo del juego, el ambiente y la energía de tu instalación.</p>
            </div>
            <div className="page-heading__meta">
              <span className="court-id"><ShieldCheck size={14} /> {state.metadata.courtId}</span>
              <span className="page-heading__timestamp">ACTUALIZADO {currentTime.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            </div>
          </section>

          <section className="dashboard-grid">
            <div className="main-column">
              <div id="court" tabIndex={-1}>
                <PadelCourt3D state={state} dispatch={dispatch} />
              </div>
              <div id="controls">
                <ControlPanel
                  state={state}
                  dispatch={dispatch}
                  hasSavedSetup={savedSetup.hasSavedSetup}
                  setupNotice={savedSetup.notice}
                  onSaveSetup={savedSetup.saveSetup}
                  onRestoreSetup={savedSetup.restoreSetup}
                />
              </div>
            </div>
            <div id="telemetry">
              <TelemetryPanel
                state={state}
                weatherStatus={weather.status}
                weatherError={weather.error}
                isSearching={weather.isSearching}
                onSearchLocation={weather.searchLocation}
              />
            </div>
          </section>

          <footer className="app-footer">
            <span><span className="footer-dot" /> MODELO DE SIMULACIÓN ACTIVO</span>
            <span>GEOMETRÍA REGLAMENTARIA <b>20 × 10 M</b></span>
            <a href="https://open-meteo.com/en/licence" target="_blank" rel="noreferrer">DATOS CLIMÁTICOS: OPEN-METEO · CC BY 4.0 <ArrowUpRight size={11} /></a>
          </footer>
        </div>
      </div>
      <CourtChat
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        context={chatContext}
      />
    </main>
  );
}

export default App;
