<#
.SYNOPSIS
  Prepara a VM da Oracle uma única vez: swap, PostgreSQL, Caddy (HTTPS), firewall e serviço da API.

.EXAMPLE
  .\deploy\preparar-servidor.ps1 -Servidor 140.238.10.20 -ChaveSsh C:\Users\voce\.ssh\oracle.key

.NOTES
  -Dominio é opcional. Sem ele, usa <ip-com-hifens>.sslip.io, um DNS gratuito que aponta para o IP
  e permite o certificado HTTPS do Let's Encrypt sem comprar domínio.
#>
param(
    [Parameter(Mandatory)] [string] $Servidor,
    [Parameter(Mandatory)] [string] $ChaveSsh,
    [string] $Usuario = 'ubuntu',
    [string] $Dominio
)
$ErrorActionPreference = 'Stop'
if (-not $Dominio) { $Dominio = ($Servidor -replace '\.', '-') + '.sslip.io' }
$raiz = Split-Path $PSScriptRoot -Parent
$destino = "$Usuario@$Servidor"

Write-Host "==> Copiando os arquivos de deploy para a VM" -ForegroundColor Cyan
ssh -i $ChaveSsh $destino 'rm -rf /tmp/alvorada-deploy && mkdir -p /tmp/alvorada-deploy'
$arquivos = (Get-ChildItem (Join-Path $raiz 'deploy') -File).FullName
scp -i $ChaveSsh @arquivos "${destino}:/tmp/alvorada-deploy/"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar arquivos (scp).' }

Write-Host "==> Instalando e configurando o servidor para $Dominio (alguns minutos)" -ForegroundColor Cyan
# sed remove um eventual \r (fim de linha do Windows) de todos os arquivos antes de usar no Linux
ssh -i $ChaveSsh $destino "sed -i 's/\r$//' /tmp/alvorada-deploy/* && sudo bash /tmp/alvorada-deploy/instalar-servidor.sh $Dominio"
if ($LASTEXITCODE -ne 0) { throw 'A instalação falhou: veja as mensagens acima.' }

Write-Host ""
Write-Host "Pronto. Agora rode: .\deploy\publicar.ps1 -Servidor $Servidor -ChaveSsh $ChaveSsh" -ForegroundColor Green
Write-Host "Endereço da API: https://$Dominio" -ForegroundColor Green
