<#
.SYNOPSIS
  Compila a API para Linux, envia para a VM, aplica as migrations e reinicia o serviço.

.EXAMPLE
  .\deploy\publicar.ps1 -Servidor 140.238.10.20 -ChaveSsh C:\Users\voce\.ssh\oracle.key

.NOTES
  Publicação self-contained: o runtime do .NET vai junto, a VM não precisa ter .NET instalado.
  As migrations são aplicadas pelo script SQL idempotente revisado em banco/postgres-migrations.sql,
  nunca automaticamente na inicialização da API.
#>
param(
    [Parameter(Mandatory)] [string] $Servidor,
    [Parameter(Mandatory)] [string] $ChaveSsh,
    [string] $Usuario = 'ubuntu'
)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$saida = Join-Path $raiz 'publish\linux-x64'
$pacote = Join-Path $raiz 'publish\alvorada-api.tgz'
$destino = "$Usuario@$Servidor"

Write-Host "==> Compilando para linux-x64 (Release, self-contained)" -ForegroundColor Cyan
if (Test-Path $saida) { Remove-Item $saida -Recurse -Force }
dotnet publish (Join-Path $raiz 'alvorada-coffee-api') -c Release -r linux-x64 --self-contained -o $saida
if ($LASTEXITCODE -ne 0) { throw 'Falha na compilação.' }
tar -czf $pacote -C $saida .

Write-Host "==> Enviando para a VM" -ForegroundColor Cyan
scp -i $ChaveSsh $pacote (Join-Path $raiz 'banco\postgres-migrations.sql') (Join-Path $raiz 'deploy\aplicar-migrations.sh') "${destino}:/tmp/"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar arquivos (scp).' }

Write-Host "==> Aplicando migrations, instalando e reiniciando a API" -ForegroundColor Cyan
$remoto = @(
    "sed -i 's/\r$//' /tmp/aplicar-migrations.sh",
    'sudo bash /tmp/aplicar-migrations.sh /tmp/postgres-migrations.sql',
    'sudo find /opt/alvorada-api -mindepth 1 -delete',
    'sudo tar -xzf /tmp/alvorada-api.tgz -C /opt/alvorada-api',
    'sudo chown -R root:root /opt/alvorada-api',
    # o tar gerado no Windows não guarda a permissão de execução do Linux
    'sudo chmod 755 /opt/alvorada-api/AlvoradaCoffee.Api',
    'sudo systemctl restart alvorada-api',
    'sleep 5',
    'curl -fsS http://127.0.0.1:5000/health && echo',
    'systemctl --no-pager --lines=0 status alvorada-api | head -5'
) -join ' && '
ssh -i $ChaveSsh $destino $remoto
if ($LASTEXITCODE -ne 0) { throw 'A publicação falhou. Veja os logs na VM: sudo journalctl -u alvorada-api -n 50' }

Write-Host ""
Write-Host "API publicada e saudável." -ForegroundColor Green
