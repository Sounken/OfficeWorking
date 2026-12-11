import { donnees } from './donnees'

export function App() {
  return (
    <main className="p-8">
      <h1 className="text-2xl">Bonjour {donnees.patient.prenom}</h1>
    </main>
  )
}
