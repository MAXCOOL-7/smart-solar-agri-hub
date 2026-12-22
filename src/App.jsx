import { HashRouter, Navigate, Outlet, Route, Routes, NavLink, Link, useLocation } from 'react-router-dom'
import { FarmProvider, useFarm } from './core/FarmContext'
import { MODULES } from './modules/registry'
import Landing from './landing/Landing'
import { FARM } from './data/seed'
import { fmt } from './components/ui'

// HashRouter keeps routes working when the app is served from a sub-path (e.g. fulmina.re/site/<name>).
export default function App() {
  return (
    <FarmProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/app" element={<Shell />}>
            {MODULES.map((m) => (
              <Route key={m.id} index={m.slug === ''} path={m.slug || undefined} element={<m.component />} />
            ))}
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </FarmProvider>
  )
}

function Shell() {
  const { pathname } = useLocation()
  const current = MODULES.find((m) => (m.slug ? pathname.endsWith(`/${m.slug}`) : pathname === '/app' || pathname === '/app/')) || MODULES[0]
  const { sim, dispatch, playing, speed } = useFarm()
  const clock = `${String(Math.floor(sim.clock / 60)).padStart(2, '0')}:${String(Math.round(sim.clock % 60)).padStart(2, '0')}`

  return (
    <div className="app">
      <aside className="side">
        <Link to="/" className="brand small">
          <span className="logo" aria-hidden>☀</span>
          <span>Agri-Hub</span>
        </Link>
        <nav className="side-nav">
          {MODULES.map((m) => (
            <NavLink key={m.id} to={`/app/${m.slug}`} end={m.slug === ''}>
              <span className="sym" aria-hidden>{m.symbol}</span>
              <span>
                {m.label}
                <small>{m.blurb}</small>
              </span>
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <strong>{FARM.name}</strong>
          <span className="muted small">{FARM.hubCapacityKwp} kWp · {FARM.batteryKwh} kWh</span>
          <span className="muted small">Simulated data</span>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="eyebrow">{current.label}</span>
            <h1>{current.label === 'Overview' ? 'Farm overview' : current.label}</h1>
          </div>
          <div className="sim-ctl">
            <span className="live"><i className={playing ? 'dot on' : 'dot'} /> {playing ? 'Live' : 'Paused'} · {clock} · {fmt(sim.battery)}% battery</span>
            <button className="btn ghost sm" type="button" onClick={() => dispatch({ type: 'playing', value: !playing })}>{playing ? 'Pause' : 'Resume'}</button>
            <button className="btn ghost sm" type="button" onClick={() => dispatch({ type: 'speed', value: speed === 1 ? 3 : speed === 3 ? 12 : 1 })}>{speed}× speed</button>
            <button className="btn ghost sm" type="button" onClick={() => { if (confirm('Reset demo data to defaults?')) dispatch({ type: 'reset' }) }}>Reset demo</button>
          </div>
        </header>
        <div className="content">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
