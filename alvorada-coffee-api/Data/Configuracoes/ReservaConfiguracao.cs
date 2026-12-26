using AlvoradaCoffee.Core.Reservas;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AlvoradaCoffee.Api.Data.Configuracoes;

public sealed class ReservaConfiguracao : IEntityTypeConfiguration<Reserva>
{
    public void Configure(EntityTypeBuilder<Reserva> builder)
    {
        builder.HasKey(r => r.Id);

        builder.Property(r => r.NomeCliente).HasMaxLength(Reserva.NomeTamanhoMaximo).IsRequired();
        builder.Property(r => r.Telefone).HasMaxLength(Reserva.TelefoneTamanhoMaximo).IsRequired();
        builder.Property(r => r.Email).HasMaxLength(Reserva.EmailTamanhoMaximo).IsRequired();
        builder.Property(r => r.Observacao).HasMaxLength(Reserva.ObservacaoTamanhoMaximo); // opcional: aceita NULL
        builder.Property(r => r.Status).HasConversion<string>().HasMaxLength(20);

        // DataHora e CriadaEm: datetimeoffset no SQL Server, timestamp with time zone no PostgreSQL.
        // O domínio garante que os valores chegam em UTC, exigência do driver do PostgreSQL.

        // A consulta mais comum da equipe é "reservas de um dia"
        builder.HasIndex(r => r.DataHora);
    }
}
