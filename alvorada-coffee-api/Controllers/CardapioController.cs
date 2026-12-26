using AlvoradaCoffee.Api.Contratos;
using AlvoradaCoffee.Api.Data;
using AlvoradaCoffee.Core.Cardapio;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlvoradaCoffee.Api.Controllers;

[ApiController]
[Route("api/cardapio")]
[Produces("application/json")]
public sealed class CardapioController(AlvoradaDbContext db) : ControllerBase
{
    /// <summary>Lista os itens ativos do cardápio, opcionalmente filtrando por categoria.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ProdutoResponse>>(StatusCodes.Status200OK)]
    public async Task<IReadOnlyList<ProdutoResponse>> Listar(
        [FromQuery] CategoriaProduto? categoria, CancellationToken cancellationToken)
    {
        // AsNoTracking: leitura pura, o EF não precisa acompanhar mudanças nos objetos (menos memória).
        var consulta = db.Produtos.AsNoTracking().Where(p => p.Ativo);

        if (categoria is not null)
            consulta = consulta.Where(p => p.Categoria == categoria);

        var produtos = await consulta
            .OrderBy(p => p.Categoria).ThenBy(p => p.Id)
            .ToListAsync(cancellationToken);

        return produtos.Select(ProdutoResponse.De).ToList();
    }

    /// <summary>Busca um item ativo do cardápio pelo id.</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType<ProdutoResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProdutoResponse>> Obter(int id, CancellationToken cancellationToken)
    {
        var produto = await db.Produtos.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == id && p.Ativo, cancellationToken);

        return produto is null ? NotFound() : ProdutoResponse.De(produto);
    }
}
