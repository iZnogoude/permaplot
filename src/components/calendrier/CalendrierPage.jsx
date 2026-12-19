import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/database'
import { calendrierCulture, tachesAVenir, COMPOST } from '../../calendrier'
import { aujourdhui } from '../../journal'
import { sourceDe } from '../../catalogue/catalogue'
import { dateGelRetenue, formaterJourMois, lireGelEnregistre } from '../../gel'
import { BORNES, lireNombre } from '../../saisie'
import RappelGel from '../gel/RappelGel'
import i18n from '../../i18n'
import { compareText, formatDate } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'
import { labels } from '../../i18n/labels'

// ─── Calendrier cultural : vue annuelle semis / plantation / récolte (CDC F1.3, #13) ───

const ETAPES = ['semisAbri', 'semis', 'repiquage', 'plantation', 'recolte']
const NOMS = labels('calendar.stages', ETAPES)
const MODES = labels('calendar.modes', ['repiquage', 'semis', 'plantation'])
const VERBES = labels('calendar.tasks', [...ETAPES, 'compost'])
const moisCourts = () => Array.from({ length: 12 }, (_, m) => formatDate(new Date(2001, m, 15), { month: 'short' }))
const FAMILLES = { semisAbri: 'semis', semis: 'semis', repiquage: 'plantation', plantation: 'plantation', recolte: 'recolte' }

function jour(iso, annee) {
  const texte = formaterJourMois(iso.slice(5))
  return iso.startsWith(`${annee}-`) ? texte : `${texte} ${iso.slice(0, 4)}`
}

function periode(e, annee) {
  if (e.ouvert) return i18n.t('calendar.from', { start: jour(e.debut, annee) })
  if (e.debut === e.fin) return i18n.t('calendar.on', { start: jour(e.debut, annee) })
  return i18n.t('calendar.range', { start: jour(e.debut, annee), end: jour(e.fin, annee) })
}

const mention = e => {
  if (e.saisie) return ` ${i18n.t('calendar.enteredDate')}`
  if (e.decalage) return ` ${i18n.t('calendar.shifted', { days: `${e.decalage > 0 ? '+' : ''}${e.decalage}` })}`
  return ''
}

// Position d'une date dans l'année, en % (bornée à l'année affichée)
function position(iso, annee) {
  const debut = Date.UTC(annee, 0, 1), fin = Date.UTC(annee + 1, 0, 1)
  const t = Date.parse(`${iso}T00:00:00Z`)
  return Math.min(100, Math.max(0, ((t - debut) / (fin - debut)) * 100))
}

// Dessin de la frise : redondant avec la liste de dates, donc masqué aux lecteurs d'écran
function Frise({ etapes, annee, gel }) {
  const reperes = [dateGelRetenue(gel), gel.premiere].filter(Boolean)
  const visibles = etapes.filter(e => e.fin >= `${annee}-01-01` && e.debut <= `${annee}-12-31`)
  return (
    <div className="frise" aria-hidden="true">
      {visibles.map(e => {
        const gauche = position(e.debut, annee)
        const largeur = position(e.fin, annee) - gauche
        return (
          <span key={e.cle} className={`barre barre-${FAMILLES[e.type]}`} title={`${NOMS[e.type]} ${periode(e, annee)}`}
            style={{ left: `${gauche}%`, width: `${Math.max(largeur, 0.8)}%` }} />
        )
      })}
      {reperes.map(d => <span key={d} className="repere-gel" style={{ left: `${position(`${annee}-${d}`, annee)}%` }} />)}
    </div>
  )
}

