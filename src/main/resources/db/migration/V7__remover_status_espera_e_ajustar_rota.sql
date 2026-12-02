-- V7: Remover conceito de "espera" e ajustar rota circular (parada 0 = Garagem)
-- Reindexa paradas existentes de ordem 1-15 para 0-14, onde a parada 0 é a Garagem (sem embarque/desembarque)

-- 1. Reindexar paradas: ordem 1-15 passa a ser 0-14
UPDATE paradas SET ordem = ordem - 1;

-- 2. Atualizar parada_atual_id dos ônibus para apontar para a nova parada 0 (antiga ordem 1)
UPDATE onibus o
SET parada_atual_id = (
    SELECT p.id FROM paradas p
    WHERE p.onibus_id = o.id AND p.ordem = 0
    LIMIT 1
)
WHERE o.parada_atual_id IS NOT NULL;

-- 3. Comentário: a parada de ordem 0 é a Garagem (sem embarque/desembarque)
-- Paradas de ordem 1-14 são pontos comerciais (com embarque/desembarque)
