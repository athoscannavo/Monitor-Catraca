-- V6: Adicionar segundo ônibus para cada linha (N. 1 e N. 2)
-- Atualizar ônibus existentes para N. 1 e inserir N. 2 para cada linha

-- 1. Adicionar coluna numero_ordem_linha se não existir
ALTER TABLE onibus ADD COLUMN IF NOT EXISTS numero_ordem_linha INTEGER NOT NULL DEFAULT 1;

-- 2. Adicionar coluna reparo_inicio_em se não existir
ALTER TABLE onibus ADD COLUMN IF NOT EXISTS reparo_inicio_em TIMESTAMP;

-- 3. Atualizar ônibus existentes para serem N. 1
UPDATE onibus SET 
    prefixo = prefixo || ' N. 1',
    numero_ordem_linha = 1
WHERE numero_ordem_linha = 1 AND prefixo NOT LIKE '% N. %';

-- 3. Inserir segundo ônibus (N. 2) para cada linha
-- Corredor Guilherme Schell / Centro (Série 5000)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id, numero_ordem_linha) VALUES
('5001 N. 2', 'Mathias Velho / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5003 N. 2', 'Mathias Velho / São Luís / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5004 N. 2', 'Mathias Velho / Vila Cerne', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5005 N. 2', 'Mathias Velho / Boa Saúde', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5030 N. 2', 'Mathias Velho / Canoas Shopping / ParkShopping', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2);

-- Corredor Rio Branco / Fátima / Niterói (Série 5100)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id, numero_ordem_linha) VALUES
('5100 N. 2', 'Lajeado / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5101 N. 2', 'Lajeado / Nazário', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5103 N. 2', 'Rio Branco / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5104 N. 2', 'Rio Branco / Canoas Shopping', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5105 N. 2', 'Lajeado / Niterói / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5106 N. 2', 'Niterói / Lajeado / ParkShopping', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5109 N. 2', 'Fátima / Rio Branco / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5112 N. 2', 'Lajeado / Boqueirão / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2);

-- Corredor Guajuviras / Estância Velha / Olaria (Série 5200)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id, numero_ordem_linha) VALUES
('5200 N. 2', 'Guajuviras / Centro (via Boqueirão)', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5201 N. 2', 'Guajuviras / Centro (via Getúlio Vargas)', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5202 N. 2', 'Guajuviras / ParkShopping / Canoas Shopping', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5222 N. 2', 'Machadinho / São José / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5227 N. 2', 'Estância Velha / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2);

-- Corredor Igara / São José / Ulbra (Série 5300)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id, numero_ordem_linha) VALUES
('5300 N. 2', 'Seletivo Centro / Ulbra / Igara', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5304 N. 2', 'Século XXI / Ulbra / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5305 N. 2', 'Loteamento / Ulbra / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5314 N. 2', 'Guajuviras / Setor 5 / Ulbra / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5325 N. 2', 'Lajeado / Guajuviras / Setor 4', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2);

-- Linhas Transversais e Integração (Série 5400 e outras)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id, numero_ordem_linha) VALUES
('5400 N. 2', 'Interior (ligação entre bairros sem passar pelo Centro)', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5401 N. 2', 'Boqueirão / Mathias Velho (via ParkShopping)', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5406 N. 2', 'Guajuviras / Mathias Velho / Industrial', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2),
('5412 N. 2', 'Santo Operário / Mathias Velho', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1), 2);

-- 4. Inserir 15 paradas padrão para cada ônibus N. 2
DO $$
DECLARE
    bus_record RECORD;
    parada_num INTEGER;
BEGIN
    FOR bus_record IN SELECT id FROM onibus WHERE prefixo IN (
        '5001 N. 2','5003 N. 2','5004 N. 2','5005 N. 2','5030 N. 2',
        '5100 N. 2','5101 N. 2','5103 N. 2','5104 N. 2','5105 N. 2','5106 N. 2','5109 N. 2','5112 N. 2',
        '5200 N. 2','5201 N. 2','5202 N. 2','5222 N. 2','5227 N. 2',
        '5300 N. 2','5304 N. 2','5305 N. 2','5314 N. 2','5325 N. 2',
        '5400 N. 2','5401 N. 2','5406 N. 2','5412 N. 2'
    ) LOOP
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