using System.Net.Mail;
using AlvoradaCoffee.Core.Comum;

namespace AlvoradaCoffee.Core.Reservas;

public class Reserva
{
    public const int NomeTamanhoMaximo = 120;
    public const int TelefoneTamanhoMaximo = 11; // só dígitos: DDD + número
    public const int EmailTamanhoMaximo = 254;   // limite prático de um endereço de e-mail
    public const int ObservacaoTamanhoMaximo = 500;
    public const int MinimoPessoas = 1;
    public const int MaximoPessoas = 20;

    public static readonly TimeSpan AntecedenciaMinima = TimeSpan.FromHours(1);
    public static readonly TimeSpan AntecedenciaMaxima = TimeSpan.FromDays(60);

    public int Id { get; private set; }
    public string NomeCliente { get; private set; }
    public string Telefone { get; private set; }
    public string Email { get; private set; }
    public int QuantidadePessoas { get; private set; }

    /// <summary>Data e hora da reserva, sempre em UTC.</summary>
    public DateTimeOffset DataHora { get; private set; }

    public string? Observacao { get; private set; }
    public StatusReserva Status { get; private set; }
    public DateTimeOffset CriadaEm { get; private set; }

    /// <summary>
    /// Usado só pelo EF Core para reconstruir uma reserva que já está no banco.
    /// Não pode passar pelas regras de criação: uma reserva de ontem já não está "no futuro".
    /// </summary>
    private Reserva()
    {
        NomeCliente = string.Empty;
        Telefone = string.Empty;
        Email = string.Empty;
    }

    /// <param name="agora">
    /// Instante atual, recebido de fora (na API vem do <c>TimeProvider</c>).
    /// Assim a regra de antecedência não depende do relógio da máquina e pode ser verificada com qualquer data.
    /// </param>
    public Reserva(string nomeCliente, string telefone, string email, int quantidadePessoas,
                   DateTimeOffset dataHora, string? observacao, DateTimeOffset agora)
    {
        NomeCliente = ValidarNomeCliente(nomeCliente);
        Telefone = ValidarTelefone(telefone);
        Email = ValidarEmail(email);
        QuantidadePessoas = ValidarQuantidadePessoas(quantidadePessoas);
        DataHora = ValidarDataHora(dataHora, agora);
        Observacao = ValidarObservacao(observacao);
        Status = StatusReserva.Pendente;
        CriadaEm = agora.ToUniversalTime();
    }

    public void Confirmar()
    {
        if (Status != StatusReserva.Pendente)
            throw new RegraDeNegocioException("Só é possível confirmar uma reserva pendente.");

        Status = StatusReserva.Confirmada;
    }

    public void Cancelar()
    {
        if (Status == StatusReserva.Cancelada)
            throw new RegraDeNegocioException("A reserva já está cancelada.");

        Status = StatusReserva.Cancelada;
    }

    private static string ValidarNomeCliente(string nomeCliente)
    {
        if (string.IsNullOrWhiteSpace(nomeCliente))
            throw new RegraDeNegocioException("O nome do cliente é obrigatório.");

        nomeCliente = nomeCliente.Trim();

        if (nomeCliente.Length > NomeTamanhoMaximo)
            throw new RegraDeNegocioException(
                $"O nome do cliente deve ter no máximo {NomeTamanhoMaximo} caracteres.");

        return nomeCliente;
    }

    private static string ValidarTelefone(string telefone)
    {
        if (string.IsNullOrWhiteSpace(telefone))
            throw new RegraDeNegocioException("O telefone é obrigatório.");

        // "(12) 99876-5432" → "12998765432". O tamanho só é medido depois de tirar a formatação.
        var digitos = new string(telefone.Where(char.IsDigit).ToArray());

        // "+55 12 99876-5432" → remove o código do país
        if (digitos.Length is 12 or 13 && digitos.StartsWith("55"))
            digitos = digitos[2..];

        if (digitos.Length is < 10 or > TelefoneTamanhoMaximo)
            throw new RegraDeNegocioException("O telefone deve ter DDD + número (10 ou 11 dígitos).");

        return digitos;
    }

    private static string ValidarEmail(string email)
    {
        if (string.IsNullOrWhiteSpace(email))
            throw new RegraDeNegocioException("O e-mail é obrigatório.");

        email = email.Trim().ToLowerInvariant();

        if (email.Length > EmailTamanhoMaximo || !MailAddress.TryCreate(email, out _))
            throw new RegraDeNegocioException("O e-mail informado é inválido.");

        return email;
    }

    private static int ValidarQuantidadePessoas(int quantidade)
    {
        if (quantidade is < MinimoPessoas or > MaximoPessoas)
            throw new RegraDeNegocioException(
                $"A reserva deve ser para {MinimoPessoas} a {MaximoPessoas} pessoas.");

        return quantidade;
    }

    private static DateTimeOffset ValidarDataHora(DateTimeOffset dataHora, DateTimeOffset agora)
    {
        var utc = dataHora.ToUniversalTime();

        if (utc < agora + AntecedenciaMinima)
            throw new RegraDeNegocioException(
                $"A reserva deve ser feita com pelo menos {AntecedenciaMinima.TotalHours:0} hora de antecedência.");

        if (utc > agora + AntecedenciaMaxima)
            throw new RegraDeNegocioException(
                $"A reserva pode ser feita com no máximo {AntecedenciaMaxima.TotalDays:0} dias de antecedência.");

        HorarioFuncionamento.GarantirQueAceitaReserva(utc);

        return utc;
    }

    private static string? ValidarObservacao(string? observacao)
    {
        if (string.IsNullOrWhiteSpace(observacao))
            return null;

        observacao = observacao.Trim();

        if (observacao.Length > ObservacaoTamanhoMaximo)
            throw new RegraDeNegocioException(
                $"A observação deve ter no máximo {ObservacaoTamanhoMaximo} caracteres.");

        return observacao;
    }
}
