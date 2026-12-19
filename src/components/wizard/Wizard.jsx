import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useApp } from '../../AppContext'
import { BORNES, lireNombre, lireChamps, lireGps, formaterGps, texteSaisie } from '../../saisie'
import {
  Sprout, ChevronRight, ChevronLeft, MapPin, Layers,
  Droplets, Bird, Check, Globe, Ruler
} from 'lucide-react'
import AProposPage from '../apropos/AProposPage'
import LanguageSelector from '../../i18n/LanguageSelector'
import { formatNumber } from '../../i18n/format'

const STEPS = [
  { id: 'welcome', icon: Sprout },
  { id: 'terrain', icon: Ruler },
  { id: 'gps', icon: Globe },
  { id: 'niveaux', icon: Layers },
  { id: 'cuves', icon: Droplets },
  { id: 'poulailler', icon: Bird },
  { id: 'recap', icon: Check },
]

function StepIndicator({ current }) {
  const { t } = useTranslation()
  return (
    <div className="wizard-steps">
      {STEPS.map((s, i) => {
        const Icon = s.icon
        const state = i < current ? 'done' : i === current ? 'active' : 'todo'
        return (
          <div key={s.id} className={`wizard-step-dot ${state}`} title={t(`wizard.steps.${s.id}`)}>
            <Icon size={14} />
          </div>
        )
      })}
    </div>
  )
}

// ─── Étape 0 : Bienvenue ─────────────────────────────────────────────────────
function StepWelcome({ onNext }) {
  const { t } = useTranslation()
  return (
    <div className="wizard-body center">
      <div className="wizard-hero-icon"><Sprout size={56} /></div>
      <h1>Permaplot</h1>
      <p className="wizard-subtitle">
        {t('wizard.welcome.intro')}<br/>
        {t('wizard.welcome.duration')}
      </p>
      <button className="btn-primary large" onClick={onNext}>
        {t('wizard.welcome.start')} <ChevronRight size={18} />
      </button>
    </div>
  )
}

// ─── Étape 1 : Terrain ───────────────────────────────────────────────────────
function StepTerrain({ data, onChange, onNext, onBack }) {
  const { t } = useTranslation()
  const [erreur, setErreur] = useState('')
  const [nom, setNom] = useState(data.nom || '')
  const [largeur, setLargeur] = useState(data.largeur || '')
  const [longueur, setLongueur] = useState(data.longueur || '')
  const [nord, setNord] = useState(data.nord ?? 0)

  function save() {
    if (!nom.trim()) { setErreur(t('wizard.plot.nameMissing')); return }
    const r = lireChamps({
      longueur: { texte: longueur, borne: BORNES.longueurTerrainM },
      largeur: { texte: largeur, borne: BORNES.largeurTerrainM },
      nord: { texte: nord, borne: BORNES.nordDeg },
    })
    if (!r.ok) { setErreur(r.message); return }
    setErreur('')
    onChange({ nom, ...r.valeurs })
    onNext()
  }

  const valid = nom && largeur !== '' && longueur !== ''

  return (
    <div className="wizard-body">
      <h2><Ruler size={20}/> {t('wizard.plot.title')}</h2>
      <div className="wizard-fields">
        <label>{t('wizard.plot.name')}
          <input value={nom} onChange={e => setNom(e.target.value)} placeholder={t('wizard.plot.namePlaceholder')} />
        </label>
        <div className="field-row">
          <label>{t('wizard.plot.length')}
            <input type="number" min="1" value={longueur} onChange={e => setLongueur(e.target.value)} placeholder="30" />
          </label>
          <label>{t('wizard.plot.width')}
            <input type="number" min="1" value={largeur} onChange={e => setLargeur(e.target.value)} placeholder="20" />
          </label>
        </div>
        <label>{t('wizard.plot.north')}
          <div className="north-row">
            <input type="range" min="0" max="359" value={nord} onChange={e => setNord(e.target.value)} />
            <span className="north-val">{nord}°</span>
          </div>
          <div className="north-preview">
            <div className="north-compass" style={{ transform: `rotate(${nord}deg)` }}>↑ N</div>
          </div>
        </label>
      </div>
      {erreur && <p className="field-error">{erreur}</p>}
      <div className="wizard-nav">
        <button className="btn-ghost" onClick={onBack}><ChevronLeft size={16}/> {t('common.back')}</button>
        <button className="btn-primary" onClick={save} disabled={!valid}>
          {t('common.next')} <ChevronRight size={16}/>
        </button>
      </div>
    </div>
  )
}

