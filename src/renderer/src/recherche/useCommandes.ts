import { useMatch, useNavigate } from 'react-router'
import {
  Armchair,
  Code2,
  FolderPlus,
  Gauge,
  Layers,
  MessageSquarePlus,
  PanelLeft,
  PanelRight,
  SquareTerminal,
  Users
} from 'lucide-react'
import { basculerColonne } from '@renderer/coquille/etat-colonne'
import { MENU } from '@renderer/coquille/menu'
import { LIBELLES_RACCOURCIS } from '@renderer/coquille/raccourcis'
import { useFilDuChef } from '@renderer/coquille/useFilDuChef'
import { useFilTransverse } from '@renderer/coquille/useFilTransverse'
import { useModales } from '@renderer/coquille/useModales'
import { useMoteur } from '@renderer/moteur/contexte'
import { actionsPanneau, type OngletPanneau } from '@renderer/panneau/etat-panneau'
import type { Commande } from './commandes'

/** Les commandes de la palette, d'après l'écran ouvert : celles du fil d'abord. */
export function useCommandes(): Commande[] {
  const { fils, projets } = useMoteur()
  const navigate = useNavigate()
  const modales = useModales()
  const ouvrirFilDuChef = useFilDuChef()
  const transverse = useFilTransverse()
  const filId = useMatch('/fil/:filId')?.params.filId
  const fil = fils.find((candidat) => candidat.id === filId)
  const projet = projets.find((candidat) => candidat.id === fil?.projetId)

  /** Une commande qui change l'affichage sans changer d'écran : la palette se ferme avant. */
  const surPlace = (action: () => void) => (): void => {
    modales.fermer()
    action()
  }
  const montrer = (onglet: OngletPanneau): (() => void) =>
    surPlace(() => actionsPanneau.montrer(onglet))

  return [
    ...(projet
      ? [
          {
            id: 'fil-du-chef',
            libelle: `Nouveau fil avec le chef d'équipe dans ${projet.nom}`,
            motsCles: 'creer conversation discussion',
            icone: MessageSquarePlus,
            lancer: () => void ouvrirFilDuChef(projet.id)
          }
        ]
      : []),
    {
      id: 'nouveau-fil',
      libelle: projet ? 'Nouveau fil avec un autre agent ou projet…' : 'Nouveau fil…',
      motsCles: 'creer conversation discussion',
      icone: Users,
      raccourci: LIBELLES_RACCOURCIS.nouveau_fil,
      lancer: () => modales.ouvrirNouveauFil()
    },
    ...(transverse.agent && projets.length > 0
      ? [
          {
            id: 'transverse',
            libelle: `Parler de tous les projets avec ${transverse.agent.nom}`,
            motsCles: 'transverse vue ensemble ouvert accueil',
            icone: Layers,
            lancer: () => void transverse.ouvrir()
          }
        ]
      : []),
    ...(projet
      ? [
          {
            id: 'changes',
            libelle: 'Voir les changements',
            motsCles: 'changes diff git panneau branche worktree',
            icone: Code2,
            lancer: montrer('changes')
          },
          {
            id: 'terminal',
            libelle: 'Ouvrir le terminal',
            motsCles: 'powershell console panneau',
            icone: SquareTerminal,
            lancer: montrer('terminal')
          }
        ]
      : []),
    ...(fil
      ? [
          {
            id: 'bureau-panneau',
            libelle: 'Voir le bureau à côté du fil',
            motsCles: 'pixel personnages panneau',
            icone: Armchair,
            lancer: montrer('bureau')
          },
          {
            id: 'panneau',
            libelle: 'Afficher ou fermer le panneau de droite',
            icone: PanelRight,
            raccourci: LIBELLES_RACCOURCIS.panneau,
            lancer: surPlace(actionsPanneau.basculer)
          }
        ]
      : []),
    {
      id: 'colonne',
      libelle: 'Afficher ou replier la colonne de gauche',
      motsCles: 'menu barre laterale',
      icone: PanelLeft,
      raccourci: LIBELLES_RACCOURCIS.colonne,
      lancer: surPlace(basculerColonne)
    },
    ...MENU.map(({ chemin, libelle, icone }) => ({
      id: `page-${chemin}`,
      libelle: `Aller à : ${libelle}`,
      motsCles: 'ouvrir page',
      icone,
      ...(chemin === '/reglages' ? { raccourci: LIBELLES_RACCOURCIS.reglages } : {}),
      lancer: () => void navigate(chemin)
    })),
    {
      id: 'importer',
      libelle: 'Importer un projet…',
      motsCles: 'ajouter dossier',
      icone: FolderPlus,
      lancer: modales.ouvrirImport
    },
    {
      id: 'usage',
      libelle: "Voir le détail de l'usage",
      motsCles: 'cout consommation depense jetons limite',
      icone: Gauge,
      lancer: modales.ouvrirUsage
    }
  ]
}
