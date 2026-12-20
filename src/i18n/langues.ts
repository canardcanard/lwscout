/**
 * LES LANGUES DU SITE, ET COMMENT ON CHOISIT LA BONNE — module PUR (ni React, ni stockage).
 *
 * ── L'ORDRE DE CHOIX ────────────────────────────────────────────────────────────────
 *
 *   1. **Le choix manuel** (menu de langue de l'en-tête), s'il y en a un. Il gagne toujours :
 *      un Français qui joue sous drapeau belge doit pouvoir garder son français.
 *   2. **La langue du navigateur** (`navigator.languages`), si elle est l'une des douze.
 *      C'est ce que veut dire « Auto » depuis le 2026-12-20.
 *   3. **Le drapeau du joueur** lié à l'UID mémorisé (`country`, code ISO à deux lettres
 *      tel que le jeu l'envoie : « FR », « US », « TW »…), traduit par `PAYS_LANGUE` —
 *      seulement si le navigateur ne parle aucune des douze langues.
 *   4. **L'anglais**, la langue commune des joueurs.
 *
 * Un drapeau sans langue évidente (« EU », un pays absent de la table) ne décide rien :
 * on passe à l'étape suivante plutôt que d'imposer une langue au hasard.
 */

export const LANGUES = [
  { code: 'fr', nom: 'Français', drapeau: '🇫🇷', locale: 'fr-FR' },
  { code: 'en', nom: 'English', drapeau: '🇬🇧', locale: 'en-GB' },
  { code: 'es', nom: 'Español', drapeau: '🇪🇸', locale: 'es-ES' },
  { code: 'pt', nom: 'Português', drapeau: '🇧🇷', locale: 'pt-BR' },
  { code: 'de', nom: 'Deutsch', drapeau: '🇩🇪', locale: 'de-DE' },
  { code: 'it', nom: 'Italiano', drapeau: '🇮🇹', locale: 'it-IT' },
  { code: 'ru', nom: 'Русский', drapeau: '🇷🇺', locale: 'ru-RU' },
  { code: 'tr', nom: 'Türkçe', drapeau: '🇹🇷', locale: 'tr-TR' },
  { code: 'ja', nom: '日本語', drapeau: '🇯🇵', locale: 'ja-JP' },
  { code: 'ko', nom: '한국어', drapeau: '🇰🇷', locale: 'ko-KR' },
  { code: 'zh', nom: '繁體中文', drapeau: '🇹🇼', locale: 'zh-TW' },
  { code: 'vi', nom: 'Tiếng Việt', drapeau: '🇻🇳', locale: 'vi-VN' },
] as const

export type Langue = (typeof LANGUES)[number]['code']

export const LANGUE_SOURCE: Langue = 'fr'
export const LANGUE_REPLI: Langue = 'en'

export const estLangue = (v: unknown): v is Langue =>
  typeof v === 'string' && LANGUES.some((l) => l.code === v)

export const infoLangue = (l: Langue) => LANGUES.find((x) => x.code === l)!

/**
 * DRAPEAU → LANGUE. Seulement les cas évidents : un pays dont la langue n'est pas l'une des
 * douze (ou qui en a plusieurs sans majorité nette) n'y figure pas, et retombe sur la
 * langue du navigateur.
 */
const PAR_LANGUE: Record<Langue, string[]> = {
  fr: ['FR', 'BE', 'LU', 'MC', 'SN', 'CI', 'CM', 'MG', 'ML', 'BF', 'NE', 'TG', 'BJ', 'GA', 'CG', 'CD', 'HT', 'RE', 'GP', 'MQ', 'GF', 'NC', 'PF', 'YT', 'PM', 'TN', 'DZ', 'MA'],
  en: ['US', 'GB', 'UK', 'CA', 'AU', 'NZ', 'IE', 'SG', 'PH', 'IN', 'ZA', 'NG', 'KE', 'GH', 'JM', 'TT', 'MT', 'PK', 'MY', 'NL', 'SE', 'NO', 'DK', 'FI', 'IS'],
  es: ['ES', 'MX', 'AR', 'CO', 'CL', 'PE', 'VE', 'EC', 'GT', 'CU', 'BO', 'DO', 'HN', 'PY', 'SV', 'NI', 'CR', 'PA', 'UY', 'PR', 'GQ'],
  pt: ['BR', 'PT', 'AO', 'MZ', 'CV', 'GW', 'ST', 'TL'],
  de: ['DE', 'AT', 'CH', 'LI'],
  it: ['IT', 'SM', 'VA'],
  ru: ['RU', 'BY', 'KZ', 'KG', 'TJ', 'UZ', 'AM', 'AZ', 'GE', 'MD'],
  tr: ['TR'],
  ja: ['JP'],
  ko: ['KR'],
  zh: ['TW', 'HK', 'MO', 'CN'],
  vi: ['VN'],
}

export const PAYS_LANGUE: Record<string, Langue> = Object.fromEntries(
  (Object.entries(PAR_LANGUE) as [Langue, string[]][]).flatMap(([l, pays]) =>
    pays.map((p) => [p, l]),
  ),
)

/** La langue d'un drapeau de jeu, ou `null` si le drapeau ne tranche pas. */
export function langueDuPays(pays: string | null | undefined): Langue | null {
  if (!pays) return null
  return PAYS_LANGUE[pays.trim().toUpperCase()] ?? null
}

/** La première langue du navigateur que le site parle (« pt-PT » → « pt »). */
export function langueDuNavigateur(preferees: readonly string[] | null | undefined): Langue | null {
  for (const p of preferees ?? []) {
    const base = p.toLowerCase().split(/[-_]/)[0]
    if (estLangue(base)) return base
  }
  return null
}

export type OrigineLangue = 'manuel' | 'drapeau' | 'navigateur' | 'defaut'

/** LE CHOIX, dans l'ordre documenté en tête de fichier. */
export function choisisLangue(entrees: {
  manuel: Langue | null
  pays: string | null
  navigateur: readonly string[] | null
}): { langue: Langue; origine: OrigineLangue } {
  if (entrees.manuel) return { langue: entrees.manuel, origine: 'manuel' }
  // « Auto » = la langue du navigateur (demande d'Anthony, 2026-12-20). Le drapeau du joueur
  // ne sert plus que de repli, quand le navigateur ne donne aucune langue proposée.
  const parNav = langueDuNavigateur(entrees.navigateur)
  if (parNav) return { langue: parNav, origine: 'navigateur' }
  const parPays = langueDuPays(entrees.pays)
  if (parPays) return { langue: parPays, origine: 'drapeau' }
  return { langue: LANGUE_REPLI, origine: 'defaut' }
}

/** 🇫🇷 depuis « FR » — les indicateurs régionaux Unicode. */
export function emojiDrapeau(pays: string | null | undefined): string {
  const p = (pays ?? '').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(p)) return ''
  return String.fromCodePoint(...[...p].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
}
