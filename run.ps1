param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('api','web','init','test','build','e2e','check','install')]
    [string]$Task
)
$ErrorActionPreference = 'Stop'
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
$node = Join-Path $PSScriptRoot '.tools\node'
$oldPath = $env:Path
$oldCache = $env:npm_config_cache
Push-Location -LiteralPath $PSScriptRoot
try {
    switch ($Task) {
        'api' { & $python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-access-log }
        'init' { & $python -m backend.app.database }
        'test' { & $python -m pytest backend/tests -q -p no:cacheprovider }
        'check' {
            (Invoke-RestMethod -Uri http://127.0.0.1:11434/api/tags -TimeoutSec 5).models.name
            Invoke-RestMethod -Uri http://127.0.0.1:8000/api/v1/health -TimeoutSec 5
            return
        }
        default {
            $env:Path = "$node;$oldPath"
            $env:npm_config_cache = Join-Path $PSScriptRoot '.tools\npm-cache'
            Set-Location -LiteralPath frontend
            switch ($Task) {
                'install' { & "$node\npm.cmd" ci --no-audit --no-fund }
                'web' { & "$node\npm.cmd" run dev }
                'build' { & "$node\npm.cmd" run build }
                'e2e' { & "$node\node.exe" e2e.mjs }
            }
        }
    }
    if ($LASTEXITCODE -ne 0) { throw "Task $Task failed ($LASTEXITCODE)" }
} finally {
    Pop-Location
    $env:Path = $oldPath
    $env:npm_config_cache = $oldCache
}
