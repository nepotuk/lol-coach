# Prüft den Helfer auf einem echten Windows gegen einen nachgebauten Client und ein nachgebautes GitHub.
$ErrorActionPreference = 'Stop'; $w = Join-Path $env:RUNNER_TEMP 'helfer probe'; New-Item -ItemType Directory -Force $w | Out-Null; $bilanz = 0
function Pruefe([string]$t, $ok) { if ($ok) { Write-Host "gut       $t" } else { Write-Host "SCHLECHT  $t"; $script:bilanz++ } }
function Warte([scriptblock]$b, [int]$s = 60) { for ($i = 0; $i -lt $s * 2; $i++) { try { if (& $b) { return $true } } catch {}; Start-Sleep -Milliseconds 500 }; return $false }
function Stand { Get-Content -LiteralPath "$w\stand.json" -Raw -Encoding UTF8 | ConvertFrom-Json }
$ossl = (Get-Command openssl -ErrorAction SilentlyContinue).Source; if (-not $ossl) { $ossl = 'C:\Program Files\Git\usr\bin\openssl.exe' }
$ErrorActionPreference = 'Continue'; & $ossl req -x509 -newkey rsa:2048 -nodes -keyout "$w\k.pem" -out "$w\c.pem" -days 2 -subj '/CN=127.0.0.1' 2>$null; $ErrorActionPreference = 'Stop'
Copy-Item (Get-Command node).Source "$w\LeagueClientUx.exe"; Copy-Item public\helfer\LoL-Coach-Helfer.cmd "$w\LoL-Coach-Helfer (1).cmd"
$nach = Start-Process "$w\LeagueClientUx.exe" -PassThru -NoNewWindow -ArgumentList "`"$PWD\tests\helfer\nachbau.mjs`" --app-port=51999 --remoting-auth-token=Ab_c-9 51998 `"$w\c.pem`" `"$w\k.pem`" `"$w\stand.json`""
[void](Warte { Test-Path "$w\stand.json" } 20); $env:LOLCOACH_PROBE = 'http://127.0.0.1:51998'; $ort = "$env:LOCALAPPDATA\LoL-Coach"; $start = Join-Path ([Environment]::GetFolderPath('Startup')) 'LoL Coach Helfer.lnk'

Set-Clipboard 'lolcoach:wer/offen:github_pat_probe_1234567890'; $t = (cmd /c "`"$w\LoL-Coach-Helfer (1).cmd`"" | Out-String); Pruefe 'Öffentlicher Platz wird abgelehnt' (($t -match 'nicht privat') -and -not (Test-Path "$ort\einstellung.json"))
Set-Clipboard 'lolcoach:wer/platz:github_pat_falsch_1234567890'; $t = (cmd /c "`"$w\LoL-Coach-Helfer (1).cmd`"" | Out-String); Pruefe 'Falscher Code wird erkannt' ($t -match 'passt nicht')
Set-Clipboard 'lolcoach:wer/platz:github_pat_probe_1234567890'; $t = (cmd /c "`"$w\LoL-Coach-Helfer (1).cmd`"" | Out-String); Write-Host $t
Pruefe 'Einrichten klappt' ($t -match 'Fertig\. Der Helfer'); Pruefe 'Zwischenablage ist geleert' (-not (([string](Get-Clipboard -Raw)) -match 'github_pat')); Pruefe 'Autostart ist da' (Test-Path $start)
Pruefe 'Code liegt nicht lesbar da' (-not (Get-ChildItem $ort | Get-Content -Raw | Select-String 'github_pat_probe'))
Pruefe 'Alle drei Mayhem-Spiele sind da, auch das alte' (Warte { (@((Stand).ablage.PSObject.Properties.Name) -like 'client/*').Count -eq 3 }); $s = Stand
$e = $s.ablage.'client/EUW1_9000000003.json'.text; $g = $e | ConvertFrom-Json; Write-Host $e
Pruefe 'Keine Namen und Kennungen dabei' (-not ($e -match 'Geheim|puuid|probe')); Pruefe 'Eigener Platz erkannt' ($g.ich -eq 4); Pruefe 'Zehn Spieler' ($g.spieler.Count -eq 10)
Pruefe 'Augments da' (($g.spieler[3].augments -join ',') -eq '1373,2132,1077,1416,0,0'); Pruefe 'Tode mit Ort und Level' ($g.tode.Count -eq 2 -and $g.tode[0].x -eq 6000 -and $g.tode[0].level -eq 3)
Pruefe 'Listen bleiben Listen' (($e -match '"mit":\[7\]') -and ($e -match '"mit":\[\]')); Pruefe 'Ohne Verlauf bleibt das Spiel trotzdem' ($null -eq ($s.ablage.'client/EUW1_7000000001.json'.text | ConvertFrom-Json).tode)
Pruefe 'Stand gemeldet' (Warte { ((Stand).ablage.'status/helfer.json'.text | ConvertFrom-Json).clientGesehen })
Invoke-RestMethod "$env:LOLCOACH_PROBE/phase?p=InProgress" | Out-Null; Start-Sleep 5; $v = @((Stand).fragen -like '*matches*').Count; Start-Sleep 5; Pruefe 'Im Spiel wird nichts abgefragt' (@((Stand).fragen -like '*matches*').Count -eq $v)
Invoke-RestMethod "$env:LOLCOACH_PROBE/phase?p=EndOfGame" | Out-Null; Pruefe 'Nach dem Spiel sieht er gleich nach' (Warte { @((Stand).fragen -like '*matches*').Count -gt $v } 20)
Pruefe 'Nichts doppelt abgelegt' ((Stand).ablage.'client/EUW1_9000000003.json'.n -eq 1)
$t = ('E' | cmd /c "`"$w\LoL-Coach-Helfer (1).cmd`"" | Out-String); Pruefe 'Entfernen räumt auf' (($t -match 'entfernt') -and -not (Test-Path $start) -and -not (Test-Path "$ort\einstellung.json"))
Pruefe 'Der Lauf im Hintergrund endet' (Warte { -not (Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'helfer\.ps1' }) } 30)
if (Test-Path "$ort\protokoll.txt") { Get-Content "$ort\protokoll.txt" }; Stop-Process -Id $nach.Id; Write-Host "Schlecht: $bilanz"; exit $bilanz
