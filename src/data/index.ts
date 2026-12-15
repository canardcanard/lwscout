/**
 * LE CHOIX DE L'IMPLÉMENTATION — une ligne, un seul endroit.
 *
 * ── CE QUE LE CHANTIER FIREBASE A FAIT ──────────────────────────────────────────────
 *
 *   1. `src/data/sourceFirestore.ts` implémente `SourceDonnees` en abonnements
 *      `onSnapshot` (`Timestamp.toMillis()` au passage, `shield` laissé en secondes) ;
 *   2. le choix n'est plus figé à la compilation : il devient une **bascule
 *      d'exécution**, dans `choixSource.ts`.
 *
 * Et c'est tout. Aucun fichier de `src/vues/` ni de `src/ui/` n'a changé de forme : ils ne
 * connaissent que les types de `types.ts` et les hooks de `hooks.ts`.
 *
 * ── LE MODE DÉMO A ÉTÉ RETIRÉ ───────────────────────────────────────────────────────
 *
 * `choixSource.ts` ne branche plus que Firestore : la bascule Démo / Live n'existe plus,
 * et les fixtures ne servent qu'au banc de contrat.
 *
 * ⚠️ DÉPENDANCE BLOQUANTE AVANT TOUTE MISE EN LIGNE : les règles de sécurité Firestore.
 * Le mode Live lit une base dont les règles ne sont pas encore déployées — il se heurtera
 * à `permission-denied`, et l'écran le DIT tel quel. On ne contourne pas la question en
 * ouvrant largement les permissions pour débloquer le développement ; c'est précisément
 * pour ça que l'écran dit le refus tel quel au lieu de le masquer.
 */

export * from './choixSource'
export * from './source'
export * from './types'
