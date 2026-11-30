# CHECKLIST DO PROJETO MONITOR-CATRACA

## 📋 Database & Backend
- [ ] **1. Migração V3** - Optimistic Lock, tabelas de estatísticas, índices compostos
- [ ] **2. Entidades JPA** - @Version, HistoricoDanoPorParada, EstatisticasTrajeto
- [ ] **3. ObservacaoService** - Substituir TransporteService (apenas observação)
- [ ] **4. SimuladorSensorJob corrigido** - @Transactional, OptimisticLockException, estado no banco
- [ ] **5. Controllers** - Remover POSTs manuais, adicionar endpoints analytics
- [ ] **6. Frontend** - Remover controles manuais, dashboard analytics, gráfico

## 🐛 Bugs Frontend/Backend
- [ ] **Bug 1** - Botões navegação/Home não funcionam fora da tela inicial
- [ ] **Bug 2** - Remover botões adicionar/remover passageiros do frontend
- [ ] **Bug 3** - Reparo só após 3 paradas seguidas com 120 pax + auto-retorno 30s
- [ ] **Bug 4** - Ícone título: gráfico azul + ônibus pequeno
- [ ] **Bug 5** - Lógica média passageiros/minuto por ônibus (ordenável)
- [ ] **Bug 6** - Remover divisão empresas, usar empresa padrão com capacidade total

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

---

## 📝 PRÓXIMO PASSO
**Criar ObservacaoService** - Substituir TransporteService (apenas observação, sem controle manual)