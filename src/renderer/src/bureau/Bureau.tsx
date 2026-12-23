import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import type { ActiviteAgent, Agent, DemandeAccord, EtatAgent, Mission } from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { apparenceAgent, apparencePatron, assurerApparence } from './personnages'
import {
  HAUTEUR_PX,
  LARGEUR_PX,
  ancrePatron,
  ancrePersonnage,
  dessinerFond,
  dessinerScene
} from './rendu'
import { chargerMobilier } from './mobilier'
import {
  avancer,
  orateurEnReunion,
  paroleDe,
  type Echange,
  type EntreeSimulation,
  type Monde
} from './simulation'
import { faitsDesMissions, reunionsDuBureau } from './echanges'
import { echangesDeLEquipe, figurantsPour, occupantsDuBureau } from './figurants'
import { POSTES } from './plan'
import { largeurEtiquette, placerEtiquettes } from './etiquettes'
import { genererDecor, type Atlas } from './sprites'
import { cn } from '@renderer/lib/utils'

export interface BureauProps {
  /** La page montre les agents, leurs noms et leurs fiches ; la miniature, la scène seule,
   *  réduite sous un pixel d'écran par pixel du dessin. */
  presentation: 'page' | 'miniature'
  /** L'état de la simulation, gardé hors du composant pour survivre à son démontage. */
  memoireMonde: RefObject<Monde>
  equipe: Agent[]
  /** Par identifiant d'agent ; absent = libre. */
  etats: Record<string, EtatAgent>
  /** Demandes en attente de l'utilisateur. */
  demandesAccord: DemandeAccord[]
  /** Ce que les agents ont à se dire : une mission confiée, un travail rendu. */
  echanges: readonly Echange[]
  /** Les missions : celles livrées ou échouées depuis peu se racontent en pause. */
  missions: readonly Mission[]
  /** Étiquette du personnage du patron. */
  nomUtilisateur: string
  /** Clic ou Entrée sur un agent. */
  onChoisirAgent(agentId: string): void
}

const LIBELLES: Record<ActiviteAgent, string> = {
  libre: 'libre',
  travaille: 'travaille',
  en_reunion: 'en réunion',
  attend_accord: 'attend votre accord'
}

/** En page, un facteur entier garde chaque pixel du dessin carré et net : on le prend tant
 *  qu'il occupe au moins cette part de la place, sinon le plan remplit la place. */
const PART_MINIMALE_FACTEUR_ENTIER = 0.8

/** Pixels CSS par pixel du dessin ; nul avant la première mesure. `surechantillon` : pixels du
 *  canevas par pixel du dessin, au-dessus de 1 quand le facteur n'est pas entier, pour que le
 *  navigateur réduise un dessin net plutôt que d'agrandir des pixels inégaux. */
interface Affichage {
  facteur: number
  surechantillon: number
}

// Communes aux agents et aux figurants : le calque qui suit le personnage, la phrase qu'il dit et
// son prénom.
const CLASSE_CALQUE =
  'group/perso absolute top-0 left-0 opacity-0 transition-opacity duration-(--duree-fondu) focus-within:z-30 hover:z-30 data-[parle=oui]:z-20 data-[place=oui]:opacity-100 data-[present=non]:invisible'
const CLASSE_PHRASE =
  'pointer-events-none absolute bottom-[calc(var(--k)*2px)] left-0 hidden w-max max-w-44 -translate-x-1/2 rounded-[8px] border border-bordure bg-surface px-2 py-1 text-[11px] leading-[14px] text-texte shadow-[0_1px_0_var(--bordure-forte)] group-data-[parle=oui]/perso:block group-data-[bord=droite]/perso:right-[calc(var(--k)*-9px)] group-data-[bord=droite]/perso:left-auto group-data-[bord=droite]/perso:translate-x-0 group-data-[bord=gauche]/perso:left-[calc(var(--k)*-9px)] group-data-[bord=gauche]/perso:translate-x-0'
const CLASSE_PRENOM =
  'pointer-events-none absolute top-[calc(var(--k)*21px_+_var(--descente,0px))] left-0 -translate-x-1/2 group-data-[etiquette=masquee]/perso:invisible'

/** « Développeuse React » devient « développeuse React », mais « DBA » reste « DBA ». */
function enMinuscule(role: string): string {
  if (role.length > 1 && role[1] === role[1].toUpperCase()) return role
  return role.charAt(0).toLowerCase() + role.slice(1)
}

