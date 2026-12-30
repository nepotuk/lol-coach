<# : LoL Coach Helfer. Holt deine Spiele aus ARAM: Mayhem aus dem League-Client in deinen privaten Datenplatz.
@echo off
setlocal
set "LOLCOACH_DATEI=%~f0"
powershell -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Expression (Get-Content -LiteralPath $env:LOLCOACH_DATEI -Raw -Encoding UTF8)"
exit /b
#>
# Was dieses Programm macht: Es fragt den League-Client auf diesem PC nach deinen letzten Spielen, sucht die aus ARAM: Mayhem heraus
# und legt sie ohne Spielernamen in deinem Datenplatz bei GitHub ab. Es liest nur. Am Spiel und am Client ändert es nichts,
# und während eines laufenden Spiels fragt es nichts ab. Entfernen: Datei noch einmal öffnen und E eingeben.
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
$Fassung = 1
$Ort = Join-Path $env:LOCALAPPDATA 'LoL-Coach'; $Einst = Join-Path $Ort 'einstellung.json'; $Fertig = Join-Path $Ort 'fertig.txt'; $Protokoll = Join-Path $Ort 'protokoll.txt'
$Autostart = Join-Path ([Environment]::GetFolderPath('Startup')) 'LoL Coach Helfer.lnk'
$GitHub = 'https://api.github.com'; if ($env:LOLCOACH_PROBE -match '^http://127\.0\.0\.1:\d+$') { $GitHub = $env:LOLCOACH_PROBE }
$Tempo = 60; if ($GitHub -ne 'https://api.github.com') { $Tempo = 1 }

function Notiere([string]$t) { try { if ((Test-Path $Protokoll) -and (Get-Item $Protokoll).Length -gt 200kb) { Remove-Item $Protokoll }; Add-Content -LiteralPath $Protokoll -Encoding UTF8 -Value ("{0:dd.MM.yyyy HH:mm:ss}  {1}" -f (Get-Date), $t) } catch {} }
function Jetzt { [long]([DateTime]::UtcNow - [DateTime]'1970-01-01').TotalMilliseconds }
function LiesEinstellung { if (Test-Path $Einst) { try { return Get-Content -LiteralPath $Einst -Raw -Encoding UTF8 | ConvertFrom-Json } catch {} }; return $null }
# Der Code liegt verschlüsselt da. Lesen kann ihn nur dieses Windows-Konto auf diesem PC.
function Oeffne($e) { [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR((ConvertTo-SecureString $e.code))) }

function Frage-GitHub($zugang, [string]$art, [string]$pfad, $inhalt) {
  $a = @{ Method = $art; Uri = "$GitHub/repos/$($zugang.repo)$pfad"; TimeoutSec = 30; UseBasicParsing = $true; Headers = @{ Authorization = "Bearer $($zugang.token)"; Accept = 'application/vnd.github+json'; 'User-Agent' = 'lol-coach-helfer' } }
  if ($null -ne $inhalt) { $a.Body = [Text.Encoding]::UTF8.GetBytes(($inhalt | ConvertTo-Json -Compress -Depth 4)); $a.ContentType = 'application/json' }
  Invoke-RestMethod @a
}
function Fehlernummer($f) { try { [int]$f.Exception.Response.StatusCode } catch { 0 } }
# Legt eine Datei an. Mit -ersetzen wird eine vorhandene überschrieben, sonst bleibt sie, wie sie ist.
function Lege-Ab($zugang, [string]$pfad, $daten, [string]$text, [switch]$ersetzen) {
  $b = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($daten | ConvertTo-Json -Compress -Depth 8)))
  for ($i = 0; $i -lt 5; $i++) {
    $k = @{ message = $text; content = $b; branch = 'main' }
    if ($ersetzen) { try { $k.sha = (Frage-GitHub $zugang 'GET' "/contents/$($pfad)?ref=main" $null).sha } catch { if ((Fehlernummer $_) -ne 404) { throw } } }
    try { [void](Frage-GitHub $zugang 'PUT' "/contents/$pfad" $k); return }
    catch { $n = Fehlernummer $_; if ($n -eq 422 -and -not $ersetzen) { return }; if ($n -ne 409 -and $n -ne 422) { throw }; Start-Sleep -Seconds (1 + $i * 2) }
  }
  throw "Ablegen klappt nicht: $pfad"
}

