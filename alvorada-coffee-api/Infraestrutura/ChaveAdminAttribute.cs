using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace AlvoradaCoffee.Api.Infraestrutura;

/// <summary>
/// Protege endpoints administrativos com uma chave enviada no cabeçalho <c>X-Admin-Key</c>.
/// A chave fica em <c>Admin:ChaveApi</c> (variável de ambiente <c>Admin__ChaveApi</c> em produção).
/// Sem chave configurada, os endpoints ficam fechados.
/// </summary>
/// <remarks>
/// Suficiente para um painel de uma pessoa só. Com vários usuários, o passo seguinte
/// seria autenticação de verdade (login com JWT ou cookies e papéis).
/// </remarks>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class ChaveAdminAttribute : Attribute, IAuthorizationFilter
{
    public const string Cabecalho = "X-Admin-Key";

    public void OnAuthorization(AuthorizationFilterContext context)
    {
        var configuracao = context.HttpContext.RequestServices.GetRequiredService<IConfiguration>();
        var esperada = configuracao["Admin:ChaveApi"];
        var recebida = context.HttpContext.Request.Headers[Cabecalho].ToString();

        if (string.IsNullOrEmpty(esperada) || !IguaisEmTempoConstante(esperada, recebida))
        {
            context.Result = new ObjectResult(new ProblemDetails
            {
                Status = StatusCodes.Status401Unauthorized,
                Title = "Chave de administração ausente ou inválida.",
                Detail = $"Envie a chave no cabeçalho {Cabecalho}."
            })
            { StatusCode = StatusCodes.Status401Unauthorized };
        }
    }

    // Comparação em tempo constante: não revela, pelo tempo de resposta, quantos caracteres estavam certos.
    private static bool IguaisEmTempoConstante(string a, string b) =>
        CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b));
}
