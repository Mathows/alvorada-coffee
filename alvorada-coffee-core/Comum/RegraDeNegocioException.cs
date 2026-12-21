namespace AlvoradaCoffee.Core.Comum;

public class RegraDeNegocioException : Exception
{
    // poder ser disparada com throw, capturada com catch e carregar pilha de chamadas (stack trace), Message
    public RegraDeNegocioException(string message) : base(message)
    {

    }
}
