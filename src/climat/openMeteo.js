// Source Open-Meteo, API historique (réanalyse ERA5 / ERA5-Land, Copernicus ; CC BY 4.0).
// Documentation lue le 2026-12-07 : https://open-meteo.com/en/docs/historical-weather-api
// Module interne : passer par src/climat/index.js.
import i18n from '../i18n'

export const HOTE = 'archive-api.open-meteo.com'

export const ATTRIBUTION = {
  url: 'https://open-meteo.com/',
  licence: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
}

// Variables quotidiennes demandées → champ de la série commune aux sources.
const VARIABLES = {
  temperature_2m_min: 'tmin',
  temperature_2m_max: 'tmax',
  precipitation_sum: 'pluie',
  et0_fao_evapotranspiration: 'et0',
  soil_temperature_0_to_7cm_mean: 'sol',
}

/** Adresse de la requête : position déjà arrondie, période { debut, fin }. */
export function urlOpenMeteo({ lat, lon }, { debut, fin }) {
  const p = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    start_date: debut,
    end_date: fin,
    daily: Object.keys(VARIABLES).join(','),
    timezone: 'auto',
  })
  return `https://${HOTE}/v1/archive?${p}`
}

/** Réponse JSON → { cellule, jours: [{ date, tmin, tmax, pluie, et0, sol }] } ; erreur lisible sinon. */
export function lireReponseOpenMeteo(reponse) {
  if (reponse?.error) throw new Error(i18n.t('network.refused', { service: 'Open-Meteo', reason: reponse.reason ?? i18n.t('network.noReason') }))
  const temps = reponse?.daily?.time
  const series = Object.entries(VARIABLES).map(([nom, champ]) => [champ, reponse?.daily?.[nom]])
  if (!Array.isArray(temps) || !temps.length || series.some(([, v]) => !Array.isArray(v) || v.length !== temps.length)) {
    throw new Error(i18n.t('climate.errors.unexpected'))
  }
  return {
    cellule: { lat: reponse.latitude, lon: reponse.longitude, altitude: reponse.elevation },
    jours: temps.map((date, i) => ({ date, ...Object.fromEntries(series.map(([champ, v]) => [champ, v[i]])) })),
  }
}
