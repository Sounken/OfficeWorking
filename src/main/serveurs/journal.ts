import type { CommandeServeur } from '@shared/contrat'
import { creerJournal } from '../noyau/journal'

export const journalDesCommandes = creerJournal<CommandeServeur>('journal-commandes.jsonl')
