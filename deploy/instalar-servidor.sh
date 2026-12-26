#!/usr/bin/env bash
# Prepara a VM Ubuntu (Oracle Cloud, 1 GB) para rodar a Alvorada Coffee API.
# Uso (na VM, como root): bash instalar-servidor.sh <dominio-da-api>
# Pode ser executado de novo sem estragar nada: cada etapa confere se já foi feita.
set -euo pipefail

DOMINIO="${1:?Informe o domínio da API. Ex.: bash instalar-servidor.sh 140-238-10-20.sslip.io}"
PASTA="$(cd "$(dirname "$0")" && pwd)"
ENV_FILE=/etc/alvorada-api.env

[ "$(id -u)" -eq 0 ] || { echo "Rode como root (sudo)."; exit 1; }
passo() { echo; echo "==> $*"; }

passo "1/8 Swap de 2 GB (evita que um pico de memória derrube a API ou o banco)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
sysctl -q -w vm.swappiness=10
echo 'vm.swappiness=10' > /etc/sysctl.d/99-alvorada.conf

passo "2/8 Pacotes: PostgreSQL, Caddy e utilitários"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q postgresql tzdata curl openssl iptables-persistent
if ! command -v caddy >/dev/null; then
  if ! apt-get install -y -q caddy; then
    # Repositório oficial do Caddy, caso a versão do Ubuntu não tenha o pacote
    apt-get install -y -q debian-keyring debian-archive-keyring apt-transport-https gnupg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
    apt-get update -q && apt-get install -y -q caddy
  fi
fi

passo "3/8 Firewall do Ubuntu: liberar HTTP (80) e HTTPS (443)"
# As imagens Ubuntu da Oracle vêm com regras de iptables que recusam tudo além do SSH.
for porta in 80 443; do
  iptables -C INPUT -p tcp -m state --state NEW --dport "$porta" -j ACCEPT 2>/dev/null \
    || iptables -I INPUT -p tcp -m state --state NEW --dport "$porta" -j ACCEPT
done
netfilter-persistent save

passo "4/8 PostgreSQL com pouca memória"
PG_VERSAO="$(ls /etc/postgresql | sort -V | tail -1)"
install -m 644 "$PASTA/postgresql-baixa-memoria.conf" "/etc/postgresql/$PG_VERSAO/main/conf.d/alvorada.conf"
systemctl restart postgresql

passo "5/8 Banco e usuário da aplicação (senha aleatória, só criada na primeira vez)"
if [ ! -f "$ENV_FILE" ]; then
  SENHA_BANCO="$(openssl rand -hex 24)"
  CHAVE_ADMIN="$(openssl rand -hex 24)"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'alvorada_api') THEN
    CREATE ROLE alvorada_api LOGIN PASSWORD '$SENHA_BANCO';
  ELSE
    ALTER ROLE alvorada_api PASSWORD '$SENHA_BANCO';
  END IF;
END \$\$;
SQL
  sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'alvorada_coffee'" | grep -q 1 \
    || sudo -u postgres createdb -O alvorada_api alvorada_coffee
  umask 077
  cat > "$ENV_FILE" <<ENV
ConnectionStrings__Alvorada="Host=localhost;Database=alvorada_coffee;Username=alvorada_api;Password=$SENHA_BANCO;Maximum Pool Size=10"
Admin__ChaveApi="$CHAVE_ADMIN"
ENV
  chmod 600 "$ENV_FILE"
  echo "Segredos gravados em $ENV_FILE"
  echo ">>> GUARDE A CHAVE DE ADMIN (cabeçalho X-Admin-Key): $CHAVE_ADMIN"
else
  echo "$ENV_FILE já existe: segredos mantidos."
fi

passo "6/8 Usuário de sistema e pasta da API"
id alvorada >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin alvorada
install -d -m 755 /opt/alvorada-api

passo "7/8 Serviço systemd"
install -m 644 "$PASTA/alvorada-api.service" /etc/systemd/system/alvorada-api.service
systemctl daemon-reload
systemctl enable alvorada-api >/dev/null
# O serviço só sobe de verdade depois do primeiro publicar.ps1, que copia os binários.

passo "8/8 Caddy (HTTPS) para $DOMINIO"
sed "s/API_DOMINIO/$DOMINIO/" "$PASTA/Caddyfile" > /etc/caddy/Caddyfile
systemctl enable caddy >/dev/null
systemctl reload caddy || systemctl restart caddy

echo
echo "Servidor pronto. Próximo passo: rode deploy\\publicar.ps1 no seu computador."
free -h