function Ajustement({ culture, calendrier, onFini }) {
  const { t } = useTranslation()
  const decalables = calendrier.etapes.filter(e => !e.saisie)
  const [mode, setMode] = useState(calendrier.mode ?? '')
  const [textes, setTextes] = useState(() => Object.fromEntries(decalables.map(e => [e.cle, String(e.decalage ?? 0)])))
  const [erreur, setErreur] = useState('')

  async function enregistrer(ev) {
    ev.preventDefault()
    const decalages = { ...culture.decalages }
    for (const e of decalables) {
      const r = lireNombre(textes[e.cle], BORNES.decalageJours, { entier: true })
      if (!r.ok) { setErreur(r.message); return }
      decalages[e.cle] = r.valeur
    }
    await db.cultures.update(culture.id, calendrier.modes.length > 1 ? { decalages, mode } : { decalages })
    onFini()
  }

  async function revenir() {
    await db.cultures.update(culture.id, { decalages: {} })
    onFini()
  }

  return (
    <form className="ajustement" onSubmit={enregistrer} noValidate>
      {calendrier.modes.length > 1 && (
        <label>{t('calendar.method')}
          <select value={mode} onChange={e => setMode(e.target.value)}>
            {calendrier.modes.map(m => <option key={m} value={m}>{MODES[m] ?? m}</option>)}
          </select>
        </label>
      )}
      {decalables.map(e => (
        <label key={e.cle}>{t('calendar.shift', { stage: NOMS[e.type] })}
          <input inputMode="numeric" value={textes[e.cle]} onChange={ev => setTextes(avant => ({ ...avant, [e.cle]: ev.target.value }))} />
        </label>
      ))}
      <p className="muted small">{t('calendar.shiftHint')}</p>
      {erreur && <p className="field-error" role="alert">{erreur}</p>}
      <div className="admin-actions">
        <button type="submit" className="btn-primary small">{t('calendar.saveShifts')}</button>
        <button type="button" className="btn-secondary small" onClick={revenir}>{t('calendar.reset')}</button>
        <button type="button" className="btn-ghost small" onClick={onFini}>{t('common.cancel')}</button>
      </div>
    </form>
  )
}

function Ligne({ titre, plante, culture, gel, annee }) {
  const { t } = useTranslation()
  const [ouvert, setOuvert] = useState(false)
  const calendrier = calendrierCulture({ plante, culture, gel, annee })
  const sources = [...new Set([plante.semisAbri, plante.miseEnPlace, plante.recolteJours]
    .map(v => v?.source && sourceDe(v.source)?.court).filter(Boolean))]
  const ajustable = culture && (calendrier.etapes.some(e => !e.saisie) || calendrier.modes.length > 1)
  return (
    <article className="ligne-calendrier">
      <h3>{titre}</h3>
      <Frise etapes={calendrier.etapes} annee={annee} gel={gel} />
      <ul className="etapes">
        {calendrier.etapes.map(e => (
          <li key={e.cle}>
            <span className={`pastille barre-${FAMILLES[e.type]}`} aria-hidden="true" />
            {t('calendar.stage', { stage: NOMS[e.type], period: periode(e, annee) })}{mention(e)}
          </li>
        ))}
      </ul>
      {calendrier.manques.map(m => <p key={m} className="muted small">{m}</p>)}
      {sources.length > 0 && <p className="muted small">{t('calendar.sources', { names: sources.join(t('common.separator')) })}</p>}
      {ajustable && !ouvert && (
        <button type="button" className="btn-secondary small" aria-label={t('calendar.adjustNamed', { title: titre })} onClick={() => setOuvert(true)}>
          {t('calendar.adjust')}
        </button>
      )}
      {ouvert && <Ajustement culture={culture} calendrier={calendrier} onFini={() => setOuvert(false)} />}
    </article>
  )
}

// Ce qui reste à faire ces prochaines semaines (CDC F1.10, #15)
function AFaire({ donnees }) {
  const { t } = useTranslation()
  const [semaines, setSemaines] = useState(4)
  const jour = aujourdhui()
  const annee = Number(jour.slice(0, 4))
  const taches = tachesAVenir({ ...donnees, jour, semaines })
  const nomPlante = new Map(donnees.plantes.map(p => [p.id, plantName(p)]))
  const nomPlanche = new Map(donnees.planches.map(p => [p.id, p.nom || t('plan.bed')]))

  return (
    <section className="a-faire" aria-labelledby="titre-a-faire">
      <h3 id="titre-a-faire">{t('calendar.todo')}</h3>
      <label>{t('calendar.over')}
        <select value={semaines} onChange={e => setSemaines(Number(e.target.value))}>
          {[2, 4, 8].map(n => <option key={n} value={n}>{t('calendar.weeks', { weeks: n })}</option>)}
        </select>
      </label>
      {taches.length === 0
        ? <p className="muted small">{t('calendar.nothingToDo')}</p>
        : (
          <ul>
            {taches.map(x => (
              <li key={x.cle}>
                <Trans i18nKey={x.planteId ? 'calendar.plantTask' : 'calendar.task'} components={{ strong: <strong/> }}
                  values={{ task: VERBES[x.type], plant: nomPlante.get(x.planteId), bed: nomPlanche.get(x.plancheId), period: periode(x, annee) }} />
              </li>
            ))}
          </ul>
        )}
      {taches.some(x => x.type === 'compost') && (
        <p className="muted small">
          {t('calendar.compost', { depth: COMPOST.epaisseurCm, source: sourceDe(COMPOST.source).court })}
        </p>
      )}
      <p className="muted small">{t('calendar.taskHint')}</p>
    </section>
  )
}

