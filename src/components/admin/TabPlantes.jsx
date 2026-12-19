import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trans, useTranslation } from 'react-i18next'
import { Plus, ArrowLeft, Pencil, RotateCcw, Trash2, Undo2, X } from 'lucide-react'
import { db } from '../../db/database'
import {
  CHAMPS_SOURCES, corrigerPlante, retablirPlante, sourceDe, niveauDe, NIVEAU_NON_SOURCE, NIVEAUX,
} from '../../catalogue/catalogue'
import {
  plage, miseEnPlace, germination, kc, recolte, valeurSimple,
  GROUPES_ROTATION, RUSTICITES, MODES,
} from '../../catalogue/format'
import i18n from '../../i18n'
import { compareText, formatTyped } from '../../i18n/format'
import { familyName, plantName, plantNote, storedFamily } from '../../i18n/sheets'
import { BORNES, lireNombre } from '../../saisie'
import RappelGel from '../gel/RappelGel'
import SantePlante from '../sante/FichesSante'

// ─── Onglet Plantes : catalogue sourcé et plantes du jardinier (CDC F1.2, #9) ──

const t = (cle, valeurs) => i18n.t(cle, valeurs)

// Champs d'une fiche (libellés : `plants.fields` des locales) et leur mise en forme
const LIGNES = [
  ['nomScientifique', v => <em>{v.valeur}</em>],
  ['famille', v => familyName(v.valeur)],
  ['groupeRotation', v => valeurSimple('groupeRotation', v.valeur)],
  ['frileuse', v => valeurSimple('frileuse', v.valeur)],
  ['rusticite', v => valeurSimple('rusticite', v.valeur)],
  ['germination', germination],
  ['semisAbri', v => t('plants.values.beforePlantingOut', { duration: plage(v.semaines, t('units.semaines')) })],
  ['miseEnPlace', v => v.options.map(miseEnPlace).join(t('plants.values.or'))],
  ['espacementCm', v => plage(v, 'cm')],
  ['profondeurCm', v => plage(v, 'cm')],
  ['leveeJours', v => plage(v, t('units.jours'))],
  ['recolteJours', recolte],
  ['kc', kc],
]

const CHAMPS_CONNUS = new Set(['id', 'cle', 'nom', 'origine', 'modifie', 'retiree', 'notes', ...CHAMPS_SOURCES])
const parNom = (a, b) => compareText(plantName(a), plantName(b))
const famille = p => familyName((typeof p.famille === 'object' ? p.famille?.valeur : p.famille) || '—')
const frileuse = p => (typeof p.frileuse === 'object' && p.frileuse ? valeurSimple('frileuse', p.frileuse.valeur) : '—')
function origine(p) {
  const origin = t(p.origine !== 'catalogue' ? 'plants.origin.yours' : p.modifie ? 'plants.origin.corrected' : 'plants.origin.catalogue')
  return p.retiree ? t('plants.removed', { origin }) : origin
}

function Niveau({ niveau }) {
  if (!niveau) return null
  const classe = Object.keys(NIVEAUX).find(k => NIVEAUX[k] === niveau) ?? 'non-source'
  return <span className={`niveau-badge niveau-${classe}`} title={niveau.sens}>{niveau.libelle}</span>
}

