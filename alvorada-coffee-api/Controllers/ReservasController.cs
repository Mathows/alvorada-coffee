using AlvoradaCoffee.Api.Contratos;
using AlvoradaCoffee.Api.Data;
using AlvoradaCoffee.Core.Reservas;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AlvoradaCoffee.Api.Controllers;

[ApiController]
[Route("api/reservas")]
[Produces("application/json")]
public sealed class ReservasController(AlvoradaDbContext db, TimeProvider relogio) : ControllerBase
{
    public const string PoliticaDeLimite = "reservas";

    /// <summary>Cria uma reserva de mesa (status inicial: Pendente).</summary>
    /// <remarks>
    /// Regras: terça a sexta das 07:30 às 18:00, sábado e domingo das 08:30 às 17:00 (horário de São Paulo),
    /// fechado às segundas; de 1 hora a 60 dias de antecedência; de 1 a 20 pessoas.
    /// </remarks>
    [HttpPost]
    [EnableRateLimiting(PoliticaDeLimite)]
    [ProducesResponseType<ReservaCriadaResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<ReservaCriadaResponse>> Criar(
        CriarReservaRequest request, CancellationToken cancellationToken)
    {
        // Os "!" são seguros: [ApiController] já devolveu 400 se algum campo [Required] faltou.
        // Se alguma regra falhar, o construtor lança RegraDeNegocioException → 400 (ver RegraDeNegocioExceptionHandler).
        var reserva = new Reserva(
            request.Nome!, request.Telefone!, request.Email!,
            request.QuantidadePessoas!.Value, request.DataHora!.Value,
            request.Observacao, relogio.GetUtcNow());

        db.Reservas.Add(reserva);
        await db.SaveChangesAsync(cancellationToken);

        // 201 Created + cabeçalho Location apontando para o recurso criado.
        // Os detalhes completos ficam na área administrativa: dados pessoais não são públicos.
        return CreatedAtAction(
            nameof(AdminReservasController.Obter), "AdminReservas",
            new { id = reserva.Id }, ReservaCriadaResponse.De(reserva));
    }
}
