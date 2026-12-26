IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226180545_Inicial'
)
BEGIN
    CREATE TABLE [Produtos] (
        [Id] int NOT NULL IDENTITY,
        [Nome] nvarchar(120) NOT NULL,
        [Descricao] nvarchar(200) NOT NULL,
        [Categoria] nvarchar(30) NOT NULL,
        [Preco] decimal(10,2) NOT NULL,
        [Ativo] bit NOT NULL,
        CONSTRAINT [PK_Produtos] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226180545_Inicial'
)
BEGIN
    CREATE TABLE [Reservas] (
        [Id] int NOT NULL IDENTITY,
        [NomeCliente] nvarchar(120) NOT NULL,
        [Telefone] nvarchar(11) NOT NULL,
        [Email] nvarchar(254) NOT NULL,
        [QuantidadePessoas] int NOT NULL,
        [DataHora] datetimeoffset NOT NULL,
        [Observacao] nvarchar(500) NULL,
        [Status] nvarchar(20) NOT NULL,
        [CriadaEm] datetimeoffset NOT NULL,
        CONSTRAINT [PK_Reservas] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226180545_Inicial'
)
BEGIN
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'Ativo', N'Categoria', N'Descricao', N'Nome', N'Preco') AND [object_id] = OBJECT_ID(N'[Produtos]'))
        SET IDENTITY_INSERT [Produtos] ON;
    EXEC(N'INSERT INTO [Produtos] ([Id], [Ativo], [Categoria], [Descricao], [Nome], [Preco])
    VALUES (1, CAST(1 AS bit), N''CafesEspeciais'', N''Extração precisa com crema dourada'', N''Espresso Alvorada (duplo)'', 12.0),
    (2, CAST(1 AS bit), N''CafesEspeciais'', N''Leite vaporizado sedoso sobre duplo'', N''Flat White / Cappuccino Cremoso'', 16.0),
    (3, CAST(1 AS bit), N''CafesEspeciais'', N''Extração limpa para abrir notas aromáticas'', N''Coado V60 (microlote da semana)'', 18.0),
    (4, CAST(1 AS bit), N''CafesEspeciais'', N''Infusão lenta e finalização cítrica'', N''Cold Brew com Laranja Bahia'', 19.0),
    (5, CAST(1 AS bit), N''Panificacao'', N''Massa folhada de casca leve e dourada'', N''Croissant de Fermentação Natural'', 18.0),
    (6, CAST(1 AS bit), N''Panificacao'', N''Assado na hora, casca fina e miolo macio'', N''Pão de Queijo da Canastra (porção)'', 16.0),
    (7, CAST(1 AS bit), N''Panificacao'', N''Fatia cremosa com redução de café da casa'', N''Torta Basca com Calda de Espresso'', 26.0)');
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'Ativo', N'Categoria', N'Descricao', N'Nome', N'Preco') AND [object_id] = OBJECT_ID(N'[Produtos]'))
        SET IDENTITY_INSERT [Produtos] OFF;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226180545_Inicial'
)
BEGIN
    CREATE INDEX [IX_Produtos_Categoria_Ativo] ON [Produtos] ([Categoria], [Ativo]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226180545_Inicial'
)
BEGIN
    CREATE INDEX [IX_Reservas_DataHora] ON [Reservas] ([DataHora]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226180545_Inicial'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261226180545_Inicial', N'10.0.16');
END;

COMMIT;
GO

