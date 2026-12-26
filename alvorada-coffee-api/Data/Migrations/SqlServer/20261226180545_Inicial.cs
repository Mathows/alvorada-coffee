using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace AlvoradaCoffee.Api.Data.Migrations.SqlServer
{
    /// <inheritdoc />
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Produtos",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Nome = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    Descricao = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    Categoria = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Preco = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: false),
                    Ativo = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Produtos", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Reservas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    NomeCliente = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    Telefone = table.Column<string>(type: "nvarchar(11)", maxLength: 11, nullable: false),
                    Email = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false),
                    QuantidadePessoas = table.Column<int>(type: "int", nullable: false),
                    DataHora = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    Observacao = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    CriadaEm = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Reservas", x => x.Id);
                });

            migrationBuilder.InsertData(
                table: "Produtos",
                columns: new[] { "Id", "Ativo", "Categoria", "Descricao", "Nome", "Preco" },
                values: new object[,]
                {
                    { 1, true, "CafesEspeciais", "Extração precisa com crema dourada", "Espresso Alvorada (duplo)", 12m },
                    { 2, true, "CafesEspeciais", "Leite vaporizado sedoso sobre duplo", "Flat White / Cappuccino Cremoso", 16m },
                    { 3, true, "CafesEspeciais", "Extração limpa para abrir notas aromáticas", "Coado V60 (microlote da semana)", 18m },
                    { 4, true, "CafesEspeciais", "Infusão lenta e finalização cítrica", "Cold Brew com Laranja Bahia", 19m },
                    { 5, true, "Panificacao", "Massa folhada de casca leve e dourada", "Croissant de Fermentação Natural", 18m },
                    { 6, true, "Panificacao", "Assado na hora, casca fina e miolo macio", "Pão de Queijo da Canastra (porção)", 16m },
                    { 7, true, "Panificacao", "Fatia cremosa com redução de café da casa", "Torta Basca com Calda de Espresso", 26m }
                });

            migrationBuilder.CreateIndex(
                name: "IX_Produtos_Categoria_Ativo",
                table: "Produtos",
                columns: new[] { "Categoria", "Ativo" });

            migrationBuilder.CreateIndex(
                name: "IX_Reservas_DataHora",
                table: "Reservas",
                column: "DataHora");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Produtos");

            migrationBuilder.DropTable(
                name: "Reservas");
        }
    }
}
