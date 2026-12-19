import { useTranslation } from 'react-i18next'
import { NIVEAUX, sourceDe } from '../../catalogue/catalogue'
import { RUBRIQUES, urlValeur, formaterPlage } from '../../catalogue/fruitiers'
import { NewTabLink } from '../ExternalLink'

// ─── Fiche d'un fruitier ou d'une vivace (CDC F2.9, #36) ──────────────────────
// Chaque valeur porte son niveau de preuve et renvoie à la page lue ; un avis qui
// contredit les autres est marqué « Avis divergent ».

function Valeur({ fiche, valeur }) {
  const { t } = useTranslation()
  const source = sourceDe(valeur.source)
  const niveau = NIVEAUX[source.niveau]
  return (
    <li>
      <span className={`niveau-badge niveau-${source.niveau}`} title={niveau.sens}>{niveau.libelle}</span>{' '}
      {valeur.divergent && <><span className="badge-divergent">{t('fruits.divergent')}</span>{' '}</>}
      {valeur.texte}{' '}
      <span className="muted">
        (<NewTabLink href={urlValeur(fiche, valeur)}>{source.court}</NewTabLink>)
      </span>
    </li>
  )
}

function PorteGreffes({ fiche }) {
  const { t } = useTranslation()
  const source = sourceDe(fiche.porteGreffes[0].source)
  const rangs = fiche.porteGreffes.some(p => p.entreRangsM)
  return (
    <>
      <p className="fiche-sante-rubrique">{t('fruits.rootstock.title')}</p>
      <div className="table-defilante" role="region" aria-label={t('fruits.rootstock.caption', { name: fiche.nom })} tabIndex={0}>
      <table className="table-creation table-porte-greffes">
        <caption className="sr-only">{t('fruits.rootstock.caption', { name: fiche.nom })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('fruits.rootstock.name')}</th><th scope="col">{t('fruits.rootstock.vigour')}</th><th scope="col">{t('fruits.rootstock.height')}</th>
            <th scope="col">{t('fruits.rootstock.betweenTrees')}</th>{rangs && <th scope="col">{t('fruits.rootstock.betweenRows')}</th>}<th scope="col">{t('fruits.rootstock.firstFruit')}</th>
          </tr>
        </thead>
        <tbody>
          {fiche.porteGreffes.map(p => (
            <tr key={p.nom}>
              <th scope="row">{p.nom}</th>
              <td>{p.vigueur}</td>
              <td>{formaterPlage(p.hauteurM)}</td>
              <td>{formaterPlage(p.entreArbresM)}</td>
              {rangs && <td>{p.entreRangsM ? formaterPlage(p.entreRangsM) : '—'}</td>}
              <td>{p.miseAFruitAns ? formaterPlage(p.miseAFruitAns, t('fruits.years')) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="small muted">
        <span className={`niveau-badge niveau-${source.niveau}`}>{NIVEAUX[source.niveau].libelle}</span>{' '}
        {t('fruits.rootstock.hint')}{' '}
        (<NewTabLink href={urlValeur(fiche, fiche.porteGreffes[0])}>{source.court}</NewTabLink>)
      </p>
    </>
  )
}

export default function FicheFruitier({ fiche, ouverte = false, titre }) {
  const { t } = useTranslation()
  return (
    <details className="fiche-sante" open={ouverte}>
      <summary><span className="fiche-sante-nom">{titre ?? fiche.nom}</span></summary>
      <div className="fiche-sante-corps">
        {Object.entries(RUBRIQUES).map(([cle, libelle]) => (
          <div key={cle}>
            {(fiche[cle]?.length > 0 || cle !== 'aSavoir') && <p className="fiche-sante-rubrique">{libelle}</p>}
            {fiche[cle]?.length > 0
              ? <ul className="small fiche-sante-methodes">{fiche[cle].map(v => <Valeur key={v.texte} fiche={fiche} valeur={v} />)}</ul>
              : cle !== 'aSavoir' && <p className="small muted">{t('fruits.missing')}</p>}
            {cle === 'espacement' && fiche.porteGreffes && <PorteGreffes fiche={fiche} />}
          </div>
        ))}
        {fiche.lacunes?.length > 0 && (
          <>
            <p className="fiche-sante-rubrique">{t('fruits.gaps')}</p>
            <ul className="small muted">{fiche.lacunes.map(l => <li key={l}>{l}</li>)}</ul>
          </>
        )}
      </div>
    </details>
  )
}
