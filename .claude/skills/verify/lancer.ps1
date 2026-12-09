# Lance l'application construite sur des données d'essai, cachée, avec une capture ou un scénario,
# puis rend la main. Voir SKILL.md à côté.
#   powershell -File .claude\skills\verify\lancer.ps1 -Route /bureau -Capture C:\chemin\ecran.png
#   powershell -File .claude\skills\verify\lancer.ps1 -Scenario C:\chemin\scenario.js -DelaiMax 300
param(
  [string]$Route = '',
  [string]$Capture = '',
  [string]$Scenario = '',
  # Dossier de données d'essai ; absent : un dossier neuf dans le dossier temporaire.
  [string]$Donnees = '',
  # Délai de garde en secondes (60 par défaut dans l'application).
  [int]$DelaiMax = 0,
  [switch]$SansConstruire
)

$ErrorActionPreference = 'Stop'
$racine = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path

if (-not $Capture -and -not $Scenario) {
  Write-Output "Il faut -Capture ou -Scenario : sans l'un des deux, la fenêtre s'ouvrirait et resterait ouverte."
  exit 2
}
if ($Scenario -and -not (Test-Path $Scenario)) {
  Write-Output "Scénario introuvable : $Scenario"
  exit 2
}
if (-not $Donnees) {
  $Donnees = Join-Path $env:TEMP ("officeworking-verif-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
}
New-Item -ItemType Directory -Force $Donnees | Out-Null

Push-Location $racine
try {
  if (-not $SansConstruire) {
    $construction = & npx --no-install electron-vite build
    if ($LASTEXITCODE -ne 0) {
      $construction | Select-Object -Last 30
      Write-Output 'Construction en échec.'
      exit 1
    }
  }

  # Les variables ne valent que pour ce lancement : l'état d'avant est remis ensuite.
  $variables = @{
    OFFICEWORKING_DONNEES   = $Donnees
    OFFICEWORKING_ROUTE     = $Route
    OFFICEWORKING_CAPTURE   = $Capture
    OFFICEWORKING_SCENARIO  = $Scenario
    OFFICEWORKING_DELAI_MAX = $(if ($DelaiMax -gt 0) { "$DelaiMax" } else { '' })
    # Hérité d'un terminal de Claude Code, il ferait d'Electron un simple Node.
    ELECTRON_RUN_AS_NODE    = ''
  }
  $avant = @{}
  foreach ($nom in $variables.Keys) {
    $avant[$nom] = [Environment]::GetEnvironmentVariable($nom)
    $valeur = $variables[$nom]
    [Environment]::SetEnvironmentVariable($nom, $(if ($valeur) { $valeur } else { $null }))
  }
  try {
    $electron = Join-Path $racine 'node_modules\electron\dist\electron.exe'
    # Electron écrit aussi sur la sortie d'erreur : sans ce réglage, la première ligne qui en
    # vient arrêterait le script (Windows PowerShell 5.1).
    $ErrorActionPreference = 'Continue'
    $sortie = & $electron . 2>&1 | ForEach-Object { "$_" }
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
  }
  finally {
    foreach ($nom in $avant.Keys) { [Environment]::SetEnvironmentVariable($nom, $avant[$nom]) }
  }

  $sortie | Select-Object -Last 40
  Write-Output "---"
  Write-Output "Code de sortie : $code"
  Write-Output "Données d'essai : $Donnees"
  if ($Capture) {
    if (Test-Path $Capture) { Write-Output "Capture : $Capture" } else { Write-Output "Capture absente : $Capture" }
  }
  exit $code
}
finally {
  Pop-Location
}
