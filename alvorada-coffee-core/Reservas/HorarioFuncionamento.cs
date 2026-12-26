using AlvoradaCoffee.Core.Comum;

namespace AlvoradaCoffee.Core.Reservas;

/// <summary>Abertura e fechamento da cafeteria em um dia da semana.</summary>
public sealed record Expediente(TimeOnly Abertura, TimeOnly Fechamento);

/// <summary>
/// Horário de funcionamento da Alvorada Coffee, sempre no fuso de São Paulo.
/// Terça a sexta: 07h30–19h. Sábado e domingo: 08h30–18h. Fechada às segundas.
/// </summary>
public static class HorarioFuncionamento
{
    /// <summary>
    /// Fuso da cafeteria. O ID IANA funciona no Linux e, desde o .NET 6, também no Windows.
    /// O servidor pode estar em UTC: toda regra de horário converte para este fuso antes de comparar.
    /// </summary>
    public static readonly TimeZoneInfo Fuso = TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");

    /// <summary>A última reserva do dia começa até 1 hora antes do fechamento.</summary>
    public static readonly TimeSpan UltimaReservaAntesDoFechamento = TimeSpan.FromHours(1);

    private static readonly Expediente DiasUteis = new(new TimeOnly(7, 30), new TimeOnly(19, 0));
    private static readonly Expediente FimDeSemana = new(new TimeOnly(8, 30), new TimeOnly(18, 0));

    /// <summary>Expediente do dia, ou <c>null</c> quando a cafeteria não abre.</summary>
    public static Expediente? ObterExpediente(DayOfWeek dia) => dia switch
    {
        DayOfWeek.Monday => null,
        DayOfWeek.Saturday or DayOfWeek.Sunday => FimDeSemana,
        _ => DiasUteis
    };

    /// <summary>Converte um instante qualquer para a data e hora locais da cafeteria.</summary>
    public static DateTime ParaHorarioLocal(DateTimeOffset instante) =>
        TimeZoneInfo.ConvertTime(instante, Fuso).DateTime;

    /// <summary>Lança <see cref="RegraDeNegocioException"/> se o horário não aceita reserva.</summary>
    public static void GarantirQueAceitaReserva(DateTimeOffset instante)
    {
        var local = ParaHorarioLocal(instante);
        var expediente = ObterExpediente(local.DayOfWeek)
            ?? throw new RegraDeNegocioException("A cafeteria não abre às segundas-feiras.");

        var hora = TimeOnly.FromDateTime(local);
        var ultimaReserva = expediente.Fechamento.Add(-UltimaReservaAntesDoFechamento);

        if (hora < expediente.Abertura || hora > ultimaReserva)
            throw new RegraDeNegocioException(
                $"Nesse dia, as reservas são aceitas das {expediente.Abertura:HH\\:mm} às {ultimaReserva:HH\\:mm}.");
    }
}
