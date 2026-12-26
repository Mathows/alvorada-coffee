# Deploy na Oracle Cloud (Always Free)

Guia para publicar a Alvorada Coffee API em uma VM **VM.Standard.E2.1.Micro** (1 GB de RAM, Ubuntu).
Tudo roda na mesma máquina:

```
Internet ──HTTPS──► Caddy :443 ──HTTP──► API .NET 127.0.0.1:5000 ──► PostgreSQL localhost:5432
                    (certificado            (systemd, usuário           (ajustado para
                     automático)             sem privilégios)            pouca memória)
```

São dois scripts, executados **no seu computador** (PowerShell, na raiz do repositório):

| Script | Quando | O que faz |
|---|---|---|
| `deploy/preparar-servidor.ps1` | Uma vez | Swap, PostgreSQL, Caddy, firewall, usuário do banco com senha aleatória, serviço systemd |
| `deploy/publicar.ps1` | A cada atualização | Compila para Linux, envia, aplica migrations (script SQL revisado) e reinicia a API |

---

## 1. Antes de começar

Você precisa de:
- O **IP público** da VM (Console da Oracle → Compute → Instances → sua instância).
- A **chave SSH privada** baixada na criação da VM (arquivo `.key`).

No Windows, o SSH recusa chaves com permissão aberta demais. Ajuste uma vez:

```powershell
icacls C:\caminho\da\chave.key /inheritance:r /grant:r "$($env:USERNAME):(R)"
```

Teste o acesso (deve abrir um terminal na VM; saia com `exit`):

```powershell
ssh -i C:\caminho\da\chave.key ubuntu@SEU_IP
```

## 2. Liberar as portas 80 e 443 na Oracle

O firewall da Oracle fica na rede virtual, fora da VM:

1. Console → **Networking → Virtual cloud networks** → sua VCN.
2. **Security Lists** → *Default Security List*.
3. **Add Ingress Rules**:
   - Source CIDR: `0.0.0.0/0`
   - IP Protocol: `TCP`
   - Destination Port Range: `80,443`
4. Salve.

O firewall *dentro* do Ubuntu (iptables) é liberado pelo script no passo 3.

## 3. Preparar o servidor (uma vez)

```powershell
.\deploy\preparar-servidor.ps1 -Servidor SEU_IP -ChaveSsh C:\caminho\da\chave.key
```

Leva alguns minutos. No final aparece:

```
>>> GUARDE A CHAVE DE ADMIN (cabeçalho X-Admin-Key): 3f9a...
Endereço da API: https://SEU-IP-COM-HIFENS.sslip.io
```

**Guarde a chave de admin** (num gerenciador de senhas). Ela também fica em `/etc/alvorada-api.env` na VM.

> **Domínio:** sem domínio próprio, o script usa o [sslip.io](https://sslip.io), um DNS gratuito em que
> `140-238-10-20.sslip.io` aponta para `140.238.10.20`. Isso basta para o Caddy obter o certificado HTTPS.
> Com domínio próprio (ou um subdomínio gratuito do [DuckDNS](https://www.duckdns.org)), aponte-o para o IP
> e passe `-Dominio api.seudominio.com`.

## 4. Publicar a API

```powershell
.\deploy\publicar.ps1 -Servidor SEU_IP -ChaveSsh C:\caminho\da\chave.key
```

Termina com `Healthy` quando tudo deu certo. Teste no navegador:

- `https://SEU-IP-COM-HIFENS.sslip.io/health` → `Healthy`
- `https://SEU-IP-COM-HIFENS.sslip.io/scalar` → documentação interativa
- `https://SEU-IP-COM-HIFENS.sslip.io/api/cardapio` → cardápio em JSON

A primeira requisição HTTPS pode levar alguns segundos: é o Caddy emitindo o certificado.

## 5. Ligar o site à API

1. Em `alvorada-coffee-web/config.js`, preencha `api.url` com o endereço (sem barra no final):
   ```js
   api: { url: "https://SEU-IP-COM-HIFENS.sslip.io" },
   ```
2. Em `alvorada-coffee-web/index.html`, aumente a versão do config para o navegador baixar a nova:
   `config.js?v=3` → `config.js?v=4`.
3. Faça o merge da branch na `main`. **Antes**, no Cloudflare Pages
   (*Settings → Builds & deployments → Build output directory*), troque `site` por `alvorada-coffee-web`.

## Operação do dia a dia (na VM, via SSH)

| Tarefa | Comando |
|---|---|
| Ver logs da API ao vivo | `sudo journalctl -u alvorada-api -f` |
| Status da API | `systemctl status alvorada-api` |
| Reiniciar a API | `sudo systemctl restart alvorada-api` |
| Memória | `free -h` |
| Backup do banco | `sudo -u postgres pg_dump alvorada_coffee > backup-$(date +%F).sql` |
| Abrir o banco | `sudo -u postgres psql -d alvorada_coffee` |

Usar a área administrativa (lista as reservas do dia):

```bash
curl -H "X-Admin-Key: SUA_CHAVE" "https://SEU-IP-COM-HIFENS.sslip.io/api/admin/reservas?data=2027-01-05"
```

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Navegador não conecta (timeout) | Portas 80/443 fechadas na Security List | Refazer o passo 2 |
| Erro de certificado / HTTPS não abre | Porta 80 fechada (o Let's Encrypt valida por ela) ou limite do sslip.io | `sudo journalctl -u caddy -n 50`; se for limite, use DuckDNS com `-Dominio` |
| `502 Bad Gateway` | API parada | `sudo journalctl -u alvorada-api -n 50` |
| Site mostra "Não foi possível enviar" | `api.url` errado ou CORS | Abra o console do navegador (F12); a origem do site precisa estar em `Cors:Origens` no `appsettings.json` |

> **Always Free:** a Oracle pode recuperar instâncias gratuitas que ficam ociosas por muito tempo.
> Confira a política atual no painel da sua conta.
