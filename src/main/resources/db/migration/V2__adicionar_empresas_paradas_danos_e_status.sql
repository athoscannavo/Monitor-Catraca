-- V2: Adicionar empresas, paradas, danos por superlotação, status de reparo e controle de frota ativa

-- 1. Tabela de empresas
CREATE TABLE empresas (
    id BIGSERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL UNIQUE,
    cnpj VARCHAR(18) UNIQUE,
    limite_onibus_ativos INTEGER NOT NULL DEFAULT 20,
    limite_onibus_total INTEGER NOT NULL DEFAULT 100,
    ativa BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Adicionar colunas na tabela onibus
ALTER TABLE onibus ADD COLUMN empresa_id BIGINT REFERENCES empresas(id);
ALTER TABLE onibus ADD COLUMN status VARCHAR(30) NOT NULL DEFAULT 'AGUARDANDO_INICIO' 
    CHECK (status IN ('AGUARDANDO_INICIO', 'EM_OPERACAO', 'EM_REPARO', 'PARADO', 'MANUTENCAO'));
ALTER TABLE onibus ADD COLUMN contador_danos_superlotacao INTEGER NOT NULL DEFAULT 0;
ALTER TABLE onibus ADD COLUMN parada_atual_id BIGINT;
ALTER TABLE onibus ADD COLUMN total_passageiros_minuto DECIMAL(10,2) DEFAULT 0;
ALTER TABLE onibus ADD COLUMN minutos_em_operacao INTEGER DEFAULT 0;

-- 3. Tabela de paradas
CREATE TABLE paradas (
    id BIGSERIAL PRIMARY KEY,
    onibus_id BIGINT NOT NULL REFERENCES onibus(id) ON DELETE CASCADE,
    nome VARCHAR(100) NOT NULL,
    ordem INTEGER NOT NULL,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(onibus_id, ordem)
);

-- 4. Tabela de histórico de danos por superlotação
CREATE TABLE historico_danos_superlotacao (
    id BIGSERIAL PRIMARY KEY,
    onibus_id BIGINT NOT NULL REFERENCES onibus(id) ON DELETE CASCADE,
    passageiros_no_momento INTEGER NOT NULL,
    capacidade_maxima INTEGER NOT NULL,
    data_hora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    acao_tomada VARCHAR(100) NOT NULL DEFAULT 'PASSAGEIROS_DESEMBARCADOS_ONIBUS_EM_REPARO'
);

-- 5. Atualizar onibus existentes para ter empresa padrão
INSERT INTO empresas (nome, cnpj) VALUES ('Empresa Padrão', '00.000.000/0001-00') ON CONFLICT DO NOTHING;

UPDATE onibus SET empresa_id = (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1) WHERE empresa_id IS NULL;

-- 6. Inserir 15 paradas para cada ônibus existente (placeholders)
DO $$
DECLARE
    bus_record RECORD;
    parada_num INTEGER;
BEGIN
    FOR bus_record IN SELECT id FROM onibus LOOP
        FOR parada_num IN 1..15 LOOP
            INSERT INTO paradas (onibus_id, nome, ordem, latitude, longitude)
            VALUES (bus_record.id, 'Parada ' || parada_num, parada_num, 
                    -29.9167 + (parada_num * 0.001), -51.1833 + (parada_num * 0.001))
            ON CONFLICT DO NOTHING;
        END LOOP;
        
        -- Definir primeira parada como atual
        UPDATE onibus SET parada_atual_id = (SELECT id FROM paradas WHERE onibus_id = bus_record.id AND ordem = 1)
        WHERE id = bus_record.id;
    END LOOP;
END $$;

-- 7. Índices para performance
CREATE INDEX idx_onibus_empresa ON onibus(empresa_id);
CREATE INDEX idx_onibus_status ON onibus(status);
CREATE INDEX idx_paradas_onibus ON paradas(onibus_id);
CREATE INDEX idx_historico_danos_onibus ON historico_danos_superlotacao(onibus_id);
CREATE INDEX idx_historico_danos_data ON historico_danos_superlotacao(data_hora DESC);

-- 8. Constraints adicionais
ALTER TABLE onibus ADD CONSTRAINT chk_contador_danos_nao_negativo CHECK (contador_danos_superlotacao >= 0);
ALTER TABLE onibus ADD CONSTRAINT chk_minutos_operacao_nao_negativo CHECK (minutos_em_operacao >= 0);