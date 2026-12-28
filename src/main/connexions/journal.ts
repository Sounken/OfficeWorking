import type { LectureBase } from '@shared/contrat'
import { creerJournal } from '../noyau/journal'

export const journalDesLectures = creerJournal<LectureBase>('journal-lectures.jsonl')