// ─── Étape 2 : GPS ───────────────────────────────────────────────────────────
function StepGPS({ data, onChange, onNext, onBack }) {
  const { t } = useTranslation()
  const [lat, setLat] = useState(texteSaisie(data.lat))
  const [lon, setLon] = useState(texteSaisie(data.lon))
  const [alt, setAlt] = useState(texteSaisie(data.altitude))
  const [erreur, setErreur] = useState('')
  const [detecting, setDetecting] = useState(false)
  const [gpsError, setGpsError] = useState('')

  function detectPosition() {
    if (!navigator.geolocation) { setGpsError(t('wizard.gps.unavailable')); return }
    setDetecting(true); setGpsError('')
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLat(pos.coords.latitude.toFixed(6))
        setLon(pos.coords.longitude.toFixed(6))
        if (pos.coords.altitude) setAlt(Math.round(pos.coords.altitude))
        setDetecting(false)
      },
      () => { setGpsError(t('wizard.gps.failed')); setDetecting(false) }
    )
  }

  function save() {
    // Tout est facultatif : une position vide reste vide (rien n'est stocké, jamais de NaN)
    const r = lireGps(lat, lon, alt)
    if (!r.ok) { setErreur(r.message); return }
    setErreur('')
    onChange(r.valeurs)
    onNext()
  }

  return (
    <div className="wizard-body">
      <h2><Globe size={20}/> {t('wizard.gps.title')}</h2>
      <p className="wizard-hint">{t('wizard.gps.hint')}</p>
      <div className="wizard-fields">
        <button className="btn-secondary" onClick={detectPosition} disabled={detecting}>
          <MapPin size={16}/> {t(detecting ? 'wizard.gps.detecting' : 'wizard.gps.detect')}
        </button>
        {gpsError && <p className="field-error">{gpsError}</p>}
        <div className="field-row">
          <label>{t('wizard.gps.latitude')}
            <input type="number" step="0.000001" value={lat} onChange={e => setLat(e.target.value)} placeholder="48.853" />
          </label>
          <label>{t('wizard.gps.longitude')}
            <input type="number" step="0.000001" value={lon} onChange={e => setLon(e.target.value)} placeholder="2.349" />
          </label>
        </div>
        <label>{t('wizard.gps.altitude')}
          <input type="number" value={alt} onChange={e => setAlt(e.target.value)} placeholder="35" />
        </label>
      </div>
      {erreur && <p className="field-error">{erreur}</p>}
      <div className="wizard-nav">
        <button className="btn-ghost" onClick={onBack}><ChevronLeft size={16}/> {t('common.back')}</button>
        <button className="btn-primary" onClick={save}>{t('common.next')} <ChevronRight size={16}/></button>
      </div>
    </div>
  )
}

