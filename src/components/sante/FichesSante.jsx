import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { ExternalLink } from 'lucide-react'
import { db } from '../../db/database'
import { NIVEAUX, sourceDe } from '../../catalogue/catalogue'
import { CATEGORIES, santeDeLaPlante, urlFiche } from '../../catalogue/ravageurs'
import { pestSheet, plantName } from '../../i18n/sheets'

// ─── Fiches ravageurs, maladies et auxiliaires (CDC F1.9, #19) ────────────────
// Une fiche se déplie ; chaque méthode porte son niveau de preuve, la fiche cite la page lue.

function Methode({ methode }) {
  const niveau = NIVEAUX[methode.niveau]
  return (
    <li>
      <span className={`niveau-badge niveau-${methode.niveau}`} title={niveau.sens}>{niveau.libelle}</span>{' '}
      {methode.texte}
    </li>
  )
}

export function Fiche({ fiche, fiches, plantes, contre }) {
  const { t } = useTranslation()
  const auxiliaire = fiche.categorie === 'auxiliaire'
  const noms = (fiche.planteIds ?? []).map(id => plantes.get(id)).filter(Boolean).map(plantName)
  const combat = (fiche.contre ?? []).map(c => fiches.find(f => f.cle === c)?.nom).filter(Boolean)
  const aides = fiches.filter(f => f.contre?.includes(fiche.cle)).map(f => f.nom)
  const source = sourceDe(fiche.source)
  return (
    <details className="fiche-sante">
      <summary>
        <span className="fiche-sante-nom">{fiche.nom}</span>{' '}
        <span className={`categorie-badge categorie-${fiche.categorie}`}>{CATEGORIES[fiche.categorie]}</span>
        {contre && <span className="muted small"> {t('pests.against', { names: contre.join(', ') })}</span>}
      </summary>
      <div className="fiche-sante-corps">
        {fiche.latin && <p className="small muted"><em>{fiche.latin}</em></p>}
        {noms.length > 0 && <p className="small">{t('pests.affected', { names: noms.join(', ') })}</p>}
        {fiche.hotes && <p className="small muted">{fiche.hotes}</p>}
        {auxiliaire && <p className="small">{fiche.mange}</p>}
        {auxiliaire && combat.length > 0 && <p className="small">{t('pests.fights', { names: combat.join(', ') })}</p>}
        <p className="fiche-sante-rubrique">{t('pests.recognise')}</p>
        <ul className="small">{fiche.reconnaitre.map(r => <li key={r}>{r}</li>)}</ul>
        {fiche.favorise && <p className="small">{t('pests.favoured', { text: fiche.favorise })}</p>}
        <p className="fiche-sante-rubrique">{t(auxiliaire ? 'pests.welcome' : 'pests.protect')}</p>
        {fiche.methodes.length > 0
          ? <ul className="small fiche-sante-methodes">{fiche.methodes.map(m => <Methode key={m.texte} methode={m} />)}</ul>
          : <p className="small muted">{fiche.sansMethode}</p>}
        {!auxiliaire && aides.length > 0 && <p className="small">{t('pests.helpers', { names: aides.join(', ') })}</p>}
        {fiche.remarque && <p className="small muted">{fiche.remarque}</p>}
        {source && (
          <p className="small muted">
            {t('pests.source', { name: source.court, level: NIVEAUX[source.niveau].libelle.toLowerCase() })}{' '}
            <a href={urlFiche(fiche)} target="_blank" rel="noopener noreferrer">
              {t('pests.original')}<ExternalLink size={11} aria-hidden="true"/><span className="sr-only"> {t('pests.originalOf', { name: fiche.nom })}</span>
            </a>
          </p>
        )}
      </div>
    </details>
  )
}

/** Titre et liste de fiches ; `vide` s'affiche quand il n'y en a pas. */
export function Groupe({ titre, niveau: Titre = 'h3', entrees, fiches, plantes, vide }) {
  const id = useId()
  if (!entrees.length && !vide) return null
  return (
    <section className="groupe-sante" aria-labelledby={id}>
      <Titre id={id}>{titre}</Titre>
      {entrees.length === 0 && <p className="panel-empty">{vide}</p>}
      {entrees.map(({ fiche, contre }) => (
        <Fiche key={fiche.cle} fiche={fiche} contre={contre} fiches={fiches} plantes={plantes} />
      ))}
    </section>
  )
}

/** Depuis une plante : ce qui la menace et les auxiliaires qui l'aident. */
export default function SantePlante({ planteId, niveau }) {
  const { t } = useTranslation()
  const fiches = useLiveQuery(() => db.ravageurs.toArray(), [])?.map(pestSheet)
  const plantes = useLiveQuery(() => db.plantes.toArray(), [])
  if (!fiches || !plantes) return <p className="muted">{t('common.loading')}</p>
  const parId = new Map(plantes.map(p => [p.id, p]))
  const { menaces, largeSpectre, auxiliaires } = santeDeLaPlante(planteId, fiches)
  const commun = { fiches, plantes: parId, niveau }
  return (
    <>
      <Groupe {...commun} titre={t('pests.threats')} entrees={menaces.map(fiche => ({ fiche }))}
        vide={t('pests.noThreat')} />
      <Groupe {...commun} titre={t('pests.wide')} entrees={largeSpectre.map(fiche => ({ fiche }))} />
      <Groupe {...commun} titre={t('pests.plantHelpers')} entrees={auxiliaires} />
    </>
  )
}
