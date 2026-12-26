# Alvorada Coffee

Site e API de uma cafeteria de cafés especiais **conceitual**, criada para portfólio.
Marca, endereço e dados são fictícios.

- **Site:** https://alvorada-coffee.pages.dev
- **API (documentação interativa):** _adicione aqui o endereço após o deploy_ (`https://.../scalar`)

O site mostra o cardápio e recebe reservas de mesa. A API em .NET guarda as reservas, aplica as regras
da cafeteria (horário de funcionamento, antecedência, lotação) e oferece uma área administrativa para
confirmar ou cancelar pedidos.

## Arquitetura

```mermaid
flowchart LR
    Site["alvorada-coffee-web<br/>HTML, CSS e JS<br/>(Cloudflare Pages)"] -- "HTTPS / JSON" --> Caddy
    subgraph VM["Oracle Cloud · Ubuntu · 1 GB RAM"]
        Caddy["Caddy<br/>HTTPS automático"] --> Api["alvorada-coffee-api<br/>ASP.NET Core 10"]
        Api --> Pg[("PostgreSQL")]
    end
    Api -. "referencia" .-> Core["alvorada-coffee-core<br/>domínio e regras"]
```

| Pasta | Papel |
|---|---|
| [`alvorada-coffee-core`](alvorada-coffee-core) | Domínio: entidades `Produto` e `Reserva`, regras de negócio, horário de funcionamento. Sem nenhuma dependência externa, nem do EF Core. |
| [`alvorada-coffee-api`](alvorada-coffee-api) | API REST (controllers), EF Core, migrations, DTOs, tratamento de erros, CORS e rate limiting. |
| [`alvorada-coffee-web`](alvorada-coffee-web) | Site estático publicado no Cloudflare Pages. |
| [`banco`](banco) | Scripts SQL das migrations, gerados e revisados antes de aplicar. |
| [`deploy`](deploy) | Scripts e guia de publicação na Oracle Cloud. |

## Stack

- **.NET 10 (LTS)**, ASP.NET Core Web API com controllers
- **Entity Framework Core 10**: SQL Server no desenvolvimento e PostgreSQL em produção
- **OpenAPI** + **Scalar** para a documentação
- **Caddy** (proxy reverso com HTTPS), **systemd**, **Ubuntu 26.04** na **Oracle Cloud Always Free**
- Front-end em HTML, CSS e JavaScript puros

## Decisões técnicas

- **Domínio que se protege.** As entidades têm setters privados e validam tudo no construtor: não existe
  `Reserva` com horário fora do expediente ou `Produto` com preço negativo. Mudanças de estado passam por
  métodos (`Confirmar()`, `Cancelar()`) que aplicam as regras de transição.
- **Dois bancos, um modelo.** Migrations do EF Core são específicas de cada banco. O `AlvoradaDbContext`
  define o modelo, e cada banco tem uma subclasse com a sua pasta de migrations. O banco é escolhido por
  configuração (`BancoDeDados:Provedor`).
- **Migrations revisadas, nunca automáticas.** O EF gera um script SQL idempotente
  (`dotnet ef migrations script --idempotent`), que é lido antes de aplicar. A API não altera o banco
  ao iniciar.
- **Datas em UTC, regras no fuso da cafeteria.** Tudo é gravado em UTC (`DateTimeOffset`), exigência do
  PostgreSQL e proteção contra servidores em fusos diferentes. As regras de horário convertem para
  `America/Sao_Paulo` antes de comparar.
- **Relógio injetável.** A regra "pelo menos 1 hora de antecedência" recebe o instante atual de um
  `TimeProvider`, não de `DateTime.Now`: o comportamento é previsível e verificável com qualquer data.
- **Erros padronizados.** Respostas de erro seguem o ProblemDetails (RFC 9457). Uma regra de negócio
  violada vira `400` com a mensagem da regra; qualquer outra exceção vira `500` sem expor detalhes.
- **Dados pessoais protegidos.** A resposta pública de uma reserva não devolve e-mail nem telefone. A
  consulta completa fica na área administrativa, protegida por chave (`X-Admin-Key`) com comparação em
  tempo constante.
- **Anti-spam.** O formulário público tem limite de 5 reservas a cada 10 minutos por IP (rate limiting
  nativo do ASP.NET Core) e CORS restrito ao domínio do site.
