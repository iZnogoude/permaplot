import { Trans, useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/database'
import {
  CYCLES, lireCycle, groupesDuPlan, genererPlan, interculture, ecartsPlan,
  lirePlans, lireReglagesPlan, placerGroupe, reglerPlan, choisirInterculture,
} from '../../rotation'
import { ENGRAIS_VERTS, REGLES_ENGRAIS_VERTS, engraisVert, formaterSemis } from '../../catalogue/engraisVerts'
import { sourceDe, niveauDe } from '../../catalogue/catalogue'
import { compareText } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'

// ─── Plan de rotation pluriannuel et intercultures (CDC F1.6, #17) ───────────

function Cite({ id }) {
  const s = sourceDe(id)
  const niveau = niveauDe(id)
  if (!s) return null
  return (
    <span className="cite">
      <span className={`niveau-badge niveau-${s.niveau}`} title={niveau?.sens}>{niveau?.libelle}</span>{' '}
      <a href={s.url} target="_blank" rel="noreferrer">{s.court}</a>
    </span>
  )
}

// Textes des fiches, encore en français seulement
const Fiche = ({ children }) => <span lang="fr">{children}</span>
const valeurs = liste => liste?.map((h, i) => <span key={i}>{i > 0 && ' · '}<Fiche>{h.valeur}</Fiche> <Cite id={h.source} /></span>)

function Reglages({ anneeDebut, cycle, cycleAlerte, aDesGroupes }) {
  const { t } = useTranslation()
  const maintenant = new Date().getFullYear()
  const annees = Array.from({ length: 11 }, (_, i) => maintenant - 5 + i)
  function changerCycle(nouveau) {
    if (aDesGroupes && !window.confirm(t('rotation.confirmCycle'))) return
    reglerPlan({ anneeDebut, cycle: nouveau })
  }
  return (
    <div className="filtres-calendrier">
      <label>{t('rotation.firstYear')}
        <select value={anneeDebut} onChange={e => reglerPlan({ anneeDebut: Number(e.target.value), cycle })}>
          {annees.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
      </label>
      <label>{t('rotation.cycle')}
        <select value={cycle} onChange={e => changerCycle(Number(e.target.value))}>
          {CYCLES.map(n => <option key={n} value={n}>{t('rotation.years', { years: n })}</option>)}
        </select>
      </label>
      {cycleAlerte !== cycle && (
        <p className="muted small">{t('rotation.alertCycle', { years: cycleAlerte })}</p>
      )}
    </div>
  )
}

function Ecarts({ lignes, nomPlante, nomPlanche, debut }) {
  const { t } = useTranslation()
  const maintenant = new Date().getFullYear()
  const ecarts = lignes.flatMap(l => l.ecarts.filter(e => e.ecart || e.sansGroupe.length).map(e => ({ ...e, plancheId: l.plancheId })))
  return (
    <section aria-labelledby="titre-ecarts">
      <h3 id="titre-ecarts">{t('rotation.gaps')}</h3>
      <p className="muted small">{t('rotation.gapsHint', { year: maintenant })}</p>
      {debut > maintenant && <p className="panel-empty">{t('rotation.notStarted', { year: debut })}</p>}
      {debut <= maintenant && ecarts.length === 0 && <p className="panel-empty">{t('rotation.noGaps')}</p>}
      {ecarts.length > 0 && (
        <ul className="liste-ecarts">
          {ecarts.map(e => (
            <li key={`${e.plancheId}-${e.annee}`}>
              <Trans i18nKey="rotation.planned" values={{ bed: nomPlanche(e.plancheId), year: e.annee, group: e.prevu.nom }} components={{ strong: <strong/> }} />
              {e.ecart && <span className="warn-text">{t('common.separator')}{t('rotation.offPlan', { plants: e.horsPlan.map(nomPlante).join(', ') })}</span>}
              {e.sansGroupe.length > 0 && <span className="muted">{t('common.separator')}{t('rotation.noGroup', { plants: e.sansGroupe.map(nomPlante).join(', ') })}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Intercultures({ lignes, nomPlanche }) {
  const { t } = useTranslation()
  const avecPlan = lignes.filter(l => l.annees.length)
  return (
    <section aria-labelledby="titre-intercultures">
      <h3 id="titre-intercultures">{t('rotation.coverCrops')}</h3>
      <ul className="regles-engrais">
        {REGLES_ENGRAIS_VERTS.map((r, i) => <li key={i}><Fiche>{r.texte}</Fiche> <Cite id={r.source} /></li>)}
      </ul>
      {avecPlan.length === 0 && <p className="panel-empty">{t('rotation.placeGroup')}</p>}
      {avecPlan.map(l => (
        <fieldset key={l.plancheId} className="interculture-planche">
          <legend>{nomPlanche(l.plancheId)}</legend>
          {l.annees.map(({ annee }) => {
            const i = interculture(l.plan, annee, ENGRAIS_VERTS)
            const choisi = engraisVert(l.plan.intercultures?.[annee])
            return (
              <div key={annee} className="interculture">
                <label>{t('rotation.between', { year: annee, before: i.avant.nom, nextYear: annee + 1, after: i.apres.nom })}
                  <select value={choisi?.cle ?? ''} onChange={e => choisirInterculture(l.plancheId, annee, e.target.value || null)}>
                    <option value="">{t('rotation.noGreenManure')}</option>
                    {i.compatibles.map(e => <option key={e.cle} value={e.cle} lang="fr">{e.nom} — semis {formaterSemis(e.semis)}</option>)}
                  </select>
                </label>
                {choisi && i.exclues.some(x => x.espece.cle === choisi.cle) && (
                  <p className="warn-text small">{t('rotation.sameFamily', { name: choisi.nom })}</p>
                )}
                {i.exclues.length > 0 && (
                  <p className="muted small">
                    {['avant', 'apres'].map(cote => {
                      const noms = i.exclues.filter(x => x.cote === cote).map(x => x.espece.nom)
                      if (!noms.length) return null
                      const groupe = cote === 'avant' ? i.avant.nom : i.apres.nom
                      return <span key={cote}>{t('rotation.excluded', { group: groupe, names: noms.join(', ') })} </span>
                    })}
                  </p>
                )}
              </div>
            )
          })}
        </fieldset>
      ))}
    </section>
  )
}

function Catalogue() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="titre-catalogue-ev">
      <h3 id="titre-catalogue-ev">{t('rotation.greenManures')}</h3>
      <p className="muted small">
        {t('rotation.greenManuresHint')}
      </p>
      <div className="table-defilante">
        <table className="table-recoltes">
          <thead>
            <tr><th scope="col">{t('rotation.greenManure')}</th><th scope="col">{t('rotation.family')}</th><th scope="col">{t('rotation.sowing')}</th><th scope="col">{t('rotation.winter')}</th><th scope="col">{t('rotation.notes')}</th></tr>
          </thead>
          <tbody>
            {ENGRAIS_VERTS.map(e => (
              <tr key={e.cle}>
                <th scope="row"><Fiche>{e.nom}</Fiche>{e.latin && <><br /><i className="muted small">{e.latin.valeur}</i></>}</th>
                <td><Fiche>{e.famille.valeur}</Fiche> <Cite id={e.famille.source} /></td>
                <td><Fiche>{formaterSemis(e.semis)}</Fiche> <Cite id={e.semis.source} /></td>
                <td>{valeurs(e.hiver)}{e.hiver && e.enPlace && ' · '}{e.enPlace && <><Fiche>{e.enPlace.valeur}</Fiche> <Cite id={e.enPlace.source} /></>}</td>
                <td>{valeurs(e.remarques)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function RotationPage() {
  const { t } = useTranslation()
  const donnees = useLiveQuery(async () => ({
    plans: await lirePlans(),
    planches: await db.planches.toArray(),
    plantes: await db.plantes.toArray(),
    cultures: await db.cultures.toArray(),
    journal: await db.journal.toArray(),
    cycleAlerte: await lireCycle(),
    reglages: await lireReglagesPlan(),
  }), [])
  if (!donnees) return <p className="muted">{t('common.loading')}</p>

  const { plans, planches, plantes, cultures, journal, cycleAlerte, reglages } = donnees
  const maintenant = new Date().getFullYear()
  const anneeDebut = plans[0]?.anneeDebut ?? reglages?.anneeDebut ?? maintenant
  const cycle = plans[0]?.cycle ?? reglages?.cycle ?? cycleAlerte
  const groupes = groupesDuPlan(cycle)
  const tri = [...planches].sort((a, b) => compareText(a.nom ?? '', b.nom ?? ''))
  const planDe = id => plans.find(p => p.plancheId === id) ?? { plancheId: id, anneeDebut, cycle, groupeDepart: null, intercultures: {} }
  const lignes = genererPlan(tri.map(p => planDe(p.id))).map(l => ({
    ...l, ecarts: ecartsPlan({ plan: l.plan, plantes, cultures, journal, jusqua: maintenant }),
  }))
  const nomPlanche = id => planches.find(p => p.id === id)?.nom ?? t('rotation.unnamedBed')
  const nomPlante = id => plantName(plantes.find(p => p.id === id) ?? { nom: t('crops.deletedPlant') })
  const annees = Array.from({ length: cycle }, (_, i) => anneeDebut + i)
  const rhs = 'rhs-rotation'

  return (
    <div className="page-calendrier page-rotation">
      <h2>{t('rotation.title')}</h2>
      <p className="muted small">
        {t('rotation.intro', { order: groupes.map(g => g.nom.toLowerCase()).join(' → ') })} <Cite id={rhs} />
      </p>
      <Reglages anneeDebut={anneeDebut} cycle={cycle} cycleAlerte={cycleAlerte} aDesGroupes={plans.some(p => p.groupeDepart)} />

      {tri.length === 0
        ? <p className="panel-empty">{t('rotation.noBeds')}</p>
        : (
          <div className="table-defilante">
            <table className="table-recoltes table-rotation">
              <thead>
                <tr><th scope="col">{t('rotation.bed')}</th>{annees.map(a => <th key={a} scope="col">{a}</th>)}</tr>
              </thead>
              <tbody>
                {lignes.map(l => (
                  <tr key={l.plancheId}>
                    <th scope="row">{nomPlanche(l.plancheId)}</th>
                    <td>
                      <select aria-label={t('rotation.groupOf', { bed: nomPlanche(l.plancheId), year: anneeDebut })} value={l.plan.groupeDepart ?? ''}
                        onChange={e => placerGroupe({ plancheId: l.plancheId, anneeDebut, cycle, groupeDepart: e.target.value || null })}>
                        <option value="">{t('rotation.notInPlan')}</option>
                        {groupes.map(g => <option key={g.cle} value={g.cle}>{g.nom}</option>)}
                      </select>
                      <Marque ecart={l.ecarts.find(e => e.annee === anneeDebut)} />
                    </td>
                    {l.annees.slice(1).map(({ annee, groupe }) => (
                      <td key={annee}>{groupe.nom}<Marque ecart={l.ecarts.find(e => e.annee === annee)} /></td>
                    ))}
                    {!l.annees.length && annees.slice(1).map(a => <td key={a} className="muted">—</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      <Ecarts lignes={lignes} nomPlante={nomPlante} nomPlanche={nomPlanche} debut={anneeDebut} />
      <Intercultures lignes={lignes} nomPlanche={nomPlanche} />
      <Catalogue />
    </div>
  )
}

function Marque({ ecart }) {
  const { t } = useTranslation()
  if (!ecart?.ecart) return null
  return <span className="warn-text small"> · {t('rotation.gap')}</span>
}
