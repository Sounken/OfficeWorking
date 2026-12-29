import { useState } from 'react'
import {
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  Pencil,
  Server,
  SquareTerminal,
  Trash2,
  UserRound
} from 'lucide-react'
import type { CompteServeur, Serveur } from '@shared/contrat'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import type { EtatTest } from '@renderer/lib/useTests'
import { cn } from '@renderer/lib/utils'

interface ProprietesLigneServeur {
  serveur: Serveur
  /** Dernier test de chaque compte, par identifiant de compte. */
  tests: Record<string, EtatTest>
  onTester(compteId: string): void
  onOuvrirTerminal(compteId: string): void
  /** Reconnaît l'empreinte présentée, puis reprend le test du compte. */
  onReconnaitre(empreinte: string, compteId: string): Promise<void>
  onModifier(): void
  onSupprimer(): void
}

export function LigneServeur({
  serveur,
  tests,
  onTester,
  onOuvrirTerminal,
  onReconnaitre,
  onModifier,
  onSupprimer
}: ProprietesLigneServeur): React.JSX.Element {
  // L'identité est celle du serveur : elle ne se reconnaît qu'une fois, quel que soit le compte.
  const aReconnaitre = serveur.comptes
    .map(({ id }) => ({ compteId: id, empreinte: empreinteVue(tests[id]) }))
    .find(({ empreinte }) => empreinte !== null)

  return (
    <li className="px-4 py-4">
      <div className="flex items-start gap-4">
        <Server
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-texte-pale"
          strokeWidth={1.75}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium text-texte">{serveur.nom}</h3>
            {serveur.empreinte === null && (
              <PastilleStatut ton="attention">Identité à reconnaître</PastilleStatut>
            )}
          </div>
          <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 text-petite text-texte-doux">
            <span className="font-mono text-code">{serveur.hote}</span>
            <span aria-hidden="true">·</span>
            <span>
              port <span className="font-mono text-code">{serveur.port}</span>
            </span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onModifier}>
            <Pencil strokeWidth={1.75} />
            Modifier
            <span className="sr-only"> {serveur.nom}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Supprimer ${serveur.nom}`}
            title={`Supprimer ${serveur.nom}`}
            onClick={onSupprimer}
          >
            <Trash2 strokeWidth={1.75} />
          </Button>
        </div>
      </div>
      <ul aria-label={`Comptes de ${serveur.nom}`} className="mt-2 space-y-1 pl-8">
        {serveur.comptes.map((compte) => (
          <LigneCompte
            key={compte.id}
            compte={compte}
            test={tests[compte.id]}
            onTester={() => onTester(compte.id)}
            onOuvrirTerminal={() => onOuvrirTerminal(compte.id)}
          />
        ))}
      </ul>
      {aReconnaitre?.empreinte && (
        <div className="pl-8">
          <Reconnaissance
            premiere={serveur.empreinte === null}
            empreinte={aReconnaitre.empreinte}
            onReconnaitre={(empreinte) => onReconnaitre(empreinte, aReconnaitre.compteId)}
          />
        </div>
      )}
    </li>
  )
}

function empreinteVue(test: EtatTest | undefined): string | null {
  return test?.etat === 'fini' ? (test.resultat.empreinteAReconnaitre ?? null) : null
}

function LigneCompte({
  compte,
  test,
  onTester,
  onOuvrirTerminal
}: {
  compte: CompteServeur
  test: EtatTest | undefined
  onTester(): void
  onOuvrirTerminal(): void
}): React.JSX.Element {
  const enCours = test?.etat === 'en_cours'

  return (
    <li className="flex items-center gap-3">
      <UserRound
        aria-hidden="true"
        className="size-3.5 shrink-0 text-texte-pale"
        strokeWidth={1.75}
      />
      <span className="font-mono text-code text-texte">{compte.utilisateur}</span>
      <Button variant="outline" size="sm" onClick={onOuvrirTerminal} disabled={enCours}>
        <SquareTerminal strokeWidth={1.75} />
        Terminal
        <span className="sr-only"> avec le compte {compte.utilisateur}</span>
      </Button>
      <Button variant="ghost" size="sm" onClick={onTester} disabled={enCours}>
        {enCours && (
          <LoaderCircle
            aria-hidden="true"
            className="motion-safe:animate-spin"
            strokeWidth={1.75}
          />
        )}
        Tester
        <span className="sr-only"> le compte {compte.utilisateur}</span>
      </Button>
      {/* Toujours présent, même vide : le lecteur d'écran annonce le résultat quand il arrive. */}
      <div role="status" className="min-w-0 flex-1 text-libelle">
        {enCours && <p className="fondu text-texte-doux">Connexion…</p>}
        {test?.etat === 'fini' && empreinteVue(test) === null && (
          <p
            className={cn(
              'fondu flex items-start gap-2',
              test.resultat.reussi ? 'text-succes-texte' : 'text-danger-texte'
            )}
          >
            {test.resultat.reussi ? (
              <CircleCheck
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
                strokeWidth={1.75}
              />
            ) : (
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
                strokeWidth={1.75}
              />
            )}
            {test.resultat.message}
          </p>
        )}
      </div>
    </li>
  )
}

/** La clé présentée par le serveur n'est pas celle qui est reconnue : l'utilisateur compare. Le mot
 *  de passe n'a pas été envoyé. */
function Reconnaissance({
  premiere,
  empreinte,
  onReconnaitre
}: {
  premiere: boolean
  empreinte: string
  onReconnaitre(empreinte: string): Promise<void>
}): React.JSX.Element {
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function reconnaitre(): Promise<void> {
    setEnCours(true)
    setErreur(null)
    try {
      await onReconnaitre(empreinte)
    } catch (e) {
      setErreur(messageErreur(e))
      setEnCours(false)
    }
  }

  return (
    <div role="alert" className="fondu mt-3 rounded-lg bg-attention-fond px-4 py-3 text-libelle">
      <p className="font-medium text-attention-texte">
        {premiere
          ? 'Première connexion : est-ce bien votre serveur ?'
          : 'Attention : la clé de ce serveur a changé.'}
      </p>
      <p className="mt-1 text-texte">
        {premiere
          ? 'Comparez cette empreinte avec celle que montre votre outil habituel. Le mot de passe n’a pas encore été envoyé.'
          : 'Il a été réinstallé, ou une autre machine répond à sa place. Dans le doute, ne la reconnaissez pas. Le mot de passe n’a pas été envoyé.'}
      </p>
      <p className="mt-2 font-mono text-code break-all text-texte select-text">{empreinte}</p>
      {erreur && <p className="mt-2 text-danger-texte">{erreur}</p>}
      <Button
        size="sm"
        variant="outline"
        className="mt-3"
        disabled={enCours}
        onClick={() => void reconnaitre()}
      >
        Reconnaître ce serveur
      </Button>
    </div>
  )
}
