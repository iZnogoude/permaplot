import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../AppContext'
import { GROUPES, fruitiersLivres, ficheDeLEssence } from '../../catalogue/fruitiers'
import { compareText } from '../../i18n/format'
import { fruitSheet } from '../../i18n/sheets'
import FicheFruitier from './FicheFruitier'

// ─── Page Fruitiers et vivaces (CDC F2.9, #36) ────────────────────────────────

const parNom = (a, b) => compareText(a.nom, b.nom)

function Groupe({ titre, fiches }) {
  const id = useId()
  return (
    <section className="groupe-sante" aria-labelledby={id}>
      <h3 id={id}>{titre}</h3>
      {fiches.map(f => <FicheFruitier key={f.cle} fiche={f} />)}
    </section>
  )
}

function VosArbres({ arbres, fiches }) {
  const { t } = useTranslation()
  const id = useId()
  if (!arbres?.length) return null
  return (
    <section className="groupe-sante" aria-labelledby={id}>
      <h3 id={id}>{t('fruits.yourTrees')}</h3>
      <ul className="small">
        {arbres.map(a => {
          const fiche = ficheDeLEssence(a.essence, fiches)
          const tree = a.essence || t('fruits.noSpecies')
          return <li key={a.id}>{fiche ? t('fruits.treeSheet', { tree, sheet: fiche.nom }) : t('fruits.treeNoSheet', { tree })}</li>
        })}
      </ul>
    </section>
  )
}

export default function FruitiersPage() {
  const { arbres } = useApp()
  const { t } = useTranslation()
  const fiches = fruitiersLivres().fiches.map(fruitSheet)
  return (
    <div className="page-calendrier page-sante">
      <h2>{t('fruits.title')}</h2>
      <p className="muted small">{t('fruits.intro')}</p>
      <VosArbres arbres={arbres} fiches={fiches} />
      {Object.entries(GROUPES).map(([groupe, titre]) => (
        <Groupe key={groupe} titre={titre} fiches={fiches.filter(f => f.groupe === groupe).sort(parNom)} />
      ))}
    </div>
  )
}
