using AlvoradaCoffee.Core.Cardapio;
using AlvoradaCoffee.Core.Reservas;
using Microsoft.EntityFrameworkCore;

namespace AlvoradaCoffee.Api.Data;

/// <summary>
/// Contexto com o modelo do banco, igual para todos os bancos suportados.
/// O resto da API (controllers, health check) só conhece esta classe.
/// </summary>
/// <remarks>
/// Migrations do EF Core são específicas de cada banco (tipos de coluna, identity etc.).
/// Por isso existe uma subclasse por banco, cada uma com sua própria pasta de migrations:
/// <see cref="SqlServerDbContext"/> no desenvolvimento e <see cref="PostgresDbContext"/> em produção.
/// </remarks>
public abstract class AlvoradaDbContext : DbContext
{
    protected AlvoradaDbContext(DbContextOptions options) : base(options) { }

    public DbSet<Produto> Produtos => Set<Produto>();
    public DbSet<Reserva> Reservas => Set<Reserva>();

    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AlvoradaDbContext).Assembly);
}

public sealed class SqlServerDbContext(DbContextOptions<SqlServerDbContext> options)
    : AlvoradaDbContext(options);

public sealed class PostgresDbContext(DbContextOptions<PostgresDbContext> options)
    : AlvoradaDbContext(options);
