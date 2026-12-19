import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../AppContext'
import {
  Sprout, Map, Droplets, Settings, ZoomIn, ZoomOut,
  Maximize2, Eye, EyeOff, Plus, Layers, Trees,
  LayoutGrid, Bird, Waves, Filter, CalendarDays, ShoppingBasket, Wind, Bean, Bug, Info, Repeat, Shovel, Thermometer, ListChecks, CloudSun, CloudRain, NotebookPen, Sun, Apple
} from 'lucide-react'
import { db } from '../../db/database'
import { positionAuCentre } from '../../plan/vue'
import { TYPES_SECTEUR, RAYON_DEFAUT_M } from '../../zones'
import LanguageSelector from '../../i18n/LanguageSelector'

// Names are in src/i18n/locales, under `toolbar.pages` and `toolbar.layers`
const PAGES = [
  { key: 'canvas', icon: Map },
  { key: 'jardin', icon: NotebookPen },
  { key: 'creation', icon: ListChecks },
  { key: 'calendrier', icon: CalendarDays },
  { key: 'recoltes', icon: ShoppingBasket },
  { key: 'rotation', icon: Repeat },
  { key: 'sol', icon: Shovel },
  { key: 'climat', icon: CloudSun },
  { key: 'meteo', icon: CloudRain },
  { key: 'chaleur', icon: Thermometer },
  { key: 'semences', icon: Bean },
  { key: 'ravageurs', icon: Bug },
  { key: 'fruitiers', icon: Apple },
  { key: 'arrosage', icon: Droplets },
  { key: 'admin', icon: Settings },
  { key: 'apropos', icon: Info },
]

const FILTERS = [
  { key: 'planches', icon: LayoutGrid },
  { key: 'arbres', icon: Trees },
  { key: 'cuves', icon: Waves },
  { key: 'poulailler', icon: Bird },
  { key: 'niveaux', icon: Layers },
  { key: 'secteurs', icon: Wind },
  { key: 'ombres', icon: Sun },
]

