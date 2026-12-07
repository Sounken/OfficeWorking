import { nativeTheme } from 'electron'
import type { Reglages } from '@shared/contrat'

const SOURCE_DU_THEME: Record<Reglages['theme'], typeof nativeTheme.themeSource> = {
  systeme: 'system',
  clair: 'light',
  sombre: 'dark'
}

/** Impose le thème choisi à Chromium : la fenêtre le reçoit par `prefers-color-scheme`, sans
 *  classe à basculer, et les menus natifs comme la barre de titre suivent. */
export function appliquerTheme(theme: Reglages['theme']): void {
  nativeTheme.themeSource = SOURCE_DU_THEME[theme]
}
