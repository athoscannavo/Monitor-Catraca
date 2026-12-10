# AGENTS.md — Especificação Técnica e Regras Operacionais: Monitor Catraca

**Projeto:** Monitor Catraca — Monitor de ônibus em tempo real (Canoas/RS)  
**Stack:** Java 25, Spring Boot 4.2, PostgreSQL 17, Flyway, HTML5/CSS3/Vanilla JS, Docker Compose  
**Propósito:** Garantir que qualquer sessão ou agente de IA retome o desenvolvimento sem regressões, falhas de build, corrupção de arquivos ou perda de regras de negócio.

---

## 1. HIERARQUIA ESTRITA DE FERRAMENTAS DE EDIÇÃO E BLOQUEIO TOTAL DO POWERSHELL

### 1.1 Ordem obrigatória de uso (sempre nesta sequência)

Quando qualquer arquivo do repositório precisar ser criado, lido, modificado ou excluído, siga exatamente esta ordem de preferência:

1. **Ferramentas nativas do OpenCode (`edit` e `write`) — PRIORIDADE ABSOLUTA:**
   - Garantem gravação direta em disco com **UTF-8 sem BOM**, sem passar por interpretadores de shell, eliminando riscos de escapamento de aspas, quebra de *here-strings* ou alteração acidental de codificação.
2. **Python (`python -c` ou script temporário `.py`) — USO SECUNDÁRIO:**
   - Use apenas para substituições complexas, expressões regulares ou reescrita de blocos extensos em múltiplos arquivos simultâneos.
   - Requisito obrigatório: abrir arquivos com `encoding='utf-8'` e `newline='\n'`.
   - Caso crie um script temporário `.py`, apague-o imediatamente após a execução para não sujar o repositório Git.
3. **Git Bash / MSYS2 (`bash`, `sed`, `grep`, `node`) — USO TERCIÁRIO:**
   - Use apenas para buscas textuais rápidas, inspeção de diffs e execução de pequenos utilitários Node.js. Não use para gravar arquivos de código.

### 1.2 PROIBIÇÃO RIGOROSA: PowerShell para gravação de arquivos
**NUNCA use PowerShell para criar ou modificar arquivos de código, configuração, migração ou front-end.**  
É estritamente proibido utilizar:
- `Set-Content`, `Out-File`, `Add-Content`
- Redirecionamento com `>` ou `>>`
- *Here-strings* (`@" ... "@`)
- Qualquer outro comando do PowerShell que grave bytes em disco.

**Motivo técnico:** O PowerShell 5.1 grava por padrão em `UTF-16LE` ou `Windows-1252`, o que corrompe acentos em português (`ç`, `ã`, `é`, `ô`, `ê`, `í`, `ó`), destrói emojis (`📱`, `⚠`, `✓`, `✕`, `ℹ`), quebra parsers Java/JS/CSS, insere BOM indesejado e inviabiliza o build do Docker.

### 1.3 Checklist obrigatório de verificação pré-commit
Antes de executar qualquer comando de build, compilação ou commit, verifique se nenhum arquivo de texto do repositório contém:
- Caracteres de substituição: `�` (`U+FFFD`);
- Sequências de mojibake: `Ã§`, `Ã£`, `Ã©`, `Ã³`, `Ã‚`, `Ãµ`, `Ã¢`, `Â`;
- Quebras de linha CRLF (`\r\n`) em arquivos que devem ser LF (`\n`);
- BOM (Byte Order Mark) no início de arquivos `.java`, `.js`, `.css`, `.html`, `.sql`, `.yaml`, `.xml` ou `.md`.

---

## 2. COMPATIBILIDADE MULTIPLATAFORMA E DIRETRIZ DOCKER-FIRST

### 2.1 Obrigatoriedade do ambiente Docker
Todas as alterações de banco de dados (migrations Flyway), back-end (Java 25 / Spring Boot) e front-end (`index.html`, `app.js`, `styles.css`, `mobile.html`, `mobile.css`) devem funcionar de forma limpa e reprodutível dentro dos containers Docker usando:
```bash
docker compose down -v && docker compose up --build -d
```

### 2.2 WSL como alternativa ao Docker Desktop
Se o Docker Desktop não estiver disponível ou estiver lento, use **WSL2 (Ubuntu)** como ambiente de desenvolvimento primário:
- Instale: `wsl --install -d Ubuntu`
- Acesse: `wsl -d Ubuntu`
- Dentro do WSL, rode `./mvnw test` e `docker compose up -d` normalmente
- O WSL tem acesso direto aos arquivos do Windows via `/mnt/c`, permitindo editar arquivos no Windows e rodar no Linux sem problemas de CRLF

