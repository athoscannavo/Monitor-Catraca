-- V9: Adicionar status DESATIVADO ao enum de status de ônibus
-- Permite desativar ônibus sem removê-los do sistema

-- 1. Adicionar valor DESATIVADO ao tipo enum status_onibus (se existir)
-- PostgreSQL requer ALTER TYPE para adicionar valor a enum existente
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_onibus') THEN
        ALTER TYPE status_onibus ADD VALUE 'DESATIVADO';
    END IF;
END $$;

-- 2. Comentário sobre o novo status
COMMENT ON COLUMN onibus.status IS 'Status do ônibus: AGUARDANDO_INICIO, EM_OPERACAO, EM_REPARO, PARADO, MANUTENCAO, DESATIVADO';