# Port und Kennwort vergibt der Client bei jedem Start neu. Sie gelten nur auf diesem PC.
function Finde-Client {
  $p = Get-CimInstance Win32_Process -Filter "Name='LeagueClientUx.exe'" -ErrorAction SilentlyContinue | Select-Object -First 1; if (-not $p) { return $null }
  if ($p.CommandLine -match '--app-port=(\d+)') { $port = $Matches[1]; if ($p.CommandLine -match '--remoting-auth-token=([\w-]+)') { return @{ port = $port; wort = $Matches[1] } } }
  $orte = @(); if ($p.ExecutablePath) { $orte += Split-Path $p.ExecutablePath }; $orte += 'C:\Riot Games\League of Legends'
  foreach ($o in $orte) { $l = Join-Path $o 'lockfile'; if (Test-Path -LiteralPath $l) { try {
    $s = New-Object IO.FileStream($l, 'Open', 'Read', 'ReadWrite'); $r = New-Object IO.StreamReader($s); $t = $r.ReadToEnd().Split(':'); $r.Close(); if ($t.Length -ge 5) { return @{ port = $t[2]; wort = $t[3] } } } catch {} } }
  return $null
}
function Frage-Client($c, [string]$pfad) {
  $k = "url = `"https://127.0.0.1:$($c.port)$pfad`"`nuser = `"riot:$($c.wort)`"`ninsecure`nsilent`nfail`nmax-time = 25"
  $t = $k | & "$env:SystemRoot\System32\curl.exe" -K -; if ($LASTEXITCODE -ne 0) { throw "Client antwortet nicht ($LASTEXITCODE): $($pfad -replace '\d{6,}', '…')" }
  $t = $t -join "`n"; if ($t) { return $t | ConvertFrom-Json }
}

