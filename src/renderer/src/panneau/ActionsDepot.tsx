import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { CircleCheck, ExternalLink, LoaderCircle } from 'lucide-react'
import type { EtatDepot, PrDuDepot, ResultatDepot } from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { compter } from '@renderer/lib/format'
import { etapeSuivante, type EtapeSuivante } from './etape-suivante'
import { FormulaireBranche } from './FormulaireBranche'
import { FormulaireCommit } from './FormulaireCommit'
import { FormulairePr } from './FormulairePr'
import { lireSuivi, noterSuivi, useSuiviDepot } from './suivi-depot'
import { useDepot } from './useDepot'

interface ProprietesActionsDepot {
  projetId: string
  dossier: string
  /** Change quand une relecture est demandée. */
  demande: number
  agentAuTravail: boolean
  /** Relit les changements et l'état de la copie. */
  onRelire(): void
}

/** Commiter les fichiers choisis, puis l'étape suivante : pousser, ouvrir la PR, la fusionner. */
export function ActionsDepot({
  projetId,
  dossier,
  demande,
  agentAuTravail,
  onRelire
}: ProprietesActionsDepot): React.JSX.Element | null {
  const { etat, lecture, erreur } = useDepot(projetId, dossier, demande, agentAuTravail)
  const { enCours, resultat } = useSuiviDepot(dossier)

  // Un refus reste affiché jusqu'à l'action suivante ; une réussite déjà vue, non.
  useEffect(
    () => () => {
      if (lireSuivi(dossier).resultat?.reussi) noterSuivi(dossier, { resultat: null })
    },
    [dossier]
  )

  /** Vrai si l'action a abouti. Une panne s'affiche comme un refus, à la même place. */
  async function agir(libelle: string, action: () => Promise<ResultatDepot>): Promise<boolean> {
    noterSuivi(dossier, { enCours: libelle, resultat: null })
    let fini: ResultatDepot
    try {
      fini = await action()
    } catch (echec) {
      fini = { reussi: false, message: messageErreur(echec), detail: null }
    }
    noterSuivi(dossier, { enCours: null, resultat: fini })
    onRelire()
    return fini.reussi
  }

  if (etat === null) {
    return erreur ? (
      <MessageErreur className="border-b border-bordure-ligne px-3 py-3">{erreur}</MessageErreur>
    ) : null
  }

  const etape = etapeSuivante(etat, lecture)
  const peutCommiter = etat.empechement === null && !etat.surPrincipale && etat.fichiers.length > 0
  const aMontrer = peutCommiter || etape.type !== 'rien' || enCours || resultat || erreur
  if (!aMontrer) return null

  const { depot } = window.bureau
  return (
    <section
      aria-label="Commiter et publier"
      className="flex max-h-[60%] shrink-0 flex-col gap-3 overflow-y-auto border-b border-bordure-ligne px-3 py-3"
    >
      {peutCommiter && (
        <FormulaireCommit
          dossier={dossier}
          fichiers={etat.fichiers}
          occupe={enCours !== null}
          onCommiter={(message, chemins) =>
            agir('Commit en cours…', () => depot.commiter(projetId, dossier, message, chemins))
          }
        />
      )}
      <Etape
        etape={etape}
        etat={etat}
        occupe={enCours !== null}
        onCreerBranche={(nom) =>
          agir('Création de la branche…', () => depot.creerBranche(projetId, dossier, nom))
        }
        onPousser={() => agir('Push en cours…', () => depot.pousser(projetId, dossier))}
        onOuvrirPr={(titre, description) =>
          agir('Ouverture de la PR…', () => depot.ouvrirPr(projetId, dossier, titre, description))
        }
        onFusionner={(pr) =>
          agir('Fusion en cours…', () => depot.fusionner(projetId, dossier, pr.numero, pr.commit))
        }
        onRelire={onRelire}
      />
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      {/* Toujours présent, même vide : le lecteur d'écran annonce ce qui y arrive. */}
      <div role="status" className="text-libelle empty:hidden">
        {enCours && (
          <p className="fondu flex items-center gap-2 text-texte-doux">
            <LoaderCircle
              aria-hidden="true"
              className="size-4 shrink-0 motion-safe:animate-spin"
              strokeWidth={1.75}
            />
            {enCours}
          </p>
        )}
        {resultat?.reussi && (
          <p className="fondu flex items-start gap-2 text-succes-texte">
            <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {resultat.message}
          </p>
        )}
      </div>
      {resultat?.reussi === false && (
        <div className="space-y-2">
          <MessageErreur>{resultat.message}</MessageErreur>
          {resultat.detail && (
            <pre
              tabIndex={0}
              aria-label="Réponse reçue"
              className="max-h-40 overflow-y-auto rounded-md bg-fond-page px-2.5 py-2 font-mono text-code [overflow-wrap:anywhere] whitespace-pre-wrap text-texte select-text focus-visible:outline-2 focus-visible:outline-vert"
            >
              {resultat.detail}
            </pre>
          )}
        </div>
      )}
    </section>
  )
}

