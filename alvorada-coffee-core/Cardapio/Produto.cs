using AlvoradaCoffee.Core.Comum;

namespace AlvoradaCoffee.Core.Cardapio;

public class Produto
{
    public const int NomeTamanhoMaximo = 120;
    public const int DescricaoTamanhoMaximo = 200;
    public int Id { get; private set; }
    public string Nome { get; private set; }
    public string Descricao { get; private set; }
    public CategoriaProduto Categoria { get; private set; }
    public decimal Preco { get; private set; }
    public bool Ativo { get; private set; }

    public Produto(string nome, CategoriaProduto categoria, decimal preco, string descricao)
    {
        Nome = ValidarNome(nome);
        Descricao = ValidarDescricao(descricao);
        Categoria = ValidarCategoriaProduto(categoria);
        Preco = ValidarPreco(preco);
        Ativo = true;
    }

    private static string ValidarNome(string nome)
    {
        if (string.IsNullOrWhiteSpace(nome))
            throw new RegraDeNegocioException("O nome do produto é obrigatório.");
        nome = nome.Trim();

        if (nome.Length > NomeTamanhoMaximo)
            throw new RegraDeNegocioException($"O nome do produto deve ter no máximo {NomeTamanhoMaximo} caracteres.");

        return nome;
    }

    private static CategoriaProduto ValidarCategoriaProduto(CategoriaProduto categoria)
    {
        if(!Enum.IsDefined(categoria))
            throw new RegraDeNegocioException("A categoria do produto é inválida.");

        return categoria;
    }  
    
    private static string ValidarDescricao(string descricao)
    {
        if (string.IsNullOrWhiteSpace(descricao))
            throw new RegraDeNegocioException("A descrição do produto é obrigatória.");
        descricao = descricao.Trim();

        if (descricao.Length > DescricaoTamanhoMaximo)
            throw new RegraDeNegocioException($"A descrição do produto deve ter no máximo {DescricaoTamanhoMaximo} caracteres.");

        return descricao;
    }

    private static decimal ValidarPreco(decimal preco)
    {
        if (preco <= 0)
            throw new RegraDeNegocioException("O preço do produto deve ser maior que zero.");
        
        if(decimal.Round(preco,2) != preco)
            throw new RegraDeNegocioException("O preço do produto deve ter no máximo duas casas decimais.");
        return preco;
    }

    public void AlterarPreco(decimal novoPreco)
    {
        Preco = ValidarPreco(novoPreco);
    }

    public void Ativar()
    {
        Ativo = true;
    }

    public void Desativar()
    {
        Ativo = false;
    }
}