function Ist-Mayhem($g) { ($g.gameMode -eq 'KIWI') -or (@(2400, 2401, 2405) -contains [int]$g.queueId) }
# Nur Zahlen: keine Namen, keine Kennungen von dir oder anderen.
function Mache-Spiel($g, $verlauf, [string]$puuid) {
  $ich = 0; foreach ($p in @($g.participantIdentities)) { if ($p.player.puuid -eq $puuid) { $ich = [int]$p.participantId } }
  if (-not $ich) { return $null }
  $spieler = @(foreach ($p in @($g.participants)) { $s = $p.stats
    @{ nr = [int]$p.participantId; team = [int]$p.teamId; champ = [int]$p.championId; sieg = [bool]$s.win; k = [int]$s.kills; d = [int]$s.deaths; a = [int]$s.assists
      cs = [int]$s.totalMinionsKilled + [int]$s.neutralMinionsKilled; gold = [int]$s.goldEarned; schaden = [int]$s.totalDamageDealtToChampions
      items = @([int]$s.item0, [int]$s.item1, [int]$s.item2, [int]$s.item3, [int]$s.item4, [int]$s.item5, [int]$s.item6)
      augments = @([int]$s.playerAugment1, [int]$s.playerAugment2, [int]$s.playerAugment3, [int]$s.playerAugment4, [int]$s.playerAugment5, [int]$s.playerAugment6) } })
  $tode = $null
  if ($verlauf -and @($verlauf.frames).Count -gt 1) {
    $stufe = @{}; $tode = @(foreach ($f in @($verlauf.frames)) {
      foreach ($e in @($f.events)) { if ($e.type -eq 'CHAMPION_KILL' -and $e.position) {
        @{ t = [long]$e.timestamp; wer = [int]$e.victimId; von = [int]$e.killerId; mit = @(foreach ($x in @($e.assistingParticipantIds)) { if ($x) { [int]$x } }); x = [int]$e.position.x; y = [int]$e.position.y; level = $stufe[[int]$e.victimId] } } }
      if ($f.participantFrames) { foreach ($q in $f.participantFrames.PSObject.Properties) { if ($q.Value.level) { $stufe[[int]$q.Name] = [int]$q.Value.level } } } })
  }
  @{ schema = 1; id = "$($g.platformId)_$($g.gameId)"; queue = [int]$g.queueId; art = [string]$g.gameMode; start = [long]$g.gameCreation; dauer = [int]$g.gameDuration; version = [string]$g.gameVersion; ich = $ich; spieler = $spieler; tode = $tode }
}
function Hole-Neue($zugang, $c, [int]$weit) {
  $da = @{}; if (Test-Path $Fertig) { foreach ($z in Get-Content -LiteralPath $Fertig) { $da[$z] = 1 } }
  $puuid = (Frage-Client $c '/lol-summoner/v1/current-summoner').puuid; if (-not $puuid) { return 0 }
  $neu = @(); for ($ab = 0; $ab -lt $weit; $ab += 20) {
    try { $l = @((Frage-Client $c "/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=$ab&endIndex=$($ab + 19)").games.games) } catch { if ($ab) { break }; throw }
    $neu += @($l | Where-Object { $_ -and (Ist-Mayhem $_) -and -not $da["$($_.platformId)_$($_.gameId)"] -and (($neu | ForEach-Object { $_.gameId }) -notcontains $_.gameId) }); if ($l.Count -lt 15) { break }
  }
  $n = 0; foreach ($k in $neu) {
    $g = Frage-Client $c "/lol-match-history/v1/games/$($k.gameId)"; $v = $null; try { $v = Frage-Client $c "/lol-match-history/v1/game-timelines/$($k.gameId)" } catch {}
    $id = "$($k.platformId)_$($k.gameId)"; $s = Mache-Spiel $g $v $puuid
    if ($s) { $s.id = $id; Lege-Ab $zugang "client/$id.json" $s 'Helfer: Mayhem-Spiel'; $n++ }
    Add-Content -LiteralPath $Fertig -Value $id; Start-Sleep -Milliseconds 700
  }
  return $n
}
function Melde($zugang, [bool]$gesehen) { Lege-Ab $zugang 'status/helfer.json' @{ schema = 1; zeit = (Jetzt); fassung = $Fassung; clientGesehen = $gesehen } 'Helfer: Stand' -ersetzen }

function Laufe {
  $e = LiesEinstellung; if (-not $e) { return }; $zugang = @{ repo = $e.repo; token = (Oeffne $e) }
  $gemeldet = [DateTime]::MinValue; $zuletzt = [DateTime]::MinValue; $vorher = ''; Notiere 'Gestartet'
  while ($true) {
    # Neu eingerichtet oder entfernt? Dann hört dieser Lauf von selbst auf.
    $j = LiesEinstellung; if (-not $j) { return }; if ($j.lauf -ne $e.lauf) { Notiere 'Beendet'; return }
    try {
      $c = Finde-Client
      if ($c) {
        $phase = ''; try { $phase = [string](Frage-Client $c '/lol-gameflow/v1/gameflow-phase') } catch {}
        $spielt = @('ChampSelect', 'GameStart', 'InProgress', 'Reconnect') -contains $phase
        if (-not $spielt -and ($phase -ne $vorher -or ((Get-Date) - $zuletzt).TotalMinutes -ge 5)) {
          $weit = 100; if (Test-Path $Fertig) { $weit = 20 }
          $n = Hole-Neue $zugang $c $weit; $zuletzt = Get-Date; $vorher = $phase; if (-not (Test-Path $Fertig)) { New-Item -ItemType File -Path $Fertig | Out-Null }
          if ($n) { Notiere "$n neue Spiele abgelegt" }
          if ($n -or ((Get-Date) - $gemeldet).TotalHours -ge 24) { Melde $zugang $true; $gemeldet = Get-Date }
        } elseif ($spielt) { $vorher = $phase }
      }
    } catch { Notiere "Fehler: $($_.Exception.Message)" }
    Start-Sleep -Seconds $Tempo
  }
}

