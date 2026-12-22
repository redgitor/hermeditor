# hermeditor installer (Windows PowerShell 5.1+)
# Кладёт плагин в системную папку UXP и регистрирует его в PluginsInfo Premiere.
# Запускается двойным кликом по install.cmd; права администратора запросит сам (UAC).

$ErrorActionPreference = 'Stop'

# прежние идентификаторы плагина: папки и регистрацию убираем, настройки переносим
$script:RetiredPluginIds = @('com.hermeditor.ai-action-panel')

function Test-IsAdmin {
    $p = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Update-PluginRegistry {
    param(
        [string]$InfoPath,
        [string]$PluginId,
        [string]$Version,
        [string]$Name,
        [string]$MinVersion
    )
    $dir = Split-Path -Parent $InfoPath
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    $data = @{ plugins = @() }
    if (Test-Path $InfoPath) {
        $raw = Get-Content -Raw -Encoding UTF8 $InfoPath
        if ($raw -and $raw.Trim()) {
            $parsed = $raw | ConvertFrom-Json
            if ($parsed -and ($parsed.PSObject.Properties.Name -contains 'plugins')) { $data = $parsed }
        }
    }
    $kept = @()
    foreach ($p in @($data.plugins)) {
        if ($null -eq $p) { continue }
        if ([string]$p.pluginId -eq $PluginId) { continue }
        if ($script:RetiredPluginIds -contains [string]$p.pluginId) { continue }
        $kept += $p
    }
    $entry = [pscustomobject]@{
        hostMinVersion = $MinVersion
        name           = $Name
        path           = ('$systemPlugins\External\' + $PluginId + '_' + $Version)
        pluginId       = $PluginId
        status         = 'enabled'
        type           = 'uxp'
        versionString  = $Version
    }
    $kept += $entry
    $data.plugins = @($kept)
    $json = $data | ConvertTo-Json -Depth 20
    [System.IO.File]::WriteAllText($InfoPath, $json, (New-Object System.Text.UTF8Encoding($false)))
    return $true
}

function Install-Hermeditor {
    param([string]$ScriptDir)

    $manifestPath = Join-Path $ScriptDir 'manifest.json'
    if (-not (Test-Path $manifestPath)) { throw 'manifest.json рядом со скриптом не найден' }
    $m = Get-Content -Raw -Encoding UTF8 $manifestPath | ConvertFrom-Json
    $id = [string]$m.id
    $ver = [string]$m.version
    $name = [string]$m.name
    $minVer = '25.6.0'
    if ($m.host -and $m.host.minVersion) { $minVer = [string]$m.host.minVersion }

    # «живой» Premiere: есть потоки и заметная память; зомби-процессы (0 потоков, ~0 МБ) пропускаем
    $prem = Get-Process -ErrorAction SilentlyContinue | Where-Object {
        if ($_.Name -notlike 'Adobe Premiere Pro*') { return $false }
        $th = 0; try { $th = @($_.Threads).Count } catch { $th = 0 }
        $ws = 0; try { $ws = $_.WorkingSet64 } catch { $ws = 0 }
        return ($th -gt 0 -and $ws -gt 20MB)
    }
    if ($prem) {
        Write-Host 'Premiere Pro сейчас запущен. Закройте его и запустите установщик снова.' -ForegroundColor Yellow
        return 2
    }

    $external = Join-Path ([Environment]::GetFolderPath('CommonProgramFiles')) 'Adobe\UXP\Plugins\External'
    if (-not (Test-Path $external)) { New-Item -ItemType Directory -Force -Path $external | Out-Null }

    # прошлые версии этого плагина — удаляем (настройки в профиле пользователя не трогаем)
    $prefixes = @($id + '_') + ($script:RetiredPluginIds | ForEach-Object { $_ + '_' })
    Get-ChildItem -Directory $external -ErrorAction SilentlyContinue | Where-Object {
        $n = $_.Name
        $hit = $false
        foreach ($pfx in $prefixes) { if ($n.StartsWith($pfx)) { $hit = $true } }
        $hit
    } | ForEach-Object {
        Remove-Item -Recurse -Force $_.FullName
        Write-Host ('Удалена прошлая версия: ' + $_.Name)
    }

    # перенос настроек (store.json) из хранилища прежнего идентификатора, если у нового их ещё нет
    $storageRoot = Join-Path $env:APPDATA 'Adobe\UXP\PluginsStorage'
    if (Test-Path $storageRoot) {
        $pproRoot = Join-Path $storageRoot 'PPRO'
        if (Test-Path $pproRoot) {
            Get-ChildItem -Directory $pproRoot -ErrorAction SilentlyContinue | ForEach-Object {
                $ext = Join-Path $_.FullName 'External'
                if (Test-Path $ext) {
                    $newStore = Join-Path (Join-Path $ext $id) 'PluginData\store.json'
                    if (-not (Test-Path $newStore)) {
                        foreach ($oid in $script:RetiredPluginIds) {
                            $oldStore = Join-Path (Join-Path $ext $oid) 'PluginData\store.json'
                            if (Test-Path $oldStore) {
                                $dstDir = Split-Path -Parent $newStore
                                if (-not (Test-Path $dstDir)) { New-Item -ItemType Directory -Force -Path $dstDir | Out-Null }
                                Copy-Item -Path $oldStore -Destination $newStore -Force
                                Write-Host ('Настройки перенесены из прежнего идентификатора: ' + $oid)
                                break
                            }
                        }
                    }
                }
            }
        }
    }

    $dst = Join-Path $external ($id + '_' + $ver)
    New-Item -ItemType Directory -Force -Path $dst | Out-Null
    foreach ($f in @('manifest.json', 'index.html', 'styles.css', 'strings.js', 'png.js', 'index.js')) {
        $s = Join-Path $ScriptDir $f
        if (-not (Test-Path $s)) { throw ('в комплекте нет файла ' + $f) }
        Copy-Item -Path $s -Destination (Join-Path $dst $f) -Force
    }
    $srcAssets = Join-Path $ScriptDir 'assets'
    if (-not (Test-Path $srcAssets)) { throw 'в комплекте нет папки assets' }
    New-Item -ItemType Directory -Force -Path (Join-Path $dst 'assets') | Out-Null
    Copy-Item -Path (Join-Path $srcAssets '*') -Destination (Join-Path $dst 'assets') -Recurse -Force
    foreach ($f in @('manifest.json', 'index.html', 'styles.css', 'strings.js', 'png.js', 'index.js')) {
        if (-not (Test-Path (Join-Path $dst $f))) { throw ('не удалось скопировать ' + $f) }
    }
    foreach ($f in @('assets\folder.png', 'assets\logo-header.png', 'assets\icons\play.png')) {
        if (-not (Test-Path (Join-Path $dst $f))) { throw ('не удалось скопировать ' + $f) }
    }
    Write-Host ('Плагин установлен: ' + $dst)

    # регистрация в Premiere
    $info = Join-Path $env:APPDATA 'Adobe\UXP\PluginsInfo\v1\premierepro.json'
    if (Test-Path $info) { Copy-Item -Path $info -Destination ($info + '.bak') -Force }
    Update-PluginRegistry -InfoPath $info -PluginId $id -Version $ver -Name $name -MinVersion $minVer | Out-Null
    Write-Host ('Premiere: плагин зарегистрирован (' + $id + ' ' + $ver + ')')

    Write-Host ''
    Write-Host ('Готово: hermeditor ' + $ver + ' установлен.') -ForegroundColor Green
    Write-Host 'Запустите Premiere Pro и откройте: Окно → Расширения → hermeditor'
    return 0
}

# ---- main (выполняется только при запуске файла, не при dot-source для тестов) ----
if ($MyInvocation.InvocationName -ne '.') {
    $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    if (-not (Test-IsAdmin)) {
        Write-Host 'Для установки нужны права администратора — открывается окно UAC...'
        try {
            $args = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $PSCommandPath + '"'))
            $p = Start-Process powershell.exe -Verb RunAs -ArgumentList $args -PassThru -Wait
            exit $p.ExitCode
        } catch {
            Write-Host 'Не удалось получить права администратора. Установка отменена.'
            Read-Host 'Нажмите Enter, чтобы закрыть'
            exit 1
        }
    }
    $code = 1
    try { $code = Install-Hermeditor -ScriptDir $scriptDir } catch {
        Write-Host ('Ошибка установки: ' + $_.Exception.Message) -ForegroundColor Red
        $code = 1
    }
    Read-Host 'Нажмите Enter, чтобы закрыть'
    exit $code
}
