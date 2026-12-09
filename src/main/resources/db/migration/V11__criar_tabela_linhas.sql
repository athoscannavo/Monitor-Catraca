-- V11: Criar tabela linhas e popular com linhas distintas dos ônibus existentes
-- Relaciona cada ônibus à sua linha via linha_id (FK)

-- 1. Criar tabela linhas
CREATE TABLE linhas (
    id BIGSERIAL PRIMARY KEY,
    codigo VARCHAR(100) NOT NULL UNIQUE,
    nome VARCHAR(200) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Inserir linhas distintas a partir dos ônibus existentes
-- Extrai o código base da linha (parte antes do " /" ou do prefixo)
INSERT INTO linhas (codigo, nome)
SELECT DISTINCT
    CASE
        WHEN linha LIKE '% / %' THEN substring(linha FROM 1 FOR position('/' IN linha) - 1)
        ELSE linha
    END AS codigo,
    linha AS nome
FROM onibus
WHERE linha IS NOT NULL AND linha <> ''
ON CONFLICT (codigo) DO NOTHING;

-- 3. Adicionar coluna linha_id na tabela onibus
ALTER TABLE onibus ADD COLUMN IF NOT EXISTS linha_id BIGINT;

-- 4. Adicionar foreign key (se não existir)
ALTER TABLE onibus
    ADD CONSTRAINT fk_onibus_linha
    FOREIGN KEY (linha_id) REFERENCES linhas(id);

-- 5. Atualizar onibus.linha_id com base na correspondência de nomes
UPDATE onibus o
SET linha_id = (SELECT l.id FROM linhas l WHERE l.nome = o.linha LIMIT 1)
WHERE o.linha IS NOT NULL AND o.linha <> '';

-- 6. Comentários
COMMENT ON TABLE linhas IS 'Tabela de linhas/rotas de ônibus';
COMMENT ON COLUMN linhas.codigo IS 'Código curto da linha (ex: 5100, T1)';
COMMENT ON COLUMN linhas.nome IS 'Nome completo da linha/rota (ex: Lajeado / Centro)';
