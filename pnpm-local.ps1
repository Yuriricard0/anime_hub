# Usa o PNPM disponível sem alterar o PATH global.
$ErrorActionPreference = 'Stop'
$pnpm = Get-Command pnpm.cmd -ErrorAction SilentlyContinue
if ($pnpm) { & $pnpm.Source @args; exit $LASTEXITCODE }
$modules = Join-Path (Split-Path (Split-Path (Get-Command node).Source)) 'node_modules'
$cli = Join-Path $modules 'pnpm/bin/pnpm.cjs'
if (!(Test-Path $cli)) { throw 'Instale PNPM 11.25.0 para continuar.' }
node $cli @args
exit $LASTEXITCODE
