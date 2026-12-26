using AlvoradaCoffee.Core.Cardapio;

namespace AlvoradaCoffee.Api.Contratos;

/// <summary>Item do cardápio como a API devolve ao cliente.</summary>
public sealed record ProdutoResponse(
    int Id,
    string Nome,
    string Descricao,
    CategoriaProduto Categoria,
    decimal Preco)
{
    public static ProdutoResponse De(Produto p) => new(p.Id, p.Nome, p.Descricao, p.Categoria, p.Preco);
}
