using AlvoradaCoffee.Api.Contratos;
using AlvoradaCoffee.Api.Data;
using AlvoradaCoffee.Api.Infraestrutura;
using AlvoradaCoffee.Core.Reservas;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlvoradaCoffee.Api.Controllers;

/// <summary>Área da equipe da cafeteria: exige o cabeçalho X-Admin-Key.</summary>
[ApiController]
[Route("api/admin/reservas")]
[Produces("application/json")]
[ChaveAdmin]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public sealed class AdminReservasController(AlvoradaDbContext db) : ControllerBase
{
    /// <summary>Lista reservas, opcionalmente de um dia (horário de São Paulo) e de um status.</summary>
    /// <param name="data">Dia no formato AAAA-MM-DD, por exemplo 2026-12-29.</param>
    /// <param name="status">Pendente, Confirmada ou Cancelada.</param>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ReservaAdminResponse>>(StatusCodes.Status200OK)]
    public async Task<IReadOnlyList<ReservaAdminResponse>> Listar(
        [FromQuery] DateOnly? data, [FromQuery] StatusReserva? status, CancellationToken cancellationToken)
    {
        var consulta = db.Reservas.AsNoTracking();

        if (data is not null)
        {
            // "Dia 29" em São Paulo vai das 03:00 UTC do dia 29 às 03:00 UTC do dia 30.
            var inicio = InicioDoDiaEmUtc(data.Value);
            var fim = InicioDoDiaEmUtc(data.Value.AddDays(1));
            consulta = consulta.Where(r => r.DataHora >= inicio && r.DataHora < fim);
        }

        if (status is not null)
            consulta = consulta.Where(r => r.Status == status);

        var reservas = await consulta.OrderBy(r => r.DataHora).ToListAsync(cancellationToken);
        return reservas.Select(ReservaAdminResponse.De).ToList();
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType<ReservaAdminResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ReservaAdminResponse>> Obter(int id, CancellationToken cancellationToken)
    {
        var reserva = await db.Reservas.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id, cancellationToken);
        return reserva is null ? NotFound() : ReservaAdminResponse.De(reserva);
    }

    /// <summary>Confirma uma reserva pendente.</summary>
    [HttpPost("{id:int}/confirmar")]
    [ProducesResponseType<ReservaAdminResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ActionResult<ReservaAdminResponse>> Confirmar(int id, CancellationToken cancellationToken) =>
        AlterarStatus(id, r => r.Confirmar(), cancellationToken);

    /// <summary>Cancela uma reserva pendente ou confirmada.</summary>
    [HttpPost("{id:int}/cancelar")]
    [ProducesResponseType<ReservaAdminResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ActionResult<ReservaAdminResponse>> Cancelar(int id, CancellationToken cancellationToken) =>
        AlterarStatus(id, r => r.Cancelar(), cancellationToken);

    // Carrega COM rastreamento (sem AsNoTracking): o EF percebe a mudança de Status e gera o UPDATE no SaveChanges.
    // A regra de transição mora na entidade; o controller só orquestra.
    private async Task<ActionResult<ReservaAdminResponse>> AlterarStatus(
        int id, Action<Reserva> acao, CancellationToken cancellationToken)
    {
        var reserva = await db.Reservas.FirstOrDefaultAsync(r => r.Id == id, cancellationToken);
        if (reserva is null)
            return NotFound();

        acao(reserva);
        await db.SaveChangesAsync(cancellationToken);
        return ReservaAdminResponse.De(reserva);
    }

    private static DateTimeOffset InicioDoDiaEmUtc(DateOnly dia)
    {
        var meiaNoiteLocal = dia.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        var utc = TimeZoneInfo.ConvertTimeToUtc(meiaNoiteLocal, HorarioFuncionamento.Fuso);
        return new DateTimeOffset(utc, TimeSpan.Zero);
    }
}