function LigneFiche({ plante, champ, rendu }) {
  const v = plante[champ]
  let valeur, source = null, niveau = null
  const options = typeof plante.miseEnPlace === 'object' ? plante.miseEnPlace?.options : null
  if ((v === undefined || v === null) && champ === 'semisAbri' && options?.length && !options.some(o => o.mode === 'repiquage')) {
    valeur = <span className="muted">{t('plants.notApplicable')}</span>
  } else if (v === undefined || v === null) {
    valeur = <span className="muted">{t(plante.origine === 'catalogue' ? 'plants.notInSources' : 'common.notProvided')}</span>
  } else if (typeof v !== 'object' || !v.source) {
    const unite = typeof v === 'number' ? (champ.endsWith('Cm') ? ' cm' : champ.endsWith('Jours') ? ` ${t('units.jours')}` : '') : ''
    const brute = v.valeur ?? v
    valeur = `${typeof brute === 'number' ? formatTyped(brute) : String(brute)}${unite}`
    source = t('plants.oldData')
    niveau = NIVEAU_NON_SOURCE
  } else {
    valeur = <>{rendu(v)}{v.note && <span className="muted small"> — {plantNote(plante, champ)}</span>}</>
    const s = sourceDe(v.source)
    source = s ? <span title={s.auteur ? `${s.titre} — ${s.auteur}` : s.titre}>{s.court ?? s.titre}</span> : v.source
    niveau = niveauDe(v.source)
  }
  return (
    <tr>
      <th scope="row">{t(`plants.fields.${champ}`)}</th>
      <td>{valeur}</td>
      <td className="muted" data-label={t('plants.columns.source')}>{source}</td>
      <td data-label={t('plants.columns.evidence')}><Niveau niveau={niveau} /></td>
    </tr>
  )
}

