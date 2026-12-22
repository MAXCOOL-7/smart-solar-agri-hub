import { Link } from 'react-router-dom'
import { FARM } from '../data/seed'

const MODULES = [
  { n: '01', t: 'Automated irrigation', d: 'Zones start and stop on soil moisture, weather and battery reserve. Force on or off at any time.', c: 'water' },
  { n: '02', t: 'Live environmental monitoring', d: 'Soil moisture, temperature, humidity, light and solar output in one live view. Works with simulated data today.', c: 'sun' },
  { n: '03', t: 'Digital crop marketplace', d: 'Growers post harvests, buyers filter by region, certification and price, and send inquiries direct.', c: 'leaf' },
  { n: '04', t: 'Carbon footprint tracker', d: 'Estimates emissions from energy, irrigation and inputs, benchmarks against conventional farming and suggests cuts.', c: 'leaf' },
]

export default function Landing() {
  return (
    <div className="landing">
      <header className="nav">
        <div className="brand">
          <span className="logo" aria-hidden>☀</span>
          <span>Smart Solar <b>Agri-Hub</b></span>
        </div>
        <nav>
          <a href="#modules">Platform</a>
          <a href="#impact">Impact</a>
          <a href="#hub">The hub</a>
          <Link className="btn primary sm" to="/app">Open dashboard</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Off-grid solar · IoT · Regenerative agriculture</span>
          <h1>Water, power and produce, run from one <em>sunlit</em> farm hub.</h1>
          <p className="lead">
            The Smart Solar Agri-Hub is a modular, off-grid platform from {FARM.operator}. Solar powers pumps and sensors, IoT keeps crops watered to the right level, and a built-in marketplace and carbon tracker turn every harvest into measurable impact.
          </p>
          <div className="cta">
            <Link className="btn primary" to="/app">See the live demo</Link>
            <a className="btn ghost" href="#modules">Explore modules</a>
          </div>
          <div className="proof">
            <span><b>{FARM.hubCapacityKwp} kWp</b> solar array</span>
            <span><b>{FARM.batteryKwh} kWh</b> storage</span>
            <span><b>4</b> integrated modules</span>
          </div>
        </div>
        <div className="hero-art" aria-hidden>
          <div className="sun" />
          <div className="panel-rows">
            {[0, 1, 2, 3].map((i) => <div key={i} className="panel" />)}
          </div>
          <div className="field-lines">
            {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ animationDelay: `${i * 0.4}s` }} />)}
          </div>
          <div className="float-card">
            <small>Soil moisture</small>
            <strong>46.2%</strong>
            <span className="ok">Irrigation held: rain likely</span>
          </div>
          <div className="float-card right">
            <small>Carbon avoided, 2026</small>
            <strong>−38%</strong>
            <span className="ok">vs conventional baseline</span>
          </div>
        </div>
      </section>

      <section className="band">
        <div><b>5 min</b><span>from install to first live reading</span></div>
        <div><b>Off-grid</b><span>solar + battery, grid used only as backup</span></div>
        <div><b>Modular</b><span>add or remove any module without rewiring</span></div>
      </section>

      <section id="modules" className="section">
        <span className="eyebrow">The platform</span>
        <h2>Four modules. One farm, one source of truth.</h2>
        <div className="mod-grid">
          {MODULES.map((m) => (
            <article key={m.n} className={`mod ${m.c}`}>
              <span className="num">{m.n}</span>
              <h3>{m.t}</h3>
              <p>{m.d}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="impact" className="section impact">
        <div className="impact-copy">
          <span className="eyebrow">Impact</span>
          <h2>Less water, less diesel, lower emissions per kilogram.</h2>
          <p className="muted">Demo figures from a simulated 3.75 ha farm. Figures are estimates for investor discussion, not audited results.</p>
        </div>
        <div className="impact-stats">
          <div><b>−38%</b><span>CO₂e per year vs a conventional baseline</span></div>
          <div><b>−22%</b><span>irrigation water, from moisture-triggered pumping</span></div>
          <div><b>71%</b><span>of pumping energy from on-site solar</span></div>
        </div>
      </section>

      <section id="hub" className="section hub">
        <div>
          <span className="eyebrow">Built to be modular</span>
          <h2>Start with one zone. Grow to a whole valley.</h2>
          <p className="muted">Each module reads from a shared farm model. Sensors, pumps and markets plug in through adapters, so partners can swap hardware or add a module without touching the rest.</p>
        </div>
        <ul className="hub-list">
          <li>Solar array and battery sized per site</li>
          <li>Soil probes and weather station adapters</li>
          <li>Valve and pump controllers</li>
          <li>Buyer and grower accounts (next phase)</li>
        </ul>
      </section>

      <section className="cta-final">
        <h2>See the hub running.</h2>
        <Link className="btn primary" to="/app">Open the live dashboard</Link>
      </section>

      <footer className="foot">
        <span>
          © 2026 <a href="https://climate-nanos-enterprise.embarko.app/" target="_blank" rel="noopener noreferrer">{FARM.operator}</a>, parent company of Smart Solar Agri-Hub
        </span>
        <span className="muted">Demo build · simulated data</span>
      </footer>
    </div>
  )
}
