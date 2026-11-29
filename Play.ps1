param([switch]$InstallOnly)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$manifest = Get-Content -Raw .\assets\manifest.json | ConvertFrom-Json
$dir = Join-Path $PSScriptRoot 'assets\sprites'
New-Item -ItemType Directory -Force $dir | Out-Null
function Get-GitBlobHash([string]$Path) {
    $bytes = [IO.File]::ReadAllBytes($Path)
    $prefix = [Text.Encoding]::ASCII.GetBytes("blob " + $bytes.Length + [char]0)
    $sha = [Security.Cryptography.SHA1]::Create()
    try { $hash = $sha.ComputeHash([byte[]]($prefix + $bytes)); return ([BitConverter]::ToString($hash)).Replace('-','').ToLowerInvariant() } finally { $sha.Dispose() }
}
$assets = [ordered]@{}
foreach ($file in $manifest.files) {
    $target = Join-Path $dir $file.name
    if (!(Test-Path $target) -or (Get-GitBlobHash $target) -ne $file.sha) {
        $temp = $target + '.download'
        try {
            Invoke-WebRequest -UseBasicParsing -Uri ($manifest.mirror + $file.name) -OutFile $temp
            if ((Get-Item $temp).Length -ne $file.size -or (Get-GitBlobHash $temp) -ne $file.sha) { throw "Invalid asset: $($file.name)" }
            Move-Item -Force $temp $target
        } finally { if (Test-Path $temp) { Remove-Item $temp } }
    }
    $assets[$file.name] = 'data:image/png;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes($target))
}
$js = 'window.SOULCHAIN_ASSETS = ' + ($assets | ConvertTo-Json -Compress) + ';'
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'assets\sprites.js'),$js,[Text.UTF8Encoding]::new($false))
Write-Host "Verified $($manifest.files.Count) original pixel-art assets." -ForegroundColor Green
if (!$InstallOnly) { Start-Process (Join-Path $PSScriptRoot 'index.html') }
