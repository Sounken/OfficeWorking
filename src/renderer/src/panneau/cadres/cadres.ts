import galaxyS24 from './galaxy-s24.png'
import ipad from './ipad.png'
import ipadMini from './ipad-mini.png'
import iphone16 from './iphone-16.png'
import iphone16ProMax from './iphone-16-pro-max.png'
import iphoneSe from './iphone-se.png'
import pixel9 from './pixel-9.png'

/** L'image d'un appareil, écran transparent. Mesures en pixels de sa page : `gauche` et `haut`
 *  disent où commence l'écran. */
export interface Cadre {
  image: string
  gauche: number
  haut: number
  largeur: number
  hauteur: number
}

// Dessins du paquet device_frame, sous licence MIT (`resources/licences/device_frame.txt`), convertis
// en PNG. Le Galaxy S24 a la façade du S25 ; l'iPad mini est l'iPad aux bords droits raccourcis.
export const CADRES: Record<string, Cadre> = {
  'iphone-se': { image: iphoneSe, gauche: 26, haut: 95, largeur: 427, hauteur: 857.8 },
  'iphone-16': { image: iphone16, gauche: 22.3, haut: 19.7, largeur: 437.7, hauteur: 891.4 },
  'iphone-16-pro-max': {
    image: iphone16ProMax,
    gauche: 17.3,
    haut: 14.7,
    largeur: 474.7,
    hauteur: 985.2
  },
  'galaxy-s24': { image: galaxyS24, gauche: 12.4, haut: 12.5, largeur: 387.6, hauteur: 805 },
  'pixel-9': { image: pixel9, gauche: 22.1, haut: 22.1, largeur: 459.6, hauteur: 968.5 },
  'ipad-mini': { image: ipadMini, gauche: 54.4, haut: 57.2, largeur: 855.7, hauteur: 1243.2 },
  ipad: { image: ipad, gauche: 54.4, haut: 57.2, largeur: 932, hauteur: 1290.4 }
}
