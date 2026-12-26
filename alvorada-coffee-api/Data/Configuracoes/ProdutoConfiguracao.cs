using AlvoradaCoffee.Core.Cardapio;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AlvoradaCoffee.Api.Data.Configuracoes;

/// <summary>
/// Mapeamento do Produto para o banco (Fluent API). Fica fora do Core de propósito:
/// o domínio não sabe que existe banco de dados.
/// </summary>
public sealed class ProdutoConfiguracao : IEntityTypeConfiguration<Produto>
{
    public void Configure(EntityTypeBuilder<Produto> builder)
    {
        builder.HasKey(p => p.Id);

        // Os tamanhos vêm das constantes do domínio: uma única fonte da verdade.
        builder.Property(p => p.Nome).HasMaxLength(Produto.NomeTamanhoMaximo).IsRequired();
        builder.Property(p => p.Descricao).HasMaxLength(Produto.DescricaoTamanhoMaximo).IsRequired();

        // decimal(10,2) no SQL Server e numeric(10,2) no PostgreSQL
        builder.Property(p => p.Preco).HasPrecision(10, 2);

        // Enum gravado como texto ("CafesEspeciais"): o banco fica legível em consultas
        // e não depende do número de cada item do enum.
        builder.Property(p => p.Categoria).HasConversion<string>().HasMaxLength(30);

        builder.HasIndex(p => new { p.Categoria, p.Ativo });

        // Cardápio inicial, igual ao do site. Entra no banco pela primeira migration.
        builder.HasData(
            Item(1, "Espresso Alvorada (duplo)", "Extração precisa com crema dourada", CategoriaProduto.CafesEspeciais, 12m),
            Item(2, "Flat White / Cappuccino Cremoso", "Leite vaporizado sedoso sobre duplo", CategoriaProduto.CafesEspeciais, 16m),
            Item(3, "Coado V60 (microlote da semana)", "Extração limpa para abrir notas aromáticas", CategoriaProduto.CafesEspeciais, 18m),
            Item(4, "Cold Brew com Laranja Bahia", "Infusão lenta e finalização cítrica", CategoriaProduto.CafesEspeciais, 19m),
            Item(5, "Croissant de Fermentação Natural", "Massa folhada de casca leve e dourada", CategoriaProduto.Panificacao, 18m),
            Item(6, "Pão de Queijo da Canastra (porção)", "Assado na hora, casca fina e miolo macio", CategoriaProduto.Panificacao, 16m),
            Item(7, "Torta Basca com Calda de Espresso", "Fatia cremosa com redução de café da casa", CategoriaProduto.Panificacao, 26m));
    }

    // HasData precisa informar o Id, que no domínio tem setter privado.
    // Um objeto anônimo com os mesmos nomes de propriedade resolve sem abrir o encapsulamento.
    private static object Item(int id, string nome, string descricao, CategoriaProduto categoria, decimal preco) =>
        new { Id = id, Nome = nome, Descricao = descricao, Categoria = categoria, Preco = preco, Ativo = true };
}
