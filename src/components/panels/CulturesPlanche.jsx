import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, Trash2, Plus, Save, TriangleAlert } from 'lucide-react'
import { db } from '../../db/database'
import { sourceDe, NIVEAUX, NIVEAU_NON_SOURCE } from '../../catalogue/catalogue'
import { MECANISMES, formulation, alertesAssociation } from '../../catalogue/associations'
import { lireCulture, lireDistanceVoisinage } from '../../cultures'
import { GROUPES_ROTATION } from '../../catalogue/format'
import { alerteRotation, familleDe, historiqueRotation, lireCycle } from '../../rotation'
import { compareText, formatDay, formatTyped } from '../../i18n/format'
import { familyName, plantName } from '../../i18n/sheets'

// ─── Onglet Cultures d'une planche (CDC F1.1, F1.4 ; #12) ────────────────────

const parNom = (a, b) => compareText(plantName(a), plantName(b))

const SAISIE_VIDE = () => ({
  planteId: '', saison: String(new Date().getFullYear()),
  dateSemis: '', datePlantation: '', quantite: '', surfaceM2: '',
})
const enSaisie = c => Object.fromEntries(Object.keys(SAISIE_VIDE()).map(k => [k, c[k] === null || c[k] === undefined ? '' : String(c[k])]))

const detail = (c, t) => [
  c.dateSemis && t('crops.sownOn', { date: formatDay(c.dateSemis) }),
  c.datePlantation && t('crops.plantedOn', { date: formatDay(c.datePlantation) }),
  c.quantite && t('crops.plants', { count: c.quantite }),
  c.surfaceM2 && `${formatTyped(c.surfaceM2)} m²`,
].filter(Boolean).join(' · ')

function Alertes({ alertes, nomPlante, role }) {
  const { t } = useTranslation()
  if (!alertes.length) return null
  return (
    <div className="alertes-association" role={role}>
      {alertes.map(({ association: a, autrePlanteId, planche, voisine }) => {
        const niveau = a.niveau ? NIVEAUX[a.niveau] : NIVEAU_NON_SOURCE
        const source = a.source ? sourceDe(a.source) : null
        return (
          <div key={`${a.id}-${planche.id}-${autrePlanteId}`} className={`alerte-association alerte-${a.niveau ?? 'non-source'}`}>
            <p>
              <TriangleAlert size={12} aria-hidden="true"/>{' '}
              <strong>{t('associations.bad', { plant: nomPlante(autrePlanteId) })}</strong>{' '}
              {voisine ? t('associations.neighbourBed', { bed: planche.nom || t('plan.bed') }) : t('associations.sameBed')}
            </p>
            <p><span className={`niveau-badge niveau-${a.niveau ?? 'non-source'}`} title={niveau.sens}>{niveau.libelle}</span></p>
            <p>{formulation(a)}</p>
            <p className="muted">{t('associations.mechanism', { mechanism: a.mecanisme ? MECANISMES[a.mecanisme] : t('associations.mechanismUnknown') })}</p>
            {source && <p className="muted">{t('common.source', { name: source.court })}</p>}
          </div>
        )
      })}
    </div>
  )
}

function AlerteRotation({ alerte, nomPlante, cycle, role }) {
  const { t } = useTranslation()
  if (!alerte) return null
  const source = sourceDe('rhs-rotation')
  const revient = alerte.famille ? familyName(alerte.famille) : t('rotation.group', { group: GROUPES_ROTATION[alerte.groupe] })
  return (
    <div className="alertes-association" role={role}>
      <div className="alerte-association">
        <p>
          <TriangleAlert size={12} aria-hidden="true"/>{' '}
          <Trans i18nKey="rotation.tooSoon" components={{ strong: <strong/> }}
            values={{ what: revient, year: alerte.derniereSaison, plants: alerte.planteIds.map(nomPlante).join(', ') }} />
        </p>
        <p>{t('rotation.wait', { cycle, year: alerte.saisonConseillee })}</p>
        <p><span className={`niveau-badge niveau-${source.niveau}`} title={NIVEAUX[source.niveau].sens}>{NIVEAUX[source.niveau].libelle}</span></p>
        <p className="muted">{t('common.source', { name: source.court })}</p>
      </div>
    </div>
  )
}

// Familles passées sur la planche, d'après les cultures et le journal (#16)
function Historique({ historique, plantes, nomPlante }) {
  const { t } = useTranslation()
  if (!historique.length) return null
  const familles = ids => {
    const groupes = new Map()
    for (const id of ids) {
      const nomFamille = familleDe(plantes.get(id))
      const f = nomFamille ? familyName(nomFamille) : t('crops.unknownFamily')
      groupes.set(f, [...(groupes.get(f) ?? []), nomPlante(id)])
    }
    return [...groupes].map(([f, noms]) => `${f} (${noms.join(', ')})`).join(t('common.separator'))
  }
  return (
    <section className="historique-planche" aria-labelledby="titre-historique">
      <span id="titre-historique" className="editor-sublabel">{t('crops.history')}</span>
      {historique.map(h => (
        <p key={h.saison}>
          <Trans i18nKey="crops.historyLine" values={{ season: h.saison, families: familles(h.planteIds) }} components={{ strong: <strong/> }} />
        </p>
      ))}
    </section>
  )
}