// ─── Étape 3 : Niveaux ───────────────────────────────────────────────────────
function StepNiveaux({ data, onChange, onNext, onBack }) {
  const { t } = useTranslation()
  const [erreur, setErreur] = useState('')
  const [niveaux, setNiveaux] = useState(data.length > 0 ? data : [
    { nom: t('wizard.levels.firstName'), altitudeCm: 0 },
  ])

  function addNiveau() {
    setNiveaux(prev => [...prev, { nom: t('wizard.levels.defaultName', { number: prev.length + 1 }), altitudeCm: 0 }])
  }

  function update(i, field, val) {
    setNiveaux(prev => prev.map((n, idx) => idx === i ? { ...n, [field]: val } : n))
  }

  function remove(i) {
    if (niveaux.length <= 1) return
    setNiveaux(prev => prev.filter((_, idx) => idx !== i))
  }

  function save() {
    const lus = []
    for (const [i, n] of niveaux.entries()) {
      if (!String(n.nom).trim()) { setErreur(t('wizard.levels.nameMissing', { number: i + 1 })); return }
      const r = lireNombre(n.altitudeCm, { ...BORNES.altitudeNiveauCm, libelle: t('wizard.levels.altitudeOf', { number: i + 1 }) })
      if (!r.ok) { setErreur(r.message); return }
      lus.push({ ...n, altitudeCm: r.valeur })
    }
    setErreur('')
    onChange(lus)
    onNext()
  }

  return (
    <div className="wizard-body">
      <h2><Layers size={20}/> {t('wizard.levels.title')}</h2>
      <p className="wizard-hint">{t('wizard.levels.hint')}</p>
      <div className="wizard-fields">
        {niveaux.map((n, i) => (
          <div key={i} className="niveau-row">
            <span className="niveau-num">{i + 1}</span>
            <input
              aria-label={t('wizard.levels.nameLabel', { number: i + 1 })}
              value={n.nom}
              onChange={e => update(i, 'nom', e.target.value)}
              placeholder={t('wizard.levels.defaultName', { number: i + 1 })}
              className="niveau-name"
            />
            <input
              aria-label={t('wizard.levels.altitudeLabel', { number: i + 1 })}
              type="number" min="0"
              value={n.altitudeCm}
              onChange={e => update(i, 'altitudeCm', e.target.value)}
              placeholder="0"
              className="niveau-alt"
            />
            <span className="niveau-unit">cm</span>
            {niveaux.length > 1 && (
              <button className="btn-icon danger" onClick={() => remove(i)} aria-label={t('wizard.levels.remove', { number: i + 1 })} title={t('wizard.levels.remove', { number: i + 1 })}><span aria-hidden="true">✕</span></button>
            )}
          </div>
        ))}
        <button className="btn-secondary small" onClick={addNiveau}>+ {t('wizard.levels.add')}</button>
      </div>
      {erreur && <p className="field-error">{erreur}</p>}
      <div className="wizard-nav">
        <button className="btn-ghost" onClick={onBack}><ChevronLeft size={16}/> {t('common.back')}</button>
        <button className="btn-primary" onClick={save}>{t('common.next')} <ChevronRight size={16}/></button>
      </div>
    </div>
  )
}

