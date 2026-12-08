import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { CircleAlert, CircleCheck, CircleX, type LucideIcon } from 'lucide-react'
import type { NiveauPoste, VerificationPoste } from '@shared/contrat'
import { CLASSES_TON, type TonStatut } from '@renderer/components/statuts'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'

const NIVEAUX: Record<NiveauPoste, { ton: TonStatut; libelle: string; Icone: LucideIcon }> = {
  ok: { ton: 'succes', libelle: 'En ordre', Icone: CircleCheck },
  attention: { ton: 'attention', libelle: 'À regarder', Icone: CircleAlert },
  bloquant: { ton: 'danger', libelle: 'Bloquant', Icone: CircleX }
}

/** Le niveau d'un point : icône et libellé, la couleur ne fait que l'appuyer. */
function PastilleNiveau({ niveau }: { niveau: NiveauPoste }): React.JSX.Element {
  const { ton, libelle, Icone } = NIVEAUX[niveau]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-petite leading-5 font-medium whitespace-nowrap',
        CLASSES_TON[ton].pastille
      )}
    >
      <Icone aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {libelle}
    </span>
  )
}

function decrireVersions(verification: VerificationPoste): string {
  const poste = verification.versionClaudeCode ?? 'introuvable'
  const moteur = verification.versionMoteur ?? 'inconnue'
  return `Claude Code du poste : ${poste} · Claude Code de l'application : ${moteur}`
}

/** Ce que l'application constate du poste (Claude Code installé et connecté, règles du poste),
 *  relu à l'ouverture de la page et à la demande. Lecture seule : rien n'est modifié, rien n'est
 *  consommé. */
export function BlocVerificationPoste({ rang }: { rang: number }): React.JSX.Element {
  const [verification, setVerification] = useState<VerificationPoste | null>(null)
  const [enCours, setEnCours] = useState(true)
  const [erreur, setErreur] = useState<string | null>(null)

  // Seul le résultat de la dernière demande compte : la page quittée n'écrit plus rien.
  const derniere = useRef(0)

  const lancer = useCallback((): void => {
    const numero = ++derniere.current
    window.bureau.poste.verifier().then(
      (resultat) => {
        if (numero !== derniere.current) return
        setVerification(resultat)
        setErreur(null)
        setEnCours(false)
      },
      (echec: unknown) => {
        if (numero !== derniere.current) return
        setErreur(messageErreur(echec))
        setEnCours(false)
      }
    )
  }, [])

  function verifier(): void {
    setEnCours(true)
    setErreur(null)
    lancer()
  }

  useEffect(() => {
    lancer()
    const compteur = derniere
    return () => {
      compteur.current++
    }
  }, [lancer])

  return (
    <section
      aria-labelledby="titre-verification-poste"
      aria-busy={enCours}
      className="cascade-page flex flex-col gap-3 rounded-lg border border-bordure bg-surface px-5 pt-4 pb-5"
      style={{ '--rang': rang } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2
            id="titre-verification-poste"
            className="text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
          >
            Vérification du poste
          </h2>
          <p className="mt-1 text-texte-doux">
            Ce dont les agents ont besoin sur cet ordinateur pour travailler.
          </p>
        </div>
        <Button variant="outline" disabled={enCours} onClick={verifier}>
          {enCours ? 'Vérification…' : 'Vérifier à nouveau'}
        </Button>
      </div>

      {verification && (
        <ul className={cn('flex flex-col', enCours && 'opacity-60')}>
          {verification.points.map((point) => (
            <li
              key={point.sujet}
              className="flex items-start gap-3 border-t border-bordure-ligne py-3 first:border-t-0 first:pt-1"
            >
              <div className="w-[112px] shrink-0 pt-px">
                <PastilleNiveau niveau={point.niveau} />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-texte">{point.titre}</p>
                <p className="text-libelle text-texte-doux">{point.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {verification && (
        <p className="text-petite text-texte-pale tabular-nums">{decrireVersions(verification)}</p>
      )}
      {!verification && enCours && <p className="text-texte-doux">Vérification en cours…</p>}
      {erreur && (
        <p role="alert" className="flex items-start gap-2 text-libelle text-danger-texte">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          {erreur}
        </p>
      )}
    </section>
  )
}
