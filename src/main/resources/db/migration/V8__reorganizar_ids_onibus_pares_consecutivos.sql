-- V8: Reorganizar IDs de ônibus para pares consecutivos N.1 / N.2
-- Garante: id(N.2) = id(N.1) + 1 para cada linha
-- Pares sem parceiro (N.1 sem N.2 ou vice-versa) recebem ID único
--
-- Estratégia para evitar violação de UNIQUE (onibus_id, ordem) em paradas:
-- 1. Negar todos os IDs de onibus (temporariamente negativos)
-- 2. Negar todas as FK referencias (paradas, historico, estatisticas)
-- 3. Atribuir novos IDs positivos sequenciais usando mapeamento
-- 4. Resetar sequence

SET session_replication_role = replica;

-- Tabela temporária de mapeamento old_id -> new_id
CREATE TEMP TABLE id_remap (
    old_id BIGINT PRIMARY KEY,
    new_id BIGINT NOT NULL
);

DO $$
DECLARE
    v_rec RECORD;
    v_partner BIGINT;
    v_new_id BIGINT := 1;
    v_conflict_count INTEGER := 0;
BEGIN
    RAISE NOTICE '=== V8: Iniciando reorganização de IDs de ônibus ===';

    -- Percorrer ônibus N.1 ordenados por linha para formar pares
    FOR v_rec IN
        SELECT o.id, o.linha, o.prefixo
        FROM onibus o
        WHERE o.numero_ordem_linha = 1
        ORDER BY o.linha, o.prefixo
    LOOP
        -- Pular se já mapeado
        IF EXISTS (SELECT 1 FROM id_remap WHERE old_id = v_rec.id) THEN
            CONTINUE;
        END IF;

        -- Tentar encontrar parceiro N.2 com mesma linha
        SELECT o2.id INTO v_partner
        FROM onibus o2
        WHERE o2.linha = v_rec.linha
          AND o2.numero_ordem_linha = 2
          AND NOT EXISTS (SELECT 1 FROM id_remap WHERE old_id = o2.id);

        IF v_partner IS NOT NULL THEN
            -- PAR ENCONTRADO: atribuir IDs consecutivos (N.1 = v_new_id, N.2 = v_new_id + 1)
            INSERT INTO id_remap (old_id, new_id) VALUES (v_rec.id, v_new_id);
            INSERT INTO id_remap (old_id, new_id) VALUES (v_partner, v_new_id + 1);
            RAISE NOTICE '  PAR: % (N.1) -> id % | % (N.2) -> id %',
                v_rec.prefixo, v_new_id,
                (SELECT prefixo FROM onibus WHERE id = v_partner), v_new_id + 1;
            v_new_id := v_new_id + 2;
        ELSE
            -- N.1 SEM PARCEIRO N.2: atribuir ID único
            INSERT INTO id_remap (old_id, new_id) VALUES (v_rec.id, v_new_id);
            v_conflict_count := v_conflict_count + 1;
            RAISE NOTICE '  CONFLITO (sem N.2): % (N.1) -> id % (único)', v_rec.prefixo, v_new_id;
            v_new_id := v_new_id + 1;
        END IF;
    END LOOP;

    -- N.2 sem parceiro N.1 (caso raro)
    FOR v_rec IN
        SELECT o.id, o.prefixo
        FROM onibus o
        WHERE o.numero_ordem_linha = 2
          AND NOT EXISTS (SELECT 1 FROM id_remap WHERE old_id = o.id)
    LOOP
        INSERT INTO id_remap (old_id, new_id) VALUES (v_rec.id, v_new_id);
        v_conflict_count := v_conflict_count + 1;
        RAISE NOTICE '  CONFLITO (sem N.1): % (N.2) -> id % (único)', v_rec.prefixo, v_new_id;
        v_new_id := v_new_id + 1;
    END LOOP;

    RAISE NOTICE '=== V8: Reorganização concluída. Total de IDs atribuídos: % ===', v_new_id - 1;
    RAISE NOTICE '=== V8: Ônibus sem parceiro (conflitos): % ===', v_conflict_count;
END $$;

-- Passo 1: Negar todos os IDs de onibus (evitar conflitos de UNIQUE durante a reatribuição)
UPDATE onibus SET id = -id;

-- Passo 2: Negar todas as FK referencias para bater com onibus IDs negativos
UPDATE paradas p SET onibus_id = -onibus_id;
UPDATE historico_danos_superlotacao h SET onibus_id = -onibus_id;
UPDATE historico_danos_por_parada h SET onibus_id = -onibus_id;
UPDATE estatisticas_trajeto e SET onibus_id = -onibus_id;

-- Passo 3: Atribuir novos IDs positivos em onibus (mapear -old_id -> new_id)
-- Como onibus.id agora é -old_id, usamos o id_remap para encontrar o new_id
UPDATE onibus o
SET id = (SELECT ir.new_id FROM id_remap ir WHERE ir.old_id = -o.id)
WHERE EXISTS (SELECT 1 FROM id_remap ir WHERE ir.old_id = -o.id);

-- Passo 4: Atualizar paradas.onibus_id de -old_id para new_id
UPDATE paradas p
SET onibus_id = (SELECT ir.new_id FROM id_remap ir WHERE ir.old_id = -p.onibus_id)
WHERE EXISTS (SELECT 1 FROM id_remap ir WHERE ir.old_id = -p.onibus_id);

-- Passo 5: Atualizar historico_danos_superlotacao.onibus_id
UPDATE historico_danos_superlotacao h
SET onibus_id = (SELECT ir.new_id FROM id_remap ir WHERE ir.old_id = -h.onibus_id)
WHERE EXISTS (SELECT 1 FROM id_remap ir WHERE ir.old_id = -h.onibus_id);

-- Passo 6: Atualizar historico_danos_por_parada.onibus_id
UPDATE historico_danos_por_parada h
SET onibus_id = (SELECT ir.new_id FROM id_remap ir WHERE ir.old_id = -h.onibus_id)
WHERE EXISTS (SELECT 1 FROM id_remap ir WHERE ir.old_id = -h.onibus_id);

-- Passo 7: Atualizar estatisticas_trajeto.onibus_id
UPDATE estatisticas_trajeto e
SET onibus_id = (SELECT ir.new_id FROM id_remap ir WHERE ir.old_id = -e.onibus_id)
WHERE EXISTS (SELECT 1 FROM id_remap ir WHERE ir.old_id = -e.onibus_id);

-- Passo 8: Resetar sequence do onibus para o próximo ID disponível
SELECT setval(pg_get_serial_sequence('onibus', 'id'), COALESCE((SELECT MAX(new_id) FROM id_remap), 0), true);

-- Passo 9: Reabilitar verificações de FK
SET session_replication_role = DEFAULT;

-- Passo 10: Remover tabela temporária
DROP TABLE id_remap;

-- Relatório final: listar pares confirmados N.1/N.2 com IDs consecutivos
SELECT
    o1.prefixo AS onibus_n1,
    o1.id AS id_n1,
    o2.prefixo AS onibus_n2,
    o2.id AS id_n2,
    (o2.id - o1.id) AS diff
FROM onibus o1
JOIN onibus o2 ON o1.linha = o2.linha
    AND o1.numero_ordem_linha = 1
    AND o2.numero_ordem_linha = 2
WHERE o2.id = o1.id + 1
ORDER BY o1.id;