export default function Toolbar() {
  const { t } = useTranslation()
  const {
    page, setPage,
    transform, vueRef,
    filterVisible, toggleFilter,
    reloadTerrain,
  } = useApp()

  const [showFilters, setShowFilters] = useState(false)
  const [showAdd, setShowAdd] = useState(false)

  // Échap ferme le menu ouvert et rend le focus à son bouton (WCAG 2.1.1 / 2.4.3)
  const barreRef = useRef(null)
  useEffect(() => {
    if (!showAdd && !showFilters) return
    function surTouche(e) {
      if (e.key !== 'Escape') return
      const bouton = barreRef.current?.querySelector(showAdd ? '[data-menu="ajout"]' : '[data-menu="filtres"]')
      setShowAdd(false); setShowFilters(false)
      bouton?.focus()
    }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [showAdd, showFilters])

  const recentrer = () => vueRef.current?.recentrer()
  const zoom = (facteur) => vueRef.current?.zoomer(facteur)

  // Un objet ajouté se pose au centre de la vue (centre du terrain si la vue n'est pas prête)
  function centrePour(largeur, hauteur) {
    const c = vueRef.current?.centre()
    if (!c) return { x: 50, y: 50 }
    return positionAuCentre(c, largeur, hauteur)
  }

  async function addPlanche() {
    const largeurCm = 120, longueurCm = 300
    await db.planches.add({
      nom: t('toolbar.newObject.bed'), largeurCm, longueurCm,
      ...centrePour(largeurCm, longueurCm), connexion: 'nonconn'
    })
    await reloadTerrain()
    setShowAdd(false)
  }

  async function addArbre() {
    const rayonCouronneM = 3
    // x, y = centre de l'arbre
    const c = vueRef.current?.centre()
    await db.arbres.add({
      essence: t('toolbar.newObject.tree'), hauteurCm: 800, rayonCouronneM,
      ...(c ? { x: Math.round(c.x), y: Math.round(c.y) } : { x: 200, y: 200 })
    })
    await reloadTerrain()
    setShowAdd(false)
  }

  async function addNiveau() {
    const w = 500, h = 300
    await db.niveaux.add({
      nom: t('toolbar.newObject.level'), altitudeCm: 0,
      ...centrePour(w, h), w, h
    })
    await reloadTerrain()
    setShowAdd(false)
  }

  async function addSecteur(type) {
    // x, y = centre du secteur ; direction laissée au jardinier
    const c = vueRef.current?.centre()
    await db.secteurs.add({
      type, rayonM: RAYON_DEFAUT_M,
      ...(c ? { x: Math.round(c.x), y: Math.round(c.y) } : { x: 200, y: 200 })
    })
    await reloadTerrain()
    setShowAdd(false)
  }

  return (
    <div className="toolbar" role="toolbar" aria-label={t('toolbar.label')} ref={barreRef}>
      {/* ── Logo + nav pages ── */}
      <div className="toolbar-brand">
        <Sprout size={22} className="brand-icon" />
        <span className="brand-name">Permaplot</span>
      </div>

      <nav className="toolbar-nav" aria-label={t('toolbar.pagesLabel')}>
        {PAGES.map(({ key, icon: Icon }) => (
          <button
            key={key}
            className={`nav-btn ${page === key ? 'active' : ''}`}
            onClick={() => setPage(key)}
            title={t(`toolbar.pages.${key}`)}
            aria-label={t(`toolbar.pages.${key}`)}
            aria-current={page === key ? 'page' : undefined}
          >
            <Icon size={18} />
          </button>
        ))}
      </nav>

      <div className="toolbar-sep" />

      {/* ── Outils canvas (seulement sur page canvas) ── */}
      {page === 'canvas' && (
        <>
          {/* Ajouter */}
          <div className="toolbar-group relative">
            <button
              className={`tool-btn ${showAdd ? 'active' : ''}`}
              onClick={() => { setShowAdd(p => !p); setShowFilters(false) }}
              title={t('toolbar.add')}
              aria-label={t('toolbar.add')}
              aria-haspopup="true" aria-expanded={showAdd} data-menu="ajout"
            >
              <Plus size={18} />
            </button>
            {showAdd && (
              <div className="toolbar-dropdown">
                <button onClick={addPlanche}><LayoutGrid size={14}/> {t('toolbar.objects.planche')}</button>
                <button onClick={addArbre}><Trees size={14}/> {t('toolbar.objects.arbre')}</button>
                <button onClick={addNiveau}><Layers size={14}/> {t('toolbar.objects.niveau')}</button>
                {TYPES_SECTEUR.map(({ cle }) => (
                  <button key={cle} onClick={() => addSecteur(cle)}><Wind size={14}/> {t(`toolbar.sectors.${cle}`)}</button>
                ))}
              </div>
            )}
          </div>

          {/* Filtres affichage */}
          <div className="toolbar-group relative">
            <button
              className={`tool-btn ${showFilters ? 'active' : ''}`}
              onClick={() => { setShowFilters(p => !p); setShowAdd(false) }}
              title={t('toolbar.filters')}
              aria-label={t('toolbar.filters')}
              aria-haspopup="true" aria-expanded={showFilters} data-menu="filtres"
            >
              <Filter size={18} />
            </button>
            {showFilters && (
              <div className="toolbar-dropdown filter-dropdown">
                {FILTERS.map(f => {
                  const Icon = f.icon
                  const on = filterVisible[f.key]
                  return (
                    <button
                      key={f.key}
                      onClick={() => toggleFilter(f.key)}
                      className={on ? 'filter-on' : 'filter-off'}
                      aria-pressed={on}
                    >
                      <Icon size={14}/>
                      {t(`toolbar.layers.${f.key}`)}
                      {on ? <Eye size={12}/> : <EyeOff size={12}/>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="toolbar-sep" />

          {/* Zoom */}
          <button className="tool-btn" onClick={() => zoom(1.2)} title={t('toolbar.zoomIn')} aria-label={t('toolbar.zoomIn')}><ZoomIn size={18}/></button>
          <button className="tool-btn" onClick={() => zoom(0.8)} title={t('toolbar.zoomOut')} aria-label={t('toolbar.zoomOut')}><ZoomOut size={18}/></button>
          <button className="tool-btn" onClick={recentrer} title={t('toolbar.recentreShortcut')} aria-label={t('toolbar.recentre')}><Maximize2 size={16}/></button>
        </>
      )}

      <div className="toolbar-spacer" />

      {/* ── Zoom display ── */}
      {page === 'canvas' && (
        <div className="zoom-display" role="status" aria-label={t('toolbar.zoomLevel')}>{transform ? `${Math.round(transform.scale * 100)}%` : ''}</div>
      )}

      <LanguageSelector />
    </div>
  )
}