interface ProprietesEtape {
  etape: EtapeSuivante
  etat: EtatDepot
  occupe: boolean
  onCreerBranche(nom: string): Promise<boolean>
  onPousser(): Promise<boolean>
  onOuvrirPr(titre: string, description: string): Promise<boolean>
  onFusionner(pr: PrDuDepot): Promise<boolean>
  onRelire(): void
}

function Etape({
  etape,
  etat,
  occupe,
  onCreerBranche,
  onPousser,
  onOuvrirPr,
  onFusionner,
  onRelire
}: ProprietesEtape): React.JSX.Element | null {
  const [redaction, setRedaction] = useState(false)

  switch (etape.type) {
    case 'rien':
      return null
    case 'information':
      return (
        <p className="text-petite text-texte-doux">
          {etape.message}
          {etape.reglages && (
            <>
              {' '}
              <Link
                to="/reglages?categorie=depots"
                className="font-medium text-vert underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-vert"
              >
                L&apos;ajouter dans les Réglages
              </Link>
            </>
          )}
        </p>
      )
    case 'creer_branche':
      return <FormulaireBranche etat={etat} occupe={occupe} onCreer={onCreerBranche} />
    case 'pousser':
      return (
        <Button size="sm" className="self-start" disabled={occupe} onClick={() => void onPousser()}>
          {etat.poussee
            ? `Pousser ${compter(etat.commitsAPousser, 'commit', 'commits')}`
            : 'Pousser la branche'}
        </Button>
      )
    case 'lecture_pr':
      return <p className="text-petite text-texte-doux">Recherche de la PR…</p>
    case 'pr_non_lue':
      return <MessageErreur onReessayer={onRelire}>{etape.message}</MessageErreur>
    case 'ouvrir_pr':
      return redaction ? (
        <FormulairePr
          titreInitial={etat.titreDuCommit}
          vers={etat.principale}
          occupe={occupe}
          onOuvrir={async (titre, description) => {
            if (await onOuvrirPr(titre, description)) setRedaction(false)
          }}
          onAnnuler={() => setRedaction(false)}
        />
      ) : (
        <Button
          size="sm"
          className="self-start"
          disabled={occupe}
          onClick={() => setRedaction(true)}
        >
          Ouvrir la PR
        </Button>
      )
    case 'fusionner':
      return <Fusion pr={etape.pr} etat={etat} occupe={occupe} onFusionner={onFusionner} />
    case 'fusionnee':
      return (
        <p className="text-petite text-texte-doux">
          <LienPr pr={etape.pr} /> fusionnée dans {etape.pr.vers}.
        </p>
      )
  }
}

function LienPr({ pr }: { pr: PrDuDepot }): React.JSX.Element {
  return (
    <a
      href={pr.adresse}
      target="_blank"
      rel="noreferrer"
      title={pr.titre}
      className="inline-flex items-center gap-1 font-medium text-vert underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-vert"
    >
      PR n° {pr.numero}
      <ExternalLink aria-hidden="true" className="size-3" strokeWidth={1.75} />
    </a>
  )
}

function Fusion({
  pr,
  etat,
  occupe,
  onFusionner
}: {
  pr: PrDuDepot
  etat: EtatDepot
  occupe: boolean
  onFusionner(pr: PrDuDepot): Promise<boolean>
}): React.JSX.Element {
  /** La PR telle qu'elle était au clic : c'est elle qu'on confirme, même si l'écran relit. */
  const [aConfirmer, setAConfirmer] = useState<PrDuDepot | null>(null)
  const [ouverte, setOuverte] = useState(false)
  const restants = etat.fichiers.length

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          size="sm"
          disabled={occupe || pr.fusionnable === 'non'}
          onClick={() => {
            setAConfirmer(pr)
            setOuverte(true)
          }}
        >
          Fusionner dans {pr.vers}
        </Button>
        <span className="text-petite text-texte-doux">
          <LienPr pr={pr} /> ouverte
        </span>
      </div>
      {pr.raison && <p className="text-petite text-attention-texte">{pr.raison}</p>}
      <Confirmation
        ouverte={ouverte}
        onOuvertureChange={setOuverte}
        titre={`Fusionner la PR n° ${aConfirmer?.numero ?? ''} dans « ${aConfirmer?.vers ?? ''} » ?`}
        description={
          <>
            « {aConfirmer?.titre} », sur le dépôt {etat.hebergement?.depot}. La fusion se fait sur
            le site, par un commit de fusion ; la branche est gardée.
            {restants > 0 &&
              ` ${compter(restants, 'fichier non commité ne sera', 'fichiers non commités ne seront')} pas dans la fusion.`}
          </>
        }
        libelleAction="Fusionner"
        onConfirmer={async () => {
          // Le résultat, refus compris, s'affiche dans le panneau : la modale n'a qu'une phrase.
          if (aConfirmer) await onFusionner(aConfirmer)
        }}
      />
    </div>
  )
}
