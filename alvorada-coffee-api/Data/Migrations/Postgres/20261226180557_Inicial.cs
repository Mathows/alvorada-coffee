using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace AlvoradaCoffee.Api.Data.Migrations.Postgres
{
    /// <inheritdoc />
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "produtos",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nome = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    descricao = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    categoria = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    preco = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                    ativo = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_produtos", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "reservas",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nome_cliente = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    telefone = table.Column<string>(type: "character varying(11)", maxLength: 11, nullable: false),
                    email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: false),
                    quantidade_pessoas = table.Column<int>(type: "integer", nullable: false),
                    data_hora = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    observacao = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    criada_em = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reservas", x => x.id);
                });

            migrationBuilder.InsertData(
                table: "produtos",
                columns: new[] { "id", "ativo", "categoria", "descricao", "nome", "preco" },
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
                name: "ix_produtos_categoria_ativo",
                table: "produtos",
                columns: new[] { "categoria", "ativo" });

            migrationBuilder.CreateIndex(
                name: "ix_reservas_data_hora",
                table: "reservas",
                column: "data_hora");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "produtos");

            migrationBuilder.DropTable(
                name: "reservas");
        }
    }
}