// ─── Étape 4 : Cuves IBC ─────────────────────────────────────────────────────
function StepCuves({ data, niveaux, onChange, onNext, onBack }) {
  const { t } = useTranslation()
  const [erreur, setErreur] = useState('')
  const [cuves, setCuves] = useState(data.length > 0 ? data : [
    { nom: 'IBC #1', capaciteL: 1000, niveauIdx: 0, hauteurSupportCm: 0, hauteurCuveCm: '' }
  ])

  function addCuve() {
    setCuves(prev => [...prev, { nom: `IBC #${prev.length + 1}`, capaciteL: 1000, niveauIdx: 0, hauteurSupportCm: 0, hauteurCuveCm: '' }])
  }

  function update(i, field, val) {
    setCuves(prev => prev.map((c, idx) => idx === i ? { ...c, [field]: val } : c))
  }

  function remove(i) {
    setCuves(prev => prev.filter((_, idx) => idx !== i))
  }

  function save() {
    const lues = []
    for (const [i, c] of cuves.entries()) {
      const nom = c.nom || `IBC #${i + 1}`
      const r = lireChamps({
        capaciteL: { texte: c.capaciteL, borne: { ...BORNES.capaciteCuveL, libelle: t('wizard.tanks.capacityOf', { name: nom }) } },
        hauteurSupportCm: { texte: c.hauteurSupportCm, borne: { ...BORNES.hauteurSupportCm, libelle: t('wizard.tanks.standHeightOf', { name: nom }) } },
        hauteurCuveCm: { texte: c.hauteurCuveCm, borne: { ...BORNES.hauteurCuveCm, libelle: t('wizard.tanks.heightOf', { name: nom }) }, optionnel: true },
      })
      if (!r.ok) { setErreur(r.message); return }
      lues.push({ ...c, ...r.valeurs, niveauIdx: parseInt(c.niveauIdx) || 0 })
    }
    setErreur('')
    onChange(lues)
    onNext()
  }

  return (
    <div className="wizard-body">
      <h2><Droplets size={20}/> {t('wizard.tanks.title')}</h2>
      <p className="wizard-hint">{t('wizard.tanks.hint')}</p>
      <div className="wizard-fields">
        {cuves.map((c, i) => (
          <div key={i} className="cuve-card">
            <div className="cuve-header">
              <input
                aria-label={t('wizard.tanks.nameLabel', { number: i + 1 })}
                value={c.nom}
                onChange={e => update(i, 'nom', e.target.value)}
                className="cuve-name"
                placeholder={t('wizard.tanks.namePlaceholder')}
              />
              <button className="btn-icon danger" onClick={() => remove(i)} aria-label={t('wizard.tanks.remove', { number: i + 1 })} title={t('wizard.tanks.remove', { number: i + 1 })}><span aria-hidden="true">✕</span></button>
            </div>
            <div className="field-row">
              <label>{t('wizard.tanks.capacity')}
                <input type="number" min="100" value={c.capaciteL} onChange={e => update(i, 'capaciteL', e.target.value)} />
              </label>
              <label>{t('wizard.tanks.level')}
                <select value={c.niveauIdx} onChange={e => update(i, 'niveauIdx', e.target.value)}>
                  {niveaux.map((n, ni) => <option key={ni} value={ni}>{n.nom}</option>)}
                </select>
              </label>
              <label>{t('wizard.tanks.standHeight')}
                <input type="number" min="0" value={c.hauteurSupportCm} onChange={e => update(i, 'hauteurSupportCm', e.target.value)} />
              </label>
              <label>{t('wizard.tanks.height')}
                <input type="number" min="0" placeholder={t('wizard.tanks.heightPlaceholder')} value={c.hauteurCuveCm} onChange={e => update(i, 'hauteurCuveCm', e.target.value)} />
              </label>
            </div>
          </div>
        ))}
        <button className="btn-secondary small" onClick={addCuve}>+ {t('wizard.tanks.add')}</button>
      </div>
      <div className="wizard-pression-info">
        ⚡ <Trans
          t={t} i18nKey="wizard.tanks.pressure"
          values={{ pressure: formatNumber(0.0981, { maximumFractionDigits: 4 }) }}
          components={{ strong: <strong /> }}
        />
      </div>
      {erreur && <p className="field-error">{erreur}</p>}
      <div className="wizard-nav">
        <button className="btn-ghost" onClick={onBack}><ChevronLeft size={16}/> {t('common.back')}</button>
        <button className="btn-primary" onClick={save}>{t('common.next')} <ChevronRight size={16}/></button>
      </div>
    </div>
  )
}