/** Activité de l'agent et ce qui la précise : la demande d'accord, ou le détail de son état. */
function decrire(
  etat: EtatAgent | undefined,
  demande: DemandeAccord | undefined
): { activite: ActiviteAgent; complement: string | null } {
  const activite = etat?.activite ?? 'libre'
  const complement =
    activite === 'attend_accord' ? (demande?.resume ?? null) : (etat?.detail ?? null)
  return { activite, complement }
}

/** Vue du bureau en pixel art : chaque agent à son poste, qui se déplace selon ce qu'il fait. */
export function Bureau({
  presentation,
  memoireMonde,
  equipe,
  etats,
  demandesAccord,
  echanges,
  missions,
  nomUtilisateur,
  onChoisirAgent
}: BureauProps): React.JSX.Element {
  const zoneRef = useRef<HTMLDivElement>(null)
  const canevasRef = useRef<HTMLCanvasElement>(null)
  const calquesRef = useRef(new Map<string, HTMLElement>())
  const phrasesRef = useRef(new Map<string, HTMLElement>())
  const figurants = useMemo(() => figurantsPour(equipe, POSTES.length), [equipe])
  const occupants = useMemo(() => occupantsDuBureau(equipe, figurants), [equipe, figurants])
  const echangesJoues = useMemo(() => echangesDeLEquipe(echanges, equipe), [echanges, equipe])
  const entreesRef = useRef({
    equipe,
    occupants,
    etats,
    echanges: echangesJoues,
    missions,
    reunions: reunionsDuBureau(etats)
  })
  const [{ facteur, surechantillon }, setAffichage] = useState<Affichage>({
    facteur: 0,
    surechantillon: 1
  })
  const facteurRef = useRef(facteur)

  useEffect(() => {
    entreesRef.current = {
      equipe,
      occupants,
      etats,
      echanges: echangesJoues,
      missions,
      reunions: reunionsDuBureau(etats)
    }
  }, [equipe, occupants, etats, echangesJoues, missions])

  useEffect(() => {
    facteurRef.current = facteur
  }, [facteur])

  // En page : le plus grand facteur entier qui fait tenir le plan, compté en pixels de l'écran
  // pour que chaque pixel du dessin reste un carré net, même avec une mise à l'échelle de
  // Windows ; s'il laisse trop de vide, le plan remplit la place, dessiné plus grand puis réduit.
  // En miniature, le plan occupe toute la place, dessiné au moins à la taille des pixels de
  // l'écran puis réduit : agrandi tel quel, il serait flou.
  useEffect(() => {
    const zone = zoneRef.current
    if (!zone) return
    const mesurer = (): void => {
      const { width, height } = zone.getBoundingClientRect()
      const ajuste = Math.min(width / LARGEUR_PX, height / HAUTEUR_PX)
      const ratio = window.devicePixelRatio || 1
      if (presentation === 'miniature') {
        setAffichage({ facteur: ajuste, surechantillon: Math.max(1, Math.ceil(ajuste * ratio)) })
        return
      }
      const entier = Math.floor(ajuste * ratio) / ratio
      if (entier > 0 && entier >= ajuste * PART_MINIMALE_FACTEUR_ENTIER) {
        setAffichage({ facteur: entier, surechantillon: 1 })
        return
      }
      setAffichage({ facteur: ajuste, surechantillon: Math.ceil(ajuste * ratio) })
    }
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(zone)
    window.addEventListener('resize', mesurer)
    return () => {
      observateur.disconnect()
      window.removeEventListener('resize', mesurer)
    }
  }, [presentation])

  // Boucle d'animation : simulation, dessin, et position des étiquettes. En pause quand la
  // fenêtre est masquée.
  useEffect(() => {
    const canevas = canevasRef.current
    const ctx = canevas?.getContext('2d')
    if (!canevas || !ctx) return
    const atlas: Atlas = new Map()
    genererDecor(atlas)
    const fond = dessinerFond(atlas)
    // Le mobilier du pack n'est fait que d'objets, dessinés à chaque image : ils apparaissent
    // dès que leur planche est décodée, sans redessiner le fond.
    void chargerMobilier(atlas)
    const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apparences = new Map<string, string>()
    const cles = new Map<string, string>()
    let requete = 0
    let precedent: number | null = null
    let signatureEtiquettes = ''
    let descentes = new Map<string, number | null>()
    // Les faits de mission ne changent qu'avec les missions ou le temps : recalculés au plus une
    // fois par seconde.
    let faits: ReturnType<typeof faitsDesMissions> = {}
    let faitsDe: { missions: readonly Mission[]; a: number } | null = null

    const image = (instant: number): void => {
      const dt = precedent === null ? 0 : Math.min(100, instant - precedent)
      precedent = instant
      const { equipe, occupants, etats, echanges, missions, reunions } = entreesRef.current
      const ms = Date.now()
      if (faitsDe === null || faitsDe.missions !== missions || ms - faitsDe.a >= 1000) {
        faits = faitsDesMissions(missions, equipe, ms)
        faitsDe = { missions, a: ms }
      }

      for (const agent of occupants) {
        const signature = `${agent.nom}|${agent.teinte}|${agent.estChef}`
        if (cles.get(agent.id) === signature) continue
        const a = apparenceAgent(agent.id, agent.nom, agent.teinte, agent.estChef)
        assurerApparence(atlas, a)
        apparences.set(agent.id, a.cle)
        cles.set(agent.id, signature)
      }
      const patron = apparencePatron()
      assurerApparence(atlas, patron)

      const maintenant = new Date()
      const entree: EntreeSimulation = {
        equipe: occupants.map((a) => ({ id: a.id, prenom: a.nom, role: a.role })),
        // L'équipe seule : un figurant est toujours libre, même quand l'agent supprimé dont il a
        // pris la place garde un état.
        activites: Object.fromEntries(equipe.map((a) => [a.id, etats[a.id]?.activite ?? 'libre'])),
        mouvementReduit: mouvementReduit.matches,
        echanges,
        heure: maintenant.getHours() + maintenant.getMinutes() / 60,
        reunions,
        faits
      }
      const monde = avancer(memoireMonde.current, entree, dt, Math.random)
      memoireMonde.current = monde
      const echelle = canevas.width / LARGEUR_PX
      ctx.setTransform(echelle, 0, 0, echelle, 0, 0)
      // Qui n'est pas encore arrivé le matin n'est pas dessiné.
      const visibles = { ...monde, personnages: monde.personnages.filter((p) => p.present) }
      dessinerScene(ctx, atlas, fond, {
        monde: visibles,
        entree,
        apparences,
        apparencePatron: patron.cle,
        orateur: orateurEnReunion(monde, entree),
        bullesDeParole: presentation === 'miniature',
        maintenant
      })

      // Les prénoms qui se recouvriraient descendent d'un cran ou s'effacent ; recalculé
      // seulement quand un personnage bouge ou que l'échelle change.
      const ancres = new Map(monde.personnages.map((p) => [p.agentId, ancrePersonnage(p)]))
      const presents = monde.personnages.filter((p) => p.present)
      const signature = `${facteurRef.current}|${presents
        .map((p) => {
          const a = ancres.get(p.agentId)
          return `${p.agentId}:${a?.x},${a?.y},${a?.etiquetteDecalee}`
        })
        .join(';')}`
      if (signature !== signatureEtiquettes) {
        signatureEtiquettes = signature
        const noms = new Map(occupants.map((a) => [a.id, a.nom]))
        descentes = placerEtiquettes(
          presents.map((p) => {
            const a = ancres.get(p.agentId) ?? ancrePersonnage(p)
            return {
              id: p.agentId,
              x: a.x,
              y: a.y,
              basse: a.etiquetteDecalee,
              largeur: largeurEtiquette(noms.get(p.agentId) ?? ''),
              immobile: p.chemin.length === 0
            }
          }),
          facteurRef.current
        )
      }

      for (const p of monde.personnages) {
        const calque = calquesRef.current.get(p.agentId)
        if (!calque) continue
        calque.dataset.present = p.present ? 'oui' : 'non'
        // La phrase s'écrit sans passer par React : elle change au rythme de la simulation.
        const phrase = paroleDe(monde, p.agentId) ?? ''
        const bulle = phrasesRef.current.get(p.agentId)
        if (bulle && bulle.textContent !== phrase) bulle.textContent = phrase
        calque.dataset.parle = phrase === '' ? 'non' : 'oui'
        const ancre = ancres.get(p.agentId) ?? ancrePersonnage(p)
        calque.style.setProperty('--x', String(ancre.x))
        calque.style.setProperty('--y', String(ancre.y))
        calque.dataset.cote = ancre.cote
        // L'info-bulle passe sous le personnage près du haut du plan, et s'aligne sur lui
        // près des bords, pour ne jamais sortir du cadre.
        calque.dataset.infobulle = ancre.y < 70 ? 'dessous' : 'dessus'
        calque.dataset.bord =
          ancre.x < 90 ? 'gauche' : ancre.x > LARGEUR_PX - 90 ? 'droite' : 'aucun'
        const descente = descentes.get(p.agentId)
        calque.dataset.etiquette = descente === null ? 'masquee' : 'visible'
        calque.style.setProperty('--descente', `${descente ?? 0}px`)
        calque.dataset.place = 'oui'
      }
      requete = requestAnimationFrame(image)
    }

    const demarrer = (): void => {
      if (requete !== 0 || document.hidden) return
      precedent = null
      requete = requestAnimationFrame(image)
    }
    const arreter = (): void => {
      cancelAnimationFrame(requete)
      requete = 0
    }
    const surVisibilite = (): void => (document.hidden ? arreter() : demarrer())
    document.addEventListener('visibilitychange', surVisibilite)
    demarrer()
    return () => {
      arreter()
      document.removeEventListener('visibilitychange', surVisibilite)
    }
  }, [memoireMonde, presentation])

  const miniature = presentation === 'miniature'
  const patron = ancrePatron()
  const styleScene = {
    width: LARGEUR_PX * facteur,
    height: HAUTEUR_PX * facteur,
    '--k': facteur
  } as CSSProperties
  const position = (x: number | string, y: number | string): CSSProperties => ({
    transform: `translate(calc(${x} * var(--k) * 1px), calc(${y} * var(--k) * 1px))`
  })

  return (
    <section
      ref={zoneRef}
      aria-label={miniature ? undefined : 'Vue du bureau'}
      className="relative flex size-full min-h-0 items-center justify-center overflow-hidden bg-fond-page"
    >
      <div className="relative shrink-0" style={styleScene}>
        <canvas
          ref={canevasRef}
          width={LARGEUR_PX * surechantillon}
          height={HAUTEUR_PX * surechantillon}
          aria-hidden
          // Réduit, un dessin aux pixels nets perdrait des traits entiers : on le lisse.
          className={cn(
            'absolute inset-0 size-full',
            !miniature && surechantillon === 1 && '[image-rendering:pixelated]'
          )}
        />

        {/* Noms et fiches seraient illisibles en miniature, et la cacheraient. */}
        {!miniature && (
          <>
            {/* Au-dessus de la tête : son bureau est devant lui, et l'étiquette ne doit pas
            cacher le visage. */}
            <div
              className="pointer-events-none absolute top-0 left-0"
              style={position(patron.x, patron.y)}
            >
              <div className="absolute top-[calc(var(--k)*-4px)] left-0 -translate-x-1/2 -translate-y-full">
                <Etiquette nom={nomUtilisateur} couleur="var(--texte-doux)" />
              </div>
            </div>

            {/* Un figurant n'est qu'un décor : son prénom et ses phrases, sans fiche ni clic. */}
            <div aria-hidden className="absolute inset-0">
              {figurants.map(({ id, nom }) => (
                <div
                  key={id}
                  ref={(element) => {
                    if (element) calquesRef.current.set(id, element)
                    else calquesRef.current.delete(id)
                  }}
                  data-cote="centre"
                  className={CLASSE_CALQUE}
                  style={position('var(--x, 0)', 'var(--y, 0)')}
                >
                  <span
                    ref={(element) => {
                      if (element) phrasesRef.current.set(id, element)
                      else phrasesRef.current.delete(id)
                    }}
                    className={CLASSE_PHRASE}
                  />
                  <div className={CLASSE_PRENOM}>
                    <Etiquette nom={nom} />
                  </div>
                </div>
              ))}
            </div>

            <ul aria-label="Agents" className="absolute inset-0 m-0 list-none p-0">
              {equipe.map((agent) => {
                const etat = etats[agent.id]
                const demande = demandesAccord.find((d) => d.agentId === agent.id)
                const { activite, complement } = decrire(etat, demande)
                const libelle = `${agent.nom}, ${enMinuscule(agent.role)}, ${LIBELLES[activite]}${
                  complement ? ` : ${complement}` : ''
                }`
                return (
                  <li
                    key={agent.id}
                    ref={(element) => {
                      if (element) calquesRef.current.set(agent.id, element)
                      else calquesRef.current.delete(agent.id)
                    }}
                    data-cote="centre"
                    className={CLASSE_CALQUE}
                    style={position('var(--x, 0)', 'var(--y, 0)')}
                  >
                    {/* Ce qu'il fait ; la phrase qu'il dit à un collègue prend sa place. */}
                    {activite === 'travaille' && etat?.detail && (
                      <span className="absolute bottom-[calc(var(--k)*2px)] left-1/2 max-w-[calc(var(--k)*52px)] -translate-x-1/2 truncate rounded-[6px] border border-bordure bg-surface px-1.5 py-px text-[11px] leading-[15px] text-texte shadow-[0_1px_0_var(--bordure-forte)] select-text group-data-[cote=droite]/perso:left-[calc(var(--k)*5px)] group-data-[cote=droite]/perso:translate-x-0 group-data-[cote=gauche]/perso:right-[calc(var(--k)*5px)] group-data-[cote=gauche]/perso:left-auto group-data-[cote=gauche]/perso:translate-x-0 group-data-[parle=oui]/perso:hidden">
                        {etat.detail}
                      </span>
                    )}
                    <span
                      ref={(element) => {
                        if (element) phrasesRef.current.set(agent.id, element)
                        else phrasesRef.current.delete(agent.id)
                      }}
                      aria-hidden
                      className={CLASSE_PHRASE}
                    />

                    <button
                      type="button"
                      aria-label={libelle}
                      onClick={() => onChoisirAgent(agent.id)}
                      className="peer absolute top-[calc(var(--k)*-2px)] left-[calc(var(--k)*-7px)] h-[calc(var(--k)*23px)] w-[calc(var(--k)*14px)] rounded-[4px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-vert"
                    />
                    {/* Sur une place collée à une autre, ou quand des prénoms se recouvriraient,
                    il descend d'une hauteur d'étiquette, à toute échelle (`etiquettes.ts`). */}
                    <div className={CLASSE_PRENOM}>
                      <Etiquette nom={agent.nom} couleur={COULEURS_TEINTE[agent.teinte].point} />
                    </div>
                    <div
                      aria-hidden
                      className="pointer-events-none invisible absolute bottom-[calc(var(--k)*19px)] left-0 z-40 w-max max-w-64 -translate-x-1/2 translate-y-1 group-data-[bord=droite]/perso:right-[calc(var(--k)*-9px)] group-data-[bord=droite]/perso:left-auto group-data-[bord=droite]/perso:translate-x-0 group-data-[bord=gauche]/perso:left-[calc(var(--k)*-9px)] group-data-[bord=gauche]/perso:translate-x-0 group-data-[infobulle=dessous]/perso:top-[calc(var(--k)*30px)] group-data-[infobulle=dessous]/perso:bottom-auto rounded-(--rayon-petit) border border-bordure bg-surface px-3 py-2 text-left opacity-0 shadow-(--ombre-calque) transition-[opacity,translate] duration-(--duree-etat) ease-(--courbe-sortie) peer-hover:visible peer-hover:translate-y-0 peer-hover:opacity-100 peer-focus-visible:visible peer-focus-visible:translate-y-0 peer-focus-visible:opacity-100"
                    >
                      <p className="m-0 text-[13px] leading-tight font-semibold text-texte">
                        {agent.nom}
                      </p>
                      <p className="m-0 text-(length:--taille-petite) leading-snug text-texte-doux">
                        {agent.role}
                      </p>
                      <p className="m-0 mt-1 text-(length:--taille-petite) leading-snug text-texte">
                        <span className="font-medium">{LIBELLES[activite]}</span>
                        {complement && ` : ${complement}`}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}

/** Prénom affiché sous un personnage, avec la pastille de sa teinte ; un figurant n'en a pas, et
 *  son prénom s'efface un peu. */
function Etiquette({ nom, couleur }: { nom: string; couleur?: string }): React.JSX.Element {
  return (
    <span
      className={cn(
        'pointer-events-auto flex items-center gap-1 rounded-full border border-bordure/80 bg-surface/90 py-px pr-1.5 pl-1 text-[11px] leading-[14px] font-medium whitespace-nowrap text-texte select-text',
        !couleur && 'pl-1.5 text-texte-doux'
      )}
    >
      {couleur && (
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full"
          style={{ background: couleur }}
        />
      )}
      {nom}
    </span>
  )
}