function Sage([string]$t, [string]$f = 'Gray') { Write-Host "  $t" -ForegroundColor $f }
function Entferne { foreach ($x in @($Einst, $Autostart, $Fertig, $Protokoll, (Join-Path $Ort 'helfer.ps1'))) { if (Test-Path -LiteralPath $x) { Remove-Item -LiteralPath $x -Force } }; Sage 'Der Helfer ist entfernt. Deine Spiele in der App bleiben.' 'Green' }
function Richte-Ein {
  Write-Host ''; Sage 'Gankmaster Helfer' 'Cyan'; Sage 'Holt deine Spiele aus ARAM: Mayhem von selbst in die App.'; Write-Host ''
  if (LiesEinstellung) { $w = Read-Host '  Der Helfer ist schon eingerichtet. Enter = neu einrichten, E = entfernen'; if ($w -match '^[eE]') { Entferne; return } }
  $muster = '^lolcoach:([\w.-]+/[\w.-]+):([\w-]{20,})$'; $t = ''; try { $t = ([string](Get-Clipboard -Raw)).Trim() } catch {}
  $ausAblage = $t -match $muster
  while ($t -notmatch $muster) { Sage 'Tippe in der App auf "Code kopieren" und füg ihn hier mit der rechten Maustaste ein.'; $t = (Read-Host '  Code').Trim(); if (-not $t) { return } }
  [void]($t -match $muster); $zugang = @{ repo = $Matches[1]; token = $Matches[2] }
  try { $r = Frage-GitHub $zugang 'GET' '' $null } catch { if ((Fehlernummer $_) -eq 0) { Sage 'Keine Verbindung. Prüf dein Internet und öffne die Datei noch einmal.' 'Red' } else { Sage 'Der Code passt nicht. Kopier ihn in der App noch einmal.' 'Red' }; return }
  if (-not $r.private) { Sage 'Dieser Datenplatz ist nicht privat. Zu deinem Schutz höre ich hier auf.' 'Red'; return }
  if ($ausAblage) { try { Set-Clipboard -Value ' ' } catch {} }
  [void](New-Item -ItemType Directory -Force -Path $Ort); $ziel = Join-Path $Ort 'helfer.ps1'
  Get-Content -LiteralPath $env:LOLCOACH_DATEI -Raw -Encoding UTF8 | Set-Content -LiteralPath $ziel -Encoding UTF8
  if (Test-Path $Fertig) { Remove-Item $Fertig }
  @{ repo = $zugang.repo; code = (ConvertFrom-SecureString (ConvertTo-SecureString $zugang.token -AsPlainText -Force)); lauf = [Guid]::NewGuid().ToString() } | ConvertTo-Json | Set-Content -LiteralPath $Einst -Encoding UTF8
  $v = (New-Object -ComObject WScript.Shell).CreateShortcut($Autostart); $ps = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"; $wie = "-NoLogo -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$ziel`" lauf"; $v.TargetPath = $ps; $v.Arguments = $wie; $v.WindowStyle = 7; $v.WorkingDirectory = $Ort; $v.Description = 'LoL Coach Helfer'; $v.Save()
  Melde $zugang ([bool](Finde-Client))
  Start-Process -FilePath $ps -ArgumentList $wie -WindowStyle Hidden -WorkingDirectory $Ort
  Write-Host ''; Sage 'Fertig. Der Helfer läuft und startet ab jetzt mit Windows.' 'Green'
  if (Finde-Client) { Sage 'Deine letzten Mayhem-Spiele stehen gleich in der App.' } else { Sage 'Öffne League und melde dich an. Dann kommen deine letzten Mayhem-Spiele in die App.' }
}

if ($args -contains 'lauf') { Laufe }
else { try { Richte-Ein } catch { Sage "Das hat nicht geklappt: $($_.Exception.Message)" 'Red' }; Write-Host ''; if (-not $env:LOLCOACH_PROBE) { [void](Read-Host '  Enter schließt das Fenster') } }
