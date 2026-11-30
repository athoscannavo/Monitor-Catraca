-- V5: Adicionar linhas de ônibus de Canoas (RS) - Sogal

-- Inserir linhas do Corredor Guilherme Schell / Centro (Série 5000)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id) VALUES
('5001', 'Mathias Velho / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5003', 'Mathias Velho / São Luís / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5004', 'Mathias Velho / Vila Cerne', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5005', 'Mathias Velho / Boa Saúde', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5030', 'Mathias Velho / Canoas Shopping / ParkShopping', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1));

-- Inserir linhas do Corredor Rio Branco / Fátima / Niterói (Série 5100)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id) VALUES
('5100', 'Lajeado / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5101', 'Lajeado / Nazário', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5103', 'Rio Branco / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5104', 'Rio Branco / Canoas Shopping', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5105', 'Lajeado / Niterói / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5106', 'Niterói / Lajeado / ParkShopping', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5109', 'Fátima / Rio Branco / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5112', 'Lajeado / Boqueirão / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1));

-- Inserir linhas do Corredor Guajuviras / Estância Velha / Olaria (Série 5200)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id) VALUES
('5200', 'Guajuviras / Centro (via Boqueirão)', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5201', 'Guajuviras / Centro (via Getúlio Vargas)', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5202', 'Guajuviras / ParkShopping / Canoas Shopping', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5222', 'Machadinho / São José / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5227', 'Estância Velha / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1));

-- Inserir linhas do Corredor Igara / São José / Ulbra (Série 5300)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id) VALUES
('5300', 'Seletivo Centro / Ulbra / Igara', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5304', 'Século XXI / Ulbra / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5305', 'Loteamento / Ulbra / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5314', 'Guajuviras / Setor 5 / Ulbra / Centro', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5325', 'Lajeado / Guajuviras / Setor 4', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1));

-- Inserir linhas Transversais e Integração (Série 5400 e outras)
INSERT INTO onibus (prefixo, linha, capacidade_maxima, passageiros_atuais, status, empresa_id) VALUES
('5400', 'Interior (ligação entre bairros sem passar pelo Centro)', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5401', 'Boqueirão / Mathias Velho (via ParkShopping)', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5406', 'Guajuviras / Mathias Velho / Industrial', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1)),
('5412', 'Santo Operário / Mathias Velho', 60, 0, 'AGUARDANDO_INICIO', (SELECT id FROM empresas WHERE nome = 'Empresa Padrão' LIMIT 1));

-- Inserir 15 paradas padrão para cada ônibus (placeholders)
DO $$
DECLARE
    bus_record RECORD;
    parada_num INTEGER;
BEGIN
    FOR bus_record IN SELECT id FROM onibus WHERE prefixo IN (
        '5001','5003','5004','5005','5030',
        '5100','5101','5103','5104','5105','5106','5109','5112',
        '5200','5201','5202','5222','5227',
        '5300','5304','5305','5314','5325',
        '5400','5401','5406','5412'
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