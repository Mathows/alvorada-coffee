using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace AlvoradaCoffee.Api.Data;

/// <summary>Registra o banco escolhido em <c>BancoDeDados:Provedor</c> (SqlServer ou Postgres).</summary>
public static class BancoDeDados
{
    public const string NomeConnectionString = "Alvorada";

    public static IServiceCollection AddBancoDeDados(this IServiceCollection services, IConfiguration configuracao)
    {
        var provedor = configuracao["BancoDeDados:Provedor"] ?? "SqlServer";
        var connectionString = configuracao.GetConnectionString(NomeConnectionString);

        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException(
                $"Configure a connection string '{NomeConnectionString}' (appsettings, user-secrets ou variável de ambiente ConnectionStrings__{NomeConnectionString}).");

        // AddDbContext<Serviço, Implementação>: quem pede AlvoradaDbContext recebe a subclasse do banco escolhido.
        return provedor.ToLowerInvariant() switch
        {
            "sqlserver" => services.AddDbContext<AlvoradaDbContext, SqlServerDbContext>(o => ConfigurarSqlServer(o, connectionString)),
            "postgres" => services.AddDbContext<AlvoradaDbContext, PostgresDbContext>(o => ConfigurarPostgres(o, connectionString)),
            _ => throw new InvalidOperationException($"Provedor de banco desconhecido: '{provedor}'. Use SqlServer ou Postgres.")
        };
    }

    // A API e as fábricas de design-time (usadas pelo "dotnet ef") passam pelos mesmos métodos.
    // Assim a migration gerada é exatamente o modelo que roda em produção (inclusive os nomes snake_case).
    internal static void ConfigurarSqlServer(DbContextOptionsBuilder opcoes, string connectionString) =>
        opcoes.UseSqlServer(connectionString);

    internal static void ConfigurarPostgres(DbContextOptionsBuilder opcoes, string connectionString) =>
        opcoes.UseNpgsql(connectionString)
              .UseSnakeCaseNamingConvention(); // tabelas e colunas em minúsculas: "produtos", "nome_cliente"
}

// ─── Usadas só pelo "dotnet ef" para gerar migrations e scripts ───────────────────
// Não dependem do Program.cs nem do provedor configurado: cada uma cria o seu contexto.

public sealed class SqlServerDesignTimeFactory : IDesignTimeDbContextFactory<SqlServerDbContext>
{
    public SqlServerDbContext CreateDbContext(string[] args)
    {
        var opcoes = new DbContextOptionsBuilder<SqlServerDbContext>();
        BancoDeDados.ConfigurarSqlServer(opcoes,
            Environment.GetEnvironmentVariable("ConnectionStrings__Alvorada")
            ?? "Server=localhost;Database=AlvoradaCoffee;Trusted_Connection=True;TrustServerCertificate=True");
        return new SqlServerDbContext(opcoes.Options);
    }
}

public sealed class PostgresDesignTimeFactory : IDesignTimeDbContextFactory<PostgresDbContext>
{
    public PostgresDbContext CreateDbContext(string[] args)
    {
        var opcoes = new DbContextOptionsBuilder<PostgresDbContext>();
        BancoDeDados.ConfigurarPostgres(opcoes,
            Environment.GetEnvironmentVariable("ConnectionStrings__Alvorada")
            ?? "Host=localhost;Database=alvorada_coffee;Username=alvorada;Password=alvorada");
        return new PostgresDbContext(opcoes.Options);
    }
}
