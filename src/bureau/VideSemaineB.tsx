import { lundiDe } from '../data/ligue'
import { formatDate, t } from '../i18n'
import { useCtx } from '../mobile/selection'
import { VideB } from './briques'

/** Rien pour cette semaine : on dit si elle n'a pas commencé, ou si rien n'est publié. */
export function VideSemaineB({ chargement }: { chargement?: boolean }) {
  const ctx = useCtx()
  if (chargement) return <VideB titre={t('mobile.chargement')} texte={t('mobile.chargement-texte')} />
  if (ctx.ouverte > ctx.courante) {
    const l = lundiDe(ctx.ouverte)
    const date = l === null ? '' : formatDate(new Date(l), { day: 'numeric', month: 'long', timeZone: 'UTC' })
    return <VideB titre={t('mobile.pas-commence')} texte={t('mobile.pas-commence-texte', { date })} />
  }
  return <VideB titre={t('mobile.rien')} texte={t('bureau.rien-texte')} />
}
