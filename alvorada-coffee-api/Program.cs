using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using AlvoradaCoffee.Api.Controllers;
using AlvoradaCoffee.Api.Data;
using AlvoradaCoffee.Api.Infraestrutura;
using Microsoft.AspNetCore.HttpOverrides;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// ─── FASE 1: serviços (container de injeção de dependência) ─────────────────────

builder.Services
    .AddControllers()
    // Enums viajam como texto no JSON ("CafesEspeciais"), não como número.
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddOpenApi();

// Banco escolhido por configuração: SqlServer (desenvolvimento) ou Postgres (produção).
builder.Services.AddBancoDeDados(builder.Configuration);

// Relógio injetável: as regras de antecedência usam "agora" vindo daqui, não DateTime.Now.
builder.Services.AddSingleton(TimeProvider.System);

// Erros no formato ProblemDetails; regra de negócio violada → 400.
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<RegraDeNegocioExceptionHandler>();

builder.Services.AddHealthChecks().AddDbContextCheck<AlvoradaDbContext>("banco");

// CORS: só o site (e os previews do Cloudflare Pages) podem chamar a API pelo navegador.
var origensPermitidas = builder.Configuration.GetSection("Cors:Origens").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddDefaultPolicy(politica => politica
    .WithOrigins(origensPermitidas)
    .SetIsOriginAllowedToAllowWildcardSubdomains()
    .WithMethods("GET", "POST")
    .WithHeaders("Content-Type")));

// Anti-spam no formulário: no máximo 5 reservas a cada 10 minutos por IP.
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy(ReservasController.PoliticaDeLimite, http => RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(10) }));
});

// Em produção a API fica atrás do Caddy (proxy reverso com HTTPS) na mesma máquina.
// Estes cabeçalhos trazem o IP real do visitante (usado no limite acima) e o esquema https.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto);

var app = builder.Build();

// ─── FASE 2: pipeline (cada requisição passa por aqui, nesta ordem) ─────────────

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();

// Documentação pública: faz parte do portfólio. /openapi/v1.json e a interface em /scalar.
app.MapOpenApi();
app.MapScalarApiReference(o => o.WithTitle("Alvorada Coffee API"));
app.MapGet("/", () => Results.Redirect("/scalar")).ExcludeFromDescription();

app.UseCors();
app.UseRateLimiter();

app.MapHealthChecks("/health");
app.MapControllers();

app.Run();
