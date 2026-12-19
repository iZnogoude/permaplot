import React, { useState, useEffect } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { useApp } from '../../AppContext'
import { db } from '../../db/database'
import { calculerPressionPlanche, controlerMateriel, decrirePression, BAR_PAR_METRE } from '../../hydraulique'
import { TYPES_MATERIEL, typeMateriel, formaterPlage } from '../../catalogue/materiel'
import { BORNES, lireChamps, texteSaisie } from '../../saisie'
import SOURCES from '../../data/sources.json'
import { NIVEAUX } from '../../catalogue/catalogue'
import i18n from '../../i18n'
import { formatNumber, formatTyped } from '../../i18n/format'
import BesoinEau from './BesoinEau'
import RestrictionsEau from './RestrictionsEau'
import { Droplets, Plus, Zap, AlertTriangle, Check, Trash2, Save } from 'lucide-react'

// « Autre » est la valeur enregistrée, quelle que soit la langue
const nomType = cle => typeMateriel(cle)?.nom ?? (cle && cle !== 'Autre' ? cle : i18n.t('equipment.other'))
const sourceDe = id => SOURCES.sources.find(s => s.id === id)

/** Repères publiés pour un type : jamais appliqués au contrôle, seulement montrés. */
function Reperes({ type }) {
  const { t } = useTranslation()
  return (
    <div className="materiel-reperes">
      {type.plages.map(p => {
        const source = sourceDe(p.source)
        const niveau = NIVEAUX[source.niveau]
        return (
          <p key={p.modele}>
            <Trans i18nKey="equipment.reference" values={{ model: p.modele, range: formaterPlage(p), stated: p.annonce }} components={{ strong: <strong /> }} />{' '}
            <span className={`niveau-badge niveau-${source.niveau}`} title={niveau.sens}>{niveau.libelle}</span>{' '}
            <a href={source.url} target="_blank" rel="noreferrer">{source.court}</a>
          </p>
        )
      })}
      {type.remarque && <p>{type.remarque}</p>}
      {type.filtreConseille && <p>{t('equipment.filter')}</p>}
    </div>
  )
}