// ─── Étape 5 : Poulailler ────────────────────────────────────────────────────
function StepPoulailler({ data, onChange, onNext, onBack }) {
  const { t } = useTranslation()
  const [hasPoulailler, setHasPoulailler] = useState(data !== null)
  const [erreur, setErreur] = useState('')
  const [cap, setCap] = useState(data?.capaciteMax || 6)
  const [surface, setSurface] = useState(data?.surfaceInterieurM2 || 4)
  const [parcours, setParcours] = useState(data?.surfaceParcours || 20)

  function save() {
    if (!hasPoulailler) { setErreur(''); onChange(null); onNext(); return }
    const r = lireChamps({
      capaciteMax: { texte: cap, borne: BORNES.capacitePoules, entier: true },
      surfaceInterieurM2: { texte: surface, borne: BORNES.surfaceInterieureM2 },
      surfaceParcours: { texte: parcours, borne: BORNES.surfaceParcoursM2 },
    })
    if (!r.ok) { setErreur(r.message); return }
    setErreur('')
    onChange({ ...r.valeurs, occupants: [], x: 100, y: 100 })
    onNext()
  }

  return (
    <div className="wizard-body">
      <h2><Bird size={20}/> {t('wizard.coop.title')}</h2>
      <div className="wizard-fields">
        <label className="toggle-label">
          <input type="checkbox" checked={hasPoulailler} onChange={e => setHasPoulailler(e.target.checked)} />
          {t('wizard.coop.has')}
        </label>
        {hasPoulailler && (
          <>
            <div className="field-row">
              <label>{t('wizard.coop.capacity')}
                <input type="number" min="1" value={cap} onChange={e => setCap(e.target.value)} />
              </label>
              <label>{t('wizard.coop.indoorArea')}
                <input type="number" min="0.5" step="0.5" value={surface} onChange={e => setSurface(e.target.value)} />
              </label>
              <label>{t('wizard.coop.runArea')}
                <input type="number" min="1" value={parcours} onChange={e => setParcours(e.target.value)} />
              </label>
            </div>
            <p className="wizard-hint">{t('wizard.coop.hint')}</p>
          </>
        )}
      </div>
      {erreur && <p className="field-error">{erreur}</p>}
      <div className="wizard-nav">
        <button className="btn-ghost" onClick={onBack}><ChevronLeft size={16}/> {t('common.back')}</button>
        <button className="btn-primary" onClick={save}>{t('common.next')} <ChevronRight size={16}/></button>
      </div>
    </div>
  )
}

// ─── Étape 6 : Récap ─────────────────────────────────────────────────────────
function StepRecap({ wdata, onFinish, onBack, onGoTo }) {
  const { t } = useTranslation()
  const { terrain, gps, niveaux, cuves, poulailler } = wdata

  return (
    <div className="wizard-body">
      <h2><Check size={20}/> {t('wizard.recap.title')}</h2>
      <div className="recap-grid">
        <button type="button" className="recap-card" onClick={() => onGoTo(1)}>
          <Ruler size={16}/>
          <span className="recap-texte">
            <strong>{terrain?.nom || '—'}</strong>
            <span>{t('wizard.recap.size', { length: formatNumber(terrain.longueur), width: formatNumber(terrain.largeur), north: terrain.nord })}</span>
          </span>
        </button>
        <button type="button" className="recap-card" onClick={() => onGoTo(2)}>
          <Globe size={16}/>
          <span className="recap-texte">
            <strong>{t('wizard.recap.gps')}</strong>
            <span>{formaterGps(gps)}</span>
          </span>
        </button>
        <button type="button" className="recap-card" onClick={() => onGoTo(3)}>
          <Layers size={16}/>
          <span className="recap-texte">
            <strong>{t('wizard.recap.levels', { count: niveaux.length })}</strong>
            <span>{niveaux.map(n => t('wizard.recap.level', { name: n.nom, altitude: formatNumber(n.altitudeCm) })).join(' · ')}</span>
          </span>
        </button>
        <button type="button" className="recap-card" onClick={() => onGoTo(4)}>
          <Droplets size={16}/>
          <span className="recap-texte">
            <strong>{t('wizard.recap.tanks', { count: cuves.length })}</strong>
            <span>{t('wizard.recap.totalCapacity', { litres: formatNumber(cuves.reduce((s, c) => s + c.capaciteL, 0)) })}</span>
          </span>
        </button>
        <button type="button" className="recap-card" onClick={() => onGoTo(5)}>
          <Bird size={16}/>
          <span className="recap-texte">
            <strong>{t(poulailler ? 'wizard.recap.coop' : 'wizard.recap.noCoop')}</strong>
            {poulailler && <span>{t('wizard.recap.coopCapacity', { count: poulailler.capaciteMax, area: formatNumber(poulailler.surfaceInterieurM2) })}</span>}
          </span>
        </button>
      </div>
      <p className="wizard-hint" style={{ marginTop: '1rem' }}>
        {t('wizard.recap.editHint')}
      </p>
      <p className="wizard-hint">
        {t('wizard.recap.nextHint')}
      </p>
      <div className="wizard-nav">
        <button className="btn-ghost" onClick={onBack}><ChevronLeft size={16}/> {t('common.back')}</button>
        <button className="btn-primary large" onClick={onFinish}>
          <Check size={18}/> {t('wizard.recap.finish')}
        </button>
      </div>
    </div>
  )
}

