import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { CircleAlert, Plus, Server, ServerOff, ShieldCheck, SquareTerminal } from 'lucide-react'
import type { CommandeServeur, Serveur } from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { EnTetePage } from '@renderer/components/EnTetePage'
import { EtatVide } from '@renderer/components/EtatVide'
import { JournalAgents } from '@renderer/components/JournalAgents'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { compter } from '@renderer/lib/format'
import { useTests } from '@renderer/lib/useTests'
import { useMoteur } from '@renderer/moteur/contexte'
import { LigneServeur } from './LigneServeur'
import { ModaleServeur } from './ModaleServeur'
import { adresseDuTerminal, useEcranAffiche, useTerminauxDistants } from './terminaux'

// Le serveur ouvert vit dans l'adresse : `?serveur=<id>` pour le modifier, `?creer` pour en
// ajouter un.
const PARAMETRE_SERVEUR = 'serveur'
const PARAMETRE_CREATION = 'creer'

type Chargement<T> =
  { etat: 'chargement' } | { etat: 'pret'; valeur: T } | { etat: 'erreur'; message: string }

const LIBELLES_ISSUE: Record<Exclude<CommandeServeur['issue'], 'terminee'>, string> = {
  interrompue: 'Interrompue',
  echec: 'Échec',
  refusee: 'Refusée',
  sans_reponse: 'Sans réponse'
}

function resultatDe({ issue, codeRetour }: CommandeServeur): string {
  if (issue !== 'terminee') return LIBELLES_ISSUE[issue]
  return codeRetour === null ? 'Arrêtée' : `Code ${codeRetour}`
}

