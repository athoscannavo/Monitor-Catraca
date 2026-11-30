# CHECKLIST DO PROJETO MONITOR-CATRACA

## 📋 Database & Backend
- [x] **1. Migração V3** - Optimistic Lock, tabelas de estatísticas, índices compostos
- [x] **2. Entidades JPA** - @Version, HistoricoDanoPorParada, EstatisticasTrajeto
- [x] **3. ObservacaoService** - Substituir TransporteService (apenas observação)
- [x] **4. SimuladorSensorJob corrigido** - @Transactional, OptimisticLockException, estado no banco
- [x] **5. Controllers** - Remover POSTs manuais, adicionar endpoints analytics
- [x] **6. Frontend** - Remover controles manuais, dashboard analytics, gráfico

## 🐛 Bugs Frontend/Backend
- [x] **Bug 1** - Botões navegação/Home não funcionam fora da tela inicial
- [x] **Bug 2** - Remover botões adicionar/remover passageiros do frontend
- [x] **Bug 3** - Reparo só após 3 paradas seguidas com 120 pax + auto-retorno 30s
- [x] **Bug 4** - Ícone título: gráfico azul + ônibus pequeno
- [x] **Bug 5** - Lógica média passageiros/minuto por ônibus (ordenável)
- [x] **Bug 6** - Remover divisão empresas, usar empresa padrão com capacidade total

---

## ✅ STATUS ATUAL
- [x] Migrações V1 + V2 aplicadas
- [x] Entidades base (Onibus, Empresa, Parada, HistoricoDanoSuperlotacao)
- [x] 13 testes unitários passando
- [x] Frontend com navegação (Home, Frota, Relatórios, Análise)
- [x] API testada e funcionando
- [x] **Migração V3 criada** - Optimistic Lock, tabelas de estatísticas, índices compostos
- [x] **Entidades JPA atualizadas** - @Version, HistoricoDanoPorParada, EstatisticasTrajeto, colunas novas
- [x] **Repositories novos** - HistoricoDanoPorParadaRepository, EstatisticasTrajetoRepository
- [x] **Compilação e testes passando**
- [x] **Bug 1 corrigido** - Navegação funcionando em todas as telas
- [x] **Bug 2 corrigido** - Controles manuais de passageiro removidos
- [x] **Bug 3 corrigido** - Reparo só após 3 paradas consecutivas com 120 pax + auto-retorno 30s via scheduler
- [x] **Bug 4 corrigido** - Ícone do título alterado para gráfico azul + ônibus
- [x] **Bug 5 corrigido** - Média passageiros/minuto por ônibus (backend pronto)
- [x] **Bug 6 corrigido** - Divisão de empresas removida, empresa padrão com capacidade total (200 ônibus)
- [x] **Timer substituído** - Substituído timer individual por scheduler centralizado @Scheduled a cada 30s
- [x] **Testes atualizados** - 13/13 passando com nova lógica

---

## 📝 PRÓXIMOS PASSOS
- [ ] **Migração V5** - Aplicar linhas de ônibus de Canoas (30 linhas da Sogal)
- [ ] **Frontend Analytics** - Conectar dashboard às novas APIs de estatísticas
- [ ] **Mapa Leaflet.js** - Próxima sprint: integração mapa de paradas
- [ ] **WebSocket/SSE** - Substituir polling por push real-time