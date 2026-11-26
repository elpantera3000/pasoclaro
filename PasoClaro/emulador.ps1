$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $root 'emulador_log.txt'
function Log($m) { $l = "[$(Get-Date -Format HH:mm:ss)] $m"; Write-Host $l; Add-Content -Path $log -Value $l }
Set-Content -Path $log -Value "==== Emulador PasoClaro ===="
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$adb = "$sdk\platform-tools\adb.exe"
$emu = "$sdk\emulator\emulator.exe"
$apk = "$root\app\build\outputs\apk\debug\app-debug.apk"

Log 'Revisando aceleracion...'
& "$sdk\emulator\emulator-check.exe" accel hyper-v 2>&1 | ForEach-Object { Add-Content -Path $log -Value $_ }
Log ('AVDs: ' + ((& $emu -list-avds) -join ', '))

function Start-Emu($extra) {
  $a = @('-avd','Medium_Phone_API_37.0','-no-snapshot-load','-gpu','auto') + $extra
  Log ('Lanzando emulador ' + ($a -join ' '))
  return Start-Process -FilePath $emu -ArgumentList $a -PassThru -RedirectStandardOutput "$root\emu_out.txt" -RedirectStandardError "$root\emu_err.txt"
}

$running = (& $adb devices) -match 'emulator-'
if (-not $running) {
  $p = Start-Emu @('-camera-back','webcam0','-camera-front','webcam0')
  Start-Sleep 25
  if ($p.HasExited) {
    Log "El emulador se cerro (codigo $($p.ExitCode)). Reintento sin webcam..."
    Get-Content "$root\emu_out.txt","$root\emu_err.txt" -ErrorAction SilentlyContinue | Select-Object -Last 30 | ForEach-Object { Add-Content -Path $log -Value $_ }
    $p = Start-Emu @('-camera-back','virtualscene')
    Start-Sleep 25
    if ($p.HasExited) {
      Log "RESULTADO: EMULADOR_NO_ARRANCA (codigo $($p.ExitCode))"
      Get-Content "$root\emu_out.txt","$root\emu_err.txt" -ErrorAction SilentlyContinue | Select-Object -Last 40 | ForEach-Object { Add-Content -Path $log -Value $_ }
      Read-Host 'Enter para cerrar'; exit 1
    }
  }
}
Log 'Esperando a que encienda (hasta 4 min)...'
$ok = $false
for ($i = 0; $i -lt 120; $i++) {
  $devs = (& $adb devices) -match 'emulator-\d+\s+device'
  if ($devs) {
    $boot = (& $adb shell getprop sys.boot_completed 2>$null)
    if ($boot -and $boot.Trim() -eq '1') { $ok = $true; break }
  }
  Start-Sleep 2
}
if (-not $ok) {
  Log 'RESULTADO: NO_TERMINO_DE_ENCENDER'
  Get-Content "$root\emu_out.txt","$root\emu_err.txt" -ErrorAction SilentlyContinue | Select-Object -Last 40 | ForEach-Object { Add-Content -Path $log -Value $_ }
  Read-Host 'Enter para cerrar'; exit 1
}
Log 'Instalando PasoClaro...'
& $adb install -r $apk 2>&1 | ForEach-Object { Add-Content -Path $log -Value $_ }
& $adb shell pm grant com.boxfight.pasoclaro android.permission.CAMERA 2>&1 | Out-Null
& $adb shell am start -n com.boxfight.pasoclaro/.MainActivity 2>&1 | Out-Null
Log 'RESULTADO: LISTO'
Start-Sleep 5