### 2.3 Docker Compose como fonte da verdade
Sempre que houver dúvida sobre como o ambiente deve estar configurado, consulte primeiro o `docker-compose.yml` e o `Dockerfile` — eles são a fonte da verdade sobre portas, variáveis de ambiente e dependências de serviço.

---

## 3. REGRAS DE SEGURANÇA PARA IA (NON-NEGOCIÁVEIS)

### 3.1 Segurança Zero
- **NUNCA** inclua em prompts/respostas: chaves API, tokens, senhas, JWTs, connection strings, PII, CPF, CNPJ, números de cartão.
- Use placeholders: `DATABASE_URL=postgresql://user:pass@host:5432/db` → `DATABASE_URL=${DATABASE_URL}`
- Variáveis reais ficam em `.env` (gitignored), GitHub Secrets, AWS Secrets Manager, 1Password CLI.

### 3.2 Código Proprietário de Terceiros
- **NUNCA** cole código de clientes, empresas atuais/antigas, repos privados.
- Anonimize: `UserService` → `ServicoUsuario`, `br.com.empresa.projeto` → `com.example.project`.

### 3.3 Execução de Código Não Verificado
- **NUNCA** execute `eval()`, `exec()`, `Function()`, `dangerouslySetInnerHTML`, `innerHTML` com input do usuário.
- **NUNCA** rode scripts da IA sem ler antes (`cat script.sh && bash script.sh`).

### 3.4 SQL Injection / NoSQL Injection
- **SEMPRE** use prepared statements / parameterized queries / ORM seguro.
- Proibido: `query = "SELECT * FROM users WHERE id = " + id`
- Obrigatório: `SELECT * FROM users WHERE id = ?` / `:id` / `$1`

### 3.5 Autenticação/Autorização em Endpoints
- **SEMPRE** valide: JWT válido, escopo/role, ownership do recurso (`resource.userId === currentUserId`).
- Rate limiting obrigatório em endpoints públicos (login, registro, reset senha).

### 3.5 Logs Sem PII
- **NUNCA** loggue senhas, tokens, CPF, email completo, cartão, IP bruto (use hash/truncate).
- Use structured logging: `log.info("user_login", {userId: 123, emailHash: "sha256..."})`.

---

## 4. EFICÁCIA — QUALIDADE DE CÓDIGO

### 4.1 Arquitetura Limpa — Camadas Separadas
```
controller → service → repository → entity
     ↓           ↓           ↓
   DTOs       Business    JPA/SQL
```
- **Controllers**: Apenas HTTP mapping, validação de entrada, status codes.
- **Services**: Regras de negócio, transações, orquestração.
- **Repositories**: Apenas acesso a dados, queries otimizadas.
- **Entities**: Apenas estado + comportamento de domínio (sem lógica de infra).

### 4.2 Transações Explícitas e Curtas
```java
@Transactional(readOnly = true)  // Default para reads
@Transactional                    // Apenas writes que precisam
public void metodo() { ... }
```
- **NUNCA** `@Transactional` em controllers.
- **NUNCA** transações longas (chamadas HTTP externas, sleeps, loops grandes dentro).

### 4.3 Tratamento de Erros — Tipado e Mapeado
```java
// Exceções de domínio (4xx)
throw new EntityNotFoundException("Ônibus não encontrado com ID: " + id);
throw new IllegalStateException("Ônibus não está em operação");
throw new IllegalArgumentException("Quantidade não pode ser negativa");

// Exceções de infra (5xx) — deixe subir para @ControllerAdvice
```

### 4.4 Validação em Duas Camadas
| Camada | O que valida |
|--------|--------------|
| **Controller/DTO** | Formato, required, ranges, regex (`@Valid`, `@NotNull`, `@Size`, `@Pattern`) |
| **Service/Entidade** | Regras de negócio (estado, consistência, invariants) |

### 4.5 Otimização de Queries — N+1 Zero
- **SEMPRE** use `JOIN FETCH` / `EntityGraph` para associações carregadas na listagem.
- `findAllWithParadaAtualByOrderByPrefixoAsc()` — NUNCA `findAll()` + lazy loading em loop.
- Índices compostos para filtros frequentes: `(empresa_id, status)`, `(status, passageiros_atuais)`.

