#!/usr/bin/env bash
# Aplica o script SQL idempotente das migrations no banco de produção.
# Uso (na VM, como root): bash aplicar-migrations.sh /caminho/postgres-migrations.sql
# O script só cria o que ainda não existe (ver banco/postgres-migrations.sql): rodar de novo não faz nada.
set -euo pipefail
SCRIPT="${1:?Informe o caminho do script SQL}"

# Conecta como postgres (autenticação local, sem senha) e executa como alvorada_api,
# para que as tabelas pertençam ao usuário da aplicação.
sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d alvorada_coffee \
  -c "SET ROLE alvorada_api" \
  -f "$SCRIPT"

echo "Migrations aplicadas:"
sudo -u postgres psql -d alvorada_coffee -tAc 'SELECT migration_id FROM "__EFMigrationsHistory" ORDER BY 1'
