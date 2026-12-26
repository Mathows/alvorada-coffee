using System.ComponentModel.DataAnnotations;
using AlvoradaCoffee.Core.Reservas;

namespace AlvoradaCoffee.Api.Contratos;

/// <summary>
/// Corpo do POST /api/reservas. Os atributos validam só o FORMATO (campo presente);
/// as regras de negócio (horário, antecedência, telefone...) ficam na entidade Reserva, no Core.
/// </summary>
/// <param name="DataHora">ISO 8601 com fuso, por exemplo <c>2026-12-29T09:00:00-03:00</c>.</param>
public sealed record CriarReservaRequest(
    [Required(ErrorMessage = "Informe o nome.")] string? Nome,
    [Required(ErrorMessage = "Informe o telefone.")] string? Telefone,
    [Required(ErrorMessage = "Informe o e-mail.")] string? Email,
    [Required(ErrorMessage = "Informe a quantidade de pessoas.")] int? QuantidadePessoas,
    [Required(ErrorMessage = "Informe a data e o horário.")] DateTimeOffset? DataHora,
    string? Observacao);

/// <summary>Resposta pública após criar a reserva: sem e-mail e telefone, só o necessário.</summary>
public sealed record ReservaCriadaResponse(
    int Id,
    StatusReserva Status,
    DateTimeOffset DataHora,
    int QuantidadePessoas,
    string Mensagem)
{
    public static ReservaCriadaResponse De(Reserva r) => new(
        r.Id, r.Status, ParaHorarioDaCafeteria(r.DataHora), r.QuantidadePessoas,
        "Recebemos sua reserva. Confirmamos pelo WhatsApp em breve.");

    /// <summary>No banco a data fica em UTC; na resposta, mostramos o horário de São Paulo (-03:00).</summary>
    internal static DateTimeOffset ParaHorarioDaCafeteria(DateTimeOffset utc) =>
        TimeZoneInfo.ConvertTime(utc, HorarioFuncionamento.Fuso);
}

/// <summary>Reserva completa, só para a área administrativa.</summary>
public sealed record ReservaAdminResponse(
    int Id,
    string NomeCliente,
    string Telefone,
    string Email,
    int QuantidadePessoas,
    DateTimeOffset DataHora,
    string? Observacao,
    StatusReserva Status,
    DateTimeOffset CriadaEm)
{
    public static ReservaAdminResponse De(Reserva r) => new(
        r.Id, r.NomeCliente, r.Telefone, r.Email, r.QuantidadePessoas,
        ReservaCriadaResponse.ParaHorarioDaCafeteria(r.DataHora), r.Observacao, r.Status,
        ReservaCriadaResponse.ParaHorarioDaCafeteria(r.CriadaEm));
}
