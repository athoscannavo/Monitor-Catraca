-- V3: Optimistic Lock, Estatísticas de Trajeto, Danos por Parada, Índices Compostos

-- 1. Optimistic Lock para Onibus
ALTER TABLE onibus ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

-- 2. Tabela de histórico de danos por parada (requisito: paradas onde ônibus sofrem danos)
CREATE TABLE historico_danos_por_parada (
    id BIGSERIAL PRIMARY KEY,
    onibus_id BIGINT NOT NULL REFERENCES onibus(id) ON DELETE CASCADE,
    parada_id BIGINT NOT NULL REFERENCES paradas(id) ON DELETE CASCADE,
    passageiros_no_momento INTEGER NOT NULL,
    capacidade_maxima INTEGER NOT NULL,
    data_hora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_historico_danos_por_parada_parada ON historico_danos_por_parada(parada_id, data_hora DESC);
CREATE INDEX idx_historico_danos_por_parada_onibus ON historico_danos_por_parada(onibus_id, data_hora DESC);

-- 3. Estatísticas de trajeto (média de superlotação por trajeto)
CREATE TABLE estatisticas_trajeto (
    id BIGSERIAL PRIMARY KEY,
    onibus_id BIGINT NOT NULL REFERENCES onibus(id) ON DELETE CASCADE,
    inicio_trajeto TIMESTAMP NOT NULL,
    fim_trajeto TIMESTAMP,
    media_superlotacao DECIMAL(5,2) DEFAULT 0,  -- % média acima de 100%
    pico_superlotacao DECIMAL(5,2) DEFAULT 0,   -- % pico
    total_danos INTEGER DEFAULT 0,
    distancia_percorrida DECIMAL(10,2) DEFAULT 0
);

CREATE INDEX idx_estatisticas_trajeto_onibus ON estatisticas_trajeto(onibus_id, inicio_trajeto DESC);

-- 4. Índices compostos para performance
CREATE INDEX idx_onibus_empresa_status ON onibus(empresa_id, status);
CREATE INDEX idx_onibus_status_passageiros ON onibus(status, passageiros_atuais);
CREATE INDEX idx_onibus_empresa_prefixo ON onibus(empresa_id, prefixo);
CREATE INDEX idx_historico_danos_onibus_data ON historico_danos_superlotacao(onibus_id, data_hora DESC);

-- 5. Coluna para tracking de paradas consecutivas em superlotação (para regra de 3 paradas)
ALTER TABLE onibus ADD COLUMN paradas_consecutivas_superlotacao INTEGER NOT NULL DEFAULT 0;
ALTER TABLE onibus ADD COLUMN tempo_em_reparo_segundos INTEGER NOT NULL DEFAULT 0;

-- 6. Remover limite de empresas - apenas empresa padrão com capacidade total
-- (A lógica de negócio será alterada no service para usar apenas empresa padrão)