### 4.6 Optimistic Locking Obrigatório
```java
@Version
@Column(name = "version")
private Long version;
```
- Todas as entidades mutáveis (`@Entity`) devem ter `@Version`.
- Trate `ObjectOptimisticLockingFailureException` (retry ou 409 Conflict).

### 4.7 Imutabilidade Preferida
- `final` em campos, parâmetros, variáveis locais.
- `record` para DTOs imutáveis (Java 17+).
- `Collections.unmodifiableList()` / `List.copyOf()` na saída de getters de coleções.

### 4.8 Testes — Pirâmide Real
```
         /\
        /  \  E2E / Contract (poucos, críticos)
       /----\
      /      \  Integration (repositórios, controllers)
     /--------\
    /          \  Unit (services, domain logic) — MAIORIA
   /------------\
```
- **Unit**: Mock apenas bordas (repository, external API). Lógica pura = sem mock.
- **Integration**: `@DataJpaTest` / `@WebMvcTest` / Testcontainers.
- **Naming**: `métodoCenárioResultado` → `registrarEmbarqueSuperlotacaoDeveColocarEmReparo`.

---

## 5. PADRÕES DO PROJETO MONITOR-CATRACA

### 5.1 Stack Fixa
- Java 25, Spring Boot 4.2.0, PostgreSQL 17, Flyway
- Frontend: Vanilla JS (ES6+ modules), polling 2s (configurável via `simulacao.tick.rate`), sem build step.

### 5.2 Entidades Core — Regras de Negócio
| Entidade | Regras Críticas |
|----------|-----------------|
| `Onibus` | Capacidade 60, superlotação = 120 (2x). Status: `AGUARDANDO_INICIO`, `EM_OPERACAO`, `EM_REPARO`, `PARADO`, `MANUTENCAO`. |
| `Parada` | Ordem sequencial por ônibus (`ordem` 0-14). `getProximaParada()` usa aritmética modular `(idx + 1) % totalParadas`. |
| `HistoricoDanoSuperlotacao` | Registrado APENAS na 3ª parada consecutiva com 120 pax. |
| `Empresa` | Única (padrão), limite global 200 ônibus ativos. |

### 5.3 Fluxo de Superlotação → Reparo → Retorno
```
EMBARQUE (120 pax)
    ↓
paradasConsecutivasSuperlotacao++
    ↓
Se >= 3:
    registrarDanoSuperlotacao()
    colocarEmReparo()  // status=EM_REPARO, passageiros=0, tempoEmReparo=0
    ↓
incrementarTempoReparo() [@Scheduled 10s]  // SimuladorSensorJob
    ↓
verificarOnibusEmReparo() [@Scheduled 30s] // TransporteService
    ↓
Se tempoEmReparo >= 30s:
    repararOnibus()  // status=AGUARDANDO_INICIO, passageiros=0, parada=1
```

### 5.4 Jobs Agendados — Responsabilidades Fixas
| Job | Classe | Intervalo | Responsabilidade Única |
|-----|--------|-----------|------------------------|
| `iniciarProximoOnibus` | SimuladorSensorJob | 3s | Inicializa AGUARDANDO_INICIO → EM_OPERACAO |
| `simularCatracaEmbarque` | SimuladorSensorJob | 3s | Embarque aleatório (0-15) em EM_OPERACAO |
| `simularSensorSaidaDesembarque` | SimuladorSensorJob | 3s (offset 2.5s) | Desembarque aleatório (0-15) |
| `atualizarEstatisticasMinuto` | SimuladorSensorJob | 60s | Média passageiros/min (BigDecimal) |
| `incrementarTempoReparo` | SimuladorSensorJob | 10s | `tempoEmReparoSegundos++` para EM_REPARO |
| `verificarOnibusEmReparo` | TransporteService | 30s | Se tempoEmReparo >= 30s → `repararOnibus()` |

### 5.5 Frontend — Contratos de API
- **Base URL**: `/api`
- **Polling**: `setInterval(fetch('/api/onibus'), 2000)`
- **Navegação**: `switchView(viewId)` — IDs: `home`, `frota`, `relatorios`, `analise`
- **Sem controles manuais** de embarque/desembarque (apenas observação).

### 5.6 Migrations Flyway — Ordem e Nomes
```
V1__criar_tabela_onibus.sql
V2__adicionar_empresas_paradas_danos_e_status.sql
V3__add_version_lock_stats_tables.sql
V4__remove_empresa_fk_single_company.sql
V5__add_canoas_bus_lines.sql
V6__add_second_bus_per_line.sql
V7__remover_status_espera_e_ajustar_rota.sql
V8__reorganizar_ids_onibus_pares_consecutivos.sql
```
- **NUNCA** altere migration já aplicada (checksum). Nova migration = novo arquivo V{N+1}__.