export default function CalendrierPage({ onSaisirGel }) {
  const { t } = useTranslation()
  const donnees = useLiveQuery(async () => ({
    cultures: await db.cultures.toArray(),
    plantes: await db.plantes.toArray(),
    planches: await db.planches.toArray(),
    gel: await lireGelEnregistre(),
    journal: await db.journal.toArray(),
  }), [])
  const [annee, setAnnee] = useState(() => new Date().getFullYear())
  const [plancheId, setPlancheId] = useState('')
  const [planteId, setPlanteId] = useState('')

  if (!donnees) return <p className="muted">{t('common.loading')}</p>
  const { cultures, plantes, planches, gel } = donnees
  const plante = new Map(plantes.map(p => [p.id, p]))
  const planche = new Map(planches.map(p => [p.id, p]))
  const courante = new Date().getFullYear()
  const annees = [...new Set([courante, courante + 1, annee, ...cultures.map(c => c.saison)])].sort()

  const lignes = cultures
    .filter(c => c.saison === annee && plante.has(c.planteId))
    .filter(c => !plancheId || c.plancheId === Number(plancheId))
    .filter(c => !planteId || c.planteId === Number(planteId))
    .map(c => ({
      cle: c.id, culture: c, plante: plante.get(c.planteId),
      titre: `${plantName(plante.get(c.planteId))} — ${planche.get(c.plancheId)?.nom || t('plan.bed')}`,
    }))
    .sort((a, b) => compareText(a.titre, b.titre))
  // Plante choisie mais cultivée nulle part : on montre quand même ses repères
  const choisie = plante.get(Number(planteId))
  if (!lignes.length && choisie && !plancheId) {
    lignes.push({ cle: 'reperes', plante: choisie, titre: t('calendar.catalogueRow', { plant: plantName(choisie) }) })
  }

  return (
    <div className="page-calendrier">
      <h2>{t('calendar.title')}</h2>
      <RappelGel onSaisir={onSaisirGel} />
      <AFaire donnees={donnees} />
      {dateGelRetenue(gel) && (
        <>
          <div className="filtres-calendrier">
            <label>{t('calendar.season')}
              <select value={annee} onChange={e => setAnnee(Number(e.target.value))}>
                {annees.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </label>
            <label>{t('calendar.bed')}
              <select value={plancheId} onChange={e => setPlancheId(e.target.value)}>
                <option value="">{t('calendar.allBeds')}</option>
                {planches.map(p => <option key={p.id} value={p.id}>{p.nom || t('plan.bed')}</option>)}
              </select>
            </label>
            <label>{t('calendar.plant')}
              <select value={planteId} onChange={e => setPlanteId(e.target.value)}>
                <option value="">{t('calendar.allPlants')}</option>
                {plantes.filter(p => !p.retiree).sort((a, b) => compareText(plantName(a), plantName(b)))
                  .map(p => <option key={p.id} value={p.id}>{plantName(p)}</option>)}
              </select>
            </label>
          </div>
          <p className="muted small">
            {t('calendar.hint')}
          </p>
          {lignes.length === 0 && (
            <p className="panel-empty">{t('calendar.empty')}</p>
          )}
          {lignes.length > 0 && (
            <div className="mois" aria-hidden="true">{moisCourts().map(m => <span key={m}>{m}</span>)}</div>
          )}
          {lignes.map(({ cle, ...l }) => <Ligne key={`${cle}-${annee}`} {...l} gel={gel} annee={annee} />)}
        </>
      )}
    </div>
  )
}
