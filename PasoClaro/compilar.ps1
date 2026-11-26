$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root
$log = Join-Path $root 'build_log.txt'
function Log($m) { $l = "[$(Get-Date -Format HH:mm:ss)] $m"; Write-Host $l; Add-Content -Path $log -Value $l }
Set-Content -Path $log -Value "==== PasoClaro build ===="
$tools = Join-Path $env:USERPROFILE 'pasoclaro-tools'
New-Item -ItemType Directory -Force $tools | Out-Null
try {
  if (-not (Test-Path "$tools\jdk21\bin\java.exe")) {
    Log 'PASO 1/4: Descargando JDK 21...'
    Invoke-WebRequest 'https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse' -OutFile "$tools\jdk.zip"
    if (Test-Path "$tools\jdktmp") { Remove-Item "$tools\jdktmp" -Recurse -Force }
    Expand-Archive "$tools\jdk.zip" "$tools\jdktmp" -Force
    Move-Item (Get-ChildItem "$tools\jdktmp" -Directory | Select-Object -First 1).FullName "$tools\jdk21"
    Remove-Item "$tools\jdk.zip"
  }
  if (-not (Test-Path "$tools\gradle-8.11.1\bin\gradle.bat")) {
    Log 'PASO 1/4: Descargando Gradle 8.11.1...'
    Invoke-WebRequest 'https://services.gradle.org/distributions/gradle-8.11.1-bin.zip' -OutFile "$tools\gradle.zip"
    Expand-Archive "$tools\gradle.zip" $tools -Force
    Remove-Item "$tools\gradle.zip"
  }
} catch { Log "RESULTADO: FALLO_DESCARGA $($_.Exception.Message)"; Read-Host 'Enter para cerrar'; exit 1 }

$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
Set-Content -Path "$root\local.properties" -Value ('sdk.dir=' + ($sdk -replace '\\','\\')) -Encoding ASCII
$env:JAVA_HOME = "$tools\jdk21"
$env:ANDROID_HOME = $sdk
$env:Path = "$tools\jdk21\bin;$env:Path"

Log 'PASO 2/4: Compilando (la primera vez tarda varios minutos)...'
cmd /c "`"$tools\gradle-8.11.1\bin\gradle.bat`" assembleDebug --no-daemon --console=plain >> `"$log`" 2>&1"
if ($LASTEXITCODE -ne 0) { Log 'RESULTADO: FALLO_COMPILACION'; Read-Host 'Enter para cerrar'; exit 1 }
if (-not (Test-Path "$root\gradlew.bat")) { cmd /c "`"$tools\gradle-8.11.1\bin\gradle.bat`" wrapper --no-daemon >> `"$log`" 2>&1" }

$adb = "$sdk\platform-tools\adb.exe"
Log 'PASO 3/4: Instalando en el celular...'
cmd /c "`"$adb`" devices >> `"$log`" 2>&1"
cmd /c "`"$adb`" install -r `"$root\app\build\outputs\apk\debug\app-debug.apk`" >> `"$log`" 2>&1"
if ($LASTEXITCODE -ne 0) { Log 'RESULTADO: COMPILO_PERO_NO_INSTALO (conecta el celular por USB con depuracion)'; Read-Host 'Enter para cerrar'; exit 2 }
Log 'PASO 4/4: Abriendo la app...'
cmd /c "`"$adb`" shell am start -n com.boxfight.pasoclaro/.MainActivity >> `"$log`" 2>&1"
Log 'RESULTADO: LISTO'
Start-Sleep 10
