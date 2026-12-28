import { useEffect, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router'
import {
  CircleAlert,
  CircleCheck,
  Database,
  DatabaseZap,
  LoaderCircle,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2
} from 'lucide-react'
import type { ConnexionBase, LectureBase } from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { EnTetePage } from '@renderer/components/EnTetePage'
import { EtatVide } from '@renderer/components/EtatVide'
import { JournalAgents } from '@renderer/components/JournalAgents'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { compter } from '@renderer/lib/format'
import { useTests, type EtatTest } from '@renderer/lib/useTests'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { ModaleConnexion } from './ModaleConnexion'

// La connexion ouverte vit dans l'adresse : `?connexion=<id>` pour la modifier, `?creer` pour
// en créer une.
const PARAMETRE_CONNEXION = 'connexion'
const PARAMETRE_CREATION = 'creer'

type Chargement<T> =
  { etat: 'chargement' } | { etat: 'pret'; valeur: T } | { etat: 'erreur'; message: string }

function parNom(a: ConnexionBase, b: ConnexionBase): number {
  return a.nom.localeCompare(b.nom, 'fr')
}

export function PageConnexions(): React.JSX.Element {
  const { equipe, versionConsommation } = useMoteur()
  const [parametres, setParametres] = useSearchParams()
  const [liste, setListe] = useState<Chargement<ConnexionBase[]>>({ etat: 'chargement' })
  const [tentative, setTentative] = useState(0)
  const [journal, setJournal] = useState<Chargement<LectureBase[]>>({ etat: 'chargement' })
  const [aSupprimer, setASupprimer] = useState<ConnexionBase | null>(null)
  const [confirmationOuverte, setConfirmationOuverte] = useState(false)
  const { tests, tester, oublier } = useTests((id) => window.bureau.connexions.tester(id))

  useEffect(() => {
    let actif = true
    window.bureau.connexions.lister().then(
      (connexions) => actif && setListe({ etat: 'pret', valeur: connexions }),
      (e: unknown) => actif && setListe({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [tentative])

  // Les lectures se font pendant les tours des agents : le journal est relu à chaque tour compté.
  useEffect(() => {
    let actif = true
    window.bureau.connexions.journal().then(
      (lectures) => actif && setJournal({ etat: 'pret', valeur: lectures }),
      (e: unknown) => actif && setJournal({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [versionConsommation])

  const connexions = liste.etat === 'pret' ? [...liste.valeur].sort(parNom) : []
  const idOuvert = parametres.get(PARAMETRE_CONNEXION)
  const connexionOuverte = connexions.find((connexion) => connexion.id === idOuvert)
  const creation = parametres.has(PARAMETRE_CREATION)
  const vide = liste.etat === 'pret' && connexions.length === 0

  const ouvrirCreation = (): void => setParametres({ [PARAMETRE_CREATION]: '' })
  const fermer = (): void => setParametres({}, { replace: true })

  function retenir(connexion: ConnexionBase): void {
    setListe((avant) =>
      avant.etat === 'pret'
        ? {
            etat: 'pret',
            valeur: [...avant.valeur.filter((c) => c.id !== connexion.id), connexion]
          }
        : avant
    )
    oublier(connexion.id)
    fermer()
  }

  async function supprimer(connexion: ConnexionBase): Promise<void> {
    await window.bureau.connexions.supprimer(connexion.id)
    setListe((avant) =>
      avant.etat === 'pret'
        ? { etat: 'pret', valeur: avant.valeur.filter((c) => c.id !== connexion.id) }
        : avant
    )
    oublier(connexion.id)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-10 py-9">
        <EnTetePage
          className="cascade-page"
          titre="Bases de données"
          description="Les bases SQL Server que les agents peuvent lire, sans jamais voir le mot de passe."
          actions={
            !vide && (
              <Button onClick={ouvrirCreation}>
                <Plus strokeWidth={1.75} />
                Nouvelle connexion
              </Button>
            )
          }
        />

        {liste.etat === 'erreur' && (
          <EtatVide
            icone={DatabaseZap}
            titre="Les connexions n'ont pas pu être lues."
            description={liste.message}
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setListe({ etat: 'chargement' })
                  setTentative((n) => n + 1)
                }}
              >
                Réessayer
              </Button>
            }
          />
        )}

        {vide && (
          <EtatVide
            className="rounded-lg border border-bordure py-12"
            icone={Database}
            titre="Aucune base reliée"
            description="Saisissez le serveur, l'utilisateur et le mot de passe : Windows chiffre le mot de passe sur ce poste. Les agents ne voient que le nom de la connexion. Ils ne peuvent que lire, une seule requête SELECT à la fois, avec un nombre de lignes plafonné."
            action={
              <Button onClick={ouvrirCreation}>
                <Plus strokeWidth={1.75} />
                Ajouter une connexion
              </Button>
            }
          />
        )}

        {connexions.length > 0 && (
          <section
            aria-label="Connexions"
            className="cascade-page rounded-lg border border-bordure bg-surface"
            style={{ '--rang': 1 } as CSSProperties}
          >
            {/* Six connexions visibles, les suivantes défilent dans le bloc. */}
            <ul className="max-h-[540px] divide-y divide-bordure-ligne overflow-y-auto">
              {connexions.map((connexion) => (
                <LigneConnexion
                  key={connexion.id}
                  connexion={connexion}
                  test={tests[connexion.id]}
                  onTester={() => void tester(connexion.id)}
                  onModifier={() => setParametres({ [PARAMETRE_CONNEXION]: connexion.id })}
                  onSupprimer={() => {
                    setASupprimer(connexion)
                    setConfirmationOuverte(true)
                  }}
                />
              ))}
            </ul>
          </section>
        )}

        {liste.etat === 'pret' && (
          <p
            className="cascade-page flex items-start gap-2.5 rounded-lg bg-fond-page px-4 py-3 text-libelle text-texte-doux"
            style={{ '--rang': 2 } as CSSProperties}
          >
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-texte-pale"
              strokeWidth={1.75}
            />
            <span>
              Saisissez un compte SQL qui n&apos;a que le droit de lecture : c&apos;est la vraie
              garantie. L&apos;application refuse tout ce qui n&apos;est pas un SELECT unique, mais
              seuls les droits du compte protègent la base à coup sûr.
            </span>
          </p>
        )}

        {journal.etat === 'erreur' && (
          <p role="alert" className="flex items-start gap-2 text-libelle text-danger-texte">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            Le journal des lectures n&apos;a pas pu être lu : {journal.message}
          </p>
        )}
        {journal.etat === 'pret' && journal.valeur.length > 0 && (
          <JournalAgents
            titre="Lectures des agents"
            compte={compter(journal.valeur.length, 'lecture', 'lectures')}
            colonnes={{ cible: 'Connexion', mesure: 'Lignes', texte: 'Requête' }}
            libelleCopie="Copier la requête"
            entrees={journal.valeur.map((lecture) => ({
              date: lecture.date,
              agentId: lecture.agentId,
              cible: lecture.connexion,
              mesure: lecture.nombreLignes,
              texte: lecture.requete
            }))}
            equipe={equipe}
            rang={3}
          />
        )}
      </div>

      <ModaleConnexion
        ouverte={creation || connexionOuverte !== undefined}
        connexion={creation ? null : (connexionOuverte ?? null)}
        onEnregistree={retenir}
        onFermer={fermer}
      />

      <Confirmation
        ouverte={confirmationOuverte}
        onOuvertureChange={setConfirmationOuverte}
        titre={`Supprimer la connexion « ${aSupprimer?.nom ?? ''} » ?`}
        description="Les agents ne pourront plus lire cette base. Le mot de passe chiffré est effacé avec elle."
        libelleAction="Supprimer"
        onConfirmer={async () => {
          if (aSupprimer) await supprimer(aSupprimer)
        }}
      />
    </div>
  )
}

interface ProprietesLigneConnexion {
  connexion: ConnexionBase
  test: EtatTest | undefined
  onTester(): void
  onModifier(): void
  onSupprimer(): void
}

function LigneConnexion({
  connexion,
  test,
  onTester,
  onModifier,
  onSupprimer
}: ProprietesLigneConnexion): React.JSX.Element {
  const enCours = test?.etat === 'en_cours'

  return (
    <li className="flex items-start gap-4 px-5 py-4">
      <Database
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-texte-pale"
        strokeWidth={1.75}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-medium text-texte">{connexion.nom}</h3>
          {!connexion.chiffrerEchange && (
            <PastilleStatut ton="attention">Échange non chiffré</PastilleStatut>
          )}
          {connexion.accepterCertificatInconnu && (
            <PastilleStatut ton="attention">Certificat non vérifié</PastilleStatut>
          )}
        </div>
        <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-petite text-texte-doux">
          <span className="font-mono text-code">{connexion.serveur}</span>
          <span aria-hidden="true">·</span>
          <span>
            <span className="sr-only">Base </span>
            {connexion.base ? (
              <span className="font-mono text-code">{connexion.base}</span>
            ) : (
              'base par défaut'
            )}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            compte <span className="font-mono text-code">{connexion.utilisateur}</span>
          </span>
        </p>
        <ResultatDuTest test={test} />
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="outline" size="sm" onClick={onTester} disabled={enCours}>
          {enCours && (
            <LoaderCircle
              aria-hidden="true"
              className="motion-safe:animate-spin"
              strokeWidth={1.75}
            />
          )}
          Tester
          <span className="sr-only"> {connexion.nom}</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={onModifier}>
          <Pencil strokeWidth={1.75} />
          Modifier
          <span className="sr-only"> {connexion.nom}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Supprimer ${connexion.nom}`}
          title={`Supprimer ${connexion.nom}`}
          onClick={onSupprimer}
        >
          <Trash2 strokeWidth={1.75} />
        </Button>
      </div>
    </li>
  )
}

/** Toujours présent, même vide : le lecteur d'écran annonce le résultat quand il arrive. */
function ResultatDuTest({ test }: { test: EtatTest | undefined }): React.JSX.Element {
  return (
    <div role="status">
      {test?.etat === 'en_cours' && (
        <p className="fondu mt-2 text-libelle text-texte-doux">Test de la connexion…</p>
      )}
      {test?.etat === 'fini' && (
        <p
          className={cn(
            'fondu mt-2 flex items-start gap-1.5 text-libelle',
            test.resultat.reussi ? 'text-succes-texte' : 'text-danger-texte'
          )}
        >
          {test.resultat.reussi ? (
            <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          ) : (
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          )}
          {test.resultat.message}
        </p>
      )}
    </div>
  )
}