### 5.7 Índices — Nomes Únicos por Schema
```sql
-- Padrão: idx_{tabela}_{colunas}
CREATE INDEX idx_onibus_empresa_status ON onibus(empresa_id, status);
```

---

## 6. COMO EU (IA) DEVO TRABALHAR NESTE PROJETO

### Fluxo Obrigatório Por Tarefa

```
1. LEIA arquivos relevantes (read/glob/grep) — NUNCA assuma
2. ENTENDA o contexto: entidades, services, jobs, migrations existentes
3. PLANEJE: liste arquivos a mudar, ordem, impactos
4. EXECUTE: edite um arquivo por vez (write/edit), compile/teste a cada passo
5. VALIDE: mvnw test (13/13 passando), mvnw compile
6. DOCUMENTE: atualize CHECKLIST.md, README.md se mudou API/fluxo
7. COMMIT: mensagem convencional, push para branch correta
```

### Estilo de Código — Padrões Obrigatórios

| Item | Regra |
|------|-------|
| Imports | Ordenados: java.*, javax.*, jakarta.*, org.*, com.*, dev.athos.* |
| Anotações | Uma por linha: `@Transactional(readOnly = true)` não `@Transactional(readOnly=true)` |
| Logs | SLF4J + parâmetros: `log.info("Ônibus {} iniciou", prefixo)` |
| Exceções | Mensagens em pt-BR, incluem ID/contexto relevante |
| BigDecimal | `scale=2, RoundingMode.HALF_UP` para moeda/percentuais |
| Datas | `LocalDateTime` (sem timezone) para timestamps de negócio |
| Coleções | `List<>` mutável internamente, `List.copyOf()` no getter |
| Nulls | `@NotNull` em DTOs, `Objects.requireNonNull` em construtores de entidade |

### Proibições Explícitas Neste Projeto
- ❌ `@Transactional` em Controllers
- ❌ `findAll()` + lazy loading em loop (N+1)
- ❌ `CompletableFuture` para timers (use `@Scheduled` centralizado)
- ❌ Lógica de negócio em Controllers ou Entities (apenas Services)
- ❌ `System.out.println` / `console.log` em produção
- ❌ Hardcode de valores de negócio (use constants ou config)
- ❌ Migração Flyway alterando V1-V8 existentes

---

## 7. CHECKLIST DE REVISÃO PRÉ-COMMIT (IA Auto-Verificação)

Antes de sugerir `git commit`, a IA deve confirmar:

- [ ] **Segurança**: Zero segredos, zero SQL injection, auth em endpoints, logs sem PII
- [ ] **Compilação**: `mvnw compile` sem erros
- [ ] **Testes**: `mvnw test` → 13/13 passando
- [ ] **Arquitetura**: Controller→Service→Repository, transações curtas, `@Version` em entidades
- [ ] **Queries**: JOIN FETCH onde necessário, índices para filtros
- [ ] **Regras de negócio**: Superlotação 3 paradas → reparo 30s → retorno, desembarque última parada
- [ ] **Jobs**: 6 jobs com responsabilidades únicas, sem overlap
- [ ] **Frontend**: Polling 2s, navegação por viewId, sem botões manuais
- [ ] **Migrações**: Novo arquivo V{N+1}, nomes de índices únicos
- [ ] **Documentação**: CHECKLIST.md atualizado, README.md se API mudou

---

## 8. MENSAGEM DE SISTEMA PARA IA (Início de Sessão)

> **Você está trabalhando no Monitor-Catraca (Spring Boot 4.2 + Java 25).**
> 
> **Regras absolutas:** Leia `AI_RULES.md` e siga **todas** as seções: Segurança (S1-S6), Eficácia (E1-E8), Padrões do Projeto (P1-P7), Fluxo de Trabalho, Estilo, Proibições, Checklist.
>
> **Contexto técnico:** 33 linhas de ônibus Canoas (Sogal), 15 paradas cada, empresa única com capacidade ilimitada, superlotação 120 pax (2x), reparo automático 30s, desembarque última parada.
>
> **Não assuma.** Leia arquivos com `read`/`glob`/`grep` antes de editar. Um arquivo por `write`/`edit`. Teste a cada passo.
>
> **Saída:** Código limpo, seguro, testado, documentado. Commits convencionais.