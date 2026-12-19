import React, { useState, useEffect, lazy, Suspense } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trans, useTranslation } from 'react-i18next'
import { useApp } from '../../AppContext'
import { supprimerConnexionsDe } from '../../db/connexions'
import { db, setSetting } from '../../db/database'
import TabSauvegarde from './TabSauvegarde'
import TabAssociations from './TabAssociations'
import TabPlantes from './TabPlantes'
import SectionGel from '../gel/SectionGel'
import SectionVoisinage from './SectionVoisinage'
import SectionRotation from './SectionRotation'
import { lireCarteActive, activerCarte, HOTE_TUILES, capHautDuPlan } from '../../carte'
import { formatNumber } from '../../i18n/format'
import { storedSuitedTo, suitedTo } from '../../i18n/sheets'
import { BORNES, lireChamps, lireGps, lireNombre, texteSaisie } from '../../saisie'
import {
  Settings, Sprout, Bird, MapPin, Save,
  Plus, Trash2, Check, RefreshCw, Archive, Handshake
} from 'lucide-react'

// La carte (Leaflet) n'est chargée que si le jardinier l'active
const CarteTerrain = lazy(() => import('../carte/CarteTerrain'))

// ─── Onglet Terrain (réouvre le wizard partiel) ──────────────────────────────
function TabTerrain({ terrain, onUpdate, resetWizard }) {
  const { t } = useTranslation()
  const [nom,  setNom]  = useState(terrain?.nom || '')
  const [lon,  setLon]  = useState(terrain?.longueur || '')
  const [lar,  setLar]  = useState(terrain?.largeur || '')
  const [lat,  setLat]  = useState(texteSaisie(terrain?.lat))
  const [lng,  setLng]  = useState(texteSaisie(terrain?.lon))
  const [alt,  setAlt]  = useState(texteSaisie(terrain?.altitude))
  const [nord, setNord] = useState(terrain?.nord ?? 0)
  const [saved, setSaved] = useState(false)
  const [erreur, setErreur] = useState('')
  const carteActive = useLiveQuery(lireCarteActive, [], false)

  // position choisie sur la carte : remplit les champs, enregistrée avec le bouton Enregistrer
  function placerSurCarte(p) {
    setLat(String(p.lat))
    setLng(String(p.lon))
  }

  async function save() {
    if (!nom.trim()) { setErreur(t('admin.plot.nameMissing')); return }
    const dims = lireChamps({
      longueur: { texte: lon, borne: BORNES.longueurTerrainM },
      largeur: { texte: lar, borne: BORNES.largeurTerrainM },
      nord: { texte: nord, borne: BORNES.nordDeg },
    })
    if (!dims.ok) { setErreur(dims.message); return }
    const gps = lireGps(lat, lng, alt)
    if (!gps.ok) { setErreur(gps.message); return }
    setErreur('')
    await setSetting('terrain', { nom, ...dims.valeurs, ...gps.valeurs })
    await onUpdate()
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  function detectGPS() {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(pos => {
      setLat(pos.coords.latitude.toFixed(6))
      setLng(pos.coords.longitude.toFixed(6))
      if (pos.coords.altitude) setAlt(Math.round(pos.coords.altitude))
    })
  }

  return (
    <div className="admin-tab-content">
      <h3>{t('admin.plot.title')}</h3>
      <div className="admin-fields">
        <label>{t('admin.plot.name')}
          <input value={nom} onChange={e => setNom(e.target.value)} />
        </label>
        <div className="field-row">
          <label>{t('wizard.plot.length')}
            <input type="number" value={lon} onChange={e => setLon(e.target.value)} />
          </label>
          <label>{t('wizard.plot.width')}
            <input type="number" value={lar} onChange={e => setLar(e.target.value)} />
          </label>
        </div>
        <h4>{t('admin.plot.location')}</h4>
        <button className="btn-secondary small" onClick={detectGPS}>
          <MapPin size={14}/> {t('wizard.gps.detect')}
        </button>
        <div className="field-row">
          <label>{t('wizard.gps.latitude')}
            <input type="number" step="0.000001" value={lat} onChange={e => setLat(e.target.value)} />
          </label>
          <label>{t('wizard.gps.longitude')}
            <input type="number" step="0.000001" value={lng} onChange={e => setLng(e.target.value)} />
          </label>
          <label>{t('wizard.gps.altitude')}
            <input type="number" value={alt} onChange={e => setAlt(e.target.value)} />
          </label>
        </div>
        <h4>{t('admin.plot.map')}</h4>
        <label className="toggle-label">
          <input type="checkbox" checked={carteActive} onChange={e => activerCarte(e.target.checked)} />
          {t('admin.plot.showMap')}
        </label>
        {carteActive && (
          <>
            <div className="info-badge small">
              <p>
                <Trans i18nKey="admin.plot.mapSent" values={{ host: HOTE_TUILES.replace('https://', '') }}
                  components={{ host: <code /> }} />
              </p>
              <p>{t('admin.plot.mapNotSent')}</p>
            </div>
            <Suspense fallback={<p className="muted small">{t('admin.plot.mapLoading')}</p>}>
              <CarteTerrain lat={lat} lon={lng} nord={Number(nord)} onPosition={placerSurCarte} />
            </Suspense>
            <p className="small muted">
              {t('admin.plot.mapHint', { bearing: capHautDuPlan(nord) })}
            </p>
          </>
        )}
        <h4>{t('admin.plot.orientation')}</h4>
        <label>{t('admin.plot.north')}
          <div className="north-row">
            <input type="range" min="0" max="359" value={nord} onChange={e => setNord(e.target.value)} />
            <span className="north-val">{nord}°</span>
          </div>
        </label>
        {erreur && <p className="field-error">{erreur}</p>}
        <div className="admin-actions">
          <button className="btn-primary" onClick={save}>
            {saved ? <><Check size={14}/> {t('admin.plot.saved')}</> : <><Save size={14}/> {t('common.save')}</>}
          </button>
          <button className="btn-ghost" onClick={resetWizard}>
            <RefreshCw size={14}/> {t('admin.plot.runSetup')}
          </button>
        </div>
      </div>
      <SectionGel />
      <SectionVoisinage />
      <SectionRotation />
    </div>
  )
}

// ─── Onglet Niveaux ──────────────────────────────────────────────────────────
function TabNiveaux({ niveaux, onUpdate }) {
  const { t } = useTranslation()
  const [erreur, setErreur] = useState('')
  async function add() {
    await db.niveaux.add({ nom: t('toolbar.newObject.level'), altitudeCm: 0, x: 50, y: 50, w: 400, h: 250 })
    onUpdate()
  }
  async function update(id, field, val, input) {
    let v = val
    if (field !== 'nom') {
      const r = lireNombre(val, BORNES.altitudeNiveauCm)
      if (!r.ok) {
        setErreur(r.message)
        if (input) input.value = niveaux.find(n => n.id === id)?.[field] ?? ''
        return
      }
      v = r.valeur
    }
    setErreur('')
    await db.niveaux.update(id, { [field]: v })
    onUpdate()
  }
  async function del(id) {
    await db.niveaux.delete(id); onUpdate()
  }

  return (
    <div className="admin-tab-content">
      <div className="admin-section-header">
        <h3>{t('wizard.levels.title')}</h3>
        <button className="btn-secondary small" onClick={add}><Plus size={14}/> {t('common.add')}</button>
      </div>
      {erreur && <p className="field-error">{erreur}</p>}
      <table className="admin-table cards-on-phone">
        <thead><tr><th>{t('common.name')}</th><th>{t('admin.levels.altitude')}</th><th><span className="sr-only">{t('common.actions')}</span></th></tr></thead>
        <tbody>
          {niveaux.map(n => (
            <tr key={n.id}>
              <td data-label={t('common.name')}><input aria-label={t('admin.levels.nameOf', { name: n.nom })} defaultValue={n.nom} onBlur={e => update(n.id, 'nom', e.target.value)} /></td>
              <td data-label={t('admin.levels.altitude')}><input aria-label={t('admin.levels.altitudeOf', { name: n.nom })} type="number" defaultValue={n.altitudeCm} onBlur={e => update(n.id, 'altitudeCm', e.target.value, e.target)} /></td>
              <td><button className="btn-icon danger" onClick={() => del(n.id)} aria-label={t('admin.levels.remove', { name: n.nom })} title={t('admin.levels.remove', { name: n.nom })}><Trash2 size={13} aria-hidden="true"/></button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ─── Onglet Cuves ─────────────────────────────────────────────────────────────
function TabCuves({ cuves, niveaux, onUpdate }) {
  const { t } = useTranslation()
  const [erreur, setErreur] = useState('')
  async function add() {
    await db.cuves.add({ nom: `IBC #${cuves.length + 1}`, capaciteL: 1000, hauteurSupportCm: 0, x: 100, y: 100 })
    onUpdate()
  }
  const CHAMPS = {
    capaciteL: [BORNES.capaciteCuveL, false],
    hauteurSupportCm: [BORNES.hauteurSupportCm, false],
    hauteurCuveCm: [BORNES.hauteurCuveCm, true],  // facultatif : vide = à renseigner
  }
  async function update(id, field, val, input) {
    let v
    if (field === 'nom') v = val
    else if (field === 'niveauId') v = val === '' ? null : parseInt(val)
    else {
      const [borne, optionnel] = CHAMPS[field]
      const r = lireNombre(val, borne, { optionnel })
      if (!r.ok) {
        setErreur(r.message)
        if (input) input.value = cuves.find(c => c.id === id)?.[field] ?? ''
        return
      }
      v = r.valeur
    }
    setErreur('')
    await db.cuves.update(id, { [field]: v }); onUpdate()
  }
  async function del(id) { await supprimerConnexionsDe('cuve', id); await db.cuves.delete(id); onUpdate() }

  return (
    <div className="admin-tab-content">
      <div className="admin-section-header">
        <h3>{t('wizard.tanks.title')}</h3>
        <button className="btn-secondary small" onClick={add}><Plus size={14}/> {t('common.add')}</button>
      </div>
      {erreur && <p className="field-error">{erreur}</p>}
      <table className="admin-table cards-on-phone">
        <thead><tr><th>{t('common.name')}</th><th>{t('wizard.tanks.capacity')}</th><th>{t('wizard.tanks.level')}</th><th>{t('admin.tanks.stand')}</th><th>{t('wizard.tanks.height')}</th><th>{t('admin.tanks.bottom')}</th><th><span className="sr-only">{t('common.actions')}</span></th></tr></thead>
        <tbody>
          {cuves.map(c => {
            const niv = niveaux.find(n => n.id === c.niveauId)
            const fond = niv ? niv.altitudeCm + (c.hauteurSupportCm || 0) : null
            return (
              <tr key={c.id}>
                <td data-label={t('common.name')}><input aria-label={t('admin.tanks.nameOf', { name: c.nom })} defaultValue={c.nom} onBlur={e => update(c.id, 'nom', e.target.value)} /></td>
                <td data-label={t('wizard.tanks.capacity')}><input aria-label={t('admin.tanks.capacityOf', { name: c.nom })} type="number" defaultValue={c.capaciteL} onBlur={e => update(c.id, 'capaciteL', e.target.value, e.target)} /></td>
                <td data-label={t('wizard.tanks.level')}>
                  <select aria-label={t('admin.tanks.levelOf', { name: c.nom })} defaultValue={c.niveauId || ''} onChange={e => update(c.id, 'niveauId', e.target.value)}>
                    <option value="">—</option>
                    {niveaux.map(n => <option key={n.id} value={n.id}>{n.nom}</option>)}
                  </select>
                </td>
                <td data-label={t('admin.tanks.stand')}><input aria-label={t('admin.tanks.standHeightOf', { name: c.nom })} type="number" defaultValue={c.hauteurSupportCm} onBlur={e => update(c.id, 'hauteurSupportCm', e.target.value, e.target)} /></td>
                <td data-label={t('wizard.tanks.height')}><input aria-label={t('admin.tanks.heightOf', { name: c.nom })} type="number" min="0" placeholder={t('panel.toFillIn')} defaultValue={c.hauteurCuveCm ?? ''} onBlur={e => update(c.id, 'hauteurCuveCm', e.target.value, e.target)} /></td>
                <td data-label={t('admin.tanks.bottom')} title={t('admin.tanks.bottomHint')}>{fond === null ? t('admin.tanks.noLevel') : fond}</td>
                <td><button className="btn-icon danger" onClick={() => del(c.id)} aria-label={t('admin.tanks.remove', { name: c.nom })} title={t('admin.tanks.remove', { name: c.nom })}><Trash2 size={13} aria-hidden="true"/></button></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ─── Onglet Poulailler ───────────────────────────────────────────────────────
function TabPoulailler({ poulailler, onUpdate }) {
  const { t } = useTranslation()
  const [races, setRaces]   = useState([])
  const [allRaces, setAllRaces] = useState([])

  useEffect(() => {
    db.races.toArray().then(setAllRaces)
  }, [])

  async function addOccupant() {
    if (!poulailler) return
    const occ = [...(poulailler.occupants || []), { raceNom: 'Gasconne', ponteJour: 0.55, nom: '' }]
    await db.poulailler.update(poulailler.id, { occupants: occ }); onUpdate()
  }

  async function removeOccupant(i) {
    const occ = [...(poulailler.occupants || [])]
    occ.splice(i, 1)
    await db.poulailler.update(poulailler.id, { occupants: occ }); onUpdate()
  }

  async function updateOccupant(i, field, val) {
    const occ = [...(poulailler.occupants || [])]
    occ[i] = { ...occ[i], [field]: val }
    if (field === 'raceNom') {
      const race = allRaces.find(r => r.nom === val)
      if (race) occ[i].ponteJour = race.ponteJour
    }
    await db.poulailler.update(poulailler.id, { occupants: occ }); onUpdate()
  }

  if (!poulailler) return (
    <div className="admin-tab-content">
      <p className="panel-empty">{t('admin.coop.none')}</p>
    </div>
  )

  const ponteTotal = (poulailler.occupants || []).reduce((s, o) => s + (o.ponteJour || 0), 0)

  return (
    <div className="admin-tab-content">
      <h3>{t('panel.coop.title')}</h3>
      <div className="info-badge">
        🥚 <Trans i18nKey="admin.coop.eggs" components={{ strong: <strong /> }}
          values={{ eggs: formatNumber(ponteTotal, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }} />
        &nbsp;·&nbsp; {t('admin.coop.places', { taken: (poulailler.occupants || []).length, capacity: poulailler.capaciteMax })}
      </div>
      <div className="admin-section-header">
        <h4>{t('admin.coop.occupants')}</h4>
        <button className="btn-secondary small" onClick={addOccupant}><Plus size={14}/> {t('admin.coop.add')}</button>
      </div>
      <table className="admin-table cards-on-phone">
        <thead><tr><th>{t('admin.coop.name')}</th><th>{t('admin.coop.breed')}</th><th>{t('admin.coop.laying')}</th><th><span className="sr-only">{t('common.actions')}</span></th></tr></thead>
        <tbody>
          {(poulailler.occupants || []).map((o, i) => (
            <tr key={i}>
              <td data-label={t('admin.coop.name')}><input aria-label={t('admin.coop.nameOf', { number: i + 1 })} defaultValue={o.nom} onBlur={e => updateOccupant(i, 'nom', e.target.value)} placeholder={t('admin.coop.example')} /></td>
              <td data-label={t('admin.coop.breed')}>
                <select aria-label={t('admin.coop.breedOf', { number: i + 1 })} value={o.raceNom} onChange={e => updateOccupant(i, 'raceNom', e.target.value)}>
                  {allRaces.map(r => <option key={r.id} value={r.nom}>{r.nom}</option>)}
                </select>
              </td>
              <td data-label={t('admin.coop.laying')}>{o.ponteJour}</td>
              <td><button className="btn-icon danger" onClick={() => removeOccupant(i)} aria-label={t('admin.coop.remove', { name: o.nom || i + 1 })} title={t('admin.coop.remove', { name: o.nom || i + 1 })}><Trash2 size={13} aria-hidden="true"/></button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ─── Onglet Races de poules ──────────────────────────────────────────────────
function TabRaces() {
  const { t, i18n } = useTranslation()
  const [races, setRaces] = useState([])
  useEffect(() => { db.races.toArray().then(setRaces) }, [])

  async function update(id, field, val) {
    await db.races.update(id, { [field]: field === 'nom' || field === 'adaptation' || field === 'description' ? val : parseFloat(val) })
    db.races.toArray().then(setRaces)
  }

  async function add() {
    await db.races.add({ nom: t('admin.breeds.new'), ponteJour: 0.6, adaptation: '', rusticite: 3, description: '' })
    db.races.toArray().then(setRaces)
  }

  async function del(id) { await db.races.delete(id); db.races.toArray().then(setRaces) }

  return (
    <div className="admin-tab-content">
      <div className="admin-section-header">
        <h3>{t('admin.breeds.title')}</h3>
        <button className="btn-secondary small" onClick={add}><Plus size={14}/> {t('common.add')}</button>
      </div>
      <table className="admin-table cards-on-phone">
        <thead><tr><th>{t('admin.coop.breed')}</th><th>{t('admin.breeds.laying')}</th><th>{t('admin.breeds.hardiness')}</th><th>{t('admin.breeds.suitedTo')}</th><th><span className="sr-only">{t('common.actions')}</span></th></tr></thead>
        <tbody>
          {races.map(r => (
            <tr key={r.id}>
              <td data-label={t('admin.coop.breed')}><input aria-label={t('admin.breeds.nameOf', { name: r.nom })} defaultValue={r.nom} onBlur={e => update(r.id, 'nom', e.target.value)} /></td>
              <td data-label={t('admin.breeds.laying')}><input aria-label={t('admin.breeds.layingOf', { name: r.nom })} type="number" step="0.05" min="0" max="1" defaultValue={r.ponteJour} onBlur={e => update(r.id, 'ponteJour', e.target.value)} /></td>
              <td data-label={t('admin.breeds.hardiness')}><input aria-label={t('admin.breeds.hardinessOf', { name: r.nom })} type="number" min="1" max="5" defaultValue={r.rusticite} onBlur={e => update(r.id, 'rusticite', e.target.value)} /></td>
              <td className="cell-wide" data-label={t('admin.breeds.suitedTo')}><input aria-label={t('admin.breeds.suitedToOf', { name: r.nom })} key={i18n.language} defaultValue={suitedTo(r.adaptation)} onBlur={e => update(r.id, 'adaptation', storedSuitedTo(e.target.value))} /></td>
              <td><button className="btn-icon danger" onClick={() => del(r.id)} aria-label={t('admin.breeds.remove', { name: r.nom })} title={t('admin.breeds.remove', { name: r.nom })}><Trash2 size={13} aria-hidden="true"/></button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ─── Page Admin principale ────────────────────────────────────────────────────
const TABS = [
  { id: 'terrain', icon: MapPin },
  { id: 'niveaux', icon: Settings },
  { id: 'cuves', icon: Settings },
  { id: 'poulailler', icon: Bird },
  { id: 'plantes', icon: Sprout },
  { id: 'associations', icon: Handshake },
  { id: 'races', icon: Bird },
  { id: 'sauvegarde', icon: Archive },
]

export default function AdminPage() {
  const { t } = useTranslation()
  const { terrain, niveaux, cuves, poulailler, reloadTerrain, resetWizard, rechargerDonnees } = useApp()
  const [tab, setTab] = useState('terrain')

  return (
    <div className="admin-page">
      <div className="admin-sidebar">
        <h2 className="admin-title"><Settings size={16}/> {t('toolbar.pages.admin')}</h2>
        {TABS.map(({ id, icon: Icon }) => (
          <button
            key={id}
            className={`admin-nav-btn ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={14}/> {t(`admin.tabs.${id}`)}
          </button>
        ))}
      </div>
      <div className="admin-content">
        {tab === 'terrain'    && <TabTerrain terrain={terrain} onUpdate={reloadTerrain} resetWizard={resetWizard} />}
        {tab === 'niveaux'    && <TabNiveaux niveaux={niveaux} onUpdate={reloadTerrain} />}
        {tab === 'cuves'      && <TabCuves cuves={cuves} niveaux={niveaux} onUpdate={reloadTerrain} />}
        {tab === 'poulailler' && <TabPoulailler poulailler={poulailler} onUpdate={reloadTerrain} />}
        {tab === 'plantes'    && <TabPlantes onSaisirGel={() => setTab('terrain')} />}
        {tab === 'associations' && <TabAssociations />}
        {tab === 'races'      && <TabRaces />}
        {tab === 'sauvegarde' && <TabSauvegarde onImport={rechargerDonnees} />}
      </div>
    </div>
  )
}
