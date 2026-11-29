param([switch]$InstallOnly)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Get-Command node -ErrorAction SilentlyContinue) -or !(Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'Node.js 20 or newer is required. Install from https://nodejs.org/.' }
Write-Host 'Installing pinned Three.js engine...' -ForegroundColor Cyan
& npm.cmd install --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
$manifest = Get-Content -Raw .\assets\models.json | ConvertFrom-Json
$dir = Join-Path $PSScriptRoot 'assets\models'
New-Item -ItemType Directory -Force $dir | Out-Null
function Get-GitBlobHash([string]$Path) {
    $bytes = [IO.File]::ReadAllBytes($Path)
    $prefix = [Text.Encoding]::ASCII.GetBytes("blob " + $bytes.Length + [char]0)
    $sha = [Security.Cryptography.SHA1]::Create()
    try { $hash = $sha.ComputeHash([byte[]]($prefix + $bytes)); return ([BitConverter]::ToString($hash)).Replace('-','').ToLowerInvariant() } finally { $sha.Dispose() }
}
$i=0
foreach ($file in $manifest.files) {
    $i++
    $target = Join-Path $dir $file.name
    if (!(Test-Path $target) -or (Get-GitBlobHash $target) -ne $file.sha) {
        Write-Host "[$i/$($manifest.files.Count)] Downloading $($file.name)"
        $temp = $target + '.download'
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $file.url -OutFile $temp
            if ((Get-Item $temp).Length -ne $file.size -or (Get-GitBlobHash $temp) -ne $file.sha) { throw "Invalid model: $($file.name)" }
            Move-Item -Force $temp $target
        } finally { if (Test-Path $temp) { Remove-Item $temp } }
    }
}
Write-Host "Verified $($manifest.files.Count) original 3D assets." -ForegroundColor Green
if ($InstallOnly) { return }
$base='http://127.0.0.1:41731'
function Test-GameServer {
    try { return (Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 -Uri "$base/health").Content -eq 'SoulChain-3D-0.4' } catch { return $false }
}
if (!(Test-GameServer)) {
    $proc=Start-Process -FilePath 'node' -ArgumentList 'server.mjs' -WorkingDirectory $PSScriptRoot -PassThru
    $ready=$false
    for ($j=0;$j -lt 30;$j++) { Start-Sleep -Milliseconds 300; if (Test-GameServer) { $ready=$true; break }; if ($proc.HasExited) { break } }
    if (!$ready) { throw 'Game server could not start. Check port 41731 and the Node.js console.' }
}
Start-Process "$base/"