- **Feito para 1 GB de RAM.** GC de estação de trabalho, teto de heap, PostgreSQL ajustado, swap e
  publicação self-contained. A API usa cerca de 150 MB em produção.

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/cardapio?categoria=` | Itens ativos do cardápio (filtro opcional: `CafesEspeciais`, `Panificacao`) |
| `GET` | `/api/cardapio/{id}` | Um item do cardápio |
| `POST` | `/api/reservas` | Cria uma reserva (status `Pendente`) |
| `GET` | `/api/admin/reservas?data=&status=` | 🔒 Lista reservas por dia e status |
| `GET` | `/api/admin/reservas/{id}` | 🔒 Detalhes de uma reserva |
| `POST` | `/api/admin/reservas/{id}/confirmar` | 🔒 Confirma uma reserva pendente |
| `POST` | `/api/admin/reservas/{id}/cancelar` | 🔒 Cancela uma reserva |
| `GET` | `/health` | Saúde da API e do banco |

🔒 = exige o cabeçalho `X-Admin-Key`.

Exemplo de reserva:

```http
POST /api/reservas
Content-Type: application/json

{
  "nome": "Maria Souza",
  "telefone": "(12) 99876-5432",
  "email": "maria@exemplo.com",
  "quantidadePessoas": 2,
  "dataHora": "2027-01-05T09:00:00-03:00",
  "observacao": "Mesa perto da tomada"
}
```

Regras: terça a sexta das 07:30 às 18:00, sábado e domingo das 08:30 às 17:00 (última reserva 1 hora antes
do fechamento), fechado às segundas; de 1 hora a 60 dias de antecedência; de 1 a 20 pessoas.

## Rodando localmente

Requisitos: [.NET SDK 10](https://dotnet.microsoft.com/download) e SQL Server local (autenticação do Windows).

```powershell
# 1. Criar o banco e aplicar o script revisado
sqlcmd -S localhost -E -Q "CREATE DATABASE AlvoradaCoffee"
sqlcmd -S localhost -E -d AlvoradaCoffee -f 65001 -i banco/sqlserver-migrations.sql

# 2. Subir a API
dotnet run --project alvorada-coffee-api --launch-profile http
```

- Documentação: http://localhost:5041/scalar
- Requisições prontas: [`alvorada-coffee-api/AlvoradaCoffee.Api.http`](alvorada-coffee-api/AlvoradaCoffee.Api.http)
  (Visual Studio ou extensão REST Client do VS Code)

Para usar PostgreSQL localmente:

```powershell
docker run -d --name alvorada-pg -e POSTGRES_USER=alvorada -e POSTGRES_PASSWORD=alvorada -e POSTGRES_DB=alvorada_coffee -p 5432:5432 postgres:18-alpine
Get-Content banco/postgres-migrations.sql -Raw | docker exec -i alvorada-pg psql -U alvorada -d alvorada_coffee

$env:BancoDeDados__Provedor = "Postgres"
$env:ConnectionStrings__Alvorada = "Host=localhost;Database=alvorada_coffee;Username=alvorada;Password=alvorada"
dotnet run --project alvorada-coffee-api --launch-profile http
```

### Gerando uma nova migration

Uma para cada banco, revisando o SQL antes de aplicar:

```powershell
cd alvorada-coffee-api
dotnet ef migrations add NomeDaMudanca --context SqlServerDbContext --output-dir Data/Migrations/SqlServer
dotnet ef migrations add NomeDaMudanca --context PostgresDbContext  --output-dir Data/Migrations/Postgres
dotnet ef migrations script --idempotent --context SqlServerDbContext -o ../banco/sqlserver-migrations.sql
dotnet ef migrations script --idempotent --context PostgresDbContext  -o ../banco/postgres-migrations.sql
```

## Deploy

Passo a passo em [`deploy/README.md`](deploy/README.md): dois scripts PowerShell preparam a VM da Oracle e
publicam a API.

## Próximos passos

- Testes automatizados do domínio (xUnit) e de integração (Testcontainers)
- Login de verdade para a área administrativa (JWT ou cookies com papéis)
- Painel web para a equipe confirmar reservas
- Versão dos endpoints em Minimal APIs, para comparar com os controllers
