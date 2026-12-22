// Core farm engine. Pure functions only: no React here, so each part is easy to test or replace.
//  - simulator:  stepFarm() advances solar, weather, soil moisture and pumps (swap for real sensor input later)
//  - irrigation: rules applied inside stepFarm() (moisture thresholds, rain hold, battery reserve, time window)
//  - carbon:     emissions factors, baseline comparison and rule-based insights
import { SEED } from '../data/seed'

export const SIM_STEP_MIN = 10 // simulated minutes per tick
export const BATTERY_WH = 5000
export const PUMP_W = 750
export const BASE_LOAD_W = 250
export const ARRAY_KWP = 2.4

export const DEFAULT_RULES = {
  rainHoldPct: 60, // hold irrigation when rain chance >= this
  minBatteryPct: 20, // keep this much battery in reserve for critical loads
  enforceWindows: true, // only auto-irrigate in low-evaporation windows
  windows: [[5, 9], [17, 20]],
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const r1 = (v) => Math.round(v * 10) / 10
const noise = (a) => (Math.random() - 0.5) * 2 * a
export const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.round(min % 60)).padStart(2, '0')}`

// ---------- configuration (persisted) ----------
export function initialConfig() {
  return {
    zones: SEED.zones.map(({ startMoisture, ...z }) => z),
    rules: DEFAULT_RULES,
    listings: SEED.listings,
    inquiries: [],
    activity: SEED.activity,
  }
}

// ---------- simulator + irrigation rules ----------
export function stepFarm(sim, cfg, dt = SIM_STEP_MIN) {
  const clock = (sim.clock + dt) % 1440
  const newDay = clock < sim.clock
  const hour = clock / 60
  const sun = hour > 6 && hour < 18 ? Math.sin((Math.PI * (hour - 6)) / 12) : 0
  const cloud = clamp(sim.cloud + (Math.random() - 0.5) * 0.06, 0, 0.9)
  const irr = Math.max(0, 1000 * sun * (1 - 0.7 * cloud)) // W/m²
  const solarW = (irr / 1000) * ARRAY_KWP * 1000 * 0.85

  const rainChance = Math.round(clamp(sim.weather.rainChance + noise(2) + (cloud - 0.35) * 3, 0, 100))
  const weather = {
    tempC: r1(18 + 12 * sun + noise(0.4)),
    humidity: Math.round(clamp(84 - 34 * sun + noise(2), 30, 98)),
    windKph: r1(clamp(sim.weather.windKph + noise(1.5), 0, 40)),
    rainChance,
  }

  const rules = cfg.rules
  const inWindow = !rules.enforceWindows || rules.windows.some(([a, b]) => hour >= a && hour < b)
  const newEvents = []
  let pumps = 0

  const zones = sim.zones.map((zs) => {
    const zc = cfg.zones.find((z) => z.id === zs.id)
    if (!zc) return zs
    let running = zs.running
    let reason = zs.reason

    if (zc.mode === 'manual_off') {
      running = false
      reason = 'Manual override: off'
    } else if (zc.mode === 'manual_on') {
      running = true
      reason = 'Manual override: on'
    } else if (!running) {
      if (zs.moisture < zc.thresholdOn) {
        if (weather.rainChance >= rules.rainHoldPct) reason = `Held: ${weather.rainChance}% rain chance`
        else if (sim.battery < rules.minBatteryPct) reason = 'Held: battery below reserve'
        else if (!inWindow) reason = 'Waiting for irrigation window'
        else {
          running = true
          reason = `Started: moisture ${r1(zs.moisture)}% below ${zc.thresholdOn}%`
        }
      } else reason = 'Moisture adequate'
    } else if (zs.moisture >= zc.targetOff) {
      running = false
      reason = `Stopped: reached ${zc.targetOff}% target`
    } else if (weather.rainChance >= rules.rainHoldPct) {
      running = false
      reason = 'Stopped: rain forecast'
    } else if (sim.battery < rules.minBatteryPct) {
      running = false
      reason = 'Paused: battery reserve'
    } else if (!inWindow) {
      running = false
      reason = 'Stopped: outside irrigation window'
    }

    if (running !== zs.running) newEvents.push({ t: hhmm(clock), zone: zc.name, text: reason })
    if (running) pumps += 1

    let m = zs.moisture + (running ? 1.0 : -(0.03 + 0.05 * sun))
    if (weather.rainChance > 70 && Math.random() < 0.2) m += 1.5
    m = clamp(m, 8, 78)

    return {
      ...zs,
      moisture: m,
      running,
      reason,
      airTemp: weather.tempC,
      humidity: weather.humidity,
      soilTemp: r1(12 + 10 * sun + noise(0.5)),
      light: Math.max(0, Math.round(irr * 110 + noise(200))),
      waterL: zs.waterL + (running ? zc.flowLpm * dt : 0),
      runMin: zs.runMin + (running ? dt : 0),
    }
  })

  // Energy balance: solar charges the battery, the load drains it, grid covers any shortfall at empty.
  const loadW = BASE_LOAD_W + pumps * PUMP_W + noise(25)
  const netWh = (solarW - loadW) * (dt / 60)
  const battery = clamp(sim.battery + (netWh / BATTERY_WH) * 100, 0, 100)
  const gridW = sim.battery <= 0.5 && loadW > solarW ? loadW - solarW : 0
  const solarKwhToday = (newDay ? 0 : sim.solarKwhToday) + (solarW * dt) / 60 / 1000
  const gridKwhToday = (newDay ? 0 : sim.gridKwhToday) + (gridW * dt) / 60 / 1000

  const avg = (k) => zones.reduce((s, z) => s + (z[k] || 0), 0) / Math.max(1, zones.length)
  const point = {
    t: hhmm(clock),
    moisture: r1(avg('moisture')),
    soilTemp: r1(avg('soilTemp')),
    temp: weather.tempC,
    humidity: weather.humidity,
    light: Math.round(irr * 110),
    solarW: Math.round(solarW),
    loadW: Math.round(loadW),
    battery: r1(battery),
  }

  return {
    clock,
    cloud,
    weather,
    battery,
    solarW,
    loadW,
    gridW,
    solarKwhToday,
    gridKwhToday,
    zones,
    history: [...sim.history, point].slice(-144),
    events: [...newEvents.reverse(), ...sim.events].slice(0, 40),
  }
}

// Start the simulator 12 hours before "now" and fast-forward, so the dashboard opens with history.
export function initialSim(cfg, now = new Date()) {
  const nowMin = now.getHours() * 60 + now.getMinutes()
  let sim = {
    clock: (nowMin - 720 + 1440) % 1440,
    cloud: 0.25,
    weather: { tempC: 18, humidity: 70, windKph: 10, rainChance: 20 },
    battery: 70,
    solarW: 0,
    loadW: BASE_LOAD_W,
    gridW: 0,
    solarKwhToday: 0,
    gridKwhToday: 0,
    zones: SEED.zones.map((z) => ({
      id: z.id,
      moisture: z.startMoisture,
      running: false,
      reason: 'Idle',
      airTemp: 18,
      humidity: 70,
      soilTemp: 15,
      light: 0,
      waterL: 0,
      runMin: 0,
    })),
    history: [],
    events: [],
  }
  for (let i = 0; i < 72; i++) sim = stepFarm(sim, cfg, SIM_STEP_MIN)
  return sim
}

// ---------- carbon model ----------
// Emission factors (kgCO2e per unit). Assumptions: adjust in one place to match your grid and supply chain.
export const FACTORS = {
  solar: 0.05, // lifecycle emissions of PV, per kWh
  grid: 0.42, // regional grid average, per kWh
  diesel: 2.68, // per litre
  nitrogen: 5.9, // fertiliser production + field N2O, per kg N
  pesticide: 8.0, // per kg active ingredient
  transport: 0.25, // light delivery van, per km
}
// Conventional-farm baseline: same output, no solar, more diesel, fertiliser, pesticide and water.
export const BASELINE = { dieselMult: 1.3, nitrogenMult: 1.15, pesticideMult: 1.2, waterMult: 1.25 }

export function footprint(m) {
  const parts = {
    solar: m.solarKwh * FACTORS.solar,
    grid: m.gridKwh * FACTORS.grid,
    diesel: m.dieselL * FACTORS.diesel,
    fertiliser: m.nitrogenKg * FACTORS.nitrogen,
    pesticide: m.pesticideKg * FACTORS.pesticide,
    transport: m.transportKm * FACTORS.transport,
  }
  const total = Object.values(parts).reduce((a, b) => a + b, 0)
  return { parts, total }
}

export function baselineFootprint(m) {
  return (
    (m.solarKwh + m.gridKwh) * FACTORS.grid +
    m.dieselL * BASELINE.dieselMult * FACTORS.diesel +
    m.nitrogenKg * BASELINE.nitrogenMult * FACTORS.nitrogen +
    m.pesticideKg * BASELINE.pesticideMult * FACTORS.pesticide +
    m.transportKm * FACTORS.transport
  )
}

export function insights(m) {
  const { total, parts } = footprint(m)
  const list = []
  if (parts.diesel / total > 0.05)
    list.push({ title: 'Retire the diesel pump', detail: `Diesel is ${Math.round((parts.diesel / total) * 100)}% of emissions. Move the remaining diesel pumping onto the solar hub.`, savingKg: m.dieselL * FACTORS.diesel * 0.8 })
  if (m.gridKwh > 150)
    list.push({ title: 'Add 1 kWp and a battery module', detail: 'Grid draw is above 150 kWh a month. Extra PV and storage cover night pumping and cut grid use.', savingKg: m.gridKwh * FACTORS.grid * 0.3 })
  if (m.nitrogenKg > 60)
    list.push({ title: 'Switch to split-dose fertigation', detail: 'Use soil-moisture and nitrate tests to apply N in smaller doses through the irrigation line.', savingKg: m.nitrogenKg * FACTORS.nitrogen * 0.15 })
  if (m.pesticideKg > 3)
    list.push({ title: 'Adopt integrated pest management', detail: 'Scout weekly and use biocontrols first. Pesticide use is above the regional benchmark.', savingKg: m.pesticideKg * FACTORS.pesticide * 0.25 })
  if (m.transportKm > 350)
    list.push({ title: 'Pool deliveries through the marketplace', detail: 'Consolidate buyer pickups into shared routes to cut van kilometres.', savingKg: m.transportKm * FACTORS.transport * 0.3 })
  return list.sort((a, b) => b.savingKg - a.savingKg)
}