export default function CulturesPlanche({ planche, planches }) {
  const { t } = useTranslation()
  const donnees = useLiveQuery(async () => ({
    cultures: await db.cultures.toArray(),
    plantes: await db.plantes.toArray(),
    associations: await db.associations.toArray(),
    distanceCm: await lireDistanceVoisinage(),
    journal: await db.journal.toArray(),
    cycle: await lireCycle(),
  }), [])
  const [saisie, setSaisie] = useState(SAISIE_VIDE)
  const [modifiee, setModifiee] = useState(null) // id de la culture en cours de modification
  const [erreur, setErreur] = useState('')

  if (!donnees) return <p className="editor-hint">{t('common.loading')}</p>
  const { cultures, plantes, associations, distanceCm, journal, cycle } = donnees
  const parId = new Map(plantes.map(p => [p.id, p]))
  const nomPlante = id => plantName(parId.get(id) ?? { nom: t('crops.deletedPlant') })
  const ici = cultures.filter(c => c.plancheId === planche.id)
    .sort((a, b) => b.saison - a.saison || compareText(nomPlante(a.planteId), nomPlante(b.planteId)))
  const alertesDe = (planteId, saison) => alertesAssociation({
    planteId, saison, plancheId: planche.id, planches, cultures, associations, distanceCm, plantes,
  })

  // La culture en cours de modification ne compte pas dans son propre historique
  const rotationDe = (planteId, saison, sauf) => alerteRotation({
    plancheId: planche.id, planteId, saison, cycle, plantes, journal,
    cultures: cultures.filter(c => c.id !== sauf),
  })

  // Alerte avant l'enregistrement, dès que la plante et la saison sont choisies
  const alertesSaisie = saisie.planteId ? alertesDe(Number(saisie.planteId), Number(saisie.saison)) : []

  const champ = nom => ({ value: saisie[nom], onChange: e => setSaisie(s => ({ ...s, [nom]: e.target.value })) })

  function finir() {
    setSaisie(SAISIE_VIDE())
    setModifiee(null)
    setErreur('')
  }

  async function enregistrer(ev) {
    ev.preventDefault()
    const r = lireCulture(saisie)
    if (!r.ok) { setErreur(r.message); return }
    if (modifiee) await db.cultures.update(modifiee, r.valeur)
    else await db.cultures.add({ ...r.valeur, plancheId: planche.id })
    finir()
  }

  async function retirer(id) {
    await db.cultures.delete(id)
    if (modifiee === id) finir()
  }

  return (
    <div className="editor-fields cultures-planche">
      {ici.length === 0
        ? <p className="editor-hint">{t('crops.none')}</p>
        : (
          <ul className="liste-cultures">
            {ici.map(c => {
              const nom = `${nomPlante(c.planteId)} ${c.saison}`
              return (
                <li key={c.id}>
                  <div className="culture-ligne">
                    <span><strong>{nomPlante(c.planteId)}</strong> — {c.saison}</span>
                    <button type="button" className="btn-icon" aria-label={t('crops.editNamed', { name: nom })} title={t('common.edit')}
                      onClick={() => { setModifiee(c.id); setSaisie(enSaisie(c)); setErreur('') }}>
                      <Pencil size={12} aria-hidden="true"/>
                    </button>
                    <button type="button" className="btn-icon danger" aria-label={t('crops.removeNamed', { name: nom })} title={t('common.remove')}
                      onClick={() => retirer(c.id)}>
                      <Trash2 size={12} aria-hidden="true"/>
                    </button>
                  </div>
                  {detail(c, t) && <p className="muted">{detail(c, t)}</p>}
                  <Alertes alertes={alertesDe(c.planteId, c.saison)} nomPlante={nomPlante} />
                  <AlerteRotation alerte={rotationDe(c.planteId, c.saison, c.id)} nomPlante={nomPlante} cycle={cycle} />
                </li>
              )
            })}
          </ul>
        )}
      <form className="editor-fields" onSubmit={enregistrer} noValidate>
        <span className="editor-sublabel">{modifiee ? t('crops.edit') : t('crops.new')}</span>
        <label>{t('crops.plant')}
          <select {...champ('planteId')}>
            <option value="">{t('crops.choose')}</option>
            {plantes.filter(p => !p.retiree || String(p.id) === saisie.planteId).sort(parNom)
              .map(p => <option key={p.id} value={p.id}>{plantName(p)}</option>)}
          </select>
        </label>
        <label>{t('crops.season')}<input inputMode="numeric" {...champ('saison')} /></label>
        <Alertes alertes={alertesSaisie} nomPlante={nomPlante} role="status" />
        {saisie.planteId && (
          <AlerteRotation alerte={rotationDe(Number(saisie.planteId), Number(saisie.saison), modifiee)}
            nomPlante={nomPlante} cycle={cycle} role="status" />
        )}
        <label>{t('crops.sowingDate')}<input type="date" {...champ('dateSemis')} /></label>
        <label>{t('crops.plantingDate')}<input type="date" {...champ('datePlantation')} /></label>
        <label>{t('crops.quantity')}<input inputMode="numeric" {...champ('quantite')} /></label>
        <label>{t('crops.area')}<input inputMode="decimal" {...champ('surfaceM2')} /></label>
        {erreur && <p className="field-error" role="alert">{erreur}</p>}
        <button type="submit" className="btn-primary small">
          {modifiee ? <><Save size={13} aria-hidden="true"/> {t('crops.save')}</> : <><Plus size={13} aria-hidden="true"/> {t('crops.add')}</>}
        </button>
        {modifiee && <button type="button" className="btn-ghost small" onClick={finir}>{t('common.cancel')}</button>}
      </form>
      <Historique historique={historiqueRotation({ plancheId: planche.id, cultures, journal })} plantes={parId} nomPlante={nomPlante} />
      <p className="editor-hint">
        {t('crops.neighbours', { distance: distanceCm })}
      </p>
    </div>
  )
}
