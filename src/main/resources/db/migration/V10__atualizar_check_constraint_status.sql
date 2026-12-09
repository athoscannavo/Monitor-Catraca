-- V10: Atualizar check constraint de status para incluir DESATIVADO
-- A constraint CHECK existente no PostgreSQL não inclui o novo valor do enum

-- 1. Remover a constraint CHECK existente (se houver)
ALTER TABLE onibus DROP CONSTRAINT IF EXISTS onibus_status_check;

-- 2. Adicionar constraint CHECK atualizada com todos os valores válidos incluindo DESATIVADO
ALTER TABLE onibus
    ADD CONSTRAINT onibus_status_check
    CHECK (status IN (
        'AGUARDANDO_INICIO',
        'EM_OPERACAO',
        'EM_REPARO',
        'PARADO',
        'MANUTENCAO',
        'DESATIVADO'
    ));

-- 3. Comentário
COMMENT ON CONSTRAINT onibus_status_check ON onibus IS
    'Check constraint para valores válidos da coluna status, incluindo DESATIVADO';
