import { useState } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, Trash2 } from 'lucide-react'
import {
  METHODES, TEXTURE, PH, classeTexture, pourcentagesBocal, lecturePh, lectureDrainage,
  conseilsSol, lireDiagnostic, saisieDe, lireDiagnostics, enregistrerDiagnostic, supprimerDiagnostic,
} from '../../sol'
import { ZONES } from '../../zones'
import { Cite } from './ConseilSol'
import { formatDay, formatNumber, formatTyped } from '../../i18n/format'

// ─── Diagnostic du sol : tests guidés et résultats (CDC F1.12, #23) ──────────

const deux = n => String(n).padStart(2, '0')
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}` }
const vide = () => ({ ...saisieDe({}), date: aujourdhui() })

function Methode({ m }) {
  const { t } = useTranslation()
  return (
    <details className="methode-sol">
      <summary>{m.titre}</summary>
      <p className="small"><Trans i18nKey="soilTest.material" values={{ material: m.materiel }} components={{ strong: <strong /> }} /></p>
      <ol className="small">{m.etapes.map(e => <li key={e}>{e}</li>)}</ol>
      <p className="small muted">{t('soilTest.limit', { limit: m.limite })}</p>
      <p className="small">{t('soilTest.sourcesLabel')} {m.sources.map((id, i) => <span key={id}>{i > 0 && ' · '}<Cite id={id} /></span>)}</p>
    </details>
  )
}

function Question({ label, champ, options }) {
  const { t } = useTranslation()
  const choix = options ?? [['oui', t('common.yes')], ['non', t('common.no')]]
  return (
    <label>{label}
      <select {...champ}>
        <option value="">{t('soilTest.notTested')}</option>
        {choix.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )
}

function Lectures({ d }) {
  const { t } = useTranslation()
  const texture = classeTexture(d)
  const bocal = pourcentagesBocal({ sableCm: d.bocalSableCm, limonCm: d.bocalLimonCm, argileCm: d.bocalArgileCm })
  const ph = lecturePh(d.ph)
  const drainage = lectureDrainage(d)
  const lignes = []
  if (texture) {
    lignes.push([t('soilTest.texture'), <>{texture.libelle}. {TEXTURE.finesses[texture.finesse]} <Cite id={TEXTURE.source} /></>])
  }
  if (bocal) {
    lignes.push([t('soilTest.jar'), <>{t('soilTest.jarReading', { sand: bocal.sable, silt: bocal.limon, clay: bocal.argile })} <Cite id="csu-texture" /></>])
  }
  if (d.ph !== null && d.ph !== undefined) {
    lignes.push([t('soilTest.ph'), ph
      ? <>{t('soilTest.phReading', { ph: formatTyped(d.ph), band: ph.libelle.toLowerCase() })} {ph.lecture} {t('soilTest.phVegetables')} <Cite id={PH.source} /> <Cite id={PH.potager.source} /></>
      : t('soilTest.phOutside', { ph: formatTyped(d.ph) })])
  }
  if (d.vinaigre !== null && d.vinaigre !== undefined) {
    lignes.push([t('soilTest.vinegar'), t(d.vinaigre ? 'soilTest.fizzes' : 'soilTest.noFizz')])
  }
  if (drainage) {
    lignes.push([t('soilTest.drainage'), <>{drainage.vitesse !== null && `${t('soilTest.speed', { speed: formatNumber(drainage.vitesse) })} `}{drainage.texte} <Cite id="ucipm-drainage" /></>])
  }
  if (d.nappeHaute === true) lignes.push([t('soilTest.waterTable'), t('soilTest.highWaterTable')])
  if (d.coucheImpermeable === true) lignes.push([t('soilTest.layers'), t('soilTest.impermeableLayer')])
  if (!lignes.length) return null
  return (
    <dl className="lectures-sol">
      {lignes.map(([titre, v]) => <div key={titre}><dt>{titre}</dt><dd className="small">{v}</dd></div>)}
    </dl>
  )
}

export default function SolPage() {
  const { t } = useTranslation()
  const diagnostics = useLiveQuery(lireDiagnostics, [])
  const [saisie, setSaisie] = useState(vide)
  const [editId, setEditId] = useState(null)
  const [erreur, setErreur] = useState('')

  if (!diagnostics) return <p className="muted">{t('common.loading')}</p>
  const champ = cle => ({ value: saisie[cle], onChange: e => setSaisie(s => ({ ...s, [cle]: e.target.value })) })

  async function enregistrer(e) {
    e.preventDefault()
    const r = lireDiagnostic(saisie)
    if (!r.ok) { setErreur(r.message); return }
    setErreur('')
    await enregistrerDiagnostic(editId ? { ...r.valeur, id: editId } : r.valeur)
    setSaisie(vide())
    setEditId(null)
  }
  function modifier(d) {
    setSaisie(saisieDe(d))
    setEditId(d.id)
    setErreur('')
  }
  function annuler() {
    setSaisie(vide())
    setEditId(null)
    setErreur('')
  }
  async function supprimer(d) {
    if (!window.confirm(t('soilTest.confirmRemove', { date: formatDay(d.date) }))) return
    await supprimerDiagnostic(d.id)
    if (editId === d.id) annuler()
  }

  return (
    <div className="page-calendrier page-sol">
      <h2>{t('soilTest.title')}</h2>
      <p className="muted small">
        {t('soilTest.intro')}
      </p>

      <section aria-labelledby="titre-methodes">
        <h3 id="titre-methodes">{t('soilTest.methodsTitle')}</h3>
        {Object.entries(METHODES).map(([cle, m]) => <Methode key={cle} m={m} />)}
      </section>

      <section aria-labelledby="titre-saisie">
        <h3 id="titre-saisie">{t(editId ? 'soilTest.editTitle' : 'soilTest.recordTitle')}</h3>
        <form className="form-sol" onSubmit={enregistrer} aria-label={t(editId ? 'soilTest.editTitle' : 'soilTest.newForm')} noValidate>
          <fieldset>
            <legend>{t('soilTest.whereWhen')}</legend>
            <label>{t('soilTest.date')}<input type="date" {...champ('date')} /></label>
            <label>{t('soilTest.part')}
              <select {...champ('zone')}>
                <option value="">{t('soilTest.wholePlot')}</option>
                {ZONES.map(z => <option key={z.numero} value={z.numero}>{t('soilTest.zoneOption', { number: z.numero, frequency: z.frequence })}</option>)}
              </select>
            </label>
          </fieldset>
          <fieldset>
            <legend>{t('soilTest.texture')}</legend>
            <Question label={t('soilTest.ball')} champ={champ('boule')} />
            <Question label={t('soilTest.ribbon')} champ={champ('ruban')} />
            <label>{t('soilTest.ribbonLength')}<input inputMode="decimal" {...champ('rubanCm')} /></label>
            <Question label={t('soilTest.feel')} champ={champ('toucher')}
              options={['rugueux', 'doux', 'neutre'].map(c => [c, t(`soilTest.feels.${c}`)])} />
            <label>{t('soilTest.jarSand')}<input inputMode="decimal" {...champ('bocalSableCm')} /></label>
            <label>{t('soilTest.jarSilt')}<input inputMode="decimal" {...champ('bocalLimonCm')} /></label>
            <label>{t('soilTest.jarClay')}<input inputMode="decimal" {...champ('bocalArgileCm')} /></label>
          </fieldset>
          <fieldset>
            <legend>{t('soilTest.ph')}</legend>
            <label>{t('soilTest.phMeasured')}<input inputMode="decimal" {...champ('ph')} /></label>
            <Question label={t('soilTest.phWith')} champ={champ('phMethode')} options={['kit', 'labo'].map(c => [c, t(`soilTest.phMethods.${c}`)])} />
            <Question label={t('soilTest.vinegarQuestion')} champ={champ('vinaigre')} />
          </fieldset>
          <fieldset>
            <legend>{t('soilTest.drainage')}</legend>
            <Question label={t('soilTest.drainageTest')} champ={champ('drainageMethode')} options={['trou30', 'fosse60'].map(c => [c, t(`soilTest.drainageTests.${c}`)])} />
            <label>{t('soilTest.drop')}<input inputMode="decimal" {...champ('baisseCm')} /></label>
            <label>{t('soilTest.hours')}<input inputMode="decimal" {...champ('dureeH')} /></label>
            <Question label={t('soilTest.waterLeft')} champ={champ('eauApres24h')} />
            <Question label={t('soilTest.waterTableQuestion')} champ={champ('nappeHaute')} />
            <Question label={t('soilTest.layerQuestion')} champ={champ('coucheImpermeable')} />
          </fieldset>
          <label className="notes-sol">{t('soilTest.notes')}<textarea rows={2} {...champ('notes')} /></label>
          <div className="actions-sol">
            <button type="submit" className="btn-primary small">{t('common.save')}</button>
            {editId && <button type="button" className="btn-secondary small" onClick={annuler}>{t('common.cancel')}</button>}
          </div>
          {erreur && <p className="field-error" role="alert">{erreur}</p>}
        </form>
      </section>

      <section aria-labelledby="titre-diagnostics">
        <h3 id="titre-diagnostics">{t('soilTest.recorded')}</h3>
        {diagnostics.length === 0 && <p className="panel-empty">{t('soilTest.empty')}</p>}
        {diagnostics.map(d => {
          const conseils = conseilsSol(d)
          const titre = t('soilTest.testTitle', {
            where: d.zone === null || d.zone === undefined ? t('soilTest.wholePlot') : t('common.zone', { number: d.zone }),
            date: formatDay(d.date),
          })
          return (
            <article key={d.id} className="fiche-sol" aria-labelledby={`diag-${d.id}`}>
              <div className="fiche-sol-tete">
                <h4 id={`diag-${d.id}`}>{titre}</h4>
                <button className="btn-icon" aria-label={t('soilTest.editNamed', { title: titre })} title={t('common.edit')} onClick={() => modifier(d)}><Pencil size={13} aria-hidden="true" /></button>
                <button className="btn-icon danger" aria-label={t('soilTest.removeNamed', { title: titre })} title={t('soilTest.delete')} onClick={() => supprimer(d)}><Trash2 size={13} aria-hidden="true" /></button>
              </div>
              <Lectures d={d} />
              {conseils.length > 0 && (
                <>
                  <h5>{t('soilTest.forBeds')}</h5>
                  <ul>{conseils.map(c => <li key={c.cle} className="small">{c.texte} <Cite id={c.source} /></li>)}</ul>
                </>
              )}
              {d.notes && <p className="small muted">{t('soilTest.notesLine', { notes: d.notes })}</p>}
            </article>
          )
        })}
      </section>
    </div>
  )
}