// ─── Wizard principal ─────────────────────────────────────────────────────────
export default function Wizard() {
  const { t } = useTranslation()
  const { completeWizard } = useApp()
  const [step, setStep] = useState(0)
  const [aPropos, setAPropos] = useState(false)
  const [wdata, setWdata] = useState({
    terrain: {},
    gps: {},
    niveaux: [],
    cuves: [],
    poulailler: null,
  })

  function next() { setStep(s => s + 1) }
  function back() { setStep(s => Math.max(0, s - 1)) }
  function goTo(i) { setStep(i) }

  function updateTerrain(d)    { setWdata(p => ({ ...p, terrain: { ...p.terrain, ...d } })); }
  function updateGPS(d)        { setWdata(p => ({ ...p, gps: d })) }
  function updateNiveaux(d)    { setWdata(p => ({ ...p, niveaux: d })) }
  function updateCuves(d)      { setWdata(p => ({ ...p, cuves: d })) }
  function updatePoulailler(d) { setWdata(p => ({ ...p, poulailler: d })) }

  async function finish() {
    await completeWizard({
      terrain: { ...wdata.terrain, ...wdata.gps },
      niveaux: wdata.niveaux,
      cuves: wdata.cuves.map((c, i) => ({
        ...c,
        niveauId: wdata.niveaux[c.niveauIdx]?.id || null,
        x: 80 + i * 120, y: 80
      })),
      poulailler: wdata.poulailler,
    })
  }

  if (aPropos) {
    return (
      <div className="wizard-overlay">
        <main className="wizard-container wizard-apropos">
          <button type="button" className="btn-primary small" onClick={() => setAPropos(false)}>{t('wizard.backToWizard')}</button>
          {/* not translated yet */}
          <div lang="fr"><AProposPage /></div>
        </main>
      </div>
    )
  }

  return (
    <div className="wizard-overlay">
      <div className="wizard-container">
        <StepIndicator current={step} />
        {step === 0 && <StepWelcome onNext={next} />}
        {step === 1 && <StepTerrain data={wdata.terrain} onChange={updateTerrain} onNext={next} onBack={back} />}
        {step === 2 && <StepGPS data={wdata.gps} onChange={updateGPS} onNext={next} onBack={back} />}
        {step === 3 && <StepNiveaux data={wdata.niveaux} onChange={updateNiveaux} onNext={next} onBack={back} />}
        {step === 4 && <StepCuves data={wdata.cuves} niveaux={wdata.niveaux} onChange={updateCuves} onNext={next} onBack={back} />}
        {step === 5 && <StepPoulailler data={wdata.poulailler} onChange={updatePoulailler} onNext={next} onBack={back} />}
        {step === 6 && <StepRecap wdata={wdata} onFinish={finish} onBack={back} onGoTo={goTo} />}
        <div className="wizard-footer">
          <LanguageSelector />
          <button type="button" className="lien-apropos" onClick={() => setAPropos(true)}>{t('wizard.about')}</button>
        </div>
      </div>
    </div>
  )
}
