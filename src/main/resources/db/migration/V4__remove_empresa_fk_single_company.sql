-- V4: Remover divisão de empresas - usar empresa padrão única

-- 1. Tornar empresa_id opcional em onibus (para compatibilidade, mas não será mais usado)
ALTER TABLE onibus ALTER COLUMN empresa_id DROP NOT NULL;

-- 2. Remover foreign key de empresa_id em onibus (se existir)
-- ALTER TABLE onibus DROP CONSTRAINT IF EXISTS fk_onibus_empresa;

-- 3. Garantir que existe empresa padrão
INSERT INTO empresas (nome, cnpj, limite_onibus_ativos, limite_onibus_total, ativa) 
VALUES ('Empresa Padrão', '00.000.000/0001-00', 20, 200, true)
ON CONFLICT (nome) DO NOTHING;

-- 3. Atualizar todos os ônibus existentes para usar a empresa padrão
UPDATE onibus SET empresa_id = (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1) WHERE empresa_id IS NULL;

-- 4. Remover colunas de limite de empresas da tabela empresas (não serão mais usadas)
-- ALTER TABLE empresas DROP COLUMN IF EXISTS limite_onibus_ativos;
-- ALTER TABLE empresas DROP COLUMN IF EXISTS limite_onibus_total;

-- 5. Atualizar limites padrão para 200 ônibus total
UPDATE empresas SET limite_onibus_total = 200 WHERE nome = 'Empresa Padrão';