function MaterielCard({ item, planches, onUpdate, onDelete }) {
  const { t } = useTranslation()
  const [nom, setNom]     = useState(item.nom)
  const [marque, setMar]  = useState(item.marque || '')
  const [modele, setMod]  = useState(item.modele || '')
  const [type, setType]   = useState(item.type || 'Autre')
  const [actif, setActif] = useState(item.actif !== false)
  const [specs, setSpecs] = useState(item.specs || '')
  const [min, setMin]     = useState(texteSaisie(item.pressionMinBar))
  const [max, setMax]     = useState(texteSaisie(item.pressionMaxBar))
  const [source, setSrc]  = useState(item.source || '')
  const [plancheIds, setPlancheIds] = useState(item.plancheIds ?? [])
  const [erreur, setErreur] = useState('')
  const [open, setOpen]   = useState(false)

  async function save() {
    const r = lireChamps({
      pressionMinBar: { texte: min, borne: { ...BORNES.pressionBar, libelle: t('equipment.minPressure') }, optionnel: true },
      pressionMaxBar: { texte: max, borne: { ...BORNES.pressionBar, libelle: t('equipment.maxPressure') }, optionnel: true },
    })
    if (!r.ok) return setErreur(r.message)
    const { pressionMinBar, pressionMaxBar } = r.valeurs
    if (pressionMinBar !== null && pressionMaxBar !== null && pressionMinBar > pressionMaxBar) {
      return setErreur(t('equipment.minAboveMax'))
    }
    setErreur('')
    await db.materielArrosage.update(item.id, { nom, marque, modele, type, actif, specs, ...r.valeurs, source, plancheIds })
    onUpdate()
  }

  const fiche = typeMateriel(type)
  const connu = fiche || type === 'Autre'

  return (
    <div className={`materiel-card ${actif ? '' : 'inactive'}`}>
      <button type="button" className="materiel-header" onClick={() => setOpen(p => !p)} aria-expanded={open}>
        <span className="materiel-badge">{nomType(item.type)}</span>
        <strong>{item.nom}</strong>
        <span className={`status-dot ${item.actif !== false ? 'active' : 'inactive'}`} role="img" aria-label={t(item.actif !== false ? 'equipment.inService' : 'equipment.outOfService')} />
      </button>
      {open && (
        <div className="materiel-body">
          <div className="field-row">
            <label>{t('common.name')}<input value={nom} onChange={e => setNom(e.target.value)} /></label>
            <label>{t('equipment.brand')}<input value={marque} onChange={e => setMar(e.target.value)} /></label>
            <label>{t('equipment.model')}<input value={modele} onChange={e => setMod(e.target.value)} /></label>
          </div>
          <div className="field-row">
            <label>{t('equipment.type')}
              <select value={type} onChange={e => setType(e.target.value)}>
                {!connu && <option value={type}>{t('equipment.toSpecify', { type })}</option>}
                {TYPES_MATERIEL.map(x => <option key={x.cle} value={x.cle}>{x.nom}</option>)}
                <option value="Autre">{t('equipment.other')}</option>
              </select>
            </label>
            <label className="toggle-label">
              <input type="checkbox" checked={actif} onChange={e => setActif(e.target.checked)} />
              {t('equipment.active')}
            </label>
          </div>
          {fiche && <Reperes type={fiche} />}
          <div className="field-row">
            <label>{t('equipment.minField')}<input inputMode="decimal" value={min} onChange={e => setMin(e.target.value)} /></label>
            <label>{t('equipment.maxField')}<input inputMode="decimal" value={max} onChange={e => setMax(e.target.value)} /></label>
            <label>{t('equipment.source')}<input value={source} onChange={e => setSrc(e.target.value)} placeholder={t('equipment.sourceExample')} /></label>
          </div>
          <p className="muted small">{t('equipment.hint')}</p>
          <fieldset className="materiel-planches">
            <legend>{t('equipment.beds')}</legend>
            {planches.length === 0 && <p className="muted small">{t('equipment.noBeds')}</p>}
            {planches.map(p => (
              <label key={p.id}>
                <input type="checkbox" checked={plancheIds.includes(p.id)}
                  onChange={e => setPlancheIds(prev => e.target.checked ? [...prev, p.id] : prev.filter(id => id !== p.id))} />
                {p.nom}
              </label>
            ))}
          </fieldset>
          <label>{t('equipment.notesField')}
            <textarea value={specs} onChange={e => setSpecs(e.target.value)} rows="2" placeholder={t('equipment.notesExample')} />
          </label>
          {erreur && <p className="field-error" role="alert">{erreur}</p>}
          <div className="materiel-actions">
            <button className="btn-primary small" onClick={save}><Save size={13}/> {t('equipment.save')}</button>
            <button className="btn-icon danger" onClick={onDelete} aria-label={t('equipment.removeNamed', { name: item.nom })} title={t('equipment.removeNamed', { name: item.nom })}><Trash2 size={13} aria-hidden="true"/></button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Verdict de chaque matériel en service, planche par planche et cuve par cuve. */
function ControlePlanches({ planches, materiel, raccordements }) {
  const { t } = useTranslation()
  const lignes = planches.flatMap(planche => {
    const branches = materiel.filter(m => m.actif !== false && m.plancheIds?.includes(planche.id))
    const cuves = raccordements.filter(r => r.planche.id === planche.id)
    return branches.flatMap(m => (cuves.length
      ? cuves.map(r => ({ planche, m, cuve: r.cuve, controle: controlerMateriel(r.pression, m) }))
      : [{ planche, m, cuve: null, controle: null }]))
  })

  return (
    <div className="arrosage-pression">
      <h3>{t('equipment.check')}</h3>
      {lignes.length === 0
        ? <p className="panel-empty">{t('equipment.checkHint')}</p>
        : (
          <table className="admin-table">
            <thead><tr><th>{t('water.bed')}</th><th>{t('equipment.equipment')}</th><th>{t('water.tank')}</th><th>{t('equipment.verdict')}</th></tr></thead>
            <tbody>
              {lignes.map(({ planche, m, cuve, controle }) => (
                <tr key={`${planche.id}-${m.id}-${cuve?.id ?? 0}`}>
                  <td>{planche.nom}</td>
                  <td>{m.nom}</td>
                  <td>{cuve?.nom ?? '—'}</td>
                  <td className={controle?.alerte ? 'warn-text' : ''}>
                    {!controle && t('equipment.notConnected')}
                    {controle?.alerte && <AlertTriangle size={13} aria-hidden="true" />} {controle?.explication}
                    {controle && !controle.explication && t('equipment.enough')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      }
    </div>
  )
}

export default function ArrosagePage() {
  const { t } = useTranslation()
  const { cuves, planches, niveaux, connexions } = useApp()
  const [materiel, setMateriel] = useState([])

  useEffect(() => { db.materielArrosage.toArray().then(setMateriel) }, [])

  async function addMateriel() {
    await db.materielArrosage.add({
      nom: t('equipment.new'), type: 'Autre', actif: true
    })
    db.materielArrosage.toArray().then(setMateriel)
  }

  async function delMateriel(id) {
    await db.materielArrosage.delete(id)
    db.materielArrosage.toArray().then(setMateriel)
  }

  // Stats dashboard
  const totalStockage = cuves.reduce((s, c) => s + (c.capaciteL || 0), 0)
  // Raccordements cuve → planche (table `connexions`) et pression de chacun
  const raccordements = connexions
    .filter(c => c.sourceType === 'cuve' && c.cibleType === 'planche')
    .map(c => {
      const cuve = cuves.find(x => x.id === c.sourceId)
      const planche = planches.find(x => x.id === c.cibleId)
      if (!cuve || !planche) return null
      return { cuve, planche, pression: calculerPressionPlanche({ cuve, planche, niveaux }) }
    })
    .filter(Boolean)
  const planchesAlert      = planches.filter(p => p.connexion === 'nonconn')

  return (
    <div className="arrosage-page">
      <h2 className="page-title"><Droplets size={20}/> {t('water.title')}</h2>

      {/* Dashboard stats */}
      <div className="arrosage-dashboard">
        <div className="dash-card">
          <Droplets size={24} className="dash-icon blue" />
          <div>
            <strong>{t('water.litres', { litres: formatNumber(totalStockage) })}</strong>
            <span>{t('water.storage')}</span>
          </div>
        </div>
        <div className="dash-card">
          <Zap size={24} className="dash-icon" />
          <div>
            <strong>{t('water.tanks', { count: cuves.length })}</strong>
            <span>{cuves.map(c => c.nom).join(' · ') || t('water.noTank')}</span>
          </div>
        </div>
        <div className={`dash-card ${planchesAlert.length > 0 ? 'alert' : 'ok'}`}>
          {planchesAlert.length > 0
            ? <AlertTriangle size={24} className="dash-icon warn" />
            : <Check size={24} className="dash-icon ok" />
          }
          <div>
            <strong>{t('water.alerts', { count: planchesAlert.length })}</strong>
            <span>
              {planchesAlert.length > 0
                ? t('water.notConnected', { beds: planchesAlert.map(p => p.nom).join(', ') })
                : t('water.allConnected')
              }
            </span>
          </div>
        </div>
      </div>

      {/* Schéma logique cuves → zones */}
      <div className="arrosage-schema">
        <h3>{t('water.diagram')}</h3>
        <div className="schema-flow">
          {cuves.map(c => {
            const connected = raccordements.filter(r => r.cuve.id === c.id).map(r => r.planche)
            return (
              <div key={c.id} className="schema-cuve">
                <div className="schema-node cuve">
                  💧 {c.nom}<br/>
                  <small>{t('water.litres', { litres: c.capaciteL })}</small>
                </div>
                <div className="schema-arrow">→</div>
                <div className="schema-zones">
                  {connected.length > 0
                    ? connected.map(p => (
                      <div key={p.id} className="schema-node zone">{p.nom}</div>
                    ))
                    : <div className="schema-node empty">{t('water.noZone')}</div>
                  }
                </div>
              </div>
            )
          })}
          {cuves.length === 0 && <p className="panel-empty">{t('water.noTanks')}</p>}
        </div>
      </div>

      {/* Pression disponible par planche raccordée */}
      <div className="arrosage-pression">
        <h3>{t('water.pressureByBed')}</h3>
        {raccordements.length === 0
          ? <p className="panel-empty">{t('water.noConnection')}</p>
          : (
            <table className="admin-table">
              <thead><tr><th>{t('water.bed')}</th><th>{t('water.tank')}</th><th>{t('water.pressure')}</th></tr></thead>
              <tbody>
                {raccordements.map(r => (
                  <tr key={`${r.cuve.id}-${r.planche.id}`}>
                    <td>{r.planche.nom}</td>
                    <td>{r.cuve.nom}</td>
                    <td>{decrirePression(r.pression)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
      </div>

      <ControlePlanches planches={planches} materiel={materiel} raccordements={raccordements} />

      <BesoinEau />

      {/* Liste matériel */}
      <div className="materiel-section">
        <div className="admin-section-header">
          <h3>{t('equipment.title')}</h3>
          <button className="btn-secondary small" onClick={addMateriel}><Plus size={14}/> {t('equipment.new')}</button>
        </div>
        {materiel.length === 0
          ? <p className="panel-empty">{t('equipment.empty')}</p>
          : materiel.map(m => (
            <MaterielCard
              key={m.id}
              item={m}
              planches={planches}
              onUpdate={() => db.materielArrosage.toArray().then(setMateriel)}
              onDelete={() => delMateriel(m.id)}
            />
          ))
        }
      </div>

      {/* Info pression */}
      <div className="arrosage-info-box">
        <strong>⚡ {t('water.gravity.title')}</strong>
        <ul>
          <li>{t('water.gravity.metre', { bar: formatTyped(BAR_PAR_METRE) })}</li>
          <li>{t('water.gravity.height')}</li>
          <li>{t('water.gravity.levels')}</li>
          <li>{t('water.gravity.minimum')}</li>
        </ul>
      </div>

      <RestrictionsEau />
    </div>
  )
}