function FichePlante({ plante, onRetour, onCorriger, onSaisirGel }) {
  const { t } = useTranslation()
  const [confirmer, setConfirmer] = useState(null) // 'retrait' | 'suppression'
  const [refus, setRefus] = useState('')
  const anciennes = Object.entries(plante).filter(([k, v]) => !CHAMPS_CONNUS.has(k) && v !== null && v !== undefined)

  async function retirer(retiree) {
    await db.plantes.update(plante.id, { retiree })
    setConfirmer(null)
    if (retiree) onRetour()
  }
  async function supprimer() {
    // Une plante notée au journal ne se supprime pas : le bilan des récoltes perdrait son nom
    if (await db.journal.where('planteId').equals(plante.id).count()) {
      setRefus(t('plants.inJournal'))
      setConfirmer(null)
      return
    }
    // Une plante cultivée ne se supprime pas : ses cultures perdraient leur nom
    if (await db.cultures.where('planteId').equals(plante.id).count()) {
      setRefus(t('plants.inCrops'))
      setConfirmer(null)
      return
    }
    await db.plantes.delete(plante.id)
    onRetour()
  }

  return (
    <div className="admin-tab-content">
      <div className="admin-actions">
        <button className="btn-ghost" onClick={onRetour}><ArrowLeft size={14} aria-hidden="true"/> {t('plants.backToList')}</button>
      </div>
      <div className="admin-section-header">
        <h3 className="fiche-titre">{plantName(plante)}</h3>
        <span className="info-badge">{origine(plante)}</span>
      </div>
      <RappelGel onSaisir={onSaisirGel} />
      <table className="admin-table fiche-plante cards-on-phone">
        <thead><tr><th scope="col">{t('plants.columns.field')}</th><th scope="col">{t('plants.columns.value')}</th><th scope="col">{t('plants.columns.source')}</th><th scope="col">{t('plants.columns.evidence')}</th></tr></thead>
        <tbody>
          {LIGNES.map(([champ, rendu]) => (
            <LigneFiche key={champ} plante={plante} champ={champ} rendu={rendu} />
          ))}
        </tbody>
      </table>
      {plante.notes && <p className="muted small">{t('plants.notes', { notes: plante.notes })}</p>}
      {anciennes.length > 0 && (
        <section aria-labelledby="anciennes-donnees" className="info-badge anciennes-donnees">
          <h4 id="anciennes-donnees">{t('plants.oldTitle')}</h4>
          <p className="small">{t('plants.oldHint')}</p>
          <ul className="small">
            {anciennes.map(([k, v]) => (
              <li key={k}><Trans i18nKey="plants.oldValue" values={{ field: k, value: String(v) }} components={{ field: <code /> }} /></li>
            ))}
          </ul>
        </section>
      )}
      {/* not translated yet */}
      <SantePlante planteId={plante.id} niveau="h4" />
      <div className="admin-actions">
        <button className="btn-secondary" onClick={onCorriger}><Pencil size={14} aria-hidden="true"/> {t('plants.correct')}</button>
        {plante.origine === 'catalogue' && plante.modifie && (
          <button className="btn-secondary" onClick={() => retablirPlante(db, plante.id)}>
            <RotateCcw size={14} aria-hidden="true"/> {t('plants.restore')}
          </button>
        )}
        {plante.origine === 'catalogue' && plante.retiree && (
          <button className="btn-secondary" onClick={() => retirer(false)}><Undo2 size={14} aria-hidden="true"/> {t('plants.putBack')}</button>
        )}
        {plante.origine === 'catalogue' && !plante.retiree && !confirmer && (
          <button className="btn-ghost" onClick={() => setConfirmer('retrait')}><X size={14} aria-hidden="true"/> {t('plants.remove')}</button>
        )}
        {plante.origine !== 'catalogue' && !confirmer && (
          <button className="btn-ghost" onClick={() => setConfirmer('suppression')}><Trash2 size={14} aria-hidden="true"/> {t('plants.delete')}</button>
        )}
      </div>
      {refus && <p className="field-error" role="alert">{refus}</p>}
      {confirmer && (
        <div className="sauvegarde-confirmation" role="group" aria-label={t('plants.confirmation')}>
          <p className="warn-text small">
            {t(confirmer === 'retrait' ? 'plants.removeHint' : 'plants.deleteHint')}
          </p>
          <div className="admin-actions">
            {confirmer === 'retrait'
              ? <button className="btn-primary danger" onClick={() => retirer(true)}>{t('plants.confirmRemove')}</button>
              : <button className="btn-primary danger" onClick={supprimer}>{t('plants.confirmDelete')}</button>}
            <button className="btn-ghost" onClick={() => setConfirmer(null)}>{t('common.cancel')}</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── formulaire ──────────────────────────────────────────────────────────────
const txt = v => (v === undefined || v === null ? '' : typeof v === 'number' ? formatTyped(v) : String(v))
const objet = v => (v && typeof v === 'object' ? v : null)

/** Champs texte du formulaire, groupés par valeur sourcée. */
function etatInitial(p) {
  const g = objet(p.germination), sa = objet(p.semisAbri), e = objet(p.espacementCm), pr = objet(p.profondeurCm)
  const l = objet(p.leveeJours), r = objet(p.recolteJours), k = objet(p.kc)
  return {
    nom: p.nom ? plantName(p) : '',
    notes: p.notes ?? '',
    nomScientifique: { valeur: objet(p.nomScientifique)?.valeur ?? '' },
    famille: { valeur: familyName(objet(p.famille)?.valeur ?? (typeof p.famille === 'string' ? p.famille : '')) },
    groupeRotation: { valeur: objet(p.groupeRotation)?.valeur ?? '' },
    frileuse: { valeur: objet(p.frileuse) ? (p.frileuse.valeur ? 'oui' : 'non') : '' },
    rusticite: { valeur: objet(p.rusticite)?.valeur ?? '' },
    germination: { min: txt(g?.min), optimum: txt(g?.optimum) },
    semisAbri: { min: txt(sa?.semaines?.min), max: txt(sa?.semaines?.max) },
    miseEnPlace: (objet(p.miseEnPlace)?.options ?? []).map(o => ({
      mode: o.mode,
      repere: o.semaines ? 'semaines' : o.solMinC !== undefined ? 'sol' : 'sol-degele',
      min: txt(o.semaines?.min), max: txt(o.semaines?.max), sol: txt(o.solMinC),
    })),
    espacementCm: { min: txt(e?.min), max: txt(e?.max) },
    profondeurCm: { min: txt(pr?.min), max: txt(pr?.max) },
    leveeJours: { min: txt(l?.min), max: txt(l?.max) },
    recolteJours: { min: txt(r?.min), max: txt(r?.max), depuis: r?.depuis ?? 'semis' },
    kc: { ini: txt(k?.ini), mid: txt(k?.mid), endMin: txt(k?.end?.min), endMax: txt(k?.end?.max) },
  }
}

class Refus extends Error {}
const vide = s => String(s ?? '').trim() === ''
function nombre(texte, borne, optionnel = true) {
  const r = lireNombre(texte, borne, { optionnel })
  if (!r.ok) throw new Refus(r.message)
  return r.valeur
}
function intervalle({ min, max }, borne, cleLibelle) {
  if (vide(min) && vide(max)) return null
  const a = nombre(vide(min) ? max : min, borne, false)
  const b = nombre(vide(max) ? min : max, borne, false)
  if (a > b) throw new Refus(t('plants.form.errors.order', { label: t(`plants.form.${cleLibelle}`) }))
  return { min: a, max: b }
}

/** Valeur (sans source) d'un groupe de champs, ou null s'il est vide. */
const LECTEURS = {
  nomScientifique: e => (vide(e.valeur) ? null : { valeur: e.valeur.trim() }),
  famille: e => (vide(e.valeur) ? null : { valeur: storedFamily(e.valeur) }),
  groupeRotation: e => (e.valeur ? { valeur: e.valeur } : null),
  frileuse: e => (e.valeur ? { valeur: e.valeur === 'oui' } : null),
  rusticite: e => (e.valeur ? { valeur: e.valeur } : null),
  germination: e => {
    if (vide(e.min) && vide(e.optimum)) return null
    if (vide(e.min)) throw new Refus(t('plants.form.errors.germination'))
    const g = { min: nombre(e.min, BORNES.temperatureSolC, false) }
    if (!vide(e.optimum)) g.optimum = nombre(e.optimum, BORNES.temperatureSolC)
    return g
  },
  semisAbri: e => {
    const s = intervalle(e, BORNES.semainesSemisAbri, 'semisAbri.name')
    return s && { semaines: s }
  },
  miseEnPlace: options => {
    if (!options.length) return null
    return {
      options: options.map((o, i) => {
        const r = { mode: o.mode }
        if (o.repere === 'semaines') {
          if (vide(o.min)) throw new Refus(t('plants.form.errors.weeks', { number: i + 1 }))
          const min = nombre(o.min, BORNES.semainesGelee, false)
          const max = vide(o.max) ? null : nombre(o.max, BORNES.semainesGelee)
          if (max !== null && min > max) throw new Refus(t('plants.form.errors.startEnd', { number: i + 1 }))
          r.semaines = { min, max }
        } else if (o.repere === 'sol') r.solMinC = nombre(o.sol, BORNES.temperatureSolC, false)
        else r.condition = 'sol-degele'
        return r
      }),
    }
  },
  espacementCm: e => intervalle(e, BORNES.espacementPlanteCm, 'espacementCm.name'),
  profondeurCm: e => intervalle(e, BORNES.profondeurSemisCm, 'profondeurCm.name'),
  leveeJours: e => intervalle(e, BORNES.dureeLeveeJours, 'leveeJours.name'),
  recolteJours: e => {
    const r = intervalle(e, BORNES.dureeRecolteJours, 'recolteJours.name')
    return r && { ...r, depuis: e.depuis }
  },
  kc: e => {
    if ([e.ini, e.mid, e.endMin, e.endMax].every(vide)) return null
    const k = {}
    if (!vide(e.ini)) k.ini = nombre(e.ini, BORNES.coefficientCultural)
    if (!vide(e.mid)) k.mid = nombre(e.mid, BORNES.coefficientCultural)
    const fin = intervalle({ min: e.endMin, max: e.endMax }, BORNES.coefficientCultural, 'kcEnd')
    if (fin) k.end = fin
    return k
  },
}

const REPERES = ['semaines', 'sol', 'sol-degele']
const DEPUIS = ['semis', 'repiquage', 'plantation']

function Intervalle({ champ, valeur, onChange }) {
  return (
    <div className="field-row">
      <label>{t(`plants.form.${champ}.min`)}
        <input inputMode="decimal" value={valeur.min} onChange={e => onChange({ ...valeur, min: e.target.value })} />
      </label>
      <label>{t(`plants.form.${champ}.max`)}
        <input inputMode="decimal" value={valeur.max} onChange={e => onChange({ ...valeur, max: e.target.value })} />
      </label>
    </div>
  )
}

function FormulairePlante({ plante, onFini, onAnnuler }) {
  const { t } = useTranslation()
  const [initial] = useState(() => etatInitial(plante ?? {}))
  const [etat, setEtat] = useState(initial)
  const [erreur, setErreur] = useState('')
  const maj = (champ, valeur) => setEtat(e => ({ ...e, [champ]: valeur }))
  const majOption = (i, ch) => maj('miseEnPlace', etat.miseEnPlace.map((o, j) => (j === i ? { ...o, ...ch } : o)))

  async function enregistrer(ev) {
    ev.preventDefault()
    try {
      if (vide(etat.nom)) throw new Refus(t('plants.form.errors.name'))
      const changements = {}
      if (etat.nom.trim() !== initial.nom) changements.nom = etat.nom.trim()
      if (etat.notes.trim() !== initial.notes) changements.notes = etat.notes.trim() || null
      for (const [champ, lire] of Object.entries(LECTEURS)) {
        const valeur = lire(etat[champ]) // lu même inchangé : une saisie invalide est refusée
        if (JSON.stringify(etat[champ]) !== JSON.stringify(initial[champ])) changements[champ] = valeur
      }
      setErreur('')
      let id = plante?.id
      if (!id) id = await db.plantes.add({ nom: changements.nom, origine: 'jardinier' })
      if (Object.keys(changements).length) await corrigerPlante(db, id, changements)
      onFini(id)
    } catch (e) {
      if (e instanceof Refus) setErreur(e.message)
      else throw e
    }
  }

  return (
    <form className="admin-tab-content" onSubmit={enregistrer} noValidate>
      <h3>{plante ? t('plants.form.editTitle', { name: plantName(plante) }) : t('plants.form.newTitle')}</h3>
      {plante?.origine === 'catalogue' && (
        <p className="muted small">
          {t('plants.form.hint')}
        </p>
      )}
      <div className="admin-fields">
        <div className="field-row">
          <label>{t('common.name')}<input value={etat.nom} onChange={e => maj('nom', e.target.value)} /></label>
          <label>{t('plants.fields.nomScientifique')}<input value={etat.nomScientifique.valeur} onChange={e => maj('nomScientifique', { valeur: e.target.value })} /></label>
          <label>{t('plants.fields.famille')}<input value={etat.famille.valeur} onChange={e => maj('famille', { valeur: e.target.value })} /></label>
        </div>
        <div className="field-row">
          <label>{t('plants.fields.groupeRotation')}
            <select value={etat.groupeRotation.valeur} onChange={e => maj('groupeRotation', { valeur: e.target.value })}>
              <option value="">{t('common.notProvided')}</option>
              {Object.entries(GROUPES_ROTATION).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>{t('plants.fields.frileuse')}
            <select value={etat.frileuse.valeur} onChange={e => maj('frileuse', { valeur: e.target.value })}>
              <option value="">{t('common.notProvided')}</option><option value="oui">{t('common.yes')}</option><option value="non">{t('common.no')}</option>
            </select>
          </label>
          <label>{t('plants.fields.rusticite')}
            <select value={etat.rusticite.valeur} onChange={e => maj('rusticite', { valeur: e.target.value })}>
              <option value="">{t('common.notProvided')}</option>
              {Object.entries(RUSTICITES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
        <div className="field-row">
          <label>{t('plants.form.germinationMin')}
            <input inputMode="decimal" value={etat.germination.min} onChange={e => maj('germination', { ...etat.germination, min: e.target.value })} />
          </label>
          <label>{t('plants.form.germinationBest')}
            <input inputMode="decimal" value={etat.germination.optimum} onChange={e => maj('germination', { ...etat.germination, optimum: e.target.value })} />
          </label>
        </div>
        <Intervalle champ="semisAbri" valeur={etat.semisAbri} onChange={v => maj('semisAbri', v)} />

        <fieldset className="fieldset-plante">
          <legend>{t('plants.form.outdoors')}</legend>
          {etat.miseEnPlace.map((o, i) => (
            <div className="field-row" key={i}>
              <label>{t('plants.form.method', { number: i + 1 })}
                <select value={o.mode} onChange={e => majOption(i, { mode: e.target.value })}>
                  {Object.entries(MODES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label>{t('plants.form.timing', { number: i + 1 })}
                <select value={o.repere} onChange={e => majOption(i, { repere: e.target.value })}>
                  {REPERES.map(r => <option key={r} value={r}>{t(`plants.form.timings.${r}`)}</option>)}
                </select>
              </label>
              {o.repere === 'semaines' && <>
                <label>{t('plants.form.start', { number: i + 1 })}<input inputMode="decimal" value={o.min} onChange={e => majOption(i, { min: e.target.value })} /></label>
                <label>{t('plants.form.end', { number: i + 1 })}<input inputMode="decimal" value={o.max} onChange={e => majOption(i, { max: e.target.value })} /></label>
              </>}
              {o.repere === 'sol' && (
                <label>{t('plants.form.soilMin', { number: i + 1 })}<input inputMode="decimal" value={o.sol} onChange={e => majOption(i, { sol: e.target.value })} /></label>
              )}
              <button type="button" className="btn-icon danger" aria-label={t('plants.form.removeMethod', { number: i + 1 })} title={t('plants.form.removeMethod', { number: i + 1 })}
                onClick={() => maj('miseEnPlace', etat.miseEnPlace.filter((_, j) => j !== i))}>
                <Trash2 size={13} aria-hidden="true"/>
              </button>
            </div>
          ))}
          <div>
            <button type="button" className="btn-secondary small"
              onClick={() => maj('miseEnPlace', [...etat.miseEnPlace, { mode: 'semis', repere: 'semaines', min: '', max: '', sol: '' }])}>
              <Plus size={14} aria-hidden="true"/> {t('plants.form.addMethod')}
            </button>
          </div>
        </fieldset>

        <Intervalle champ="espacementCm" valeur={etat.espacementCm} onChange={v => maj('espacementCm', v)} />
        <Intervalle champ="profondeurCm" valeur={etat.profondeurCm} onChange={v => maj('profondeurCm', v)} />
        <Intervalle champ="leveeJours" valeur={etat.leveeJours} onChange={v => maj('leveeJours', v)} />
        <div className="field-row">
          <Intervalle champ="recolteJours" valeur={etat.recolteJours} onChange={v => maj('recolteJours', v)} />
          <label>{t('plants.form.since')}
            <select value={etat.recolteJours.depuis} onChange={e => maj('recolteJours', { ...etat.recolteJours, depuis: e.target.value })}>
              {DEPUIS.map(d => <option key={d} value={d}>{t(`plants.form.sinceOptions.${d}`)}</option>)}
            </select>
          </label>
        </div>
        <div className="field-row">
          <label>{t('plants.form.kcStart')}<input inputMode="decimal" value={etat.kc.ini} onChange={e => maj('kc', { ...etat.kc, ini: e.target.value })} /></label>
          <label>{t('plants.form.kcMid')}<input inputMode="decimal" value={etat.kc.mid} onChange={e => maj('kc', { ...etat.kc, mid: e.target.value })} /></label>
          <label>{t('plants.form.kcEndMin')}<input inputMode="decimal" value={etat.kc.endMin} onChange={e => maj('kc', { ...etat.kc, endMin: e.target.value })} /></label>
          <label>{t('plants.form.kcEndMax')}<input inputMode="decimal" value={etat.kc.endMax} onChange={e => maj('kc', { ...etat.kc, endMax: e.target.value })} /></label>
        </div>
        <label>{t('plants.form.notes')}<textarea rows={2} value={etat.notes} onChange={e => maj('notes', e.target.value)} /></label>
      </div>
      {erreur && <p className="field-error" role="alert">{erreur}</p>}
      <div className="admin-actions">
        <button type="submit" className="btn-primary">{t('common.save')}</button>
        <button type="button" className="btn-ghost" onClick={onAnnuler}>{t('common.cancel')}</button>
      </div>
    </form>
  )
}

// ─── onglet ──────────────────────────────────────────────────────────────────
export default function TabPlantes({ onSaisirGel }) {
  const { t } = useTranslation()
  const plantes = useLiveQuery(() => db.plantes.toArray(), [], null)
  const [vue, setVue] = useState({ type: 'liste' }) // liste | fiche | edition | ajout
  const [recherche, setRecherche] = useState('')
  const [retirees, setRetirees] = useState(false)

  if (plantes === null) return <div className="admin-tab-content"><p className="muted">{t('common.loading')}</p></div>
  const courante = vue.id ? plantes.find(p => p.id === vue.id) : null

  if (vue.type === 'ajout') {
    return <FormulairePlante onFini={id => setVue({ type: 'fiche', id })} onAnnuler={() => setVue({ type: 'liste' })} />
  }
  if (vue.type === 'edition' && courante) {
    return <FormulairePlante plante={courante} onFini={id => setVue({ type: 'fiche', id })} onAnnuler={() => setVue({ type: 'fiche', id: courante.id })} />
  }
  if (vue.type === 'fiche' && courante) {
    return <FichePlante plante={courante} onSaisirGel={onSaisirGel} onRetour={() => setVue({ type: 'liste' })} onCorriger={() => setVue({ type: 'edition', id: courante.id })} />
  }

  const filtre = recherche.trim().toLocaleLowerCase()
  const visibles = plantes
    .filter(p => retirees || !p.retiree)
    .filter(p => !filtre || [plantName(p), p.nom].some(n => n.toLocaleLowerCase().includes(filtre)))
    .sort(parNom)

  return (
    <div className="admin-tab-content">
      <div className="admin-section-header">
        <h3>{t('plants.title')}</h3>
        <button className="btn-secondary small" onClick={() => setVue({ type: 'ajout' })}><Plus size={14} aria-hidden="true"/> {t('plants.add')}</button>
      </div>
      <p className="muted small">
        {t('plants.intro')}
      </p>
      <div className="field-row">
        <label>{t('plants.search')}
          <input type="search" value={recherche} onChange={e => setRecherche(e.target.value)} />
        </label>
        <label className="toggle-label">
          <input type="checkbox" checked={retirees} onChange={e => setRetirees(e.target.checked)} />
          {t('plants.showRemoved')}
        </label>
      </div>
      <table className="admin-table">
        <thead><tr><th scope="col">{t('common.name')}</th><th scope="col">{t('plants.columns.family')}</th><th scope="col">{t('plants.fields.frileuse')}</th><th scope="col">{t('plants.columns.origin')}</th></tr></thead>
        <tbody>
          {visibles.map(p => (
            <tr key={p.id}>
              <td>
                <button className="btn-lien" onClick={() => setVue({ type: 'fiche', id: p.id })} aria-label={t('plants.open', { name: plantName(p) })}>{plantName(p)}</button>
              </td>
              <td>{famille(p)}</td>
              <td>{frileuse(p)}</td>
              <td className="muted">{origine(p)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {visibles.length === 0 && <p className="panel-empty">{t('plants.noMatch')}</p>}
    </div>
  )
}