export function PageServeurs(): React.JSX.Element {
  const { equipe, accords, versionConsommation } = useMoteur()
  const [parametres, setParametres] = useSearchParams()
  const naviguer = useNavigate()
  const { terminaux } = useTerminauxDistants()
  const ecranAffiche = useEcranAffiche()
  const [liste, setListe] = useState<Chargement<Serveur[]>>({ etat: 'chargement' })
  const [tentative, setTentative] = useState(0)
  const [journal, setJournal] = useState<Chargement<CommandeServeur[]>>({ etat: 'chargement' })
  const [aSupprimer, setASupprimer] = useState<Serveur | null>(null)
  const [confirmationOuverte, setConfirmationOuverte] = useState(false)
  const serveurs =
    liste.etat === 'pret' ? [...liste.valeur].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')) : []
  const serveurDuCompte = (compteId: string): string =>
    serveurs.find((s) => s.comptes.some((c) => c.id === compteId))?.id ?? ''
  // Un test porte sur un compte : son identifiant est unique d'un serveur à l'autre.
  const { tests, tester, oublier } = useTests((compteId) =>
    window.bureau.serveurs.tester(serveurDuCompte(compteId), compteId)
  )

  useEffect(() => {
    let actif = true
    window.bureau.serveurs.lister().then(
      (serveurs) => actif && setListe({ etat: 'pret', valeur: serveurs }),
      (e: unknown) => actif && setListe({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [tentative])

  // Les commandes se lancent pendant les tours des agents, après un accord : le journal est relu à
  // chaque tour compté et à chaque accord donné ou refusé.
  useEffect(() => {
    let actif = true
    window.bureau.serveurs.journal().then(
      (commandes) => actif && setJournal({ etat: 'pret', valeur: commandes }),
      (e: unknown) => actif && setJournal({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [versionConsommation, accords.length])

  const idOuvert = parametres.get(PARAMETRE_SERVEUR)
  const serveurOuvert = serveurs.find((serveur) => serveur.id === idOuvert)
  const creation = parametres.has(PARAMETRE_CREATION)
  const vide = liste.etat === 'pret' && serveurs.length === 0

  const ouvrirCreation = (): void => setParametres({ [PARAMETRE_CREATION]: '' })
  const fermer = (): void => setParametres({}, { replace: true })

  function remplacer(serveur: Serveur): void {
    setListe((avant) =>
      avant.etat === 'pret'
        ? { etat: 'pret', valeur: [...avant.valeur.filter((s) => s.id !== serveur.id), serveur] }
        : avant
    )
    for (const compte of serveur.comptes) oublier(compte.id)
  }

  async function reconnaitre(serveur: Serveur, empreinte: string, compteId: string): Promise<void> {
    remplacer(await window.bureau.serveurs.reconnaitre(serveur.id, empreinte))
    void tester(compteId)
  }

  /** Un refus (clé à reconnaître, mot de passe) s'affiche sur la ligne du compte, comme un test. */
  function ouvrirTerminal(serveurId: string, compteId: string): void {
    void tester(compteId, async () => {
      const ouverture = await window.bureau.serveurs.ouvrirTerminal(serveurId, compteId)
      if (ouverture.terminal === null) return { reussi: false, ...ouverture }
      if (ecranAffiche()) naviguer(adresseDuTerminal(ouverture.terminal.id))
      return { reussi: true, message: 'Terminal ouvert.' }
    })
  }

  async function supprimer(serveur: Serveur): Promise<void> {
    await window.bureau.serveurs.supprimer(serveur.id)
    setListe((avant) =>
      avant.etat === 'pret'
        ? { etat: 'pret', valeur: avant.valeur.filter((s) => s.id !== serveur.id) }
        : avant
    )
    for (const compte of serveur.comptes) oublier(compte.id)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-8 pt-4 pb-8">
        <EnTetePage
          className="cascade-page"
          titre="Serveurs"
          description="Ouvrez-y un terminal. Un agent, lui, demande votre accord à chaque commande."
          actions={
            <>
              {terminaux.length > 0 && (
                <Button variant="outline" asChild>
                  <Link to="/serveurs/terminaux">
                    <SquareTerminal strokeWidth={1.75} />
                    {compter(terminaux.length, 'terminal', 'terminaux')}
                  </Link>
                </Button>
              )}
              {!vide && (
                <Button onClick={ouvrirCreation}>
                  <Plus strokeWidth={1.75} />
                  Nouveau serveur
                </Button>
              )}
            </>
          }
        />

        {liste.etat === 'erreur' && (
          <EtatVide
            icone={ServerOff}
            titre="Les serveurs n'ont pas pu être lus."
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
            className="py-12"
            icone={Server}
            titre="Aucun serveur relié"
            description="Saisissez l'adresse, puis un ou plusieurs comptes : Windows chiffre leurs mots de passe sur ce poste. Les agents ne voient que le nom du serveur et de ses comptes, et chaque commande attend votre accord."
            action={
              <Button onClick={ouvrirCreation}>
                <Plus strokeWidth={1.75} />
                Ajouter un serveur
              </Button>
            }
          />
        )}

        {serveurs.length > 0 && (
          <section
            aria-label="Serveurs"
            className="cascade-page rounded-lg border border-bordure bg-surface"
            style={{ '--rang': 1 } as CSSProperties}
          >
            <ul className="max-h-[540px] divide-y divide-bordure-ligne overflow-y-auto">
              {serveurs.map((serveur) => (
                <LigneServeur
                  key={serveur.id}
                  serveur={serveur}
                  tests={tests}
                  onTester={(compteId) => void tester(compteId)}
                  onOuvrirTerminal={(compteId) => ouvrirTerminal(serveur.id, compteId)}
                  onReconnaitre={(empreinte, compteId) => reconnaitre(serveur, empreinte, compteId)}
                  onModifier={() => setParametres({ [PARAMETRE_SERVEUR]: serveur.id })}
                  onSupprimer={() => {
                    setASupprimer(serveur)
                    setConfirmationOuverte(true)
                  }}
                />
              ))}
            </ul>
          </section>
        )}

        {liste.etat === 'pret' && (
          <p
            className="cascade-page flex items-start gap-2 rounded-lg bg-fond-page px-4 py-3 text-libelle text-texte-doux"
            style={{ '--rang': 2 } as CSSProperties}
          >
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-texte-pale"
              strokeWidth={1.75}
            />
            <span>
              Saisissez des comptes aux droits limités : c&apos;est la vraie garantie. Vous lisez
              chaque commande d&apos;un agent avant qu&apos;elle parte, même en mode automatique. Ce
              qu&apos;elle affiche est lu par l&apos;agent : refusez celle qui montrerait des
              données de patients ou un mot de passe.
            </span>
          </p>
        )}

        {journal.etat === 'erreur' && (
          <p role="alert" className="flex items-start gap-2 text-libelle text-danger-texte">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            Le journal des commandes n&apos;a pas pu être lu : {journal.message}
          </p>
        )}
        {journal.etat === 'pret' && journal.valeur.length > 0 && (
          <JournalAgents
            titre="Commandes des agents"
            compte={compter(journal.valeur.length, 'commande', 'commandes')}
            colonnes={{ cible: 'Serveur', mesure: 'Résultat', texte: 'Commande' }}
            libelleCopie="Copier la commande"
            entrees={journal.valeur.map((entree) => ({
              date: entree.date,
              agentId: entree.agentId,
              cible: entree.serveur,
              precision: `compte ${entree.compte}`,
              mesure: resultatDe(entree),
              texte: entree.commande
            }))}
            equipe={equipe}
            rang={3}
          />
        )}
      </div>

      <ModaleServeur
        ouverte={creation || serveurOuvert !== undefined}
        serveur={creation ? null : (serveurOuvert ?? null)}
        onEnregistre={(serveur) => {
          remplacer(serveur)
          fermer()
        }}
        onFermer={fermer}
      />

      <Confirmation
        ouverte={confirmationOuverte}
        onOuvertureChange={setConfirmationOuverte}
        titre={`Supprimer le serveur « ${aSupprimer?.nom ?? ''} » ?`}
        description="Les agents ne pourront plus y lancer de commande. Ses comptes et leurs mots de passe chiffrés sont effacés avec lui. Rien ne change sur le serveur."
        libelleAction="Supprimer"
        onConfirmer={async () => {
          if (aSupprimer) await supprimer(aSupprimer)
        }}
      />
    </div>
  )
}
