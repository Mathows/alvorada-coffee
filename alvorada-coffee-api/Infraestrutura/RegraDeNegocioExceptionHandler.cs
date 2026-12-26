using AlvoradaCoffee.Core.Comum;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace AlvoradaCoffee.Api.Infraestrutura;

/// <summary>
/// Transforma <see cref="RegraDeNegocioException"/> em 400 Bad Request no formato ProblemDetails (RFC 9457).
/// Qualquer outra exceção é bug nosso: segue para o tratamento padrão e vira 500, sem expor detalhes.
/// </summary>
public sealed class RegraDeNegocioExceptionHandler(IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not RegraDeNegocioException regra)
            return false;

        httpContext.Response.StatusCode = StatusCodes.Status400BadRequest;

        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Regra de negócio não atendida.",
                Detail = regra.Message
            }
        });
    }
}
